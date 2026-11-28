// audio_io.h: device-only audio for the light khipu: MAX98357A speaker on I2S port 1 and INMP441 mic on I2S port 0,
// both 16 kHz mono 16-bit. The speaker driver stays installed and outputs silence between sounds, so its pins never
// float (floating pins pick up display noise as clicks). Pins come from pins.h.
#pragma once

#include <stddef.h>
#include <stdint.h>

namespace audio {

constexpr uint32_t SAMPLE_RATE = 16000;
// The INMP441 sends 24-bit samples left aligned in a 32-bit slot: >> 14 gives s16 with 4x gain.
constexpr int MIC_SHIFT = 14;
// Mic output is invalid for about 85 ms after the clocks start: dropped at the start of every recording.
constexpr uint32_t MIC_WARMUP_MS = 100;

bool begin_speaker();
bool begin_mic();

// Blocking: plays n mono samples scaled by gain (soft clipped). Returns false when the speaker is not running.
bool play(const int16_t* pcm, size_t n, float gain = 1.0f);
// Blocking sine beep with short fades (no click).
void beep(uint32_t hz, uint32_t ms);

// Called every 100 ms of recording with the samples so far and the RMS of the last 100 ms; return true to stop.
using StopFn = bool (*)(size_t samples, uint32_t rms_100ms, void* ctx);
// Blocking: records up to n samples into out (after the warm-up). Returns the number of samples written.
size_t record(int16_t* out, size_t n, StopFn stop, void* ctx = nullptr);

uint32_t rms(const int16_t* pcm, size_t n);

// Background player (FreeRTOS task on core 0) so the panel keeps animating and the button keeps working while a
// phrase plays. Once started, use only the *_async calls for the speaker. pcm must stay valid until it finishes.
bool start_player();
void play_async(const int16_t* pcm, size_t n, float gain = 1.0f);
void beep_async(uint32_t hz, uint32_t ms);
void stop_playback();  // returns once the speaker is idle
bool busy();

}  // namespace audio
