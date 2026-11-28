// voice.h: pure helpers of the device voice: the index of the phrase blob that make_voice.py writes (voice.bin),
// G.711 mu-law for the serial audio link of the conversation mode, the 2:1 resampling around it, and the
// voice-activity gate measured on the board. No Arduino dependency, so all of it is tested on the host.
#pragma once

#include <stddef.h>
#include <stdint.h>
#include <string.h>

namespace khipu {

// voice.bin: "CHQV", u32 count, then count x {char key[16]; u32 offset; u32 n_samples}, then s16le 16 kHz PCM.
struct Phrase {
  const int16_t* pcm = nullptr;
  uint32_t n = 0;
};

inline uint32_t rd32(const uint8_t* p) {
  return static_cast<uint32_t>(p[0]) | (static_cast<uint32_t>(p[1]) << 8) | (static_cast<uint32_t>(p[2]) << 16) |
         (static_cast<uint32_t>(p[3]) << 24);
}

// Finds key ("es.tour0") in the blob. Returns an empty Phrase when the blob is malformed or the key is absent.
inline Phrase find_phrase(const uint8_t* blob, size_t size, const char* key) {
  Phrase out;
  if (!blob || size < 8 || memcmp(blob, "CHQV", 4) != 0) return out;
  const uint32_t count = rd32(blob + 4);
  if (count > 1000 || 8 + static_cast<size_t>(count) * 24 > size) return out;
  for (uint32_t i = 0; i < count; ++i) {
    const uint8_t* e = blob + 8 + i * 24;
    if (strncmp(reinterpret_cast<const char*>(e), key, 16) != 0) continue;
    const uint32_t off = rd32(e + 16), n = rd32(e + 20);
    if (off % 2 != 0 || static_cast<size_t>(off) + static_cast<size_t>(n) * 2 > size) return out;
    out.pcm = reinterpret_cast<const int16_t*>(blob + off);
    out.n = n;
    return out;
  }
  return out;
}

// G.711 mu-law.
inline uint8_t ulaw_encode(int16_t pcm) {
  constexpr int BIAS = 0x84, CLIP = 32635;
  int s = pcm;
  const int sign = (s >> 8) & 0x80;
  if (sign) s = -s;
  if (s > CLIP) s = CLIP;
  s += BIAS;
  int exp = 7;
  for (int mask = 0x4000; (s & mask) == 0 && exp > 0; mask >>= 1) --exp;
  const int mant = (s >> (exp + 3)) & 0x0F;
  return static_cast<uint8_t>(~(sign | (exp << 4) | mant));
}

inline int16_t ulaw_decode(uint8_t u) {
  u = static_cast<uint8_t>(~u);
  const int sign = u & 0x80, exp = (u >> 4) & 0x07, mant = u & 0x0F;
  int s = ((mant << 3) + 0x84) << exp;
  s -= 0x84;
  return static_cast<int16_t>(sign ? -s : s);
}

// 16 kHz -> 8 kHz mu-law (average of each pair). Returns bytes written (n / 2).
inline size_t down_to_ulaw(const int16_t* in, size_t n, uint8_t* out) {
  size_t k = 0;
  for (size_t i = 0; i + 1 < n; i += 2) out[k++] = ulaw_encode(static_cast<int16_t>((in[i] + in[i + 1]) / 2));
  return k;
}

// 8 kHz mu-law -> 16 kHz (linear interpolation). out holds 2 * n samples.
inline void up_from_ulaw(const uint8_t* in, size_t n, int16_t* out) {
  for (size_t i = 0; i < n; ++i) {
    const int a = ulaw_decode(in[i]);
    const int b = i + 1 < n ? ulaw_decode(in[i + 1]) : a;
    out[2 * i] = static_cast<int16_t>(a);
    out[2 * i + 1] = static_cast<int16_t>((a + b) / 2);
  }
}

// Push-to-talk gate fed with the RMS of every 100 ms chunk (hardware/PINOUT.md, "Microphone calibration").
struct VoiceGate {
  uint32_t voice_rms;     // one chunk above this = there is voice
  uint32_t keep_rms;      // after voice, a chunk above this restarts the silence wait
  uint32_t skip_chunks;   // chunks ignored at the start (button click and warm-up)
  uint32_t silence_chunks;  // stop after this many quiet chunks once voice was heard
  uint32_t no_voice_chunks; // stop with "no voice" after this many chunks without voice

  uint32_t chunks = 0, quiet = 0;
  bool heard = false;

  enum class Verdict : uint8_t { Continue, StopVoice, StopNoVoice };

  Verdict feed(uint32_t rms) {
    ++chunks;
    if (chunks <= skip_chunks) return Verdict::Continue;
    if (!heard) {
      if (rms >= voice_rms) {
        heard = true;
        quiet = 0;
        return Verdict::Continue;
      }
      return chunks >= no_voice_chunks ? Verdict::StopNoVoice : Verdict::Continue;
    }
    if (rms >= keep_rms) quiet = 0;
    else ++quiet;
    return quiet >= silence_chunks ? Verdict::StopVoice : Verdict::Continue;
  }
};

}  // namespace khipu
