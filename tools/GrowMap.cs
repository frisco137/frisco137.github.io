using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

// Arrival-time map for a "water through paper" reveal of a painted plate.
// Water starts at the roots (lowest painted pixels) and spreads through paint
// only: fast along dark, dense strokes (stems), slower into pale washes
// (petals, leaf tips), with pore-like noise so the front is uneven. Gaps in
// the paint are crossed at a high cost, so loose petals still fill, late.
// Output: grey PNG, 0 = wet first ... 254 = wet last, 255 = bare paper.
public static class GrowMap {
  class Heap {
    int[] idx = new int[1 << 16]; float[] key = new float[1 << 16]; int n = 0;
    public int Count { get { return n; } }
    public void Push(int i, float k) {
      if (n == idx.Length) { Array.Resize(ref idx, n * 2); Array.Resize(ref key, n * 2); }
      int c = n++; idx[c] = i; key[c] = k;
      while (c > 0) { int p = (c - 1) / 2; if (key[p] <= key[c]) break; Swap(p, c); c = p; }
    }
    public int Pop(out float k) {
      int top = idx[0]; k = key[0]; n--; idx[0] = idx[n]; key[0] = key[n];
      int c = 0;
      while (true) { int l = 2 * c + 1, r = l + 1, m = c;
        if (l < n && key[l] < key[m]) m = l; if (r < n && key[r] < key[m]) m = r;
        if (m == c) break; Swap(m, c); c = m; }
      return top;
    }
    void Swap(int a, int b) { int t = idx[a]; idx[a] = idx[b]; idx[b] = t; float u = key[a]; key[a] = key[b]; key[b] = u; }
  }

  // smooth value noise in [0,1], cell size s pixels
  static float[] ValueNoise(int W, int H, float s, Random rnd) {
    int gw = (int)(W / s) + 2, gh = (int)(H / s) + 2;
    float[] g = new float[gw * gh]; for (int i = 0; i < g.Length; i++) g[i] = (float)rnd.NextDouble();
    float[] o = new float[W * H];
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      float fx = x / s, fy = y / s; int ix = (int)fx, iy = (int)fy; float tx = fx - ix, ty = fy - iy;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      float a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
      o[y * W + x] = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    }
    return o;
  }

  public static string Run(string cleanPng, string outPng, int outH, int seed, double poreAmt) {
    Bitmap src = new Bitmap(cleanPng);
    int H = outH, W = (int)Math.Round((double)src.Width * outH / src.Height);
    Bitmap b = new Bitmap(W, H, PixelFormat.Format24bppRgb);
    using (Graphics g = Graphics.FromImage(b)) {
      g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
      g.DrawImage(src, 0, 0, W, H);
    }
    src.Dispose();
    BitmapData bd = b.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
    byte[] px = new byte[bd.Stride * H]; Marshal.Copy(bd.Scan0, px, 0, px.Length); int stride = bd.Stride;
    b.UnlockBits(bd); b.Dispose();

    float[] dens = new float[W * H]; bool[] ink = new bool[W * H];
    int lowest = -1;
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      int o = y * stride + x * 3;
      int mn = Math.Min(px[o], Math.Min(px[o + 1], px[o + 2]));
      float d = 1f - mn / 255f; dens[y * W + x] = d;
      if (d > 0.08f) ink[y * W + x] = true;
    }
    // the roots: lowest row with real paint (several dense pixels), not stray specks
    for (int y = H - 1; y >= 0 && lowest < 0; y--) { int c = 0; for (int x = 0; x < W; x++) if (dens[y * W + x] > 0.25f) c++; if (c >= 3) lowest = y; }
    Random rnd = new Random(seed);
    float[] n1 = ValueNoise(W, H, 7f, rnd), n2 = ValueNoise(W, H, 2.2f, rnd);

    float[] cost = new float[W * H];
    for (int i = 0; i < W * H; i++) {
      if (!ink[i]) { cost[i] = 30f; continue; }
      float pore = (float)(1 - poreAmt + poreAmt * (0.65 * n1[i] + 0.35 * n2[i]) * 2);   // ~[1-a, 1+a]
      float speed = (0.18f + dens[i]) / Math.Max(0.15f, pore);
      cost[i] = 1f / speed;
    }

    // seeds: painted pixels in the lowest few rows that hold paint (the roots)
    float[] dist = new float[W * H]; for (int i = 0; i < dist.Length; i++) dist[i] = float.MaxValue;
    Heap h = new Heap(); int seeds = 0;
    int band = Math.Max(3, H / 60);
    for (int y = Math.Max(0, lowest - band); y <= lowest; y++)
      for (int x = 0; x < W; x++) if (dens[y * W + x] > 0.25f) { int i = y * W + x; dist[i] = 0; h.Push(i, 0); seeds++; }

    int[] dx = { 1, -1, 0, 0, 1, 1, -1, -1 }, dy = { 0, 0, 1, -1, 1, -1, 1, -1 };
    float[] dl = { 1, 1, 1, 1, 1.4142f, 1.4142f, 1.4142f, 1.4142f };
    while (h.Count > 0) {
      float k; int i = h.Pop(out k); if (k > dist[i]) continue;
      int x = i % W, y = i / W;
      for (int m = 0; m < 8; m++) {
        int nx = x + dx[m], ny = y + dy[m]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        int j = ny * W + nx; float nd = k + dl[m] * 0.5f * (cost[i] + cost[j]);
        if (nd < dist[j]) { dist[j] = nd; h.Push(j, nd); }
      }
    }
    // normalise over painted pixels (98th percentile = last to wet)
    int cnt = 0; for (int i = 0; i < W * H; i++) if (ink[i]) cnt++;
    float[] v = new float[cnt]; int c2 = 0; for (int i = 0; i < W * H; i++) if (ink[i]) v[c2++] = dist[i];
    Array.Sort(v); float top = v[(int)(cnt * 0.98)];
    Bitmap o2 = new Bitmap(W, H, PixelFormat.Format24bppRgb);
    BitmapData od = o2.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.WriteOnly, PixelFormat.Format24bppRgb);
    byte[] q = new byte[od.Stride * H];
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      int i = y * W + x;
      // bare paper still gets a (late-ish) time so soft halos around strokes fill smoothly
      float t = Math.Min(1f, dist[i] / top);
      byte g = ink[i] ? (byte)Math.Round(t * 254) : (byte)Math.Min(254, Math.Round(t * 254) + 2);
      int k2 = y * od.Stride + x * 3; q[k2] = q[k2 + 1] = q[k2 + 2] = g;
    }
    Marshal.Copy(q, 0, od.Scan0, q.Length); o2.UnlockBits(od);
    o2.Save(outPng, ImageFormat.Png); o2.Dispose();
    return W + "x" + H + " seeds " + seeds + " ink " + cnt;
  }
}
