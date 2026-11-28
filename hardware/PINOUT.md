<!-- PINOUT.md: GPIO map and panel constants of the light khipu (ESP32-S3 DevKitC + ILI9342 panel).
     Mirrors firmware/include/pins.h, which is the file the code reads; this one explains it.
     It is not a build log (see hardware/BUILD_LOG.md for toolchain versions) and not DESIGN.md section 4 (the layout). -->

# Light khipu pinout

Board: ESP32-S3 DevKitC-1, N16R8 (16 MB flash, 8 MB octal PSRAM).

| Function | GPIO | Status | Notes |
|---|---|---|---|
| Button | 7 | confirmed | Active low, internal pull-up |
| Amplifier BCLK | 15 | confirmed | MAX98357A, I2S1. Audio is not implemented yet |
| Amplifier LRC | 16 | confirmed | |
| Amplifier DIN | 17 | confirmed | |
| TFT SCLK | 12 | **TODO** | Provisional: the TFT wiring is not recorded anywhere readable |
| TFT MOSI | 11 | **TODO** | Provisional |
| TFT DC | 9 | **TODO** | Provisional |
| TFT CS | 10 | **TODO** | Provisional |
| TFT RST | 8 | **TODO** | Provisional |
| TFT backlight | none | **TODO** | -1 means tied to 3V3 |

The TFT row values must be compared with the wires on the real board before the first flash. They only
need to change in `firmware/include/pins.h`.

## Panel constants

| Constant | Value |
|---|---|
| Controller | ILI9341 module behaving as ILI9342 (320x240 landscape) |
| Driver class | `lgfx::Panel_ILI9342` |
| Color inversion | on |
| SPI clock | 20 MHz write (jumper wires; 40 MHz only if measured clean) |
| Rendering | cord region 320x170 as a PSRAM sprite, double buffered, pushed with DMA |

## Serial link

USB CDC (native USB port), 115200 baud is ignored by CDC. The laptop sends one JSON message per line
(DESIGN.md section 7). The device sends the line `NEXT` when the button is pressed briefly.
