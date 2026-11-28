# voice_prebuild.py: PlatformIO pre-build script. voice.bin (the device phrases) is not committed: when it is missing
# or older than voice/phrases.json it is rendered with tools/make_voice.py (local Windows SAPI voices).
import os
import subprocess
import sys

Import("env")  # noqa: F821  (provided by PlatformIO)

fw = env.subst("$PROJECT_DIR")  # noqa: F821
blob = os.path.join(fw, "voice", "voice.bin")
phrases = os.path.join(fw, "voice", "phrases.json")
if not os.path.exists(blob) or os.path.getmtime(blob) < os.path.getmtime(phrases):
    print("voice.bin missing or stale: rendering it with tools/make_voice.py")
    subprocess.run([sys.executable, os.path.join(fw, "tools", "make_voice.py")], check=True)
