import { cookies } from "next/headers";
import { HubFrame } from "@/components/HubFrame";
import { hubWelcomeCookie } from "@/lib/hub-welcome";
import Hub from "./hub/page";

export const metadata = { title: { absolute: "Learn to build from zero | Zero Hub" } };
export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: Parameters<typeof Hub>[0]) {
  const firstVisit = (await cookies()).get(hubWelcomeCookie)?.value !== "1";
  return <HubFrame firstVisit={firstVisit}><Hub searchParams={searchParams} /></HubFrame>;
}
