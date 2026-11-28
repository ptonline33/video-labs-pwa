export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[‘’]/g, "'")
    .replace(/[.,;:]+$/, "");
}

export function answersMatch(value: string, accepted: string[]): boolean {
  const normalized = normalizeAnswer(value);
  return accepted.some((answer) => normalizeAnswer(answer) === normalized);
}

export function seedFrom(text: string): number {
  let seed = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    seed ^= text.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return seed >>> 0;
}

/** Deterministic shuffle so a lab looks the same on reload and offline. */
export function shuffled<T>(items: T[], seedText: string): T[] {
  const copy = [...items];
  let seed = seedFrom(seedText) || 1;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
