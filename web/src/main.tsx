import { createElement, render } from './ui/view.ts';
import { Root } from './app/Root.tsx';
import { register } from './app/offline.ts';

render(<Root />, document.getElementById('root')!);
register();
