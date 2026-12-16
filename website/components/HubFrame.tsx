import { Suspense, type ReactNode } from "react";
import { HubWorkspace } from "./HubWorkspace";
import { listingsEnabled } from "@/lib/hub-listings-store.mjs";
import { jamsNavigationAvailable, jamsPreviewAvailable } from "@/lib/jams-visibility.mjs";
import "../.generated/learn-theme.css";
import "../app/learn/learn.css";

export function HubFrame({ children, firstVisit = false }: { children: ReactNode; firstVisit?: boolean }) {
  return <Suspense fallback={null}>
    <HubWorkspace showListings={listingsEnabled()} showJams={jamsNavigationAvailable()}
      jamRoutesAvailable={jamsPreviewAvailable()} firstVisit={firstVisit}>{children}</HubWorkspace>
  </Suspense>;
}
