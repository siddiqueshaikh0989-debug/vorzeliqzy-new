import { createFileRoute } from "@tanstack/react-router";
import { VzAnimationStudio } from "@/components/vz/VzAnimationStudio";

export const Route = createFileRoute("/vz-animation-studio")({
  head: () => ({
    meta: [
      { title: "VZ Animation Studio — Vorzeliqzy" },
      {
        name: "description",
        content: "VZ Animation Studio: animated scene workspace with timeline, assets and AI tools.",
      },
    ],
  }),
  component: VzAnimationStudioRoute,
});

function VzAnimationStudioRoute() {
  // Full studio shell: no AppShell chrome, so the workspace owns the viewport
  // exactly like the product design (no second rail or floating assistant).
  return <VzAnimationStudio />;
}
