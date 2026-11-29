// JSX for the app's own renderer (view.ts): tsc compiles every tag to `createElement(...)`.
import type { FC, Intrinsics, Key, VNode } from './view.ts';

declare global {
  namespace JSX {
    type Element = VNode;
    type ElementType = string | FC<any>;
    interface ElementChildrenAttribute {
      children: {};
    }
    interface IntrinsicAttributes {
      key?: Key | null;
    }
    interface IntrinsicElements extends Intrinsics {}
  }
}
