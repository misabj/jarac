import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, parseId } from '@/lib/mobile/http';
import { handleAdmin, readJson } from '@/lib/mobile/adminHttp';
import { buildMatch } from '@/lib/mobile/data';
import { updateMatchMeta } from '@/lib/adminTermin';
import { validateMatchPatch } from '@/lib/terminRules';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    const payload = id ? await buildMatch(id) : null;
    return payload ? apiNoStore(payload) : apiError('Utakmica nije pronađena.', 404);
  });
}

/** Edits match details: time (17h/18h), number, selector, venue, notes, counted. */
export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    if (!id) return apiError('Utakmica nije pronađena.', 404);
    const parsed = validateMatchPatch(await readJson(request, 4096));
    if (!parsed.ok) return apiError(parsed.error, 400);
    const found = await updateMatchMeta(id, parsed.value);
    return found ? apiNoStore(await buildMatch(id)) : apiError('Utakmica nije pronađena.', 404);
  });
}
