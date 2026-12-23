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

/** The photo bytes: the raw body (image/jpeg, image/png, image/webp) or a multipart field `photo`. */
async function readPhoto(request: NextRequest): Promise<Uint8Array | null> {
  const type = request.headers.get('content-type') ?? '';
  if (type.startsWith('multipart/form-data')) {
    const file = (await request.formData()).get('photo');
    return file && typeof file !== 'string' ? new Uint8Array(await file.arrayBuffer()) : null;
  }
  return new Uint8Array(await request.arrayBuffer());
}

/**
 * Uploads a new photo (JPG, PNG or WebP, up to 5 MB). The app sends the raw
 * image as the body: the hosting firewall rejects multipart file uploads.
 */
export async function POST(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    const player = id ? await getAdminPlayer(id) : null;
    if (!id || !player) return apiError(NOT_FOUND, 404);

    // Mobile clients may stream the body without a length; the size is checked again below.
    const length = Number(request.headers.get('content-length') || 0);
    if (length > MAX_BODY_BYTES) return apiError(TOO_BIG, 413);

    let bytes: Uint8Array | null;
    try {
      bytes = await readPhoto(request);
    } catch {
      return apiError('Neispravan zahtev.', 400);
    }
    if (!bytes?.length) return apiError('Izaberi fotografiju.', 400);
    if (bytes.length > MAX_PLAYER_PHOTO_BYTES) return apiError(TOO_BIG, 413);

    let url: string;
    try {
      url = await savePlayerPhotoBuffer(bytes, player.display_name);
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
