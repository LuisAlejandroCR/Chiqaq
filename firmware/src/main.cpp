// main.cpp: Arduino entry point of the light khipu. Reads one JSON view per serial line (DESIGN.md
// section 7), feeds the button and the clock to khipu::Machine, draws, and prints fps over serial.
// Serial protocol: laptop -> device: one JSON object per line. Device -> laptop: "NEXT" on a short press.
#include <Arduino.h>

#include "button.h"
#include "display.h"
#include "machine.h"
#include "pins.h"
#include "view.h"

namespace {

constexpr size_t SERIAL_LINE_MAX = 12288;  // the largest contract message (QU1001, pretty printed) is about 4 KB

khipu::Machine machine;
khipu::Button button;
Display display;
khipu::KhipuView incoming;  // static: the struct is a few KB, keep it off the stack
char line[SERIAL_LINE_MAX];
size_t line_len = 0;
bool line_overflow = false;
uint32_t last_stats = 0;
bool display_ok = false;  // false: sprite allocation failed, frame() must never run

void handle_line() {
  if (line_len == 0) return;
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
  Serial.setRxBufferSize(16384);  // before begin(): a ~4 KB message arrives between frames. To confirm with a burst test on hardware.
  Serial.begin(115200);
  pinMode(pins::BUTTON, INPUT_PULLUP);
  display_ok = display.begin();
  if (!display_ok) Serial.println("ERR display: sprite allocation failed (PSRAM missing or too small); drawing disabled");
  machine.begin(millis());
}

void loop() {
  const uint32_t now = millis();
  read_serial();

  switch (button.update(now, digitalRead(pins::BUTTON) == LOW)) {
    case khipu::ButtonEvent::Short: machine.on_short_press(now); break;
    case khipu::ButtonEvent::Long: machine.on_long_press(now); break;
    case khipu::ButtonEvent::None: break;
  }

  machine.tick(now);
  if (machine.take_want_next()) Serial.println("NEXT");
  machine.take_tone();  // TODO: tones go to the MAX98357A once audio is implemented

  if (display_ok) display.frame(machine, now);

  if (now - last_stats >= 2000) {
    last_stats = now;
    if (!display_ok) Serial.println("ERR display: sprite allocation failed; drawing disabled");
    Serial.printf("fps %.1f state %d heap %u psram %u\n", display.fps(), static_cast<int>(machine.state()),
                  static_cast<unsigned>(ESP.getFreeHeap()), static_cast<unsigned>(ESP.getFreePsram()));
  }
}
