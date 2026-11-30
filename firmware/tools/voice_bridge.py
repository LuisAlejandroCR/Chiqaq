# voice_bridge.py: laptop side of the conversation mode. Owns the serial port (CH343 bridge, 115200): when the device
# sends "ASK <bytes> <lang>" plus 8 kHz mu-law audio, it transcribes locally (faster-whisper), answers only from Chiqaq
# data (firmware/voice/faq.json; a language model only if ANTHROPIC_API_KEY is set in .env.local), speaks the answer
# with the same local voice as the device and sends "SAY <bytes> <text>" plus mu-law back. Usage:
#   python voice_bridge.py COM3 [--model small] [--log answers.log]
import json
import os
import re
import sys
import tempfile
import time
import unicodedata
import urllib.request
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
FW = os.path.dirname(HERE)
REPO = os.path.dirname(FW)
FAQ = os.path.join(FW, "voice", "faq.json")
PHRASES = os.path.join(FW, "voice", "phrases.json")
BAUD = 115200
SAY_MAX_BYTES = 8000 * 20  # same limit as the firmware
LLM_MODEL = "claude-haiku-5-5"

# ---- mu-law (G.711), the same codec as firmware/lib/khipu_core/voice.h ------------------------------------------


def ulaw_encode(pcm: np.ndarray) -> bytes:
    s = pcm.astype(np.int32)
    sign = np.where(s < 0, 0x80, 0)
    s = np.minimum(np.abs(s), 32635) + 0x84
    exp = np.floor(np.log2(np.maximum(s, 1))).astype(np.int32) - 7
    exp = np.clip(exp, 0, 7)
    mant = (s >> (exp + 3)) & 0x0F
    return (~(sign | (exp << 4) | mant) & 0xFF).astype(np.uint8).tobytes()


def ulaw_decode(data: bytes) -> np.ndarray:
    u = ~np.frombuffer(data, dtype=np.uint8) & 0xFF
    sign = u & 0x80
    exp = (u >> 4) & 0x07
    mant = u & 0x0F
    s = (((mant.astype(np.int32) << 3) + 0x84) << exp) - 0x84
    return np.where(sign != 0, -s, s).astype(np.int16)


def up_16k(pcm8: np.ndarray) -> np.ndarray:
    a = pcm8.astype(np.int32)
    b = np.append(a[1:], a[-1:]) if len(a) else a
    out = np.empty(2 * len(a), dtype=np.int16)
    out[0::2] = a
    out[1::2] = (a + b) // 2
    return out


