using System;
using System.IO;
using System.Windows.Forms;
#if !ZERO_NO_UPDATER
using Velopack;
#endif

namespace ZeroSetup
{
    internal static class Program
    {
        [STAThread]
        private static void Main(string[] args)
        {
            // Hooks exit here before any setup/UI. Never let an unauthenticated
            // cached package auto-apply before our signed descriptor is checked.
#if !ZERO_NO_UPDATER
            VelopackApp.Build().SetAutoApplyOnStartup(false).Run();
#endif
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try
            {
                LauncherRequest request = InstanceBroker.Parse(args);
#if ZERO_PORTABLE_BUNDLED
                if (PortableUpdates.TryLaunchCached(args)) return;
#endif
                string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                if (string.IsNullOrWhiteSpace(local)) throw new IOException("Your Windows app-data folder is unavailable. Ask your device administrator or IT for help.");
                string data = Path.Combine(local, Distribution.DataFolder);
                string runtimeData = Distribution.DataRoot(local);
                KitFiles.RejectReparseAncestors(data);
                KitFiles.RejectReparseAncestors(runtimeData);
                using (var broker = new InstanceBroker())
                {
                    if (!broker.IsOwner) { broker.Forward(request); return; }
#if ZERO_PORTABLE_BUNDLED
                    PortableUpdates.StartBackground();
#endif
                    using (var window = new MainForm(data, request, runtimeData))
                    {
                        // Handle exists before the pipe can deliver a request.
                        var handle = window.Handle;
                        broker.Listen(next => { if (!window.IsDisposed) window.BeginInvoke(new Action(() => window.Request(next))); });
                        Application.Run(window);
                    }
                }
#if ZERO_PORTABLE_BUNDLED
                // The editor is already open and the broker is released. Keep
                // the bounded download alive without delaying either handoff.
                PortableUpdates.BackgroundTask?.GetAwaiter().GetResult();
#endif
            }
            catch (Exception error)
            {
                MessageBox.Show(Distribution.LaunchError + "\r\n\r\n" + error.Message,
                    "Zero", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }
}
