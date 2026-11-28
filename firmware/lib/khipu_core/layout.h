// layout.h: pure geometry for the 240x320 PORTRAIT screen (DESIGN.md section 4): zones, cord slots, Locke knots.
// No Arduino, no drawing. The renderer and the tests share these numbers. Everything below derives from
// SCREEN_W/SCREEN_H, so a future flip of the screen is a change to those two lines (plus DISPLAY_ROTATION).
#pragma once

#include <stdint.h>

#include "rope.h"
#include "view.h"

namespace khipu {

// Screen size AFTER setRotation(pins::DISPLAY_ROTATION): the panel is native 320x240, mounted vertically.
// display.cpp checks at start-up that lcd.width() x lcd.height() equals this.
constexpr int SCREEN_W = 240;
constexpr int SCREEN_H = 320;

// Zones, stacked top to bottom (pixels). Sizes are fixed; the cord region takes whatever is left.
constexpr int HEADER_H = 20;
constexpr int PRIMARY_Y = HEADER_H;  // the primary cord, 4 px thick
constexpr int PRIMARY_H = 4;
constexpr int REGION_Y = PRIMARY_Y + PRIMARY_H;  // cord region: the only part pushed every frame
constexpr int FOOTER_H = 48;
constexpr int FOOTER_Y = SCREEN_H - FOOTER_H;
constexpr int REGION_H = FOOTER_Y - REGION_Y;  // 248: cords 220 px + underline + two rows of sums

// Inside the region (region-relative y). ROPE_LENGTH comes from rope.h.
constexpr int UNDERLINE_Y = static_cast<int>(ROPE_LENGTH) + 1;  // 2 px, right below the cords
constexpr int SUMS_Y = UNDERLINE_Y + 3;                         // first row of sums (6x8 font); neighbouring groups alternate rows
constexpr int SUMS_Y2 = SUMS_Y + 8;                             // second row
static_assert(SUMS_Y2 + 8 <= REGION_H, "both rows of sums must fit inside the cord region");
// A cord that has fallen this far (region-relative y of its top point) is off the region and invisible.
constexpr float GONE_Y = static_cast<float>(REGION_H) + 30.f;

// Footer (footer-relative y): the null histogram on top, one text row under it.
constexpr int HIST_X0 = 8;
constexpr int HIST_W = SCREEN_W - 2 * HIST_X0;
constexpr int HIST_BASE_Y = 30;  // baseline of the bars
constexpr int HIST_MAX_H = 26;
constexpr int FOOT_TEXT_Y = 40;  // middle of the text row ("real", "p=...", hints)
static_assert(FOOT_TEXT_Y + 8 <= FOOTER_H, "the footer text row must fit");

constexpr float MARGIN_X = 10.f;
constexpr float GROUP_GAP = 5.f;    // extra space where the group number changes

// x of the slot for each cord, in recorded order. Fills out[0..view.n_cords).
void layout_slots(const KhipuView& v, float* out);

// A Locke knot on a cord. t is the fraction down the cord (0 = anchor, 1 = tip).
enum class KnotKind : uint8_t { Single, Long, Eight };
struct Knot {
  float t;
  KnotKind kind;
};
constexpr int MAX_KNOTS = 32;
// Knots for a value: single knots for thousands, hundreds, tens (digit count each), the units as one
// long knot (2-9) or a figure-eight (1). Returns the number written (0 for value 0).
// Values above 9999 do not fit four places: they are drawn as 9999 and *saturated is set.
int knots_for_value(uint32_t value, Knot* out, bool* saturated = nullptr);

}  // namespace khipu
