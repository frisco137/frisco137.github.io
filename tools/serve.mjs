// Local preview with live reload. No dependencies.
//   node tools/serve.mjs        then open http://localhost:4000
//                               Chloris on a phone screen: http://localhost:4000/phone
// PLAIN=1 PORT=4001 node tools/serve.mjs   serves the page exactly as published (no reload, no switch)
// Saving any file in the site reloads the open browser tab.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 4000);
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".mjs": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".png": "image/png", ".jpg": "image/jpeg", ".pdf": "application/pdf",
  ".woff2": "font/woff2", ".woff": "font/woff", ".txt": "text/plain; charset=utf-8",
};
const reloadScript =
  '<script>new EventSource("/__reload").onmessage=()=>location.reload()</script>' +
  // Preview-only paper switcher (never part of the published page).
  // Click an option at the bottom right, or press 1-6. The choice survives reloads.
  `<script>(() => {
  const warm = 'url("tools/preview/paperW-a.webp"), url("tools/preview/paperW-b.webp")';
  const neutral = 'url("tools/preview/paperN-a.webp"), url("tools/preview/paperN-b.webp")';
  const lightWarm = 'url("tools/preview/paperLW-a.webp"), url("tools/preview/paperLW-b.webp")';
  const lightNeutral = 'url("tools/preview/paperLN-a.webp"), url("tools/preview/paperLN-b.webp")';
  const papers = [
    ["cream", "#fdf7ed", warm],
    ["warm white", "#fffcf5", warm],
    ["neutral off-white", "#fdfdfa", neutral],
    ["paper white", "#ffffff", neutral],
    ["lightest warm", "#fffdf9", lightWarm],
    ["lightest neutral", "#ffffff", lightNeutral],
  ];
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;right:1rem;bottom:1rem;z-index:9;font:13px/1.6 system-ui,sans-serif;" +
    "background:rgba(255,255,255,.9);border:1px solid #cdc3b2;border-radius:6px;padding:.35rem .6rem;color:#5a5248";
  const set = (i) => {
    const h = document.documentElement.style;
    h.backgroundColor = papers[i][1]; h.backgroundImage = papers[i][2];
    localStorage.setItem("paper", i);
    bar.querySelectorAll("a").forEach((a, j) => { a.style.fontWeight = j === i ? "600" : "400"; a.style.color = j === i ? "#1c1814" : "#857b6e"; });
  };
  bar.innerHTML = "preview paper: " + papers.map((p, i) => '<a href="#" data-i="' + i + '" style="text-decoration:none">' + (i + 1) + " " + p[0] + "</a>").join(" &middot; ");
  bar.addEventListener("click", (e) => { const i = e.target.dataset && e.target.dataset.i; if (i != null) { e.preventDefault(); set(+i); } });
  addEventListener("keydown", (e) => { const n = +e.key; if (n >= 1 && n <= papers.length) set(n - 1); });
  document.body.appendChild(bar);
  set(Math.min(+(localStorage.getItem("paper") || 4), papers.length - 1));
})();</script>`;
const clients = new Set();

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/__reload") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    res.write(": connected\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  // /phone: Chloris inside phone-sized frames (tools/phone.html), local only
  if (url === "/phone" || url === "/phone/") {
    res.writeHead(200, { "Content-Type": types[".html"], "Cache-Control": "no-store" });
    res.end(fs.readFileSync(path.join(root, "tools", "phone.html")));
    return;
  }
  let file = path.join(root, url);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }).end("404 " + url); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream", "Cache-Control": "no-store" });
    // Chloris pages get only the live reload, not the research page's paper switch
    const inject = url.startsWith("/chloris") ? '<script>new EventSource("/__reload").onmessage=()=>location.reload()</script>' : reloadScript;
    res.end(ext === ".html" && !process.env.PLAIN ? data.toString().replace("</body>", inject + "</body>") : data);
  });
}).listen(port, "127.0.0.1", () => console.log(`preview: http://localhost:${port}  (Ctrl+C to stop)`));

let timer;
fs.watch(root, { recursive: true }, (_, name) => {
  if (!name || name.startsWith(".git")) return;
  clearTimeout(timer);
  timer = setTimeout(() => { for (const c of clients) c.write("data: reload\n\n"); }, 80);
});
