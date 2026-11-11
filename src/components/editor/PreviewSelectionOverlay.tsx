/**
 * PreviewSelectionOverlay — transform handles drawn over the preview.
 *
 * Corner handles change clip scale, the rotate handle changes rotation and
 * dragging inside the box moves the clip. All edits go through
 * `updateClipTransform` on the real editor state (undo-able, saved with the
 * project), so the handles are a genuine editing surface rather than decoration.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { useEditor } from "./EditorContext";

const MIN_SCALE = 10;
const MAX_SCALE = 400;

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

export function PreviewSelectionOverlay() {
  const { selectedClipId, getSelectedClip, updateClipTransform, ratio } = useEditor();
  const hostRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  const clip = selectedClipId ? getSelectedClip() : null;

  /** Aspect ratio of the preview frame, matching PreviewCompositor. */
  const frameRatio = useMemo(() => {
    switch (ratio) {
      case "16:9":
        return 16 / 9;
      case "1:1":
        return 1;
      case "4:5":
        return 4 / 5;
      case "9:16":
      default:
        return 9 / 16;
    }
  }, [ratio]);

  const startDrag = useCallback(
    (mode: "scale" | "rotate" | "move", e: React.PointerEvent) => {
      if (!clip || !selectedClipId || !hostRef.current) return;
      e.preventDefault();
      e.stopPropagation();

      const host = hostRef.current.getBoundingClientRect();
      const cx = host.left + host.width / 2;
      const cy = host.top + host.height / 2;
      const startScale = clip.transform?.scale ?? 100;
      const startRotation = clip.transform?.rotation ?? 0;
      const startX = clip.transform?.x ?? 0;
      const startY = clip.transform?.y ?? 0;
      const startDist = Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy));
      const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
      const originX = e.clientX;
      const originY = e.clientY;

      setActive(true);

      const move = (ev: PointerEvent) => {
        if (mode === "scale") {
          const dist = Math.max(8, Math.hypot(ev.clientX - cx, ev.clientY - cy));
          const next = clamp(Math.round(startScale * (dist / startDist)), MIN_SCALE, MAX_SCALE);
          updateClipTransform(selectedClipId, { scale: next });
        } else if (mode === "rotate") {
          const angle = Math.atan2(ev.clientY - cy, ev.clientX - cx);
          const deg = startRotation + ((angle - startAngle) * 180) / Math.PI;
          updateClipTransform(selectedClipId, { rotation: Math.round(deg) });
        } else {
          updateClipTransform(selectedClipId, {
            x: Math.round(startX + (ev.clientX - originX)),
            y: Math.round(startY + (ev.clientY - originY)),
          });
        }
      };

      const up = () => {
        setActive(false);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        document.body.style.cursor = "";
      };

      document.body.style.cursor = mode === "rotate" ? "grabbing" : "nwse-resize";
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    },
    [clip, selectedClipId, updateClipTransform],
  );

  if (!clip) return null;

  const scale = (clip.transform?.scale ?? 100) / 100;
  const rotation = clip.transform?.rotation ?? 0;
  const offsetX = clip.transform?.x ?? 0;
  const offsetY = clip.transform?.y ?? 0;

  const HANDLE_POSITIONS: { key: string; x: string; y: string; cursor: string }[] = [
    { key: "tl", x: "0%", y: "0%", cursor: "nwse-resize" },
    { key: "tr", x: "100%", y: "0%", cursor: "nesw-resize" },
    { key: "bl", x: "0%", y: "100%", cursor: "nesw-resize" },
    { key: "br", x: "100%", y: "100%", cursor: "nwse-resize" },
  ];

  return (
    <div ref={hostRef} className="absolute inset-0 z-10" style={{ pointerEvents: "none" }}>
      {/* Frame the compositor is fitted into */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className="relative"
          style={{
            aspectRatio: String(frameRatio),
            height: "100%",
            maxWidth: "100%",
            transform: `translate(${offsetX}px, ${offsetY}px) scale(${scale}) rotate(${rotation}deg)`,
            pointerEvents: "auto",
          }}
        >
          {/* Bounding box + move surface */}
          <div
            onPointerDown={(e) => startDrag("move", e)}
            className={`absolute inset-0 rounded-[2px] border transition-colors ${
              active ? "border-primary" : "border-primary/50"
            }`}
            style={{ cursor: "move", boxShadow: "0 0 0 1px rgba(0,0,0,0.45)" }}
          >
            {/* Composition guides inside the selection */}
            <div className="pointer-events-none absolute inset-y-1/3 inset-x-0 border-y border-white/10" />
            <div className="pointer-events-none absolute inset-x-1/3 inset-y-0 border-x border-white/10" />
          </div>

          {/* Scale handles */}
          {HANDLE_POSITIONS.map((h) => (
            <div
              key={h.key}
              onPointerDown={(e) => startDrag("scale", e)}
              className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-[2px] border border-primary bg-white shadow"
              style={{ left: h.x, top: h.y, cursor: h.cursor }}
              aria-label="Scale clip"
            />
          ))}

          {/* Rotate handle */}
          <div
            onPointerDown={(e) => startDrag("rotate", e)}
            className="absolute left-1/2 size-2.5 -translate-x-1/2 rounded-full border border-primary bg-white shadow"
            style={{ top: -22, cursor: "grab" }}
            aria-label="Rotate clip"
          />
          <div
            className="absolute left-1/2 w-px bg-primary/50"
            style={{ top: -16, height: 16 }}
          />
        </div>
      </div>
    </div>
  );
}
