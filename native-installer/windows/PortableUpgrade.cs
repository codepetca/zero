// Independent migration utility for Complete Portable. Only the release build
// embeds the verified 108 app and the inventories of the original ZIPs.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace ZeroSetup
{
    internal static class PortableUpgrade
    {
        const string Current = "0.5.108";
        static readonly StringComparer Paths = StringComparer.OrdinalIgnoreCase;
        static readonly Dictionary<string, Dictionary<string, Entry>> Releases = new Dictionary<string, Dictionary<string, Entry>>();
        static Action<string> Progress = text => { };

        sealed class Entry
        {
            public string Hash;
            public long Size;
        }

        static Stream Resource(string name)
        {
            return Assembly.GetExecutingAssembly().GetManifestResourceStream(name) ?? throw new IOException("Download the complete Zero upgrader again.");
        }

        static void LoadInventory()
        {
            using (var stream = new GZipStream(Resource("PortableInventory"), CompressionMode.Decompress))
            using (var reader = new StreamReader(stream, Encoding.UTF8))
            {
                string line;
                while ((line = reader.ReadLine()) != null)
                {
                    string[] parts = line.Split('\t');
                    if (!Releases.ContainsKey(parts[0])) Releases.Add(parts[0], new Dictionary<string, Entry>(Paths));
                    Releases[parts[0]].Add(WindowsRuntimeArchive.SafeName(parts[3]), new Entry { Hash = parts[1], Size = long.Parse(parts[2]) });
                }
            }
        }

        static bool Exists(string path)
        {
            try { File.GetAttributes(path); return true; }
            catch (FileNotFoundException) { return false; }
            catch (DirectoryNotFoundException) { return false; }
        }

        static void CheckRoot(string root)
        {
            WindowsRuntimeFolders.Check(root);
            if (Exists(Path.Combine(root, "DisableUpdates")))
                throw new IOException("Updates are disabled for this copy of Zero. It was left unchanged.");
        }

        static string FindRoot(string settings)
        {
            try
            {
                WindowsRuntimeFolders.Check(settings);
                if (new FileInfo(settings).Length > 1048576) return null;
                var values = new JavaScriptSerializer { RecursionLimit = 60 }.Deserialize<Dictionary<string, object>>(File.ReadAllText(settings));
                string java = values["java.jdt.ls.java.home"] as string;
                // Never probe remote shares named by editable settings. A user
                // can explicitly select the old copy with the file picker.
                if (String.IsNullOrEmpty(java) || !System.Text.RegularExpressions.Regex.IsMatch(java, @"^[A-Za-z]:[\\/]")) return null;
                var folder = new DirectoryInfo(java);
                if (!Paths.Equals(folder.Name, "jdk") || folder.Parent == null || !Paths.Equals(folder.Parent.Name, "tools")) return null;
                var origin = folder.Parent.Parent;
                if (origin.Parent?.Name == "versions" && origin.Parent.Parent?.Name == ".zero-updates")
                    origin = origin.Parent.Parent.Parent;
                string root = origin.FullName;
                if (root.Length <= 3 || new DriveInfo(Path.GetPathRoot(root)).DriveType == DriveType.Network) return null;
                WindowsRuntimeFolders.Check(root);
                return File.Exists(Path.Combine(root, "Zero.exe")) && Directory.Exists(java) ? root : null;
            }
            catch { return null; }
        }

        // Match the released Complete launcher's eligibility checks. A writable
        // shared folder is a source of verified bytes only, never a destination.
        static bool Personal(string root)
        {
            try
            {
                if (root.StartsWith(@"\\", StringComparison.Ordinal) ||
                    new DriveInfo(Path.GetPathRoot(root)).DriveType == DriveType.Network) return false;
                using (var id = WindowsIdentity.GetCurrent())
                {
                    var acl = Directory.GetAccessControl(root);
                    if (!id.User.Equals(acl.GetOwner(typeof(SecurityIdentifier)))) return false;
                    const FileSystemRights change = FileSystemRights.Write | FileSystemRights.Delete |
                        FileSystemRights.DeleteSubdirectoriesAndFiles | FileSystemRights.ChangePermissions | FileSystemRights.TakeOwnership;
                    foreach (FileSystemAccessRule rule in acl.GetAccessRules(true, true, typeof(SecurityIdentifier)))
                    {
                        var sid = (SecurityIdentifier)rule.IdentityReference;
                        if ((rule.PropagationFlags & PropagationFlags.InheritOnly) != 0 || rule.AccessControlType != AccessControlType.Allow ||
                            id.User.Equals(sid) || sid.IsWellKnown(WellKnownSidType.LocalSystemSid) ||
                            sid.IsWellKnown(WellKnownSidType.BuiltinAdministratorsSid)) continue;
                        if ((rule.FileSystemRights & change) != 0) return false;
                    }
                }
                if ((File.GetAttributes(root) & FileAttributes.ReadOnly) != 0) return false;
                using (new FileStream(Path.Combine(root, ".zero-" + Guid.NewGuid().ToString("N")), FileMode.CreateNew,
                    FileAccess.Write, FileShare.None, 1, FileOptions.DeleteOnClose)) { }
                return true;
            }
            catch { return false; }
        }

        static string Digest(Stream input)
        {
            using (var hash = new SHA256Cng()) return BitConverter.ToString(hash.ComputeHash(input)).Replace("-", "").ToLowerInvariant();
        }

        static FileStream Open(string path)
        {
            WindowsRuntimeFolders.Check(path);
            return new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 65536, FileOptions.SequentialScan);
        }

        static void Verify(string file, Entry expected)
        {
            using (var input = Open(file))
                if (input.Length != expected.Size || Digest(input) != expected.Hash)
                    throw new IOException("Zero could not verify " + Path.GetFileName(file) + ". Choose an unmodified Complete ZIP installation.");
        }

        static string Identify(string root)
        {
            CheckRoot(root);
            string hash;
            using (var exe = Open(Path.Combine(root, "Zero.exe")))
                hash = exe.Length < 16 * 1024 * 1024 ? Digest(exe) : "";
            string version = Releases.Keys.SingleOrDefault(v => Releases[v]["Zero.exe"].Hash == hash);
            if (version == null)
                throw new IOException("Choose Zero.exe from Complete Portable 0.5.106, 0.5.107 or 0.5.108. Other versions are left unchanged.");
            foreach (var pair in Releases[version].Where(p => !p.Key.Contains("/")))
                Verify(Path.Combine(root, pair.Key), pair.Value);
            return version;
        }

        static void CheckTools(string root, string copyTo)
        {
            using (var held = new WindowsRuntimeFolders())
            {
                foreach (var pair in Releases[Current].Where(p => p.Key.StartsWith("tools/", StringComparison.Ordinal)))
                {
                    string from = Path.Combine(root, pair.Key);
                    if (copyTo == null) { Verify(from, pair.Value); continue; }
                    string target = Path.Combine(copyTo, pair.Key);
                    held.Ensure(Path.GetDirectoryName(target));
                    using (var input = Open(from))
                    using (var output = new FileStream(target, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                    {
                        if (input.Length != pair.Value.Size) throw new IOException("An original tool is incomplete.");
                        input.CopyTo(output);
                    }
                    Verify(target, pair.Value);
                }
            }
        }

        static void ExtractApp(string stage)
        {
            using (var archive = new ZipArchive(Resource("PortableApp"), ZipArchiveMode.Read))
                foreach (var entry in archive.Entries)
                {
                    string name = WindowsRuntimeArchive.SafeName(entry.FullName);
                    if (name.Contains("/") || !Releases[Current].ContainsKey(name)) throw new IOException("Invalid upgrade file.");
                    entry.ExtractToFile(Path.Combine(stage, name));
                }
            if (Identify(stage) != Current) throw new IOException("Incomplete upgrade.");
        }

        static string Unique(string root)
        {
            return Path.Combine(root, ".zero-upgrade-" + Guid.NewGuid().ToString("N"));
        }

        sealed class LocationException : IOException
        {
            public LocationException(Exception reason) : base(reason.Message, reason) { }
        }

        static string PrivateCopy(string source, string destination)
        {
            Progress("Preparing your personal copy of Zero…");
            string parent = Path.GetDirectoryName(destination);
            using (var folders = new WindowsRuntimeFolders())
            {
                folders.Ensure(parent);
                CheckRoot(destination);
                if (Exists(destination))
                {
                    if (!Personal(destination) || Identify(destination) != Current || !CleanRoot(destination))
                        throw new IOException("The personal Zero folder is already in use. Choose another location.");
                    CheckTools(destination, null);
                    return destination;
                }
                string stage = Unique(parent);
                // Protect the copy even when the selected parent has inherited
                // write access for other users. Never change an existing ACL.
                var acl = new DirectorySecurity();
                acl.SetAccessRuleProtection(true, false);
                using (var id = WindowsIdentity.GetCurrent()) acl.SetOwner(id.User);
                using (var id = WindowsIdentity.GetCurrent())
                    foreach (var sid in new[] { id.User, new SecurityIdentifier(WellKnownSidType.LocalSystemSid, null),
                        new SecurityIdentifier(WellKnownSidType.BuiltinAdministratorsSid, null) })
                        acl.AddAccessRule(new FileSystemAccessRule(sid, FileSystemRights.FullControl,
                            InheritanceFlags.ObjectInherit | InheritanceFlags.ContainerInherit, PropagationFlags.None, AccessControlType.Allow));
                Directory.CreateDirectory(stage, acl);
                try
                {
                    if (!Personal(stage)) throw new IOException("Choose a private local folder that allows updates.");
                    using (var pinned = new WindowsRuntimeFolders())
                    {
                        pinned.Ensure(stage);
                        ExtractApp(stage);
                        CheckTools(source, stage);
                    }
                    CheckRoot(source);
                    Directory.Move(stage, destination);
                    return destination;
                }
                finally { if (Directory.Exists(stage)) WindowsRuntimeArchive.DeleteStaging(stage); }
            }
        }

        static bool CleanRoot(string root)
        {
            // Extra DLLs alongside an executable must never be loaded. Leave
            // student files untouched by choosing a fresh private copy instead.
            foreach (string file in Directory.EnumerateFiles(root))
                if (!Releases[Current].ContainsKey(Path.GetFileName(file)) &&
                    !Paths.Equals(file, Assembly.GetExecutingAssembly().Location)) return false;
            return true;
        }

        static string ReplaceApp(string root, string version)
        {
            Progress("Updating Zero and saving your previous launcher…");
            string backup = Path.Combine(root, ".zero-backup-" + version);
            if (Exists(backup)) throw new IOException("An earlier backup already exists. It was preserved.");
            string stage = Unique(root);
            Directory.CreateDirectory(stage);
            var replaced = new Stack<string>();
            try
            {
                ExtractApp(stage);
                CheckRoot(root);
                Directory.CreateDirectory(backup);
                using (var folders = new WindowsRuntimeFolders())
                {
                    folders.Ensure(backup);
                    folders.Ensure(stage);
                    foreach (var pair in Releases[version].Where(p => !p.Key.Contains("/")))
                    {
                        string saved = Path.Combine(backup, pair.Key);
                        File.Copy(Path.Combine(root, pair.Key), saved);
                        Verify(saved, pair.Value);
                    }
                    foreach (var pair in Releases[version].Where(p => !p.Key.Contains("/") && Releases[Current][p.Key].Hash != p.Value.Hash)
                        .OrderBy(p => p.Key == "Zero.exe" ? 1 : 0))
                    {
                        string path = Path.Combine(root, pair.Key);
                        Verify(path, pair.Value);
                        File.Replace(Path.Combine(stage, pair.Key), path, null);
                        replaced.Push(pair.Key);
                    }
                    if (Identify(root) != Current) throw new IOException("The launcher did not update.");
                }
                return root;
            }
            catch
            {
                while (replaced.Count > 0)
                {
                    string name = replaced.Pop();
                    string path = Path.Combine(root, name);
                    Verify(path, Releases[Current][name]);
                    Verify(Path.Combine(backup, name), Releases[version][name]);
                    File.Replace(Path.Combine(backup, name), path, null);
                }
                if (Directory.Exists(backup))
                {
                    foreach (string file in Directory.EnumerateFiles(backup))
                    {
                        Entry original;
                        if (Releases[version].TryGetValue(Path.GetFileName(file), out original))
                        {
                            Verify(file, original);
                            File.Delete(file);
                        }
                    }
                    Directory.Delete(backup);
                }
                throw;
            }
            finally { if (Directory.Exists(stage)) WindowsRuntimeArchive.DeleteStaging(stage); }
        }

        static string Upgrade(string root, string destination, string mode)
        {
            if (String.IsNullOrEmpty(root)) throw new IOException("Choose the Zero.exe you use for class.");
            if (root.IndexOf(@"\.zero-updates\", StringComparison.OrdinalIgnoreCase) >= 0 ||
                root.IndexOf(@"\.zero-backup-", StringComparison.OrdinalIgnoreCase) >= 0)
                throw new IOException("Choose the original Zero.exe outside any backup or update folder.");
            if (destination.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                throw new IOException("Select a location outside the original Zero folder.");
            using (var source = new WindowsRuntimeFolders())
            {
                CheckRoot(root);
                if (!Directory.Exists(root)) throw new DirectoryNotFoundException();
                source.Ensure(root);
                Progress("Checking your Zero Portable files…");
                string version = Identify(root);
                if (mode != "private" && Personal(root) && CleanRoot(root) &&
                    !Releases[version].Keys.Any(n => !n.Contains("/") && (File.GetAttributes(Path.Combine(root, n)) & FileAttributes.ReadOnly) != 0))
                {
                    CheckTools(root, null);
                    CheckRoot(root);
                    if (version == Current) return root;
                    return ReplaceApp(root, version);
                }
                if (mode == "local" || Paths.Equals(root, destination)) throw new IOException("Use a private, writable local folder.");
                try { return PrivateCopy(root, destination); }
                catch (Exception ex) when (ex is UnauthorizedAccessException || ex is PathTooLongException)
                { throw new LocationException(ex); }
            }
        }
#if TEST_UPGRADE
        static int Main(string[] args)
        {
            try
            {
                if (args.Length != 4 || args[0] != "--test") return 2;
                LoadInventory();
                Console.WriteLine(Upgrade(FindRoot(args[1]), args[2], args[3]));
                return 0;
            }
            catch (Exception ex) { Console.Error.WriteLine(ex); return 1; }
        }
#else
        static string ChooseSource()
        {
            using (var dialog = new OpenFileDialog { Title = "Choose the Zero.exe you use for class",
                Filter = "Zero Portable (Zero.exe)|Zero.exe", CheckFileExists = true, RestoreDirectory = true })
            {
                return dialog.ShowDialog() == DialogResult.OK && Paths.Equals(Path.GetFileName(dialog.FileName), "Zero.exe")
                    ? Path.GetDirectoryName(dialog.FileName) : null;
            }
        }

        static string ChooseParent()
        {
            using (var dialog = new FolderBrowserDialog { Description = "Choose a private local folder where you can run apps. Zero will create a Zero Portable folder inside it." })
                return dialog.ShowDialog() == DialogResult.OK ? Path.Combine(dialog.SelectedPath, "Zero Portable") : null;
        }

        static bool Running(string root)
        {
            foreach (string name in new[] { "Zero", "VSCodium" })
                foreach (var process in Process.GetProcessesByName(name))
                    using (process)
                    {
                        try
                        {
                            if (process.MainModule.FileName.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                                return true;
                        }
                        catch (System.ComponentModel.Win32Exception) { }
                        catch (InvalidOperationException) { }
                    }
            return false;
        }

        static string Shortcut(string root)
        {
            string target = Path.Combine(root, "Zero.exe");
            foreach (var folder in new[] { Environment.SpecialFolder.DesktopDirectory, Environment.SpecialFolder.Programs })
            {
                try
                {
                    string parent = Environment.GetFolderPath(folder);
                    if (String.IsNullOrEmpty(parent)) continue;
                    string path = Path.Combine(parent, "Zero Portable.lnk");
                    if (Exists(path)) continue;
                    dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell", true));
                    dynamic link = shell.CreateShortcut(path);
                    link.TargetPath = target;
                    link.WorkingDirectory = root;
                    link.Save();
                    if (File.Exists(path)) return folder == Environment.SpecialFolder.DesktopDirectory ? "your desktop" : "the Start menu";
                }
                catch { /* Keep the verified program usable without a shortcut. */ }
            }
            return null;
        }

        static void Launch(string root, bool copied)
        {
            CheckRoot(root);
            if (!Personal(root) || Identify(root) != Current || !CleanRoot(root)) throw new IOException("Check the Zero folder before opening it.");
            string exe = Path.Combine(root, "Zero.exe");
            using (var process = Process.Start(new ProcessStartInfo(exe) { UseShellExecute = false, WorkingDirectory = root }))
                if (process == null) throw new IOException("Open " + exe);
            if (!copied) return;
            string shortcut = Shortcut(root);
            MessageBox.Show(shortcut != null
                ? "Your personal copy is ready. Next time, open Zero Portable from " + shortcut + "."
                : "Your personal copy is ready. Next time, open " + exe, "Zero Portable");
        }

        static async Task Run(Form window, Label status)
        {
            using (var id = WindowsIdentity.GetCurrent())
                if (new WindowsPrincipal(id).IsInRole(WindowsBuiltInRole.Administrator))
                    throw new IOException("Open this upgrade as a regular Windows user without administrator privileges.");
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (String.IsNullOrEmpty(local)) throw new IOException("Windows could not find your personal app data.");
            string settings = Path.Combine(local, "ZeroPortableData", "editor", "user-data", "User", "settings.json");
            string destination = Path.Combine(local, "ZeroPortableApp");
            LoadInventory();
            string root = FindRoot(settings);
            if (root == null)
            {
                string beside = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
                if (File.Exists(Path.Combine(beside, "Zero.exe")) && Directory.Exists(Path.Combine(beside, "tools", "vscodium")))
                    root = beside;
                else root = ChooseSource();
            }
            if (root == null) return;
            Progress = text => window.BeginInvoke(new Action(() => status.Text = text));
            for (;;)
            {
                if (Running(root) || (!Paths.Equals(root, destination) && Running(destination)))
                {
                    if (MessageBox.Show(window, "Save your work and close Zero, then choose Retry.", "Zero Portable",
                        MessageBoxButtons.RetryCancel) != DialogResult.Retry) return;
                    continue;
                }
                string upgraded;
                try { upgraded = await Task.Run(() => Upgrade(root, destination, "auto")); }
                catch (LocationException)
                {
                    destination = ChooseParent();
                    if (destination == null) return;
                    continue;
                }
                catch (Exception ex) when (ex is IOException || ex is UnauthorizedAccessException)
                {
                    if (MessageBox.Show(window, ex.Message + "\r\n\r\nChoose another copy of Zero Portable?", "Zero Portable",
                        MessageBoxButtons.YesNo) != DialogResult.Yes) return;
                    root = ChooseSource();
                    if (root == null) return;
                    continue;
                }
                for (;;)
                {
                    try { Launch(upgraded, !Paths.Equals(root, upgraded)); return; }
                    catch (System.ComponentModel.Win32Exception ex)
                    {
                        if (MessageBox.Show(window, "Windows could not start Zero. " + ex.Message +
                            "\r\n\r\nChoose a different permitted folder for a personal copy?", "Zero Portable",
                            MessageBoxButtons.YesNo) != DialogResult.Yes) return;
                        destination = ChooseParent();
                        if (destination == null) return;
                        upgraded = await Task.Run(() => Upgrade(root, destination, "private"));
                    }
                }
            }
        }

        [STAThread]
        static int Main()
        {
            Application.EnableVisualStyles();
            using (var mutex = new Mutex(false, @"Local\Codepet.Zero.Portable.Upgrade"))
            {
                try { if (!mutex.WaitOne(0)) return 1; } catch (AbandonedMutexException) { }
                using (var window = new Form { Text = "Zero Portable", FormBorderStyle = FormBorderStyle.FixedDialog,
                    ControlBox = false, StartPosition = FormStartPosition.CenterScreen, Width = 420, Height = 125 })
                {
                    var status = new Label { Dock = DockStyle.Fill, Text = "Finding your copy of Zero…",
                        TextAlign = System.Drawing.ContentAlignment.MiddleCenter };
                    window.Controls.Add(status);
                    window.Controls.Add(new ProgressBar { Dock = DockStyle.Bottom, Style = ProgressBarStyle.Marquee });
                    window.Shown += async (sender, args) => {
                        try { await Run(window, status); }
                        catch (Exception ex) { MessageBox.Show(window, ex.Message, "Zero Portable"); Environment.ExitCode = 1; }
                        finally { window.Close(); }
                    };
                    Application.Run(window);
                }
                return Environment.ExitCode;
            }
        }
#endif
    }
}
