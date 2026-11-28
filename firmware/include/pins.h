// pins.h: the single place for every GPIO number and panel constant of the light khipu.
// Pins marked TODO(pin) are not confirmed against the wired board yet: see hardware/PINOUT.md.
#pragma once

namespace pins {

// Button (confirmed on the existing wiring).
constexpr int BUTTON = 7;  // active low, internal pull-up

// MAX98357A I2S amplifier (confirmed on the existing wiring). Audio output is not implemented yet.
constexpr int AMP_BCLK = 15;
constexpr int AMP_LRC = 16;
constexpr int AMP_DIN = 17;

// ILI9341 2.8" panel driven in ILI9342 mode over SPI.
// TODO(pin): the TFT wiring is not recorded anywhere readable. These are provisional values on the
// SPI2 pins of the DevKitC-1 and must be checked against the wires before the first flash.
constexpr int TFT_SCLK = 12;  // TODO(pin)
constexpr int TFT_MOSI = 11;  // TODO(pin)
constexpr int TFT_MISO = -1;  // not used (write-only)
constexpr int TFT_DC = 9;     // TODO(pin)
constexpr int TFT_CS = 10;    // TODO(pin)
constexpr int TFT_RST = 8;    // TODO(pin)
constexpr int TFT_BL = -1;    // TODO(pin): -1 = backlight tied to 3V3

constexpr unsigned long TFT_SPI_HZ = 20000000UL;  // 20 MHz over jumper wires (DESIGN.md section 4)
constexpr bool TFT_INVERT = true;                  // color inversion on
constexpr int TFT_WIDTH = 320;
constexpr int TFT_HEIGHT = 240;

}  // namespace pins
