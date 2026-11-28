// test_main.cpp: host unit tests of the pure core (physics, state machine, view parser) with the
// real contract fixtures from ../contracts/fixtures. Run with: pio test -e native
#include <math.h>
#include <stdio.h>
#include <string.h>

#include <string>
#include <vector>

#include <unity.h>

#include "button.h"
#include "layout.h"
#include "machine.h"
#include "motion.h"
#include "rope.h"
#include "view.h"

using namespace khipu;

#ifndef FIXTURE_DIR
#define FIXTURE_DIR "../contracts/fixtures"
#endif

void setUp() {}
void tearDown() {}

static std::string read_file(const std::string& path) {
  FILE* f = fopen(path.c_str(), "rb");
  TEST_ASSERT_NOT_NULL_MESSAGE(f, path.c_str());
  std::string s;
  char buf[1024];
  size_t n;
  while ((n = fread(buf, 1, sizeof buf, f)) > 0) s.append(buf, n);
  fclose(f);
  return s;
}

static ParseResult parse_fixture(const char* kind, const char* name, KhipuView& v) {
  const std::string s = read_file(std::string(FIXTURE_DIR) + "/" + kind + "/" + name);
  return parse_view(s.data(), s.size(), v);
}

// ---------------------------------------------------------------- motion

void test_easing_endpoints_and_monotonic() {
  TEST_ASSERT_EQUAL_FLOAT(0.f, ease_out(0.f));
  TEST_ASSERT_EQUAL_FLOAT(1.f, ease_out(1.f));
  TEST_ASSERT_EQUAL_FLOAT(0.f, ease_io(0.f));
  TEST_ASSERT_EQUAL_FLOAT(1.f, ease_io(1.f));
  float po = 0.f, pi = 0.f;
  for (int i = 1; i <= 100; ++i) {
    const float t = i / 100.f;
    TEST_ASSERT_TRUE(ease_out(t) >= po);
    TEST_ASSERT_TRUE(ease_io(t) >= pi);
    po = ease_out(t);
    pi = ease_io(t);
  }
  // cubic-bezier(.2,.8,.2,1) arrives fast: well past half way at t = 0.3
  TEST_ASSERT_TRUE(ease_out(0.3f) > 0.6f);
  // cubic-bezier(.65,0,.35,1) is symmetric: exactly half way at t = 0.5
  TEST_ASSERT_FLOAT_WITHIN(0.01f, 0.5f, ease_io(0.5f));
}

void test_tokens() {
  TEST_ASSERT_EQUAL_UINT32(140, T_FAST);
  TEST_ASSERT_EQUAL_UINT32(320, T_BASE);
  TEST_ASSERT_EQUAL_UINT32(900, T_SLOW);
  TEST_ASSERT_EQUAL_FLOAT(0.35f, GRAVITY);
  TEST_ASSERT_EQUAL_FLOAT(0.985f, DAMPING);
  TEST_ASSERT_EQUAL_INT(3, PASSES);
  TEST_ASSERT_EQUAL_FLOAT(0.04f, WIND);
}

// ---------------------------------------------------------------- rope

static void field30(RopeField& f) {
  float ax[30];
  for (int i = 0; i < 30; ++i) ax[i] = 12.f + i * 10.f;
  f.configure(30, ax, 0.f);
  for (int i = 0; i < 30; ++i) f.release(i);
}

