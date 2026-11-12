import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { VzStudioPanel } from "../components/vz/VzStudioPanel";

export const Route = createFileRoute("/vz-studio")({
  head: () => ({
    meta: [
      { title: "VZ Studio — Vorzeliqzy" },
      { name: "description", content: "Rigging, 2D drawing, 3D modelling, UV and retopology tools." },
    ],
  }),
  component: VzStudioRoute,
});

function VzStudioRoute() {
  return (
    <AppShell>
      <VzStudioPanel />
    </AppShell>
  );
}
