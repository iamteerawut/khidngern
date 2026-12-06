import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const scratch = resolve(skillRoot, "scratch");
const profile = resolve(scratch, "edge-profile");
const statePath = resolve(scratch, "edge.json");
const debugPort = 9333;
const edgePath = process.env.EDGE_PATH
  ?? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

const [cmd, ...args] = process.argv.slice(2);

function state() {
  return JSON.parse(readFileSync(statePath, "utf8"));
}

async function pageWs() {
  const list = await fetch(`http://127.0.0.1:${state().debugPort}/json/list`).then((r) => r.json());
  const page = list.find((p) => p.type === "page" && p.webSocketDebuggerUrl);
  if (!page) throw new Error("no Edge page");
  return page.webSocketDebuggerUrl;
}

function cdp(wsUrl, method, params = {}) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const id = 1;
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error(`timeout ${method}`));
    }, 15000);
    ws.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error(`websocket failed for ${method}`));
    });
    ws.addEventListener("open", () => {
      ws.send(JSON.stringify({ id, method, params }));
    });
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id !== id) return;
      clearTimeout(timer);
      ws.close();
      if (msg.error) reject(new Error(`${method}: ${msg.error.message}`));
      else resolve(msg.result);
    });
  });
}

async function evaluate(expression) {
  const result = await cdp(await pageWs(), "Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text ?? "eval failed");
  }
  return result.result?.value;
}

function killPid(pid) {
  if (!pid) return;
  try {
    if (process.platform === "win32") execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    else process.kill(pid, "SIGTERM");
  } catch {
    // already gone
  }
}

