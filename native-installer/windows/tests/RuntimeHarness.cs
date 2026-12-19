using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Newtonsoft.Json.Linq;
using ZeroSetup;

internal static class RuntimeHarness
{
    private static int checks;
    private static readonly JavaScriptSerializer Json = new JavaScriptSerializer();
    private static void Assert(bool value, string name) { if (!value) throw new Exception("FAILED runtime: " + name); checks++; }
    private static void Reject(Action action, string name)
    {
        try { action(); } catch (IOException) { checks++; return; }
        throw new Exception("FAILED runtime rejection: " + name);
    }
    private static void Cancelled(Action action, string name)
    {
        try { action(); } catch (OperationCanceledException) { checks++; return; }
        throw new Exception("FAILED runtime cancellation: " + name);
    }
    private static byte[] Zip(params string[] entries)
    {
        using (var output = new MemoryStream())
        {
            using (var zip = new ZipArchive(output, ZipArchiveMode.Create, true))
                for (int i = 0; i < entries.Length; i += 2)
                    using (var writer = new StreamWriter(zip.CreateEntry(entries[i]).Open())) writer.Write(entries[i + 1]);
            return output.ToArray();
        }
    }
    private sealed class FakeHost : IWindowsRuntimeHost
    {
        public string Architecture { get; set; } = "AMD64";
        public bool Unsupported, BrokenDownload, CancelDownload, RejectInstall, Timeout, RepairJavaOnDownload, RepairNodeOnDownload, FailGitDownload;
        public string GitVersion = "2.56.1.windows.1", InstalledGitVersion;
        public bool CancelGitDownload, RejectLaunch;
        public string InstallVersion = "0.5.18";
        public byte[] Git = Zip("cmd/git.exe", "fake git", "ucrt64/bin/git.exe", "fake git engine",
            "ucrt64/bin/git-remote-https.exe", "fake HTTPS", "ucrt64/bin/libcurl-4.dll", "fake curl",
            "ucrt64/bin/libcurl-openssl-4.dll", "fake curl TLS", "ucrt64/etc/ssl/certs/ca-bundle.crt", "fake CA", "usr/bin/sh.exe", "fake shell");
        public int Downloads, Installs, Runs;
        public string JavaVersion = "21.0.12";
        public string NodeVersion = "22.23.4";
        public byte[] Node = Zip("node-v22.23.4-win-x64/node.exe", "fake standalone node");
        public string ZeroVersion, RedhatVersion;
        public string InstalledEditor;
        public byte[] Jdk = Zip("jdk-21/bin/java.exe", "fake java", "jdk-21/bin/javac.exe", "fake compiler", "jdk-21/release", "JAVA_VERSION=21\nOS_ARCH=amd64");
        public byte[] Editor = Zip("Code.exe", "fake code", "bin/code.cmd", "@echo off\r\n\"%~dp0..\\Code.exe\" \"%~dp0..\\6d62b1d5da\\resources\\app\\out\\cli.js\" %*\r\n", "6d62b1d5da/resources/app/out/cli.js", "fake CLI", "6d62b1d5da/resources/app/product.json", "{\"quality\":\"stable\"}", "6d62b1d5da/resources/app/package.json", "{\"version\":\"1.142.0\"}");
        public ProcessStartInfo Launched;
        public readonly List<ProcessStartInfo> Commands = new List<ProcessStartInfo>();
        public void ValidatePlatform() { if (Unsupported) throw new IOException("fake unsupported Windows"); }
        public IEnumerable<string> InstalledEditors() { if (InstalledEditor != null) yield return InstalledEditor; }
        public Task Download(WindowsRuntimeAsset asset, string destination, CancellationToken cancellation)
        {
            Downloads++;
            if (FailGitDownload && asset.version == "2.56.1.windows.1") throw new IOException("offline");
            if (CancelGitDownload && asset.version == "2.56.1.windows.1") throw new OperationCanceledException(cancellation);
            if (RepairJavaOnDownload && asset.version.StartsWith("jdk", StringComparison.Ordinal)) JavaVersion = "21.0.12";
            if (RepairNodeOnDownload && asset.version == "22.23.4") NodeVersion = "22.23.4";
            File.WriteAllBytes(destination, BrokenDownload ? new byte[] { 1, 2, 3 } : asset.version.StartsWith("jdk", StringComparison.Ordinal) ? Jdk : asset.version == "22.23.4" ? Node : asset.version == "2.56.1.windows.1" ? Git : Editor);
            if (CancelDownload) throw new OperationCanceledException(cancellation);
            return Task.CompletedTask;
        }
        public Task<CheckResult> Run(ProcessStartInfo info, int milliseconds, CancellationToken cancellation)
        {
            Runs++; Commands.Add(info);
            Assert(!info.WorkingDirectory.Contains(Path.DirectorySeparatorChar + "kit"), "child working folder outside temporary bundled kit");
            Assert(!info.UseShellExecute && info.RedirectStandardError && info.RedirectStandardOutput && info.RedirectStandardInput, "bounded native commands avoid shells");
            Assert((info.EnvironmentVariables["JAVA_HOME"].Contains("jdk-") ||
                info.EnvironmentVariables["JAVA_HOME"] == Path.Combine(info.EnvironmentVariables["ZERO_PORTABLE_TOOLS"] ?? "", "jdk")) && info.EnvironmentVariables["ZERO_JAVA_HOME"] == info.EnvironmentVariables["JAVA_HOME"], "private Java and managed runtime hint propagated to every command");
            Assert(info.EnvironmentVariables["PATH"].StartsWith(Path.Combine(info.EnvironmentVariables["JAVA_HOME"], "bin") + ";", StringComparison.Ordinal), "private Java first in child PATH");
#if ZERO_STORE_PRODUCTION
            Assert(info.EnvironmentVariables[Distribution.Marker] == "store", "Store marker propagated to every child");
#elif ZERO_STORE
            Assert(info.EnvironmentVariables[Distribution.Marker] == "msix-feasibility", "Store marker propagated to every child");
#else
            Assert(info.EnvironmentVariables[Distribution.Marker] == null, "direct child has no inherited Store distribution marker");
#endif
            Assert(info.EnvironmentVariables["VSCODE_PORTABLE"] == null, "portable environment removed");
            Assert(new[] { "JAVA_TOOL_OPTIONS", "JDK_JAVA_OPTIONS", "_JAVA_OPTIONS", "MAVEN_OPTS", "MAVEN_ARGS" }.All(key => info.EnvironmentVariables[key] == null) && info.EnvironmentVariables["MAVEN_SKIP_RC"] == "1", "native children clear inherited JVM/Maven startup flags and skip Maven rc");
            Assert(info.EnvironmentVariables["NODE_OPTIONS"] == null && info.EnvironmentVariables["NODE_PATH"] == null, "Node preload/module injection removed from private child environment");
            string output;
            if (info.FileName.EndsWith("javac.exe", StringComparison.Ordinal)) output = "javac " + JavaVersion + "\n";
            else if (info.FileName.EndsWith("java.exe", StringComparison.Ordinal)) output = "openjdk version \"" + JavaVersion + "\"\n";
            else if (info.FileName.EndsWith("node.exe", StringComparison.Ordinal)) {
                Assert(info.EnvironmentVariables["ELECTRON_RUN_AS_NODE"] == null && info.Arguments == Processes.QuoteArgument("--version"), "standalone Node version check never uses Electron/npm");
                output = "v" + NodeVersion + "\n";
            }
            else if (info.FileName.EndsWith("git.exe", StringComparison.Ordinal)) { Assert(info.Arguments == Processes.QuoteArgument("--version") && milliseconds == 30000, "bounded Git version probe"); output = "git version " + (InstalledGitVersion != null && info.FileName.Contains("installed-git") ? InstalledGitVersion : GitVersion) + "\n"; }
            else
            {
                Assert(info.EnvironmentVariables["ELECTRON_RUN_AS_NODE"] == "1" && info.Arguments.Contains("cli.js"), "Code.exe runs CLI JavaScript directly");
                Assert(info.Arguments.Contains("--user-data-dir") && info.Arguments.Contains("--extensions-dir"), "all editor commands isolated");
                if (info.Arguments.Contains("--install-extension"))
                {
                    Installs++;
                    if (!RejectInstall) { if (info.Arguments.Contains("redhat.java")) RedhatVersion = "1.50.0"; else ZeroVersion = InstallVersion; }
                    output = "installed\n";
                }
                else if (info.Arguments.Contains("--list-extensions")) output = (ZeroVersion == null ? "" : "zero.zero@" + ZeroVersion + "\n") + (RedhatVersion == null ? "" : "redhat.java@" + RedhatVersion + "\n");
                else output = "1.142.0\ncommit\nx64\n";
            }
            return Task.FromResult(new CheckResult { ExitCode = 0, Output = output, TimedOut = Timeout });
        }
        public void Launch(ProcessStartInfo info) { if (RejectLaunch) throw new IOException("cached editor failed to start"); Launched = info; }
    }
    private sealed class Fixture : IDisposable
    {
        public readonly string Root, Kit, Data, Project;
        public readonly FakeHost Host = new FakeHost();
        public Fixture(string parent)
        {
            Root = Path.Combine(parent, "case-" + Guid.NewGuid().ToString("N")); Kit = Path.Combine(Root, "kit"); Data = Path.Combine(Root, "private tools"); Project = Path.Combine(Kit, "starter");
            Directory.CreateDirectory(Project); Directory.CreateDirectory(Path.Combine(Kit, "setup")); Directory.CreateDirectory(Path.Combine(Kit, "optional"));
            File.WriteAllText(Path.Combine(Kit, "setup", "kit.properties"), "kitVersion=0.5.18\nextensionId=zero.zero\nvscodeMinimum=1.90.0\n");
            File.WriteAllText(Path.Combine(Kit, "zero-0.5.18.vsix"), "fake VSIX");
            File.WriteAllText(Path.Combine(Kit, "optional", "Zero.code-profile"), Json.Serialize(new { name = "Zero", settings = Json.Serialize(new { settings = Json.Serialize(new Dictionary<string, object> { ["chat.disableAIFeatures"] = true, ["workbench.startupEditor"] = "none" }) }) }));
            WriteManifest();
        }
        public void WriteManifest()
        {
            var assets = new Dictionary<string, object>();
            foreach (string kind in new[] { "jdk", "vscode", "node", "git" })
            {
                byte[] bytes = kind == "jdk" ? Host.Jdk : kind == "node" ? Host.Node : kind == "git" ? Host.Git : Host.Editor;
                string hash; using (var sha = SHA256.Create()) hash = BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();
                Dictionary<string, string> files = null;
                if (kind == "git")
                {
                    using (var stream = new MemoryStream(bytes))
                    using (var archive = new ZipArchive(stream, ZipArchiveMode.Read))
                    using (var sha = SHA256.Create())
                        files = archive.Entries.ToDictionary(entry => entry.FullName, entry =>
                        {
                            using (var file = entry.Open()) return BitConverter.ToString(sha.ComputeHash(file)).Replace("-", "").ToLowerInvariant();
                        });
                }
                assets[kind] = new { files, url = kind == "jdk" ? "https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.12.1%2B1/OpenJDK21U-jdk_x64_windows_hotspot_21.0.12.1_1.zip" : kind == "node" ? "https://nodejs.org/dist/v22.23.4/node-v22.23.4-win-x64.zip" : kind == "git" ? "https://github.com/git-for-windows/git/releases/download/v2.56.1.windows.1/MinGit-2.56.1-64-bit.zip" : "https://vscode.download.prss.microsoft.com/dbazure/download/stable/6d62b1d5dace93a33b3a6d3eca1317bd5e15bcb1/VSCode-win32-x64-1.142.0.zip", sha256 = hash, format = "zip", version = kind == "jdk" ? "jdk-21.0.12.1+1" : kind == "node" ? "22.23.4" : kind == "git" ? "2.56.1.windows.1" : "1.142.0", size = bytes.Length };
            }
            File.WriteAllText(Path.Combine(Kit, "setup", "windows-downloads.json"), Json.Serialize(new { schemaVersion = 1, architectures = new Dictionary<string, object> { ["x64"] = assets } }));
        }
        public WindowsRuntime Runtime(string architecture = null) { return new WindowsRuntime(Kit, Data, Project, Host, architecture); }
        public void Prepare() { Runtime().Prepare(null, CancellationToken.None).GetAwaiter().GetResult(); }
        public void Dispose() { WindowsRuntimeArchive.DeleteStaging(Root); }
    }
    [DllImport("libc", SetLastError = true)] private static extern int symlink(string target, string path);
    public static int Run()
    {
        checks = 0;
        string parent = Path.Combine(Directory.GetCurrentDirectory(), ".verification", "zero-runtime-harness-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(parent);
        string inheritedDistribution = Environment.GetEnvironmentVariable(Distribution.Marker);
        string inheritedPath = Environment.GetEnvironmentVariable("PATH");
        Environment.SetEnvironmentVariable("PATH", "");
        Environment.SetEnvironmentVariable(Distribution.Marker, "msix-feasibility");
        try
        {
            TestGit(parent);
#if !ZERO_STORE
            TestCompletePortableFallback(parent);
#endif
            TestRetainedKitIntegration(parent); TestLifecycle(parent); TestRecovery(parent); TestNodeRecovery(parent); TestFailures(parent); TestArchives(parent); TestPortable(parent, false); TestPortable(parent, true);
        }
        finally { Environment.SetEnvironmentVariable("PATH", inheritedPath); Environment.SetEnvironmentVariable(Distribution.Marker, inheritedDistribution); WindowsRuntimeArchive.DeleteStaging(parent); }
        return checks;
    }
    private static (string Tools, WindowsRuntimeAsset Pin) PreparePortableTools(Fixture f, bool bundled)
    {
        string tools = Path.Combine(f.Root, "approved", "tools");
        Directory.CreateDirectory(tools);
        const string editorVersion = "1.142.0";
        string editorFolder = bundled ? "vscodium" : "vscode";
        byte[] editorArchive = bundled
            ? Zip("VSCodium.exe", "fake codium", "resources/app/out/cli.js", "fake CLI",
                "resources/app/product.json", "{\"quality\":\"stable\",\"applicationName\":\"codium\"}",
                "resources/app/package.json", "{\"version\":\"" + editorVersion + "\"}")
            : f.Host.Editor;
        var archives = new Dictionary<string, (byte[] Bytes, string Prefix)> {
            ["jdk"] = (f.Host.Jdk, "jdk-21"), ["node"] = (f.Host.Node, "node-v22.23.4-win-x64"),
            ["git"] = (f.Host.Git, null), [editorFolder] = (editorArchive, null)
        };
        foreach (var asset in archives)
        {
            string archive = Path.Combine(f.Root, asset.Key + ".zip");
            string expanded = Path.Combine(f.Root, "extracted-" + asset.Key);
            string destination = Path.Combine(tools, asset.Key);
            File.WriteAllBytes(archive, asset.Value.Bytes);
            WindowsRuntimeArchive.Extract(archive, expanded, CancellationToken.None);
            Directory.Move(asset.Value.Prefix == null ? expanded : Path.Combine(expanded, asset.Value.Prefix), destination);
            File.WriteAllText(Path.Combine(destination, ".zero-asset.sha256"), WindowsRuntimeArchive.Hash(archive, CancellationToken.None));
        }
        string extensions = Path.Combine(f.Data, "editor", "extensions", "redhat.java-1.56.0");
        Directory.CreateDirectory(extensions);
        File.WriteAllText(Path.Combine(extensions, "package.json"), "{}");
        f.Host.RedhatVersion = "1.56.0";
        var pin = bundled ? new WindowsRuntimeAsset {
            version = editorVersion, format = "zip", size = editorArchive.Length,
            sha256 = WindowsRuntimeArchive.Hash(Path.Combine(f.Root, editorFolder + ".zip"), CancellationToken.None),
            url = "https://github.com/VSCodium/vscodium/releases/download/" + editorVersion + "/VSCodium-win32-x64-" + editorVersion + ".zip"
        } : null;
        return (tools, pin);
    }
    private static void TestPortable(string parent, bool bundled)
    {
        using (var f = new Fixture(parent))
        {
            var (tools, pin) = PreparePortableTools(f, bundled);
            string editorFolder = bundled ? "vscodium" : "vscode";
            string editorExecutable = bundled ? "VSCodium.exe" : "Code.exe";
            if (bundled)
                Reject(() => new WindowsRuntime(f.Kit, f.Data, f.Project, f.Host, bundledEditor: pin),
                    "bundled editor cannot replace an ordinary installed editor");
            var runtime = new WindowsRuntime(f.Kit, f.Data, f.Project, f.Host, portableTools: tools, bundledEditor: pin);
            string inheritedAppData = Environment.GetEnvironmentVariable("VSCODE_APPDATA");
            try
            {
                Environment.SetEnvironmentVariable("VSCODE_APPDATA", Path.Combine(f.Root, "another-profile"));
                runtime.Prepare(null, CancellationToken.None).GetAwaiter().GetResult();
                runtime.Open(false, CancellationToken.None).GetAwaiter().GetResult();
            }
            finally { Environment.SetEnvironmentVariable("VSCODE_APPDATA", inheritedAppData); }
            Assert(f.Host.Commands.Concat(new[] { f.Host.Launched }).All(command => command.EnvironmentVariables["VSCODE_APPDATA"] == null),
                "portable children ignore an inherited editor profile override");
            if (bundled)
                Assert(f.Host.Launched.EnvironmentVariables["NODE_DISABLE_COMPILE_CACHE"] == "1" &&
                    f.Host.Launched.EnvironmentVariables["VSCODE_NODE_COMPILE_CACHE_ROOT"] == Path.Combine(f.Data, "editor", "user-data", "node-compile-cache"),
                    "VSCodium cannot generate bytecode in the signed tools");
            Assert(f.Host.Downloads == 0 && !Directory.Exists(Path.Combine(f.Data, "runtime")), "portable tools never download into the profile");
            Assert(f.Host.Commands.All(command => command.FileName.StartsWith(tools + Path.DirectorySeparatorChar, StringComparison.Ordinal)),
                "portable launcher starts approved tools only");
            Assert(f.Host.Launched.FileName == Path.Combine(tools, editorFolder, editorExecutable) &&
                f.Host.Launched.EnvironmentVariables["ZERO_PORTABLE_TOOLS"] == tools &&
                f.Host.Launched.EnvironmentVariables["ZERO_PORTABLE_STARTER"] == f.Project &&
                f.Host.Launched.Arguments.Contains(Processes.QuoteArgument(Path.Combine(f.Data, "editor", "shared-data"))),
                "portable handoff selects the approved editor and private student data");
            string settingsFile = Path.Combine(f.Data, "editor", "user-data", "User", "settings.json");
            var settings = JObject.Parse(File.ReadAllText(settingsFile));
            Assert((string)settings["java.jdt.ls.java.home"] == Path.Combine(tools, "jdk") &&
                (string)settings["java.jdt.ls.javac.enabled"] == "off" &&
                (string)settings["update.mode"] == "none" && (bool?)settings["extensions.autoUpdate"] == false, "portable editor pins Java and disables updates");
            // Model a later class with a fresh launcher process and the same Windows profile.
            int installs = f.Host.Installs;
            settings["java.jdt.ls.javac.enabled"] = "on";
            settings["editor.fontSize"] = 17;
            File.WriteAllText(settingsFile, settings.ToString());
            var reopened = new WindowsRuntime(f.Kit, f.Data, f.Project, f.Host, portableTools: tools, bundledEditor: pin);
            reopened.Prepare(null, CancellationToken.None).GetAwaiter().GetResult();
            reopened.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            settings = JObject.Parse(File.ReadAllText(settingsFile));
            Assert((string)settings["java.jdt.ls.javac.enabled"] == "off" && (int)settings["editor.fontSize"] == 17,
                "reopening Portable repairs the Java 21 language server setting and preserves other preferences");
            Assert(f.Host.Downloads == 0 && f.Host.Installs == installs,
                "reopening Portable checks the existing tools and does not download or reinstall ready extensions");
            Assert(f.Host.Launched.FileName == Path.Combine(tools, editorFolder, editorExecutable) &&
                !f.Host.Launched.Arguments.Contains("--new-window"),
                "reopening Portable uses the same editor and restores the student session");
            Directory.CreateDirectory(Path.Combine(tools, editorFolder, "data"));
            Reject(() => runtime.Prepare(null, CancellationToken.None).GetAwaiter().GetResult(), "shared editor profile rejected");
            Directory.Delete(Path.Combine(tools, editorFolder, "data"));
            string git = Path.Combine(tools, "git", "cmd", "git.exe");
            File.Delete(git);
            Reject(() => runtime.Prepare(null, CancellationToken.None).GetAwaiter().GetResult(), "missing approved Git stops without installing it elsewhere");
            Assert(f.Host.Downloads == 0 && !File.Exists(git), "portable setup leaves approved tools untouched");
        }
    }
    private static void TestGit(string parent)
    {
        using (var f = new Fixture(parent))
        {
            string bin = Path.Combine(f.Root, "installed-git"); Directory.CreateDirectory(bin); File.WriteAllText(Path.Combine(bin, "git.exe"), "fixture");
            Environment.SetEnvironmentVariable("PATH", ".;" + bin);
            f.Prepare(); var runtime = f.Runtime(); runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.Downloads == 3 && f.Host.Launched.EnvironmentVariables["PATH"].Contains(bin + ";"), "compatible PATH Git reused");
            Assert(f.Host.Launched.EnvironmentVariables["NoDefaultCurrentDirectoryInExePath"] == "1" && f.Host.Launched.EnvironmentVariables["ZERO_GIT_SETUP_FAILED"] == null, "Git launch selection avoids current directory and clears failure");
            Assert(f.Host.Launched.EnvironmentVariables["ZERO_GIT_EXECUTABLE"] == Path.Combine(bin, "git.exe"), "editor receives the exact verified system Git");
            Assert(File.ReadAllText(Path.Combine(f.Data, "editor", "user-data", "User", "settings.json")).Contains("git.path"), "isolated editor binds selected Git");
            Environment.SetEnvironmentVariable("PATH", "");
        }
        using (var f = new Fixture(parent))
        {
            string bin = Path.Combine(f.Root, "installed-git"); Directory.CreateDirectory(bin); File.WriteAllText(Path.Combine(bin, "git.exe"), "fixture");
            f.Host.InstalledGitVersion = "2.30.0"; Environment.SetEnvironmentVariable("PATH", "\"" + bin + "\"");
            f.Prepare(); Assert(Directory.GetDirectories(Path.Combine(f.Data, "runtime"), "git-*").Length == 1, "old installed Git replaced by private copy");
            Environment.SetEnvironmentVariable("PATH", "");
        }
        using (var f = new Fixture(parent)) { f.Host.CancelGitDownload = true; Cancelled(f.Prepare, "Git download cancellation propagates"); }
        using (var f = new Fixture(parent))
        {
            Environment.SetEnvironmentVariable("ZERO_GIT_SETUP_FAILED", "1");
            f.Prepare(); string folder = Directory.GetDirectories(Path.Combine(f.Data, "runtime"), "git-*").Single();
            var runtime = f.Runtime(); runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.Downloads == 4 && f.Host.Launched.EnvironmentVariables["PATH"].Contains(Path.Combine(folder, "cmd") + ";") && f.Host.Launched.EnvironmentVariables["ZERO_GIT_SETUP_FAILED"] == null, "private Git acquired and selected");
            Assert(f.Host.Launched.EnvironmentVariables["ZERO_GIT_EXECUTABLE"] == Path.Combine(folder, "cmd", "git.exe"), "editor receives the exact verified private Git");
            f.Host.FailGitDownload = true; f.Prepare(); Assert(f.Host.Downloads == 4, "warm Git works offline");
            string helper = Path.Combine(folder, "ucrt64", "bin", "git-remote-https.exe");
            File.WriteAllText(helper, "replacement helper");
            f.Host.FailGitDownload = false; f.Prepare();
            Assert(File.ReadAllText(helper) == "fake HTTPS", "a replaced HTTPS helper must be repaired from the verified archive");
            f.Host.FailGitDownload = true;
            File.Delete(Path.Combine(folder, "cmd", "git.exe")); f.Prepare();
            runtime = f.Runtime(); runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.Launched.EnvironmentVariables["ZERO_GIT_SETUP_FAILED"] == "1" && Directory.Exists(folder), "offline repair keeps editor available and old runtime");
            Assert(f.Host.Launched.EnvironmentVariables["ZERO_GIT_EXECUTABLE"] == null, "failed Git is not exported to the editor");
            string selection = Path.Combine(f.Data, "editor", "git-selection.json");
            Assert((JObject.Parse(File.ReadAllText(selection))["executable"]).Type == JTokenType.Null, "existing hosts see unavailable Git");
            f.Host.FailGitDownload = false; f.Prepare(); Assert(File.Exists(Path.Combine(folder, "cmd", "git.exe")), "missing private Git repaired");
            f.Runtime().Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert((string)JObject.Parse(File.ReadAllText(selection))["executable"] == Path.Combine(folder, "cmd", "git.exe"), "existing hosts see repaired Git");
            foreach (string file in new[] { "git-remote-https.exe", "libcurl-4.dll", "libcurl-openssl-4.dll" })
            {
                string https = Path.Combine(folder, "ucrt64", "bin", file);
                File.Delete(https);
                f.Prepare(); Assert(File.Exists(https), "missing HTTPS transport component repaired before GitHub operations");
            }
            Environment.SetEnvironmentVariable("ZERO_GIT_SETUP_FAILED", null);
        }
        using (var f = new Fixture(parent))
        {
            f.Host.FailGitDownload = true; var runtime = f.Runtime(); runtime.Prepare(null, CancellationToken.None).GetAwaiter().GetResult(); runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.Launched.EnvironmentVariables["ZERO_GIT_SETUP_FAILED"] == "1", "offline Git acquisition does not block editor");
        }
        using (var f = new Fixture(parent))
        {
            var runtime = f.Runtime(); int prompts = 0; runtime.ApproveGitDownload = () => { prompts++; return false; };
            runtime.Prepare(null, CancellationToken.None).GetAwaiter().GetResult(); runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert(prompts == 1 && f.Host.Launched.EnvironmentVariables["ZERO_GIT_SETUP_FAILED"] == "1", "declined Git consent leaves local editor usable");
        }
    }
