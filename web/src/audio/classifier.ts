// Loads the pretrained YAMNet model (521 AudioSet sound classes) with MediaPipe.
// The model and its WASM runtime are served from our own origin, so after the first
// load everything works offline and no audio is sent anywhere.
import { AudioClassifier, FilesetResolver } from '@mediapipe/tasks-audio';

let loading: Promise<AudioClassifier> | null = null;

export function loadClassifier(): Promise<AudioClassifier> {
  if (!loading) {
    const base = import.meta.env.BASE_URL;
    loading = (async () => {
      const fileset = await FilesetResolver.forAudioTasks(`${base}mediapipe`);
      return AudioClassifier.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${base}models/yamnet.tflite` },
        maxResults: -1, // all 521 scores: needed for custom-sound fingerprints
        scoreThreshold: 0,
      });
    })();
    loading.catch(() => (loading = null));
  }
  return loading;
}

export interface Frame {
  at: number;
  labelScores: Map<string, number>;
  vector: number[]; // 521 scores in model order
  silenceIndex: number;
  level: number; // 0..1 loudness for the meter
  top: { label: string; score: number }[];
}

export function classifyWindow(
  classifier: AudioClassifier,
  samples: Float32Array,
  sampleRate: number,
  level: number,
): Frame | null {
  const results = classifier.classify(samples, sampleRate);
  const last = results[results.length - 1];
  const categories = last?.classifications?.[0]?.categories;
  if (!categories?.length) return null;

  const vector = new Array<number>(categories.length).fill(0);
  const labelScores = new Map<string, number>();
  let silenceIndex = 0;
  for (const c of categories) {
    vector[c.index] = c.score;
    labelScores.set(c.categoryName, c.score);
    if (c.categoryName === 'Silence') silenceIndex = c.index;
  }
  const top = [...categories]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((c) => ({ label: c.categoryName, score: c.score }));
  return { at: Date.now(), labelScores, vector, silenceIndex, level, top };
}
