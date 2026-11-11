/** VZ Animation — Nexus Workspace.
 *
 * Professional animation and production workspace UI.
 * Renders the Nexus feature catalogue with category navigation,
 * feature detail cards and engine action buttons.
 */

import React, { useState } from "react";
import { NEXUS_CATEGORIES, getCategoryById, getPanelByCategory } from "./nexus-registry";
import { NEXUS_FEATURES, getNexusFeatureByCode, measureFeature } from "./animation-features";
import type { EditorState, VzFeature } from "./EditorContext";

// ── UI components (shadcn-compatible) ────────────────────────────────────────
import { Card, CardContent, CardHeader, CardTitle } from "./workspace/ui/card";
import { Button } from "./workspace/ui/button";
import { Badge } from "./workspace/ui/badge";
import { ScrollArea } from "./workspace/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./workspace/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./workspace/ui/select";
import { Progress } from "./workspace/ui/progress";
import { Zap, Star, Play, RefreshCw } from "lucide-react";

// ── Nexus Workspace ───────────────────────────────────────────────────────────
export const NexusWorkspace: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<string>("ai-orchestration");
  const [selectedFeature, setSelectedFeature] = useState<VzFeature | null>(null);
  const [engineScore, setEngineScore] = useState<{ score: number; detail: string } | null>(null);

  const categories = NEXUS_CATEGORIES;
  const features = activeCategory ? NEXUS_FEATURES.filter((f) => f.group === activeCategory) : [];

  const handleFeatureSelect = (feature: VzFeature) => {
    setSelectedFeature(feature);
    const state: EditorState = {
      tracks: [],
      markers: [],
      selectedClipId: null,
      selectedTrackId: null,
      activePanel: null,
      clipToolbar: null,
      playing: false,
      currentTime: 0,
      totalDuration: 0,
      zoom: 1,
      projectName: "Test Project",
      ratio: "9:16",
      timelineMode: "easy",
      snapping: false,
      timelineFullscreen: false,
      dragState: null,
      collapsedGroups: { audio: false, video: false, text: false },
      selectedClips: [],
      undoStack: [],
      redoStack: [],
      isDirty: false,
    } as unknown as EditorState;
    const result = measureFeature(feature.code, state);
    setEngineScore(result);
  };

  const handleRunEngine = () => {
    if (selectedFeature) {
      const state: EditorState = {
        tracks: [],
        markers: [],
        selectedClipId: null,
        selectedTrackId: null,
        activePanel: null,
        clipToolbar: null,
        playing: false,
        currentTime: 0,
        totalDuration: 0,
        zoom: 1,
        projectName: "Test Project",
        ratio: "9:16",
        timelineMode: "easy",
        snapping: false,
        timelineFullscreen: false,
        dragState: null,
        collapsedGroups: { audio: false, video: false, text: false },
        selectedClips: [],
        undoStack: [],
        redoStack: [],
        isDirty: false,
      } as unknown as EditorState;
      const result = measureFeature(selectedFeature.code, state);
      setEngineScore(result);
    }
  };

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-primary" />
          <span className="font-bold text-lg">VZ Nexus</span>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm">
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          <Button variant="premium" size="sm">
            <Star className="w-4 h-4 mr-2" />
            Premium
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <div className="w-64 border-r border-border overflow-y-auto">
          <div className="p-3">
            <h2 className="font-semibold text-sm mb-2">Categories</h2>
            <Select value={activeCategory} onValueChange={setActiveCategory}>
              <SelectTrigger className="mb-2">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    <div className="flex items-center gap-2">
                      <span className="text-xs">{cat.icon}</span>
                      {cat.label}
                      <Badge variant="secondary" className="text-xs">
                        {cat.count}
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="p-3">
            <h3 className="font-semibold text-sm mb-2">Panels</h3>
            <div className="space-y-1">
              {categories.map((cat) => {
                const panelId = getPanelByCategory(cat.id)?.id;
                if (!panelId) return null;
                const feature = getNexusFeatureByCode(panelId);
                const panel = feature || {
                  code: panelId,
                  label: cat.label,
                  simple: cat.label,
                  panel: panelId,
                  icon: "LayoutGrid",
                  description: cat.description,
                  group: cat.id,
                  engine: "null",
                  tier: "premium",
                  status: "WORKING" as const,
                };
                return (
                  <Button
                    key={cat.id}
                    variant="ghost"
                    className="w-full justify-start gap-2 text-left"
                    onClick={() => {
                      setActiveCategory(cat.id);
                      if (feature) setSelectedFeature(feature);
                    }}
                  >
                    <span className="text-xs">{panel.icon}</span>
                    {panel.label}
                    <Badge variant="secondary" className="text-xs">
                      {cat.count}
                    </Badge>
                  </Button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-hidden">
          <Tabs value={activeCategory} onValueChange={setActiveCategory} className="h-full">
            <TabsList className="border-b border-border px-4">
              {categories.map((cat) => (
                <TabsTrigger key={cat.id} value={cat.id} className="flex-1">
                  {cat.label}
                  <span className="ml-2 text-xs opacity-60">{cat.count}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            {/* Category Content */}
            <TabsContent value={activeCategory} className="h-full p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 h-full">
                {features.map((feature) => (
                  <Card key={feature.code} className="hover:shadow-md transition-shadow flex flex-col">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <span className="text-xl">{feature.icon}</span>
                        </div>
                        <Badge
                          variant={
                            feature.status === "WORKING" ? "default" :
                            feature.status === "premium_plus" ? "premium" : "secondary"
                          }
                          className="text-xs"
                        >
                          {feature.status}
                        </Badge>
                      </div>
                      <CardTitle className="text-base">{feature.label}</CardTitle>
                      <p className="text-xs text-muted-foreground mt-1">{feature.description}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs text-muted-foreground">{feature.simple}</span>
                        <Badge variant="outline" className="text-xs">
                          {feature.engine}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Engine Score</span>
                        <span className="font-mono text-sm font-mono">
                          {engineScore?.score ?? "—"}
                        </span>
                      </div>
                      <Progress
                        value={engineScore ? Math.min(100, engineScore.score) : 0}
                        className="mt-1"
                      />
                      <div className="flex gap-2 mt-3">
                        <Button
                          size="sm"
                          variant="premium"
                          className="flex-1"
                          onClick={handleRunEngine}
                        >
                          <Zap className="w-3 h-3 mr-1" />
                          Run Engine
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => handleFeatureSelect(feature)}
                        >
                          <Play className="w-3 h-3 mr-1" />
                          Preview
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};
