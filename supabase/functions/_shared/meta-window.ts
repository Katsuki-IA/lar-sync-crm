// A sobreposição nunca deve ultrapassar o início escolhido no primeiro mapeamento.
export function recoverySince(last: string | null, start: string | null, now = Date.now()) {
  const previous = Date.parse(last ?? "");
  const floor = start ? Date.parse(start) : null;
  const hour = 3_600_000;
  if (Number.isFinite(previous)) {
    return new Date(Math.max(previous - 2 * hour, floor ?? -Infinity));
  }
  return new Date(floor ?? now - 72 * hour);
}

export function withinFormWindow(start: string | null, created?: string, eventSeconds?: number) {
  if (!start) return true;
  const timestamp = created ? Date.parse(created) : Number(eventSeconds) * 1000;
  return Number.isFinite(timestamp) && timestamp >= Date.parse(start);
}