async function open(url) {
  if (!existsSync(edgePath)) {
    console.error(`FAIL Edge not found at ${edgePath}`);
    process.exit(1);
  }
  let origin;
  try {
    origin = new URL(url).origin;
  } catch {
    console.error(`FAIL bad url ${url}`);
    process.exit(1);
  }
  mkdirSync(profile, { recursive: true });
  const child = spawn(edgePath, [
    `--remote-debugging-port=${debugPort}`,
    "--remote-allow-origins=*",
    `--user-data-dir=${profile}`,
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--window-size=1280,900",
    "about:blank",
  ], { stdio: "ignore", windowsHide: true });
  const deadline = Date.now() + 20000;
  let version;
  while (Date.now() < deadline) {
    try {
      version = await fetch(`http://127.0.0.1:${debugPort}/json/version`).then((r) => r.json());
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  if (!version) {
    killPid(child.pid);
    console.error("FAIL Edge did not open a debugging port");
    process.exit(1);
  }
  const listener = listenerPid(debugPort) ?? child.pid;
  writeFileSync(statePath, JSON.stringify({ pid: listener, debugPort }, null, 2));
  const ws = await pageWs();
  await cdp(ws, "Page.enable");
  await cdp(ws, "Page.navigate", { url });
  const ready = Date.now() + 25000;
  let text = "";
  let localeSet = false;
  while (Date.now() < ready) {
    try {
      if (!localeSet) {
        const href = await evaluate("location.href");
        if (typeof href === "string" && href.startsWith(origin)) {
          await evaluate(`localStorage.setItem("khidngern.locale", JSON.stringify("en")); location.reload();`);
          localeSet = true;
        }
      } else {
        text = await evaluate("document.body ? document.body.innerText : ''");
        if (typeof text === "string" && text.includes("My trips")) break;
      }
    } catch {
      // the document is still navigating
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  if (!String(text).includes("My trips")) {
    killPid(child.pid);
    console.error("FAIL the trip list did not become usable");
    process.exit(1);
  }
  console.log(`OPEN ${url}`);
  // Stay alive. A short-lived parent takes Edge down with it on Windows.
  while (true) {
    await new Promise((r) => setTimeout(r, 1000));
    try {
      await fetch(`http://127.0.0.1:${debugPort}/json/version`);
    } catch {
      break;
    }
  }
}

function listenerPid(target) {
  const out = execFileSync("netstat", ["-ano", "-p", "tcp"], { encoding: "utf8" });
  for (const line of out.split(/\r?\n/)) {
    if (!line.includes("LISTENING")) continue;
    const parts = line.trim().split(/\s+/);
    if ((parts[1] ?? "").endsWith(`:${target}`)) return Number(parts.at(-1));
  }
  return null;
}

async function clickNamed(name) {
  const value = await evaluate(`(() => {
    const want = ${JSON.stringify(name)};
    const shown = (el) => {
      const pop = el.closest("[popover]");
      if (pop && !pop.matches(":popover-open")) return false;
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    };
    const label = (el) => (el.getAttribute("aria-label") || el.innerText || "").replace(/\\s+/g, " ").trim();
    const nodes = [...document.querySelectorAll("button, a, input, textarea")].filter(shown);
    const el = nodes.find((node) => label(node) === want) || nodes.find((node) => label(node).includes(want));
    if (!el) return "missing";
    el.click();
    return label(el);
  })()`);
  if (value === "missing") {
    console.error(`FAIL no visible control named ${name}`);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 400));
  console.log(`CLICK ${value}`);
}

async function fill(name, text) {
  const value = await evaluate(`(() => {
    const want = ${JSON.stringify(name)};
    const text = ${JSON.stringify(text)};
    const labelOf = (el) => {
      const byId = el.id ? document.querySelector(\`label[for="\${el.id}"]\`) : null;
      return (el.getAttribute("aria-label") || byId?.innerText || "").replace(/\\s+/g, " ").trim();
    };
    const el = [...document.querySelectorAll("input, textarea")].find((node) => labelOf(node) === want || labelOf(node).includes(want));
    if (!el) return "missing";
    const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set;
    set.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return el.value;
  })()`);
  if (value === "missing") {
    console.error(`FAIL no field named ${name}`);
    process.exit(1);
  }
  console.log(`FILL ${name}=${value}`);
}

async function snapshot(file) {
  const text = await evaluate(`(() => {
    const label = (el) => (el.getAttribute("aria-label") || el.innerText || "").replace(/\\s+/g, " ").trim();
    return [...document.querySelectorAll("h1, h2, button, a, input, textarea, [role=alert], [role=status], section")]
      .map((el) => (el.tagName + " " + label(el)).trim())
      .filter((line) => line.length > 2)
      .join("\\n");
  })()`);
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(resolve(file), String(text));
  console.log(`SNAPSHOT ${file}`);
}

async function screenshot(file) {
  const ws = await pageWs();
  const shot = await cdp(ws, "Page.captureScreenshot", { format: "png" });
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(resolve(file), Buffer.from(shot.data, "base64"));
  console.log(`SCREENSHOT ${file}`);
}

async function storage(file) {
  const raw = await evaluate("localStorage.getItem('khidngern.trips')");
  const text = raw == null ? "null" : String(raw);
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(resolve(file), text.endsWith("\n") ? text : `${text}\n`);
  console.log(`STORAGE ${file}`);
}

async function close() {
  let pid;
  try {
    pid = state().pid;
  } catch {
    pid = null;
  }
  killPid(pid);
  console.log("CLOSED");
}

if (cmd === "open") await open(args[0]);
else if (cmd === "click") await clickNamed(args.join(" "));
else if (cmd === "fill") await fill(args[0], args.slice(1).join(" "));
else if (cmd === "eval") console.log(await evaluate(args.join(" ")));
else if (cmd === "snapshot") await snapshot(args[0]);
else if (cmd === "screenshot") await screenshot(args[0]);
else if (cmd === "storage") await storage(args[0]);
else if (cmd === "close") await close();
else {
  console.error("usage: edge.mjs open <url> | click <name> | fill <name> <text> | eval <js> | snapshot <file> | screenshot <file> | storage <file> | close");
  process.exit(1);
}
