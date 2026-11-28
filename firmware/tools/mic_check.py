# mic_check.py: host side of the audio_check sketch. Sends "rec", saves the 3 s recording as a WAV, prints the RMS of
# every 100 ms and, with --transcribe, the local Whisper (faster-whisper) transcript. Usage:
#   python mic_check.py COM3 out.wav [--transcribe]
import struct
import sys
import time
import wave

import serial

BAUD = 115200
RATE = 16000


def read_pcm(s: serial.Serial, timeout_s: float = 30.0) -> bytes:
    end = time.monotonic() + timeout_s
    while time.monotonic() < end:
        line = s.readline().decode("utf-8", "replace").strip()
        if line.startswith("PCM "):
            n = int(line.split()[1])
            data = b""
            while len(data) < n and time.monotonic() < end:
                data += s.read(n - len(data))
            return data
    return b""


def rms_table(pcm: bytes) -> list[int]:
    samples = struct.unpack("<%dh" % (len(pcm) // 2), pcm[: len(pcm) // 2 * 2])
    out = []
    for i in range(0, len(samples) - 1599, 1600):
        chunk = samples[i : i + 1600]
        mean = sum(chunk) / len(chunk)
        out.append(int((sum((v - mean) ** 2 for v in chunk) / len(chunk)) ** 0.5))
    return out


def transcribe(path: str, language: str | None = "es") -> str:
    from faster_whisper import WhisperModel

    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, _ = model.transcribe(path, language=language, vad_filter=False)
    return " ".join(seg.text.strip() for seg in segments)


def main() -> int:
    if len(sys.argv) < 3:
        print("usage: python mic_check.py <port> <out.wav> [--transcribe]")
        return 2
    s = serial.Serial()
    s.port, s.baudrate, s.timeout, s.dtr, s.rts = sys.argv[1], BAUD, 0.5, False, False
    s.open()
    s.reset_input_buffer()
    print("recording 3 s: speak now")
    s.write(b"rec\n")
    pcm = read_pcm(s)
    s.close()
    if not pcm:
        print("no PCM received")
        return 1
    with wave.open(sys.argv[2], "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(pcm)
    print("RMS per 100 ms:", rms_table(pcm))
    if "--transcribe" in sys.argv:
        print("transcript:", transcribe(sys.argv[2]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
