import { AgentRailMcpServer } from "../src/lib/mcp-server.js";
import { AgentRegistry } from "../lib/agent-registry.js";
import { X402Gateway } from "../lib/x402-gateway.js";

// Let's import the server or simulate the tools/list logic
import * as childProcess from "child_process";

const proc = childProcess.spawn("npx", ["tsx", "src/cli/mcp-stdio.ts"], {
  stdio: ["pipe", "pipe", "inherit"],
  shell: true,
});

proc.stdout.on("data", (data) => {
  const lines = data.toString().split("\n");
  for (const line of lines) {
    if (!line.trim()) continue;
    const json = JSON.parse(line);
    if (json.id === 1) {
      console.log("Initialize Response:", json.result);
      // Ask for tools/list
      proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }) + "\n");
    } else if (json.id === 2) {
      console.log(`Received ${json.result.tools.length} tools from tools/list!`);
      // Let's inspect tools schemas
      for (const t of json.result.tools) {
        // Check for array without items
        for (const [propName, propDef] of Object.entries(t.inputSchema.properties as any)) {
          if ((propDef as any).type === "array" && !(propDef as any).items) {
            console.error(`🚨 SCHEMA BUG: Tool '${t.name}' property '${propName}' is type 'array' without 'items' schema!`);
          }
          if ((propDef as any).type === "string" && propName.toLowerCase().includes("count") && !propName.includes("string")) {
            console.warn(`⚠️ POTENTIAL TYPE BUG: Tool '${t.name}' property '${propName}' typed as string instead of number`);
          }
        }
      }
      proc.kill();
      process.exit(0);
    }
  }
});

proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) + "\n");
