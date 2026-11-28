// view.h: the khipu view (DESIGN.md section 7 contract) as fixed-size C++ structs, and its JSON parser.
// Pure C++ (ArduinoJson only). A null value stays "no value": it is never coerced to 0.
#pragma once

#include <stddef.h>
#include <stdint.h>

namespace khipu {

constexpr int VIEW_MAX_CORDS = 40;
constexpr int VIEW_MAX_GROUPS = 48;
constexpr int VIEW_MAX_BINS = 64;
constexpr int VIEW_MAX_COLORS = 4;

enum class Status : uint8_t { Compatible, NotCompatible, NotEvaluable };
enum class Seg : uint8_t { S1, S2 };

struct CordView {
  uint32_t order = 0;
  bool has_value = false;
  uint32_t value = 0;       // meaningful only when has_value
  uint8_t n_colors = 0;     // 0 = color unknown (drawn grey), 1 = plain, 2+ = alternating segments
  uint8_t rgb[VIEW_MAX_COLORS][3] = {};
  int16_t group_s1 = 0;     // 0 = null in the contract
  int16_t group_s2 = 0;
};

struct GroupView {
  Seg seg = Seg::S2;
  uint32_t from = 0, to = 0;  // cord orders, inclusive
  int16_t i0 = 0, i1 = 0;     // cord indices resolved from the orders
  bool has_sum = false;
  uint32_t sum = 0;           // meaningful only when has_sum (null sum = incomplete, never imputed)
};

struct NullView {
  bool present = false;
  uint32_t n = 0;
  uint8_t n_bins = 0;
  uint32_t bins[VIEW_MAX_BINS] = {};
  float observed = 0.f, p = 0.f, p_bh = 0.f;
};

struct ScoreView {
  bool present = false;
  bool has[4] = {};   // sum, structure, color, round
  float v[4] = {};
};

struct KhipuView {
  char id[40] = {};
  char kh[8] = {};
  bool has_kh = false;
  Status status = Status::NotCompatible;
  char reason[48] = {};
  Seg seg = Seg::S2;  // segmentation the groups, status and null refer to (absent in the JSON means S2)
  uint8_t n_cords = 0;
  CordView cords[VIEW_MAX_CORDS];
  uint8_t n_groups = 0;
  GroupView groups[VIEW_MAX_GROUPS];
  ScoreView score;
  NullView nul;
  int32_t rank = 0;   // 0 = null
  bool placeholder = false;

  // Index of the cord that carries this recorded order, or -1.
  int index_of_order(uint32_t order) const;
  // Group number of cord i under this view's segmentation (0 when null).
  int group_of(int i) const { return seg == Seg::S1 ? cords[i].group_s1 : cords[i].group_s2; }
};

enum class ParseError : uint8_t {
  Ok,
  Json,         // not valid JSON
  Missing,      // a required key is absent
  Type,         // wrong JSON type (e.g. an empty string where an integer or null belongs)
  Enum,         // value outside its enum
  Range,        // number outside its allowed range
  TooMany,      // more cords/groups/bins/colors than the device holds
  Order,        // cord orders not strictly increasing
  GroupSum,     // a group sum that disagrees with the cords (or sums a null as 0)
  Consistency,  // status/reason/score/null/rank/placeholder combination not allowed
};

struct ParseResult {
  ParseError error = ParseError::Ok;
  char detail[40] = {};  // the offending key, for the serial log
  bool ok() const { return error == ParseError::Ok; }
};

const char* parse_error_name(ParseError e);

// Parse one JSON message into out. On failure out is left unspecified and must not be used.
ParseResult parse_view(const char* json, size_t len, KhipuView& out);

}  // namespace khipu
