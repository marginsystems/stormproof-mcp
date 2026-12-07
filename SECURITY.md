# Security Policy

## Supported versions

Security fixes go to the latest `stormproof-mcp` on npm and to the hosted endpoint at `https://stormproofmcp.com/mcp`.

## How it works

- The hosted endpoint needs no account or API key. Search and read tools are read-only.
- `submit_server` only queues a public GitHub repository for review. Nothing is listed until a person approves it. Submissions are rate limited per network address.
- The stdio bridge holds no credentials. It forwards JSON-RPC messages to the endpoint and nothing else.
- Every tool declares `readOnlyHint`, `destructiveHint`, `idempotentHint` and `openWorldHint`.

## Reporting a vulnerability

Do not open a public issue for a vulnerability. Email `contact@mergestorm.ai` with steps to reproduce.
