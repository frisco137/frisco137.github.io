// Local preview with live reload. No dependencies.
//   node tools/serve.mjs        then open http://localhost:4000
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
  // Preview-only plate switcher (never part of the published page).
  // Click a name at the bottom right, or press 1-4. The choice survives reloads.
  `<script>(() => {
  const plates = [
    ["lavender", "images/plate-lavender.webp", "Lavender"],
    ["larkspur", "images/alternates/plate-larkspur.webp", "Larkspur"],
    ["love-in-a-mist", "images/alternates/plate-love-in-a-mist.webp", "Love-in-a-mist"],
    ["scabious", "images/alternates/plate-scabious.webp", "Field scabious"],
  ];
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;right:1rem;bottom:1rem;z-index:9;font:13px/1.6 system-ui,sans-serif;" +
    "background:rgba(255,255,255,.85);border:1px solid #cdc3b2;border-radius:6px;padding:.35rem .6rem;color:#5a5248";
  const set = (i) => {
    const [, src, title] = plates[i];
    document.querySelectorAll(".plate img, .sprig").forEach((im) => {
      im.removeAttribute("width"); im.removeAttribute("height"); im.src = src;
    });
    const c = document.querySelector(".credit i"); if (c) c.textContent = title;
    localStorage.setItem("plate", i);
    bar.querySelectorAll("a").forEach((a, j) => { a.style.fontWeight = j === i ? "600" : "400"; a.style.color = j === i ? "#2b2620" : "#857b6e"; });
  };
  bar.innerHTML = "preview plate: " + plates.map((p, i) => '<a href="#" data-i="' + i + '" style="text-decoration:none">' + (i + 1) + " " + p[0] + "</a>").join(" &middot; ");
  bar.addEventListener("click", (e) => { const i = e.target.dataset && e.target.dataset.i; if (i != null) { e.preventDefault(); set(+i); } });
  addEventListener("keydown", (e) => { const n = +e.key; if (n >= 1 && n <= plates.length) set(n - 1); });
  document.body.appendChild(bar);
  set(+(localStorage.getItem("plate") || 0));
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
  let file = path.join(root, url);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }).end("404 " + url); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(ext === ".html" ? data.toString().replace("</body>", reloadScript + "</body>") : data);
  });
}).listen(port, "127.0.0.1", () => console.log(`preview: http://localhost:${port}  (Ctrl+C to stop)`));

let timer;
fs.watch(root, { recursive: true }, (_, name) => {
  if (!name || name.startsWith(".git")) return;
  clearTimeout(timer);
  timer = setTimeout(() => { for (const c of clients) c.write("data: reload\n\n"); }, 80);
});
