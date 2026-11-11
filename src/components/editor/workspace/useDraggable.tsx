/**
 * useDraggable
 * ─────────────
 * Small, self-contained pointer wrapper.  Emits a single `onDrag` callback
 * with the pixel delta so callers can drive the timeline (or anything else)
 * without wiring up pointer events themselves.
 */
import { useRef, useCallback, useState } from "react";

export function useDraggable<T extends HTMLElement>(
  options: {
    axis?: "x" | "y" | "both";
    onDrag?: (delta: number) => void;
    threshold?: number;
  } = {},
) {
  const { axis = "x", onDrag, threshold = 0 } = options;
  const start = useRef(0);
  const [started, setStarted] = useState(false);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      start.current = axis === "y" ? e.clientY : e.clientX;
      setStarted(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [axis],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!started) return;
      const now = axis === "y" ? e.clientY : e.clientX;
      const delta = axis === "y" ? now - start.current : now - start.current;
      onDrag?.(delta);
    },
    [started, axis, onDrag],
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setStarted(false);
    },
    [],
  );

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    isActive: started,
  };
}

/**
 * Draggable handle — works with mouse, touch and pen.
 * Example:
 *   <DraggableHandle axis="x" onDrag={dx => setLeft(l => l + dx)} />
 */
export function DraggableHandle({
  axis = "x",
  onDrag,
  children,
  className = "",
  style,
}: {
  axis?: "x" | "y" | "both";
  onDrag?: (delta: number) => void;
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { onPointerDown, onPointerMove, onPointerUp, isActive } = useDraggable({ axis, onDrag: onDrag ?? (() => {}) });

  return (
    <div
      className={`select-none cursor-col-resize touch-none ${className}`}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      {children ?? <div className={`h-full w-1.5 ${isActive ? "bg-primary" : "bg-white/15"}`} />}
    </div>
  );
}
