// display.cpp: LovyanGFX panel setup and drawing for the 240x320 portrait screen. Cord region = two
// SCREEN_W x REGION_H PSRAM sprites pushed with DMA (double buffer); header and footer are static sprites
// redrawn only when their content changes. All geometry comes from layout.h.
#include "display.h"

#include <Arduino.h>
#include <math.h>
#include <stdio.h>

#include "layout.h"
#include "lgfx_panel.h"
#include "pins.h"

using namespace khipu;

// The panel is native 320x240: portrait comes only from setRotation, so the layout must be the transpose.
static_assert(SCREEN_W * SCREEN_H == pins::TFT_WIDTH * pins::TFT_HEIGHT, "layout must cover exactly the panel pixels");
static_assert((SCREEN_W == pins::TFT_WIDTH && SCREEN_H == pins::TFT_HEIGHT) || (SCREEN_W == pins::TFT_HEIGHT && SCREEN_H == pins::TFT_WIDTH),
              "SCREEN_W x SCREEN_H must be the panel size or its transpose");

namespace {

// UI colors (DESIGN.md section 2, dark theme tokens) adapted to the panel: it renders #0E0B09 as dark blue
// and #F1EADF as pale green, so the device uses pure black and white (confirmed on the board, 2026-11-28).
struct Rgb {
  uint8_t r, g, b;
};
constexpr Rgb BG{0x00, 0x00, 0x00};
constexpr Rgb INK{0xFF, 0xFF, 0xFF};
constexpr Rgb MUTED{0xA8, 0x9C, 0x8D};
constexpr Rgb SIGNAL{0xEE, 0x7A, 0x8E};
constexpr Rgb CHANCE{0x9A, 0xAA, 0xB9};
constexpr Rgb GOLD{0xD9, 0xA9, 0x4A};
constexpr Rgb LINE{0x3A, 0x32, 0x2B};
constexpr Rgb GREY{0x8A, 0x80, 0x76};  // not evaluable cords and unknown colors

Rgb mix(Rgb a, Rgb b, float t) {
  t = clamp01(t);
  return {static_cast<uint8_t>(a.r + (b.r - a.r) * t), static_cast<uint8_t>(a.g + (b.g - a.g) * t),
          static_cast<uint8_t>(a.b + (b.b - a.b) * t)};
}

uint32_t col(const Rgb& c) { return lgfx::color565(c.r, c.g, c.b); }

bool is_dark(const Rgb& c) { return (2126 * c.r + 7152 * c.g + 722 * c.b) / 10000 < 120; }  // blue and dark green cords get an outline on black

}  // namespace

struct Display::Impl {
  PanelLGFX lcd;
  lgfx::LGFX_Sprite region[2] = {lgfx::LGFX_Sprite(&lcd), lgfx::LGFX_Sprite(&lcd)};
  lgfx::LGFX_Sprite header{&lcd};
  lgfx::LGFX_Sprite footer{&lcd};
  int back = 0;
  uint32_t header_key = 0xFFFFFFFF, footer_key = 0xFFFFFFFF;

  void draw_header(const Machine& m, const Scene& sc);
  void draw_footer(const Machine& m, const Scene& sc, uint32_t now);
  void draw_region(lgfx::LGFX_Sprite& s, const Machine& m, const Scene& sc, uint32_t now);
  void draw_cord(lgfx::LGFX_Sprite& s, const Machine& m, const Scene& sc, int i);
  void draw_groups(lgfx::LGFX_Sprite& s, const Machine& m, const Scene& sc, uint32_t now);
};

