using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

// Cuts a seamless paper-texture tile from a scanned sheet.
// 1. find the largest blank square (no paint) using the cleaned image (white = paper)
// 2. high-pass the scan's luminance (divide by a wide blur) so stains and
//    yellowing go and only the paper's tooth and fibres stay
// 3. make it tile by cross-fading with a half-offset copy (variance-preserving)
// 4. write grey 128 +/- detail, for background-blend-mode: soft-light
public static class PaperTile {
  public static double Mean = 0.985;
  public static double WarmR = 0.75, WarmB = 1.35;
  static float[] Lum(Bitmap b, out int W, out int H) {
    W = b.Width; H = b.Height;
    Bitmap c = new Bitmap(W, H, PixelFormat.Format24bppRgb);
    using (Graphics g = Graphics.FromImage(c)) g.DrawImage(b, 0, 0, W, H);
    BitmapData bd = c.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
    byte[] px = new byte[bd.Stride * H]; Marshal.Copy(bd.Scan0, px, 0, px.Length);
    float[] L = new float[W * H];
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      int o = y * bd.Stride + x * 3;
      L[y * W + x] = 0.114f * px[o] + 0.587f * px[o + 1] + 0.299f * px[o + 2];
    }
    c.UnlockBits(bd); c.Dispose();
    return L;
  }
  static float[] Box(float[] a, int W, int H, int r) {
    float[] t = new float[W * H], o = new float[W * H];
    for (int y = 0; y < H; y++) { double s = 0; int n = 0;
      for (int x = -r; x < W; x++) {
        if (x + r < W) { s += a[y * W + x + r]; n++; }
        if (x - r - 1 >= 0) { s -= a[y * W + x - r - 1]; n--; }
        if (x >= 0) t[y * W + x] = (float)(s / n);
      } }
    for (int x = 0; x < W; x++) { double s = 0; int n = 0;
      for (int y = -r; y < H; y++) {
        if (y + r < H) { s += t[(y + r) * W + x]; n++; }
        if (y - r - 1 >= 0) { s -= t[(y - r - 1) * W + x]; n--; }
        if (y >= 0) o[y * W + x] = (float)(s / n);
      } }
    return o;
  }

  public static string Run(string scan, string clean, int S, int margin, int blurR, double gain, string outPath) {
    int W, H, W2, H2;
    Bitmap bs = new Bitmap(scan); float[] L = Lum(bs, out W, out H); bs.Dispose();
    Bitmap bc = new Bitmap(clean); float[] C = Lum(bc, out W2, out H2); bc.Dispose();
    // ink integral image
    long[] I = new long[(W + 1) * (H + 1)];
    for (int y = 0; y < H; y++) { long row = 0;
      for (int x = 0; x < W; x++) { row += C[y * W + x] < 240 ? 1 : 0; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
    long best = long.MaxValue; int bx = 0, by = 0;
    for (int y = margin; y + S <= H - margin; y += 8)
      for (int x = margin; x + S <= W - margin; x += 8) {
        long ink = I[(y + S) * (W + 1) + x + S] - I[y * (W + 1) + x + S] - I[(y + S) * (W + 1) + x] + I[y * (W + 1) + x];
        if (ink < best) { best = ink; bx = x; by = y; }
      }
    // high-pass: ratio to a wide (3x box ~ gaussian) blur
    float[] B = Box(Box(Box(L, W, H, blurR), W, H, blurR), W, H, blurR);
    float[] P = new float[S * S]; double mean = 0;
    for (int y = 0; y < S; y++) for (int x = 0; x < S; x++) {
      int i = (by + y) * W + bx + x;
      float r = L[i] / Math.Max(1f, B[i]) - 1f;
      P[y * S + x] = r; mean += r;
    }
    mean /= S * S;
    for (int i = 0; i < P.Length; i++) P[i] -= (float)mean;
    // seamless: cross-fade with the half-offset copy
    float[] T = new float[S * S]; double sd = 0;
    for (int y = 0; y < S; y++) for (int x = 0; x < S; x++) {
      double fx = Math.Sin(Math.PI * (x + 0.5) / S), fy = Math.Sin(Math.PI * (y + 0.5) / S);
      double wa = fx * fy;                              // 0 at the tile edges
      double wb = 1 - wa;
      float a = P[y * S + x], b = P[((y + S / 2) % S) * S + (x + S / 2) % S];
      double v = (wa * a + wb * b) / Math.Sqrt(wa * wa + wb * wb);
      T[y * S + x] = (float)v; sd += v * v;
    }
    sd = Math.Sqrt(sd / (S * S));
    Bitmap o = new Bitmap(S, S, PixelFormat.Format24bppRgb);
    BitmapData od = o.LockBits(new Rectangle(0, 0, S, S), ImageLockMode.WriteOnly, PixelFormat.Format24bppRgb);
    byte[] q = new byte[od.Stride * S];
    // multiply-ready: mean 'Mean', deviation = gain x the paper's own relative
    // deviation, soft-clipped at 2.5 sd so foxing specks don't repeat visibly
    double c = 2.5 * sd;
    for (int y = 0; y < S; y++) for (int x = 0; x < S; x++) {
      double t = c * Math.Tanh(T[y * S + x] / c);
      // warm: blue varies most, red least, so fibres read as brown, not grey
      int k = y * od.Stride + x * 3;
      q[k]     = (byte)Math.Max(0, Math.Min(255, Math.Round(255 * Mean * (1 + WarmB * gain * t))));
      q[k + 1] = (byte)Math.Max(0, Math.Min(255, Math.Round(255 * Mean * (1 + 1.00 * gain * t))));
      q[k + 2] = (byte)Math.Max(0, Math.Min(255, Math.Round(255 * Mean * (1 + WarmR * gain * t))));
    }
    Marshal.Copy(q, 0, od.Scan0, q.Length); o.UnlockBits(od);
    o.Save(outPath, ImageFormat.Png); o.Dispose();
    return "patch at " + bx + "," + by + " ink px " + best + " sd " + sd.ToString("0.0000");
  }
}
