// What a game is to the app. A game is a folder under src/games/ whose index.ts default-exports a GameDef;
// the registry finds it by itself. Its rules live in a pure logic.ts (tested in tests/games/), its Board is
// the playable part and talks to the runner through `useRun()`.

import type { ComponentType, LazyExoticComponent } from '../ui/view.ts';

import type { GameMeta, LevelMeta } from '../core/play.ts';

export type Level<Setup = unknown> = LevelMeta & {
  /** Short name in the list of levels: "5 beads". */
  name: string;
  /** The problem and what has to be achieved, in the words an engineer would use. Stands alone. */
  goal: string;
  /** What to do with your hands: the first action, and how the level is finished. */
  how: string;
  /** What this level counts, when it differs from the game's `aim`. */
  aim?: string;
  /** Shown on request. Taking it holds the run to two marks. */
  hint?: string;
  /** What this level showed, said after it is solved. One or two sentences. */
  insight?: string;
  /** The size of the input, for the growth chart at the end. */
  n?: number;
  setup: Setup;
};

export type Lesson = {
  /** The idea the game is built on, said plainly once it has been played: two or three sentences. */
  principle: string;
  /** What an interviewer calls it. */
  name: string;
  /** How it comes up in the room. */
  interview?: string;
  /** The same thing as code. Java unless the topic is another language. */
  code?: string;
  /** Curves to draw the player's results against: how the cost grows with the size of the input. */
  curves?: { label: string; f: (n: number) => number }[];
};

export type BoardProps<Setup = unknown> = { level: Level<Setup> };

export type GameDef<Setup = any> = Omit<GameMeta, 'levels'> & {
  /** One line under the title in lists: what you do, not what you learn. */
  pitch: string;
  /** What one spent bead is: ['weighing', 'weighings']. */
  counts: [one: string, many: string];
  /** What the count counts and which way is good, in one or two short sentences. Shown on every level. */
  aim: string;
  lesson: Lesson;
  levels: Level<Setup>[];
  Board: LazyExoticComponent<ComponentType<BoardProps<Setup>>> | ComponentType<BoardProps<Setup>>;
};

/** A game that is designed but not built: it shows in the map so the whole curriculum can be seen. */
export type PlannedGame = Pick<GameMeta, 'id' | 'title' | 'track' | 'unit' | 'concepts'> & { pitch: string };
