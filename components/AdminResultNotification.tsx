'use client';

import { useState, useTransition } from 'react';
import { sendResultNotificationAction } from '@/app/admin/actions';
import type { ResultNotificationPreview } from '@/lib/notifications/results';

interface Props {
  matchId: number;
  preview: ResultNotificationPreview;
}

function formatSentAt(value: string): string {
  const [date, time] = value.split(' ');
  const [, m, d] = date.split('-');
  return `${Number(d)}.${Number(m)}. u ${time.slice(0, 5)}`;
}

export function AdminResultNotification({ matchId, preview }: Props) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const { message, deviceCount, lastSent, started } = preview;
  const disabled = pending || !started || deviceCount === 0;

  function send() {
    if (lastSent && !window.confirm('Rezultat ove utakmice je već poslat. Poslati ispravku svima?')) return;
    setResult(null);
    start(async () => {
      setResult(await sendResultNotificationAction(matchId));
    });
  }

  return (
    <section className="mt-8">
      <div className="mb-3">
        <div className="stat-label">Aplikacija</div>
        <h2 className="mt-1 font-display text-2xl font-bold">Obaveštenje o rezultatu</h2>
      </div>
      <div className="card p-5 space-y-4">
        <div className="rounded-xl border border-border bg-background/60 p-4">
          <div className="font-semibold">{message.title}</div>
          <pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-muted">{message.body}</pre>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-muted space-y-0.5">
            <div>Prijavljenih uređaja: <span className="font-semibold text-text">{deviceCount}</span></div>
            <div>
              {!started
                ? 'Dugme se otključava kad utakmica počne.'
                : lastSent
                  ? `Rezultat poslat: ${formatSentAt(lastSent.created_at)} (${lastSent.sent_count} uređaja)`
                  : 'Rezultat još nije poslat.'}
            </div>
          </div>
          <button type="button" className="btn-primary text-sm" onClick={send} disabled={disabled}>
            {pending ? 'Šaljem…' : lastSent ? 'Pošalji ispravku' : 'Pošalji rezultat'}
          </button>
        </div>

        {result && (
          <p role="status" className={`text-sm font-medium ${result.ok ? 'text-primary' : 'text-danger'}`}>
            {result.message}
          </p>
        )}
      </div>
    </section>
  );
}
