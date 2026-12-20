using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;

namespace ZeroSetup
{
    internal sealed class NativeSetupBackend : IAutomaticSetupBackend
    {
        private readonly string home;
        private readonly string dataRoot;
        private readonly string runtimeRoot;
        private string bundledKit;
        private WindowsRuntime runtime;
        internal Func<bool> ApproveDependencies { get; set; }
        internal Func<bool> ApproveGitDownload { get; set; }
        internal NativeSetupBackend(string dataRoot, string runtimeRoot = null)
        {
            this.dataRoot = dataRoot;
            this.runtimeRoot = runtimeRoot ?? dataRoot;
            home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        }
        private async Task EnsureKit(CancellationToken cancellation)
        {
            if (bundledKit != null) return;
            using (Stream archive = Assembly.GetExecutingAssembly().GetManifestResourceStream("ZeroKit.zip"))
            {
                if (archive == null) throw new InvalidDataException("This build is missing its embedded Zero kit.");
                bundledKit = await Task.Run(() => KitFiles.RetainEmbeddedKit(archive, dataRoot, cancellation), cancellation);
            }
        }

        public async Task Prepare(Action<string> progress, CancellationToken cancellation)
        {
#if ZERO_STORE
            if (!DependencyConsent.Ensure(dataRoot, ApproveDependencies)) throw new OperationCanceledException("Dependency download declined.");
#endif
#if ZERO_PORTABLE_BUNDLED
            PortableUpdates.BeginLaunch();
#endif
            await EnsureKit(cancellation);
            progress("Preparing Zero…");
            var target = KitFiles.InspectDefaultFolder(home);
            await Task.Run(() => target.Existing
#if ZERO_PORTABLE_BUNDLED
                ? KitFiles.UpdateCompletePortableKit(bundledKit, target, cancellation)
#else
                ? KitFiles.UpdateKit(bundledKit, target, cancellation)
#endif
                : KitFiles.PlaceFreshKit(bundledKit, home, Distribution.KitFolder, cancellation), cancellation);
            // Configuration is always trusted from this installed app's payload,
            // rather than from an editable student copy of the support files.
            // The package's child editor may run without the virtual file view.
            // Retain and copy through the short path, but hand the real snapshot
            // location to the editor and its extension host.
            string executionKit = Path.Combine(runtimeRoot + "-embedded-kits", Path.GetFileName(bundledKit));
            string portableTools = null;
#if ZERO_PORTABLE
            string portableRoot = AppDomain.CurrentDomain.BaseDirectory;
            if (!System.Text.RegularExpressions.Regex.IsMatch(portableRoot, @"^[A-Za-z]:[\\/]"))
                throw new IOException("Ask school IT to copy Zero Portable to an approved folder on this computer’s local drive.");
            portableTools = Path.Combine(portableRoot, "tools");
#endif
            WindowsRuntimeAsset bundledEditor = null;
#if ZERO_PORTABLE_BUNDLED
            using (Stream manifest = Assembly.GetExecutingAssembly().GetManifestResourceStream("ZeroPortableEditor.json"))
            {
                if (manifest == null) throw new InvalidDataException("Zero's bundled editor pin is missing.");
                using (var reader = new StreamReader(manifest))
                    bundledEditor = new System.Web.Script.Serialization.JavaScriptSerializer().Deserialize<WindowsRuntimeAsset>(reader.ReadToEnd());
                if (bundledEditor == null) throw new InvalidDataException("Zero's bundled editor pin is invalid.");
            }
#endif
            runtime = new WindowsRuntime(bundledKit, runtimeRoot, Path.Combine(target.Path, "starter"),
                storageRoot: dataRoot, executionKitRoot: executionKit, portableTools: portableTools, bundledEditor: bundledEditor);
#if ZERO_STORE
            runtime.ApproveGitDownload = () => DependencyConsent.EnsureGit(dataRoot, ApproveGitDownload);
#endif
            await runtime.Prepare(progress, cancellation);
        }
        public async Task Open(CancellationToken cancellation, string uri)
        {
            if (runtime == null) throw new InvalidOperationException("Prepare Zero before opening the editor.");
            string marker = Path.Combine(dataRoot, "editor-opened");
            KitFiles.RejectReparseAncestors(marker);
            await runtime.Open(File.Exists(marker), cancellation, uri);
            File.WriteAllText(marker, "1");
#if ZERO_PORTABLE_BUNDLED
            PortableUpdates.MarkHealthy();
#endif
        }
        public void Dispose() { bundledKit = null; }
    }
}
