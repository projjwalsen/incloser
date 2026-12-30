#!/usr/bin/env node
/**
 * Start Metro for a physical device on Expo Go using LAN IP (not localhost).
 * Cursor/CI non-interactive starts often show http://localhost — phones cannot use that.
 */
const { spawn } = require("child_process");
const { execSync } = require("child_process");

function getLanIp() {
  for (const iface of ["en0", "en1"]) {
    try {
      const ip = execSync(`ipconfig getifaddr ${iface} 2>/dev/null`, { encoding: "utf8" }).trim();
      if (ip) return ip;
    } catch {
      // try next interface
    }
  }
  return null;
}

const port = process.env.EXPO_PORT || process.argv.find((a) => /^\d+$/.test(a)) || "8083";
const ip = getLanIp();

if (!ip) {
  console.error("Could not detect LAN IP (try: ipconfig getifaddr en0). Use npm run dev:tunnel instead.");
  process.exit(1);
}

const expoGoUrl = `exp://${ip}:${port}`;
const statusUrl = `http://${ip}:${port}/status`;

console.log("");
console.log("══════════════════════════════════════════════════════════");
console.log("  Expo Go (same Wi‑Fi as this Mac)");
console.log("══════════════════════════════════════════════════════════");
console.log("");
console.log("  Enter this in Expo Go → Enter URL:");
console.log(`  ${expoGoUrl}`);
console.log("");
console.log(`  Sanity check (phone browser): ${statusUrl}`);
console.log("  (Metro log may still say localhost — ignore that on the Mac.)");
console.log("");

const extraArgs = process.argv.slice(2).filter((a) => !/^\d+$/.test(a));
const env = { ...process.env };
if (env.CI === "" || env.CI === "0" || env.CI === "false") delete env.CI;
env.REACT_NATIVE_PACKAGER_HOSTNAME = ip;

const child = spawn(
  "npx",
  ["expo", "start", "--host", "lan", "--port", String(port), ...extraArgs],
  { stdio: "inherit", env, shell: false },
);

child.on("exit", (code) => process.exit(code ?? 0));