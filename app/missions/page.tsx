import type { Metadata } from "next";
import { MissionAdmin } from "@/components/missions/mission-admin";

export const metadata: Metadata = {
  title: "Missions · Ornithology House Daria · Renew",
};

export default function MissionsPage() {
  return <MissionAdmin />;
}