void test_rope_hangs_taut_and_settles() {
  RopeField f;
  field30(f);
  for (int i = 0; i < 900; ++i) f.step(0.f);  // no wind: must come to rest
  const float seg = ROPE_LENGTH / (ROPE_POINTS - 1);
  for (int i = 0; i < 30; ++i) {
    const Rope& r = f.rope(i);
    TEST_ASSERT_EQUAL(RopePhase::Hanging, r.phase);
    for (int j = 0; j < ROPE_POINTS; ++j) {
      TEST_ASSERT_TRUE(isfinite(r.p[j].x) && isfinite(r.p[j].y));
      TEST_ASSERT_FLOAT_WITHIN(0.05f, r.anchor_x, r.p[j].x);  // hangs straight without wind
    }
    for (int j = 0; j + 1 < ROPE_POINTS; ++j) {
      const float dx = r.p[j + 1].x - r.p[j].x, dy = r.p[j + 1].y - r.p[j].y;
      TEST_ASSERT_TRUE(sqrtf(dx * dx + dy * dy) <= seg * 1.02f);  // never stretched
    }
    TEST_ASSERT_FLOAT_WITHIN(2.0f, ROPE_LENGTH, r.p[ROPE_POINTS - 1].y);  // tip about 150 px down
  }
  TEST_ASSERT_TRUE(f.last_motion() < 0.01f);
}

void test_rope_wind_sways_but_stays_bounded() {
  RopeField f;
  field30(f);
  float min_x = 1e9f, max_x = -1e9f;
  for (int i = 0; i < 1200; ++i) {
    f.step(1.f);
    if (i > 300) {
      const float x = f.rope(7).p[ROPE_POINTS - 1].x - f.rope(7).anchor_x;
      if (x < min_x) min_x = x;
      if (x > max_x) max_x = x;
    }
  }
  TEST_ASSERT_TRUE(max_x - min_x > 1.0f);   // it moves
  TEST_ASSERT_TRUE(max_x - min_x < 60.0f);  // it does not fly off
}

void test_rope_pluck_swings_then_decays() {
  RopeField f;
  field30(f);
  for (int i = 0; i < 600; ++i) f.step(0.f);
  f.pluck(3, 3.0f);
  float peak = 0.f;
  for (int i = 0; i < 60; ++i) {
    f.step(0.f);
    const float d = fabsf(f.rope(3).p[ROPE_POINTS - 1].x - f.rope(3).anchor_x);
    if (d > peak) peak = d;
  }
  TEST_ASSERT_TRUE(peak > 3.0f);
  for (int i = 0; i < 2400; ++i) f.step(0.f);
  TEST_ASSERT_FLOAT_WITHIN(0.5f, 0.f, f.rope(3).p[ROPE_POINTS - 1].x - f.rope(3).anchor_x);
}

void test_rope_detach_falls_off() {
  RopeField f;
  field30(f);
  for (int i = 0; i < 100; ++i) f.step(0.f);
  for (int i = 0; i < 30; ++i) f.detach(i);
  TEST_ASSERT_FALSE(f.all_gone());
  for (int i = 0; i < 600 && !f.all_gone(); ++i) f.step(0.f);
  TEST_ASSERT_TRUE(f.all_gone());
}

// ---------------------------------------------------------------- button

void test_button_short_and_long() {
  Button b;
  uint32_t t = 0;
  auto run = [&](bool down, uint32_t ms) {
    ButtonEvent last = ButtonEvent::None;
    int shorts = 0, longs = 0;
    for (uint32_t i = 0; i < ms; ++i) {
      ButtonEvent e = b.update(++t, down);
      if (e == ButtonEvent::Short) ++shorts;
      if (e == ButtonEvent::Long) ++longs;
      (void)last;
    }
    return std::pair<int, int>(shorts, longs);
  };
  run(false, 100);
  auto a = run(true, 300);   // held 300 ms: nothing yet
  TEST_ASSERT_EQUAL(0, a.first + a.second);
  a = run(false, 100);       // released: one short press
  TEST_ASSERT_EQUAL(1, a.first);
  TEST_ASSERT_EQUAL(0, a.second);
  a = run(true, 1200);       // held past 0.8 s: exactly one long press, no short on release
  TEST_ASSERT_EQUAL(1, a.second);
  a = run(false, 100);
  TEST_ASSERT_EQUAL(0, a.first);
  // a 10 ms bounce is not a press
  a = run(true, 10);
  auto c = run(false, 100);
  TEST_ASSERT_EQUAL(0, a.first + c.first + c.second);
}

// ---------------------------------------------------------------- parser

