// A game on the whole screen: `/game/<id>` opens it at the level to play next, `/game/<id>/<n>` at level n,
// `/game/<id>/prove` at its last level, to show the idea is already known, `/game/<id>/call` at the level to
// call before playing (the fewest it can take is said first; with no level to call it is `/game/<id>`).

import { createElement, Fragment, useRef } from '../../ui/view.ts';

import { useRoute } from '../../app/router.ts';
import { gameProgress } from '../../core/play.ts';
import { callLevel } from '../../core/sessions.ts';
import { setStudyArea, useLearner } from '../../data/store.ts';
import { Runner } from '../../games/kit/run.tsx';
import { gameOf } from '../../games/registry.ts';
import { Press } from '../../ui/kit.tsx';

export default function GamePage() {
  const { rest, go, back } = useRoute();
  const game = gameOf(rest[0] ?? '');
  const state = useLearner((s) => s.state);
  // The level to call is chosen once when the address is opened: the run that follows changes what it would be.
  const called = useRef<{ key: string; index: number } | null>(null);
  const key = rest.join('/');
  if (game && rest[1] === 'call' && called.current?.key !== key) called.current = { key, index: callLevel(state, game) };
  if (!game) {
    return (
      <div className="failed">
        <h1 className="t-title">No game at this address</h1>
        <Press onClick={() => go('/play', { replace: true })}>See every game</Press>
      </div>
    );
  }
  setStudyArea(game.track);
  const asked = Number(rest[1]);
  const call = rest[1] === 'call' && (called.current?.index ?? -1) >= 0;
  const index = call ? called.current!.index : Number.isInteger(asked) && asked >= 1 && asked <= game.levels.length ? asked - 1 : gameProgress(state, game).next;
  return <Runner game={game} index={index} prove={rest[1] === 'prove'} call={call} onExit={() => back(`/play/${game.track}`)} onLevel={(i) => go(`/game/${game.id}/${i + 1}`, { replace: true })} />;
}
