import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, unlinkSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runDir = resolve(skillRoot, "run");
const scratchDir = resolve(skillRoot, "scratch");
const only = process.argv[2];

function killPid(pid) {
  if (!pid) return;
  try {
    if (process.platform === "win32") execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    else process.kill(pid, "SIGTERM");
  } catch {
    // already gone
  }
}

let files = [];
try {
  files = readdirSync(runDir).filter((name) => name.endsWith(".json"));
} catch {
  files = [];
}
if (only) files = files.filter((name) => name === `${only}.json`);

for (const name of files) {
  const path = resolve(runDir, name);
  try {
    const instance = JSON.parse(readFileSync(path, "utf8"));
    if (instance.borrowed) {
      console.log(`left the existing dev server on port ${instance.port} running`);
    } else {
      killPid(instance.spawnPid);
      killPid(instance.pid);
      console.log(`stopped port ${instance.port} pid ${instance.pid}`);
    }
    if (instance.log) {
      try { unlinkSync(instance.log); } catch { /* log already gone */ }
    }
    unlinkSync(path);
  } catch (err) {
    console.error(`could not stop ${name}: ${err instanceof Error ? err.message : err}`);
  }
}

if (!only) {
  rmSync(runDir, { recursive: true, force: true });
  rmSync(scratchDir, { recursive: true, force: true });
}
console.log("cleanup removed the instances it stopped. artifacts were left in place.");
