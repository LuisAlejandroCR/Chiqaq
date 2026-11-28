// audio_check.cpp: bring-up sketch (not the firmware) for the button, the MAX98357A amplifier and the INMP441 mic.
// Button press -> "BTN n" on serial and a short beep. Serial "rec\n" -> records 3 s and sends "PCM <bytes>\n" then
// raw 16 kHz mono s16le bytes, then "RMS ..." per 100 ms. Pins and gain come from pins.h. See hardware/PINOUT.md.
#include <Arduino.h>
#include <math.h>

#include "audio_io.h"
#include "pins.h"

namespace {
int presses = 0;
bool was_down = false;
uint32_t last_change = 0;
String cmd;

void record_and_send() {
  constexpr size_t N = audio::SAMPLE_RATE * 3;
  int16_t* buf = static_cast<int16_t*>(ps_malloc(N * sizeof(int16_t)));
  if (!buf) { Serial.println("ERR rec: no memory"); return; }
  const size_t got = audio::record(buf, N, nullptr);
  Serial.printf("PCM %u\n", static_cast<unsigned>(got * 2));
  Serial.write(reinterpret_cast<const uint8_t*>(buf), got * 2);
  Serial.println();
  Serial.print("RMS");
  for (size_t i = 0; i + 1600 <= got; i += 1600) Serial.printf(" %u", static_cast<unsigned>(audio::rms(buf + i, 1600)));
  Serial.println();
  free(buf);
}
}  // namespace

void setup() {
  Serial.begin(115200);
  pinMode(pins::BUTTON, INPUT_PULLUP);
  delay(300);
  const bool amp = audio::begin_speaker();
  const bool mic = audio::begin_mic();
  Serial.printf("audio_check amp I2S %s mic I2S %s button level %s\n", amp ? "OK" : "FAIL", mic ? "OK" : "FAIL",
                digitalRead(pins::BUTTON) == HIGH ? "HIGH" : "LOW");
}

void loop() {
  const bool down = digitalRead(pins::BUTTON) == LOW;
  const uint32_t now = millis();
  if (down != was_down && now - last_change > 30) {
    was_down = down;
    last_change = now;
    if (down) {
      Serial.printf("BTN %d\n", ++presses);
      audio::beep(880, 150);
    }
  }
  while (Serial.available() > 0) {
    const char c = static_cast<char>(Serial.read());
    if (c == '\n') {
      cmd.trim();
      if (cmd == "rec") record_and_send();
      else if (cmd == "beep") audio::beep(660, 300);
      cmd = "";
    } else if (c != '\r') {
      cmd += c;
    }
  }
}
