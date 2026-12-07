import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { DEFAULT_MCP_URL, forwardRpcMessage, normalizeMcpUrl, PACKAGE_VERSION, resolveConfig, runStdioBridge } from "../src/bridge.mjs";

const PKG_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const readJson = (...parts) => JSON.parse(readFileSync(join(PKG_DIR, ...parts), "utf8"));

describe("stormproof-mcp config", () => {
  it("normalizes bare origins to /mcp and defaults to stormproofmcp.com", () => {
    assert.equal(normalizeMcpUrl(""), DEFAULT_MCP_URL);
    assert.equal(normalizeMcpUrl("https://stormproofmcp.com"), "https://stormproofmcp.com/mcp");
    assert.equal(normalizeMcpUrl("https://stormproofmcp.com/mcp/"), "https://stormproofmcp.com/mcp");
    assert.equal(normalizeMcpUrl("http://127.0.0.1:8787"), "http://127.0.0.1:8787/mcp");
    assert.throws(() => normalizeMcpUrl("ftp://x.test"), /Unsupported/);
  });

  it("prefers the --url flag over STORMPROOF_URL and ignores an empty variable", () => {
    assert.equal(resolveConfig({ env: {} }).url, DEFAULT_MCP_URL);
    assert.equal(resolveConfig({ env: { STORMPROOF_URL: "  " } }).url, DEFAULT_MCP_URL);
    assert.equal(resolveConfig({ env: { STORMPROOF_URL: "http://localhost:8787" } }).url, "http://localhost:8787/mcp");
    assert.equal(resolveConfig({ argv: ["--url=https://a.test"], env: { STORMPROOF_URL: "https://b.test" } }).url, "https://a.test/mcp");
    assert.equal(resolveConfig({ argv: ["--version"], env: { STORMPROOF_URL: "bad url" } }).showVersion, true);
  });
});

describe("stormproof-mcp stdio bridge", () => {
  it("forwards calls, passes the negotiated protocol version, drops 202 notifications and answers bad JSON", async () => {
    const seen = [];
    const fakeFetch = async (url, init) => {
      const body = JSON.parse(init.body);
      seen.push({ url, method: body.method, version: init.headers["MCP-Protocol-Version"] });
      if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
      const result = body.method === "initialize" ? { protocolVersion: "2025-06-18" } : { ok: true };
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: body.id, result }), { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const input = new PassThrough();
    const output = new PassThrough();
    let outText = "";
    output.on("data", (chunk) => {
      outText += chunk.toString("utf8");
    });
    const done = runStdioBridge({ input, output, url: DEFAULT_MCP_URL, fetchImpl: fakeFetch });
    input.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" })}\n`);
    await new Promise((r) => setTimeout(r, 20));
    input.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
    input.write("not valid json\n");
    input.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" })}\n`);
    input.end();
    await done;
    const lines = outText.trim().split("\n").map((l) => JSON.parse(l));
    assert.equal(seen.length, 3);
    assert.equal(seen[0].url, DEFAULT_MCP_URL);
    assert.equal(seen[2].version, "2025-06-18");
    assert.equal(lines.length, 3);
    assert.deepEqual(lines.find((m) => m.id === 2).result, { ok: true });
    assert.equal(lines.find((m) => m.id === null).error.code, -32700);
  });

  it("reads streamed answers and turns network errors into -32603", async () => {
    const streamed = await forwardRpcMessage(
      { jsonrpc: "2.0", id: 4, method: "ping" },
      { url: DEFAULT_MCP_URL, fetchImpl: async () => new Response('event: message\r\ndata: {"jsonrpc":"2.0","id":4,"result":{}}\r\n\r\n', { headers: { "Content-Type": "Text/Event-Stream" } }) },
    );
    assert.deepEqual(streamed, { jsonrpc: "2.0", id: 4, result: {} });
    const down = await forwardRpcMessage(
      { jsonrpc: "2.0", id: 9, method: "ping" },
      {
        url: DEFAULT_MCP_URL,
        fetchImpl: async () => {
          throw new Error("socket hang up");
        },
      },
    );
    assert.equal(down.error.code, -32603);
    assert.match(down.error.message, /socket hang up/);
  });
});

describe("stormproof-mcp manifests", () => {
  it("keeps package.json, server.json, plugin manifests and README aligned", () => {
    const pkg = readJson("package.json");
    const srv = readJson("server.json");
    assert.equal(pkg.name, "stormproof-mcp");
    assert.equal(pkg.version, PACKAGE_VERSION);
    assert.equal(pkg.mcpName, srv.name);
    assert.equal(srv.version, pkg.version);
    assert.ok(srv.description.length <= 100);
    assert.equal(srv.remotes[0].url, DEFAULT_MCP_URL);
    assert.equal(srv.packages[0].identifier, pkg.name);
    assert.equal(srv.packages[0].version, pkg.version);
    assert.equal(readJson(".mcp.json").mcpServers.stormproof.url, DEFAULT_MCP_URL);
    assert.equal(readJson("mcp.json").mcpServers.stormproof.url, DEFAULT_MCP_URL);
    assert.deepEqual(readJson("glama.json").maintainers, ["marginsystems"]);
    assert.equal(readJson("gemini-extension.json").version, pkg.version);
    assert.equal(readJson("gemini-extension.json").mcpServers.stormproof.httpUrl, DEFAULT_MCP_URL);
    assert.equal(readJson(".cursor-plugin", "plugin.json").version, pkg.version);
    assert.equal(readJson(".claude-plugin", "plugin.json").version, pkg.version);
    const readme = readFileSync(join(PKG_DIR, "README.md"), "utf8");
    assert.ok(!readme.includes("—"));
    assert.ok(readme.includes("submit_server"));
  });
});
