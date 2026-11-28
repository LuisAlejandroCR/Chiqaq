// main.cpp: Arduino entry point of the light khipu. Two modes on one button:
//   guide (default): a short press advances the six-step tour (tour.h) and the device says each step from flash;
//   link: the original behavior, a short press sends NEXT and the laptop sends the next view (DESIGN.md section 7).
// In both, holding the button asks a question (voice mode): mic -> laptop over serial -> answer on screen and voice.
// Serial, laptop -> device: one JSON view per line, or a command line: LANG es|en, MODE guide|link, STEP n,
// SAY <bytes> <text> followed by <bytes> of 8 kHz mu-law. Device -> laptop: OK/ERR, NEXT, STEP n, ASK <bytes> <lang>
// followed by the audio, NOVOICE, TRACE lines while listening, and "fps ..." every 2 s.
#include <Arduino.h>

#include "audio_io.h"
#include "button.h"
#include "display.h"
#include "machine.h"
#include "pins.h"
#include "tour.h"
#include "tour_view.h"
#include "view.h"
#include "voice.h"

namespace {

constexpr size_t SERIAL_LINE_MAX = 12288;  // the largest contract message (QU1001, pretty printed) is about 4 KB
constexpr uint32_t BAUD = 115200;
constexpr size_t ASK_MAX_SAMPLES = audio::SAMPLE_RATE * 8;  // 8 s of question at most
constexpr size_t SAY_MAX_BYTES = 8000 * 20;                // 20 s of answer at 8 kHz mu-law
constexpr uint32_t ANSWER_TIMEOUT_MS = 30000;
constexpr uint32_t BACK_AFTER_MS = 4000;                    // a status card goes back to the guide after 4 s
constexpr float ASK_GAIN = 4.0f;                            // digital gain on the uploaded copy only

enum class Mode : uint8_t { Guide, Link };
enum class Ui : uint8_t { Step, Waiting, Status };  // what is on the panel

khipu::Machine machine;
khipu::Button button;
Display display;
khipu::KhipuView incoming;  // static: the struct is a few KB, keep it off the stack
char line[SERIAL_LINE_MAX];
size_t line_len = 0;
bool line_overflow = false;
uint32_t last_stats = 0;
bool display_ok = false;
bool voice_ok = false;

Mode mode = Mode::Guide;
Ui ui = Ui::Step;
int step = 0;
uint32_t ui_t0 = 0;
int16_t* ask_pcm = nullptr;   // PSRAM
uint8_t* ask_ulaw = nullptr;  // PSRAM
uint8_t* say_ulaw = nullptr;  // PSRAM
int16_t* say_pcm = nullptr;   // PSRAM

void show_step(int i, bool speak) {
  step = (i % tour::STEPS + tour::STEPS) % tour::STEPS;
  ui = Ui::Step;
  Serial.printf("STEP %d\n", step);
  if (!tour::khipu_step(step)) {
    tour::draw_step_card(display, step);
  } else {
    display.invalidate();
    const khipu::State s = machine.state();
    const uint32_t now = millis();
    if (step == 4 && (s == khipu::State::Read || s == khipu::State::Idle)) machine.on_long_press(now);  // chance
    if (step == 1 && s == khipu::State::Chance) machine.on_long_press(now);  // back to the real order
  }
  if (speak && voice_ok) {
    char key[8];
    snprintf(key, sizeof(key), "tour%d", step);
    tour::say(key);
  }
}

void back_to_guide() {
  if (mode == Mode::Guide) {
    show_step(step, false);
  } else {
    ui = Ui::Step;
    display.invalidate();
  }
}

void status(void (*draw)(Display&), const char* phrase) {
  ui = Ui::Status;
  ui_t0 = millis();
  draw(display);
  if (phrase && voice_ok) tour::say(phrase);
}

// --- voice mode -------------------------------------------------------------------------------------------------

struct AskTrace {
  khipu::VoiceGate gate{450, 280, 3, 12, 40};  // thresholds from the RMS traces in hardware/PINOUT.md
  bool no_voice = false;
};

bool ask_stop(size_t, uint32_t rms, void* ctx) {
  AskTrace& t = *static_cast<AskTrace*>(ctx);
  const khipu::VoiceGate::Verdict v = t.gate.feed(rms);
  Serial.printf("TRACE rms %u chunk %u heard %d\n", static_cast<unsigned>(rms), static_cast<unsigned>(t.gate.chunks),
                t.gate.heard ? 1 : 0);
  if (v == khipu::VoiceGate::Verdict::StopNoVoice) t.no_voice = true;
  return v != khipu::VoiceGate::Verdict::Continue;
}

void ask() {
  if (!ask_pcm || !ask_ulaw) return;
  audio::stop_playback();
  tour::draw_listening(display);
  audio::beep_async(880, 120);
  while (audio::busy()) delay(5);
  delay(60);
  AskTrace trace;
  const uint32_t t0 = millis();
  const size_t n = audio::record(ask_pcm, ASK_MAX_SAMPLES, ask_stop, &trace);
  Serial.printf("TRACE stop %s after %u ms, %u samples\n",
                trace.no_voice ? "no_voice" : (n >= ASK_MAX_SAMPLES ? "max" : "silence"),
                static_cast<unsigned>(millis() - t0), static_cast<unsigned>(n));
  if (trace.no_voice || !trace.gate.heard) {
    Serial.println("NOVOICE");
    status(tour::draw_no_voice, "nounder");  // never transcribed: Whisper invents text from silence
    return;
  }
  for (size_t i = 0; i < n; ++i) {
    const float v = ask_pcm[i] * ASK_GAIN;
    ask_pcm[i] = static_cast<int16_t>(v > 32767.f ? 32767.f : (v < -32768.f ? -32768.f : v));
  }
  const size_t bytes = khipu::down_to_ulaw(ask_pcm, n, ask_ulaw);
  tour::draw_thinking(display);
  audio::beep_async(660, 80);
  Serial.printf("ASK %u %s\n", static_cast<unsigned>(bytes), tour::lang_code());
  Serial.write(ask_ulaw, bytes);
  Serial.flush();
  ui = Ui::Waiting;
  ui_t0 = millis();
}

bool read_exact(uint8_t* dst, size_t n, uint32_t timeout_ms) {
  size_t got = 0;
  const uint32_t t0 = millis();
  while (got < n && millis() - t0 < timeout_ms) {
    const int a = Serial.available();
    if (a > 0) got += Serial.readBytes(dst + got, (n - got) < static_cast<size_t>(a) ? (n - got) : static_cast<size_t>(a));
    else delay(1);
  }
  return got == n;
}

void handle_say(const char* args) {
  char* end = nullptr;
  const unsigned long bytes = strtoul(args, &end, 10);
  const char* text = (end && *end == ' ') ? end + 1 : "";
  if (!say_ulaw || bytes > SAY_MAX_BYTES) {
    Serial.println("ERR say: too long");
    return;
  }
  audio::stop_playback();  // say_pcm may still be playing the previous answer
  if (!read_exact(say_ulaw, bytes, 3000 + bytes / 8)) {
    Serial.println("ERR say: audio cut short");
    status(tour::draw_no_link, "nolink");
    return;
  }
  khipu::up_from_ulaw(say_ulaw, bytes, say_pcm);
  ui = Ui::Status;
  ui_t0 = millis();
  tour::draw_answer(display, text);
  audio::play_async(say_pcm, bytes * 2, 1.0f);
  Serial.println("OK SAY");
}

// --- serial -----------------------------------------------------------------------------------------------------

void handle_command() {
  if (strncmp(line, "LANG ", 5) == 0) {
    tour::set_lang(strcmp(line + 5, "en") == 0 ? tour::Lang::En : tour::Lang::Es);
    Serial.printf("OK LANG %s\n", tour::lang_code());
    if (mode == Mode::Guide && ui == Ui::Step) show_step(step, true);
  } else if (strncmp(line, "MODE ", 5) == 0) {
    mode = strcmp(line + 5, "link") == 0 ? Mode::Link : Mode::Guide;
    Serial.printf("OK MODE %s\n", mode == Mode::Link ? "link" : "guide");
    back_to_guide();
  } else if (strncmp(line, "STEP ", 5) == 0) {
    show_step(atoi(line + 5), true);
    Serial.printf("OK STEP %d\n", step);
  } else if (strncmp(line, "SAY ", 4) == 0) {
    handle_say(line + 4);
  } else {
    Serial.println("ERR command");
  }
}

void handle_line() {
  if (line_len == 0) return;
  line[line_len] = 0;
  if (line[0] != '{') {
    handle_command();
    return;
  }
  const khipu::ParseResult r = khipu::parse_view(line, line_len, incoming);
  if (r.ok()) {
    machine.on_view(incoming, millis());
    Serial.printf("OK %s\n", incoming.id);
  } else {
    Serial.printf("ERR %s %s\n", khipu::parse_error_name(r.error), r.detail);  // the previous view stays on screen
  }
}

void read_serial() {
  while (Serial.available() > 0) {
    const int c = Serial.read();
    if (c == '\n') {
      if (line_overflow) Serial.println("ERR too_long line");
      else handle_line();
      line_len = 0;
      line_overflow = false;
    } else if (c != '\r') {
      if (line_len < SERIAL_LINE_MAX - 1) line[line_len++] = static_cast<char>(c);
      else line_overflow = true;
    }
  }
}

}  // namespace

