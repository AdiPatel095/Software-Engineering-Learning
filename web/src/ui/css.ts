// Stylesheets that come with a part of the app: a module calls `css('<path under web/src>')` when it loads, and
// the sheet is linked into the page in that order, once. So a place or a game brings its own styles when it is
// first shown, after the ones it builds on, and a screen never sees the rules of parts not yet loaded: the
// cascade is the one each part was designed against. Lazily loaded parts wait for their sheets (`stylesReady`)
// before they are drawn. The design itself (fonts, theme, kit, frame) is linked in index.html.

const linked = new Set<string>();
const pending = new Set<Promise<void>>();

export function css(path: string) {
  if (typeof document === 'undefined') return;
  const href = `/css/${path}`;
  if (linked.has(href) || document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) {
    linked.add(href);
    return;
  }
  linked.add(href);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  const done = new Promise<void>((resolve) => {
    link.onload = () => resolve();
    link.onerror = () => resolve();
  });
  pending.add(done);
  void done.then(() => pending.delete(done));
  document.head.appendChild(link);
}

/** Resolves once every stylesheet asked for so far has arrived (or failed). */
export function stylesReady(): Promise<void> {
  return Promise.all([...pending]).then(() => undefined);
}
