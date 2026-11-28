// display_check.cpp: separate sketch (env:display_check), not the main firmware. Cycles the 8 LovyanGFX
// rotations, 6 s each, drawing red-green-blue stripes and the rotation number on screen and on serial.
// The main firmware is PORTRAIT (240x320): only rotations marked PORTRAIT (w=240, h=320) qualify. Pick, among
// those, the one that fills the frame, reads upright and not mirrored, and shows R-G-B in order; if red and blue are
// swapped flip DISPLAY_RGB_ORDER, if colors look negative flip DISPLAY_INVERT (both in include/pins.h).
#include <Arduino.h>

#include "lgfx_panel.h"

static PanelLGFX lcd;

void setup() {
  Serial.begin(115200);
  pinMode(pins::BUTTON, INPUT_PULLUP);
  lcd.init();
  lcd.setBrightness(255);
  Serial.println("display_check: 8 rotations, 6 s each");
  Serial.println("The firmware needs a PORTRAIT rotation (240x320). Candidates:");
  for (int r = 0; r < 8; ++r) {
    lcd.setRotation(r);
    Serial.printf("  rotation %d  %dx%d  %s\n", r, lcd.width(), lcd.height(),
                  (lcd.width() == 240 && lcd.height() == 320) ? "PORTRAIT" : "landscape");
  }
}

void loop() {
  for (int r = 0; r < 8; ++r) {
    lcd.setRotation(r);
    const int w = lcd.width(), h = lcd.height();
    const bool portrait = (w == 240 && h == 320);
    lcd.fillScreen(TFT_BLACK);
    const int sw = w / 3;
    lcd.fillRect(0, 0, sw, h / 2, lcd.color565(255, 0, 0));
    lcd.fillRect(sw, 0, sw, h / 2, lcd.color565(0, 255, 0));
    lcd.fillRect(2 * sw, 0, w - 2 * sw, h / 2, lcd.color565(0, 0, 255));
    lcd.drawRect(0, 0, w, h, TFT_WHITE);  // the frame: it must be fully visible
    lcd.setTextColor(TFT_WHITE, TFT_BLACK);
    lcd.setFont(&fonts::Font4);
    lcd.setCursor(8, h / 2 + 8);
    lcd.printf("ROTATION %d", r);
    lcd.setFont(&fonts::Font2);
    lcd.setCursor(8, h / 2 + 44);
    lcd.printf("%d x %d %s", w, h, portrait ? "PORTRAIT" : "landscape (no)");
    lcd.setCursor(8, h / 2 + 64);
    lcd.print("stripes must read R G B");
    lcd.setCursor(8, h / 2 + 84);
    lcd.printf("invert=%d bgr=%d", pins::DISPLAY_INVERT ? 1 : 0, pins::DISPLAY_RGB_ORDER ? 1 : 0);
    Serial.printf("rotation %d  size %dx%d %s  invert=%d bgr=%d\n", r, w, h, portrait ? "PORTRAIT" : "landscape",
                  pins::DISPLAY_INVERT ? 1 : 0, pins::DISPLAY_RGB_ORDER ? 1 : 0);
    delay(6000);
  }
}
