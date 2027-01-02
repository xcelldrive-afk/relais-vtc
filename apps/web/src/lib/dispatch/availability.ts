export type AgendaSlot = { start: number; end: number };
export type AgendaBlock = AgendaSlot & { kind: "absence" | "course" | "prive" };
export type AgendaConflict = "absence" | "course" | "prive" | "inconnu" | null;

export const DEFAULT_RIDE_SECONDS = 45 * 60;
export const TURNAROUND_SECONDS = 15 * 60;
const valid = ({ start, end }: AgendaSlot) => Number.isSafeInteger(start) && Number.isSafeInteger(end) &&
  Number.isFinite(new Date(start).getTime()) && Number.isFinite(new Date(end).getTime()) && start < end;

export function proposedSlot(at: Date, durationSeconds: number | null, approachSeconds = 0): AgendaSlot | null {
  const duration = durationSeconds ?? DEFAULT_RIDE_SECONDS;
  if (!Number.isSafeInteger(duration) || duration < 0 || !Number.isSafeInteger(approachSeconds) || approachSeconds < 0) return null;
  const pickup = at.getTime();
  const slot = { start: pickup - approachSeconds * 1000, end: pickup + (duration + TURNAROUND_SECONDS) * 1000 };
  return valid(slot) ? slot : null;
}

export function agendaConflict(slot: AgendaSlot | null, blocks: readonly AgendaBlock[]): AgendaConflict {
  if (!slot || !valid(slot)) return "inconnu";
  let found: AgendaConflict = null;
  for (const block of blocks) {
    if (!valid(block)) {
      if (!found) found = "inconnu";
      continue;
    }
    if (slot.start < block.end && block.start < slot.end) {
      if (block.kind === "absence") return "absence";
      if (block.kind === "course" || found !== "course") found = block.kind;
    }
  }
  return found;
}
