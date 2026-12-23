import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, parseId } from '@/lib/mobile/http';
import { handleAdmin } from '@/lib/mobile/adminHttp';
import { MAX_PLAYER_PHOTO_BYTES } from '@/lib/adminPlayers';
import { getAdminPlayer, setAdminPlayerPhoto } from '@/lib/adminPlayersDb';
import { savePlayerPhotoBuffer } from '@/lib/playerPhotos';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };
const NOT_FOUND = 'Igrač nije pronađen.';
const TOO_BIG = 'Fotografija je prevelika (maks. 5 MB).';
/** Multipart overhead on top of the photo itself. */
const MAX_BODY_BYTES = MAX_PLAYER_PHOTO_BYTES + 64 * 1024;

/** Uploads a new photo: multipart field `photo` (JPG, PNG or WebP, up to 5 MB). */
export async function POST(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    const player = id ? await getAdminPlayer(id) : null;
    if (!id || !player) return apiError(NOT_FOUND, 404);

    // Mobile clients may stream the body without a length; the file size is checked again below.
    const length = Number(request.headers.get('content-length') || 0);
    if (length > MAX_BODY_BYTES) return apiError(TOO_BIG, 413);

    let file: FormDataEntryValue | null;
    try {
      file = (await request.formData()).get('photo');
    } catch {
      return apiError('Neispravan zahtev.', 400);
    }
    if (!file || typeof file === 'string' || !file.size) return apiError('Izaberi fotografiju.', 400);
    if (file.size > MAX_PLAYER_PHOTO_BYTES) return apiError(TOO_BIG, 413);

    let url: string;
    try {
      url = await savePlayerPhotoBuffer(new Uint8Array(await file.arrayBuffer()), player.display_name);
    } catch (error) {
      return apiError(error instanceof Error ? error.message : 'Fotografija nije sačuvana.', 400);
    }
    return apiNoStore(await setAdminPlayerPhoto(id, url));
  });
}

/** Removes the photo from the player (the file stays on disk, like on the website). */
export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    const player = id ? await setAdminPlayerPhoto(id, null) : null;
    return player ? apiNoStore(player) : apiError(NOT_FOUND, 404);
  });
}
