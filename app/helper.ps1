# Prints the rectangles of open windows, front to back, whenever they change.
# Output: [[id,x,y,w,h],...] and nothing else. To skip what is not a real window it looks at the style, the class name,
# the process id and the length of the title. It never reads a title or what is inside a window.
# It ends when its input closes, which happens when the game ends for any reason.
param([uint32]$GamePid)
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Threading;
using System.Runtime.InteropServices;
public static class InkWindows {
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int n);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
  static volatile int wait = 1000;
  static volatile bool stop = false;
  public static void Run(uint game) {
    SetThreadDpiAwarenessContext(new IntPtr(-4));
    var t = new Thread(() => {
      string s;
      while ((s = Console.In.ReadLine()) != null) wait = s.Trim() == "fast" ? 50 : 1000;
      stop = true;
    });
    t.IsBackground = true; t.Start();
    string last = null;
    while (!stop) {
      var sb = new StringBuilder("[");
      EnumWindows((h, l) => {
        if (!IsWindowVisible(h) || IsIconic(h) || GetWindowTextLength(h) == 0) return true;
        uint pid; GetWindowThreadProcessId(h, out pid); if (pid == game) return true;
        int ex = GetWindowLong(h, -20);
        if ((ex & 0x80) != 0 || (ex & 0x20) != 0) return true; // tool windows, click-through overlays
        int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
        var c = new StringBuilder(64); GetClassName(h, c, 64); var cn = c.ToString();
        if (cn == "Progman" || cn == "WorkerW" || cn == "Shell_TrayWnd") return true;
        RECT r; if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) return true;
        if (r.R - r.L < 80 || r.B - r.T < 40) return true;
        if (sb.Length > 1) sb.Append(',');
        sb.Append('[').Append(h.ToInt64()).Append(',').Append(r.L).Append(',').Append(r.T).Append(',')
          .Append(r.R - r.L).Append(',').Append(r.B - r.T).Append(']');
        return true;
      }, IntPtr.Zero);
      sb.Append(']');
      var now = sb.ToString();
      if (now != last) { Console.Out.WriteLine(now); Console.Out.Flush(); last = now; }
      for (int i = 0; i < wait && !stop; i += 50) { Thread.Sleep(50); if (wait == 50) break; }
    }
  }
}
'@
[InkWindows]::Run($GamePid)
