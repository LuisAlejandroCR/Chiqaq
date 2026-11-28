// machine.cpp: transitions and animation timing of the device states (boot, idle, next, read, chance,
// not evaluable, no link). All timings come from the motion tokens in motion.h.
#include "machine.h"

#include <math.h>
#include <string.h>

namespace khipu {

namespace {
constexpr float PI_F = 3.14159265f;

float lerp(float a, float b, float t) { return a + (b - a) * t; }

// Column k of n_bins is revealed by shuffle number (1-based) ceil((k+1) * shuffles / n_bins).
int reveal_shuffle(int k, int n_bins) { return ((k + 1) * CHANCE_SHUFFLES + n_bins - 1) / n_bins; }
}  // namespace

uint32_t Machine::rnd() {
  rng_ ^= rng_ << 13;
  rng_ ^= rng_ >> 17;
  rng_ ^= rng_ << 5;
  return rng_;
}

void Machine::begin(uint32_t now) {
  view_ = KhipuView();
  pending_ = KhipuView();
  has_view_ = has_pending_ = false;
  want_next_ = false;
  tone_ = Tone::None;
  rng_ = 1549;
  last_tick_ = now;
  sim_acc_ = 0;
  last_input_ = now;
  boot_cords_ = true;
  read_final_ = false;
  float xs[MAX_CORDS];
  const float usable = SCREEN_W - 2.f * MARGIN_X;
  for (int i = 0; i < BOOT_CORDS; ++i) {
    slot_x_[i] = xs[i] = MARGIN_X + usable * static_cast<float>(i) / static_cast<float>(BOOT_CORDS - 1);
    ax_[i] = xs[i];
    to_slot_[i] = slot_cord_[i] = i;
    ax_from_[i] = ax_to_[i] = xs[i];
  }
  field_.configure(BOOT_CORDS, xs, 0.f);
  state_ = State::Boot;
  state_t0_ = now;
}

void Machine::enter(State s, uint32_t now) {
  state_ = s;
  state_t0_ = now;
  last_input_ = now;
  switch (s) {
    case State::Read:
      read_t0_ = now;
      break;
    case State::Idle:
      next_pluck_ = now + PLUCK_EVERY_MS - 1500 + rnd() % 3000;
      break;
    case State::NotEvaluable:
      tone_ = Tone::Low;
      break;
    case State::NoLink:
      for (int i = 0; i < field_.count(); ++i) field_.detach(i);
      break;
    default:
      break;
  }
}

bool Machine::can_chance() const {
  return has_view_ && view_.status != Status::NotEvaluable && view_.nul.present && view_.nul.n_bins > 0;
}

void Machine::on_view(const KhipuView& v, uint32_t now) {
  pending_ = v;
  has_pending_ = true;
  last_input_ = now;
  switch (state_) {
    case State::NoLink:
    case State::Read:
    case State::Idle:
    case State::Chance:
    case State::NotEvaluable:
      begin_transition(now, false);
      break;
    default:
      break;  // Boot and Next consume it when they reach the wait phase
  }
}

void Machine::on_short_press(uint32_t now) {
  last_input_ = now;
  switch (state_) {
    case State::Boot:
      break;
    case State::Next:
      break;  // already changing candidate
    case State::NoLink:
      want_next_ = true;  // ask the laptop to (re)send
      break;
    default:
      want_next_ = true;
      tone_ = Tone::Next;
      begin_transition(now, true);
      break;
  }
}

void Machine::on_long_press(uint32_t now) {
  last_input_ = now;
  if (state_ == State::Chance) {
    // Leave the shuffle: cords glide back to the real order, groups return without re-animating.
    for (int i = 0; i < view_.n_cords; ++i) to_slot_[i] = i;
    retarget(now);
    read_final_ = true;
    enter(State::Read, now);
    return;
  }
  if (state_ == State::Idle && !can_chance()) {
    read_final_ = true;  // woken up: back to Read without replaying the count-up
    enter(State::Read, now);
    return;
  }
  if ((state_ == State::Read || state_ == State::Idle) && can_chance()) {
    enter(State::Chance, now);
    chance_t0_ = now;
    chance_done_ = false;
    shuffles_done_ = 0;
  }
  // Not evaluable, No link, Boot and Next ignore a long press: there is no null to show.
}

void Machine::begin_transition(uint32_t now, bool tug) {
  enter(State::Next, now);
  tug_ = tug;
  tr_t0_ = now;
  fall_started_ = false;
  if (tug) {
    tr_phase_ = 0;
    field_.impulse_all(2.5f);
  } else {
    tr_phase_ = 1;
    fall_t0_ = now;
  }
}

void Machine::start_drop_in(uint32_t now) {
  view_ = pending_;
  has_pending_ = false;
  has_view_ = true;
  boot_cords_ = false;
  read_final_ = false;
  chance_done_ = false;
  shuffles_done_ = 0;
  layout_slots(view_, slot_x_);
  for (int i = 0; i < view_.n_cords; ++i) {
    ax_[i] = ax_from_[i] = ax_to_[i] = slot_x_[i];
    to_slot_[i] = slot_cord_[i] = i;
  }
  field_.configure(view_.n_cords, slot_x_, 0.f);
  tr_phase_ = 3;
  drop_t0_ = now;
}

void Machine::retarget(uint32_t now) {
  // Start a glide from wherever each cord is now to the slot in to_slot_.
  for (int i = 0; i < view_.n_cords; ++i) {
    ax_from_[i] = ax_[i];
    ax_to_[i] = slot_x_[to_slot_[i]];
    slot_cord_[to_slot_[i]] = i;
  }
  shuffle_t0_ = now;
}

void Machine::shuffle_slots(uint32_t now) {
  // Fisher-Yates over the slots, deterministic (seed 1549). Colors and values stay with their cords.
  const int n = view_.n_cords;
  int perm[MAX_CORDS];
  for (int i = 0; i < n; ++i) perm[i] = i;
  for (int i = n - 1; i > 0; --i) {
    const int j = static_cast<int>(rnd() % static_cast<uint32_t>(i + 1));
    const int t = perm[i];
    perm[i] = perm[j];
    perm[j] = t;
  }
  for (int i = 0; i < n; ++i) to_slot_[i] = perm[i];
  retarget(now);
}

void Machine::apply_anchors(uint32_t now) {
  const float u = ease_io(progress(now, shuffle_t0_, T_BASE));
  float lift = 0.f;
  if (state_ == State::Next && tug_) {
    const uint32_t t = now - tr_t0_;
    lift = -TUG_LIFT_PX * (ease_out(progress(t, 0, T_FAST)) - ease_io(progress(t, T_BASE, T_FAST)));
  }
  for (int i = 0; i < view_.n_cords && i < field_.count(); ++i) {
    ax_[i] = lerp(ax_from_[i], ax_to_[i], u);
    if (!boot_cords_) field_.set_anchor(i, ax_[i], lift);
  }
}

bool Machine::read_complete(uint32_t now) const {
  if (read_final_) return true;
  int groups = 0;
  for (int g = 0; g < view_.n_groups; ++g) {
    if (view_.groups[g].seg == view_.seg) ++groups;
  }
  return now - read_t0_ >= static_cast<uint32_t>(groups) * READ_STAGGER_MS + T_SLOW;
}

void Machine::tick(uint32_t now) {
  const uint32_t t = now - state_t0_;

  switch (state_) {
    case State::Boot: {
      for (int i = 0; i < BOOT_CORDS; ++i) {
        if (t >= BOOT_PRIMARY_MS + static_cast<uint32_t>(i) * BOOT_STAGGER_MS) field_.release(i);
      }
      const uint32_t done = BOOT_PRIMARY_MS + (BOOT_CORDS - 1) * BOOT_STAGGER_MS + SETTLE_MS;
      if (t >= done) {
        tone_ = Tone::Settle;  // one soft tone when the last cord settles
        if (has_pending_) begin_transition(now, false);
        else enter(State::NoLink, now);
      }
      break;
    }
    case State::Next: {
      if (tr_phase_ == 0) {
        if (now - tr_t0_ >= T_BASE) {
          tr_phase_ = 1;
          fall_t0_ = now;
        }
      }
      if (tr_phase_ == 1) {
        for (int i = 0; i < field_.count(); ++i) {
          if (now - fall_t0_ >= static_cast<uint32_t>(i) * FALL_STAGGER_MS) field_.detach(i);
        }
        if (field_.all_gone()) {
          tr_phase_ = 2;
          drop_t0_ = now;  // reused as the wait start
        }
      }
      if (tr_phase_ == 2) {
        if (has_pending_) {
          start_drop_in(now);
        } else if (now - drop_t0_ >= NEXT_WAIT_MS) {
          enter(State::NoLink, now);
        }
      }
      if (tr_phase_ == 3) {
        for (int i = 0; i < view_.n_cords; ++i) {
          if (now - drop_t0_ >= static_cast<uint32_t>(i) * DROP_STAGGER_MS) field_.release(i);
        }
        const uint32_t done = static_cast<uint32_t>(view_.n_cords) * DROP_STAGGER_MS + SETTLE_MS;
        if (now - drop_t0_ >= done) {
          if (has_pending_) begin_transition(now, false);  // a newer view arrived while this one dropped in
          else if (view_.status == Status::NotEvaluable) enter(State::NotEvaluable, now);
          else enter(State::Read, now);
        }
      }
      break;
    }
    case State::Read:
      if (read_complete(now) && now - last_input_ >= IDLE_AFTER_MS) enter(State::Idle, now);
      break;
    case State::Idle:
      if (reached(now, next_pluck_) && view_.n_cords > 0) {
        field_.pluck(static_cast<int>(rnd() % view_.n_cords), 3.0f);
        next_pluck_ = now + PLUCK_EVERY_MS - 1500 + rnd() % 3000;
      }
      break;
    case State::Chance: {
      const uint32_t ct = now - chance_t0_;
      if (shuffles_done_ < CHANCE_SHUFFLES) {
        const uint32_t start = T_FAST + static_cast<uint32_t>(shuffles_done_) * T_BASE;
        if (ct >= start) {
          shuffle_slots(now);
          ++shuffles_done_;
          tone_ = Tone::Tick;
        }
      } else if (!chance_done_) {
        const uint32_t restore = T_FAST + static_cast<uint32_t>(CHANCE_SHUFFLES) * T_BASE;
        if (ct >= restore) {
          bool identity = true;
          for (int i = 0; i < view_.n_cords; ++i) identity = identity && to_slot_[i] == i;
          if (!identity) {
            for (int i = 0; i < view_.n_cords; ++i) to_slot_[i] = i;
            retarget(now);  // glide back to the real order
          } else if (now - shuffle_t0_ >= T_BASE) {
            chance_done_ = true;  // the real value tick lands
            tone_ = Tone::Real;
          }
        }
      }
      break;
    }
    case State::NotEvaluable:
    case State::NoLink:
      break;
  }

  apply_anchors(now);

  // Fixed 60 Hz physics, bounded work per tick.
  uint32_t elapsed = now - last_tick_;
  if (elapsed > 1000) elapsed = 1000;  // a long stall must not overflow the microsecond accumulator
  last_tick_ = now;
  sim_acc_ += elapsed * 1000u;  // microseconds: 60 Hz without rounding the step to 16 ms
  int steps = 0;
  const bool calm = state_ == State::NotEvaluable;  // hangs still: no wind, extra damping
  while (sim_acc_ >= SIM_STEP_US && steps < MAX_SIM_STEPS_PER_TICK) {
    field_.step(calm ? 0.f : 1.f, calm ? CALM_DAMPING : DAMPING);
    sim_acc_ -= SIM_STEP_US;
    ++steps;
  }
  if (steps == MAX_SIM_STEPS_PER_TICK) sim_acc_ = 0;  // drop the backlog instead of spiraling
}

Scene Machine::scene(uint32_t now) const {
  Scene s{};
  s.state = state_;
  s.t = now - state_t0_;
  s.primary = 1.f;
  s.evaluable = !has_view_ || view_.status != Status::NotEvaluable;
  s.groups_alpha = 0.f;
  switch (state_) {
    case State::Boot:
      s.primary = ease_out(progress(s.t, 0, BOOT_PRIMARY_MS));
      break;
    case State::NoLink:
      s.pulse = 0.5f + 0.5f * sinf(static_cast<float>(s.t) * (2.f * PI_F / 2500.f));
      break;
    case State::Next:
      if (tug_) {
        const uint32_t t = now - tr_t0_;
        s.lift = -TUG_LIFT_PX * (ease_out(progress(t, 0, T_FAST)) - ease_io(progress(t, T_BASE, T_FAST)));
      }
      if (tr_phase_ == 2) s.pulse = 0.5f + 0.5f * sinf(static_cast<float>(now - drop_t0_) * (2.f * PI_F / 2500.f));
      break;
    case State::Read:
    case State::Idle:
      s.groups_alpha = 1.f;
      break;
    case State::Chance:
      s.groups_alpha = 1.f - progress(now - chance_t0_, 0, T_FAST);
      s.chance_done = chance_done_;
      s.chance_cols = chance_done_ ? view_.nul.n_bins : (shuffles_done_ * view_.nul.n_bins + CHANCE_SHUFFLES - 1) / CHANCE_SHUFFLES;
      break;
    case State::NotEvaluable:
      s.evaluable = false;
      break;
  }
  return s;
}

bool Machine::group_sum_display(int g, uint32_t now, uint32_t* shown) const {
  const GroupView& gv = view_.groups[g];
  if (!gv.has_sum) return false;  // null sum: a dash, never a count
  int rank = 0;
  for (int k = 0; k < g; ++k) {
    if (view_.groups[k].seg == gv.seg) ++rank;
  }
  const uint32_t start = read_t0_ + static_cast<uint32_t>(rank) * READ_STAGGER_MS;
  if (read_final_ || state_ != State::Read || reached(now, start + T_SLOW)) {
    *shown = gv.sum;
    return true;
  }
  const float u = ease_out(progress(now, start, T_SLOW));
  uint32_t v = static_cast<uint32_t>(static_cast<float>(gv.sum) * u + 0.5f);
  if (v > gv.sum) v = gv.sum;
  *shown = v;
  return true;
}

float Machine::group_underline(int g, uint32_t now) const {
  int rank = 0;
  for (int k = 0; k < g; ++k) {
    if (view_.groups[k].seg == view_.groups[g].seg) ++rank;
  }
  if (read_final_ || state_ != State::Read) return 1.f;
  return ease_out(progress(now, read_t0_ + static_cast<uint32_t>(rank) * READ_STAGGER_MS, T_BASE));
}

float Machine::chance_column(int k, uint32_t now) const {
  const NullView& nv = view_.nul;
  if (!nv.present || k < 0 || k >= nv.n_bins) return 0.f;
  uint32_t mx = 1;
  for (int b = 0; b < nv.n_bins; ++b) if (nv.bins[b] > mx) mx = nv.bins[b];
  const float final_h = static_cast<float>(nv.bins[k]) / static_cast<float>(mx);
  if (chance_done_) return final_h;  // lands on the real value, never a tween
  if (state_ != State::Chance) return 0.f;
  const int s = reveal_shuffle(k, nv.n_bins);
  const uint32_t start = chance_t0_ + T_FAST + static_cast<uint32_t>(s - 1) * T_BASE;
  return final_h * ease_out(progress(now, start, T_BASE));
}

}  // namespace khipu
