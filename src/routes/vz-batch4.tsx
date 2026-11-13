import { createFileRoute } from "@tanstack/react-router";
import { VzBatch4Panel } from "@/components/vz/VzBatch4Panel";

export const Route = createFileRoute("/vz-batch4")({
  head: () => ({
    meta: [
      { title: "VZ Film & Render — Batch 4 — Vorzeliqzy" },
      {
        name: "description",
        content: "Film editing, render queue and industry pipeline tools (S1451–S1600) on the open animation project.",
      },
    ],
  }),
  component: VzBatch4Route,
});

function VzBatch4Route() {
  return (
    <div className="h-[100dvh] overflow-hidden bg-[#06030d]">
      <VzBatch4Panel />
    </div>
  );
}
