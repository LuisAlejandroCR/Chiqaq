// rope.cpp: Verlet integration and distance constraints for the pendant cords, with low-frequency wind.
#include "rope.h"

#include <math.h>

namespace khipu {

namespace {
constexpr float SEG = ROPE_LENGTH / (ROPE_POINTS - 1);
constexpr float GONE_Y = 200.f;  // region height is 170; below this a falling cord is invisible
constexpr float DT = 1.f / 60.f;

inline void project(Vec2& a, Vec2& b, bool pin_a) {
  const float dx = b.x - a.x, dy = b.y - a.y;
  const float d2 = dx * dx + dy * dy;
  if (d2 <= SEG * SEG || d2 < 1e-12f) return;  // a rope only pulls, it never pushes
  const float d = sqrtf(d2);
  const float k = (d - SEG) / d;
  if (pin_a) {
    b.x -= dx * k;
    b.y -= dy * k;
  } else {
    a.x += dx * k * 0.5f;
    a.y += dy * k * 0.5f;
    b.x -= dx * k * 0.5f;
    b.y -= dy * k * 0.5f;
  }
}
}  // namespace

void RopeField::configure(int n_cords, const float* anchor_x, float anchor_y) {
  n_ = n_cords < 0 ? 0 : (n_cords > MAX_CORDS ? MAX_CORDS : n_cords);
  frame_ = 0;
  motion_ = 0.f;
  for (int i = 0; i < n_; ++i) {
    Rope& r = r_[i];
    r.anchor_x = anchor_x[i];
    r.anchor_y = anchor_y;
    r.phase = RopePhase::Hidden;
    for (int j = 0; j < ROPE_POINTS; ++j) {
      r.p[j] = r.prev[j] = {r.anchor_x, r.anchor_y};
    }
  }
}

void RopeField::set_anchor(int i, float x, float y) {
  if (i < 0 || i >= n_) return;
  r_[i].anchor_x = x;
  r_[i].anchor_y = y;
}

void RopeField::release(int i) {
  if (i < 0 || i >= n_) return;
  Rope& r = r_[i];
  if (r.phase != RopePhase::Hidden) return;
  r.phase = RopePhase::Hanging;
  for (int j = 0; j < ROPE_POINTS; ++j) {
    r.p[j] = r.prev[j] = {r.anchor_x, r.anchor_y + 1.5f * static_cast<float>(j)};
  }
}

void RopeField::detach(int i) {
  if (i < 0 || i >= n_) return;
  Rope& r = r_[i];
  if (r.phase == RopePhase::Hanging) r.phase = RopePhase::Falling;
  else if (r.phase == RopePhase::Hidden) r.phase = RopePhase::Gone;
}

void RopeField::pluck(int i, float dx) {
  if (i < 0 || i >= n_ || r_[i].phase != RopePhase::Hanging) return;
  Rope& r = r_[i];
  for (int j = 1; j < ROPE_POINTS; ++j) {
    r.prev[j].x -= dx * static_cast<float>(j) / (ROPE_POINTS - 1);
  }
}

void RopeField::impulse_all(float dx) {
  for (int i = 0; i < n_; ++i) pluck(i, (i & 1) ? -dx : dx);
}

void RopeField::step(float wind_scale, float damping) {
  ++frame_;
  const float t = static_cast<float>(frame_) * DT;
  float maxmove = 0.f;
  for (int i = 0; i < n_; ++i) {
    Rope& r = r_[i];
    if (r.phase == RopePhase::Hidden || r.phase == RopePhase::Gone) continue;
    const bool pinned = r.phase == RopePhase::Hanging;
    const float c = static_cast<float>(i);
    const float gust = 0.5f * sinf(t * 0.9f + c * 0.7f) + 0.5f * sinf(t * 0.37f + c * 1.3f);
    for (int j = pinned ? 1 : 0; j < ROPE_POINTS; ++j) {
      Vec2& p = r.p[j];
      Vec2& q = r.prev[j];
      const float vx = (p.x - q.x) * damping;
      const float vy = (p.y - q.y) * damping;
      q = p;
      const float tip = static_cast<float>(j) / (ROPE_POINTS - 1);
      p.x += vx + (pinned ? WIND * wind_scale * gust * tip : 0.f);
      p.y += vy + GRAVITY;
      const float m = fabsf(vx) + fabsf(vy);
      if (m > maxmove) maxmove = m;
    }
    if (pinned) {
      r.p[0] = r.prev[0] = {r.anchor_x, r.anchor_y};
    }
    for (int pass = 0; pass < PASSES; ++pass) {
      // The last pass runs top-down and moves only the lower point, so the rope never ends stretched.
      const bool last = pass == PASSES - 1;
      for (int j = 0; j < ROPE_POINTS - 1; ++j) {
        project(r.p[j], r.p[j + 1], last || (pinned && j == 0));
      }
    }
    if (!pinned) {
      float top = r.p[0].y;
      for (int j = 1; j < ROPE_POINTS; ++j) if (r.p[j].y < top) top = r.p[j].y;
      if (top > GONE_Y) r.phase = RopePhase::Gone;
    }
  }
  motion_ = maxmove;
}

bool RopeField::all_gone() const {
  for (int i = 0; i < n_; ++i) {
    if (r_[i].phase != RopePhase::Gone) return false;
  }
  return true;
}

bool RopeField::all_hanging_or_hidden() const {
  for (int i = 0; i < n_; ++i) {
    if (r_[i].phase == RopePhase::Falling) return false;
  }
  return true;
}

}  // namespace khipu
