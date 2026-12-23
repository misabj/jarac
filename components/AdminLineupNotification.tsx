'use client';

import { useState, useTransition } from 'react';
import { sendLineupNotificationAction } from '@/app/admin/actions';
import type { LineupNotificationPreview } from '@/lib/notifications/lineups';

interface Props {
  matchId: number;
  preview: LineupNotificationPreview;
}

function formatSentAt(value: string): string {
  // MySQL TIMESTAMP as 'YYYY-MM-DD HH:MM:SS' (dateStrings), shown as 'DD.MM. u HH:MM'.
  const [date, time] = value.split(' ');
  const [, m, d] = date.split('-');
  return `${Number(d)}.${Number(m)}. u ${time.slice(0, 5)}`;
}

export function AdminLineupNotification({ matchId, preview }: Props) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const { message, deviceCount, lastSent } = preview;
  const disabled = pending || !message || deviceCount === 0;

  function send() {
    if (lastSent && !window.confirm('Obaveštenje za ovaj dan je već poslato. Poslati izmenu postava svima?')) return;
    setResult(null);
    start(async () => {
      setResult(await sendLineupNotificationAction(matchId));
    });
  }

  return (
    <section className="mt-8">
      <div className="mb-3">
        <div className="stat-label">Aplikacija</div>
        <h2 className="mt-1 font-display text-2xl font-bold">Obaveštenje o postavama</h2>
      </div>
      <div className="card p-5 space-y-4">
        {message ? (
          <div className="rounded-xl border border-border bg-background/60 p-4">
            <div className="font-semibold">{message.title}</div>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-muted">{message.body}</pre>
          </div>
        ) : (
          <p className="text-sm text-muted">Nema unetih postava za ovaj dan. Rasporedi igrače u Bele i Šarene pa pošalji obaveštenje.</p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-muted space-y-0.5">
            <div>Prijavljenih uređaja: <span className="font-semibold text-text">{deviceCount}</span></div>
            <div>
              {lastSent
                ? `Poslednje slanje za ovaj dan: ${formatSentAt(lastSent.created_at)} (${lastSent.sent_count} uređaja)`
                : 'Za ovaj dan još nije poslato.'}
            </div>
            <div className="text-xs">Obaveštenje obuhvata sve termine tog dana koji imaju postavu.</div>
          </div>
          <button type="button" className="btn-primary text-sm" onClick={send} disabled={disabled}>
            {pending ? 'Šaljem…' : lastSent ? 'Pošalji izmenu' : 'Pošalji obaveštenje'}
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
