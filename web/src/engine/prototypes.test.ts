import { describe, expect, it } from 'vitest';
import { averageVectors, bestWindow, cosineSimilarity, similarityToScore } from './prototypes';

describe('prototypes', () => {
  it('cosine similarity is 1 for the same direction and 0 for orthogonal vectors', () => {
    expect(cosineSimilarity([1, 2, 3], [2, 4, 6])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });

  it('averages samples into a prototype', () => {
    expect(averageVectors([[1, 0], [0, 1]])).toEqual([0.5, 0.5]);
  });

  it('picks the window that is least like silence', () => {
    const windows = [
      [0.9, 0.1],
      [0.1, 0.8],
      [0.5, 0.5],
    ];
    expect(bestWindow(windows, 0)).toEqual([0.1, 0.8]);
  });

  it('maps similarity to a 0..1 score', () => {
    expect(similarityToScore(0.4)).toBe(0);
    expect(similarityToScore(1)).toBe(1);
    expect(similarityToScore(0.75)).toBeCloseTo(0.5);
  });
});
