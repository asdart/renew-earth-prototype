"use client";
import dynamic from "next/dynamic";

/**
 * The design-system bundle needs `window`, so the page renders on the client only.
 * Once this moves into the real app (with packages/ui imports), drop this wrapper
 * and render MissionAdminPage directly.
 */
export const MissionAdmin = dynamic(() => import("./mission-admin-page"), {
  ssr: false,
  loading: () => <div className="min-h-screen" aria-busy="true" />,
});