void test_parse_valid_fixtures() {
  static const char* names[] = {"QU1001.json", "placeholder_compatible_full.json",
                                "placeholder_not_compatible.json", "placeholder_not_evaluable.json"};
  for (const char* n : names) {
    KhipuView v;
    ParseResult r = parse_fixture("valid", n, v);
    char msg[128];
    snprintf(msg, sizeof msg, "%s: %s at %s", n, parse_error_name(r.error), r.detail);
    TEST_ASSERT_TRUE_MESSAGE(r.ok(), msg);
  }
}

void test_parse_qu1001_contents() {
  KhipuView v;
  TEST_ASSERT_TRUE(parse_fixture("valid", "QU1001.json", v).ok());
  TEST_ASSERT_EQUAL_STRING("QU1001", v.id);
  TEST_ASSERT_FALSE(v.has_kh);  // the public model has no KH code
  TEST_ASSERT_EQUAL(Status::Compatible, v.status);
  TEST_ASSERT_EQUAL(26, v.n_cords);
  TEST_ASSERT_EQUAL(2, v.cords[1].n_colors);  // W:KB is two alternating segments, never averaged
  TEST_ASSERT_EQUAL(152, v.cords[1].rgb[1][0]);
  TEST_ASSERT_TRUE(v.cords[0].has_value);
  TEST_ASSERT_EQUAL_UINT32(400, v.cords[0].value);
  // the S2 sums of the model: 360, 440 ... must be there
  bool s360 = false, s440 = false;
  for (int g = 0; g < v.n_groups; ++g) {
    if (v.groups[g].seg == Seg::S2 && v.groups[g].has_sum) {
      s360 = s360 || v.groups[g].sum == 360;
      s440 = s440 || v.groups[g].sum == 440;
    }
  }
  TEST_ASSERT_TRUE(s360 && s440);
}

void test_parse_null_is_never_zero() {
  KhipuView v;
  TEST_ASSERT_TRUE(parse_fixture("valid", "placeholder_not_evaluable.json", v).ok());
  TEST_ASSERT_EQUAL(Status::NotEvaluable, v.status);
  TEST_ASSERT_EQUAL_STRING("null_value_in_candidate_stretch", v.reason);
  TEST_ASSERT_FALSE(v.cords[1].has_value);   // value null stays "no value"
  TEST_ASSERT_EQUAL(0, v.cords[5].n_colors);  // rgb null
  TEST_ASSERT_FALSE(v.groups[0].has_sum);     // a sum with a null inside is null, not imputed
  TEST_ASSERT_FALSE(v.score.present);
  TEST_ASSERT_FALSE(v.nul.present);
  TEST_ASSERT_EQUAL(0, v.rank);
}

void test_parse_null_summary() {
  KhipuView v;
  TEST_ASSERT_TRUE(parse_fixture("valid", "placeholder_compatible_full.json", v).ok());
  TEST_ASSERT_TRUE(v.nul.present);
  TEST_ASSERT_EQUAL(20, v.nul.n_bins);
  TEST_ASSERT_EQUAL_UINT32(1000, v.nul.n);
  TEST_ASSERT_FLOAT_WITHIN(1e-6f, 0.003f, v.nul.p);
  TEST_ASSERT_FLOAT_WITHIN(1e-6f, 0.04f, v.nul.p_bh);
  TEST_ASSERT_EQUAL(1, v.rank);
  TEST_ASSERT_TRUE(v.placeholder);
  TEST_ASSERT_TRUE(v.score.present);
  TEST_ASSERT_FLOAT_WITHIN(1e-6f, 0.91f, v.score.v[0]);
}

void test_parse_rejects_every_invalid_fixture() {
  static const char* names[] = {
      "compatible_with_reason_set.json",   "duplicate_cord_order.json",
      "group_sum_does_not_match_cords.json", "not_evaluable_with_rank.json",
      "not_evaluable_without_reason.json", "null_cord_summed_as_zero.json",
      "p_value_above_one.json",            "placeholder_false_with_placeholder_id.json",
      "placeholder_flag_missing.json",     "rgb_channel_out_of_range.json",
      "status_not_in_enum.json",           "value_empty_string_instead_of_null.json",
      "value_negative.json"};
  for (const char* n : names) {
    KhipuView v;
    ParseResult r = parse_fixture("invalid", n, v);
    TEST_ASSERT_FALSE_MESSAGE(r.ok(), n);
  }
}

