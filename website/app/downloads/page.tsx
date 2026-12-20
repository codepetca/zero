import Link from "next/link";
import { AppleIcon, DOWNLOAD_LICENSE_NOTE, WINDOWS_STORE_LISTING, WindowsIcon } from "@/components/Downloads";
import { Icon } from "@/components/Icon";
import home from "@/content/home.json";
import { downloadableInstaller, downloadableKit, localDownloadsEnabled, macDownloadHref } from "@/lib/release";
import { windowsPortablePilotHref } from "@/lib/windows-portable-pilot.mjs";
import { windowsPortableBundleHref } from "@/lib/windows-portable-bundle.mjs";
import { windowsPortableUpgrade } from "@/lib/windows-portable-upgrade.mjs";
import upgradeManifest from "../../../release/windows-portable-upgrade.json";
import updater from "../../../release/windows-updater.json";
import bundle from "../../../release/windows-portable-bundle.json";
import pilot from "../../../release/windows-portable-pilot.json";
import { LearnTheme } from "../learn/LearnTheme";
import styles from "./downloads.module.css";
import "../../.generated/learn-theme.css";
import "../learn/learn.css";

export const metadata = {
  title: { absolute: "Get Zero | Zero Hub" },
  description: "Get Zero for Mac Silicon or Windows and learn about the portable Windows school pilot.",
};
export const dynamic = "force-dynamic";

const available = downloadableKit();
const bundleDownload = windowsPortableBundleHref(bundle, available?.publication.status === "published" ? available : undefined);
const sizeMB = (size: number) => `${(size / 1_000_000).toFixed(1)} MB`;
const upgrade = windowsPortableUpgrade(upgradeManifest, updater);
const pilotDownload = windowsPortablePilotHref(pilot);

export default function DownloadsPage() {
  const macInstaller = downloadableInstaller();
  const mac = macDownloadHref();

  return (
    <LearnTheme active="Downloads">
      <main id="page-content" tabIndex={-1} className={styles.downloads}>
        <Link className={styles.back} href="/"><Icon name="arrow-left" />Back to home</Link>
        <div className={styles.intro}>
          <h1>Get Zero</h1>
          <p className={styles.description}>{home.description}</p>
          <p>Choose the version for your computer.</p>
        </div>
        <div className={styles.options} id="downloads">
          <section className={styles.row} aria-labelledby="download-mac">
            <span className={styles.platformIcon}><AppleIcon /></span>
            <div className={styles.platform}>
              <h2 id="download-mac">Mac</h2>
              <p>Apple Silicon{macInstaller && ` · macOS ${macInstaller.asset.minimumOS.replace(/\.0$/, "")} or later`}</p>
            </div>
            {mac ? <a className={styles.action} href={mac}>
              <Icon name="download" />Download for Mac{macInstaller?.publication.status === "local" && " (local preview)"}
            </a> : <p className={styles.unavailable}>The Mac installer is unavailable.</p>}
          </section>
          <section className={styles.row} aria-labelledby="download-windows">
            <span className={styles.platformIcon}><WindowsIcon /></span>
            <div className={styles.platform}>
              <h2 id="download-windows">Windows</h2>
              <p>Windows 10 (build 19041) or later · x64</p>
            </div>
            <a className={styles.action} href={WINDOWS_STORE_LISTING}>Open Microsoft Store<Icon name="arrow-up-right" /></a>
          </section>
          <section className={styles.row} id="windows-portable" aria-labelledby="download-portable">
            <span className={styles.platformIcon}><Icon name="package" /></span>
            <div className={styles.platform}>
              <h2 id="download-portable">Windows Portable</h2>
              <p>Unsigned school pilot · Windows x64</p>
              <p><a href={upgrade.url}>Upgrade from Complete 0.5.106 ({sizeMB(upgrade.size)})</a></p>
            </div>
            <a className={styles.action} href={bundleDownload}><Icon name="download" />Download complete ZIP</a>
            <details className={styles.portable}>
              <summary>Portable setup and other options</summary>
              <p>Already using Complete 0.5.106? Close Zero and open <code>Zero-Portable-Upgrade.exe</code> once. If asked, choose your usual <code>Zero.exe</code>. Keep opening it unless Zero shows you a new shortcut or location. You don’t need to move the tools folder.</p>
              <p>Versions 0.5.107 and 0.5.108 already check for updates in private, writable folders. For shared or read-only copies of 0.5.106 through 0.5.108, the upgrader can create a personal copy using about 1.3 GB of space. Reopen Zero to use a downloaded update.</p>
              <p>The complete ZIP includes VSCodium and tools ({sizeMB(bundle.asset.size)}). Extract it to an approved folder and open Zero.exe.</p>
              <p>The unsigned pilot may be blocked by school policy. The first project build needs internet access.</p>
              {pilotDownload ? <>
                <p><a href={pilotDownload}>Small setup ZIP for school IT ({sizeMB(pilot.asset.size)})</a></p>
                <p>Extract the small ZIP and run <code>Stage-Tools.ps1</code> to download the tools before copying the folder.</p>
              </> : localDownloadsEnabled() ? (
                <p><a href="/download/windows-portable">Download unsigned pilot ZIP (local preview)</a></p>
              ) : <p>The small setup ZIP is currently in private testing.</p>}
              <p><Link href="/teachers/pilot#portable-windows">School pilot setup guide</Link></p>
            </details>
          </section>
        </div>
        <p className={styles.license}>{DOWNLOAD_LICENSE_NOTE}</p>
      </main>
    </LearnTheme>
  );
}
