using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

// Removes the paper from a scanned watercolour.
// Model: scan = paper(x,y) * T(x,y), with T the pigment transmittance per channel.
// Paper is estimated per cell (bright percentile), median-filtered, interpolated.
// Output: T after a soft levels cut (paper texture -> pure white), so the image
// can be laid on any paper with mix-blend-mode: multiply.
public static class Unpaper {
  public static string Run(string inPath, string outPath, double lo, double gain, int cell) {
    Bitmap src = new Bitmap(inPath);
    int W = src.Width, H = src.Height;
    Bitmap bmp = new Bitmap(W, H, PixelFormat.Format24bppRgb);
    using (Graphics g = Graphics.FromImage(bmp)) g.DrawImage(src, 0, 0, W, H);
    src.Dispose();
    BitmapData bd = bmp.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadWrite, PixelFormat.Format24bppRgb);
    int stride = bd.Stride;
    byte[] px = new byte[stride * H];
    Marshal.Copy(bd.Scan0, px, 0, px.Length);

    int gx = (W + cell - 1) / cell, gy = (H + cell - 1) / cell;
    double[,,] grid = new double[gx, gy, 3];
    for (int cy = 0; cy < gy; cy++)
      for (int cx = 0; cx < gx; cx++) {
        int x0 = cx * cell, y0 = cy * cell, x1 = Math.Min(W, x0 + cell), y1 = Math.Min(H, y0 + cell);
        int n = (x1 - x0) * (y1 - y0);
        int[] lum = new int[n]; int[] idx = new int[n]; int k = 0;
        for (int y = y0; y < y1; y++)
          for (int x = x0; x < x1; x++) {
            int o = y * stride + x * 3;
            lum[k] = px[o] + px[o + 1] + px[o + 2]; idx[k] = o; k++;
          }
        Array.Sort(lum, idx);
        // average of the 85th..95th percentile brightest pixels = paper
        int a = (int)(n * 0.85), b = Math.Max(a + 1, (int)(n * 0.95));
        double sb = 0, sg = 0, sr = 0;
        for (int i = a; i < b; i++) { sb += px[idx[i]]; sg += px[idx[i] + 1]; sr += px[idx[i] + 2]; }
        grid[cx, cy, 0] = sb / (b - a); grid[cx, cy, 1] = sg / (b - a); grid[cx, cy, 2] = sr / (b - a);
      }
    // 5x5 median on the grid, by luminance rank, to reject cells filled by flower heads
    double[,,] med = new double[gx, gy, 3];
    for (int cy = 0; cy < gy; cy++)
      for (int cx = 0; cx < gx; cx++) {
        System.Collections.Generic.List<double[]> nb = new System.Collections.Generic.List<double[]>();
        for (int dy = -2; dy <= 2; dy++)
          for (int dx = -2; dx <= 2; dx++) {
            int ux = cx + dx, uy = cy + dy;
            if (ux < 0 || uy < 0 || ux >= gx || uy >= gy) continue;
            nb.Add(new double[] { grid[ux, uy, 0], grid[ux, uy, 1], grid[ux, uy, 2] });
          }
        nb.Sort((p, q) => (p[0] + p[1] + p[2]).CompareTo(q[0] + q[1] + q[2]));
        double[] m = nb[(nb.Count * 2) / 3]; // upper-middle: paper is the bright side
        med[cx, cy, 0] = m[0]; med[cx, cy, 1] = m[1]; med[cx, cy, 2] = m[2];
      }

