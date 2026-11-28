// audio_io.cpp: legacy ESP-IDF I2S driver (Arduino core 2.x) for the speaker and the mic. See audio_io.h.
#include "audio_io.h"

#include <Arduino.h>
#include <driver/i2s.h>
#include <math.h>

#include "pins.h"

namespace audio {
namespace {

constexpr i2s_port_t SPK = I2S_NUM_1;
constexpr i2s_port_t MIC = I2S_NUM_0;
bool spk_ok = false;
bool mic_ok = false;

TaskHandle_t player = nullptr;
const int16_t* volatile req_pcm = nullptr;
volatile size_t req_n = 0;
volatile float req_gain = 1.0f;
volatile bool abort_play = false;
volatile bool playing = false;
int16_t beep_buf[SAMPLE_RATE / 2];  // up to 500 ms

void player_task(void*) {
  for (;;) {
    ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
    const int16_t* pcm = req_pcm;
    const size_t n = req_n;
    const float gain = req_gain;
    abort_play = false;
    playing = true;
    size_t i = 0;
    while (i < n && !abort_play) {
      const size_t k = (n - i) < 256 ? (n - i) : 256;
      play(pcm + i, k, gain);
      i += k;
    }
    playing = false;
  }
}

int16_t clip(float v) {
  // Soft limiter above 80% of full scale so loud phrases do not crackle.
  const float lim = 26000.f;
  if (v > lim) v = lim + (v - lim) / (1.f + (v - lim) / 6000.f);
  if (v < -lim) v = -lim + (v + lim) / (1.f - (v + lim) / 6000.f);
  if (v > 32767.f) v = 32767.f;
  if (v < -32768.f) v = -32768.f;
  return static_cast<int16_t>(v);
}

}  // namespace

bool begin_speaker() {
  i2s_config_t cfg = {};
  cfg.mode = static_cast<i2s_mode_t>(I2S_MODE_MASTER | I2S_MODE_TX);
  cfg.sample_rate = SAMPLE_RATE;
  cfg.bits_per_sample = I2S_BITS_PER_SAMPLE_16BIT;
  cfg.channel_format = I2S_CHANNEL_FMT_RIGHT_LEFT;
  cfg.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  cfg.intr_alloc_flags = 0;
  cfg.dma_buf_count = 8;
  cfg.dma_buf_len = 256;
  cfg.use_apll = false;
  cfg.tx_desc_auto_clear = true;  // silence when nothing is written: the pins keep a defined level
  if (i2s_driver_install(SPK, &cfg, 0, nullptr) != ESP_OK) return false;
  i2s_pin_config_t pc = {};
  pc.mck_io_num = I2S_PIN_NO_CHANGE;
  pc.bck_io_num = pins::AMP_BCLK;
  pc.ws_io_num = pins::AMP_LRC;
  pc.data_out_num = pins::AMP_DIN;
  pc.data_in_num = I2S_PIN_NO_CHANGE;
  spk_ok = i2s_set_pin(SPK, &pc) == ESP_OK;
  i2s_zero_dma_buffer(SPK);
  return spk_ok;
}

bool begin_mic() {
  i2s_config_t cfg = {};
  cfg.mode = static_cast<i2s_mode_t>(I2S_MODE_MASTER | I2S_MODE_RX);
  cfg.sample_rate = SAMPLE_RATE;
  cfg.bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT;
  cfg.channel_format = I2S_CHANNEL_FMT_ONLY_LEFT;
  cfg.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  cfg.intr_alloc_flags = 0;
  cfg.dma_buf_count = 8;
  cfg.dma_buf_len = 512;  // 8 x 512 samples = 256 ms of slack while the display draws
  cfg.use_apll = false;
  if (i2s_driver_install(MIC, &cfg, 0, nullptr) != ESP_OK) return false;
  i2s_pin_config_t pc = {};
  pc.mck_io_num = I2S_PIN_NO_CHANGE;
  pc.bck_io_num = pins::MIC_SCK;
  pc.ws_io_num = pins::MIC_WS;
  pc.data_out_num = I2S_PIN_NO_CHANGE;
  pc.data_in_num = pins::MIC_SD;
  mic_ok = i2s_set_pin(MIC, &pc) == ESP_OK;
  i2s_stop(MIC);  // clocks run only while recording
  return mic_ok;
}

bool play(const int16_t* pcm, size_t n, float gain) {
  if (!spk_ok) return false;
  int16_t st[512];
  size_t i = 0;
  while (i < n) {
    const size_t k = (n - i) < 256 ? (n - i) : 256;
    for (size_t j = 0; j < k; ++j) {
      const int16_t s = clip(static_cast<float>(pcm[i + j]) * gain);
      st[2 * j] = s;
      st[2 * j + 1] = s;
    }
    size_t written = 0;
    i2s_write(SPK, st, k * 4, &written, portMAX_DELAY);
    i += k;
  }
  return true;
}

void beep(uint32_t hz, uint32_t ms) {
  const size_t n = SAMPLE_RATE * ms / 1000;
  const size_t fade = SAMPLE_RATE / 200;  // 5 ms
  int16_t chunk[256];
  size_t i = 0;
  while (i < n) {
    const size_t k = (n - i) < 256 ? (n - i) : 256;
    for (size_t j = 0; j < k; ++j) {
      const size_t t = i + j;
      float a = 0.5f;
      if (t < fade) a *= static_cast<float>(t) / fade;
      if (n - t < fade) a *= static_cast<float>(n - t) / fade;
      chunk[j] = static_cast<int16_t>(a * 32767.f * sinf(2.f * static_cast<float>(M_PI) * hz * t / SAMPLE_RATE));
    }
    play(chunk, k, 1.0f);
    i += k;
  }
}

size_t record(int16_t* out, size_t n, StopFn stop, void* ctx) {
  if (!mic_ok) return 0;
  i2s_zero_dma_buffer(MIC);
  i2s_start(MIC);
  int32_t raw[256];
  size_t warm = SAMPLE_RATE * MIC_WARMUP_MS / 1000;
  size_t got = 0;
  size_t next_check = SAMPLE_RATE / 10;
  while (got < n) {
    size_t bytes = 0;
    i2s_read(MIC, raw, sizeof(raw), &bytes, pdMS_TO_TICKS(200));
    const size_t k = bytes / 4;
    for (size_t j = 0; j < k && got < n; ++j) {
      if (warm > 0) { --warm; continue; }
      int32_t s = raw[j] >> MIC_SHIFT;
      if (s > 32767) s = 32767;
      if (s < -32768) s = -32768;
      out[got++] = static_cast<int16_t>(s);
    }
    if (got >= next_check) {
      const uint32_t r = rms(out + got - SAMPLE_RATE / 10, SAMPLE_RATE / 10);
      next_check += SAMPLE_RATE / 10;
      if (stop && stop(got, r, ctx)) break;
    }
    if (bytes == 0) break;  // no clock from the mic: give up instead of hanging
  }
  i2s_stop(MIC);
  return got;
}

bool start_player() {
  if (player) return true;
  return xTaskCreatePinnedToCore(player_task, "player", 4096, nullptr, 3, &player, 0) == pdPASS;
}

void stop_playback() {
  abort_play = true;
  while (playing) vTaskDelay(1);
}

bool busy() { return playing; }

void play_async(const int16_t* pcm, size_t n, float gain) {
  if (!player) return;
  stop_playback();
  req_pcm = pcm;
  req_n = n;
  req_gain = gain;
  playing = true;  // set before the task wakes, so busy() is true right away
  xTaskNotifyGive(player);
}

void beep_async(uint32_t hz, uint32_t ms) {
  stop_playback();
  size_t n = SAMPLE_RATE * ms / 1000;
  if (n > sizeof(beep_buf) / sizeof(beep_buf[0])) n = sizeof(beep_buf) / sizeof(beep_buf[0]);
  const size_t fade = SAMPLE_RATE / 200;
  for (size_t t = 0; t < n; ++t) {
    float a = 0.5f;
    if (t < fade) a *= static_cast<float>(t) / fade;
    if (n - t < fade) a *= static_cast<float>(n - t) / fade;
    beep_buf[t] = static_cast<int16_t>(a * 32767.f * sinf(2.f * static_cast<float>(M_PI) * hz * t / SAMPLE_RATE));
  }
  play_async(beep_buf, n, 1.0f);
}

uint32_t rms(const int16_t* pcm, size_t n) {
  if (n == 0) return 0;
  double acc = 0;
  double mean = 0;
  for (size_t i = 0; i < n; ++i) mean += pcm[i];
  mean /= static_cast<double>(n);  // remove the DC offset of the INMP441
  for (size_t i = 0; i < n; ++i) {
    const double v = pcm[i] - mean;
    acc += v * v;
  }
  return static_cast<uint32_t>(sqrt(acc / static_cast<double>(n)));
}

}  // namespace audio
