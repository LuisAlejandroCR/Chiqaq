// view.cpp: JSON parser and validator for the khipu view contract (DESIGN.md section 7).
// Mirrors contracts/khipu_view.schema.json and the semantic rules of contracts/validate.py.
#include "view.h"

#include <ArduinoJson.h>
#include <string.h>

namespace khipu {

namespace {

ParseResult fail(ParseError e, const char* key) {
  ParseResult r;
  r.error = e;
  strncpy(r.detail, key, sizeof(r.detail) - 1);
  return r;
}

bool has(JsonObjectConst o, const char* k) { return o[k].is<JsonVariantConst>(); }

bool is_digits(const char* s, int from, int to) {
  for (int i = from; i < to; ++i) {
    if (s[i] < '0' || s[i] > '9') return false;
  }
  return true;
}

bool id_ok(const char* id, bool placeholder) {
  const size_t n = strlen(id);
  if (placeholder) return n > 12 && strncmp(id, "PLACEHOLDER-", 12) == 0;
  return (n == 6 || n == 7) && id[0] == 'Q' && id[1] == 'U' && is_digits(id, 2, static_cast<int>(n));
}

// A JSON number in [0,1], or null when allow_null. Sets *present.
ParseResult unit(JsonVariantConst v, const char* key, bool allow_null, bool* present, float* out) {
  if (v.isNull()) {
    if (!allow_null) return fail(ParseError::Type, key);
    *present = false;
    return {};
  }
  if (!v.is<float>()) return fail(ParseError::Type, key);
  const float f = v.as<float>();
  if (f < 0.f || f > 1.f) return fail(ParseError::Range, key);
  *present = true;
  *out = f;
  return {};
}

ParseResult triple(JsonArrayConst a, uint8_t out[3]) {
  if (a.size() != 3) return fail(ParseError::Type, "rgb");
  for (int c = 0; c < 3; ++c) {
    JsonVariantConst ch = a[c];
    if (!ch.is<long>()) return fail(ParseError::Type, "rgb");
    const long v = ch.as<long>();
    if (v < 0 || v > 255) return fail(ParseError::Range, "rgb");
    out[c] = static_cast<uint8_t>(v);
  }
  return {};
}

ParseResult parse_cord(JsonObjectConst c, CordView& o) {
  static const char* const need[] = {"order", "color", "rgb", "value", "group_s1", "group_s2"};
  for (const char* k : need) {
    if (!has(c, k)) return fail(ParseError::Missing, k);
  }
  if (!c["order"].is<long>()) return fail(ParseError::Type, "order");
  if (c["order"].as<long>() < 1) return fail(ParseError::Range, "order");
  o.order = static_cast<uint32_t>(c["order"].as<long>());

  JsonVariantConst val = c["value"];
  if (val.isNull()) {
    o.has_value = false;  // null is never coerced to 0
  } else {
    if (!val.is<long>()) return fail(ParseError::Type, "value");
    if (val.as<long>() < 0) return fail(ParseError::Range, "value");
    o.has_value = true;
    o.value = static_cast<uint32_t>(val.as<long>());
  }

  JsonVariantConst col = c["color"];
  if (!col.isNull() && !col.is<const char*>()) return fail(ParseError::Type, "color");

  JsonVariantConst rgb = c["rgb"];
  o.n_colors = 0;
  if (!rgb.isNull()) {
    if (!rgb.is<JsonArrayConst>()) return fail(ParseError::Type, "rgb");
    JsonArrayConst a = rgb.as<JsonArrayConst>();
    if (a.size() > 0 && a[0].is<JsonArrayConst>()) {
      if (a.size() < 2) return fail(ParseError::Type, "rgb");
      if (a.size() > VIEW_MAX_COLORS) return fail(ParseError::TooMany, "rgb");
      for (size_t k = 0; k < a.size(); ++k) {
        if (!a[k].is<JsonArrayConst>()) return fail(ParseError::Type, "rgb");
        ParseResult r = triple(a[k].as<JsonArrayConst>(), o.rgb[k]);
        if (!r.ok()) return r;
      }
      o.n_colors = static_cast<uint8_t>(a.size());
    } else {
      ParseResult r = triple(a, o.rgb[0]);
      if (!r.ok()) return r;
      o.n_colors = 1;
    }
  }

  const char* gk[2] = {"group_s1", "group_s2"};
  int16_t* gv[2] = {&o.group_s1, &o.group_s2};
  for (int g = 0; g < 2; ++g) {
    JsonVariantConst v = c[gk[g]];
    if (v.isNull()) {
      *gv[g] = 0;
    } else {
      if (!v.is<long>()) return fail(ParseError::Type, gk[g]);
      if (v.as<long>() < 1 || v.as<long>() > 32000) return fail(ParseError::Range, gk[g]);
      *gv[g] = static_cast<int16_t>(v.as<long>());
    }
  }
  return {};
}

}  // namespace

int KhipuView::index_of_order(uint32_t order) const {
  for (int i = 0; i < n_cords; ++i) {
    if (cords[i].order == order) return i;
  }
  return -1;
}

const char* parse_error_name(ParseError e) {
  switch (e) {
    case ParseError::Ok: return "ok";
    case ParseError::Json: return "json";
    case ParseError::Missing: return "missing";
    case ParseError::Type: return "type";
    case ParseError::Enum: return "enum";
    case ParseError::Range: return "range";
    case ParseError::TooMany: return "too_many";
    case ParseError::Order: return "order";
    case ParseError::GroupSum: return "group_sum";
    case ParseError::Consistency: return "consistency";
  }
  return "?";
}

ParseResult parse_view(const char* json, size_t len, KhipuView& out) {
  out = KhipuView();
  JsonDocument doc;
  if (deserializeJson(doc, json, len)) return fail(ParseError::Json, "<root>");
  JsonObjectConst root = doc.as<JsonObjectConst>();
  if (root.isNull()) return fail(ParseError::Type, "<root>");

  static const char* const need[] = {"id", "kh", "status", "reason", "cords", "groups",
                                     "score", "null", "rank", "placeholder"};
  for (const char* k : need) {
    if (!has(root, k)) return fail(ParseError::Missing, k);
  }

  // placeholder and id
  if (!root["placeholder"].is<bool>()) return fail(ParseError::Type, "placeholder");
  out.placeholder = root["placeholder"].as<bool>();
  if (!root["id"].is<const char*>()) return fail(ParseError::Type, "id");
  const char* id = root["id"].as<const char*>();
  if (strlen(id) >= sizeof(out.id)) return fail(ParseError::TooMany, "id");
  if (!id_ok(id, out.placeholder)) return fail(ParseError::Consistency, "id");
  strcpy(out.id, id);

  // kh
  JsonVariantConst kh = root["kh"];
  if (!kh.isNull()) {
    if (!kh.is<const char*>()) return fail(ParseError::Type, "kh");
    const char* s = kh.as<const char*>();
    if (strlen(s) != 6 || s[0] != 'K' || s[1] != 'H' || !is_digits(s, 2, 6)) return fail(ParseError::Range, "kh");
    strcpy(out.kh, s);
    out.has_kh = true;
  }

  // status, reason
  if (!root["status"].is<const char*>()) return fail(ParseError::Type, "status");
  const char* st = root["status"].as<const char*>();
  if (strcmp(st, "compatible") == 0) out.status = Status::Compatible;
  else if (strcmp(st, "not_compatible") == 0) out.status = Status::NotCompatible;
  else if (strcmp(st, "not_evaluable") == 0) out.status = Status::NotEvaluable;
  else return fail(ParseError::Enum, "status");
  const bool not_eval = out.status == Status::NotEvaluable;

  JsonVariantConst reason = root["reason"];
  if (not_eval) {
    if (!reason.is<const char*>() || reason.as<const char*>()[0] == '\0') return fail(ParseError::Consistency, "reason");
    if (strlen(reason.as<const char*>()) >= sizeof(out.reason)) return fail(ParseError::TooMany, "reason");
    strcpy(out.reason, reason.as<const char*>());
  } else if (!reason.isNull()) {
    return fail(ParseError::Consistency, "reason");
  }

  // segmentation (optional, absent means S2)
  if (has(root, "segmentation")) {
    if (!root["segmentation"].is<const char*>()) return fail(ParseError::Type, "segmentation");
    const char* sg = root["segmentation"].as<const char*>();
    if (strcmp(sg, "S1") == 0) out.seg = Seg::S1;
    else if (strcmp(sg, "S2") == 0) out.seg = Seg::S2;
    else return fail(ParseError::Enum, "segmentation");
  }

  // cords
  if (!root["cords"].is<JsonArrayConst>()) return fail(ParseError::Type, "cords");
  JsonArrayConst cords = root["cords"].as<JsonArrayConst>();
  if (cords.size() > VIEW_MAX_CORDS) return fail(ParseError::TooMany, "cords");
  for (size_t i = 0; i < cords.size(); ++i) {
    if (!cords[i].is<JsonObjectConst>()) return fail(ParseError::Type, "cords");
    ParseResult r = parse_cord(cords[i].as<JsonObjectConst>(), out.cords[i]);
    if (!r.ok()) return r;
    if (i > 0 && out.cords[i].order <= out.cords[i - 1].order) return fail(ParseError::Order, "cords");
  }
  out.n_cords = static_cast<uint8_t>(cords.size());

  // groups
  if (!root["groups"].is<JsonArrayConst>()) return fail(ParseError::Type, "groups");
  JsonArrayConst groups = root["groups"].as<JsonArrayConst>();
  if (groups.size() > VIEW_MAX_GROUPS) return fail(ParseError::TooMany, "groups");
  for (size_t gi = 0; gi < groups.size(); ++gi) {
    if (!groups[gi].is<JsonObjectConst>()) return fail(ParseError::Type, "groups");
    JsonObjectConst g = groups[gi].as<JsonObjectConst>();
    static const char* const gneed[] = {"seg", "from", "to", "sum"};
    for (const char* k : gneed) {
      if (!has(g, k)) return fail(ParseError::Missing, k);
    }
    GroupView& o = out.groups[gi];
    if (!g["seg"].is<const char*>()) return fail(ParseError::Type, "seg");
    const char* sg = g["seg"].as<const char*>();
    if (strcmp(sg, "S1") == 0) o.seg = Seg::S1;
    else if (strcmp(sg, "S2") == 0) o.seg = Seg::S2;
    else return fail(ParseError::Enum, "seg");
    if (!g["from"].is<long>() || !g["to"].is<long>()) return fail(ParseError::Type, "from");
    if (g["from"].as<long>() < 1 || g["to"].as<long>() < g["from"].as<long>()) return fail(ParseError::Range, "from");
    o.from = static_cast<uint32_t>(g["from"].as<long>());
    o.to = static_cast<uint32_t>(g["to"].as<long>());

    // Expected sum from the cords in range; a null value makes the sum null (never imputed).
    bool any = false, any_null = false;
    uint64_t acc = 0;
    int first = -1, last = -1;
    for (int i = 0; i < out.n_cords; ++i) {
      const uint32_t ord = out.cords[i].order;
      if (ord < o.from || ord > o.to) continue;
      any = true;
      if (first < 0) first = i;
      last = i;
      if (out.cords[i].has_value) acc += out.cords[i].value; else any_null = true;
    }
    if (!any) return fail(ParseError::GroupSum, "groups");
    o.i0 = static_cast<int16_t>(first);
    o.i1 = static_cast<int16_t>(last);
    // Values and sums are limited to 2^31-1 on the device: refuse, never wrap or clip.
    if (acc > 2147483647ULL) return fail(ParseError::Range, "sum");
    JsonVariantConst sum = g["sum"];
    if (sum.isNull()) {
      if (!any_null) return fail(ParseError::GroupSum, "sum");
      o.has_sum = false;
    } else {
      if (!sum.is<long>()) return fail(ParseError::Type, "sum");
      if (sum.as<long>() < 0) return fail(ParseError::Range, "sum");
      if (any_null || static_cast<uint64_t>(sum.as<long>()) != acc) return fail(ParseError::GroupSum, "sum");
      o.has_sum = true;
      o.sum = static_cast<uint32_t>(acc);
    }
  }
  out.n_groups = static_cast<uint8_t>(groups.size());

  // score
  JsonVariantConst score = root["score"];
  if (!score.isNull()) {
    if (!score.is<JsonObjectConst>()) return fail(ParseError::Type, "score");
    JsonObjectConst s = score.as<JsonObjectConst>();
    static const char* const sk[4] = {"sum", "structure", "color", "round"};
    for (int k = 0; k < 4; ++k) {
      if (!has(s, sk[k])) return fail(ParseError::Missing, sk[k]);
      ParseResult r = unit(s[sk[k]], sk[k], true, &out.score.has[k], &out.score.v[k]);
      if (!r.ok()) return r;
    }
    out.score.present = true;
  }

  // null (permutation summary)
  JsonVariantConst nul = root["null"];
  if (!nul.isNull()) {
    if (!nul.is<JsonObjectConst>()) return fail(ParseError::Type, "null");
    JsonObjectConst n = nul.as<JsonObjectConst>();
    static const char* const nk[] = {"n", "bins", "observed", "p", "p_bh"};
    for (const char* k : nk) {
      if (!has(n, k)) return fail(ParseError::Missing, k);
    }
    if (!n["n"].is<long>() || n["n"].as<long>() < 1) return fail(ParseError::Range, "n");
    out.nul.n = static_cast<uint32_t>(n["n"].as<long>());
    if (!n["bins"].is<JsonArrayConst>()) return fail(ParseError::Type, "bins");
    JsonArrayConst bins = n["bins"].as<JsonArrayConst>();
    if (bins.size() > VIEW_MAX_BINS) return fail(ParseError::TooMany, "bins");
    uint32_t total = 0;
    for (size_t b = 0; b < bins.size(); ++b) {
      if (!bins[b].is<long>()) return fail(ParseError::Type, "bins");
      if (bins[b].as<long>() < 0) return fail(ParseError::Range, "bins");
      out.nul.bins[b] = static_cast<uint32_t>(bins[b].as<long>());
      total += out.nul.bins[b];
    }
    out.nul.n_bins = static_cast<uint8_t>(bins.size());
    if (bins.size() > 0 && total != out.nul.n) return fail(ParseError::Consistency, "bins");
    if (!n["observed"].is<float>()) return fail(ParseError::Type, "observed");
    out.nul.observed = n["observed"].as<float>();
    bool dummy = false;
    ParseResult r = unit(n["p"], "p", false, &dummy, &out.nul.p);
    if (!r.ok()) return r;
    r = unit(n["p_bh"], "p_bh", false, &dummy, &out.nul.p_bh);
    if (!r.ok()) return r;
    out.nul.present = true;
  }

  // rank
  JsonVariantConst rank = root["rank"];
  if (!rank.isNull()) {
    if (!rank.is<long>()) return fail(ParseError::Type, "rank");
    if (rank.as<long>() < 1) return fail(ParseError::Range, "rank");
    out.rank = static_cast<int32_t>(rank.as<long>());
  }

  if (not_eval && (out.score.present || out.nul.present || out.rank != 0)) {
    return fail(ParseError::Consistency, "not_evaluable");
  }
  return {};
}

}  // namespace khipu
