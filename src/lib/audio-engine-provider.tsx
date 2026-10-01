/**
 * Vorzeliqzy Audio Engine Provider
 * ────────────────────────────────
 * Initializes the AudioEngine singleton and connects it to the editor's
 * playback system. Exposes the engine via React context so all components
 * can access real-time audio data, analyser nodes, and metering.
 */

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { AudioEngine, destroyAudioEngine } from "./audio-engine";

const AudioEngineContext = createContext<AudioEngine | null>(null);

export function AudioEngineProvider({ children }: { children: ReactNode }) {
  const engineRef = useRef<AudioEngine | null>(null);

  useEffect(() => {
    // Create engine with a lazy getState that reads from the DOM/editor context
    // We use a function reference that gets the current editor state
    const engine = new AudioEngine({
      getState: () => {
        // Read from window.__vorzeliqzyEditorState which EditorSync sets
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const state = (window as any).__vorzeliqzyEditorState;
        if (state) return state;
        return { tracks: [], currentTime: 0, totalDuration: 0, playing: false };
      },
      onTimeUpdate: (time) => {
        // Update the editor's currentTime when audio engine advances
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const setFn = (window as any).__vorzeliqzySetCurrentTime;
        if (setFn) setFn(time);
      },
    });

    engineRef.current = engine;

    // Initialize the audio context
    engine.init().then(() => {
      // Expose the master analyser for the visualizer
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__vorzeliqzyMasterAnalyser = engine.getAudioContext()?.createAnalyser
        ? null : null;
      // Actually expose the real analyser from the engine
      const ctx = engine.getAudioContext();
      if (ctx) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).__vorzeliqzyAudioContext = ctx;
      }
    }).catch(() => {
      // Audio context creation may fail in some environments
    });

    return () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__vorzeliqzyAudioContext = null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__vorzeliqzyMasterAnalyser = null;
      destroyAudioEngine();
    };
  }, []);

  return (
    <AudioEngineContext.Provider value={engineRef.current}>
      {children}
    </AudioEngineContext.Provider>
  );
}

export function useAudioEngine(): AudioEngine | null {
  return useContext(AudioEngineContext);
}
