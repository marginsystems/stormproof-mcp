# Installing Stormproof MCP

This file guides AI coding agents (Cline, Claude Code, Cursor, Windsurf, Codex) through setting up the Stormproof MCP server. It needs no account, API key or OAuth.

## Option 1: remote Streamable HTTP (recommended)

- Server name: `stormproof`
- Transport: Streamable HTTP
- URL: `https://stormproofmcp.com/mcp`

```json
{
  "mcpServers": {
    "stormproof": {
      "url": "https://stormproofmcp.com/mcp"
    }
  }
}
```

## Option 2: local stdio bridge

Needs Node.js 20 or newer.

```json
{
  "mcpServers": {
    "stormproof": {
      "command": "npx",
      "args": ["-y", "stormproof-mcp"]
    }
  }
}
```

## Verification

Call `search_servers` with `{"query": "github"}`. It should return a list of servers with `checks_passed` and a `url` on stormproofmcp.com.
