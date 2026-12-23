import { revalidatePath } from 'next/cache';

/** Public pages that show match results and stats. */
export function revalidatePublicPages(): void {
  revalidatePath('/');
  revalidatePath('/players');
  revalidatePath('/players/[slug]', 'page');
  revalidatePath('/standings');
  revalidatePath('/matches');
  revalidatePath('/matches/[id]', 'page');
}

/** After a change to one match: public pages plus its own admin and public pages. */
export function revalidateMatch(matchId: number): void {
  revalidatePublicPages();
  revalidatePath(`/admin/matches/${matchId}`);
  revalidatePath(`/matches/${matchId}`);
}
