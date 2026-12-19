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
