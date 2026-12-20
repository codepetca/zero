# Zero Portable for Windows

Pilot for one school desktop running x64 Windows 10 (build 19041 or later) or
Windows 11 with .NET Framework 4.8. A regular student can start it by opening
**Zero.exe** in the extracted local folder. The launcher is unsigned. School IT
can use the accompanying SHA-256 checksum and the application's normal approval
process.

## Complete ZIP

Choose **Complete ZIP** on [Downloads](https://zero.codepet.ca/downloads#windows-portable)
for the editor, Java, Git, Node.js and Java language support in one download.

1. Right-click the downloaded ZIP in File Explorer and choose **Extract All**.
   Select a short local path where the school permits applications to run.
2. Open the extracted **Zero Portable** folder and double-click **Zero.exe**.
   Windows may show its name as **Zero** and its type as **Application**.
   Keep the **tools** folder and the other files alongside it.
3. Complete **Sign in to Zero** if prompted, then follow **Test with a student
   login** below. The first Java build needs internet access.
4. In later classes, open the same **Zero.exe** from the same Windows account.
   The launcher reuses its bundled tools, installed extensions and student
   profile. New project dependencies may still download.

The complete ZIP uses VSCodium and includes its upstream notices. School
application policy still applies. If local folders or profiles are erased at
sign-out, use an approved location that persists between classes.

## Small setup ZIP

Choose **Small setup ZIP** when preparing a shared folder with Microsoft VS Code.
It includes the launcher and a script that downloads the pinned tools.

## Prepare the public ZIP

1. Extract the entire ZIP to a short path on an internet-connected staging PC.
   Use a staging folder writable only by IT.
2. In the extracted **Zero Portable** folder, open Windows PowerShell and run
   `.\Stage-Tools.ps1`. It downloads and verifies the pinned VS Code, Temurin JDK,
   Node.js, MinGit, and universal Java extension from their vendors. If IT has
   already downloaded the exact files listed in `BUILD.json` and the staging
   script, use `.\Stage-Tools.ps1 -DownloadDirectory 'C:\Downloads\Zero tools'`.
3. Have school IT approve the unsigned launcher and copy the complete staged
   folder to the approved local path. Give students read and execute access
   and keep the folder writable only by the people who manage the deployment.
   Allow about 2 GB for the staged folder and additional space during staging.

## Prepare the private ZIP

1. Extract the entire pilot ZIP to a short path on a staging Windows PC.
2. In the extracted **Zero Portable** folder, run **Stage-VSCode.ps1** using
   Windows PowerShell with `.\Stage-VSCode.ps1`. This fetches the pinned official VS Code ZIP from
   Microsoft, checks its SHA-256, and adds it to `tools\vscode`. For a previously
   downloaded copy of that exact archive, use
   `.\Stage-VSCode.ps1 -EditorZip 'C:\Downloads\VSCode-win32-x64-1.142.0.zip'`.
   `BUILD.json` has the direct Microsoft URL, version, and hash.
3. Have school IT copy the complete staged **Zero Portable** folder to the
   approved local path, with students granted read and execute access. Keep
   the folder writable only by the people who manage the deployment. Allow
   about 2 GB for the staged folder. Keep all the subfolders together.

If Windows PowerShell scripts are restricted on the staging PC, IT can verify
the official VS Code ZIP against `BUILD.json`, extract it so that
`tools\vscode\Code.exe` exists, and save the lowercase SHA-256 as plain ASCII
text in `tools\vscode\.zero-asset.sha256`. The VS Code ZIP should have no
`data` folder beside `Code.exe`. The Zero launcher supplies each Windows login
with separate settings, extensions, and sign-in state.

The folder contains the Zero launcher, Temurin JDK, Node.js, MinGit, and
universal Java editor extension. Obtain VS Code from Microsoft.
[VS Code Windows ZIP](https://code.visualstudio.com/docs/setup/portable)
· [Microsoft VS Code license](https://code.visualstudio.com/license)

## Test with a student login

1. Sign in to Windows as a regular student. Open **Zero.exe**. Wait for the
   editor. On the first launch, complete **Sign in to Zero** in the browser
   using a school-approved test GitHub account. The pilot keeps the regular
   Zero sign-in requirement for running projects.
2. Use **Zero: Troubleshooting → Test installation** from the Command Palette.
   If asked, trust only the Zero starter project you recognize. Choose **Run test**
   and confirm the JavaFX window opens. Choose **Stop** and run it a
   second time. The first build needs access to Maven Central for Maven and
   JavaFX.
3. Close the editor and open **Zero.exe** again. Confirm the isolated editor
   reopens and can run the starter again. If a second test account is
   available, confirm it opens without the first user's saved projects or
   GitHub session.
4. To test the full classroom flow, finish connecting GitHub if Zero asks.
   Create a project, run it, and test uploading and publishing to GitHub Pages
   with a disposable repository.

Student settings and extensions live in `%LOCALAPPDATA%\ZeroPortableData`.
The installation test uses the writable starter in
`%USERPROFILE%\Zero Portable`. Save new projects in
your usual approved workspace.

## Updating Portable

Starting with 0.5.107, the Complete ZIP checks for signed updates in the
background on supported private, writable local installations. Close Zero
and start the original **Zero.exe** again to use a prepared update.
Keep the original folder, including **tools**, in place. A regular update
downloads the app only. Java, Git, Node.js, VSCodium and Java language
support download separately when their contents change.
The first update needs room for a second copy of the tools. Later versions
can share unchanged cached files on supported disks. Starting with 0.5.109, Zero keeps the
newest older cached version that opened successfully and still passes its
signature and file checks. Your original installation stays in place as
an offline fallback. If no older cached version has passed those checks,
Zero leaves the cache alone.

If an update fails to open or exits with an error during startup, close
Zero and reopen your usual **Zero.exe**. Zero skips the failed update
and tries a verified earlier version. This also works after an interrupted
launch. Cancelling setup preserves the previous launch status.

After the updated editor starts, Zero checks older cached versions in
the background. It leaves newer downloads and folders with unexpected
files alone. Locked files may take another launch to clear. Keep projects
outside the app folder. Cleanup is limited to Zero’s update cache.

For managed deployments, keep the installation read-only or place an empty
file named **DisableUpdates** beside the original **Zero.exe**. The small
setup ZIP remains IT-managed. IT can replace a staged folder with a tested
copy. Follow school application rules and keep projects outside the app
folder. Older launchers need a one-time upgrade to get automatic updates.

### Moving from Complete 0.5.106

Close Zero and [open the Windows Portable upgrader](https://github.com/codepetca/zero/releases/download/windows-portable-upgrade-v1/Zero-Portable-Upgrade.exe)
once as a regular user. It looks for the copy beside it or the last one
you opened. Select your usual **Zero.exe** if asked. You can leave the
tools folder in place. This works with Complete 0.5.106 through 0.5.108.

A clean, private, writable copy keeps its location and saves the old app
in a backup folder. Keep opening **Zero.exe**. For shared or read-only
copies and some older caches, the upgrader leaves the original alone and
copies verified tools into a personal folder (about 1.3 GB). Use the new
**Zero Portable** shortcut or the location shown when it opens. Each
student using a shared copy needs to run the upgrader once.

Windows policy must allow these unsigned apps. **DisableUpdates** blocks
migration. If a file is missing or changed, use a clean Complete ZIP.
The Microsoft Store app and IT setup ZIP have separate update paths.

As a manual fallback for an unchanged personal copy of Complete 0.5.106,
[download the 0.5.108 app ZIP](https://github.com/codepetca/zero/releases/download/windows-portable-update-v0.5.108/Zero-0.5.108-app.zip)
and choose **Extract All** into a new, short local folder. Copy your old
**tools** folder beside the new **Zero.exe**. Open the new **Zero.exe**
for future launches. Keep the original folder until you have
verified that the new copy works. If you already use Complete 0.5.107,
reopen Zero after the background update finishes. If VSCodium wrote
cache files into the old tools, Zero may download VSCodium once.
For earlier versions, use the Complete ZIP once. Follow your school's instructions on managed devices.

## Troubleshooting

If something is blocked, record whether it happened while starting Zero,
opening the editor, running Java, or signing in. Use **Details** in the launcher
or the **Run App** task terminal to get the error. The school may apply separate
rules to the launcher's DLLs, executables in subfolders, the project
`mvnw.cmd` and Windows PowerShell, and JavaFX DLLs loaded from a user cache.
The browser build also runs the project's JavaScript builder in a temporary
folder. App and network policy must permit the workflow on the target account.
[Microsoft AppLocker rule collections](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/applocker/working-with-applocker-rules)

## Rebuild the local pilot

Build and verify a new local kit with `npm run package` and `npm run verify:kit`.
Put the pinned vendor archives from `setup/windows-downloads.json` in a
download folder as `jdk.zip`, `git.zip`, and `node.zip`. Save the pinned
universal Java VSIX from the [Portable pin](../native-installer/windows/portable-java.json)
as `java.vsix` in the same folder. This version starts the language server on
the bundled Java 21 JDK. Run
`node scripts/build-windows-portable.mjs DOWNLOAD_DIRECTORY NEW_OUTPUT_DIRECTORY`
with .NET SDK and Python 3.11+ available. The output contains the measured ZIP
and its checksum. The build uses locked dependencies and includes the exact
verified kit in the Windows launcher.


## Build a bundled pilot candidate

The VSCodium candidate includes the editor and all five runtime components.
Students extract the ZIP to an allowed local folder and open **Zero.exe**.
The candidate uses the existing isolated Portable profile and needs network
access for Zero sign-in and the first Java build.

For later classes, keep the extracted folder on the computer and open the same
**Zero.exe** from the same Windows account. The launcher reuses its bundled
tools and the student's editor profile. New project dependencies may still
need to download. If the school resets the device or user profile at sign-out,
use a school-approved location and profile that persist between classes.

From a clean checkout, build and verify the kit and obtain the same pinned
`jdk.zip`, `git.zip`, `node.zip` and `java.vsix` used for the local pilot.
Add `vscodium.zip` from the exact release in
`native-installer/windows/portable-editor.json`. Then run:

```sh
node scripts/build-windows-portable.mjs --bundled DOWNLOAD_DIRECTORY NEW_OUTPUT_DIRECTORY
```

This produces a ZIP, measured candidate manifest and SHA-256 checksum. Before
public promotion, verify its public source companion and notices alongside the
binary assets.
Verify launch, account isolation, sign-in, JavaFX run and reopen under a
standard Windows account, then repeat the trial under the target school policy.
