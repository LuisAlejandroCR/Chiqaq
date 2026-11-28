<!-- PINOUT.md: GPIO map, panel constants and first power-up plan of the light khipu (ESP32-S3 DevKitC + ILI9342 panel).
     Mirrors firmware/include/pins.h, which is the file the code reads; this one explains it.
     It is not DESIGN.md section 4 (the screen layout) and not a toolchain log. -->

# Light khipu pinout

Board: ESP32-S3 DevKitC-1, N16R8 (16 MB flash, 8 MB octal PSRAM).

All GPIOs below are **confirmed on the previous wiring of this board (2026-11-12); re-check after any rewiring.**

| Function | GPIO | Notes |
|---|---|---|
| Button | 7 | Active low, internal pull-up |
| Amplifier BCLK | 15 | MAX98357A, I2S. Audio is not implemented yet |
| Amplifier LRC | 16 | |
| Amplifier DIN | 17 | |
| TFT SCLK | 12 | |
| TFT MOSI | 11 | |
| TFT MISO | 13 | Declared; the panel is write-only |
| TFT CS | 10 | |
| TFT DC | 9 | |
| TFT RST | 21 | |
| TFT backlight | none | Tied to 3V3 |

## Panel constants

| Constant | Value |
|---|---|
| Controller | ILI9341 module behaving as ILI9342 (native 320x240 landscape, mounted vertically), `lgfx::Panel_ILI9342` |
| SPI clock | 20 MHz by default. 40 MHz worked on the previous wiring: an option to measure, not the default |
| `DISPLAY_ROTATION` | 1, confirmed on the board with display_check (2026-11-28): portrait, upright, not mirrored, stripes in R-G-B order |
| `DISPLAY_INVERT` | true |
| `DISPLAY_RGB_ORDER` | false (RGB). true swaps red and blue |

The three `DISPLAY_*` constants live separately in `firmware/include/pins.h`. The panel was mounted
upright (portrait) on the previous wiring and its new mounting is unknown, so they are chosen by eye:

1. `pio run -e display_check -t upload` (by hand, see the plan below).
2. It cycles 8 rotations, 6 s each, drawing red, green, blue stripes and the rotation number, also on serial.
3. Pick the rotation that fills the whole frame, reads upright and shows the stripes in the order R, G, B.
4. Red and blue swapped: flip `DISPLAY_RGB_ORDER`. Colors look negative: flip `DISPLAY_INVERT`. Re-run to confirm.
5. Write the chosen values into `pins.h` and into the table above.

The main firmware draws a **portrait 240x320** layout (the panel is native landscape but mounted vertically):
choose among the rotations display_check marks `PORTRAIT` (width 240, height 320), normally 1, 3, 5 or 7. The panel
config in `lgfx_panel.h` stays native; orientation is only `setRotation`. At start-up the firmware checks that the
rotation reports 240x320 and otherwise shows `DISPLAY ERROR  rotation is not portrait`.

Flashing note: run `display_check` first, then pick the portrait rotation that reads upright (not mirrored,
header text at the top when the device stands in its enclosure) with the stripes in order R-G-B; write it into
`DISPLAY_ROTATION` and rebuild the main firmware.

## Serial link

USB CDC (native USB port). The host sends one JSON message per line (DESIGN.md section 7). The device
sends the line `NEXT` when the button is pressed briefly and prints `fps ...` every 2 s.

- The firmware sets a 16384-byte serial receive buffer before opening the port (`setRxBufferSize`), so a
  message of about 4 KB survives while a frame is being drawn. **To confirm with a burst test on hardware**
  (send several messages back to back and check that none is reported as `ERR`).
- Cord values and group sums are limited to 2^31-1; a larger one is rejected with `ERR range sum`, never wrapped.
  A cord value above 9999 has more than four Locke places: its knots are drawn as 9999 and a red bar marks the cord.
- If the sprites cannot be allocated, the device prints `ERR display: sprite allocation failed` and shows
  `DISPLAY ERROR` on the panel instead of drawing.

## First power-up plan

Do these in order and stop at the first step that fails. Flashing is always a manual step.

1. **Board alone.** USB only, nothing else wired. The serial port must appear.
   Port missing: suspect the cable (data, not charge-only) or the boot mode (hold BOOT, tap RESET) before suspecting code.
2. **Back up the current firmware** before the first flash. Run by hand, replacing the port:
   `python -m esptool --chip esp32s3 --port COMx --baud 460800 read_flash 0x0 0x1000000 board_backup_16MB.bin`
   Keep the file outside the repository (binaries are never committed).
3. **display_check.** Flash it, photograph each rotation, confirm the three constants above.
4. **Button.** Flash the main firmware or any sketch printing the pin level; press the button and watch the serial line change on GPIO 7.
5. **Amplifier.** Play a test tone and listen to it. Do not rely on the first sound after power-up: the amplifier needs time to wake.
6. **Full firmware.** Flash it, send a view over serial, and check boot, idle, next and chance.
   Also check that the **color of the cord region matches the header and footer** (same white, same red). The cord
   region is sent as a PSRAM sprite by DMA as `rgb565_t`; if only that region shows swapped red and blue or a wrong
   tint, change `rgb565_t` to `swap565_t` in the `pushImageDMA` call of `firmware/src/display.cpp`. Do not change
   it before seeing the panel.

Do not flash while the video is being recorded.