bool Display::begin() {
  p_ = new Display::Impl();
  Impl& d = *p_;
  d.lcd.init();
  d.lcd.setRotation(pins::DISPLAY_ROTATION);
  d.lcd.setBrightness(255);
  d.lcd.fillScreen(col(BG));
  bool ok = true;
  if (d.lcd.width() != SCREEN_W || d.lcd.height() != SCREEN_H) {
    // DISPLAY_ROTATION is landscape (or a variant with another size): the layout would be cut off.
    d.lcd.setFont(&fonts::Font2);
    d.lcd.setTextColor(col(SIGNAL));
    d.lcd.setTextDatum(lgfx::middle_center);
    d.lcd.drawString("DISPLAY ERROR", d.lcd.width() / 2, d.lcd.height() / 2 - 10);
    d.lcd.setTextColor(col(MUTED));
    d.lcd.drawString("rotation is not portrait", d.lcd.width() / 2, d.lcd.height() / 2 + 10);
    return false;
  }
  for (auto& s : d.region) {
    s.setPsram(true);
    s.setColorDepth(16);
    ok = ok && s.createSprite(SCREEN_W, REGION_H) != nullptr;
  }
  d.header.setPsram(false);
  d.header.setColorDepth(16);
  ok = ok && d.header.createSprite(SCREEN_W, PRIMARY_Y + PRIMARY_H) != nullptr;
  d.footer.setPsram(false);
  d.footer.setColorDepth(16);
  ok = ok && d.footer.createSprite(SCREEN_W, FOOTER_H) != nullptr;
  if (!ok) {
    // Say it on the panel too: a black screen would look like a wiring fault.
    d.lcd.setFont(&fonts::Font2);
    d.lcd.setTextColor(col(SIGNAL));
    d.lcd.setTextDatum(lgfx::middle_center);
    d.lcd.drawString("DISPLAY ERROR", SCREEN_W / 2, SCREEN_H / 2 - 10);
    d.lcd.setTextColor(col(MUTED));
    d.lcd.drawString("sprite allocation failed", SCREEN_W / 2, SCREEN_H / 2 + 10);
    return false;
  }
  d.lcd.startWrite();  // keep the bus: frames go out as DMA transfers inside one transaction
  fps_t0_ = millis();
  return ok;
}

void Display::Impl::draw_header(const Machine& m, const Scene& sc) {
  const KhipuView& v = m.view();
  const float prim = sc.primary;
  const int pq = static_cast<int>(prim * 160.f) + static_cast<int>(sc.pulse * 8.f) * 1000;
  uint32_t key = static_cast<uint32_t>(pq) * 31u + (m.has_view() ? v.rank + 7 : 0) * 131u + static_cast<uint32_t>(v.id[2]) * 17u +
                 static_cast<uint32_t>(v.id[5]) * 3u + (v.placeholder ? 1u : 0u) + static_cast<uint32_t>(sc.state) * 7919u;
  if (key == header_key) return;
  header_key = key;
  header.fillScreen(col(BG));
  header.setFont(&fonts::Font2);
  header.setTextColor(col(INK));
  header.setTextDatum(lgfx::top_left);
  if (m.has_view() && !m.boot_cords()) {
    char buf[48];
    if (v.has_kh) snprintf(buf, sizeof buf, "%s / %s", v.id, v.kh);
    else snprintf(buf, sizeof buf, "%s", v.id);
    header.drawString(buf, 4, 1);
    header.setTextDatum(lgfx::top_right);
    if (v.rank > 0) {
      snprintf(buf, sizeof buf, "rank %d", static_cast<int>(v.rank));
      header.setTextColor(col(GOLD));
      header.drawString(buf, SCREEN_W - 4, 1);
    }
  }
  const Rgb cord = mix(LINE, MUTED, 0.45f + 0.55f * sc.pulse);
  const int w = static_cast<int>(prim * SCREEN_W);
  if (w > 0) header.fillRect(0, PRIMARY_Y, w, PRIMARY_H, col(cord));
  header.pushSprite(0, 0);
}

