// "Teach my own sound": few-shot learning with prototypes.
// Each sample is described by YAMNet's 521 class scores (a "sound fingerprint").
// The prototype is the average fingerprint; a live window matches when its cosine
// similarity to the prototype is high enough. Only these numbers are stored, never audio.

export function cosineSimilarity(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) throw new Error('vectors must have the same length');
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function averageVectors(vectors: ArrayLike<number>[]): number[] {
  if (vectors.length === 0) throw new Error('need at least one sample');
  const out = new Array<number>(vectors[0].length).fill(0);
  for (const v of vectors) for (let i = 0; i < v.length; i++) out[i] += v[i] / vectors.length;
  return out;
}

/**
 * Picks the loudest-looking window from a recording: the one whose fingerprint is least like silence.
 * `silenceIndex` is the position of the "Silence" class.
 */
export function bestWindow(windows: number[][], silenceIndex: number): number[] | null {
  let best: number[] | null = null;
  let bestScore = Infinity;
  for (const w of windows) {
    const silence = w[silenceIndex] ?? 0;
    if (silence < bestScore) {
      bestScore = silence;
      best = w;
    }
  }
  return best;
}

/**
 * Converts cosine similarity into a 0..1 score that the alert engine can threshold
 * like any other sound. Similarities below `floor` count as zero.
 */
export function similarityToScore(similarity: number, floor = 0.5): number {
  return Math.max(0, Math.min(1, (similarity - floor) / (1 - floor)));
}
