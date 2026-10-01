/**
 * Vorzeliqzy Photo Editor — Route
 *
 * Handles:
 * - Opening a photo from the media library
 * - Creating a new photo project
 * - Loading saved photo projects from localStorage
 * - Rendering the full photo editor shell
 */

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useCallback, useRef, useEffect } from "react";
import {
  PhotoEditorProvider,
  createDefaultPhotoState,
  type PhotoProjectState,
} from "@/components/editor/photo-editor/PhotoEditorContext";
import { PhotoEditorShell } from "@/components/editor/photo-editor/PhotoEditorShell";

export const Route = createFileRoute("/photo-edit")({
  head: () => ({
    meta: [
      { title: "Photo Editor — Vorzeliqzy" },
      { name: "description", content: "Professional photo editing with crop, adjust, filters, text, stickers, masks, layers and export." },
    ],
  }),
  component: PhotoEditRoute,
});

const STORAGE_PREFIX = "vz_photo_";

function loadPhotoProject(id: string): PhotoProjectState | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${id}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function savePhotoProject(state: PhotoProjectState) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${state.id}`, JSON.stringify(state));
    // Update index
    const index = loadPhotoIndex();
    const existing = index.findIndex((p) => p.id === state.id);
    const meta = { id: state.id, name: state.name, updatedAt: state.updatedAt, sourceUrl: state.sourceUrl, sourceWidth: state.sourceWidth, sourceHeight: state.sourceHeight };
    if (existing >= 0) index[existing] = meta;
    else index.push(meta);
    localStorage.setItem(`${STORAGE_PREFIX}index`, JSON.stringify(index));
  } catch { /* storage full */ }
}

function loadPhotoIndex(): { id: string; name: string; updatedAt: number; sourceUrl: string; sourceWidth: number; sourceHeight: number }[] {
  try {
    return JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}index`) ?? "[]");
  } catch {
    return [];
  }
}

function PhotoEditRoute() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [project, setProject] = useState<PhotoProjectState | null>(null);
  const [loading, setLoading] = useState(true);

  // Check URL search params for existing project or new import
  const search = Route.useSearch() as Record<string, string>;

  useEffect(() => {
    const projectId = search["project"];
    if (projectId) {
      const existing = loadPhotoProject(projectId);
      if (existing) {
        setProject(existing);
        setLoading(false);
        return;
      }
    }
    setLoading(false);
  }, [search["project"]]);

  const handleFileImport = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const id = `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const state = createDefaultPhotoState(id, file.name.replace(/\.[^.]+$/, ""), url, img.naturalWidth, img.naturalHeight);
      setProject(state);
      savePhotoProject(state);
    };
    img.src = url;
  }, []);

  const handleBack = useCallback(() => {
    if (project) savePhotoProject(project);
    navigate({ to: "/" });
  }, [project, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full" style={{ background: "#08090c" }}>
        <div className="text-center space-y-4">
          <div className="w-10 h-10 rounded-full border-2 border-[#e8850c]/30 border-t-[#e8850c] animate-spin mx-auto" />
          <p className="text-[10px] text-white/20 tracking-wider">LOADING...</p>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-6 px-6" style={{ background: "#08090c" }}>
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-[14px] font-bold text-white/60 tracking-wider">PHOTO EDITOR</h1>
          <p className="text-[9px] text-white/20 tracking-wider">IMPORT A PHOTO TO START EDITING</p>
        </div>

        {/* Import button */}
        <button type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex flex-col items-center gap-3 w-full max-w-[280px] p-6 rounded-2xl border border-dashed border-[#e8850c]/20 hover:border-[#e8850c]/40 bg-[#e8850c]/5 hover:bg-[#e8850c]/8 transition-all cursor-pointer">
          <div className="w-12 h-12 rounded-xl bg-[#e8850c]/10 flex items-center justify-center">
            <svg className="w-6 h-6 text-[#e8850c]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <div className="text-center">
            <p className="text-[10px] font-bold text-[#e8850c]/80">IMPORT PHOTO</p>
            <p className="text-[8px] text-white/15 mt-1">JPG, PNG, WebP</p>
          </div>
        </button>

        {/* Recent projects */}
        {loadPhotoIndex().length > 0 && (
          <div className="w-full max-w-[280px] space-y-2">
            <p className="text-[8px] text-white/15 tracking-wider">RECENT PROJECTS</p>
            {loadPhotoIndex().slice(0, 5).map((p) => (
              <button key={p.id} type="button"
                onClick={() => {
                  const proj = loadPhotoProject(p.id);
                  if (proj) setProject(proj);
                }}
                className="w-full flex items-center gap-3 p-2 rounded-xl bg-white/[0.02] hover:bg-white/[0.04] transition-colors text-left">
                <div className="w-8 h-8 rounded-lg bg-white/5 overflow-hidden shrink-0">
                  <img src={p.sourceUrl} alt="" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[9px] text-white/40 truncate">{p.name}</p>
                  <p className="text-[7px] text-white/15">{new Date(p.updatedAt).toLocaleDateString()}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileImport} className="hidden" />
      </div>
    );
  }

  return (
    <PhotoEditorProvider initialState={project}>
      <PhotoEditorShell
        projectId={project.id}
        projectName={project.name}
        sourceUrl={project.sourceUrl}
        sourceWidth={project.sourceWidth}
        sourceHeight={project.sourceHeight}
        onBack={handleBack}
      />
    </PhotoEditorProvider>
  );
}
