// tour.h: the button guide (mode A) and the full-screen cards of the conversation (mode B). Six steps, each a
// screen and a phrase from voice.bin, in Spanish or English. Device-only: it draws on the panel and plays sound.
#pragma once

#include <stdint.h>

#include "display.h"
#include "machine.h"

namespace tour {

constexpr int STEPS = 6;
// Which steps show the live khipu (the cord region of Display) instead of a card.
constexpr bool khipu_step(int i) { return i == 1 || i == 4; }

enum class Lang : uint8_t { Es, En };

// Loads the language saved in flash (default Spanish) and locates voice.bin. Returns false if the blob is missing.
bool begin();
Lang lang();
void set_lang(Lang l);  // saved in flash: survives a restart, no reflash
const char* lang_code();

// Plays phrase key ("tour0", "nounder") in the current language. Returns false when it is not in voice.bin.
bool say(const char* key);

// Draws card step i (only for the non-khipu steps) and the step counter.
void draw_step_card(Display& d, int i);
// Conversation cards.
void draw_listening(Display& d);
void draw_thinking(Display& d);
void draw_answer(Display& d, const char* text);   // success: dark green, white text
void draw_no_voice(Display& d);                   // warning: yellow, near-black text
void draw_no_link(Display& d);                    // failure: red, white text
// Small overlay on khipu steps: step counter at the top right corner of the header.
void draw_step_badge(Display& d, int i);

}  // namespace tour
