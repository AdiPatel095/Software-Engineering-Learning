import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Scene, Setup, Target, Way } from './logic.ts';

const HINT = 'A transaction begins when a call passes the proxy, and ends by what the proxy sees come back out.';

const BASE: Scene = { via: 'proxy', visibility: 'public', throws: 'unchecked', rollbackFor: false, caught: false, audit: 'none' };

const level = (id: string, name: string, fixed: Partial<Scene>, setting: string, ways: [Way, Way], target: Target, goal: string, how: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: 1,
  fair: 2,
  goal,
  how,
  hint: HINT,
  insight,
  setup: { fixed: { ...BASE, ...fixed, ...ways[0].set }, setting, ways, target },
});

const game: GameDef<Setup> = {
  id: 'proxy',
  title: 'Through the proxy',
  pitch: 'Make a failed call leave the table as it should be.',
  track: 'fundamentals',
  unit: 'fn-java',
  concepts: ['fn-java-transactional'],
  minutes: 6,
  counts: ['call', 'calls'],
  aim: 'A call is one press of Call. One is the fewest.',
  levels: [
    level(
      'self',
      'Called from inside',
      {},
      'submit() is called as',
      [
        { label: 'this.submit()', set: { via: 'self' } },
        { label: 'reports.submit()', set: { via: 'proxy' } },
      ],
      { report: false },
      'Spring @Transactional: submit() saves a report and then fails. After the failure the table must hold no report row.',
      'Set the scene: tap this.submit() or reports.submit() for how submit() is called. Then press Call; no report row ends it.',
      'Called with this, the method was never wrapped, so each write was final. Called through the bean, the proxy began a transaction and rolled it back.',
    ),
    level(
      'checked',
      'A checked exception',
      { throws: 'checked' },
      'the annotation',
      [
        { label: '@Transactional', set: { rollbackFor: false } },
        { label: '@Transactional(rollbackFor = ...)', set: { rollbackFor: true } },
      ],
      { report: false },
      'Spring @Transactional: submit() saves a report and then fails with a checked exception. After the failure the table must hold no report row.',
      'Set the scene: tap one of the two annotations on submit(). Then press Call; no report row in the table ends it.',
      'By default only unchecked exceptions roll back, so the checked one committed the work. rollbackFor names it as a reason to roll back.',
    ),
    level(
      'private',
      'A private method',
      {},
      'the method is',
      [
        { label: 'private', set: { visibility: 'private' } },
        { label: 'public', set: { visibility: 'public' } },
      ],
      { report: false },
      'Spring @Transactional: the annotated submit() saves a report and then fails. After the failure the table must hold no report row.',
      'Set the scene: tap private or public for the method. Then press Call; no report row in the table ends it.',
      'A proxy can only wrap what a caller outside can reach. On a private method the annotation did nothing.',
    ),
    level(
      'audit',
      'The audit row',
      {},
      'the audit is written by',
      [
        { label: 'this.audit()', set: { audit: 'self' } },
        { label: 'audit.record()', set: { audit: 'bean' } },
      ],
      { report: false, audit: true },
      'Spring @Transactional: submit() saves a report and an audit row marked REQUIRES_NEW, then fails. Afterwards the audit row must be there and the report row not.',
      'Set the scene: tap this.audit() or audit.record() for who writes the audit. Then press Call; the right table ends it.',
      'REQUIRES_NEW on a method called with this did nothing: the audit joined the outer transaction. Called through its own bean, it got its own transaction and stayed.',
    ),
    level(
      'swallowed',
      'Caught inside',
      {},
      'the exception is',
      [
        { label: 'caught and logged', set: { caught: true } },
        { label: 'left to leave the method', set: { caught: false } },
      ],
      { report: false },
      'Spring @Transactional: submit() saves a report, then fails and catches its own exception to log it. After the failure the table must hold no report row.',
      'Set the scene: tap caught and logged or left to leave the method. Then press Call; no report row in the table ends it.',
      'The method swallowed the exception, so the proxy saw a normal return and committed. An exception rolls back only if it gets out.',
    ),
  ],
  lesson: {
    name: '@Transactional lives in the proxy',
    principle:
      'Spring does not change your method. It wraps the bean in a proxy that begins a transaction when a call passes through and commits or rolls back on the way out. A call from inside the same class never meets the proxy, and a private method is never wrapped. By default only an unchecked exception rolls back, and an exception caught inside the method is one the proxy never sees. REQUIRES_NEW gives a method its own transaction only when it is called through its own bean\'s proxy.',
    interview:
      'Draw controller, proxy, service, with begin and commit or rollback on the proxy. Then give the traps in one breath: self-invocation, private methods, checked exceptions without rollbackFor, swallowed exceptions. For REQUIRES_NEW add its cost: a second connection, which can drain the pool under load.',
    code: `@Service
class ReportService {
  private final AuditService audit; // a bean

  @Transactional(
      rollbackFor = ValidationException.class)
  public void submit(Report r)
      throws ValidationException {
    repo.save(r);
    audit.record(r.id(), "SUBMITTED");
    validate(r);   // checked: now rolls back
  }
}

@Service
class AuditService {
  @Transactional(
      propagation = Propagation.REQUIRES_NEW)
  public void record(long id, String e) {
    auditRepo.save(new Audit(id, e));
  }                // survives the rollback
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
