import { createFileRoute } from "@tanstack/react-router";
import { VzAllFeaturesPanel } from "@/components/vz/VzAllFeaturesPanel";

export const Route = createFileRoute("/vz-features")({
  head: () => ({
    meta: [
      { title: "VZ Animation — All 1,700 features by category" },
      {
        name: "description",
        content: "Every VZ Animation catalogue entry from S001 to S1700, grouped by category with its real implementation status.",
      },
    ],
  }),
  component: VzFeaturesRoute,
});

function VzFeaturesRoute() {
  return (
    <div className="h-[100dvh] overflow-hidden bg-[#06030d]">
      <VzAllFeaturesPanel />
    </div>
  );
}
