// pins.h: the single place for every GPIO number and panel constant of the light khipu.
// GPIOs: confirmed on the previous wiring of this board (2026-11-12); re-check after any rewiring.
// Panel orientation and color: the three DISPLAY_* constants are set by running the display_check environment.
#pragma once

namespace pins {

// Button (active low, internal pull-up).
constexpr int BUTTON = 7;

// MAX98357A I2S amplifier (I2S port 1, powered from 3V3). Confirmed wiring 2026-11-28.
constexpr int AMP_BCLK = 15;
constexpr int AMP_LRC = 16;
constexpr int AMP_DIN = 17;

// INMP441 I2S microphone (I2S port 0, L/R tied to GND = left channel). Confirmed wiring 2026-11-28.
constexpr int MIC_SCK = 5;
constexpr int MIC_WS = 6;
constexpr int MIC_SD = 4;

// ILI9341 2.8" panel driven in ILI9342 mode over SPI. Backlight is tied to 3V3.
constexpr int TFT_SCLK = 12;
constexpr int TFT_MOSI = 11;
constexpr int TFT_MISO = 13;
constexpr int TFT_CS = 10;
constexpr int TFT_DC = 9;
constexpr int TFT_RST = 21;
constexpr int TFT_BL = -1;  // tied to 3V3

// 20 MHz by default (DESIGN.md section 4). 40 MHz worked on the previous wiring: an option to measure.
constexpr unsigned long TFT_SPI_HZ = 20000000UL;
constexpr int TFT_WIDTH = 320;
constexpr int TFT_HEIGHT = 240;

// Set after running display_check (see hardware/PINOUT.md). TODO(display_check): confirm on the mounted panel.
// The panel is native landscape (320x240) but MOUNTED VERTICALLY: orientation is only setRotation, the panel
// config in lgfx_panel.h stays native. The firmware layout is portrait 240x320, so the value must be one of the
// portrait rotations: 1, 3, 5 or 7 (display_check prints which ones report w=240,h=320). 1 is a default
// guess; a HUMAN picks the final value on the mounted panel: upright, not mirrored, R-G-B in order.
constexpr int DISPLAY_ROTATION = 1;        // LovyanGFX setRotation(0..7); confirmed on the board with display_check
constexpr bool DISPLAY_INVERT = true;      // color inversion on
constexpr bool DISPLAY_RGB_ORDER = false;  // false = RGB, true = BGR (swaps red and blue)

}  // namespace pins
