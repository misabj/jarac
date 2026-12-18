/**
 * One-off: downscales existing player photos to max 400px (same filenames,
 * so DB photo_url values stay valid). Originals are copied to a backup
 * folder first. Uses `sharp`, which ships with Next.js as an optional dep.
 *
 *   npm run shrink:photos            -> public/images/players
 *   npm run shrink:photos -- <dir>   -> any folder (e.g. PLAYER_PHOTOS_DIR copy)
 *   MAX_SIZE=1600 npm run shrink:photos -- public/images/gallery
 */
import { readdir, readFile, writeFile, mkdir, copyFile, stat } from 'fs/promises';
import path from 'path';
import sharp from 'sharp';

const MAX = Number(process.env.MAX_SIZE) || 400;
const dir = path.resolve(process.argv[2] || path.join(process.cwd(), 'public', 'images', 'players'));
const backupDir = path.join(process.cwd(), '_player_photos_originals');

async function main() {
  await mkdir(backupDir, { recursive: true });
  const files = (await readdir(dir)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
  let before = 0;
  let after = 0;

  for (const file of files) {
    const src = path.join(dir, file);
    const input = await readFile(src);
    const meta = await sharp(input).metadata();
    before += input.length;
    if (Math.max(meta.width ?? 0, meta.height ?? 0) <= MAX && input.length < (MAX > 400 ? 400 : 120) * 1024) {
      after += input.length;
      continue;
    }

    const backup = path.join(backupDir, file);
    await stat(backup).catch(() => copyFile(src, backup));

    const pipeline = sharp(input).rotate().resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true });
    const ext = path.extname(file).toLowerCase();
    const out =
      ext === '.png'
        ? await pipeline.png({ compressionLevel: 9, palette: true }).toBuffer()
        : ext === '.webp'
          ? await pipeline.webp({ quality: 82 }).toBuffer()
          : await pipeline.jpeg({ quality: 82, mozjpeg: true }).toBuffer();

    if (out.length < input.length) {
      await writeFile(src, out);
      after += out.length;
      console.log(`${file}: ${Math.round(input.length / 1024)}KB -> ${Math.round(out.length / 1024)}KB`);
    } else {
      after += input.length;
    }
  }

  console.log(`\nTotal: ${Math.round(before / 1024)}KB -> ${Math.round(after / 1024)}KB (${files.length} files)`);
  console.log(`Originals backed up in: ${backupDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
