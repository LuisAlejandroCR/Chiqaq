// layout.cpp: cord slot positions (with a gap at each group change) and the Locke knot layout of a value.
#include "layout.h"

namespace khipu {

void layout_slots(const KhipuView& v, float* out) {
  const int n = v.n_cords;
  if (n <= 0) return;
  if (n == 1) {
    out[0] = SCREEN_W * 0.5f;
    return;
  }
  int changes = 0;
  for (int i = 1; i < n; ++i) {
    if (v.group_of(i) != v.group_of(i - 1)) ++changes;
  }
  const float usable = SCREEN_W - 2.f * MARGIN_X;
  float step = (usable - GROUP_GAP * static_cast<float>(changes)) / static_cast<float>(n - 1);
  if (step < 2.f) step = usable / static_cast<float>(n - 1);  // too crowded: drop the gaps
  const bool gaps = step * static_cast<float>(n - 1) + GROUP_GAP * static_cast<float>(changes) <= usable + 0.01f;
  float x = MARGIN_X;
  out[0] = x;
  for (int i = 1; i < n; ++i) {
    x += step;
    if (gaps && v.group_of(i) != v.group_of(i - 1)) x += GROUP_GAP;
    out[i] = x;
  }
}

int knots_for_value(uint32_t value, Knot* out, bool* saturated) {
  if (saturated) *saturated = false;
  if (value > 9999) {
    value = 9999;  // only 4 Locke places exist: the caller is told, so it can mark the cord
    if (saturated) *saturated = true;
  }
  const uint32_t thousands = value / 1000, hundreds = (value / 100) % 10, tens = (value / 10) % 10,
                 units = value % 10;
  int n = 0;
  const float base[3] = {0.14f, 0.34f, 0.54f};  // band starts for thousands, hundreds, tens
  const uint32_t digit[3] = {thousands, hundreds, tens};
  for (int b = 0; b < 3; ++b) {
    for (uint32_t k = 0; k < digit[b]; ++k) {
      out[n++] = {base[b] + 0.018f * static_cast<float>(k), KnotKind::Single};
    }
  }
  if (units == 1) out[n++] = {0.76f, KnotKind::Eight};
  else if (units >= 2) out[n++] = {0.76f, KnotKind::Long};
  return n;
}

}  // namespace khipu
