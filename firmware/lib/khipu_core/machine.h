// machine.h: the device state machine of DESIGN.md section 4 (Boot, Idle, Next, Read, Chance,
// Not evaluable, No link) driving the rope field, with the section 2 motion tokens. Pure C++.
// The machine owns time-based animation only; it draws nothing. The renderer reads its outputs.
#pragma once

#include <stdint.h>

#include "layout.h"
#include "motion.h"
#include "rope.h"
#include "view.h"

namespace khipu {

enum class State : uint8_t { Boot, Idle, Next, Read, Chance, NotEvaluable, NoLink };
enum class Tone : uint8_t { None, Settle, Next, Tick, Real, Low };

constexpr uint32_t IDLE_AFTER_MS = 4000;     // no input for 4 s
constexpr uint32_t PLUCK_EVERY_MS = 8000;    // one cord plucked about every 8 s in Idle
constexpr int BOOT_CORDS = 16;               // neutral cords dropped while there is no data yet
constexpr uint32_t BOOT_PRIMARY_MS = 600;
constexpr uint32_t BOOT_STAGGER_MS = 40;
constexpr uint32_t DROP_STAGGER_MS = 40;
constexpr uint32_t FALL_STAGGER_MS = 30;
constexpr uint32_t SETTLE_MS = 700;          // after the last cord drops
constexpr uint32_t NEXT_WAIT_MS = 3000;      // wait for the next view before showing No link
constexpr uint32_t READ_STAGGER_MS = 60;     // per group, underline and count-up
constexpr int CHANCE_SHUFFLES = 20;          // one histogram column per shuffle (20 bins)
constexpr float TUG_LIFT_PX = 6.f;

// What a screen has to know to draw one frame.
struct Scene {
  State state;
  uint32_t t;                // ms since entering the state
  float primary;             // 0..1: how much of the primary cord is drawn
  float lift;                // px the whole khipu is lifted (tug), <= 0 means up
  float pulse;               // 0..1 slow pulse of the primary cord (No link / waiting)
  bool evaluable;            // false: cords grey and dashed, hanging still
  float groups_alpha;        // 0..1: underlines and sums visible (fades out while shuffling)
  int chance_cols;           // histogram columns revealed so far (final: n_bins)
  bool chance_done;          // the real value tick has landed
};

class Machine {
 public:
  void begin(uint32_t now);

  // A parsed, validated view arrived from the laptop.
  void on_view(const KhipuView& v, uint32_t now);
  void on_short_press(uint32_t now);
  void on_long_press(uint32_t now);
  // Advance time. Runs fixed 60 Hz physics steps (at most MAX_SIM_STEPS_PER_TICK per call).
  void tick(uint32_t now);

  State state() const { return state_; }
  uint32_t state_time(uint32_t now) const { return now - state_t0_; }
  Scene scene(uint32_t now) const;
  const KhipuView& view() const { return view_; }
  bool has_view() const { return has_view_; }
  const RopeField& ropes() const { return field_; }
  // true while the hanging cords are the neutral boot set rather than the cords of view().
  bool boot_cords() const { return boot_cords_; }

  // Which cord slot (index into view cords) sits in screen slot s right now (the shuffle permutation).
  int cord_at_slot(int s) const { return slot_cord_[s]; }
  // Current anchor x of cord i (follows the shuffle animation).
  float anchor_x(int i) const { return ax_[i]; }

  // The value a group sum shows at time now: counts up to the real value, lands on it (never a tween
  // as data after the animation). Returns false when the sum is null (draw a dash, no count).
  bool group_sum_display(int g, uint32_t now, uint32_t* shown) const;
  // Underline progress 0..1 of group g.
  float group_underline(int g, uint32_t now) const;
  // Height 0..1 (of the tallest bin) of histogram column k at time now. Lands on the real bin height.
  float chance_column(int k, uint32_t now) const;

  // One-shot outputs.
  bool take_want_next() { const bool w = want_next_; want_next_ = false; return w; }
  Tone take_tone() { const Tone t = tone_; tone_ = Tone::None; return t; }

 private:
  void enter(State s, uint32_t now);
  void begin_transition(uint32_t now, bool tug);
  void start_drop_in(uint32_t now);
  void retarget(uint32_t now);
  void shuffle_slots(uint32_t now);
  void apply_anchors(uint32_t now);
  uint32_t rnd();
  bool can_chance() const;
  bool read_complete(uint32_t now) const;

  State state_ = State::Boot;
  uint32_t state_t0_ = 0;
  uint32_t last_tick_ = 0;
  uint32_t sim_acc_ = 0;
  uint32_t last_input_ = 0;
  uint32_t rng_ = 1549;

  KhipuView view_;
  KhipuView pending_;
  bool has_view_ = false;
  bool has_pending_ = false;
  bool want_next_ = false;
  Tone tone_ = Tone::None;

  RopeField field_;
  float slot_x_[MAX_CORDS] = {};   // x of each screen slot (from layout)
  float ax_[MAX_CORDS] = {};       // current anchor x per cord
  int slot_cord_[MAX_CORDS] = {};  // cord index at each slot
  int to_slot_[MAX_CORDS] = {};    // slot each cord is heading to
  float ax_from_[MAX_CORDS] = {};  // shuffle animation start x per cord
  float ax_to_[MAX_CORDS] = {};    // shuffle animation end x per cord
  uint32_t shuffle_t0_ = 0;
  int shuffles_done_ = 0;

  // Transition (Next) bookkeeping.
  bool tug_ = false;
  uint32_t tr_t0_ = 0;      // transition start
  int tr_phase_ = 0;        // 0 tug, 1 fall out, 2 wait, 3 drop in
  uint32_t drop_t0_ = 0;
  uint32_t fall_t0_ = 0;
  bool fall_started_ = false;

  uint32_t read_t0_ = 0;
  bool read_final_ = false;  // groups already shown: no re-animation (back from Idle or Chance)

  uint32_t chance_t0_ = 0;
  bool chance_done_ = false;

  uint32_t next_pluck_ = 0;
  bool boot_cords_ = false;  // the current rope set is the neutral boot set
};

}  // namespace khipu
