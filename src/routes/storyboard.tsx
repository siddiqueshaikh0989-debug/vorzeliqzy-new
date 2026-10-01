import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  LayoutGrid,
  Plus,
  Scissors,
  Merge,
  Replace,
  Play,
  GripVertical,
  Clock,
  Music4,
  Sparkles,
  Lock,
} from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";

export const Route = createFileRoute("/storyboard")({
  head: () => ({
    meta: [
      { title: "Storyboard — Visual Scene Planning | Vorzeliqzy" },
      { name: "description", content: "Organize footage into visual scene cards. Drag and drop to rearrange, split, merge and preview your story." },
    ],
  }),
  component: StoryboardScreen,
});

type SceneCard = {
  id: string;
  name: string;
  duration: string;
  thumb: string;
  hasAudio: boolean;
  position: number;
};

const mockScenes: SceneCard[] = [
  { id: "s1", name: "Opening shot", duration: "0:05", thumb: "gradient-1", hasAudio: true, position: 1 },
  { id: "s2", name: "Interview A", duration: "0:12", thumb: "gradient-2", hasAudio: true, position: 2 },
  { id: "s3", name: "B-roll city", duration: "0:04", thumb: "gradient-3", hasAudio: false, position: 3 },
  { id: "s4", name: "Interview B", duration: "0:08", thumb: "gradient-4", hasAudio: true, position: 4 },
  { id: "s5", name: "Closing", duration: "0:06", thumb: "gradient-5", hasAudio: true, position: 5 },
];

const thumbGradients: Record<string, string> = {
  "gradient-1": "from-amber-900/60 to-amber-950",
  "gradient-2": "from-blue-900/60 to-blue-950",
  "gradient-3": "from-green-900/60 to-green-950",
  "gradient-4": "from-purple-900/60 to-purple-950",
  "gradient-5": "from-rose-900/60 to-rose-950",
};

function StoryboardScreen() {
  const [scenes, setScenes] = useState<SceneCard[]>(mockScenes);
  const { gate, sheet } = usePremiumGate();

  const totalDuration = scenes.reduce((acc, s) => {
    const parts = s.duration.split(":").map(Number);
    return acc + (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
  }, 0);

  const totalMin = Math.floor(totalDuration / 60);
  const totalSec = totalDuration % 60;

  return (
    <AppShell>
      <ScreenHeader
        title="Storyboard"
        subtitle="Visual scene planning for your project"
        action={<LayoutGrid className="mt-2 size-5 text-teal" aria-hidden />}
      />

      <div className="px-4">
        <div className="flex items-center justify-between rounded-2xl border border-border bg-surface p-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold">{scenes.length} scenes</span>
            <span className="text-[11px] text-muted-foreground">
              · {totalMin}:{String(totalSec).padStart(2, "0")} total
            </span>
          </div>
          <div className="flex gap-1.5">
            <button type="button" className="flex items-center gap-1 rounded-lg bg-surface-raised px-2 py-1.5 text-[10px] font-medium">
              <Plus className="size-3" /> Add
            </button>
            <button type="button" className="flex items-center gap-1 rounded-lg bg-surface-raised px-2 py-1.5 text-[10px] font-medium">
              <Play className="size-3" /> Preview
            </button>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-2 px-4">
        {scenes.map((scene, i) => (
          <div key={scene.id} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
            <div className="flex flex-col items-center gap-0.5 text-[10px] text-muted-foreground">
              <GripVertical className="size-4" />
              <span className="font-semibold">{i + 1}</span>
            </div>
            <div className={`h-16 w-20 shrink-0 rounded-lg bg-gradient-to-br ${thumbGradients[scene.thumb] ?? "from-gray-800 to-gray-900"} flex items-center justify-center`}>
              <Play className="size-4 text-white/70" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{scene.name}</p>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                <Clock className="size-3" /> {scene.duration}
                {scene.hasAudio && <><Music4 className="size-3" /> Audio</>}
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <button type="button" className="rounded-lg bg-surface-raised p-1.5 text-muted-foreground"><Scissors className="size-3" /></button>
              <button type="button" className="rounded-lg bg-surface-raised p-1.5 text-muted-foreground"><Replace className="size-3" /></button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-2 px-4">
        <button type="button" className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border py-3 text-sm text-muted-foreground">
          <Plus className="size-4" /> Add Scene
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => gate("premium", { name: "Advanced Storyboard", detail: "Advanced scene organization with timeline sync and audio status indicators." })}
            className="flex h-20 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface text-center"
          >
            <Merge className="size-4 text-primary" />
            <span className="text-[10px] font-semibold">Merge Scenes</span>
          </button>
          <button
            type="button"
            onClick={() => gate("premium_plus", { name: "AI Story Organization", detail: "AI analyzes your footage and arranges scenes for the strongest narrative." })}
            className="flex h-20 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface text-center"
          >
            <Sparkles className="size-4 text-teal" />
            <span className="text-[10px] font-semibold">AI Story</span>
            <PlanBadge tier="premium_plus" size="xs" />
          </button>
        </div>
      </div>

      <div className="mt-4 px-4">
        <Link to="/edit" className="bg-forge flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground">
          Open in Editor
        </Link>
      </div>

      {sheet}
    </AppShell>
  );
}
