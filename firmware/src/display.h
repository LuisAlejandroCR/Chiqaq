// display.h: LovyanGFX rendering of the light khipu on the ILI9342-mode panel, mounted vertically (240x320) (DESIGN.md section 4).
// Device-only code: it draws what khipu::Machine describes, it decides nothing.
#pragma once

#include <stdint.h>

#include "machine.h"

namespace lgfx { inline namespace v1 { class LGFX_Device; } }

class Display {
 public:
  // Returns false when a PSRAM sprite could not be allocated.
  bool begin();
  // Draw one frame: static header/footer only when they change, cord region double buffered with DMA.
  void frame(const khipu::Machine& m, uint32_t now);
  // Frames per second over the last second (0 until a second has passed).
  float fps() const { return fps_; }
  // Full-screen cards (button guide, voice answers) draw on the panel directly; frame() is not called meanwhile.
  lgfx::LGFX_Device& lcd();
  // Forget the cached header and footer so the next frame() redraws them over a card.
  void invalidate();

 private:
  struct Impl;
  Impl* p_ = nullptr;
  float fps_ = 0.f;
  uint32_t fps_t0_ = 0;
  uint32_t fps_frames_ = 0;
};
