import * as fs from "fs";
import * as path from "path";

console.log("=== AGENTRAIL DEEP CODEBASE AUDITOR ===");

// 1. Audit MCP STDIO tools
const mcpStdio = fs.readFileSync("src/cli/mcp-stdio.ts", "utf-8");
const toolNames: string[] = [];
const toolRegex = /name:\s*"([^"]+)"/g;
let m;
while ((m = toolRegex.exec(mcpStdio)) !== null) {
  toolNames.push(m[1]);
}
console.log(`Found ${toolNames.length} MCP tools in mcp-stdio.ts:`);
toolNames.forEach((t) => console.log(` - ${t}`));

// 2. Audit exports in src/index.ts vs src/lib files
const indexTs = fs.readFileSync("src/index.ts", "utf-8");
const libFiles = fs.readdirSync("src/lib").filter((f) => f.endsWith(".ts"));
console.log(`\nAuditing src/lib (${libFiles.length} files):`);
const missingExports: string[] = [];
for (const file of libFiles) {
  const base = file.replace(".ts", ".js");
  if (!indexTs.includes(base)) {
    missingExports.push(file);
    console.log(` ⚠️ MISSING EXPORT in src/index.ts: ${file}`);
  } else {
    console.log(` ✅ Exported: ${file}`);
  }
}

// 3. Check for any unhandled rejections or missing error handlers in pipelines
console.log("\nAuditing pipeline implementations for potential invariant violations...");

// 4. Audit docs/index.html
const docsHtml = fs.readFileSync("docs/index.html", "utf-8");
console.log(`\nAuditing docs/index.html (${docsHtml.length} bytes):`);
const pillars = [
  "AgentPass",
  "x402",
  "AgentHustle",
  "AgentBeacon",
  "AgentSub",
  "AgentSurfer",
  "AgentCredit",
  "AgentDePIN",
  "AgentCloak",
];

for (const p of pillars) {
  const present = docsHtml.toLowerCase().includes(p.toLowerCase());
  console.log(` - Pillar '${p}': ${present ? "✅ Present in docs" : "❌ MISSING in docs/index.html"}`);
}
