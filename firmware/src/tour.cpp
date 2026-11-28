// tour.cpp: cards and phrases of the button guide and the conversation. Every figure on a card is the one in
// firmware/voice/phrases.json, which names its source in the repo (README.md Result and Limits, corpus.json,
// PREREGISTRO.md). Text uses a Unicode font so accents render.
#include "tour.h"

#include <Arduino.h>
#include <Preferences.h>
#include <string.h>

#include "audio_io.h"
#include "lgfx_panel.h"
#include "voice.h"

extern const uint8_t voice_bin_start[] asm("_binary_voice_voice_bin_start");
extern const uint8_t voice_bin_end[] asm("_binary_voice_voice_bin_end");

namespace tour {
namespace {

Lang lang_ = Lang::Es;
Preferences prefs;

constexpr int W = 240, H = 320, M = 14;  // portrait panel, side margin

// Palette: black and white like the khipu screens; the three status pairs measured for contrast
// (WCAG ratio: white on #0B5D1E 8.1:1, #141414 on #F2C200 11.0:1, white on #B00020 7.3:1).
uint32_t rgb(uint8_t r, uint8_t g, uint8_t b) { return lgfx::color565(r, g, b); }
const uint32_t BG = 0x0000, INK = 0xFFFF;
uint32_t muted() { return rgb(0xA8, 0x9C, 0x8D); }
uint32_t gold() { return rgb(0xD9, 0xA9, 0x4A); }
uint32_t signal() { return rgb(0xEE, 0x7A, 0x8E); }

bool es() { return lang_ == Lang::Es; }
const char* T(const char* s_es, const char* s_en) { return es() ? s_es : s_en; }

// Word-wraps UTF-8 text inside width w starting at y; returns the y below the last line.
int wrap(lgfx::LGFX_Device& g, const char* text, int x, int y, int w, int line_h) {
  char line[160] = {};
  char word[64] = {};
  const char* p = text;
  while (*p) {
    size_t wl = 0;
    while (*p == ' ') ++p;
    while (*p && *p != ' ' && wl < sizeof(word) - 1) word[wl++] = *p++;
    word[wl] = 0;
    if (wl == 0) break;
    char trial[160];
    snprintf(trial, sizeof(trial), "%s%s%s", line, line[0] ? " " : "", word);
    if (line[0] && g.textWidth(trial) > w) {
      g.drawString(line, x, y);
      y += line_h;
      snprintf(line, sizeof(line), "%s", word);
    } else {
      snprintf(line, sizeof(line), "%s", trial);
    }
  }
  if (line[0]) {
    g.drawString(line, x, y);
    y += line_h;
  }
  return y;
}

void frame(lgfx::LGFX_Device& g, uint32_t bg) {
  g.fillScreen(bg);
  g.setTextDatum(lgfx::top_left);
}

void kicker(lgfx::LGFX_Device& g, const char* s, uint32_t c) {
  g.setFont(&fonts::efontCN_14);
  g.setTextColor(c);
  g.drawString(s, M, 14);
}

void footer(lgfx::LGFX_Device& g, int i, const char* source) {
  g.setFont(&fonts::efontCN_12);
  g.setTextColor(muted());
  if (source) wrap(g, source, M, H - 44, W - 2 * M, 14);
  char buf[32];
  snprintf(buf, sizeof(buf), es() ? "Paso %d de %d" : "Step %d of %d", i + 1, STEPS);
  g.drawString(buf, M, H - 18);
  g.setTextDatum(lgfx::top_right);
  g.drawString(T("botón: avanzar", "button: next"), W - M, H - 18);
  g.setTextDatum(lgfx::top_left);
}

void card_title(lgfx::LGFX_Device& g) {
  frame(g, BG);
  kicker(g, "CHIQAQ", gold());
  g.setFont(&fonts::efontCN_24_b);
  g.setTextColor(INK);
  int y = wrap(g, T("¿Guardan los khipus una firma contable?", "Do khipus keep an accounting signature?"), M, 70,
               W - 2 * M, 30);
  g.setFont(&fonts::efontCN_14);
  g.setTextColor(muted());
  wrap(g, T("Una regla sellada antes de mirar los datos, probada en 605 registros del Open Khipu Repository.",
            "A rule sealed before looking at the data, tested on 605 records of the Open Khipu Repository."),
       M, y + 14, W - 2 * M, 18);
  g.setTextColor(INK);
  g.drawString(T("Mantener: preguntar", "Hold: ask"), M, H - 70);
  footer(g, 0, nullptr);
}

void card_challenge(lgfx::LGFX_Device& g) {
  frame(g, BG);
  kicker(g, T("RETO 1 · QU1001 · Huánuco", "CHALLENGE 1 · QU1001 · Huánuco"), gold());
  g.setFont(&fonts::efontCN_24_b);
  g.setTextColor(INK);
  g.drawString(T("Completa el khipu", "Complete the khipu"), M, 44);
  const int cx[2] = {W / 4 + 4, 3 * W / 4 - 4};
  const char* num[2] = {T("2.000", "2,000"), T("1.880", "1,880")};
  const char* lab[2] = {T("izquierda", "left"), T("derecha", "right")};
  g.drawFastVLine(W / 2, 100, 92, rgb(0x3A, 0x32, 0x2B));
  for (int k = 0; k < 2; ++k) {
    g.setTextDatum(lgfx::top_center);
    g.setFont(&fonts::efontCN_24_b);
    g.setTextColor(k == 0 ? INK : signal());
    g.drawString(num[k], cx[k], 116);
    g.setFont(&fonts::efontCN_14);
    g.setTextColor(muted());
    g.drawString(lab[k], cx[k], 150);
  }
  g.setTextDatum(lgfx::top_left);
  g.setFont(&fonts::efontCN_14);
  g.setTextColor(INK);
  wrap(g, T("El modelo esperaba 2.000 y 2.000. La regla se evalúa sobre las sumas reales.",
            "The model expected 2,000 and 2,000. The rule is evaluated on the real sums."),
       M, 204, W - 2 * M, 18);
  footer(g, 2, "README.md · Limits; PREREGISTRO.md");
}

void card_baskets(lgfx::LGFX_Device& g) {
  frame(g, BG);
  kicker(g, T("605 REGISTROS · S1 y S2", "605 RECORDS · S1 and S2"), gold());
  struct Row { int n; const char* es; const char* en; uint32_t c; };
  const Row rows[3] = {{0, "compatibles", "compatible", signal()},
                       {455, "no compatibles", "not compatible", INK},
                       {150, "no evaluables", "not evaluable", muted()}};
  int y = 46;
  for (const Row& r : rows) {
    char n[8];
    snprintf(n, sizeof(n), "%d", r.n);
    g.setFont(&fonts::efontCN_24_b);
    g.setTextColor(r.c);
    g.drawString(n, M, y);
    g.setFont(&fonts::efontCN_16);
    g.setTextColor(INK);
    g.drawString(es() ? r.es : r.en, M + 64, y + 6);
    const int bw = (W - 2 * M) * r.n / 605;
    g.fillRect(M, y + 34, bw > 0 ? bw : 2, 6, r.c);
    y += 62;
  }
  g.setFont(&fonts::efontCN_14);
  g.setTextColor(INK);
  wrap(g, T("0 sobreviven la corrección de Benjamini-Hochberg (q = 0,05).",
            "0 survive the Benjamini-Hochberg correction (q = 0.05)."),
       M, y, W - 2 * M, 18);
  footer(g, 3, "web/public/data/corpus.json; README.md · Result");
}

void card_result(lgfx::LGFX_Device& g) {
  frame(g, BG);
  kicker(g, T("RESULTADO", "RESULT"), gold());
  g.setFont(&fonts::efontCN_16);
  g.setTextColor(INK);
  wrap(g,
       T("Con esta regla, tal como se preregistró, no hay evidencia de la firma en el corpus; los controles muestran "
         "que la regla es demasiado permisiva para separar señal de azar.",
         "With this rule, as preregistered, there is no evidence of the signature in the corpus; the controls show "
         "the rule is too permissive to separate signal from chance."),
       M, 46, W - 2 * M, 22);
  footer(g, 5, "README.md · Result; PREREGISTRO.md, Amendment 1, Erratum 1");
}

void status_card(Display& d, uint32_t bg, uint32_t fg, const char* title, const char* body) {
  lgfx::LGFX_Device& g = d.lcd();
  frame(g, bg);
  g.setFont(&fonts::efontCN_24_b);
  g.setTextColor(fg);
  int y = wrap(g, title, M, 40, W - 2 * M, 30);
  if (body) {
    g.setFont(&fonts::efontCN_16);
    wrap(g, body, M, y + 12, W - 2 * M, 22);
  }
}

}  // namespace

bool begin() {
  prefs.begin("chiqaq", false);
  lang_ = prefs.getUChar("lang", 0) == 1 ? Lang::En : Lang::Es;
  return khipu::find_phrase(voice_bin_start, voice_bin_end - voice_bin_start, "es.tour0").pcm != nullptr;
}

Lang lang() { return lang_; }
const char* lang_code() { return es() ? "es" : "en"; }

void set_lang(Lang l) {
  lang_ = l;
  prefs.putUChar("lang", l == Lang::En ? 1 : 0);
}

bool say(const char* key) {
  char full[24];
  snprintf(full, sizeof(full), "%s.%s", lang_code(), key);
  const khipu::Phrase ph = khipu::find_phrase(voice_bin_start, voice_bin_end - voice_bin_start, full);
  if (!ph.pcm) return false;
  audio::play_async(ph.pcm, ph.n, 1.0f);
  return true;
}

void draw_step_card(Display& d, int i) {
  lgfx::LGFX_Device& g = d.lcd();
  switch (i) {
    case 0: card_title(g); break;
    case 2: card_challenge(g); break;
    case 3: card_baskets(g); break;
    case 5: card_result(g); break;
    default: break;
  }
}

void draw_step_badge(Display& d, int i) {
  lgfx::LGFX_Device& g = d.lcd();
  char buf[8];
  snprintf(buf, sizeof(buf), "%d/%d", i + 1, STEPS);
  g.setFont(&fonts::efontCN_12);
  g.setTextColor(muted(), BG);
  g.setTextDatum(lgfx::top_right);
  g.drawString(buf, W - 4, 2);
  g.setTextDatum(lgfx::top_left);
}

void draw_listening(Display& d) {
  status_card(d, BG, INK, T("Escuchando…", "Listening…"),
              T("Pregunta sobre Chiqaq: el khipu QU1001, la regla, el azar o el resultado.",
                "Ask about Chiqaq: the QU1001 khipu, the rule, chance or the result."));
}

void draw_thinking(Display& d) { status_card(d, BG, INK, T("Pensando…", "Thinking…"), nullptr); }

void draw_answer(Display& d, const char* text) { status_card(d, rgb(0x0B, 0x5D, 0x1E), INK, "Chiqaq", text); }

void draw_no_voice(Display& d) {
  status_card(d, rgb(0xF2, 0xC2, 0x00), rgb(0x14, 0x14, 0x14), T("No te entendí", "I did not understand"),
              T("Mantén el botón y pregunta otra vez.", "Hold the button and ask again."));
}

void draw_no_link(Display& d) {
  status_card(d, rgb(0xB0, 0x00, 0x20), INK, T("Sin conexión", "No link"),
              T("La laptop no respondió. La guía sigue con el botón.",
                "The laptop did not answer. The guide still works with the button."));
}

}  // namespace tour