def down_8k(pcm16: np.ndarray) -> np.ndarray:
    n = len(pcm16) // 2 * 2
    return ((pcm16[:n:2].astype(np.int32) + pcm16[1:n:2]) // 2).astype(np.int16)


# ---- answers ------------------------------------------------------------------------------------------------------


def norm(text: str) -> str:
    t = unicodedata.normalize("NFD", text.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9 ]+", " ", t)


def match_faq(question: str, lang: str, faq: dict) -> tuple[str, str]:
    """Returns (answer, id) of the entry whose keywords best match, or the fallback. Ties go to the earlier entry."""
    q = f" {norm(question)} "
    best, best_score = None, 0
    for entry in faq["faq"]:
        score = 0
        for kw in entry["keywords"]:
            k = norm(kw).strip()
            if k and (f" {k}" in q):
                score += 2 if " " in k else 1  # a phrase match counts more than a single word
        if score > best_score:
            best, best_score = entry, score
    if best is None:
        return faq["fallback"][lang], "fallback"
    return best[lang], best["id"]


def read_env_key(name: str) -> str:
    for path in (os.path.join(REPO, ".env.local"), os.path.join(FW, ".env.local")):
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                for line in f:
                    if line.strip().startswith(name + "="):
                        return line.split("=", 1)[1].strip().strip('"')
    return os.environ.get(name, "")


def llm_answer(question: str, lang: str, faq: dict, key: str) -> str:
    """Short answer bounded to the FAQ facts. Only called when a key is present; any failure falls back to the FAQ."""
    facts = "\n".join(f"- {e[lang]} (source: {e['source']})" for e in faq["faq"])
    system = (
        "You answer questions about the Chiqaq project out loud, through a small speaker. Use ONLY the facts below; "
        "if they do not answer the question, reply with the fallback sentence. At most two short sentences, no lists, "
        f"no markdown, in {'Spanish' if lang == 'es' else 'English'}. Never exaggerate the result.\n"
        f"Fallback: {faq['fallback'][lang]}\nFacts:\n{facts}"
    )
    body = json.dumps({"model": LLM_MODEL, "max_tokens": 160, "system": system,
                       "messages": [{"role": "user", "content": question}]}).encode()
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, headers={
        "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=15) as r:
        out = json.load(r)
    return "".join(b.get("text", "") for b in out.get("content", [])).strip()


# ---- speech -------------------------------------------------------------------------------------------------------


def speak(text: str, lang: str) -> np.ndarray:
    sys.path.insert(0, HERE)
    import make_voice  # same voices and shaping as the device phrases

    with open(PHRASES, encoding="utf-8") as f:
        voice = json.load(f)["voices"][lang]
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, "a.wav")
        make_voice.tts(voice, text, wav)
        pcm = make_voice.shape(make_voice.load_pcm(wav))
    return np.frombuffer(pcm.tobytes(), dtype=np.int16)


class Transcriber:
    def __init__(self, model: str):
        from faster_whisper import WhisperModel

        self.m = WhisperModel(model, device="cpu", compute_type="int8")

    def __call__(self, pcm16: np.ndarray, lang: str) -> str:
        audio = pcm16.astype(np.float32) / 32768.0
        segs, _ = self.m.transcribe(audio, language=lang, vad_filter=True, beam_size=1)
        return " ".join(s.text.strip() for s in segs).strip()


# ---- serial loop --------------------------------------------------------------------------------------------------


def main() -> int:
    import serial

    if len(sys.argv) < 2:
        print("usage: python voice_bridge.py <port> [--model small] [--log file] [--save-dir dir]")
        return 2
    args = sys.argv[2:]
    model = args[args.index("--model") + 1] if "--model" in args else "small"
    log_path = args[args.index("--log") + 1] if "--log" in args else None
    save_dir = args[args.index("--save-dir") + 1] if "--save-dir" in args else None
    with open(FAQ, encoding="utf-8") as f:
        faq = json.load(f)
    key = read_env_key("ANTHROPIC_API_KEY")
    print(f"answers: {'language model ' + LLM_MODEL + ' bounded to faq.json' if key else 'faq.json keyword match (no key)'}")
    stt = Transcriber(model)
    s = serial.Serial()
    s.port, s.baudrate, s.timeout, s.dtr, s.rts = sys.argv[1], BAUD, 0.2, False, False
    s.open()
    print(f"listening on {sys.argv[1]}; hold the device button to ask", flush=True)
    n_q = 0
    while True:
        raw = s.readline()
        if not raw:
            continue
        line = raw.decode("utf-8", "replace").strip()
        if line.startswith(("TRACE", "NOVOICE", "STEP", "BOOT", "ERR")):
            print(line, flush=True)
        if not line.startswith("ASK "):
            continue
        parts = line.split()
        n, lang = int(parts[1]), (parts[2] if len(parts) > 2 else "es")
        data = b""
        end = time.monotonic() + 5 + n / 8000
        while len(data) < n and time.monotonic() < end:
            data += s.read(n - len(data))
        t0 = time.monotonic()
        pcm = up_16k(ulaw_decode(data))
        n_q += 1
        if save_dir:
            os.makedirs(save_dir, exist_ok=True)
            with wave.open(os.path.join(save_dir, f"q{n_q}.wav"), "wb") as w:
                w.setnchannels(1), w.setsampwidth(2), w.setframerate(16000), w.writeframes(pcm.tobytes())
        question = stt(pcm, lang)
        source = "faq"
        if not question:
            answer, aid = faq["fallback"][lang], "empty"
        else:
            answer, aid = match_faq(question, lang, faq)
            if key:
                try:
                    answer, source = llm_answer(question, lang, faq, key) or answer, "llm"
                except Exception as e:  # network or key problem: the FAQ answer stands
                    print(f"llm failed ({type(e).__name__}); using faq", flush=True)
        reply = down_8k(speak(answer, lang))
        ul = ulaw_encode(reply)[:SAY_MAX_BYTES]
        text = answer.replace("\n", " ")
        s.write(f"SAY {len(ul)} {text}\n".encode("utf-8"))
        s.write(ul)
        s.flush()
        rec = {"n": n_q, "lang": lang, "seconds": round(len(pcm) / 16000, 1), "question": question, "match": aid,
               "source": source, "answer": answer, "latency_s": round(time.monotonic() - t0, 1)}
        print(json.dumps(rec, ensure_ascii=False), flush=True)
        if log_path:
            with open(log_path, "a", encoding="utf-8") as f:
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    sys.exit(main())
