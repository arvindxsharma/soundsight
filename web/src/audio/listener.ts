// Microphone listener. Keeps the last ~1 second of audio in a ring buffer and
// classifies it every 0.48 s (50% overlap with YAMNet's 0.975 s window).
// It also watches its own health: a silent failure is the worst outcome for this tool.
import { classifyWindow, loadClassifier, type Frame } from './classifier';

export type ListenerStatus = 'idle' | 'starting' | 'listening' | 'stalled' | 'error';

export interface ListenerCallbacks {
  onFrame: (frame: Frame) => void;
  onStatus: (status: ListenerStatus, detail?: string) => void;
}

const HOP_MS = 480;
const STALL_MS = 2500;

export class Listener {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private timer: number | null = null;
  private healthTimer: number | null = null;
  private ring = new Float32Array(16000);
  private writePos = 0;
  private lastChunkAt = 0;
  private status: ListenerStatus = 'idle';

  constructor(private readonly cb: ListenerCallbacks) {}

  get isRunning(): boolean {
    return this.ctx !== null;
  }

  async start(): Promise<void> {
    if (this.ctx) return;
    this.setStatus('starting');
    try {
      const classifier = await loadClassifier();
      this.stream = await navigator.mediaDevices.getUserMedia({
        // Turn off voice processing: it is tuned for speech and removes alarm tones.
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      let ctx: AudioContext;
      try {
        ctx = new AudioContext({ sampleRate: 16000 });
      } catch {
        ctx = new AudioContext(); // some browsers refuse a custom rate; MediaPipe resamples
      }
      this.ctx = ctx;
      this.ring = new Float32Array(Math.round(ctx.sampleRate * 0.975));
      this.writePos = 0;

      await ctx.audioWorklet.addModule(`${import.meta.env.BASE_URL}capture-worklet.js`);
      const source = ctx.createMediaStreamSource(this.stream);
      this.node = new AudioWorkletNode(ctx, 'capture-processor');
      this.node.port.onmessage = (e: MessageEvent<Float32Array>) => this.push(e.data);
      source.connect(this.node);
      this.lastChunkAt = performance.now();

      this.stream.getAudioTracks()[0]?.addEventListener('ended', () =>
        this.setStatus('stalled', 'The microphone was disconnected or permission was removed.'),
      );

      this.timer = window.setInterval(() => {
        if (!this.ctx || this.status !== 'listening') return;
        const samples = this.snapshot();
        const frame = classifyWindow(classifier, samples, this.ctx.sampleRate, rms(samples));
        if (frame) this.cb.onFrame(frame);
      }, HOP_MS);

      this.healthTimer = window.setInterval(() => this.checkHealth(), 1000);
      this.setStatus('listening');
    } catch (err) {
      await this.stop();
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow it in the browser address bar and try again.'
          : `Could not start listening: ${(err as Error).message}`;
      this.setStatus('error', msg);
    }
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    if (this.healthTimer) clearInterval(this.healthTimer);
    this.timer = this.healthTimer = null;
    this.node?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.ctx && this.ctx.state !== 'closed') await this.ctx.close();
    this.ctx = null;
    this.node = null;
    this.stream = null;
    this.setStatus('idle');
  }

  /** Records `seconds` of audio and returns one fingerprint per window (for teaching a sound). */
  async record(seconds: number): Promise<Frame[]> {
    const frames: Frame[] = [];
    const original = this.cb.onFrame;
    this.cb.onFrame = (f) => {
      frames.push(f);
      original(f);
    };
    await new Promise((r) => setTimeout(r, seconds * 1000));
    this.cb.onFrame = original;
    return frames;
  }

  private push(chunk: Float32Array) {
    this.lastChunkAt = performance.now();
    if (this.status === 'stalled' && this.ctx?.state === 'running') this.setStatus('listening');
    for (let i = 0; i < chunk.length; i++) {
      this.ring[this.writePos] = chunk[i];
      this.writePos = (this.writePos + 1) % this.ring.length;
    }
  }

  private snapshot(): Float32Array {
    const out = new Float32Array(this.ring.length);
    out.set(this.ring.subarray(this.writePos));
    out.set(this.ring.subarray(0, this.writePos), this.ring.length - this.writePos);
    return out;
  }

  private checkHealth() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    const quietFor = performance.now() - this.lastChunkAt;
    if (quietFor > STALL_MS && this.status === 'listening') {
      this.setStatus('stalled', 'No sound is reaching the app. The tab may be suspended or the microphone stopped.');
    }
  }

  private setStatus(status: ListenerStatus, detail?: string) {
    this.status = status;
    this.cb.onStatus(status, detail);
  }
}

function rms(buf: Float32Array): number {
  // Only the newest ~0.1 s, so the meter reacts quickly.
  const n = Math.min(1600, buf.length);
  let sum = 0;
  for (let i = buf.length - n; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.min(1, Math.sqrt(sum / n) * 4);
}
