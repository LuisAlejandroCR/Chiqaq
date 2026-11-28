# send_view.py: send one khipu view (DESIGN.md section 7 contract) to the light khipu over serial.
# Opens the CH343 bridge port with DTR and RTS low (so the board is not reset), writes the JSON as one
# compact line at 115200 baud and waits for "OK <id>" or "ERR ...". Usage: python send_view.py COM3 file.json
import json
import sys
import time

import serial

BAUD = 115200


def open_port(port: str) -> serial.Serial:
    s = serial.Serial()
    s.port = port
    s.baudrate = BAUD
    s.timeout = 0.2
    s.dtr = False
    s.rts = False
    s.open()
    return s


def send_view(s: serial.Serial, view: dict, timeout_s: float = 3.0) -> str:
    """Write one view line and return the device reply line that starts with OK or ERR ('' on timeout)."""
    s.write((json.dumps(view, separators=(",", ":"), ensure_ascii=False) + "\n").encode("utf-8"))
    end = time.monotonic() + timeout_s
    while time.monotonic() < end:
        line = s.readline().decode("utf-8", "replace").strip()
        if line.startswith(("OK", "ERR")):
            return line
    return ""


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: python send_view.py <port> <view.json>")
        return 2
    with open(sys.argv[2], encoding="utf-8") as f:
        view = json.load(f)
    with open_port(sys.argv[1]) as s:
        reply = send_view(s, view)
    print(reply or "no reply")
    return 0 if reply.startswith("OK") else 1


if __name__ == "__main__":
    sys.exit(main())
