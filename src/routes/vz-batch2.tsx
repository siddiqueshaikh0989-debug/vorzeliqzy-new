import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { VzBatch2Panel } from "@/components/vz/VzBatch2Panel";

export const Route = createFileRoute("/vz-batch2")({
  head: () => ({
    meta: [
      { title: "VZ Production Director — Vorzeliqzy" },
      {
        name: "description",
        content: "AI anime production director, motion capture maths and facial animation workspaces.",
      },
    ],
  }),
  component: VzBatch2Route,
});

function VzBatch2Route() {
  return (
    <AppShell>
      <VzBatch2Panel />
    </AppShell>
  );
}
