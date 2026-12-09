# Running AgentRail MCP Server as a Hardened systemd Service

This runbook documents how to deploy the AgentRail MCP Server (`src/lib/mcp-server.ts`) and x402 gateway on Linux using a hardened `systemd` unit with `EnvironmentFile` secret loading and `journald` logging.

## 1. Prerequisites

- Node.js 20+ installed (`/usr/bin/node`)
- Built AgentRail repository in `/opt/agentrail` (`npm ci && npm run build`)
- Dedicated unprivileged service account:

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin agentrail
sudo chown -R agentrail:agentrail /opt/agentrail
```

## 2. Configure Secrets via `EnvironmentFile`

Create `/etc/agentrail/agentrail.env` matching `.env.example` and restrict permissions so only `root` and the `agentrail` service group can read it:

```bash
sudo install -d -m 0750 -o root -g agentrail /etc/agentrail
sudo tee /etc/agentrail/agentrail.env > /dev/null << 'ENVEOF'
STELLAR_NETWORK=testnet
HORIZON_URL=https://horizon-testnet.stellar.org
SOROBAN_RPC_URL=https://soroban-testnet.stellar.org
TREASURY_PUBLIC_KEY=GDDJH64X5VEXI7UWZMJA3YUG7ANYHKRRRFHLD2SF5OWEETNFBVYMRXZT
CONTRACT_ID=CAXELKBYCZP5TML6X55GW62QUDSPUD74CRJ7FASCA7R44TJGEKF7ZQNQ
AUDIT_TRAIL_URL=https://nirium-agent.fly.dev
ENVEOF
sudo chmod 0640 /etc/agentrail/agentrail.env
sudo chown root:agentrail /etc/agentrail/agentrail.env
```

> Never store raw signing keys or `.env` files inside the git working tree or world-readable directories.

## 3. Install Hardened `agentrail.service`

Create `/etc/systemd/system/agentrail.service`:

```ini
[Unit]
Description=AgentRail MCP Server & x402 Gateway
Documentation=https://github.com/SorobanAgents/agentrail
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=agentrail
Group=agentrail
WorkingDirectory=/opt/agentrail
EnvironmentFile=/etc/agentrail/agentrail.env
ExecStart=/usr/bin/node /opt/agentrail/dist/cli/mcp-stdio.js
Restart=on-failure
RestartSec=5s

# Hardening
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true
MemoryDenyWriteExecute=false
ReadWritePaths=/opt/agentrail/receipts

# Logging
StandardOutput=journal
StandardError=journal
SyslogIdentifier=agentrail

[Install]
WantedBy=multi-user.target
```

## 4. Enable, Start, and Verify

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now agentrail.service
sudo systemctl status agentrail.service
```

Inspect structured logs in `journald`:

```bash
journalctl -u agentrail.service -f --no-pager
```

Validate unit security exposure:

```bash
systemd-analyze verify /etc/systemd/system/agentrail.service
systemd-analyze security agentrail.service
```
