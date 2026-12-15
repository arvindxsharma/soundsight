import { useEffect, useRef } from 'react';
import type { Priority } from '../sounds';

export interface ActiveAlert {
  key: string;
  eventId: string | null; // null for alerts from a linked person
  soundName: string;
  icon: string;
  colour: string;
  priority: Priority;
  confidence: number;
  at: number;
  durationS: number;
  from?: string; // email of the person whose device heard it (linked viewer)
}

const PRIORITY_TEXT: Record<Priority, string> = {
  critical: 'Urgent',
  normal: 'Alert',
  low: 'Notice',
};

interface Props {
  alerts: ActiveAlert[];
  onDismiss: (a: ActiveAlert, falseAlarm: boolean) => void;
}

/**
 * Full-screen alert card. Meaning is always carried by icon + text + colour, never colour alone.
 * The pulse is slow (one cycle per 2 s, far under the WCAG 2.3.1 limit of 3 flashes per second)
 * and is switched off when the user asks for reduced motion.
 */
export function AlertOverlay({ alerts, onDismiss }: Props) {
  const top = alerts[0];
  const gotIt = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (top) gotIt.current?.focus();
  }, [top?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!top || top.priority === 'critical' || top.durationS <= 0) return;
    const t = setTimeout(() => onDismiss(top, false), top.durationS * 1000);
    return () => clearTimeout(t);
  }, [top, onDismiss]);

  if (!top) return null;

  const time = new Date(top.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <div className={`alert-backdrop priority-${top.priority}`} style={{ ['--alert-colour' as string]: top.colour }}>
      <div
        className="alert-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="alert-title"
        aria-describedby="alert-detail"
      >
        <div className="alert-kind">{PRIORITY_TEXT[top.priority]}</div>
        <div className="alert-icon" aria-hidden="true">
          {top.icon}
        </div>
        <h2 id="alert-title" className="alert-title">
          {top.soundName}
        </h2>
        <p id="alert-detail" className="alert-detail">
          {top.from ? `Heard on ${top.from}'s device at ${time}` : `Heard at ${time}`}, {Math.round(top.confidence * 100)}%
          sure.
          {top.priority === 'critical' && <> This stays until you tap “Got it”.</>}
        </p>
        <div className="alert-actions">
          <button ref={gotIt} className="btn btn-big" onClick={() => onDismiss(top, false)}>
            Got it
          </button>
          {top.eventId && (
            <button className="btn btn-big btn-secondary" onClick={() => onDismiss(top, true)}>
              False alarm
            </button>
          )}
        </div>
        {alerts.length > 1 && (
          <p className="alert-more">
            {alerts.length - 1} more alert{alerts.length > 2 ? 's' : ''} waiting
          </p>
        )}
      </div>
    </div>
  );
}
