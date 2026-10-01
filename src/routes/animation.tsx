import { createElement } from "react";
import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { AnimStudioProvider } from "@/lib/animation-studio/context";

export const Route = createFileRoute("/animation")({
  head: () => ({
    meta: [
      { title: "Animation Studio — Vorzeliqzy" },
      {
        name: "description",
        content:
          "Dedicated professional animation workspace: scenes, X-sheets, camera paths, characters, model sheets, animatics and AI-assisted production.",
      },
      { property: "og:title", content: "Vorzeliqzy Animation Studio" },
    ],
  }),
  // Code-split: the animation workspace (stage, X-sheet, panels) loads
  // only when Animation Studio is opened — keeps initial bundles lean.
  component: lazyRouteComponent(() =>
    import("@/components/animation-studio/AnimStudioWorkspace").then((m) => ({
      default: () => createElement(AnimStudioProvider, null, createElement(m.AnimStudioWorkspace)),
    })),
  ),
});