#if !ZERO_STORE
    private static void TestCompletePortableFallback(string parent)
    {
        using (var f = new Fixture(parent))
        {
            Harness.CreateKit(f.Kit, "0.5.18");
            string home = Path.Combine(f.Root, "home"), installed = Path.Combine(home, Distribution.KitFolder);
            Harness.CreateKit(installed, "0.5.18");
            // Use ordinary starter source/build bytes from this
            // checkout, rather than an empty placeholder student project.
            foreach (string relative in new[] { "pom.xml", "src/main/java/Main.java" })
            {
                string source = Path.Combine(Directory.GetCurrentDirectory(), "student-template", relative.Replace('/', Path.DirectorySeparatorChar));
                string target = Path.Combine(installed, "starter", relative.Replace('/', Path.DirectorySeparatorChar));
                Directory.CreateDirectory(Path.GetDirectoryName(target)); File.Copy(source, target);
            }
            string saved = Path.Combine(installed, "starter", "saved-student-work.txt"); File.WriteAllText(saved, "student saved work");
            string newer = Path.Combine(f.Root, "cached-newer"); Harness.CreateKit(newer, "0.5.19");
            foreach (string relative in new[] { "setup/windows-downloads.json", "optional/Zero.code-profile" }) {
                string destination = Path.Combine(newer, relative.Replace('/', Path.DirectorySeparatorChar));
                Directory.CreateDirectory(Path.GetDirectoryName(destination)); File.Copy(Path.Combine(f.Kit, relative.Replace('/', Path.DirectorySeparatorChar)), destination);
            }
            // Cached launch advances the shared setup, then fails before opening
            // its editor. The original launcher must still prepare and open.
            KitFiles.UpdateCompletePortableKit(newer, KitFiles.InspectDefaultFolder(home), CancellationToken.None);
            var (tools, pin) = PreparePortableTools(f, true);
            f.Host.InstallVersion = "0.5.19";
            var cachedRuntime = new WindowsRuntime(newer, f.Data, Path.Combine(installed, "starter"), f.Host, portableTools: tools, bundledEditor: pin);
            cachedRuntime.Prepare(null, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.ZeroVersion == "0.5.19", "cached extension installed");
            f.Host.RejectLaunch = true;
            Reject(() => cachedRuntime.Open(true, CancellationToken.None).GetAwaiter().GetResult(), "cached launch fails after shared setup and runtime preparation");
            f.Host.RejectLaunch = false; f.Host.InstallVersion = "0.5.18";
            var before = Directory.GetFiles(installed, "*", SearchOption.AllDirectories).ToDictionary(path => path, File.ReadAllBytes);
            Reject(() => KitFiles.UpdateKit(f.Kit, KitFiles.InspectDefaultFolder(home), CancellationToken.None), "generic downgrade guard remains active");
            string selected = KitFiles.UpdateCompletePortableKit(f.Kit, KitFiles.InspectDefaultFolder(home), CancellationToken.None);
            Assert(selected == installed, "Complete fallback retains existing starter path");
            Assert(before.Count == Directory.GetFiles(installed, "*", SearchOption.AllDirectories).Length && before.All(pair => File.ReadAllBytes(pair.Key).SequenceEqual(pair.Value)), "Complete fallback leaves newer setup and real prior starter byte-for-byte intact");
            var runtime = new WindowsRuntime(f.Kit, f.Data, Path.Combine(installed, "starter"), f.Host, portableTools: tools, bundledEditor: pin);
            runtime.Prepare(null, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.ZeroVersion == "0.5.18", "Portable restores the exact fallback extension");
            runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.Launched.EnvironmentVariables["ZERO_KIT_DIR"] == f.Kit, "fallback editor uses original sealed kit instead of newer shared setup");
            Assert(f.Host.Launched.WorkingDirectory == Path.Combine(installed, "starter") && File.ReadAllText(saved) == "student saved work", "fallback opens prior starter without losing saved work");
            Assert(File.ReadAllText(Path.Combine(installed, "setup", "kit.properties")).Contains("kitVersion=0.5.19"), "fallback runtime leaves newer setup installed");
        }
    }
