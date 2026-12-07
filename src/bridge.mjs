import { createInterface } from "node:readline";

export const DEFAULT_MCP_URL = "https://stormproofmcp.com/mcp";
export const PACKAGE_VERSION = "0.2.0";

export function normalizeMcpUrl(raw) {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return DEFAULT_MCP_URL;
  const parsed = new URL(trimmed);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error(`Unsupported Stormproof MCP URL protocol: ${parsed.protocol}`);
  const path = parsed.pathname.replace(/\/+$/, "");
  parsed.pathname = !path || path === "/" ? "/mcp" : path;
  return parsed.toString();
}

export function resolveConfig({ argv = [], env = process.env } = {}) {
  let flagUrl;
  let showHelp = false;
  let showVersion = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") showHelp = true;
    else if (arg === "-v" || arg === "--version") showVersion = true;
    else if (arg === "--url" && argv[i + 1]) flagUrl = argv[++i];
    else if (arg.startsWith("--url=")) flagUrl = arg.slice("--url=".length);
  }
  if (showHelp || showVersion) return { url: DEFAULT_MCP_URL, showHelp, showVersion };
  const url = normalizeMcpUrl([flagUrl, env.STORMPROOF_URL].map((v) => v?.trim()).find(Boolean) ?? DEFAULT_MCP_URL);
  return { url, showHelp, showVersion };
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function parseEventStream(text) {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n\n")
    .map((event) =>
      event
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice("data:".length).replace(/^ /, ""))
        .join("\n"),
    )
    .filter(Boolean)
    .map((data) => JSON.parse(data))
    .filter((m) => m !== null && typeof m === "object" && ("result" in m || "error" in m));
}

export async function forwardRpcMessage(payload, { url, protocolVersion, fetchImpl = fetch, userAgent = `stormproof-mcp/${PACKAGE_VERSION}` }) {
  const hasId = payload !== null && typeof payload === "object" && !Array.isArray(payload) && Object.hasOwn(payload, "id");
  const reqId = hasId ? payload.id : null;
  const quiet = !hasId && !Array.isArray(payload);
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "User-Agent": userAgent };
  if (protocolVersion) headers["MCP-Protocol-Version"] = protocolVersion;

  let res;
  try {
    res = await fetchImpl(url, { method: "POST", headers, body: JSON.stringify(payload) });
  } catch (err) {
    if (quiet) return null;
    return rpcError(reqId, -32603, `Could not reach Stormproof MCP at ${url}: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (res.status === 202 || res.status === 204) return null;

  let text;
  try {
    text = await res.text();
  } catch (err) {
    if (quiet) return null;
    return rpcError(reqId, -32603, `Could not read the response from Stormproof MCP at ${url}: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!text.trim()) {
    if (quiet) return null;
    return rpcError(reqId, -32603, `Stormproof MCP returned HTTP ${res.status} with an empty body.`);
  }
  const isEventStream = (res.headers.get("Content-Type") ?? "").toLowerCase().includes("text/event-stream");
  let parsed;
  try {
    parsed = isEventStream ? parseEventStream(text) : JSON.parse(text);
  } catch {
    if (quiet) return null;
    return rpcError(reqId, -32603, `Stormproof MCP returned HTTP ${res.status} with non-JSON output.`);
  }
  if (!isEventStream) return parsed;
  if (Array.isArray(payload)) return parsed;
  if (!hasId) return null;
  return parsed.find((m) => m.id === reqId) ?? rpcError(reqId, -32603, `Stormproof MCP streamed no response for request ${reqId}.`);
}

export function runStdioBridge({ input, output, errorOut, url, fetchImpl = fetch, userAgent = `stormproof-mcp/${PACKAGE_VERSION}` }) {
  const rl = createInterface({ input, crlfDelay: Number.POSITIVE_INFINITY });
  const pending = new Set();
  let protocolVersion;
  const writeMessage = (msg) => {
    if (msg === null || msg === undefined) return;
    output.write(`${JSON.stringify(msg)}\n`);
  };
  rl.on("line", (rawLine) => {
    const line = rawLine.trim();
    if (!line) return;
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch {
      writeMessage(rpcError(null, -32700, "Parse error: invalid JSON on stdin."));
      return;
    }
    const task = forwardRpcMessage(parsed, { url, protocolVersion, fetchImpl, userAgent })
      .then((answer) => {
        if (parsed?.method === "initialize" && typeof answer?.result?.protocolVersion === "string") protocolVersion = answer.result.protocolVersion;
        writeMessage(answer);
      })
      .catch((err) => {
        errorOut?.write(`[stormproof-mcp] unexpected bridge error: ${err instanceof Error ? err.message : String(err)}\n`);
      })
      .finally(() => {
        pending.delete(task);
      });
    pending.add(task);
  });
  return new Promise((resolve) => {
    rl.on("close", async () => {
      await Promise.allSettled([...pending]);
      resolve();
    });
  });
}
