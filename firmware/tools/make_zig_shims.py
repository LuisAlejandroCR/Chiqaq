# make_zig_shims.py: writes gcc/g++/ar/ranlib wrappers that call "zig cc -target wasm32-wasi" into a folder.
# Put that folder first on PATH and run `pio test -e native_wasm`: the host tests then build as
# WebAssembly and run under Node. For machines with no host C++ compiler or where an application-control
# policy blocks unsigned native executables. Needs: pip install ziglang, node 20+.
# Usage: python tools/make_zig_shims.py <folder>
import os
import stat
import sys

TARGET = "-target wasm32-wasi"
TOOLS = {
    "gcc": f"cc {TARGET}",
    "g++": f"c++ {TARGET}",
    "ar": "ar",
    "ranlib": "ranlib",
}

folder = sys.argv[1]
os.makedirs(folder, exist_ok=True)
for name, args in TOOLS.items():
    if os.name == "nt":
        with open(os.path.join(folder, f"{name}.cmd"), "w", encoding="utf-8") as f:
            f.write(f"@echo off\r\npython -m ziglang {args} %*\r\n")
    else:
        path = os.path.join(folder, name)
        with open(path, "w", encoding="utf-8") as f:
            f.write(f'#!/bin/sh\nexec python3 -m ziglang {args} "$@"\n')
        os.chmod(path, os.stat(path).st_mode | stat.S_IXUSR)
print("shims written to", folder)