    for (int y = 0; y < H; y++) {
      double fy = (y + 0.5) / cell - 0.5; int iy = (int)Math.Floor(fy); double ty = fy - iy;
      int y0 = Math.Max(0, Math.Min(gy - 1, iy)), y1 = Math.Max(0, Math.Min(gy - 1, iy + 1));
      for (int x = 0; x < W; x++) {
        double fx = (x + 0.5) / cell - 0.5; int ix = (int)Math.Floor(fx); double tx = fx - ix;
        int x0 = Math.Max(0, Math.Min(gx - 1, ix)), x1 = Math.Max(0, Math.Min(gx - 1, ix + 1));
        int o = y * stride + x * 3;
        for (int c = 0; c < 3; c++) {
          double bg = (med[x0, y0, c] * (1 - tx) + med[x1, y0, c] * tx) * (1 - ty)
                    + (med[x0, y1, c] * (1 - tx) + med[x1, y1, c] * tx) * ty;
          double t = Math.Min(1.0, px[o + c] / Math.Max(1.0, bg));
          double d = 1 - t;                       // pigment density
          double e = (d - lo) / (1 - lo);         // cut paper texture
          if (e < 0) e = 0;
          double s = Math.Min(1.0, e / (lo * 1.5 + 1e-6)); // soft knee just above the cut
          e = e * s * s * (3 - 2 * s) * gain;
          if (e > 1) e = 1;
          px[o + c] = (byte)Math.Round(255 * (1 - e));
        }
      }
    }
    Marshal.Copy(px, 0, bd.Scan0, px.Length);
    bmp.UnlockBits(bd);
    bmp.Save(outPath, ImageFormat.Png);
    bmp.Dispose();
    return W + "x" + H;
  }

  // Inside (x,y,w,h): turn light, warm (stain-coloured: R >= G > B, B above minB)
  // pixels white. Paint is darker or greener, so it is left alone.
  public static int Bleach(string inPath, string outPath, int x, int y, int w, int h, int minB) {
    Bitmap b = new Bitmap(inPath);
    Bitmap c = new Bitmap(b.Width, b.Height, PixelFormat.Format24bppRgb);
    using (Graphics g = Graphics.FromImage(c)) g.DrawImage(b, 0, 0, b.Width, b.Height);
    b.Dispose();
    BitmapData bd = c.LockBits(new Rectangle(0, 0, c.Width, c.Height), ImageLockMode.ReadWrite, PixelFormat.Format24bppRgb);
    byte[] px = new byte[bd.Stride * c.Height]; Marshal.Copy(bd.Scan0, px, 0, px.Length);
    int n = 0;
    for (int yy = y; yy < Math.Min(c.Height, y + h); yy++)
      for (int xx = x; xx < Math.Min(c.Width, x + w); xx++) {
        int o = yy * bd.Stride + xx * 3; int B = px[o], G = px[o + 1], R = px[o + 2];
        if (B > minB && R >= G && G > B) { px[o] = px[o + 1] = px[o + 2] = 255; n++; }
      }
    Marshal.Copy(px, 0, bd.Scan0, px.Length); c.UnlockBits(bd);
    c.Save(outPath, ImageFormat.Png); c.Dispose();
    return n;
  }

  // Crop to (x,y,w,h), paint white over erase rects (given in source coords, flat x,y,w,h list),
  // then scale so the height is outH.
  public static string Crop(string inPath, string outPath, int x, int y, int w, int h, int[] erase, int outH) {
    Bitmap src = new Bitmap(inPath);
    using (Graphics g = Graphics.FromImage(src)) {
      for (int i = 0; i + 3 < erase.Length; i += 4)
        g.FillRectangle(Brushes.White, erase[i], erase[i + 1], erase[i + 2], erase[i + 3]);
    }
    int outW = (int)Math.Round((double)w * outH / h);
    Bitmap dst = new Bitmap(outW, outH, PixelFormat.Format24bppRgb);
    using (Graphics g = Graphics.FromImage(dst)) {
      g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
      g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
      g.Clear(Color.White);
      g.DrawImage(src, new Rectangle(0, 0, outW, outH), new Rectangle(x, y, w, h), GraphicsUnit.Pixel);
    }
    src.Dispose();
    dst.Save(outPath, ImageFormat.Png);
    dst.Dispose();
    return outW + "x" + outH;
  }
}
