#!/usr/bin/env node
import { DEFAULT_MCP_URL, PACKAGE_VERSION, resolveConfig, runStdioBridge } from "../src/bridge.mjs";

const HELP = `stormproof-mcp v${PACKAGE_VERSION}
Stdio MCP bridge for Stormproof (${DEFAULT_MCP_URL})

Usage:
  npx -y stormproof-mcp [--url <url>]

Environment:
  STORMPROOF_URL   Override the MCP endpoint URL (default: ${DEFAULT_MCP_URL})

Clients that support remote Streamable HTTP servers can connect to ${DEFAULT_MCP_URL} directly.
No account or API key is needed.
`;

try {
  const cfg = resolveConfig({ argv: process.argv.slice(2), env: process.env });
  if (cfg.showHelp) process.stderr.write(HELP);
  else if (cfg.showVersion) process.stdout.write(`${PACKAGE_VERSION}\n`);
  else await runStdioBridge({ input: process.stdin, output: process.stdout, errorOut: process.stderr, url: cfg.url });
} catch (err) {
  process.stderr.write(`stormproof-mcp: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
}
