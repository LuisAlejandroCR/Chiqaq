// layout.h: pure geometry for the 320x240 screen (DESIGN.md section 4): zones, cord slots and Locke knots.
// No Arduino, no drawing. The renderer and the tests share these numbers.
#pragma once

#include <stdint.h>

#include "rope.h"
#include "view.h"

namespace khipu {

// Screen zones (pixels).
constexpr int SCREEN_W = 320;
constexpr int SCREEN_H = 240;
constexpr int HEADER_H = 20;
constexpr int PRIMARY_Y = 20;       // the primary cord, 4 px thick
constexpr int PRIMARY_H = 4;
constexpr int REGION_Y = 24;        // cord region: the only part pushed every frame
constexpr int REGION_H = 170;
constexpr int FOOTER_Y = 200;
constexpr int FOOTER_H = 40;

// Inside the region (region-relative y).
constexpr int UNDERLINE_Y = 151;    // 2 px, right below the 150 px cords
constexpr int SUMS_Y = 154;         // first row of sums (6x8 font); neighbouring groups alternate rows
constexpr int SUMS_Y2 = 162;        // second row

constexpr float MARGIN_X = 12.f;
constexpr float GROUP_GAP = 6.f;    // extra space where the group number changes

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