void Display::Impl::draw_cord(lgfx::LGFX_Sprite& s, const Machine& m, const Scene& sc, int i) {
  const Rope& r = m.ropes().rope(i);
  if (r.phase == RopePhase::Hidden || r.phase == RopePhase::Gone) return;
  const bool boot = m.boot_cords();
  const CordView* cv = (!boot && i < m.view().n_cords) ? &m.view().cords[i] : nullptr;
  const bool still = !sc.evaluable;
  const bool dotted = still ? false : (cv && !cv->has_value);
  const bool dashed = still;

  for (int j = 0; j + 1 < ROPE_POINTS; ++j) {
    Rgb c = GREY;
    if (boot) c = mix(BG, MUTED, 0.6f);
    else if (cv && cv->n_colors > 0 && !still) {
      const uint8_t* q = cv->rgb[(j / 2) % cv->n_colors];  // multi-color: alternating segments, never averaged
      c = {q[0], q[1], q[2]};
    }
    const float x0 = r.p[j].x, y0 = r.p[j].y, x1 = r.p[j + 1].x, y1 = r.p[j + 1].y;
    if (dashed && (j & 1)) continue;
    if (dotted) {
      s.fillCircle(static_cast<int>(x0 + 0.5f), static_cast<int>(y0 + 0.5f), 1, col(c));
      s.fillCircle(static_cast<int>((x0 + x1) * 0.5f + 0.5f), static_cast<int>((y0 + y1) * 0.5f + 0.5f), 1, col(c));
      continue;
    }
    if (is_dark(c)) s.drawWideLine(x0, y0, x1, y1, 3.0f, col(mix(BG, MUTED, 0.7f)));  // light outline for dark cords
    s.drawWideLine(x0, y0, x1, y1, 2.0f, col(c));
  }

  // Locke knots: only for a real value, never for a null.
  if (cv && cv->has_value && !still) {
    Knot k[MAX_KNOTS];
    bool saturated = false;
    const int nk = knots_for_value(cv->value, k, &saturated);
    Rgb c = cv->n_colors > 0 ? Rgb{cv->rgb[0][0], cv->rgb[0][1], cv->rgb[0][2]} : GREY;
    for (int a = 0; a < nk; ++a) {
      const float f = k[a].t * (ROPE_POINTS - 1);
      int j = static_cast<int>(f);
      if (j >= ROPE_POINTS - 1) j = ROPE_POINTS - 2;
      const float u = f - j;
      const int x = static_cast<int>(r.p[j].x + (r.p[j + 1].x - r.p[j].x) * u + 0.5f);
      const int y = static_cast<int>(r.p[j].y + (r.p[j + 1].y - r.p[j].y) * u + 0.5f);
      s.fillCircle(x, y, 3, col(BG));  // dark ring so a knot reads on a cord of its own color
      switch (k[a].kind) {
        case KnotKind::Single: s.fillCircle(x, y, 2, col(c)); break;
        case KnotKind::Long: s.fillEllipse(x, y, 2, 4, col(c)); break;
        case KnotKind::Eight:
          s.drawCircle(x, y - 2, 2, col(c));
          s.drawCircle(x, y + 2, 2, col(c));
          break;
      }
    }
    if (saturated) {  // the value has more than 4 Locke places: mark it, do not clip silently
      const int j2 = ROPE_POINTS - 2;
      s.fillRect(static_cast<int>(r.p[j2].x) - 3, static_cast<int>(r.p[j2].y), 7, 2, col(SIGNAL));
    }
  }
}

void Display::Impl::draw_groups(lgfx::LGFX_Sprite& s, const Machine& m, const Scene& sc, uint32_t now) {
  const KhipuView& v = m.view();
  if (sc.groups_alpha < 0.02f || !m.has_view()) return;
  s.setFont(&fonts::Font0);
  s.setTextDatum(lgfx::top_center);
  int rank = 0;
  for (int g = 0; g < v.n_groups; ++g) {
    const GroupView& gv = v.groups[g];
    if (gv.seg != v.seg) continue;
    float x0 = 1e9f, x1 = -1e9f;
    for (int i = gv.i0; i <= gv.i1; ++i) {
      const float x = m.anchor_x(i);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
    }
    x0 -= 3.f;
    x1 += 3.f;
    const Rgb gold = mix(BG, GOLD, sc.groups_alpha);
    const float u = m.group_underline(g, now);
    if (u > 0.f) s.fillRect(static_cast<int>(x0), UNDERLINE_Y, static_cast<int>((x1 - x0) * u), 2, col(gold));
    char buf[16];
    uint32_t shown = 0;
    if (m.group_sum_display(g, now, &shown) && u > 0.3f) snprintf(buf, sizeof buf, "%u", static_cast<unsigned>(shown));
    else snprintf(buf, sizeof buf, "-");  // null sum: a dash, never a count
    s.setTextColor(col(gold));
    s.drawString(buf, static_cast<int>((x0 + x1) * 0.5f), (rank & 1) ? SUMS_Y2 : SUMS_Y);
    ++rank;
  }
}

void Display::Impl::draw_region(lgfx::LGFX_Sprite& s, const Machine& m, const Scene& sc, uint32_t now) {
  s.fillScreen(col(BG));
  for (int i = 0; i < m.ropes().count(); ++i) draw_cord(s, m, sc, i);
  if (sc.state == State::Read || sc.state == State::Idle || sc.state == State::Chance) draw_groups(s, m, sc, now);
  s.setFont(&fonts::Font2);
  s.setTextDatum(lgfx::middle_center);
  if (sc.state == State::NoLink || (sc.state == State::Next && sc.pulse > 0.f)) {
    s.setTextColor(col(mix(BG, MUTED, 0.4f + 0.6f * sc.pulse)));
    s.drawString("waiting for data", SCREEN_W / 2, REGION_H / 2);
  } else if (sc.state == State::NotEvaluable) {
    s.setTextColor(col(MUTED));
    s.drawString("not evaluable", SCREEN_W / 2, REGION_H / 8);
    s.drawString(m.view().reason, SCREEN_W / 2, REGION_H / 8 + 20);
  }
}

