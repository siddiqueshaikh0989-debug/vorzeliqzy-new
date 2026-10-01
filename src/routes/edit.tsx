import { createFileRoute } from "@tanstack/react-router";
import { ProjectEditor } from "@/components/editor/ProjectEditor";

export const Route = createFileRoute("/edit")({
  head: () => ({
    meta: [
      { title: "Editor — Vorzeliqzy | Professional Video Editor" },
      {
        name: "description",
        content: "Professional multi-track timeline, AI editing tools, effects, transitions, keyframes and export — all in one unified workspace.",
      },
      { property: "og:title", content: "Vorzeliqzy: Professional AI Video Editor" },
      {
        property: "og:description",
        content: "Multi-track timeline, AI tools, effects, keyframes, captions and export.",
      },
    ],
  }),
  component: EditorRoute,
});

function EditorRoute() {
  return <ProjectEditor />;
}
