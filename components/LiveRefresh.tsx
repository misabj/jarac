'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const INTERVAL_MS = 10_000;

/**
 * While the match is being played (start .. end), refreshes the server-rendered page every 10 s
 * when the tab is visible, and shows a small "Uživo" badge. Outside that window it renders nothing.
 */
export function LiveRefresh({ startsAt, endsAt }: { startsAt: number; endsAt: number }) {
  const router = useRouter();
  const [live, setLive] = useState(false);

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const isLive = now >= startsAt && now < endsAt;
      setLive(isLive);
      if (isLive && document.visibilityState === 'visible') router.refresh();
    };
    const check = () => setLive(Date.now() >= startsAt && Date.now() < endsAt);
    check();
    const id = window.setInterval(tick, INTERVAL_MS);
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [router, startsAt, endsAt]);

  if (!live) return null;
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-danger/40 bg-danger/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-danger">
      <span className="h-2 w-2 rounded-full bg-danger animate-pulse" />
      Uživo
    </span>
  );
}
