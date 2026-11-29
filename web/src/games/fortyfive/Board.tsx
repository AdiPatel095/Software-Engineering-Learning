// Forty-five minutes: the coding round, drawn by the board both round games share.

import { createElement, Fragment } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';
import type { BoardProps } from '../types.ts';
import { RoundBoard } from '../whiteboard/RoundBoard.tsx';
import type { Setup } from './index.ts';

css('games/fortyfive/fortyfive.css');

export default function Board({ level }: BoardProps<Setup>) {
  return <RoundBoard level={level.setup} />;
}
