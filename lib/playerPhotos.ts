import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import slugify from 'slugify';
import { detectImageType, MAX_PLAYER_PHOTO_BYTES } from './adminPlayers';

/**
 * Folder u kome se čuvaju upload-ovane fotografije igrača.
 *
 * Podrazumevano `public/images/players/` (radi lokalno i na produkciji).
 * Na produkciji (Next `output: 'standalone'` na cPanel/DreamWeb) statičko
 * serviranje `public/` foldera ne pronalazi fajlove upisane u runtime-u, pa
 * ih servira route handler koji čita direktno sa diska (vidi
 * `app/images/players/[file]/route.ts`). Da bi slike preživele redeploy,
 * postavi env varijablu `PLAYER_PHOTOS_DIR` na apsolutnu, upisivu putanju
 * van build outputa (npr. `/home/USER/jarac_uploads/players`).
 */
export function getPlayerPhotosDir(): string {
  const configured = process.env.PLAYER_PHOTOS_DIR?.trim();
  if (configured) return configured;
  return path.join(process.cwd(), 'public', 'images', 'players');
}

/**
 * Saves an uploaded player photo and returns its public URL
 * (e.g. /images/players/nikolic-milos-172839.jpg). The format comes from the
 * file's first bytes, never from its name or MIME type.
 */
export async function savePlayerPhotoBuffer(buf: Uint8Array, nameHint: string): Promise<string> {
  if (buf.length > MAX_PLAYER_PHOTO_BYTES) throw new Error('Fotografija je prevelika (maks. 5 MB).');
  const ext = detectImageType(buf);
  if (!ext) throw new Error('Dozvoljene su samo slike (JPG, PNG, WebP).');

  const base = slugify(nameHint || 'player', { lower: true, strict: true, locale: 'sr' }) || 'player';
  const filename = `${base}-${Date.now()}.${ext}`;
  const dir = getPlayerPhotosDir();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), buf);
  return `/images/players/${filename}`;
}
