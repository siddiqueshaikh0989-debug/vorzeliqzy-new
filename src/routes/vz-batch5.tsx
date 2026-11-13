import { createFileRoute } from "@tanstack/react-router";
import { VzBatch5Panel } from "@/components/vz/VzBatch5Panel";

export const Route = createFileRoute("/vz-batch5")({
  head: () => ({
    meta: [
      { title: "VZ Collaboration & Quality — Batch 5 — Vorzeliqzy" },
      {
        name: "description",
        content: "Studio collaboration, version control and automated animation quality assurance (S1601–S1700) on the open animation project.",
      },
    ],
  }),
  component: VzBatch5Route,
});

function VzBatch5Route() {
  return (
    <div className="h-[100dvh] overflow-hidden bg-[#06030d]">
      <VzBatch5Panel />
    </div>
  );
}
