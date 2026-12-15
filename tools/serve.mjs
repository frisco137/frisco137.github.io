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
// live reload, and the local-only preview panel (tools/pv.js: paper, link colour, accent)
const reloadScript = '<script>new EventSource("/__reload").onmessage=()=>location.reload()</script><script src="/tools/pv.js"></script>';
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
    const page = fs.readFileSync(path.join(root, "tools", "phone.html"), "utf8");
    res.end(process.env.PLAIN ? page : page.replace("</body>", reloadScript + "</body>"));
    return;
  }
  let file = path.join(root, url);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    // like GitHub Pages: /chloris -> /chloris/, so the page's relative links (chloris.css) resolve
    if (!url.endsWith("/")) {
      const q = req.url.indexOf("?");
      res.writeHead(301, { Location: req.url.split("?")[0] + "/" + (q >= 0 ? req.url.slice(q) : "") }).end();
      return;
    }
    file = path.join(file, "index.html");
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }).end("404 " + url); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(ext === ".html" && !process.env.PLAIN ? data.toString().replace("</body>", reloadScript + "</body>") : data);
  });
}).listen(port, "127.0.0.1", () => console.log(`preview: http://localhost:${port}  (Ctrl+C to stop)`));

let timer;
fs.watch(root, { recursive: true }, (_, name) => {
  if (!name || name.startsWith(".git")) return;
  clearTimeout(timer);
  timer = setTimeout(() => { for (const c of clients) c.write("data: reload\n\n"); }, 80);
});
