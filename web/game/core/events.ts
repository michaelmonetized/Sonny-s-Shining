/** Events emitted by the sim. Audio / FX / screen-shake subscribe; the sim never calls them. */
export type GameEvent =
  | { t: "hit"; x: number; y: number; power: number }
  | { t: "hurt"; x: number; y: number }
  | { t: "catch"; q: "perfect" | "good"; x: number; y: number }
  | { t: "throw"; x: number; y: number }
  | { t: "swing"; heavy: boolean }
  | { t: "shatter"; x: number; y: number }
  | { t: "ko"; x: number; y: number }
  | { t: "pickup"; x: number; y: number }
  | { t: "dodge" }
  | { t: "slip" }
  | { t: "telegraph"; kind: string }
  | { t: "bossHit"; x: number; y: number; power: number }
  | { t: "announce"; text: string; sub?: string }
  | { t: "finisher"; fatal: boolean }
  | { t: "finisherStep"; index: number; total: number }
  | { t: "launcher"; x: number; y: number }
  | { t: "launcherReady" }
  | { t: "transform"; name: string }
  | { t: "crow"; x: number; y: number }
  | { t: "crash"; x: number; y: number }
  | { t: "steam"; x: number; y: number }
  | { t: "giggle" }
  | { t: "unlock"; what: string }
  | { t: "menu"; kind: "move" | "select" | "back" }
  | { t: "scene"; scene: string };

export type EventSink = { events: GameEvent[] };

export function emit(sink: EventSink, e: GameEvent) {
  sink.events.push(e);
}
