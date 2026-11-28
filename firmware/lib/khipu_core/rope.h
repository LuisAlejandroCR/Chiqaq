// rope.h: Verlet rope physics for the pendant cords (points + distance constraints). Pure C++, no Arduino.
// ~30 cords x 12 points x 3 passes per frame. A cord hangs from an anchor on the primary cord.
#pragma once

#include <stdint.h>

#include "motion.h"

namespace khipu {

constexpr int MAX_CORDS = 40;
constexpr int ROPE_POINTS = 12;
constexpr float ROPE_LENGTH = 220.f;  // px, anchor to tip: uses the height of the portrait screen (DESIGN.md section 4)

struct Vec2 {
  float x, y;
};

enum class RopePhase : uint8_t {
  Hidden,   // not dropped yet: nothing drawn
  Hanging,  // pinned to the primary cord, simulated
  Falling,  // cut loose: falls off the bottom
  Gone,     // off screen
};

struct Rope {
  Vec2 p[ROPE_POINTS];
  Vec2 prev[ROPE_POINTS];
  float anchor_x = 0.f;
  float anchor_y = 0.f;
  RopePhase phase = RopePhase::Hidden;
};

class RopeField {
 public:
  // Number of active cords (0..MAX_CORDS). Resets every rope to Hidden at its anchor.
  void configure(int n_cords, const float* anchor_x, float anchor_y);
  int count() const { return n_; }

  // Move a cord's anchor (used by the chance shuffle and the tug lift). Hanging ropes follow.
  void set_anchor(int i, float x, float y);

  // Drop cord i from the primary cord: points start stacked just below the anchor and fall taut.
  void release(int i);
  // Cut cord i loose so it falls off the bottom of the region.
  void detach(int i);

  // A sideways impulse (px/frame) on cord i, strongest at the tip. A plucked cord swings.
  void pluck(int i, float dx);
  // The same impulse on every hanging cord (the tug), alternating direction by cord index.
  void impulse_all(float dx);

  // One fixed simulation frame. wind_scale 0 makes the cords hang still (not evaluable).
  void step(float wind_scale, float damping = DAMPING);

  const Rope& rope(int i) const { return r_[i]; }
  bool all_gone() const;
  bool all_hanging_or_hidden() const;
  // Largest distance a cord point moved in the last step, a settledness measure (px/frame).
  float last_motion() const { return motion_; }
  // Simulation frames run since configure().
  uint32_t frames() const { return frame_; }

 private:
  Rope r_[MAX_CORDS];
  int n_ = 0;
  uint32_t frame_ = 0;
  float motion_ = 0.f;
};

}  // namespace khipu
