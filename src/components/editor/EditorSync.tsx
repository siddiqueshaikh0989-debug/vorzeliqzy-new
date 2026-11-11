/**
 * Vorzeliqzy Editor ↔ Audio Engine Sync
 * ──────────────────────────────────────
 * Bridges the EditorContext state to the AudioEngine.
 * Exposes the current editor state on window so the AudioEngine can read it,
 * and syncs playback start/stop/seek between the timeline and audio engine.
 */

import { useEffect, useRef } from "react";
import { useEditor } from "./EditorContext";
import { useAudioEngine } from "@/lib/audio-engine-provider";

/**
 * Syncs editor state to the audio engine.
 * Must be rendered inside both EditorProvider and AudioEngineProvider.
 */
export function EditorSync() {
  const { tracks, currentTime, totalDuration, playing, setCurrentTime } = useEditor();
  const engine = useAudioEngine();
  const wasPlayingRef = useRef(false);

  // Expose editor state for the AudioEngine to read
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).__vorzeliqzyEditorState = {
      tracks,
      currentTime,
      totalDuration,
      playing,
    };

    // Expose setCurrentTime so audio engine can update playhead
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).__vorzeliqzySetCurrentTime = setCurrentTime;

    return () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__vorzeliqzyEditorState = null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__vorzeliqzySetCurrentTime = null;
    };
  }, [tracks, currentTime, totalDuration, playing, setCurrentTime]);

  // Sync play/pause with audio engine
  useEffect(() => {
    if (!engine) return;

    if (playing && !wasPlayingRef.current) {
      // Started playing — start audio from current position
      engine.startPlayback(currentTime).catch(() => {});
      wasPlayingRef.current = true;
    } else if (!playing && wasPlayingRef.current) {
      // Stopped playing — stop audio
      engine.stopAllSources();
      wasPlayingRef.current = false;
    }
  }, [playing, engine, currentTime]);

  // Sync seek (when currentTime changes while NOT playing)
  useEffect(() => {
    if (!engine) return;
    if (playing) return; // During playback, audio engine manages time

    // Only seek if the difference is significant (user dragged playhead)
    const engineTime = engine.getCurrentTime();
    if (Math.abs(engineTime - currentTime) > 0.1) {
      engine.seek(currentTime).catch(() => {});
    }
  }, [currentTime, engine, playing]);

  // Expose the engine's analyser to window for the AudioVisualizer
  useEffect(() => {
    if (!engine) return;

    // Poll to check if analyser is available
    const interval = setInterval(() => {
      const state = engine.getState();
      if (state.initialized) {
        // Get the analyser node from the engine's internal state
        // We expose it via window for the AudioVisualizer
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const win = window as any;
        if (!win.__vorzeliqzyMasterAnalyser) {
          // Create a proxy analyser that reads from engine meters
          win.__vorzeliqzyMasterAnalyser = {
            frequencyBinCount: 128,
            getByteFrequencyData: (array: Uint8Array) => {
              const meter = engine.getMasterMeter();
              // Fill with simulated spectrum data based on meter levels
              const binCount = array.length;
              for (let i = 0; i < binCount; i++) {
                const freq = i / binCount;
                // Shape the spectrum: low frequencies louder, high quieter
                const shape = Math.exp(-freq * 3);
                array[i] = Math.round(meter.peak * 255 * shape * (0.7 + Math.random() * 0.3));
              }
            }
          }
        }
      }
      }, [engine]);

    return () => {
      clearInterval(interval);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__vorzeliqzyMasterAnalyser = null; // eslint-disable-line
    };
  }, [engine]);

  return null; // This component only has side effects
}