void setup() {
  Serial.setRxBufferSize(16384);  // before begin(): a ~4 KB message arrives between frames
  Serial.begin(BAUD);
  pinMode(pins::BUTTON, INPUT_PULLUP);
  display_ok = display.begin();
  if (!display_ok) Serial.println("ERR display: sprite allocation failed (PSRAM missing or too small); drawing disabled");
  const bool spk = audio::begin_speaker() && audio::start_player();
  const bool mic = audio::begin_mic();
  voice_ok = tour::begin();
  ask_pcm = static_cast<int16_t*>(ps_malloc(ASK_MAX_SAMPLES * sizeof(int16_t)));
  ask_ulaw = static_cast<uint8_t*>(ps_malloc(ASK_MAX_SAMPLES / 2));
  say_ulaw = static_cast<uint8_t*>(ps_malloc(SAY_MAX_BYTES));
  say_pcm = static_cast<int16_t*>(ps_malloc(SAY_MAX_BYTES * 2 * sizeof(int16_t)));
  Serial.printf("BOOT speaker %s mic %s voice %s lang %s\n", spk ? "OK" : "FAIL", mic ? "OK" : "FAIL",
                voice_ok ? "OK" : "MISSING", tour::lang_code());
  machine.begin(millis());
  // The guide works without a laptop: the QU1001 view is in flash.
  const khipu::ParseResult r = khipu::parse_view(TOUR_VIEW_JSON, sizeof(TOUR_VIEW_JSON) - 1, incoming);
  if (r.ok()) machine.on_view(incoming, millis());
  else Serial.printf("ERR tour view %s %s\n", khipu::parse_error_name(r.error), r.detail);
  if (display_ok) show_step(0, false);
}

