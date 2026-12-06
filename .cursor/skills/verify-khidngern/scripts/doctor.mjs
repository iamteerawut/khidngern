import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.argv[2] ?? 4173);
const instancePath = resolve(skillRoot, "run", `${port}.json`);

function listenerPid(target) {
  const out = execFileSync("netstat", ["-ano", "-p", "tcp"], { encoding: "utf8" });
  for (const line of out.split(/\r?\n/)) {
    if (!line.includes("LISTENING")) continue;
    const parts = line.trim().split(/\s+/);
    const local = parts[1] ?? "";
    if (local.endsWith(`:${target}`)) return Number(parts.at(-1));
  }
  return null;
}

let instance;
try {
  instance = JSON.parse(readFileSync(instancePath, "utf8"));
} catch {
  console.error(`FAIL no instance file at ${instancePath}. Launch this port before driving it.`);
  process.exit(1);
}

const owner = listenerPid(port);
if (owner !== instance.pid) {
  console.error(`FAIL port ${port} owner is ${owner ?? "nobody"}, expected pid ${instance.pid} from this run.`);
  process.exit(1);
}

let res;
try {
  res = await fetch(instance.url);
} catch (err) {
  console.error(`FAIL ${instance.url} did not answer: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
}
const body = await res.text();
if (res.status !== 200 || !body.includes("Khidngern")) {
  console.error(`FAIL ${instance.url} returned HTTP ${res.status} without the Khidngern document.`);
  process.exit(1);
}

console.log(`OK url=${instance.url} pid=${instance.pid} port=${port}`);
