// Every game in src/games/<id>/index.ts, listed by build.rs in found.ts: nothing to register by hand. Games load one
// by one at boot (`loadGames`), so a game that fails to load is left out instead of taking the app down.

import { FOUND } from './found.ts';
import { PLANNED } from './planned.ts';
import type { GameDef, PlannedGame } from './types.ts';

const found = FOUND;

/** Filled by `loadGames()` before the app renders. */
export const GAMES: GameDef[] = [];
const byId = new Map<string, GameDef>();

export async function loadGames() {
  const loaded = await Promise.allSettled(Object.entries(found).map(async ([path, load]) => ({ path, game: (await load()).default })));
  GAMES.length = 0;
  byId.clear();
  for (const r of loaded) {
    if (r.status === 'rejected') {
      console.error('A game failed to load', r.reason);
      continue;
    }
    const { path, game } = r.value;
    if (!game?.id || !Array.isArray(game.levels) || !game.levels.length || byId.has(game.id)) {
      console.error(`${path} is not a usable game`);
      continue;
    }
    GAMES.push(game);
    byId.set(game.id, game);
  }
}

export const gameOf = (id: string) => byId.get(id);

/** Designs waiting to be built. One whose id has been built drops out of the list. */
export const waiting = (): PlannedGame[] => PLANNED.filter((p) => !byId.has(p.id));