void test_parse_garbage() {
  KhipuView v;
  const char* bad[] = {"", "not json", "{", "[]", "{\"id\":\"QU1001\"}", "null", "{\"cords\":5}"};
  for (const char* b : bad) {
    TEST_ASSERT_FALSE_MESSAGE(parse_view(b, strlen(b), v).ok(), b);
  }
  // too many cords is refused, not truncated
  std::string s = "{\"id\":\"QU1001\",\"kh\":null,\"status\":\"not_compatible\",\"reason\":null,\"cords\":[";
  for (int i = 1; i <= VIEW_MAX_CORDS + 1; ++i) {
    if (i > 1) s += ",";
    s += "{\"order\":" + std::to_string(i) + ",\"color\":null,\"rgb\":null,\"value\":1,\"group_s1\":1,\"group_s2\":1}";
  }
  s += "],\"groups\":[],\"score\":null,\"null\":null,\"rank\":null,\"placeholder\":false}";
  ParseResult r = parse_view(s.data(), s.size(), v);
  TEST_ASSERT_EQUAL(ParseError::TooMany, r.error);
}

// ---------------------------------------------------------------- layout and knots

void test_knots_locke() {
  Knot k[MAX_KNOTS];
  TEST_ASSERT_EQUAL(0, knots_for_value(0, k));
  TEST_ASSERT_EQUAL(1, knots_for_value(1, k));
  TEST_ASSERT_EQUAL(KnotKind::Eight, k[0].kind);          // 1 = figure-eight
  TEST_ASSERT_EQUAL(1, knots_for_value(7, k));
  TEST_ASSERT_EQUAL(KnotKind::Long, k[0].kind);           // 2-9 = long knot
  TEST_ASSERT_EQUAL(9, knots_for_value(360, k));          // 3 hundreds + 6 tens
  TEST_ASSERT_EQUAL(2, knots_for_value(1002, k));         // 1 thousand + the long knot for the 2
  int n = knots_for_value(9999, k);
  TEST_ASSERT_TRUE(n <= MAX_KNOTS);
  for (int i = 1; i < n; ++i) TEST_ASSERT_TRUE(k[i].t > k[i - 1].t);  // ordered down the cord
}

void test_layout_slots() {
  KhipuView v;
  TEST_ASSERT_TRUE(parse_fixture("valid", "QU1001.json", v).ok());
  float x[VIEW_MAX_CORDS];
  layout_slots(v, x);
  for (int i = 0; i < v.n_cords; ++i) {
    TEST_ASSERT_TRUE(x[i] >= 11.9f && x[i] <= 308.1f);
    if (i) TEST_ASSERT_TRUE(x[i] > x[i - 1]);
  }
  // a group change opens a wider gap than a plain step
  float plain = 1e9f, wide = 0.f;
  for (int i = 1; i < v.n_cords; ++i) {
    const float step = x[i] - x[i - 1];
    if (v.group_of(i) != v.group_of(i - 1)) wide = step;
    else if (step < plain) plain = step;
  }
  TEST_ASSERT_TRUE(wide > plain);
}

// ---------------------------------------------------------------- state machine

struct Rig {
  Machine m;
  uint32_t now = 1000;
  Tone last_tone = Tone::None;
  bool saw_real = false, saw_settle = false, saw_low = false, saw_next_tone = false;
  int ticks_seen = 0;
  std::vector<State> trace;

