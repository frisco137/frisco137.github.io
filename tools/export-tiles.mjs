// Local only: export a piece's Instagram tiles as 1080 x 1350 PNGs and a zip.
//   node tools/export-tiles.mjs <piece-slug> "<spec>" [out-folder]
// <spec> is what follows #p= in the tiles address (selections separated by ";").
// Starts its own plain server, opens each tile alone (?tiles&still&solo=N) in headless Edge,
// screenshots it, and zips the folder. Default out-folder: ~/Downloads/chloris-<slug>-tiles
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [slug, spec, outArg] = process.argv.slice(2);
if (!slug || !spec) { console.error('usage: node tools/export-tiles.mjs <slug> "<spec>" [out-folder]'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 4111;
const out = path.resolve(outArg || path.join(os.homedir(), "Downloads", `chloris-${slug}-tiles`));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "chloris-export-"));
const base = `http://localhost:${PORT}/chloris/${slug}/?tiles&still`;
const hash = "#p=" + spec;

const server = spawn(process.execPath, [path.join(root, "tools", "serve.mjs")], { env: { ...process.env, PLAIN: "1", PORT: String(PORT) }, stdio: "ignore" });
const edge = (args) => execFileSync(EDGE, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${prof}`, "--virtual-time-budget=9000", ...args], { encoding: "utf8", maxBuffer: 64 << 20, timeout: 90000 });

try {
  await new Promise((r) => setTimeout(r, 1500));
  const dom = edge(["--window-size=1080,1350", "--dump-dom", base + hash]);
  const n = +((/data-pages="(\d+)"/.exec(dom) || [])[1] || 0);
  if (!n) throw new Error("the tiles did not build (no data-pages); check the spec");
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (/^tile-\d+\.png$/.test(f)) fs.unlinkSync(path.join(out, f));
  for (let i = 1; i <= n; i++) {
    const file = path.join(out, `tile-${String(i).padStart(2, "0")}.png`);
    edge(["--window-size=1080,1350", `--screenshot=${file}`, `${base}&solo=${i}${hash}`]);
    console.log("tile", i, "of", n);
  }
  const zip = out + ".zip";
  if (fs.existsSync(zip)) fs.unlinkSync(zip);
  execFileSync("powershell.exe", ["-NoProfile", "-Command", `Compress-Archive -Path '${out}\\tile-*.png' -DestinationPath '${zip}'`]);
  console.log("done:", zip);
} finally {
  server.kill();
}
