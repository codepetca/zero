using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
namespace ZeroSetup {
internal static class PortableUpdaterHarness {
    static int checks;
    static void Assert(bool value, string message) { checks++; if (!value) throw new Exception(message); }
    static void Reject(Action action, string message) { bool rejected = false; try { action(); } catch { rejected = true; } Assert(rejected, message); }
    static JObject Descriptor(string root) { return new JObject { ["channel"] = PortableUpdates.Channel, ["version"] = "0.5.107", ["components"] = new JArray(PortableUpdates.Names.Select(name => new JObject { ["name"] = name, ["size"] = 1, ["sha256"] = new string('a',64), ["tree"] = PortableUpdates.Tree(root,name,CancellationToken.None) })) }; }
    static byte[] Seal(JObject descriptor, RSA rsa) { byte[] payload = Encoding.UTF8.GetBytes(descriptor.ToString()); return Encoding.UTF8.GetBytes(new JObject { ["payload"] = Convert.ToBase64String(payload), ["signature"] = Convert.ToBase64String(rsa.SignData(payload, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1)) }.ToString()); }
    static string Snapshot(string versions, string version, RSA rsa, bool healthy) {
        string root = Path.Combine(versions, version);
        Directory.CreateDirectory(root);
        File.WriteAllText(Path.Combine(root, "Zero.exe"), "launcher " + version);
        foreach (string name in PortableUpdates.Names.Skip(1)) {
            string file = name == "java" ? Path.Combine(root, "tools", "java.vsix") : Path.Combine(root, "tools", name, "tool.exe");
            Directory.CreateDirectory(Path.GetDirectoryName(file));
            File.WriteAllText(file, name);
        }
        JObject descriptor = Descriptor(root);
        descriptor["version"] = version;
        File.WriteAllBytes(Path.Combine(root, ".update-envelope.json"), Seal(descriptor, rsa));
        if (healthy) File.WriteAllText(Path.Combine(root, ".launch-healthy"), "");
        return root;
    }
    static void Retention(string root, RSA rsa, string key) {
        string versions = Path.Combine(root, "retention", "versions");
        Directory.CreateDirectory(versions);
        string old = Snapshot(versions, "0.5.101", rsa, true);
        string failed = Snapshot(versions, "0.5.103", rsa, false);
        File.WriteAllText(Path.Combine(failed, ".launch-pending"), "");
        string rollback = Snapshot(versions, "0.5.102", rsa, true);
        string current = Snapshot(versions, "0.5.104", rsa, false);
        string newer = Snapshot(versions, "0.5.105", rsa, false);
        string unknown = Snapshot(versions, "0.5.100", rsa, true);
        Directory.CreateDirectory(Path.Combine(unknown, "student-project"));
        File.WriteAllText(Path.Combine(unknown, "student-project", "Main.java"), "student work");
        string untrusted = Snapshot(versions, "0.5.99", rsa, true);
        File.WriteAllText(Path.Combine(untrusted, ".update-envelope.json"), "untrusted");
        PortableUpdates.Prune(versions, new Version(0, 5, 104), key, CancellationToken.None);
        Assert(Directory.Exists(old) && Directory.Exists(failed), "no cleanup before successful launch");
        File.WriteAllText(Path.Combine(current, ".launch-healthy"), "unexpected");
        PortableUpdates.Prune(versions, new Version(0, 5, 104), key, CancellationToken.None);
        Assert(Directory.Exists(old), "invalid health marker does not authorize cleanup");
        File.WriteAllText(Path.Combine(current, ".launch-healthy"), "");
        using (var cancelled = new CancellationTokenSource()) {
            cancelled.Cancel();
            try { PortableUpdates.Prune(versions, new Version(0, 5, 104), key, cancelled.Token); }
            catch (OperationCanceledException) { }
        }
        Assert(Directory.Exists(old) && Directory.Exists(failed), "cancellation leaves snapshots intact");
        PortableUpdates.Prune(versions, new Version(0, 5, 104), key, CancellationToken.None);
        Assert(Directory.Exists(current) && Directory.Exists(newer), "keep current and newer");
        Assert(Directory.Exists(rollback), "keep newest healthy rollback");
        Assert(!Directory.Exists(old) && !Directory.Exists(failed), "remove redundant signed older snapshots");
        Assert(File.ReadAllText(Path.Combine(unknown, "student-project", "Main.java")) == "student work", "unknown student files preserved");
        Assert(Directory.Exists(untrusted), "untrusted snapshot preserved");
        PortableUpdates.BeginLaunch(current);
        Assert(!File.Exists(Path.Combine(current, ".launch-healthy")) &&
            File.Exists(Path.Combine(current, ".launch-pending")), "an interrupted repeat launch falls back on reopen");
        PortableUpdates.BeginLaunch(current);
        Assert(File.Exists(Path.Combine(current, ".launch-pending")), "retry remains pending until editor opens");
        Assert(File.ReadAllText(Path.Combine(root, "Zero.exe")) == "test launcher", "original launcher preserved");
    }
    [System.Runtime.InteropServices.DllImport("kernel32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
    static extern bool CreateHardLink(string name, string existing, IntPtr security);
    static void Recovery(string root, RSA rsa, string key) {
        bool windows = Path.DirectorySeparatorChar == '\\';
        foreach (int code in new[] { 0, 1 }) {
            var info = new System.Diagnostics.ProcessStartInfo(windows ? "cmd.exe" : "/bin/sh",
                windows ? "/d /c exit " + code : "-c \"exit " + code + "\"") { UseShellExecute = false };
            using (var child = System.Diagnostics.Process.Start(info)) {
                if (code != 0) Reject(() => PortableUpdates.ConfirmEditor(child), "early editor failure cannot authorize cleanup");
                else { PortableUpdates.ConfirmEditor(child); Assert(child.ExitCode == 0, "successful singleton handoff"); }
            }
        }
        string versions = Path.Combine(root, "retry", "versions");
        string active = Snapshot(versions, "0.5.109", rsa, true);
        string rollback = Snapshot(versions, "0.5.108", rsa, true);
        string old = Snapshot(versions, "0.5.107", rsa, true);
        var cancel = PortableUpdates.BeginLaunch(active);
        cancel();
        Assert(File.Exists(Path.Combine(active, ".launch-healthy")) && !File.Exists(Path.Combine(active, ".launch-pending")), "user cancellation restores previous health");
        string partial = Path.Combine(versions, ".stage-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(partial);
        File.WriteAllText(Path.Combine(partial, "unfinished"), "cache");
        string other = Path.Combine(versions, ".stage-student");
        Directory.CreateDirectory(other);
        PortableUpdates.ResumeCleanup(versions);
        Assert(!Directory.Exists(partial) && Directory.Exists(other), "only updater staging is resumed");
        if (windows) {
            string running = Path.Combine(active, "tools", "node", "tool.exe");
            string alias = Path.Combine(old, "tools", "node", "tool.exe");
            File.Delete(alias);
            Assert(CreateHardLink(alias, running, IntPtr.Zero), "shared NTFS test file");
            using (File.Open(running, FileMode.Open, FileAccess.Read, FileShare.Read)) {
                PortableUpdates.Prune(versions, new Version(0,5,109), key, CancellationToken.None);
                Assert(!Directory.Exists(old) || File.Exists(Path.Combine(old, "Zero.exe")), "no partially retired snapshot");
            }
            PortableUpdates.ResumeCleanup(versions);
            PortableUpdates.Prune(versions, new Version(0,5,109), key, CancellationToken.None);
            Assert(!Directory.Exists(old) && !Directory.EnumerateDirectories(versions, ".stage-*").Except(new[] { other }).Any(), "retry finishes locked retirement");
            Assert(File.ReadAllText(running) == "node" && Directory.Exists(rollback), "active link and rollback preserved");
        }
    }
    static void Main() {
        string root = Path.Combine(Path.DirectorySeparatorChar == '/' && Directory.Exists("/private/tmp") ? "/private/tmp" : Path.GetTempPath(), "zero-portable-test-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(root);
        try {
            File.WriteAllText(Path.Combine(root,"Zero.exe"),"test launcher");
            foreach (string name in PortableUpdates.Names.Skip(1)) { string path = name == "java" ? Path.Combine(root,"tools","java.vsix") : Path.Combine(root,"tools",name,"tool.exe"); Directory.CreateDirectory(Path.GetDirectoryName(path)); File.WriteAllText(path,name); }
            JObject descriptor = Descriptor(root);
            using (var rsa = new RSACryptoServiceProvider(3072)) {
                byte[] envelope = Seal(descriptor,rsa); string key = rsa.ToXmlString(false);
                Assert((string)PortableUpdates.VerifyEnvelope(envelope,key)["version"] == "0.5.107","signature");
                JObject bad = (JObject)descriptor.DeepClone(); bad["channel"] = "wrong"; Reject(()=>PortableUpdates.VerifyEnvelope(Seal(bad,rsa),key),"channel");
                bad = (JObject)descriptor.DeepClone(); bad["components"][1]["name"]="app"; Reject(()=>PortableUpdates.VerifyEnvelope(Seal(bad,rsa),key),"duplicates");
                bad = (JObject)descriptor.DeepClone(); bad["version"]="../escape"; Reject(()=>PortableUpdates.VerifyEnvelope(Seal(bad,rsa),key),"version");
                var tampered = JObject.Parse(Encoding.UTF8.GetString(envelope)); tampered["payload"] = Convert.ToBase64String(Encoding.UTF8.GetBytes(descriptor.ToString()+" ")); Reject(()=>PortableUpdates.VerifyEnvelope(Encoding.UTF8.GetBytes(tampered.ToString()),key),"tamper");
                string versions = Path.Combine(root,".zero-updates","versions"); Directory.CreateDirectory(versions);
                using (var http = new HttpClient(new NoNetwork())) PortableUpdates.Prepare(root,versions,descriptor,envelope,http,CancellationToken.None).GetAwaiter().GetResult();
                string updated = Path.Combine(versions,"0.5.107"); Assert(File.Exists(Path.Combine(updated,"Zero.exe")),"prepared app");
                foreach (string name in PortableUpdates.Names) Assert(PortableUpdates.Tree(updated,name,CancellationToken.None)==(string)PortableUpdates.Component(descriptor,name)["tree"],"prepared tree "+name);
                Assert(PortableUpdates.OriginalRoot(updated)==root,"recursion root");
                Assert(PortableUpdates.Candidates(versions,new Version(0,5,106)).Single()==updated,"selection");
                string cachedTool = Path.Combine(updated, "tools", "node", "tool.exe");
                File.WriteAllText(cachedTool, "corrupt");
                Reject(() => PortableUpdates.VerifyInstallation(updated, descriptor, CancellationToken.None), "cached runtime mutation");
                Assert(File.ReadAllText(Path.Combine(root, "tools", "node", "tool.exe")) == "node", "original changed with cache");
                File.WriteAllText(cachedTool, "node");
                PortableUpdates.VerifyInstallation(updated, descriptor, CancellationToken.None);
                Retention(root, rsa, key);
                Recovery(root, rsa, key);
                for (int i=0; i<110; i++) Directory.CreateDirectory(Path.Combine(versions,"0.4."+i));
                Assert(PortableUpdates.Candidates(versions, new Version(0,0,0)).First()==updated, "latest after 100 versions");
                File.WriteAllText(Path.Combine(updated,"Zero.exe"),"corrupt"); Assert(PortableUpdates.Tree(updated,"app",CancellationToken.None)!=(string)PortableUpdates.Component(descriptor,"app")["tree"],"cache mutation detected");
            }
            Assert(!PortableUpdates.Belongs("tools/jdk/file","app"),"boundary"); Assert(!PortableUpdates.Belongs("tools/node/file","jdk"),"component boundary");
            string zip = Path.Combine(root,"bad.zip"); using(var archive=ZipFile.Open(zip,ZipArchiveMode.Create)) { using(var writer=new StreamWriter(archive.CreateEntry("../escape").Open())) writer.Write("bad"); } Reject(()=>PortableUpdates.ValidateZip(zip,"app"),"zip traversal");
            Console.WriteLine("Portable updater: "+checks+" checks passed.");
        } finally { Directory.Delete(root,true); }
    }
    sealed class NoNetwork : HttpMessageHandler { protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token) { throw new Exception("Unchanged components must not download: "+request.RequestUri); } }
}
}
