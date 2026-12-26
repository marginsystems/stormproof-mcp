# Stormproof MCP

[![npm version](https://img.shields.io/npm/v/stormproof-mcp.svg)](https://www.npmjs.com/package/stormproof-mcp)
[![CI](https://github.com/marginsystems/stormproof-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/marginsystems/stormproof-mcp/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The MCP server for [Stormproof](https://stormproofmcp.com), a directory of open-source MCP servers where a person reviews every listing.

Use it to find an MCP server you can trust, read its checks before you install it, and **submit your own MCP server for review** without leaving your agent.

If it helps you, a star on this repo helps other developers find it.

| | |
| --- | --- |
| Setup page | [`https://stormproofmcp.com/mcp-endpoint`](https://stormproofmcp.com/mcp-endpoint) |
| Remote server (no sign-in) | `https://stormproofmcp.com/mcp` |
| Local stdio bridge | `npx -y stormproof-mcp` |
| Official MCP Registry name | `io.github.marginsystems/stormproof` |
| npm | [`stormproof-mcp`](https://www.npmjs.com/package/stormproof-mcp) |

## Tools

| Tool | What it does |
| --- | --- |
| `search_servers` | Search listed MCP servers by words or category. Each result is open source, maintained and reviewed by a person. |
| `get_server` | One server's checks, its tools with read-only and destructive hints, install commands, and the commit we reviewed. |
| `submit_server` | Submit an MCP server by its GitHub link. It goes through the automated checks and a human review before it is listed. |
| `submission_status` | Where a submission is in review, and the reason if it was rejected. |

No account or API key. Submissions are limited to five an hour per network address.

## Quick start (remote, recommended)

### Claude Code

```bash
claude mcp add --transport http stormproof https://stormproofmcp.com/mcp
```

### Claude.ai, Claude Desktop, ChatGPT

Add a custom connector with this URL:

```text
https://stormproofmcp.com/mcp
```

### Cursor, Windsurf and other `mcpServers` clients

```json
{
  "mcpServers": {
    "stormproof": {
      "url": "https://stormproofmcp.com/mcp"
    }
  }
}
```

### Gemini CLI

```bash
gemini extensions install https://github.com/marginsystems/stormproof-mcp
```

## Local stdio bridge

For clients that only run local `stdio` servers:

```bash
claude mcp add stormproof -- npx -y stormproof-mcp
```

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

`STORMPROOF_URL` or `--url` points the bridge at another endpoint. It needs Node.js 20 or newer and has no dependencies.

## Submit your MCP server

Ask your agent:

> Submit https://github.com/you/your-mcp-server to Stormproof and tell me when it is reviewed.

The agent calls `submit_server`, then `submission_status`. The server needs a public GitHub repository with its own source, an OSI-approved license and a commit in the last six months. See the [rules](https://stormproofmcp.com/rules) and the [submission guide](https://stormproofmcp.com/guides/how-to-submit-mcp-server).

To submit from a browser, paste your repository URL into the [MCP Server List submission form](https://mcpserverlist.dev/submit) and sign in with GitHub.

## Develop

```bash
npm test
node bin/stormproof-mcp.mjs --help
```

## License

MIT
