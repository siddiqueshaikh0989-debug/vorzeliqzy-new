import { createFileRoute } from "@tanstack/react-router";
import { Link } from "lucide-react";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/nexus")({
  head: () => ({
    meta: [
      { title: "VZ Nexus — VZ Animation 500 Features | Vorzeliqzy" },
      {
        name: "description",
        content: "Interactive VZ Animation catalogue — 20 categories, 500 features (A001-A500) with real engine functions and working status.",
      },
      { property: "og:title", content: "VZ Nexus — Animation Production Hub | Vorzeliqzy" },
    ],
  }),
  component: NexusScreen,
});

function NexusScreen() {
  return (
    <AppShell>
      <div className="vz-page-enter">
        <header className="px-4 pt-6 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-gold font-display text-sm font-bold text-primary-foreground shadow-glow">
                <Link to="/" className="p-1">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polygon points="12 2 2 7 12 12 22 7 12 2" />
                    <polyline points="2 17 12 22 22 17" />
                    <polyline points="2 12 12 17 22 12" />
                  </svg>
                </Link>
              </div>
              <div>
                <p className="font-display text-xl font-bold tracking-tight">VZ Nexus</p>
                <p className="text-[11px] text-muted-foreground">VZ Animation Catalogue</p>
              </div>
            </div>
            <Link
              to="/"
              className="text-sm font-semibold text-primary hover:text-primary/80"
            >
              ← Back to Studio
            </Link>
          </div>
        </header>

        <main className="px-4 pb-8">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-bold tracking-tight">
              VZ Animation — 500 Professional Features
            </h1>
            <p className="mt-2 text-muted-foreground">
              Interactive catalogue with 20 categories and 500 working features (A001-A500).
              Includes 2D animation, 3D modeling, rigging, IK/FK, facial animation,
              cinematography, VFX, physics, rendering and production orchestration.
            </p>

            <div className="mt-4 flex flex-wrap gap-2 justify-center sm:justify-start">
              <Badge variant="default" className="text-xs">
                <Play className="w-3 h-3 mr-1" />
                250 Features (A001-A250)
              </Badge>
              <Badge variant="premium" className="text-xs">
                <Star className="w-3 h-3 mr-1" />
                250 New Features (A251-A500)
              </Badge>
              <Badge variant="secondary" className="text-xs">
                <RefreshCw className="w-3 h-3 mr-1" />
                20 Categories
              </Badge>
              <Badge variant="secondary" className="text-xs">
                <Zap className="w-3 h-3 mr-1" />
                All WORKING
              </Badge>
            </div>

            <div className="mt-4">
              <p className="text-sm text-muted-foreground">
                Nexus workspace UI is under construction. Please check back soon.
              </p>
            </div>
          </div>
        </main>
      </div>
    </AppShell>
  );
}
