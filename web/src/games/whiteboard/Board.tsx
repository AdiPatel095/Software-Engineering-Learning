// The board: the design round, drawn by the board both round games share.

import { createElement, Fragment } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { RoundBoard } from './RoundBoard.tsx';

css('games/whiteboard/whiteboard.css');

export default function Board({ level }: BoardProps<Setup>) {
  return <RoundBoard level={level.setup} />;
}
