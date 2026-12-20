using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;

namespace ZeroSetup {
    // Test executable only. Production signatures, component validation, staging
    // and cached handoff code are linked; the hosted administrator eligibility
    // check alone is replaced by an explicit test-only private-folder fixture.
    internal static class PortableTrialHarness {
        private sealed class Assets : HttpMessageHandler {
            internal readonly List<string> Requests = new List<string>();
            internal string Directory; internal bool Offline;
            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellation) {
                string filename = Path.GetFileName(request.RequestUri.AbsolutePath);
                Requests.Add(filename);
                if (Offline) throw new HttpRequestException("Simulated offline transport");
                string expected = "https://github.com/codepetca/zero/releases/download/windows-portable-update-v" + version + "/Zero-" + version + "-app.zip";
                if (request.RequestUri.AbsoluteUri != expected) throw new IOException("Unexpected component request: " + request.RequestUri);
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StreamContent(File.OpenRead(Path.Combine(Directory, filename))) });
            }
        }
        private static string version;
        private static void Require(bool condition, string message) { if (!condition) throw new Exception(message); }
        private static int Main(string[] args) {
            try { Run(args).GetAwaiter().GetResult(); return 0; }
            catch (Exception error) { Console.Error.WriteLine(error); return 1; }
        }
        private static async Task Run(string[] args) {
            if (args.Length == 1 && args[0] == "--fallback") {
                Require(!PortableUpdates.TryLaunchCached(new string[0]), "Interrupted update was selected.");
                return;
            }
            if (args.Length == 1 && args[0] == "--reopen") {
                Require(PortableUpdates.TryLaunchCached(new string[0]), "Original handoff rejected the previously launched cached files.");
                return;
            }
            Require(args.Length == 4 && args[0] == "--trial", "Usage: --trial ROOT UPDATE_DIRECTORY RESULT_JSON");
            string root = Path.GetFullPath(args[1]), updates = Path.GetFullPath(args[2]);
            Require(String.Equals(root.TrimEnd('\\'), AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase), "Run the test host from the original Portable root.");
            byte[] envelope = File.ReadAllBytes(Path.Combine(updates, "stable.json"));
            string key;
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("PortableUpdater.json"))
            using (var reader = new StreamReader(stream)) key = (string)JObject.Parse(reader.ReadToEnd())["publicKeyXml"];
            JObject descriptor = PortableUpdates.VerifyEnvelope(envelope, key);
            version = (string)descriptor["version"];
            Require(new Version(version) > new Version(0,5,107), "Expected newer release.");
            string versions = Path.Combine(root, ".zero-updates", "versions"); Directory.CreateDirectory(versions);
            string initialLauncher = WindowsRuntimeArchive.Hash(Path.Combine(root,"Zero.exe"));
            // Presence of this compiled older host makes the original app tree
            // differ, while every tool remains the exact sealed original byte.
            PortableUpdates.StartBackground();
            await PortableUpdates.BackgroundTask;
            Console.WriteLine("Network requests: " + String.Join(" ", PortableUpdates.Observed));
            Require(PortableUpdates.Observed.First() == PortableUpdates.Feed, "Expected production feed.");
            var fetched = PortableUpdates.Observed.Skip(1).Select(url => Path.GetFileName(new Uri(url).AbsolutePath)).ToArray();
            string target = Path.Combine(versions, version);
            Require(File.ReadAllBytes(Path.Combine(target,".update-envelope.json")).SequenceEqual(envelope), "Site did not supply exact public package descriptor.");
            Require(fetched.SequenceEqual(new[]{"Zero-" + version + "-app.zip"}), "Only app ZIP may be requested.");
            foreach (string name in PortableUpdates.Names) Require(PortableUpdates.Tree(target,name,CancellationToken.None) == (string)PortableUpdates.Component(descriptor,name)["tree"], "Target tree differs: " + name);
            // Failed download must remove staging and preserve the original and
            // previous complete candidate. It cannot activate partial output.
            string failureVersions = Path.Combine(root,".zero-updates","offline-trial"); Directory.CreateDirectory(failureVersions);
            bool failed = false;
            using (var offline = new HttpClient(new Assets { Directory = updates, Offline = true })) {
                try { await PortableUpdates.Prepare(root,failureVersions,descriptor,envelope,offline,CancellationToken.None); }
                catch (HttpRequestException) { failed = true; }
            }
            Require(failed && !Directory.EnumerateFileSystemEntries(failureVersions).Any(), "Offline failure left partial output.");
            Require(initialLauncher == WindowsRuntimeArchive.Hash(Path.Combine(root,"Zero.exe")), "Original launcher changed.");
            Require(Directory.Exists(target), "Rollback lost complete candidate.");
            Require(PortableUpdates.OriginalRoot(target) == root, "Cached host root recursion guard failed.");
            string disable = Path.Combine(root,"DisableUpdates"); File.WriteAllText(disable,"");
            Require(!PortableUpdates.TryLaunchCached(new string[0]), "DisableUpdates did not prevent handoff.");
            File.Delete(disable);
            string pending = Path.Combine(target, ".launch-pending");
            File.WriteAllText(pending, "");
            Require(!PortableUpdates.TryLaunchCached(new string[0]), "An interrupted first launch must fall back to the original.");
            File.Delete(pending);
            string node = Path.Combine(target, "tools", "node", "node.exe");
            string originalNode = Path.Combine(root, "tools", "node", "node.exe");
            string originalHash = WindowsRuntimeArchive.Hash(originalNode);
            File.WriteAllText(node, "damaged");
            Require(WindowsRuntimeArchive.Hash(originalNode) == originalHash, "Cache aliases the original.");
            Require(!PortableUpdates.TryLaunchCached(new string[0]), "A damaged runtime must block handoff.");
            File.Copy(originalNode, node, true);
            Require(PortableUpdates.TryLaunchCached(new string[0]), "Verified cached handoff failed.");
            File.WriteAllText(args[3],new JObject {
                ["status"]="passed", ["updatedRoot"]=target, ["fromVersion"]="0.5.108", ["toVersion"]=version,
                ["requestedAssets"]=new JArray(fetched), ["disableUpdatesPassed"]=true,
                ["rollbackPassed"]=true, ["recursionGuardPassed"]=true, ["handoffStarted"]=true,
                ["offlineTransportFixturePassed"]=true, ["eligibility"]="test-only private-user fixture; hosted administrator policy not exercised"
            }.ToString());
        }
    }
}
