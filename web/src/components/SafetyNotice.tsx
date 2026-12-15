import { useEffect, useRef } from 'react';

export function SafetyNotice({ onClose }: { onClose: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => btn.current?.focus(), []);
  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="safety-title">
        <h2 id="safety-title">Before you start</h2>
        <p>
          <strong>SoundSight is a prototype.</strong> It helps you notice sounds, but it can miss them. It is{' '}
          <strong>not</strong> a replacement for a certified smoke alarm, a visual (strobe) smoke alarm or a
          bed shaker.
        </p>
        <ul>
          <li>Your microphone sound is checked on this device. It is never sent or saved.</li>
          <li>If the app stops listening, you will see a red “Not listening” warning.</li>
          <li>Keep this tab open. Phones stop the microphone when the screen locks.</li>
        </ul>
        <button ref={btn} className="btn btn-big" onClick={onClose}>
          I understand
        </button>
      </div>
    </div>
  );
}
