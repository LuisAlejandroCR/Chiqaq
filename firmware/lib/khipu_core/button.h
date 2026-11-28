// button.h: debounced button that reports a short press on release and a long press once, at 0.8 s held.
// Pure C++: the caller feeds the raw pin level and the clock, so it is testable on the host.
#pragma once

#include <stdint.h>

namespace khipu {

constexpr uint32_t LONG_PRESS_MS = 800;
constexpr uint32_t DEBOUNCE_MS = 25;

enum class ButtonEvent : uint8_t { None, Short, Long };

class Button {
 public:
  // pressed = raw level already mapped to "is pressed". Call every loop iteration.
  ButtonEvent update(uint32_t now, bool pressed) {
    if (pressed != raw_) {  // level changed: restart the debounce window
      raw_ = pressed;
      changed_at_ = now;
    }
    if (raw_ != stable_ && now - changed_at_ >= DEBOUNCE_MS) {
      stable_ = raw_;
      if (stable_) {
        down_at_ = now;
        long_sent_ = false;
      } else if (!long_sent_) {
        return ButtonEvent::Short;  // released before 0.8 s
      }
    }
    if (stable_ && !long_sent_ && now - down_at_ >= LONG_PRESS_MS) {
      long_sent_ = true;
      return ButtonEvent::Long;
    }
    return ButtonEvent::None;
  }

 private:
  bool raw_ = false;
  bool stable_ = false;
  bool long_sent_ = false;
  uint32_t changed_at_ = 0;
  uint32_t down_at_ = 0;
};

}  // namespace khipu
