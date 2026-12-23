import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, parseId } from '@/lib/mobile/http';
import { handleAdmin, readJson } from '@/lib/mobile/adminHttp';
import { buildMatch } from '@/lib/mobile/data';
import { getMatchById } from '@/lib/queries';
import { saveAliases, syncMatchLineup } from '@/lib/adminTermin';
import { parseAliases, validateLineupBody } from '@/lib/terminRules';

export const dynamic = 'force-dynamic';

/** Replaces the lineup; 409 with `players` when it would remove players who have stats. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    if (!id || !(await getMatchById(id))) return apiError('Utakmica nije pronađena.', 404);
    const body = await readJson(request, 8192);
    const parsed = validateLineupBody(body);
    if (!parsed.ok) return apiError(parsed.error, 400);
    const { confirm, ...teams } = parsed.value;
    await syncMatchLineup(id, teams, confirm);
    await saveAliases(parseAliases((body as { aliases?: unknown }).aliases));
    return apiNoStore(await buildMatch(id));
  });
}
