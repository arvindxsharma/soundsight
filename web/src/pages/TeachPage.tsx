import { useState } from 'react';
import type { AppContext } from '../App';
import { averageVectors, bestWindow } from '../engine/prototypes';

const SAMPLE_SECONDS = 3;
const MIN_SAMPLES = 3;
const ICONS = ['🔔', '🎵', '📟', '⏰', '🚪', '🫖', '🧺', '🔊'];

export function TeachPage({ ctx }: { ctx: AppContext }) {
  const { listener, status, store, customSounds, reload } = ctx;
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(ICONS[0]);
  const [samples, setSamples] = useState<number[][]>([]);
  const [recording, setRecording] = useState(false);
  const [message, setMessage] = useState<string>();

  async function recordSample() {
    setMessage(undefined);
    if (status !== 'listening') await listener.start();
    if (!listener.isRunning) {
      setMessage('The microphone could not start.');
      return;
    }
    setRecording(true);
    const frames = await listener.record(SAMPLE_SECONDS);
    setRecording(false);
    const silenceIndex = frames[0]?.silenceIndex ?? 0;
    const best = bestWindow(
      frames.map((f) => f.vector),
      silenceIndex,
    );
    if (!best || (best[silenceIndex] ?? 0) > 0.6) {
      setMessage('That sample was too quiet. Make the sound closer to the microphone and try again.');
      return;
    }
    setSamples((s) => [...s, best]);
    setMessage(`Sample ${samples.length + 1} saved.`);
  }

  async function save() {
    try {
      await store.addCustomSound({
        name: name.trim(),
        icon,
        prototype: averageVectors(samples),
        sampleCount: samples.length,
      });
      setSamples([]);
      setName('');
      setMessage(`“${name.trim()}” is ready. Turn it on and set its priority in Sounds.`);
      await reload();
    } catch (e) {
      setMessage(`Could not save: ${(e as Error).message}`);
    }
  }

  async function remove(id: string) {
    await store.deleteCustomSound(id);
    await reload();
  }

  return (
    <section aria-labelledby="teach-title">
      <h1 id="teach-title">Teach a sound</h1>
      <p className="lead">
        Teach SoundSight a sound from your own home, like your doorbell chime or your washing machine. Record it{' '}
        {MIN_SAMPLES} to 10 times. Only a list of numbers that describes the sound is saved, never the recording.
      </p>

      <div className="card">
        <label className="field">
          <span>Name of the sound</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: My doorbell" maxLength={40} />
        </label>
        <fieldset className="field">
          <legend>Picture</legend>
          <div className="icon-picker">
            {ICONS.map((i) => (
              <label key={i} className={icon === i ? 'icon-opt selected' : 'icon-opt'}>
                <input type="radio" name="icon" value={i} checked={icon === i} onChange={() => setIcon(i)} />
                <span aria-hidden="true">{i}</span>
                <span className="visually-hidden">Icon {i}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="row-wrap">
          <button className="btn" onClick={recordSample} disabled={recording || samples.length >= 10}>
            {recording ? `Recording for ${SAMPLE_SECONDS} seconds… make the sound now` : `Record sample ${samples.length + 1}`}
          </button>
          <button className="btn btn-secondary" onClick={() => setSamples([])} disabled={!samples.length || recording}>
            Start over
          </button>
          <button
            className="btn"
            onClick={save}
            disabled={samples.length < MIN_SAMPLES || !name.trim() || recording}
          >
            Save sound ({samples.length}/{MIN_SAMPLES}+ samples)
          </button>
        </div>
        <p role="status" className="hint">
          {message}
        </p>
      </div>

      <h2>Your sounds</h2>
      {customSounds.length === 0 ? (
        <p>You have not taught any sounds yet.</p>
      ) : (
        <ul className="plain-list">
          {customSounds.map((c) => (
            <li key={c.id} className="card row-wrap">
              <span aria-hidden="true">{c.icon}</span> <strong>{c.name}</strong> · {c.sampleCount} samples
              <button className="btn btn-secondary" onClick={() => void remove(c.id)}>
                Delete {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
