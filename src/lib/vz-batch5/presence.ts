/**
 * Local presence transport for collaboration.
 *
 * This build has no collaboration server, so presence uses BroadcastChannel:
 * other tabs of this origin on this device answer a ping. That is real data
 * (which tabs are open, where their review cursor is) and it is labelled as
 * same-device only — remote machines need the backend.
 */
import type { AnimProject } from "../animation-studio/types";
import { sessionId } from "./context";

export interface Peer {
  id: string;
  name: string;
  at: number;
  sceneId: string | null;
  shotId: string | null;
  time: number;
}

type Message =
  | { type: "ping"; from: string; at: number }
  | { type: "pong"; from: string; at: number; sceneId: string | null; shotId: string | null; time: number }
  | { type: "cursor"; from: string; at: number; sceneId: string | null; shotId: string | null; time: number };

export function supported(): boolean {
  return typeof BroadcastChannel !== "undefined";
}

function open(): BroadcastChannel | null {
  if (!supported()) return null;
  try {
    return new BroadcastChannel("vz-collab-presence");
  } catch {
    return null;
  }
}

/** Ask other tabs of this origin who they are. Resolves with the answers. */
export function probePeers(timeoutMs = 320): Promise<{ supported: boolean; peers: Peer[] }> {
  const channel = open();
  if (!channel) return Promise.resolve({ supported: false, peers: [] });
  const self = sessionId();
  const peers = new Map<string, Peer>();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      channel.removeEventListener("message", onMessage);
      channel.close();
      resolve({ supported: true, peers: [...peers.values()] });
    }, timeoutMs);
    const onMessage = (event: MessageEvent<Message>) => {
      const data = event.data;
      if (!data || data.from === self) return;
      if (data.type !== "pong") return;
      peers.set(data.from, {
        id: data.from,
        name: `Tab ${data.from.slice(-4)}`,
        at: data.at,
        sceneId: data.sceneId,
        shotId: data.shotId,
        time: data.time,
      });
    };
    channel.addEventListener("message", onMessage);
    channel.postMessage({ type: "ping", from: self, at: Date.now() } satisfies Message);
  });
}

/** Answer pings from other tabs for as long as this returns true. */
export function answerPings(readState: () => { sceneId: string | null; shotId: string | null; time: number }): () => void {
  const channel = open();
  if (!channel) return () => {};
  const self = sessionId();
  const onMessage = (event: MessageEvent<Message>) => {
    const data = event.data;
    if (!data || data.from === self || data.type !== "ping") return;
    const state = readState();
    channel.postMessage({
      type: "pong",
      from: self,
      at: Date.now(),
      sceneId: state.sceneId,
      shotId: state.shotId,
      time: state.time,
    } satisfies Message);
  };
  channel.addEventListener("message", onMessage);
  return () => {
    channel.removeEventListener("message", onMessage);
    channel.close();
  };
}

/** Broadcast the shared review cursor to other tabs on this device. */
export function announceCursor(project: AnimProject, sceneId: string | null, shotId: string | null, time: number): boolean {
  const channel = open();
  if (!channel) return false;
  channel.postMessage({
    type: "cursor",
    from: sessionId(),
    at: Date.now(),
    sceneId,
    shotId,
    time,
  } satisfies Message);
  channel.close();
  void project;
  return true;
}

/** Listen for cursor updates from other tabs. */
export function onCursor(handler: (peer: Peer) => void): () => void {
  const channel = open();
  if (!channel) return () => {};
  const self = sessionId();
  const onMessage = (event: MessageEvent<Message>) => {
    const data = event.data;
    if (!data || data.type !== "cursor" || data.from === self) return;
    handler({
      id: data.from,
      name: `Tab ${data.from.slice(-4)}`,
      at: data.at,
      sceneId: data.sceneId,
      shotId: data.shotId,
      time: data.time,
    });
  };
  channel.addEventListener("message", onMessage);
  return () => {
    channel.removeEventListener("message", onMessage);
    channel.close();
  };
}
