import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(skillRoot, "..", "..", "..");
const port = Number(process.argv[2] ?? 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`FAIL invalid port ${process.argv[2]}`);
  process.exit(1);
}
const url = `http://127.0.0.1:${port}`;
const runDir = resolve(skillRoot, "run");
const instancePath = resolve(runDir, `${port}.json`);
mkdirSync(runDir, { recursive: true });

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

const existing = listenerPid(port);
if (existing) {
  console.error(`FAIL port ${port} is already listening (pid ${existing}). Refusing to attach. Pick another port.`);
  process.exit(1);
}

const logPath = resolve(runDir, `server-${port}.log`);
const logFd = openSync(logPath, "w");
const nextBin = resolve(repoRoot, "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextBin, "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
  cwd: repoRoot,
  detached: true,
  stdio: ["ignore", logFd, logFd],
  windowsHide: true,
});
child.unref();

function borrowedFrom(log) {
  const idx = log.toLowerCase().lastIndexOf("already running");
  if (idx < 0) return null;
  const tail = log.slice(idx);
  const url = tail.match(/Local:\s+(http:\/\/\S+)/)?.[1];
  const pid = Number(tail.match(/PID:\s+(\d+)/)?.[1]);
  if (!url || !pid) return null;
  return { url, pid };
}

const deadline = Date.now() + 90000;
let lastError = "server did not become ready";
while (Date.now() < deadline) {
  await new Promise((r) => setTimeout(r, 500));
  let log = "";
  try {
    log = readFileSync(logPath, "utf8");
  } catch {
    log = "";
  }
  const borrowed = borrowedFrom(log);
  if (borrowed) {
    try {
      const res = await fetch(borrowed.url);
      const body = await res.text();
      if (res.status !== 200 || !body.includes("Khidngern")) {
        lastError = `existing server ${borrowed.url} did not serve Khidngern`;
        break;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      break;
    }
    try {
      if (process.platform === "win32") execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      else process.kill(child.pid, "SIGTERM");
    } catch {
      // the extra next dev already exited after reporting the lock
    }
    const borrowedPort = Number(new URL(borrowed.url).port || 80);
    const instance = { port: borrowedPort, url: borrowed.url, pid: borrowed.pid, borrowed: true, log: logPath };
    writeFileSync(resolve(runDir, `${borrowedPort}.json`), JSON.stringify(instance, null, 2));
    console.log(`READY borrowed url=${borrowed.url} pid=${borrowed.pid}`);
    console.log("This checkout already has a next dev server. Next.js allows one per directory. Cleanup will not stop it.");
    process.exit(0);
  }
  if (/EADDRINUSE|address already in use/i.test(log)) {
    lastError = `port ${port} became busy while starting`;
    break;
  }
  if (!/Ready/i.test(log) && !log.includes(url)) continue;
  try {
    const res = await fetch(url);
    const body = await res.text();
    if (res.status === 200 && body.includes("Khidngern")) {
      const pid = listenerPid(port);
      if (!pid) {
        lastError = "page answered but no listener pid was found";
        continue;
      }
      const instance = { port, url, pid, spawnPid: child.pid, log: logPath };
      writeFileSync(instancePath, JSON.stringify(instance, null, 2));
      console.log(`READY url=${url} pid=${pid} spawnPid=${child.pid}`);
      process.exit(0);
    }
    lastError = `HTTP ${res.status}, body missing Khidngern`;
  } catch (err) {
    lastError = err instanceof Error ? err.message : String(err);
  }
}

console.error(`FAIL ${lastError}. See ${logPath}`);
process.exit(1);
