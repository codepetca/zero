using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net.Http;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace ZeroSetup
{
    // Original Zero.exe is a permanent offline fallback. Updates are complete,
    // immutable side-by-side snapshots; only a verified snapshot can be launched.
    internal static class PortableUpdates
    {
        internal const string Channel = "zero-portable-x64-v1";
        internal const string Feed = "https://zero.codepet.ca/updates/portable/stable.json";
        internal static readonly string[] Names = { "app", "jdk", "git", "node", "vscodium", "java" };
        private const string EnvelopeFile = ".update-envelope.json";
        private const string Cache = ".zero-updates";
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool CreateHardLink(string name, string existing, IntPtr security);
        private static string PublicKey()
        {
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("PortableUpdater.json"))
            using (var reader = new StreamReader(stream)) return (string)Parse(Encoding.UTF8.GetBytes(reader.ReadToEnd()))["publicKeyXml"];
        }
        private static Version CurrentVersion()
        {
            var value = Assembly.GetExecutingAssembly().GetCustomAttributes<AssemblyMetadataAttribute>().FirstOrDefault(a => a.Key == "ZeroPortableVersion");
            return Version.Parse(value == null ? "0.0.0" : value.Value);
        }
        internal static string OriginalRoot(string executing)
        {
            var directory = new DirectoryInfo(Path.GetFullPath(executing));
            if (directory.Parent != null && directory.Parent.Name == "versions" && directory.Parent.Parent != null &&
                directory.Parent.Parent.Name == Cache && directory.Parent.Parent.Parent != null && ValidVersion(directory.Name))
                return directory.Parent.Parent.Parent.FullName;
            return directory.FullName;
        }
        internal static bool AutomaticEnabled { get { return Eligible(OriginalRoot(AppDomain.CurrentDomain.BaseDirectory)); } }
        private static bool Eligible(string root)
        {
            try {
                WindowsRuntimeFolders.Check(root);
                if (!Regex.IsMatch(root, @"^[A-Za-z]:[\\/]")) return false;
                if (File.Exists(Path.Combine(root, "DisableUpdates")) || Directory.Exists(Path.Combine(root, "DisableUpdates"))) return false;
                if (new DriveInfo(Path.GetPathRoot(root)).DriveType == DriveType.Network) return false;
                using (var identity = WindowsIdentity.GetCurrent()) {
                    if (new WindowsPrincipal(identity).IsInRole(WindowsBuiltInRole.Administrator)) return false;
                    var acl = Directory.GetAccessControl(root);
                    if (acl.GetOwner(typeof(SecurityIdentifier)).Value != identity.User.Value) return false;
                    foreach (FileSystemAccessRule rule in acl.GetAccessRules(true, true, typeof(SecurityIdentifier))) {
                        if ((rule.PropagationFlags & PropagationFlags.InheritOnly) != 0) continue;
                        string sid = rule.IdentityReference.Value;
                        if (rule.AccessControlType == AccessControlType.Allow && sid != identity.User.Value && sid != "S-1-5-18" && sid != "S-1-5-32-544" &&
                            (rule.FileSystemRights & (FileSystemRights.WriteData | FileSystemRights.AppendData | FileSystemRights.WriteAttributes | FileSystemRights.WriteExtendedAttributes | FileSystemRights.Delete | FileSystemRights.DeleteSubdirectoriesAndFiles | FileSystemRights.ChangePermissions | FileSystemRights.TakeOwnership)) != 0) return false;
                    }
                }
                string probe = Path.Combine(root, ".zero-write-" + Guid.NewGuid().ToString("N"));
                using (var output = new FileStream(probe, FileMode.CreateNew, FileAccess.Write, FileShare.None, 1, FileOptions.DeleteOnClose)) { }
                return true;
            } catch { return false; }
        }
        internal static bool TryLaunchCached(string[] args)
        {
            try {
                string executing = Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd(Path.DirectorySeparatorChar);
                string root = OriginalRoot(executing);
                // A cached process handles the broker and background download itself.
                if (!String.Equals(root.TrimEnd(Path.DirectorySeparatorChar), executing, StringComparison.OrdinalIgnoreCase) || !Eligible(root)) return false;
                string versionRoot = Path.Combine(root, Cache, "versions");
                WindowsRuntimeFolders.Check(versionRoot);
                if (!Directory.Exists(versionRoot)) return false;
                using (var deadline = new CancellationTokenSource(TimeSpan.FromMinutes(3)))
                using (var folders = new WindowsRuntimeFolders()) {
                    folders.Ensure(root);
                    foreach (string candidate in Candidates(versionRoot, CurrentVersion())) {
                        try {
                            folders.Ensure(candidate);
                            string pending = Path.Combine(candidate, ".launch-pending"); WindowsRuntimeFolders.Check(pending);
                            if (File.Exists(pending) && !File.Exists(Path.Combine(candidate, ".launch-healthy"))) continue;
                            JObject descriptor = VerifyEnvelope(ReadSmall(Path.Combine(candidate, EnvelopeFile)), PublicKey());
                            if ((string)descriptor["version"] != Path.GetFileName(candidate)) continue;
                            VerifyInstallation(candidate, descriptor, deadline.Token);
                            string exe = Path.Combine(candidate, "Zero.exe");
                            WindowsRuntimeFolders.Check(exe);
                            using (var held = new FileStream(exe, FileMode.Open, FileAccess.Read, FileShare.Read)) {
                                // All public arguments were already validated by InstanceBroker.Parse.
                                var process = Process.Start(new ProcessStartInfo(exe, String.Join(" ", args.Select(Quote))) {
                                    UseShellExecute = false, WorkingDirectory = candidate
                                });
                                if (process == null) continue;
                                process.Dispose(); return true;
                            }
                        } catch (OperationCanceledException) { return false; } catch { /* Fall back to previous complete snapshot. */ }
                    }
                }
            } catch { /* Original executable remains usable offline. */ }
            return false;
        }
        private static string Quote(string argument) { return "\"" + argument.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\""; }
        private const string Healthy = ".launch-healthy";
        private const string Pending = ".launch-pending";
        private static string ExecutingFolder()
        {
            return Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd(Path.DirectorySeparatorChar);
        }

        // Only an actual editor request by the broker owner starts a trial.
        // Older original launchers already skip pending snapshots on reopen.
        private static Action cancelLaunch;
        internal static void BeginLaunch()
        {
            cancelLaunch = null;
            try {
                string executing = ExecutingFolder();
                if (OriginalRoot(executing) != executing) cancelLaunch = BeginLaunch(executing);
            } catch { }
        }
        internal static void CancelLaunch()
        {
            try { cancelLaunch?.Invoke(); } catch { }
            cancelLaunch = null;
        }
        internal static Action BeginLaunch(string executing)
        {
            string healthy = Path.Combine(executing, Healthy), pending = Path.Combine(executing, Pending);
            WindowsRuntimeFolders.Check(healthy); WindowsRuntimeFolders.Check(pending);
            if (File.Exists(pending)) return null;
            bool restore = File.Exists(healthy);
            if (restore) {
                if (new FileInfo(healthy).Length != 0) return null;
                File.Move(healthy, pending);
            } else using (File.Open(pending, FileMode.CreateNew, FileAccess.Write, FileShare.None)) { }
            return () => {
                WindowsRuntimeFolders.Check(healthy); WindowsRuntimeFolders.Check(pending);
                if (new FileInfo(pending).Length != 0) return;
                if (restore) File.Move(pending, healthy);
                else File.Delete(pending);
            };
        }
        internal static void ConfirmEditor(Process child)
        {
            // A successful singleton handoff exits with zero. A cold editor
            // normally stays alive. Do not approve an immediate crash.
            if (child.WaitForExit(4000) && child.ExitCode != 0)
                throw new IOException("Zero's editor stopped during startup. Close Zero and reopen the original Zero.exe to recover.");
        }
        internal static void MarkHealthy()
        {
            cancelLaunch = null;
            try {
                string executing = ExecutingFolder(), root = OriginalRoot(executing);
                if (root == executing) return;
                string healthy = Path.Combine(executing, Healthy), pending = Path.Combine(executing, Pending);
                WindowsRuntimeFolders.Check(healthy); WindowsRuntimeFolders.Check(pending);
                if (!File.Exists(pending) || new FileInfo(pending).Length != 0) return;
                File.Move(pending, healthy);
                var download = BackgroundTask;
                BackgroundTask = Task.Run(async () => {
                    try {
                        // Serialize with staging, including offline and already-checked launches.
                        if (download != null) await download;
                        if (!Eligible(root)) return;
                        using (var folders = new WindowsRuntimeFolders())
                        using (var deadline = new CancellationTokenSource(TimeSpan.FromMinutes(5))) {
                            string cache = Path.Combine(root, Cache);
                            folders.Ensure(cache);
                            string path = Path.Combine(cache, "update.lock");
                            WindowsRuntimeFolders.Check(path);
                            using (File.Open(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None))
                                Prune(Path.Combine(cache, "versions"), CurrentVersion(), PublicKey(), deadline.Token);
                        }
                    } catch { /* A busy cache can wait for another successful launch. */ }
                });
            } catch { }
        }
        private static bool HealthySnapshot(string folder)
        {
            string marker = Path.Combine(folder, Healthy);
            WindowsRuntimeFolders.Check(marker);
            return File.Exists(marker) && new FileInfo(marker).Length == 0 &&
                !File.Exists(Path.Combine(folder, Pending));
        }
        private static void VerifySnapshot(string folder, string key, CancellationToken token)
        {
            JObject descriptor = VerifyEnvelope(ReadSmall(Path.Combine(folder, EnvelopeFile)), key);
            if ((string)descriptor["version"] != Path.GetFileName(folder)) throw new IOException("Unexpected snapshot version.");
            VerifyInstallation(folder, descriptor, token);
        }
        internal static void Prune(string versions, Version current, string key, CancellationToken token)
        {
            token.ThrowIfCancellationRequested();
            WindowsRuntimeFolders.Check(versions);
            string active = Path.Combine(versions, current.ToString());
            if (!HealthySnapshot(active)) return;
            var older = Directory.EnumerateDirectories(versions)
                .Where(p => ValidVersion(Path.GetFileName(p)) && Version.Parse(Path.GetFileName(p)) < current)
                .OrderByDescending(p => Version.Parse(Path.GetFileName(p))).ToArray();
            if (older.Length < 2) return;
            using (var pins = new WindowsRuntimeFolders()) {
                pins.Ensure(active);
                VerifySnapshot(active, key, token);
                string rollback = null;
                foreach (string folder in older) {
                    token.ThrowIfCancellationRequested();
                    try {
                        if (!HealthySnapshot(folder)) continue;
                        VerifySnapshot(folder, key, token);
                        pins.Ensure(folder);
                        rollback = folder;
                        break;
                    } catch (OperationCanceledException) { throw; } catch { }
                }
                if (rollback == null) return;
                foreach (string folder in older) {
                    token.ThrowIfCancellationRequested();
                    if (folder == rollback) continue;
                    try {
                        if (!HealthySnapshot(active) || !HealthySnapshot(rollback)) return;
                        Retire(folder, key, token);
                    } catch (OperationCanceledException) { throw; } catch { /* Preserve ambiguous or busy folders. */ }
                }
            }
        }

        private static void Retire(string folder, string key, CancellationToken token)
        {
            // Component hashes exclude hidden app metadata and unrelated directories.
            // Only an exact snapshot can enter the updater's disposable staging area.
            var directories = new HashSet<string>(StringComparer.Ordinal);
            using (var pins = new WindowsRuntimeFolders()) {
                pins.Ensure(folder);
                var files = new HashSet<string>(Names.SelectMany(name => Files(folder, name)), StringComparer.Ordinal);
                files.Add(Path.Combine(folder, EnvelopeFile));
                foreach (string marker in new[] { Healthy, Pending }) {
                    string path = Path.Combine(folder, marker);
                    WindowsRuntimeFolders.Check(path);
                    if (File.Exists(path) && new FileInfo(path).Length == 0) files.Add(path);
                }

                foreach (string file in files) {
                    string parent = Path.GetDirectoryName(file);
                    while (parent != folder && directories.Add(parent)) parent = Path.GetDirectoryName(parent);
                }
                var expected = new HashSet<string>(files, StringComparer.Ordinal);
                foreach (string directory in directories.Concat(new[] { folder })) {
                    token.ThrowIfCancellationRequested();
                    pins.Ensure(directory);
                    foreach (string entry in Directory.EnumerateFileSystemEntries(directory)) {
                        WindowsRuntimeFolders.Check(entry);
                        if (Directory.Exists(entry)) {
                            if (!directories.Contains(entry)) return;
                        } else {
                            if (!files.Remove(entry)) return;
                        }
                    }
                }
                if (files.Count != 0) return;
                VerifySnapshot(folder, key, token);
                // Reject additions made while a large signed tree was being hashed.
                foreach (string directory in directories.Concat(new[] { folder })) {
                    foreach (string entry in Directory.EnumerateFileSystemEntries(directory)) {
                        WindowsRuntimeFolders.Check(entry);
                        if (Directory.Exists(entry) ? !directories.Contains(entry) : !expected.Remove(entry)) return;
                    }
                }
                if (expected.Count != 0) return;
            }
            token.ThrowIfCancellationRequested();
            // Rename first. A locked hardlink or power loss can leave only
            // retryable staging work, never a partially erased version.
            string stage = Path.Combine(Path.GetDirectoryName(folder), ".stage-" + Guid.NewGuid().ToString("N"));
            Directory.Move(folder, stage);
            DiscardStage(stage);
        }
        private static void DiscardStage(string path)
        {
            // Shared NTFS files must keep their attributes. Hold each ancestor
            // while enumerating and never follow a junction during cleanup.
            using (var pins = new WindowsRuntimeFolders()) {
                pins.Ensure(path);
                foreach (string entry in Directory.EnumerateFileSystemEntries(path)) {
                    WindowsRuntimeFolders.Check(entry);
                    if (Directory.Exists(entry)) DiscardStage(entry);
                    else File.Delete(entry);
                }
            }
            Directory.Delete(path, false);
        }
        internal static void ResumeCleanup(string versions)
        {
            using (var pins = new WindowsRuntimeFolders()) {
                pins.Ensure(versions);
                foreach (string stage in Directory.EnumerateDirectories(versions, ".stage-*")
                    .Where(p => Regex.IsMatch(Path.GetFileName(p), @"\A\.stage-[a-f0-9]{32}\z")).Take(10)) {
                    try { DiscardStage(stage); }
                    catch (IOException) { } catch (UnauthorizedAccessException) { }
                }
            }
        }
        internal static Task BackgroundTask { get; private set; }
        internal static void StartBackground()
        {
            string root = OriginalRoot(AppDomain.CurrentDomain.BaseDirectory);
            BackgroundTask = Task.Run(async () => {
                try {
                    if (!Eligible(root)) return;
                    using (var deadline = new CancellationTokenSource(TimeSpan.FromMinutes(8)))
                    using (var handler = new HttpClientHandler { AllowAutoRedirect = false })
                    using (var http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(45) })
                    using (var folders = new WindowsRuntimeFolders()) {
                        string cache = Path.Combine(root, Cache); folders.Ensure(cache);
                        // File lock coordinates concurrent installs/processes; crash releases it.
                        string lockPath = Path.Combine(cache, "update.lock"); WindowsRuntimeFolders.Check(lockPath);
                        using (var updateLock = new FileStream(lockPath, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None)) {
                            string versions = Path.Combine(cache, "versions"); folders.Ensure(versions);
                            ResumeCleanup(versions);
                            string last = Path.Combine(cache, "last-check"); WindowsRuntimeFolders.Check(last);
                            if (File.Exists(last) && DateTime.UtcNow - File.GetLastWriteTimeUtc(last) < TimeSpan.FromDays(1)) return;
                            byte[] envelope = await Download(http, Feed, null, 131072, deadline.Token);
                            JObject descriptor = VerifyEnvelope(envelope, PublicKey());
                            Version version = Version.Parse((string)descriptor["version"]);
                            if (version <= CurrentVersion()) { File.WriteAllText(last, ""); return; }
                            string target = Path.Combine(versions, version.ToString()); WindowsRuntimeFolders.Check(target);
                            if (Directory.Exists(target)) { File.WriteAllText(last, ""); return; }
                            await Prepare(root, versions, descriptor, envelope, http, deadline.Token);
                            File.WriteAllText(last, "");
                        }
                    }
                } catch { /* Network, policy, disk and verification failures never prevent startup. */ }
            });
        }
        internal static IEnumerable<string> Candidates(string versions, Version minimum)
        {
            return Directory.EnumerateDirectories(versions).Where(p => ValidVersion(Path.GetFileName(p)) && Version.Parse(Path.GetFileName(p)) > minimum)
                .OrderByDescending(p => Version.Parse(Path.GetFileName(p))).Take(5).ToArray();
        }
        internal static async Task Prepare(string root, string versions, JObject descriptor, byte[] envelope, HttpClient http, CancellationToken token)
        {
            string stage = Path.Combine(versions, ".stage-" + Guid.NewGuid().ToString("N"));
            using (var folders = new WindowsRuntimeFolders()) {
                folders.Ensure(stage);
                try {
                    foreach (string name in Names) {
                        token.ThrowIfCancellationRequested();
                        JObject component = Component(descriptor, name);
                        bool reused = false;
                        // Signed tree identifies unchanged content even for the original release,
                        // which predates the update descriptor. No network for matching tools.
                        foreach (string source in Candidates(versions, new Version(0, 0, 0)).Concat(new[] { root })) {
                            try { VerifyTree(source, name, component, token); }
                            catch (OperationCanceledException) { throw; }
                            catch (IOException) { continue; }
                            catch (CryptographicException) { continue; }
                            foreach (string file in Files(source, name)) {
                                string relative = Relative(source, file), destination = Path.Combine(stage, relative.Replace('/', Path.DirectorySeparatorChar));
                                folders.Ensure(Path.GetDirectoryName(file)); folders.Ensure(Path.GetDirectoryName(destination)); WindowsRuntimeFolders.Check(file); WindowsRuntimeFolders.Check(destination);
                                // Never alias the original offline installation. Cached versions
                                // can share verified tools, with a copy fallback off NTFS.
                                bool linked = source != root && name != "app" && Path.DirectorySeparatorChar == '\\' &&
                                    CreateHardLink(destination, file, IntPtr.Zero);
                                if (!linked) File.Copy(file, destination, false);
                            }
                            reused = true;
                            break;
                        }
                        if (!reused) {
                            string zipPath = Path.Combine(stage, ".download.zip");
                            string version = (string)descriptor["version"];
                            string url = "https://github.com/codepetca/zero/releases/download/windows-portable-update-v" + version + "/Zero-" + version + "-" + name + ".zip";
                            await Download(http, url, zipPath, (long)component["size"], token);
                            if (WindowsRuntimeArchive.Hash(zipPath, token) != (string)component["sha256"]) throw new CryptographicException("Portable update ZIP hash mismatch.");
                            ValidateZip(zipPath, name);
                            WindowsRuntimeArchive.Extract(zipPath, stage, token); File.Delete(zipPath);
                        }
                    }
                    VerifyInstallation(stage, descriptor, token);
                    if (!File.Exists(Path.Combine(stage, "Zero.exe"))) throw new IOException("Portable update launcher missing.");
                    File.WriteAllBytes(Path.Combine(stage, EnvelopeFile), envelope);
                    token.ThrowIfCancellationRequested();
                    // Existing releases and original tools remain untouched for rollback.
                    folders.Dispose();
                    Directory.Move(stage, Path.Combine(versions, (string)descriptor["version"]));
                } finally { folders.Dispose(); if (Directory.Exists(stage)) WindowsRuntimeArchive.DeleteStaging(stage); }
            }
        }
        internal static void ValidateZip(string path, string component)
        {
            using (var archive = ZipFile.OpenRead(path)) foreach (var entry in archive.Entries) {
                string name = WindowsRuntimeArchive.SafeName(entry.FullName);
                if (entry.FullName.EndsWith("/")) {
                    if (name == "tools" && component != "app") continue;
                }
                if (!Belongs(name, component)) throw new IOException("Portable component ZIP crosses component boundary.");
            }
        }
        internal static bool Belongs(string path, string component)
        {
            if (component == "app") return path != "tools" && !path.StartsWith("tools/", StringComparison.OrdinalIgnoreCase) &&
                !path.StartsWith(".", StringComparison.Ordinal) && path.IndexOf('/') < 0;
            if (component == "java") return path == "tools/java.vsix";
            return path.StartsWith("tools/" + component + "/", StringComparison.Ordinal) || path == "tools/" + component;
        }
        internal static IEnumerable<string> Files(string root, string name)
        {
            WindowsRuntimeFolders.Check(root);
            string start = name == "app" ? root : Path.Combine(root, "tools", name == "java" ? "java.vsix" : name);
            WindowsRuntimeFolders.Check(start);
            if (name == "java") { if (!File.Exists(start)) throw new IOException("Missing Java support."); return new[] { start }; }
            if (!Directory.Exists(start)) throw new IOException("Missing Portable component.");
            return Walk(start, name == "app").Where(file => Belongs(Relative(root, file), name)).ToArray();
        }
        private static IEnumerable<string> Walk(string path, bool topOnly)
        {
            foreach (string entry in Directory.EnumerateFileSystemEntries(path)) {
                if (topOnly && Path.GetFileName(entry).StartsWith(".", StringComparison.Ordinal)) continue;
                WindowsRuntimeFolders.Check(entry);
                if (Directory.Exists(entry)) { if (!topOnly) foreach (string child in Walk(entry, false)) yield return child; }
                else yield return entry;
            }
        }
        private static string Relative(string root, string file) { return file.Substring(Path.GetFullPath(root).TrimEnd(Path.DirectorySeparatorChar).Length + 1).Replace(Path.DirectorySeparatorChar, '/'); }
        internal static string Tree(string root, string name, CancellationToken token)
        {
            var files = Files(root, name).OrderBy(file => Relative(root, file), StringComparer.Ordinal).ToArray();
            if (files.Length == 0 || files.Length > 100000) throw new IOException("Invalid component file count.");
            using (var sha = SHA256.Create())
            using (SHA256 content = Path.DirectorySeparatorChar == '\\' ? (SHA256)new SHA256Cng() : SHA256.Create()) {
                var buffer = new byte[128 * 1024];
                foreach (string file in files) {
                    token.ThrowIfCancellationRequested();
                    WindowsRuntimeFolders.Check(file);
                    using (var input = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read, 65536, FileOptions.SequentialScan)) {
                        content.Initialize();
                        int count;
                        while ((count = input.Read(buffer, 0, buffer.Length)) > 0) {
                            token.ThrowIfCancellationRequested();
                            content.TransformBlock(buffer, 0, count, buffer, 0);
                        }
                        content.TransformFinalBlock(Array.Empty<byte>(), 0, 0);
                    }
                    byte[] line = Encoding.UTF8.GetBytes(Hex(content.Hash) + "  " + Relative(root, file) + "\n");
                    sha.TransformBlock(line, 0, line.Length, line, 0);
                }
                sha.TransformFinalBlock(new byte[0], 0, 0); return Hex(sha.Hash);
            }
        }
        // Validate all executable content again on handoff. Version markers
        // alone cannot detect a changed runtime or editor extension.
        internal static void VerifyInstallation(string root, JObject descriptor, CancellationToken token)
        {
            foreach (string name in Names) VerifyTree(root, name, Component(descriptor, name), token);
        }
        private static void VerifyTree(string root, string name, JObject component, CancellationToken token)
        { if (Tree(root, name, token) != (string)component["tree"]) throw new CryptographicException("Portable component content differs from its signed descriptor."); }
        internal static JObject Component(JObject descriptor, string name) { return descriptor["components"].OfType<JObject>().Single(c => (string)c["name"] == name); }
        internal static JObject VerifyEnvelope(byte[] envelope, string key)
        {
            JObject wrapper = Parse(envelope); Keys(wrapper, "payload", "signature");
            byte[] payload = Convert.FromBase64String((string)wrapper["payload"]), signature = Convert.FromBase64String((string)wrapper["signature"]);
            if (payload.Length > 65536) throw new IOException("Descriptor too large.");
            using (RSA rsa = RSA.Create()) {
                rsa.FromXmlString(key);
                if (rsa.KeySize < 3072 || !rsa.VerifyData(payload, signature, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1)) throw new CryptographicException("Invalid Portable publisher signature.");
            }
            JObject result = Parse(payload); Keys(result, "channel", "version", "components");
            if ((string)result["channel"] != Channel || !ValidVersion((string)result["version"]) || result["components"].Type != JTokenType.Array || result["components"].Count() != Names.Length) throw new IOException("Invalid Portable descriptor.");
            var seen = new HashSet<string>(StringComparer.Ordinal);
            foreach (JToken value in result["components"]) {
                var component = value as JObject; if (component == null) throw new IOException("Invalid component.");
                Keys(component, "name", "size", "sha256", "tree");
                string name = (string)component["name"];
                if (!Names.Contains(name) || !seen.Add(name) || component["size"].Type != JTokenType.Integer || (long)component["size"] < 1 || (long)component["size"] > 2147483648L ||
                    !Hash((string)component["sha256"]) || !Hash((string)component["tree"])) throw new IOException("Invalid Portable component.");
            }
            return result;
        }
        private static bool ValidVersion(string value) { Version parsed; return value != null && Regex.IsMatch(value, @"\A(?:0|[1-9][0-9]{0,5})\.(?:0|[1-9][0-9]{0,5})\.(?:0|[1-9][0-9]{0,5})\z") && Version.TryParse(value, out parsed); }
        private static bool Hash(string value) { return value != null && Regex.IsMatch(value, @"\A[a-f0-9]{64}\z"); }
        private static string Hex(byte[] bytes) { return BitConverter.ToString(bytes).Replace("-", "").ToLowerInvariant(); }
        private static byte[] ReadSmall(string path) { WindowsRuntimeFolders.Check(path); using (var file = File.OpenRead(path)) { if (file.Length > 131072) throw new IOException("Descriptor too large."); byte[] bytes = new byte[(int)file.Length]; int offset = 0; while (offset < bytes.Length) { int n = file.Read(bytes, offset, bytes.Length - offset); if (n == 0) throw new EndOfStreamException(); offset += n; } return bytes; } }
        private static JObject Parse(byte[] bytes)
        {
            using (var text = new StringReader(new UTF8Encoding(false, true).GetString(bytes)))
            using (var reader = new JsonTextReader(text) { MaxDepth = 8, DateParseHandling = DateParseHandling.None }) {
                JObject value = JObject.Load(reader, new JsonLoadSettings { DuplicatePropertyNameHandling = DuplicatePropertyNameHandling.Error });
                if (reader.Read()) throw new IOException("Trailing JSON."); return value;
            }
        }
        private static void Keys(JObject value, params string[] names) { if (value.Properties().Count() != names.Length || names.Any(n => value[n] == null || value[n].Type == JTokenType.Null)) throw new IOException("Unexpected descriptor fields."); }
        private static async Task<byte[]> Download(HttpClient http, string url, string destination, long maximum, CancellationToken token)
        {
            Uri current = new Uri(url); bool artifact = current.Host == "github.com";
            for (int redirects = 0; redirects < 6; redirects++) {
                if (current.Scheme != "https" || current.UserInfo != "" || current.Fragment != "" || !current.IsDefaultPort ||
                    (redirects > 0 && (!artifact || current.Host != "release-assets.githubusercontent.com"))) throw new IOException("Unsafe Portable update redirect.");
                using (var response = await http.GetAsync(current, HttpCompletionOption.ResponseHeadersRead, token).ConfigureAwait(false)) {
                    int status = (int)response.StatusCode;
                    if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) { if (response.Headers.Location == null) throw new IOException("Missing redirect."); current = new Uri(current, response.Headers.Location); continue; }
                    response.EnsureSuccessStatusCode();
                    if (response.Content.Headers.ContentLength.HasValue && (response.Content.Headers.ContentLength > maximum || (destination != null && response.Content.Headers.ContentLength != maximum))) throw new IOException("Wrong Portable download size.");
                    using (var input = await response.Content.ReadAsStreamAsync().ConfigureAwait(false))
                    using (Stream output = destination == null ? (Stream)new MemoryStream() : new FileStream(destination, FileMode.CreateNew, FileAccess.Write, FileShare.None)) {
                        byte[] buffer = new byte[65536]; long total = 0; int count;
                        while ((count = await input.ReadAsync(buffer, 0, buffer.Length, token).ConfigureAwait(false)) > 0) { total += count; if (total > maximum) throw new IOException("Portable download too large."); await output.WriteAsync(buffer, 0, count, token).ConfigureAwait(false); }
                        if (destination != null && total != maximum) throw new IOException("Incomplete Portable download.");
                        return destination == null ? ((MemoryStream)output).ToArray() : null;
                    }
                }
            }
            throw new IOException("Too many Portable redirects.");
        }
    }
}