#endif
    private static void TestRetainedKitIntegration(string parent)
    {
        using (var f = new Fixture(parent))
        {
            foreach (string relative in new[] { "setup/Setup.ps1", "setup/Setup.cmd", "setup/README.md", "starter/zero.json", "START-HERE.md" })
            {
                string file = Path.Combine(f.Kit, relative.Replace('/', Path.DirectorySeparatorChar));
                Directory.CreateDirectory(Path.GetDirectoryName(file)); File.WriteAllText(file, "fixture");
            }
            string student = Path.Combine(f.Project, "student.txt"); File.WriteAllText(student, "student work");
            byte[] archive;
            using (var buffer = new MemoryStream())
            {
                using (var zip = new ZipArchive(buffer, ZipArchiveMode.Create, true))
                    foreach (string file in Directory.GetFiles(f.Kit, "*", SearchOption.AllDirectories))
                    {
                        string relative = file.Substring(f.Kit.Length + 1).Replace(Path.DirectorySeparatorChar, '/');
                        using (var output = zip.CreateEntry("zero-kit/" + relative).Open())
                        using (var input = File.OpenRead(file)) input.CopyTo(output);
                    }
                archive = buffer.ToArray();
            }
            string retained;
            using (var input = new MemoryStream(archive)) retained = KitFiles.RetainEmbeddedKit(input, f.Data, CancellationToken.None);
            Assert(retained.StartsWith(Path.GetFullPath(f.Data) + "-embedded-kits" + Path.DirectorySeparatorChar, StringComparison.Ordinal), "retained kit is in channel-specific sibling");
            var runtime = new WindowsRuntime(retained, f.Data, f.Project, f.Host);
            runtime.Prepare(null, CancellationToken.None).GetAwaiter().GetResult();
            runtime.Open(false, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.Launched.EnvironmentVariables["ZERO_KIT_DIR"] == retained, "real runtime launches with retained kit");
            Assert(File.ReadAllText(student) == "student work" && File.Exists(Path.Combine(retained, "setup", "windows-downloads.json")), "runtime preserves student work and retained metadata");
        }
    }
    private static void TestLifecycle(string parent)
    {
#if ZERO_STORE_PRODUCTION
        using (var collision = new Fixture(parent))
        {
            string hash; using (var sha = SHA256.Create()) hash = BitConverter.ToString(sha.ComputeHash(collision.Host.Editor)).Replace("-", "").ToLowerInvariant();
            string folder = Path.Combine(collision.Data, "runtime", "vscode-" + hash.Substring(0, 20));
            string legacyEditor = Path.Combine(collision.Data, "runtime", "vscode-" + hash);
            string foreignReceipt = hash.Substring(0, 20) + new string('0', 44);
            Directory.CreateDirectory(folder); Directory.CreateDirectory(legacyEditor);
            File.WriteAllText(Path.Combine(folder, ".zero-asset.sha256"), foreignReceipt);
            File.WriteAllText(Path.Combine(legacyEditor, "keep"), "existing editor");
            Reject(collision.Prepare, "short locator with mismatched full receipt is rejected");
            Assert(File.ReadAllText(Path.Combine(folder, ".zero-asset.sha256")) == foreignReceipt && File.ReadAllText(Path.Combine(legacyEditor, "keep")) == "existing editor", "collision and legacy editor remain untouched");
        }
#endif
        using (var mapped = new Fixture(parent))
        {
            string realKit = Path.Combine(mapped.Root, "real-kit");
            var mappedRuntime = new WindowsRuntime(mapped.Kit, mapped.Data, mapped.Project, mapped.Host, null, null, realKit);
            mappedRuntime.Prepare(null, CancellationToken.None).GetAwaiter().GetResult();
            Assert(mapped.Host.Commands.All(command => command.EnvironmentVariables["ZERO_KIT_DIR"] == realKit), "children use execution kit path");
            Assert(mapped.Host.Commands.Any(command => command.Arguments.Contains("--install-extension") && command.Arguments.Contains(Path.Combine(realKit, "zero-0.5.18.vsix"))), "editor installs bundled VSIX from execution kit");
        }
        using (var f = new Fixture(parent))
        {
            string parentJava = Environment.GetEnvironmentVariable("JAVA_HOME"), parentPath = Environment.GetEnvironmentVariable("PATH");
            var progress = new List<string>(); var runtime = f.Runtime(); runtime.Prepare(progress.Add, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.Downloads == 4 && f.Host.Installs == 2, "fresh setup downloads pinned Java/Node/editor and installs extensions");
            string editorFolder = Directory.GetDirectories(Path.Combine(f.Data, "runtime"), "vscode-*").Single();
#if ZERO_STORE_PRODUCTION
            Assert(Path.GetFileName(editorFolder).Length == "vscode-".Length + 20, "Store editor path uses short digest locator");
#else
            Assert(Path.GetFileName(editorFolder).Length == "vscode-".Length + 64, "non-Store editor retains full digest locator");
#endif
            Assert(File.ReadAllText(Path.Combine(editorFolder, ".zero-asset.sha256")).Trim().Length == 64, "editor receipt retains full digest");
            Assert(progress.Contains("Downloading Java…") && progress.Contains("Checking Zero…"), "real preparation progress reaches verification");
            Assert(!Directory.EnumerateDirectories(Path.Combine(f.Data, "runtime"), ".install-*").Any(), "successful staging removed");
            string settingsPath = Path.Combine(f.Data, "editor", "user-data", "User", "settings.json");
            string settings = File.ReadAllText(settingsPath);
            Assert(!settings.Contains("java.jdt.ls.java.home") && settings.Contains("JavaSE-21") && settings.Contains("chat.disableAIFeatures") && settings.Contains("terminal.integrated.env.windows"), "quiet profile plus project Java settings seeded without overriding bundled tooling JRE");
            f.Host.ZeroVersion = "0.9.0";
            f.Prepare(); Assert(f.Host.Downloads == 4 && f.Host.Installs == 2, "repair reuses verified private tools and newer extensions");
            runtime.Open(false, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.Launched.Arguments.Contains("--new-window") && !f.Host.Launched.Arguments.Contains(f.Project), "first editor opens empty tutorial window");
            Assert(f.Host.Launched.WorkingDirectory == f.Project, "editor working directory uses persistent project");
            Assert(f.Host.Launched.Arguments.Contains(Processes.QuoteArgument(Path.Combine(f.Data, "editor", "user-data"))) && f.Host.Launched.Arguments.Contains(Processes.QuoteArgument(Path.Combine(f.Data, "editor", "extensions"))), "editor launch uses this channel's isolated user data and extensions");
#if ZERO_STORE_PRODUCTION
            Assert(f.Host.Launched.EnvironmentVariables[Distribution.Marker] == "store", "Store editor receives update route");
#elif ZERO_STORE
            Assert(f.Host.Launched.EnvironmentVariables[Distribution.Marker] == "msix-feasibility", "Store editor receives update route");
#else
            Assert(f.Host.Launched.EnvironmentVariables[Distribution.Marker] == null, "direct editor clears inherited Store route");
#endif
            Assert(f.Host.Launched.EnvironmentVariables["ZERO_KIT_DIR"] == f.Kit, "editor receives installed kit path for explicit installation testing");
            string node = Directory.GetDirectories(Path.Combine(f.Data,"runtime"),"node-*").Single();
            Assert(f.Host.Launched.EnvironmentVariables["ZERO_NODE_EXECUTABLE"] == Path.Combine(node,"node.exe") && f.Host.Launched.EnvironmentVariables["PATH"].Contains(node + ";"), "editor receives verified private standalone Node hint and child PATH");
            Assert(!f.Host.Launched.UseShellExecute && !f.Host.Launched.RedirectStandardOutput && f.Host.Launched.EnvironmentVariables["ELECTRON_RUN_AS_NODE"] == null, "standalone editor launch is not node or a shell");
            runtime.Open(true, CancellationToken.None, "vscode://zero.zero/jam/jam-123").GetAwaiter().GetResult();
            Assert(f.Host.Launched.Arguments.Contains(Processes.QuoteArgument("--open-url") + " " + Processes.QuoteArgument("--") + " " + Processes.QuoteArgument("vscode://zero.zero/jam/jam-123")) && !f.Host.Launched.UseShellExecute, "jam handoff uses isolated editor without shell");
            runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert(!f.Host.Launched.Arguments.Contains("--new-window") && !f.Host.Launched.Arguments.Contains(f.Project), "resume lets isolated editor restore last session");
            string jsonc = settings.TrimEnd().TrimEnd('}') + ",\n// A normal VS Code settings edit\n\"editor.fontSize\": 17,\n\"java.jdt.ls.java.home\": \"old-tooling-jdk\",\n\"java.home\": \"legacy-tooling-jdk\",\n}\n";
            File.WriteAllText(settingsPath, jsonc);
            Reject(() => runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult(), "stale tooling overrides block readiness before repair");
            f.Prepare(); f.Prepare();
            settings = File.ReadAllText(settingsPath);
            Assert(settings.Contains("\"editor.fontSize\": 17") && settings.Contains("// A normal VS Code settings edit") && !settings.Contains("java.jdt.ls.java.home") && !settings.Contains("\"java.home\""), "repeated JSONC preparation preserves ordinary settings/comments and removes obsolete tooling overrides");
            var configured = Newtonsoft.Json.Linq.JObject.Parse(settings);
            configured["window.restoreWindows"] = "none";
            var terminal = (Newtonsoft.Json.Linq.JObject)configured["terminal.integrated.env.windows"];
            terminal["CUSTOM"] = "keep"; terminal["JAVA_HOME"] = "C:/old/java17";
            terminal["Java_Home"] = "C:/old/mixed-java17"; terminal["Path"] = "C:/old/bin"; terminal["java_tool_options"] = "old startup flags";
            var profiles = (Newtonsoft.Json.Linq.JObject)configured["terminal.integrated.profiles.windows"];
            profiles["Student shell"] = new Newtonsoft.Json.Linq.JObject { ["path"] = "student-shell.exe" };
            File.WriteAllText(settingsPath, configured.ToString());
            Reject(() => runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult(), "stale terminal Java blocks readiness");
            f.Prepare();
            configured = Newtonsoft.Json.Linq.JObject.Parse(File.ReadAllText(settingsPath));
            Assert(configured["terminal.integrated.env.windows"]["Java_Home"] == null && configured["terminal.integrated.env.windows"]["Path"] == null && configured["terminal.integrated.env.windows"]["java_tool_options"] == null, "Java repair removes case-insensitive Windows environment conflicts");
            Assert((string)configured["window.restoreWindows"] == "none", "Java settings repair preserves explicit window restoration preference");
            Assert((string)configured["terminal.integrated.env.windows"]["CUSTOM"] == "keep" && configured["terminal.integrated.profiles.windows"]["Student shell"] != null, "repair preserves unrelated terminal environment and profiles");
            Assert((string)configured["terminal.integrated.profiles.windows"]["Zero Java"]["args"][0] == "/d", "Zero cmd profile skips user AutoRun");
            Assert(new[] { "JAVA_TOOL_OPTIONS", "JDK_JAVA_OPTIONS", "_JAVA_OPTIONS", "MAVEN_OPTS", "MAVEN_ARGS" }.All(key => configured["terminal.integrated.env.windows"][key].Type == Newtonsoft.Json.Linq.JTokenType.Null) && (string)configured["terminal.integrated.env.windows"]["MAVEN_SKIP_RC"] == "1", "Zero terminals clear JVM/Maven startup options and skip Maven rc");
            ((Newtonsoft.Json.Linq.JArray)configured["java.configuration.runtimes"]).Add(new Newtonsoft.Json.Linq.JObject { ["name"] = "JavaSE-17", ["path"] = "C:/old/java17", ["default"] = true });
            File.WriteAllText(settingsPath, configured.ToString());
            Reject(() => runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult(), "conflicting runtime defaults block readiness");
            f.Prepare();
            foreach (string inherited in new[] { "17", "25" })
            {
                string hint = Environment.GetEnvironmentVariable("ZERO_JAVA_HOME");
                var flags = new[] { "JAVA_TOOL_OPTIONS", "JDK_JAVA_OPTIONS", "_JAVA_OPTIONS", "MAVEN_OPTS", "MAVEN_ARGS" }.ToDictionary(key => key, key => Environment.GetEnvironmentVariable(key));
                foreach (string key in flags.Keys) Environment.SetEnvironmentVariable(key, "fixture inherited startup option");
                Environment.SetEnvironmentVariable("JAVA_HOME", "C:/fixture/java" + inherited);
                Environment.SetEnvironmentVariable("ZERO_JAVA_HOME", "C:/stale/zero-java" + inherited);
                try
                {
                    runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult();
                    Assert(f.Host.Launched.EnvironmentVariables["JAVA_HOME"].Contains("jdk-") && f.Host.Launched.EnvironmentVariables["ZERO_JAVA_HOME"] == f.Host.Launched.EnvironmentVariables["JAVA_HOME"], "private Java overrides inherited " + inherited);
                    Assert(flags.Keys.All(key => f.Host.Launched.EnvironmentVariables[key] == null && Environment.GetEnvironmentVariable(key) == "fixture inherited startup option") && f.Host.Launched.EnvironmentVariables["MAVEN_SKIP_RC"] == "1", "native launch isolates startup options without changing parent");
                    Assert(Environment.GetEnvironmentVariable("JAVA_HOME") == "C:/fixture/java" + inherited && Environment.GetEnvironmentVariable("PATH") == parentPath, "launch preserves parent Java/PATH");
                }
                finally { Environment.SetEnvironmentVariable("JAVA_HOME", parentJava); Environment.SetEnvironmentVariable("ZERO_JAVA_HOME", hint); foreach (var flag in flags) Environment.SetEnvironmentVariable(flag.Key, flag.Value); }
            }
            Assert(f.Host.Downloads == 4 && f.Host.Installs == 2, "JSONC repair reuses tools and extensions");
            int runs = f.Host.Runs;
            var warm = f.Runtime(); warm.Prepare(null, CancellationToken.None).GetAwaiter().GetResult(); warm.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert(f.Host.Runs - runs == 12, "warm preparation and handoff use ten probes without redundant final preparation checks");
            runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert(Environment.GetEnvironmentVariable("JAVA_HOME") == parentJava && Environment.GetEnvironmentVariable("PATH") == parentPath, "global and parent tool environment unchanged");
            f.Host.RedhatVersion = null;
            Reject(() => runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult(), "readiness rechecked before launch");
            f.Host.RedhatVersion = "1.50.0";
            File.WriteAllText(Path.Combine(f.Data, "editor", "user-data", "User", "settings.json"), "{}");
            Reject(() => runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult(), "missing mandatory Java setting blocks readiness");
        }
        using (var f = new Fixture(parent))
        {
            string installed = Path.Combine(f.Root, "installed code"); string zip = Path.Combine(f.Root, "code.zip"); File.WriteAllBytes(zip, f.Host.Editor); WindowsRuntimeArchive.Extract(zip, installed, CancellationToken.None); f.Host.InstalledEditor = installed;
            f.Host.ZeroVersion = "0.5.18"; f.Host.RedhatVersion = "1.50.0"; f.Prepare();
            Assert(f.Host.Downloads == 3 && f.Host.Installs == 0, "compatible installed stable editor reused");
            f.Runtime().Open(false, CancellationToken.None).GetAwaiter().GetResult(); Assert(f.Host.Launched.FileName == Path.Combine(installed, "Code.exe"), "reused editor receives isolated Zero environment");
        }
        using (var f = new Fixture(parent))
        {
            f.Prepare();
            string oldJdk = Directory.GetDirectories(Path.Combine(f.Data, "runtime"), "jdk-*").Single();
            f.Host.Jdk = Zip("jdk-21/bin/java.exe", "new java", "jdk-21/bin/javac.exe", "new javac", "jdk-21/release", "JAVA_VERSION=21\nOS_ARCH=amd64"); f.WriteManifest();
            Reject(() => f.Runtime().Open(true, CancellationToken.None).GetAwaiter().GetResult(), "changed private Java digest is not silently replaced with a system runtime");
            f.Prepare(); f.Runtime().Open(true, CancellationToken.None).GetAwaiter().GetResult();
            string selected = f.Host.Launched.EnvironmentVariables["JAVA_HOME"];
            Assert(selected != oldJdk && Directory.Exists(oldJdk) && File.ReadAllText(Path.Combine(f.Data, "editor", "user-data", "User", "settings.json")).Contains(selected.Replace("\\", "\\\\")), "changed Java digest repairs profile path and keeps prior private JDK");
        }
        string legacy = Path.Combine(parent, "legacy-editor"); Directory.CreateDirectory(legacy);
        string legacyZip = Path.Combine(legacy, "fixture.zip");
        File.WriteAllBytes(legacyZip, Zip("Code.exe", "fake", "resources/app/out/cli.js", "fake", "resources/app/product.json", "{}", "resources/app/package.json", "{}"));
        string legacyRoot = Path.Combine(legacy, "code"); WindowsRuntimeArchive.Extract(legacyZip, legacyRoot, CancellationToken.None);
        Assert(WindowsRuntime.ResolveEditorApp(legacyRoot) == Path.Combine(legacyRoot, "resources", "app"), "legacy installed editor resource layout remains supported");
        string invalid = Path.Combine(legacy, "invalid"); Directory.CreateDirectory(Path.Combine(invalid, "bin"));
        File.WriteAllText(Path.Combine(invalid, "bin", "code.cmd"), @"%~dp0..\..\outside\cli.js");
        Reject(() => WindowsRuntime.ResolveEditorApp(invalid), "vendor launcher resource discovery rejects traversal and never executes scripts");
        Assert(WindowsRuntime.AtLeast("0.5.19", "0.5.18") && !WindowsRuntime.AtLeast("0.5.17", "0.5.18") && !WindowsRuntime.AtLeast("bad", "0.5.18"), "exact numeric version order");
    }
    private static void TestRecovery(string parent)
    {
        using (var f = new Fixture(parent))
        {
            f.Prepare();
            string jdk = Directory.GetDirectories(Path.Combine(f.Data, "runtime"), "jdk-*").Single();
            string editor = Directory.GetDirectories(Path.Combine(f.Data, "runtime"), "vscode-*").Single();
            string saved = Path.Combine(f.Data, "editor", "user-data", "saved-session"); File.WriteAllText(saved, "session");
            File.Delete(Path.Combine(jdk, "bin", "javac.exe"));
            f.Prepare();
            Assert(File.Exists(Path.Combine(jdk, "bin", "javac.exe")) && f.Host.Downloads == 5, "missing private Java compiler repaired automatically");
            File.Delete(Path.Combine(editor, "6d62b1d5da", "resources", "app", "out", "cli.js"));
            f.Prepare();
            Assert(File.Exists(Path.Combine(editor, "6d62b1d5da", "resources", "app", "out", "cli.js")) && f.Host.Downloads == 6, "damaged owned editor repaired automatically");
            f.Host.JavaVersion = "17.0.1"; f.Host.RepairJavaOnDownload = true;
            f.Prepare();
            Assert(f.Host.JavaVersion == "21.0.12" && f.Host.Downloads == 7, "failed cached Java version probe triggers one verified replacement");
            string settings = Path.Combine(f.Data, "editor", "user-data", "User", "settings.json");
            byte[] savedSettings = File.ReadAllBytes(settings);
            foreach (byte[] invalid in new[] { Encoding.UTF8.GetBytes("{ broken JSONC"), Encoding.UTF8.GetBytes("{\"student.setting\":\"").Concat(new byte[] { 0xff }).Concat(Encoding.UTF8.GetBytes("\"}")).ToArray(), new byte[] { 0xef, 0xbb, 0xbf }.Concat(Encoding.UTF8.GetBytes("{\"student.setting\":\"")).Concat(new byte[] { 0xff }).Concat(Encoding.UTF8.GetBytes("\"}")).ToArray(), Encoding.UTF8.GetBytes("{\"student.setting\":true} unexpected") })
            {
                File.WriteAllBytes(settings, invalid);
                Reject(f.Prepare, "unreadable existing settings block preparation");
                Assert(File.ReadAllBytes(settings).SequenceEqual(invalid), "unreadable JSON/UTF-8 settings stay byte-identical");
            }
            File.WriteAllBytes(settings, savedSettings);
            var runtime = f.Runtime(); runtime.Prepare(null, CancellationToken.None).GetAwaiter().GetResult(); runtime.Open(true, CancellationToken.None).GetAwaiter().GetResult();
            Assert(!f.Host.Launched.Arguments.Contains("--new-window") && File.ReadAllText(saved) == "session" && f.Host.Installs == 2, "repair preserves saved editor session and installed extensions");
            Assert(!Directory.GetDirectories(Path.Combine(f.Data, "runtime"), ".repair-*").Any(), "successful repairs remove only quarantined old tools");
            File.Delete(Path.Combine(jdk, "bin", "javac.exe")); f.Host.BrokenDownload = true;
            Reject(f.Prepare, "failed replacement download remains a visible failure");
            Assert(Directory.Exists(jdk) && !File.Exists(Path.Combine(jdk, "bin", "javac.exe")) && !Directory.GetDirectories(Path.Combine(f.Data, "runtime"), ".repair-*").Any(), "failed repair restores original tool folder for another retry");
            f.Host.BrokenDownload = false; f.Host.CancelDownload = true;
            Cancelled(f.Prepare, "cancelled replacement download propagates");
            Assert(Directory.Exists(jdk) && !Directory.GetDirectories(Path.Combine(f.Data, "runtime"), ".repair-*").Any(), "cancelled repair restores original folder");
            f.Host.CancelDownload = false; f.Prepare();
            Assert(File.Exists(Path.Combine(jdk, "bin", "javac.exe")) && File.ReadAllText(saved) == "session", "explicit retry after failed and cancelled repair recovers");
            int downloads = f.Host.Downloads;
            File.WriteAllText(Path.Combine(jdk, ".zero-asset.sha256"), "unrecognized");
            Reject(f.Prepare, "unrecognized runtime is not replaced");
            Assert(f.Host.Downloads == downloads && Directory.Exists(jdk), "unrecognized folder untouched with no repair download");
        }
    }
    private static void TestNodeRecovery(string parent)
    {
        using (var f = new Fixture(parent))
        {
            string parentNode = Environment.GetEnvironmentVariable("ZERO_NODE_EXECUTABLE");
            string options = Environment.GetEnvironmentVariable("NODE_OPTIONS"), modules = Environment.GetEnvironmentVariable("NODE_PATH");
            Environment.SetEnvironmentVariable("NODE_OPTIONS","--require=C:/untrusted-fixture-preload");
            Environment.SetEnvironmentVariable("NODE_PATH","C:/untrusted-fixture-modules");
            try { f.Prepare(); }
            finally { Environment.SetEnvironmentVariable("NODE_OPTIONS",options); Environment.SetEnvironmentVariable("NODE_PATH",modules); }
            string node = Directory.GetDirectories(Path.Combine(f.Data,"runtime"),"node-*").Single(), binary = Path.Combine(node,"node.exe");
            File.Delete(binary);
            Reject(() => f.Runtime().Open(true,CancellationToken.None).GetAwaiter().GetResult(),"missing Node blocks readiness before editor launch");
            f.Prepare(); Assert(File.Exists(binary) && f.Host.Downloads == 5,"missing private Node repaired without global install");
            f.Host.NodeVersion = "22.21.1"; f.Host.RepairNodeOnDownload = true;
            f.Prepare(); Assert(f.Host.NodeVersion == "22.23.4" && f.Host.Downloads == 6,"old cached Node patch repaired from pinned archive");
            File.Delete(binary); f.Host.BrokenDownload = true;
            Reject(f.Prepare,"failed Node repair remains visible");
            Assert(Directory.Exists(node) && !File.Exists(binary) && !Directory.GetDirectories(Path.Combine(f.Data,"runtime"),".repair-*").Any(),"failed Node repair restores recognized previous folder");
            f.Host.BrokenDownload = false; f.Host.CancelDownload = true;
            Cancelled(f.Prepare,"cancelled Node repair propagates");
            Assert(Directory.Exists(node) && !Directory.GetDirectories(Path.Combine(f.Data,"runtime"),".repair-*").Any(),"cancelled Node repair restores recognized previous folder");
            f.Host.CancelDownload = false; f.Prepare();
            int downloads = f.Host.Downloads; File.WriteAllText(Path.Combine(node,".zero-asset.sha256"),"unrecognized");
            Reject(f.Prepare,"unrecognized private Node preserved");
            Assert(f.Host.Downloads == downloads && File.ReadAllText(Path.Combine(node,".zero-asset.sha256")) == "unrecognized","foreign Node receipt is never replaced");
            Assert(Environment.GetEnvironmentVariable("ZERO_NODE_EXECUTABLE") == parentNode,"parent Node environment unchanged");
        }
        using (var f = new Fixture(parent))
        {
            f.Host.NodeVersion = "20.0.0";
            Reject(f.Prepare,"wrong downloaded Node version refused before publication");
            Assert(!Directory.GetDirectories(Path.Combine(f.Data,"runtime"),"node-*").Any(),"unverified Node never published");
        }
    }
    private static void TestFailures(string parent)
    {
        using (var f = new Fixture(parent))
        {
            Reject(() => f.Runtime("arm64"), "ARM not silently treated as x64"); Reject(() => f.Runtime("x86"), "32-bit rejected");
            f.Host.Unsupported = true; Reject(() => f.Runtime(), "unsupported OS rejected"); f.Host.Unsupported = false;
            Reject(() => new WindowsRuntime(f.Kit, Path.Combine(f.Kit, "inside-app"), f.Project, f.Host), "runtime never placed inside replaceable app/kit");
            Reject(() => new WindowsRuntime(f.Kit, f.Data, f.Project, f.Host, null, Path.Combine(f.Kit, "inside-app")), "runtime storage never placed inside replaceable app/kit");
            string path = Path.Combine(f.Kit, "setup", "windows-downloads.json");
            string manifest = File.ReadAllText(path); File.WriteAllText(path, manifest.Replace("https://github.com", "http://github.com")); Reject(() => f.Runtime(), "non-HTTPS metadata rejected"); File.WriteAllText(path, manifest.Replace("github.com/adoptium", "example.com/adoptium")); Reject(() => f.Runtime(), "unofficial URL rejected");
            File.WriteAllText(path,manifest.Replace("github.com/git-for-windows", "example.com/git-for-windows")); Reject(()=>f.Runtime(),"Git origin lookalike rejected");
            File.WriteAllText(path,manifest.Replace("nodejs.org/dist","nodejs.org.evil.test/dist")); Reject(()=>f.Runtime(),"Node origin lookalike rejected");
            File.WriteAllText(path,manifest.Replace("node-v22.23.4-win-x64.zip","node-v22.23.4-win-arm64.zip")); Reject(()=>f.Runtime(),"wrong Node platform rejected");
        }
        using (var f = new Fixture(parent))
        {
            f.Host.BrokenDownload = true; Reject(f.Prepare, "wrong-size download rejected");
            Assert(!Directory.EnumerateDirectories(Path.Combine(f.Data, "runtime")).Any(), "failed download staging removed");
            f.Host.BrokenDownload = false; byte[] original = f.Host.Jdk; f.Host.Jdk = (byte[])original.Clone(); f.Host.Jdk[0] ^= 1;
            Reject(f.Prepare, "same-size checksum mismatch rejected");
            Assert(!Directory.EnumerateDirectories(Path.Combine(f.Data, "runtime")).Any(), "checksum failure leaves no published runtime");
        }
        using (var f = new Fixture(parent))
        {
            f.Host.CancelDownload = true; Cancelled(f.Prepare, "download cancellation propagates");
            Assert(!Directory.EnumerateDirectories(Path.Combine(f.Data, "runtime")).Any(), "cancelled partial download removed");
            using (var cancelled = new CancellationTokenSource()) { cancelled.Cancel(); Cancelled(() => f.Runtime().Prepare(null, cancelled.Token).GetAwaiter().GetResult(), "pre-cancelled preparation"); Assert(f.Host.Downloads == 1, "pre-cancel starts no network work"); }
        }
        using (var f = new Fixture(parent)) { f.Host.JavaVersion = "17.0.1"; Reject(f.Prepare, "wrong private Java version refused"); }
        using (var f = new Fixture(parent)) { f.Host.Timeout = true; Reject(f.Prepare, "bounded process timeout fails preparation"); }
        using (var f = new Fixture(parent)) { f.Host.RejectInstall = true; Reject(f.Prepare, "install exit success alone never means ready"); Assert(f.Host.Launched == null, "unverified setup never launches"); }
        using (var f = new Fixture(parent))
        {
            Directory.CreateDirectory(f.Data);
            using (var held = new FileStream(Path.Combine(f.Data, ".setup-lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None)) Reject(f.Prepare, "concurrent preparation refused");
        }
        if (Path.DirectorySeparatorChar != '\\')
        {
            using (var f = new Fixture(parent))
            {
                string target = Path.Combine(f.Root, "real"); Directory.CreateDirectory(target); Assert(symlink(target, f.Data) == 0, "test creates private-folder symlink");
                Reject(() => f.Runtime(), "reparse private root rejected"); File.Delete(f.Data);
            }
        }
    }
    private static void TestArchives(string parent)
    {
        int index = 0;
        foreach (string name in new[] { "../escape", "/absolute", "C:/absolute", "folder/file:stream", "folder\\escape", "folder/../escape", "NUL.txt", "aux", "folder/space ", "folder/trailing.", "folder//empty", "folder/./dot" })
            ArchiveReject(parent, Zip(name, "no"), "unsafe archive path " + index++);
        ArchiveReject(parent, Zip("same", "a", "SAME", "b"), "case-insensitive duplicate");
        ArchiveReject(parent, Zip("file", "a", "file/child", "b"), "file-parent overlap");
        ArchiveReject(parent, MutateCentral(Zip("link", "target"), 38, 0xa1ff0000U), "Unix symbolic link");
        ArchiveReject(parent, MutateCentral(Zip("link", "target"), 38, 0x400U), "Windows reparse entry");
        ArchiveReject(parent, MutateCentral(Zip("oversize", "tiny"), 24, 0x50000000U), "per-file expansion limit");
        string folder = Path.Combine(parent, "archive-cancel"); Directory.CreateDirectory(folder); string archive = Path.Combine(folder, "safe.zip"); File.WriteAllBytes(archive, Zip("okay", "okay"));
        using (var cancellation = new CancellationTokenSource()) { cancellation.Cancel(); Cancelled(() => WindowsRuntimeArchive.Extract(archive, Path.Combine(folder, "out"), cancellation.Token), "archive extraction cancellation"); }
        if (Path.DirectorySeparatorChar != '\\')
        {
            string target = Path.Combine(folder, "real"); Directory.CreateDirectory(target); string linked = Path.Combine(folder, "linked"); Assert(symlink(target, linked) == 0, "test creates extraction symlink");
            Reject(() => WindowsRuntimeArchive.Extract(archive, linked, CancellationToken.None), "linked extraction root refused"); Assert(!File.Exists(Path.Combine(target, "okay")), "linked destination untouched"); File.Delete(linked);
        }
    }
    private static byte[] MutateCentral(byte[] bytes, int offset, uint value)
    {
        for (int index = 0; index < bytes.Length - 46; index++)
            if (bytes[index] == 0x50 && bytes[index + 1] == 0x4b && bytes[index + 2] == 1 && bytes[index + 3] == 2)
            { Array.Copy(BitConverter.GetBytes(value), 0, bytes, index + offset, 4); return bytes; }
        throw new Exception("ZIP fixture missing central record");
    }
    private static void ArchiveReject(string parent, byte[] bytes, string name)
    {
        string folder = Path.Combine(parent, "archive-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(folder); string archive = Path.Combine(folder, "fixture.zip"); File.WriteAllBytes(archive, bytes);
        Reject(() => WindowsRuntimeArchive.Extract(archive, Path.Combine(folder, "out"), CancellationToken.None), name);
        Assert(!Directory.Exists(Path.Combine(folder, "out")) || !Directory.EnumerateFileSystemEntries(Path.Combine(folder, "out")).Any(), "archive rejected before writing entries: " + name);
    }
}
