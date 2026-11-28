// run_wasm.mjs: runs the wasm32-wasi test program under Node and exposes the contract fixtures to it.
// Usage: node tools/run_wasm.mjs <build dir>   (used by env:native_wasm as test_testing_command)
// The program is named program.exe on Windows and program elsewhere, but its content is WebAssembly.
import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WASI } from "node:wasi";

const here = dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2];
const wasmPath = [join(dir, "program.exe"), join(dir, "program")].find(existsSync);
if (!wasmPath) {
  console.error("no program found in " + dir);
  process.exit(2);
}
const wasi = new WASI({
  version: "preview1",
  args: [wasmPath],
  preopens: { "/fixtures": resolve(here, "../../contracts/fixtures") },
});
const module = await WebAssembly.compile(readFileSync(wasmPath));
const instance = await WebAssembly.instantiate(module, wasi.getImportObject());
process.exitCode = wasi.start(instance);
