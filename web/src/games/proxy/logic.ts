// Through the proxy: a transaction exists only where a call passes the proxy, and it ends by what the proxy
// sees come back out. A scene fixes how submit() is reached and how it fails; a call writes the report row,
// the audit row when there is one, then throws. `outcome` says what the table holds afterwards.

export type Scene = {
  via: 'proxy' | 'self';
  visibility: 'public' | 'private';
  throws: 'unchecked' | 'checked';
  rollbackFor: boolean;
  caught: boolean;
  audit: 'none' | 'self' | 'bean';
};

export type Outcome = {
  /** A transaction was begun by the proxy. */
  tx: boolean;
  rolledBack: boolean;
  /** The report row is in the table. */
  report: boolean;
  /** The audit row is in the table (false when there is no audit). */
  audit: boolean;
  says: string;
};

export const SAYS = {
  self: 'The call never met the proxy, so there was no transaction. The row stays.',
  private: 'The proxy does not wrap a private method. No transaction: the row stays.',
  caught: 'The proxy saw no exception, so it committed. The row stays.',
  checked: 'A checked exception: by default the proxy commits. The row stays.',
  auditSelf: 'The audit joined the same transaction and was rolled back with it.',
  auditBean: 'The report was rolled back. The audit ran in its own transaction and stays.',
  rolledBack: 'The proxy saw the exception and rolled back. No row.',
} as const;

export function outcome(s: Scene): Outcome {
  const tx = s.via === 'proxy' && s.visibility === 'public';
  const seen = !s.caught;
  const rolledBack = tx && seen && (s.throws === 'unchecked' || s.rollbackFor);
  const report = !rolledBack;
  const audit = s.audit === 'none' ? false : s.audit === 'self' ? report : true;
  let says: string;
  if (s.via === 'self') says = SAYS.self;
  else if (s.visibility === 'private') says = SAYS.private;
  else if (s.caught) says = SAYS.caught;
  else if (s.throws === 'checked' && !s.rollbackFor) says = SAYS.checked;
  else if (rolledBack && s.audit === 'self') says = SAYS.auditSelf;
  else if (rolledBack && s.audit === 'bean') says = SAYS.auditBean;
  else says = SAYS.rolledBack;
  return { tx, rolledBack, report, audit, says };
}

/** The rows in the table after a call. */
export const rows = (o: Outcome) => (o.report ? 1 : 0) + (o.audit ? 1 : 0);

/** What the table must hold for the level to be solved. */
export type Target = { report: boolean; audit?: boolean };

export const meets = (o: Outcome, t: Target) => o.report === t.report && (t.audit === undefined || o.audit === t.audit);

/** One way of the level's one setting: its label and what it sets in the scene. */
export type Way = { label: string; set: Partial<Scene> };

export type Setup = {
  /** The scene the level fixes; each way overrides the one setting. */
  fixed: Scene;
  /** What the setting is called on the board. */
  setting: string;
  /** Two ways; the level starts on the first. */
  ways: [Way, Way];
  target: Target;
};

export const sceneOf = (setup: Setup, way: number): Scene => ({ ...setup.fixed, ...setup.ways[way].set });

/** Every scene there is: 2 x 2 x 2 x 2 x 2 x 3. */
export function allScenes(): Scene[] {
  const out: Scene[] = [];
  for (const via of ['proxy', 'self'] as const)
    for (const visibility of ['public', 'private'] as const)
      for (const throws of ['unchecked', 'checked'] as const)
        for (const rollbackFor of [false, true])
          for (const caught of [false, true])
            for (const audit of ['none', 'self', 'bean'] as const) out.push({ via, visibility, throws, rollbackFor, caught, audit });
  return out;
}
