// motion.h: the motion tokens of DESIGN.md section 2 as constants, plus the two easing curves.
// Pure C++ (no Arduino). Durations are in milliseconds, physics values are per simulation frame.
#pragma once

#include <stdint.h>

namespace khipu {

// Durations (--t-fast, --t-base, --t-slow).
constexpr uint32_t T_FAST = 140;
constexpr uint32_t T_BASE = 320;
constexpr uint32_t T_SLOW = 900;

// Physics (all cords, web and device): gravity px/frame^2, damping, constraint passes, wind amplitude.
constexpr float GRAVITY = 0.35f;
constexpr float DAMPING = 0.985f;
constexpr int PASSES = 3;
constexpr float WIND = 0.04f;
// Extra damping used only while a khipu is not evaluable, so its cords come to rest and hang still.
constexpr float CALM_DAMPING = 0.94f;

// Physics runs at a fixed 60 Hz step, independent of the render rate.
constexpr uint32_t SIM_STEP_US = 16667;  // 60 Hz, accumulated in microseconds
constexpr int MAX_SIM_STEPS_PER_TICK = 4;

// cubic-bezier(.2,.8,.2,1): things arriving.
float ease_out(float t);
// cubic-bezier(.65,0,.35,1): things rearranging.
float ease_io(float t);
// Generic CSS cubic-bezier(x1,y1,x2,y2) solved for y at progress t in [0,1].
float cubic_bezier(float x1, float y1, float x2, float y2, float t);

inline float clamp01(float v) { return v < 0.f ? 0.f : (v > 1.f ? 1.f : v); }

// True when now is at or past t, correct across the 49-day millis() wrap.
inline bool reached(uint32_t now, uint32_t t) { return static_cast<int32_t>(now - t) >= 0; }

// Progress of an interval [start, start+dur] at time now, clamped to [0,1]. now < start gives 0.
inline float progress(uint32_t now, uint32_t start, uint32_t dur) {
  if (!reached(now, start)) return 0.f;  // wrap-safe: compares as a signed difference
  if (dur == 0 || now - start >= dur) return 1.f;
  return static_cast<float>(now - start) / static_cast<float>(dur);
}

}  // namespace khipu
