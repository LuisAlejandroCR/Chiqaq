// color_check.cpp: separate sketch (env:color_check), not the main firmware. Paints the device background
// color (#0E0B09) through each drawing path of the firmware, one labeled band per path, to find which path
// shows wrong colors on the panel. See hardware/PINOUT.md.
#include <Arduino.h>

#include "lgfx_panel.h"

static PanelLGFX lcd;
static lgfx::LGFX_Sprite spr(&lcd);

static void label(int y, const char* t) {
  lcd.setTextColor(TFT_WHITE);
  lcd.setTextDatum(lgfx::top_left);
  lcd.drawString(t, 4, y + 4);
}

void setup() {
  Serial.begin(115200);
  lcd.init();
  lcd.setRotation(pins::DISPLAY_ROTATION);
  lcd.setBrightness(255);
  lcd.setFont(&fonts::Font2);
  const int h = 53;
  const uint16_t bg = lgfx::color565(0x0E, 0x0B, 0x09);
  lcd.fillRect(0, 0, 240, h, TFT_BLACK);
  label(0, "1 BLACK direct");
  lcd.fillRect(0, h, 240, h, bg);
  label(h, "2 BG direct");
  spr.setColorDepth(16);
  spr.createSprite(240, h);
  spr.fillScreen(bg);
  spr.pushSprite(0, 2 * h);
  label(2 * h, "3 BG sprite push");
  lcd.pushImageDMA(0, 3 * h, 240, h, reinterpret_cast<lgfx::rgb565_t*>(spr.getBuffer()));
  lcd.waitDMA();
  label(3 * h, "4 BG DMA rgb565");
  lcd.pushImageDMA(0, 4 * h, 240, h, reinterpret_cast<lgfx::swap565_t*>(spr.getBuffer()));
  lcd.waitDMA();
  label(4 * h, "5 BG DMA swap565");
  lcd.fillRect(0, 5 * h, 240, 320 - 5 * h, TFT_RED);
  label(5 * h, "6 RED direct");
  Serial.println("color_check: 6 bands drawn");
}

void loop() { delay(1000); }
