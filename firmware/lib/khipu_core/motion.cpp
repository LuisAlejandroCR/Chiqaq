// motion.cpp: cubic-bezier easing used by every animation. Solves x(s) = t by bisection, returns y(s).
#include "motion.h"

namespace khipu {

static float bez(float a, float b, float s) {
  // One coordinate of a cubic bezier with end points 0 and 1 and control values a, b.
  const float u = 1.f - s;
  return 3.f * u * u * s * a + 3.f * u * s * s * b + s * s * s;
}

float cubic_bezier(float x1, float y1, float x2, float y2, float t) {
  if (t <= 0.f) return 0.f;
  if (t >= 1.f) return 1.f;
  float lo = 0.f, hi = 1.f, s = t;
  for (int i = 0; i < 24; ++i) {
    s = 0.5f * (lo + hi);
    if (bez(x1, x2, s) < t) lo = s; else hi = s;
  }
  return bez(y1, y2, s);
}

float ease_out(float t) { return cubic_bezier(0.2f, 0.8f, 0.2f, 1.0f, t); }
float ease_io(float t) { return cubic_bezier(0.65f, 0.0f, 0.35f, 1.0f, t); }

}  // namespace khipu