  void begin() { m.begin(now); }
  void run(uint32_t ms) {
    const uint32_t end = now + ms;
    while (now < end) {
      now += 16;
      m.tick(now);
      Tone t = m.take_tone();
      if (t == Tone::Real) saw_real = true;
      if (t == Tone::Settle) saw_settle = true;
      if (t == Tone::Low) saw_low = true;
      if (t == Tone::Next) saw_next_tone = true;
      if (t == Tone::Tick) ++ticks_seen;
      if (trace.empty() || trace.back() != m.state()) trace.push_back(m.state());
    }
  }
  bool visited(State s) const {
    for (State x : trace) if (x == s) return true;
    return false;
  }
};

static KhipuView load(const char* kind, const char* name) {
  KhipuView v;
  TEST_ASSERT_TRUE_MESSAGE(parse_fixture(kind, name, v).ok(), name);
  return v;
}

void test_machine_boot_without_data_ends_no_link() {
  Rig r;
  r.begin();
  TEST_ASSERT_EQUAL(State::Boot, r.m.state());
  r.run(400);
  TEST_ASSERT_TRUE(r.m.scene(r.now).primary > 0.0f && r.m.scene(r.now).primary < 1.0f);  // cord drawing left to right
  r.run(3000);
  TEST_ASSERT_EQUAL(State::NoLink, r.m.state());
  TEST_ASSERT_TRUE(r.saw_settle);
  r.run(2000);
  TEST_ASSERT_TRUE(r.m.ropes().all_gone());  // primary cord only
  const Scene s = r.m.scene(r.now);
  TEST_ASSERT_TRUE(s.pulse >= 0.f && s.pulse <= 1.f);
}

void test_machine_data_reaches_read_and_counts_to_real_sums() {
  Rig r;
  r.begin();
  r.m.on_view(load("valid", "QU1001.json"), r.now);
  r.run(2500);
  TEST_ASSERT_TRUE(r.visited(State::Boot));
  // run until Read starts
  for (int i = 0; i < 400 && r.m.state() != State::Read && r.m.state() != State::Idle; ++i) r.run(50);
  TEST_ASSERT_TRUE(r.visited(State::Next));
  TEST_ASSERT_EQUAL(State::Read, r.m.state());
  const KhipuView& v = r.m.view();
  int g360 = -1;
  for (int g = 0; g < v.n_groups; ++g) {
    if (v.groups[g].seg == Seg::S2 && v.groups[g].has_sum && v.groups[g].sum == 360) g360 = g;
  }
  TEST_ASSERT_TRUE(g360 >= 0);
  // right at the start of Read the count is still below the real value
  uint32_t shown = 999999;
  TEST_ASSERT_TRUE(r.m.group_sum_display(g360, r.now, &shown));
  TEST_ASSERT_TRUE(shown < 360);
  r.run(2200);
  TEST_ASSERT_TRUE(r.m.group_sum_display(g360, r.now, &shown));
  TEST_ASSERT_EQUAL_UINT32(360, shown);  // an animated number lands on the real value
  // and a cord's chance of being summed as zero does not exist: a mid-tween is never final
  TEST_ASSERT_EQUAL_FLOAT(1.f, r.m.group_underline(g360, r.now));
}

void test_machine_null_sum_never_counts() {
  Rig r;
  r.begin();
  r.m.on_view(load("valid", "placeholder_not_evaluable.json"), r.now);
  r.run(8000);
  TEST_ASSERT_EQUAL(State::NotEvaluable, r.m.state());
  uint32_t shown = 7;
  for (int g = 0; g < r.m.view().n_groups; ++g) {
    if (!r.m.view().groups[g].has_sum) TEST_ASSERT_FALSE(r.m.group_sum_display(g, r.now, &shown));
  }
  TEST_ASSERT_TRUE(r.saw_low);
  const Scene s = r.m.scene(r.now);
  TEST_ASSERT_FALSE(s.evaluable);       // cords grey and dashed
  TEST_ASSERT_EQUAL_FLOAT(0.f, s.groups_alpha);
  // they hang still: no wind, so every tip sits under its anchor
  r.run(9000);  // the swing left over from the drop-in dies out (no wind in this state)
  for (int i = 0; i < r.m.ropes().count(); ++i) {
    const Rope& rp = r.m.ropes().rope(i);
    TEST_ASSERT_FLOAT_WITHIN(0.5f, rp.anchor_x, rp.p[ROPE_POINTS - 1].x);
  }
  r.run(1000);
  for (int i = 0; i < r.m.ropes().count(); ++i) {
    // still: nothing moves between two looks
    TEST_ASSERT_TRUE(r.m.ropes().last_motion() < 0.05f);
  }
  // a long press has no null to show
  r.m.on_long_press(r.now);
  r.run(500);
  TEST_ASSERT_EQUAL(State::NotEvaluable, r.m.state());
}