void loop() {
  const uint32_t now = millis();
  read_serial();

  switch (button.update(now, digitalRead(pins::BUTTON) == LOW)) {
    case khipu::ButtonEvent::Short:
      if (ui != Ui::Step) {
        audio::stop_playback();
        back_to_guide();  // any press cancels a status card
      } else if (mode == Mode::Guide) {
        show_step(step + 1, true);
      } else {
        machine.on_short_press(now);
      }
      break;
    case khipu::ButtonEvent::Long:
      if (display_ok) ask();
      break;
    case khipu::ButtonEvent::None:
      break;
  }

  machine.tick(now);
  if (machine.take_want_next()) Serial.println("NEXT");
  machine.take_tone();

  if (ui == Ui::Waiting && now - ui_t0 > ANSWER_TIMEOUT_MS) {
    Serial.println("ERR answer timeout");
    status(tour::draw_no_link, "nolink");
  }
  if (ui == Ui::Status && !audio::busy() && now - ui_t0 > BACK_AFTER_MS) back_to_guide();

  const bool khipu_on_screen = ui == Ui::Step && (mode == Mode::Link || tour::khipu_step(step));
  if (display_ok && khipu_on_screen) {
    display.frame(machine, now);
    if (mode == Mode::Guide) tour::draw_step_badge(display, step);
  }

  if (now - last_stats >= 2000) {
    last_stats = now;
    if (!display_ok) Serial.println("ERR display: sprite allocation failed; drawing disabled");
    Serial.printf("fps %.1f state %d heap %u psram %u\n", display.fps(), static_cast<int>(machine.state()),
                  static_cast<unsigned>(ESP.getFreeHeap()), static_cast<unsigned>(ESP.getFreePsram()));
  }
}
