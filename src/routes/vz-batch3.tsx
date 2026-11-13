import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { VzBatch3Panel } from "@/components/vz/VzBatch3Panel";

export const Route = createFileRoute("/vz-batch3")({
  head: () => ({
    meta: [
      { title: "VZ Compositing, Roto & Sound — Vorzeliqzy" },
      {
        name: "description",
        content:
          "Node compositing, rotoscoping, camera tracking and sound production tools over the current animation project.",
      },
    ],
  }),
  component: VzBatch3Route,
});

function VzBatch3Route() {
  return (
    <AppShell>
      <VzBatch3Panel />
    </AppShell>
  );
}