void test_machine_idle_after_four_seconds_and_pluck() {
  Rig r;
  r.begin();
  r.m.on_view(load("valid", "QU1001.json"), r.now);
  for (int i = 0; i < 400 && r.m.state() != State::Read; ++i) r.run(50);
  r.run(5200);
  TEST_ASSERT_EQUAL(State::Idle, r.m.state());
  r.run(12000);
  TEST_ASSERT_EQUAL(State::Idle, r.m.state());  // plucks happen without leaving Idle
}

void test_machine_short_press_next_candidate() {
  Rig r;
  r.begin();
  r.m.on_view(load("valid", "placeholder_compatible_full.json"), r.now);
  for (int i = 0; i < 400 && r.m.state() != State::Read; ++i) r.run(50);
  TEST_ASSERT_EQUAL(State::Read, r.m.state());
  r.m.on_short_press(r.now);
  TEST_ASSERT_TRUE(r.m.take_want_next());  // the device asks the laptop for the next view
  TEST_ASSERT_FALSE(r.m.take_want_next());
  r.run(100);
  TEST_ASSERT_EQUAL(State::Next, r.m.state());
  TEST_ASSERT_TRUE(r.m.scene(r.now).lift < -1.0f);  // the khipu lifts
  r.run(1500);
  TEST_ASSERT_TRUE(r.m.ropes().all_gone());          // cords fell off the bottom
  r.m.on_view(load("valid", "placeholder_not_compatible.json"), r.now);
  for (int i = 0; i < 200 && r.m.state() == State::Next; ++i) r.run(50);
  TEST_ASSERT_EQUAL(State::Read, r.m.state());
  TEST_ASSERT_EQUAL_STRING("PLACEHOLDER-NOT-COMPATIBLE", r.m.view().id);
  TEST_ASSERT_TRUE(r.saw_next_tone);
}

void test_machine_next_without_data_goes_no_link() {
  Rig r;
  r.begin();
  r.m.on_view(load("valid", "placeholder_not_compatible.json"), r.now);
  for (int i = 0; i < 400 && r.m.state() != State::Read; ++i) r.run(50);
  r.m.on_short_press(r.now);
  r.run(6000);
  TEST_ASSERT_EQUAL(State::NoLink, r.m.state());
}