void Display::Impl::draw_footer(const Machine& m, const Scene& sc, uint32_t now) {
  const KhipuView& v = m.view();
  const bool anim = sc.state == State::Chance && !sc.chance_done;
  uint32_t key = static_cast<uint32_t>(sc.state) * 101u + static_cast<uint32_t>(sc.chance_cols) * 13u + (sc.chance_done ? 7u : 0u) +
                 static_cast<uint32_t>(v.id[5]) * 3u + static_cast<uint32_t>(v.id[4]) * 29u + (v.placeholder ? 1009u : 0u);
  if (!anim && key == footer_key) return;
  footer_key = key;
  footer.fillScreen(col(BG));
  footer.setFont(&fonts::Font2);
  footer.setTextDatum(lgfx::middle_left);
  if (sc.state == State::Chance && v.nul.present) {
    const int x0 = HIST_X0, wtot = HIST_W, base = HIST_BASE_Y, hmax = HIST_MAX_H;
    footer.setTextColor(col(MUTED));
    footer.drawString("real", x0, FOOT_TEXT_Y);
    const int nb = v.nul.n_bins;
    const int cw = wtot / nb;
    for (int k = 0; k < nb; ++k) {
      const float h = m.chance_column(k, now);
      if (h <= 0.f) continue;
      const int hh = static_cast<int>(h * hmax + 0.5f);
      footer.fillRect(x0 + k * cw, base - hh, cw - 2, hh, col(CHANCE));
    }
    footer.drawFastHLine(x0, base, wtot, col(LINE));
    if (sc.chance_done) {
      float o = v.nul.observed;
      o = o < 0.f ? 0.f : (o > 1.f ? 1.f : o);  // the contract does not declare the bin range: 0..1 assumed
      const int xo = x0 + static_cast<int>(o * (wtot - 2));
      footer.fillRect(xo, 2, 2, base - 2, col(SIGNAL));
      char buf[24];
      snprintf(buf, sizeof buf, "p=%.3f", static_cast<double>(v.nul.p_bh));
      footer.setTextColor(col(INK));
      footer.setTextDatum(lgfx::middle_right);
      footer.drawString(buf, x0 + wtot, FOOT_TEXT_Y);
    }
  } else if (sc.state == State::Read || sc.state == State::Idle) {
    footer.setTextColor(col(MUTED));
    if (v.nul.present) footer.drawString("hold: chance", HIST_X0, FOOT_TEXT_Y);
    if (v.placeholder) {
      footer.setTextColor(col(SIGNAL));
      footer.setTextDatum(lgfx::middle_right);
      footer.drawString("PLACEHOLDER", HIST_X0 + HIST_W, FOOT_TEXT_Y);
    }
  }
  footer.pushSprite(0, FOOTER_Y);
}

lgfx::LGFX_Device& Display::lcd() { return p_->lcd; }

void Display::invalidate() {
  p_->header_key = 0xFFFFFFFF;
  p_->footer_key = 0xFFFFFFFF;
}

void Display::frame(const Machine& m, uint32_t now) {
  Impl& d = *p_;
  const Scene sc = m.scene(now);
  lgfx::LGFX_Sprite& back = d.region[d.back];
  d.draw_region(back, m, sc, now);  // computed while the previous frame is still being sent
  d.lcd.waitDMA();
  d.draw_header(m, sc);
  d.draw_footer(m, sc, now);
  // Synchronous push: LovyanGFX copies the PSRAM sprite through its own internal buffer. A DMA push straight
  // from PSRAM showed garbage in the bottom rows and, with a cache write-back, a duplicated half on the board.
  back.pushSprite(&d.lcd, 0, REGION_Y);
  d.back ^= 1;

  ++fps_frames_;
  if (now - fps_t0_ >= 1000) {
    fps_ = static_cast<float>(fps_frames_) * 1000.f / static_cast<float>(now - fps_t0_);
    fps_frames_ = 0;
    fps_t0_ = now;
  }
}
