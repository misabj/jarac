import { queryOne } from './db';
import { createPlayer, getPlayerById, getPlayers, updatePlayer } from './queries';
import { ConflictError } from './adminTermin';
import { revalidatePublicPages } from './revalidate';
import type { PlayerFieldsInput } from './adminPlayers';
import type { AdminPlayer } from './mobile/types';
import type { Player } from './types';

function toAdminPlayer(p: Player): AdminPlayer {
  return {
    id: Number(p.id),
    slug: p.slug,
    display_name: p.display_name,
    nickname: p.nickname,
    photo_url: p.photo_url,
    first_name: p.first_name,
    last_name: p.last_name,
    position: p.position,
    is_active: Number(p.is_active) === 1,
  };
}

/** All players, active first, then by name. */
export async function listAdminPlayers(): Promise<AdminPlayer[]> {
  const players = await getPlayers();
  return players
    .map(toAdminPlayer)
    .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.display_name.localeCompare(b.display_name, 'sr'));
}

export async function getAdminPlayer(id: number): Promise<AdminPlayer | null> {
  const p = await getPlayerById(id);
  return p ? toAdminPlayer(p) : null;
}

async function assertNameFree(displayName: string, exceptId?: number): Promise<void> {
  const row = await queryOne<{ id: number }>(
    'SELECT id FROM players WHERE display_name = ? AND id <> ? LIMIT 1',
    [displayName, exceptId ?? 0]
  );
  if (row) throw new ConflictError('Igrač sa tim imenom već postoji.');
}

/** Creates a player; the legacy `{display_name}` form is split as "Prezime Ime". */
export async function createAdminPlayer(input: PlayerFieldsInput): Promise<AdminPlayer> {
  let first = input.first_name;
  let last = input.last_name;
  if (!(first && last) && input.display_name) {
    const [l, ...rest] = input.display_name.split(' ');
    last = last || l;
    first = first || rest.join(' ') || l;
  }
  const display = input.display_name || `${last} ${first}`;
  await assertNameFree(display);
  const id = await createPlayer({
    first_name: first!,
    last_name: last!,
    display_name: display,
    nickname: input.nickname ?? null,
    position: input.position ?? null,
    is_active: input.is_active ?? true,
  });
  revalidatePublicPages();
  return (await getAdminPlayer(id))!;
}

/** Updates the given fields; the slug is never changed so links keep working. Null when the player is missing. */
export async function updateAdminPlayer(id: number, input: PlayerFieldsInput): Promise<AdminPlayer | null> {
  if (!(await getPlayerById(id))) return null;
  if (input.display_name) await assertNameFree(input.display_name, id);
  await updatePlayer(id, input);
  revalidatePublicPages();
  return getAdminPlayer(id);
}

export async function setAdminPlayerPhoto(id: number, photoUrl: string | null): Promise<AdminPlayer | null> {
  if (!(await getPlayerById(id))) return null;
  await updatePlayer(id, { photo_url: photoUrl });
  revalidatePublicPages();
  return getAdminPlayer(id);
}