void test_machine_chance_shuffles_and_lands() {
  Rig r;
  r.begin();
  r.m.on_view(load("valid", "placeholder_compatible_full.json"), r.now);
  for (int i = 0; i < 400 && r.m.state() != State::Read; ++i) r.run(50);
  r.run(200);
  r.m.on_long_press(r.now);
  TEST_ASSERT_EQUAL(State::Chance, r.m.state());
  const int n = r.m.view().n_cords;
  r.run(1500);
  // mid-shuffle: groups faded, a few columns revealed, not done, cords are permuted
  Scene s = r.m.scene(r.now);
  TEST_ASSERT_EQUAL_FLOAT(0.f, s.groups_alpha);
  TEST_ASSERT_FALSE(s.chance_done);
  TEST_ASSERT_TRUE(s.chance_cols > 0 && s.chance_cols < r.m.view().nul.n_bins);
  bool seen[MAX_CORDS] = {};
  for (int sl = 0; sl < n; ++sl) {
    const int c = r.m.cord_at_slot(sl);
    TEST_ASSERT_TRUE(c >= 0 && c < n);
    TEST_ASSERT_FALSE(seen[c]);  // a permutation: every cord in exactly one slot
    seen[c] = true;
  }
  r.run(7000);
  s = r.m.scene(r.now);
  TEST_ASSERT_TRUE(s.chance_done);
  TEST_ASSERT_TRUE(r.saw_real);
  TEST_ASSERT_EQUAL(CHANCE_SHUFFLES, r.ticks_seen);
  TEST_ASSERT_EQUAL(r.m.view().nul.n_bins, s.chance_cols);
  // every cord is back in its real slot and the columns land on the real bin heights
  for (int sl = 0; sl < n; ++sl) TEST_ASSERT_EQUAL(sl, r.m.cord_at_slot(sl));
  float slots[VIEW_MAX_CORDS];
  layout_slots(r.m.view(), slots);
  for (int i = 0; i < n; ++i) TEST_ASSERT_FLOAT_WITHIN(0.01f, slots[i], r.m.anchor_x(i));
  uint32_t mx = 0;
  for (int b = 0; b < r.m.view().nul.n_bins; ++b) if (r.m.view().nul.bins[b] > mx) mx = r.m.view().nul.bins[b];
  for (int b = 0; b < r.m.view().nul.n_bins; ++b) {
    TEST_ASSERT_FLOAT_WITHIN(1e-6f, static_cast<float>(r.m.view().nul.bins[b]) / mx, r.m.chance_column(b, r.now));
  }
  // long press again returns to Read with the real sums shown at once (no replayed count)
  r.m.on_long_press(r.now);
  TEST_ASSERT_EQUAL(State::Read, r.m.state());
  uint32_t shown = 0;
  for (int g = 0; g < r.m.view().n_groups; ++g) {
    if (r.m.view().groups[g].has_sum) {
      TEST_ASSERT_TRUE(r.m.group_sum_display(g, r.now, &shown));
      TEST_ASSERT_EQUAL_UINT32(r.m.view().groups[g].sum, shown);
    }
  }
}

void test_machine_shuffle_is_deterministic() {
  uint32_t a[MAX_CORDS], b[MAX_CORDS];
  for (int run = 0; run < 2; ++run) {
    Rig r;
    r.begin();
    r.m.on_view(load("valid", "placeholder_compatible_full.json"), r.now);
    for (int i = 0; i < 400 && r.m.state() != State::Read; ++i) r.run(50);
    r.m.on_long_press(r.now);
    r.run(1000);
    for (int sl = 0; sl < 8; ++sl) (run ? b : a)[sl] = static_cast<uint32_t>(r.m.cord_at_slot(sl));
  }
  TEST_ASSERT_EQUAL_UINT32_ARRAY(a, b, 8);
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_easing_endpoints_and_monotonic);
  RUN_TEST(test_tokens);
  RUN_TEST(test_rope_hangs_taut_and_settles);
  RUN_TEST(test_rope_wind_sways_but_stays_bounded);
  RUN_TEST(test_rope_pluck_swings_then_decays);
  RUN_TEST(test_rope_detach_falls_off);
  RUN_TEST(test_button_short_and_long);
  RUN_TEST(test_parse_valid_fixtures);
  RUN_TEST(test_parse_qu1001_contents);
  RUN_TEST(test_parse_null_is_never_zero);
  RUN_TEST(test_parse_null_summary);
  RUN_TEST(test_parse_rejects_every_invalid_fixture);
  RUN_TEST(test_parse_garbage);
  RUN_TEST(test_knots_locke);
  RUN_TEST(test_layout_slots);
  RUN_TEST(test_machine_boot_without_data_ends_no_link);
  RUN_TEST(test_machine_data_reaches_read_and_counts_to_real_sums);
  RUN_TEST(test_machine_null_sum_never_counts);
  RUN_TEST(test_machine_idle_after_four_seconds_and_pluck);
  RUN_TEST(test_machine_short_press_next_candidate);
  RUN_TEST(test_machine_next_without_data_goes_no_link);
  RUN_TEST(test_machine_chance_shuffles_and_lands);
  RUN_TEST(test_machine_shuffle_is_deterministic);
  return UNITY_END();
}
