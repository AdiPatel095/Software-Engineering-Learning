import type { Unit } from '../../types.ts';

// The public sample for the projects track: SEL itself, the one project everyone who runs this checkout can
// read the code of. Your own projects go in the personal overlay, which replaces this track's index.ts
// (README, "Your own content").
export const selSample: Unit = {
  id: 'pj-sel',
  track: 'projects',
  title: 'SEL: a sample project to explain',
  icon: 'SEL',
  blurb: 'Practise explaining a real codebase: SEL keeps every change as an event, replays one log on every device and syncs offline-first.',
  concepts: [
    {
      id: 'pj-sel-event-sourcing',
      title: 'Event sourcing and the pure reducer',
      hook: 'You can explain why SEL stores events instead of state, what makes a reducer safe to replay anywhere, and how read models fit in.',
      predict: {
        prompt: 'Your phone (offline) records 10 answers while the web app records 5. Both then sync a full state blob to the server. What ends up on the server?',
        options: ['All 15 answers', 'Whichever device synced last: 10 or 5 answers', 'An error'],
        reveal: "With a state blob and last-writer-wins, one device's progress silently disappears. With an event log, the server keeps the union of both devices' events, and replaying the union counts all 15.",
      },
      explain: {
        story: {
          body: [
            "A bank does not store your balance and overwrite it. It stores every transaction, and the balance is the sum. If two branches record transactions at the same time, the bank keeps both and the balance comes out right. That is event sourcing.",
            "In SEL every change is an Event: onboard, answer, conceptDone, lensClicked, rehearse, assess, time, and so on. Learner state is apply(state, event, at) folded over the whole log. Because state is derived, two devices that have the same events always compute the same state, no matter where or when they last synced.",
          ],
          takeaway: 'Store facts, derive state. Merging facts is easy; merging states is not.',
        },
        math: {
          body: [
            "Definition: state = fold(apply, initialState(), sort(log, by (at, id))). For this to be the same everywhere, apply must be deterministic and pure: no Date.now(), no Math.random(), no I/O inside it. Time comes in as the at argument, so 'next review due' is computed from the event's own time, the same on every device.",
            "Cost: a full replay is O(n) in the number of events. Appending an event that sorts after everything already applied is O(1) extra work: apply it to the current state. Only an out-of-order arrival forces the O(n) replay.",
            "CQRS-ish read models: the write side is just 'append an event'. The read side is derived views computed from state: concept mastery, track mastery, company readiness, the study plan, minutes per day. You can add a new view later and compute it over the full history without migrating anything.",
          ],
          formula: 'state = fold(apply, init, sort(log, (at, id)))\napply: (state, event, at) -> state   pure, deterministic\nappend in order: O(1) · out-of-order: replay O(n)',
          takeaway: 'Purity is the contract that makes replay anywhere give the same answer.',
        },
        visual: {
          body: [
            "Draw the log as a tape, the reducer as a machine the tape runs through, and the read models hanging off the resulting state.",
          ],
          code: `log (sorted by at, id)
[onboard][answer][answer][lensClicked][time 15s][conceptDone][assess]...
     |
     v   apply(state, event, at)   pure: no clock, no random, no I/O
 LearnerState { questions(box, due), concepts, lenses, time, xp, ... }
     |
     +--> conceptMastery / trackMastery
     +--> readiness(company)  = sum w_track x mastery_track
     +--> plan / next lesson  = max w x (1 - mastery)
     +--> minutes per day, streak`,
        },
        example: {
          body: [
            "Bug to avoid: suppose apply computed due = Date.now() + 1 day for a correct answer. The phone replays the log on Monday and the web replays the same log on Wednesday, so they disagree about when the question is due. Using the event's at instead makes both say 'due Tuesday'.",
            "Schema evolution: events live forever, so the reducer must keep understanding old shapes. Add optional fields with defaults, never repurpose a field, and if a shape must change, add a new event type or upcast old events when reading. That is the event-sourcing version of a database migration.",
          ],
          takeaway: 'Never read the wall clock in a reducer; the event carries its own time.',
        },
      },
      checks: [
        {
          id: 'pj-sel-event-sourcing-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Spot the bug in this reducer case.',
          context: "case 'answer': {\n  const box = e.correct ? q.box + 1 : 0;\n  const due = Date.now() + BOX_MINUTES[box] * 60_000;\n  return { ...s, questions: { ...s.questions, [e.questionId]: { ...q, box, due } } };\n}",
          options: [
            { text: 'It reads the wall clock, so replaying the same log at a different time gives a different state', correct: true, why: 'Use the at argument. Reducers must be pure for replay to converge.' },
            { text: 'It copies objects instead of mutating', why: 'Copying is correct for an immutable reducer.' },
            { text: 'Wrong answers should keep the box', why: 'In Leitner, a miss sends the card back to box 0. That part is fine.' },
          ],
        },
        {
          id: 'pj-sel-event-sourcing-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What is the main advantage of syncing events over syncing a state blob for two devices used offline?',
          options: [
            { text: 'Events from both devices can be unioned and replayed, so no progress is lost; blobs force one device\'s state to overwrite the other', correct: true, why: 'Union of facts merges cleanly. Last-writer-wins on blobs drops work.' },
            { text: 'Events are smaller on the wire', why: 'Sometimes, but not the reason. Correct merging is the reason.' },
            { text: 'Blobs cannot be stored in SQLite', why: 'They can. The problem is merging, not storage.' },
          ],
        },
        {
          id: 'pj-sel-event-sourcing-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You want a new "accuracy by weekday" chart. What does event sourcing let you do?',
          options: [
            { text: 'Write a new read model and compute it over the full history, including events recorded before the feature existed', correct: true, why: 'The facts were stored; any new view can be derived from them.' },
            { text: 'Nothing; it only applies to new data', why: 'That is the limitation of state-only storage, not event logs.' },
            { text: 'Migrate the state blob on every device', why: 'There is no blob to migrate; state is derived.' },
          ],
        },
        {
          id: 'pj-sel-event-sourcing-q4',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer asks: "What is the cost of event sourcing here?" Best answer?',
          options: [
            { text: 'Replay is O(n) and the log grows forever, the reducer must stay pure and backward-compatible with old event shapes, and queries need derived read models. At one user that is cheap; at scale you add snapshots and compaction', correct: true, why: 'Names the real costs and the standard mitigations.' },
            { text: 'There is no cost', why: 'Every pattern has costs. Saying none is a red flag.' },
            { text: 'It requires Kafka', why: 'Event sourcing is a modelling choice, not a product. SEL uses SQLite and local storage.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'pj-sel-event-sourcing-r1',
          prompt: 'Why event sourcing instead of syncing a state blob?',
          seconds: 60,
          outline: [
            'Two devices used offline: blobs mean last-writer-wins loses progress',
            'Events are facts; union them and replay',
            'Pure deterministic reducer, sorted by (at, id), so every device converges',
            'Bonus: history for free, new read models over old data',
            'Costs: O(n) replay, schema evolution, snapshots at scale',
          ],
          model: "SEL is used on a phone, often offline, and in a browser, so two devices change the same learner state independently. If they synced a state blob, whichever device synced last would win and the other's progress would just disappear. With events, each device appends facts, the server keeps the union, and every device folds the same sorted log through the same pure reducer, so they all land on the same state. The order is time then id, so ties break the same way everywhere, and the reducer never reads the clock; it uses the event's own time. The full history comes for free: a new chart works over months of old data the day it is added. The costs are real: replay is linear in the log, old event shapes have to stay readable forever, and at scale you would add snapshots. For one learner that's a great trade.",
          followUps: ['How do you handle a change to an event shape?', 'What if two events have the same timestamp?', 'What about deleting data?'],
        },
      ],
      minutes: 15,
    },
    {
      id: 'pj-sel-sync',
      title: 'Offline-first sync: push, pull, dedupe, replay',
      hook: 'You can explain exactly how SEL devices sync, why retries are safe, why the pull cursor is a server sequence and not a timestamp, and why replay beats last-writer-wins.',
      explain: {
        story: {
          body: [
            "Think of a shared notebook that several people copy pages into. Each page has a unique id, so if someone accidentally submits the same page twice, the librarian keeps one. The librarian stamps each new page with the next number, and readers just ask 'give me everything after number 412'.",
            "That is SEL sync. Devices push their unsent envelopes; the server stores each id once (INSERT OR IGNORE) and assigns the next seq. Devices pull everything after the last seq they saw, merge by id, and either apply the new events on top (cheap) or replay from scratch if something arrived that belongs earlier in the story.",
          ],
          takeaway: 'Dedupe by id, cursor by server seq, order by (at, id), replay when needed.',
        },
        visual: {
          body: [
            "Draw two devices and the server with a numbered sequence of steps.",
          ],
          code: `device A                       server (SQLite, WAL)                device B
1 append {id, device, at, e}
  locally (IndexedDB)
2 POST /api/events [unsent] -> INSERT OR IGNORE by id
                               seq := next integer
                            <- {stored, cursor}
3                                               GET /api/events?after=412
                               SELECT ... WHERE seq > 412 ORDER BY seq
                                              -> {events, cursor, more}
4                                               mergeLog: dedupe by id
                                                if any new < newest applied:
                                                   state = replay(all)
                                                else: apply new ones in order`,
        },
        math: {
          body: [
            "Idempotence: push is safe to retry because the server ignores ids it has; merge on the device also skips known ids. At-least-once delivery plus idempotent storage gives exactly-once effect.",
            "Why seq and not at for the cursor: at is the client's clock. An event recorded offline yesterday arrives today with an old at; a time-based cursor already past yesterday would never return it. seq is assigned on arrival, so 'after 412' always includes late arrivals. SQLite has a single writer, so seq values become visible in order; in Postgres, sequence values can commit out of order, and a naive seq cursor can skip a row that commits late.",
            "Replay rule: let last be the newest event already applied. If any new event x has (x.at, x.id) < (last.at, last.id), replay all; otherwise apply the new events in order. Convergence needs only that every device eventually has the same set of events and sorts them the same way.",
          ],
          formula: 'store: INSERT OR IGNORE (id UNIQUE)   seq INTEGER PRIMARY KEY AUTOINCREMENT\npull:  WHERE seq > cursor ORDER BY seq LIMIT 2000\nreplay iff exists new x: (x.at, x.id) < (last.at, last.id)',
          takeaway: 'Cursor by arrival order, replay by event order. They are different orders on purpose.',
        },
        example: {
          body: [
            "Last-writer-wins versus deterministic replay. The phone's clock is 3 minutes fast. With LWW on a state blob, the phone's stale snapshot can overwrite newer web progress just because its timestamp looks newer. With replay, the skewed clock only changes where the phone's events sit in the order; nothing is dropped, and every device still computes the same result.",
            "Honest limit: determinism guarantees agreement, not that the order matches real life. A phone clock set a day ahead puts its events 'in the future', so other devices' new events sort before them and trigger a full replay on every pull, and review due dates computed from those events shift by a day. Converged, but slightly wrong, and that is acceptable for one learner's study app.",
          ],
          takeaway: 'Replay makes devices agree; it does not make clocks correct.',
        },
      },
      checks: [
        {
          id: 'pj-sel-sync-q1',
          kind: 'choice',
          level: 1,
          prompt: 'The phone pushes 20 events, the response is lost, and it pushes the same 20 again. What happens?',
          options: [
            { text: 'The server ignores the duplicates by id (INSERT OR IGNORE), so each event is stored once', correct: true, why: 'Idempotent writes make retries safe.' },
            { text: 'The events are stored twice and XP doubles', why: 'The UNIQUE id prevents duplicates.' },
            { text: 'The server returns an error and the phone must reset', why: 'Duplicates are expected and silently ignored.' },
          ],
        },
        {
          id: 'pj-sel-sync-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Why do devices pull with ?after=<seq> instead of ?after=<timestamp>?',
          options: [
            { text: 'Offline events arrive late with old timestamps; a time cursor would skip them, while seq is assigned on arrival', correct: true, why: 'The cursor must follow arrival order, not event time.' },
            { text: 'Integers are faster to compare than timestamps', why: 'Both are integers here. The problem is correctness, not speed.' },
            { text: 'Timestamps are not stored on the server', why: 'at is stored (and indexed); it just is not a safe cursor.' },
          ],
        },
        {
          id: 'pj-sel-sync-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A device has applied events up to (at = 1000, id = "w-9"). It pulls an event with at = 990. What does it do?',
          options: [
            { text: 'Replay the whole sorted log from scratch, because the new event belongs before already-applied ones', correct: true, why: 'Applying it on top would give a different result from devices that saw it in order.' },
            { text: 'Apply it on top of the current state', why: 'Only safe when the new event sorts after everything applied.' },
            { text: 'Drop it as stale', why: 'Dropping would make devices diverge. Every event counts.' },
          ],
        },
        {
          id: 'pj-sel-sync-q4',
          kind: 'choice',
          level: 3,
          prompt: 'You port the server to Postgres with seq BIGSERIAL and keep "WHERE seq > cursor". What can go wrong?',
          options: [
            { text: 'Two transactions take seq 501 and 502; 502 commits first, a client pulls and moves its cursor to 502, then 501 commits and is never pulled', correct: true, why: 'Sequences are assigned at insert, not commit. You need a commit-ordered cursor, a short visibility delay, or to read only up to the oldest in-flight transaction.' },
            { text: 'Nothing; sequences are always gap-free and in commit order', why: 'Postgres sequences have gaps and are not commit-ordered.' },
            { text: 'INSERT OR IGNORE does not exist, so duplicates are stored', why: 'Postgres uses ON CONFLICT DO NOTHING instead. A real porting detail, but not the subtle bug.' },
          ],
        },
        {
          id: 'pj-sel-sync-q5',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer asks: "Why not last-writer-wins per field, like many sync engines?"',
          options: [
            { text: 'Most SEL state is accumulated (XP, attempts, time, box progressions), so overwriting a field loses increments; replaying events composes them, and LWW also trusts clocks', correct: true, why: 'LWW fits independent fields like a display name, not counters and histories.' },
            { text: 'LWW is impossible in SQLite', why: 'It is possible anywhere; it is the wrong merge semantics here.' },
            { text: 'LWW is always wrong', why: 'Too strong. LWW is fine for settings-like fields; SEL\'s settings event effectively is LWW in replay order.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'pj-sel-sync-r1',
          prompt: 'How does SEL keep a phone and a laptop in sync?',
          seconds: 75,
          outline: [
            'Envelopes {id, device, at, e} appended locally; app works offline',
            'Push unsent; server INSERT OR IGNORE by id, assigns seq',
            'Pull after last seq; why seq, not time',
            'Merge by id; replay from scratch only if something sorts earlier',
            'Convergence from determinism, not correct clocks',
          ],
          model: "Every change becomes an envelope with a unique id, the device, the client time and the event, and it's appended to local storage first, so the app works fully offline. When the server is reachable the device pushes anything unsent. The server stores each id once with insert-or-ignore, so retries are harmless, and assigns an increasing sequence number. To pull, a device asks for everything after the last sequence it saw. The cursor is deliberately not a timestamp, because an event recorded offline yesterday arrives today with yesterday's time and would be skipped. The device merges by id. If all the new events sort after what it has applied, it just applies them; if anything sorts earlier, it replays the whole log from scratch. Since every device sorts by time then id and runs the same pure reducer, they converge. It's determinism doing the work, not the clocks being right.",
          followUps: ['What if the clock is way off?', 'How would you do this for many users?', 'Why not CRDTs?'],
        },
      ],
      minutes: 20,
    },
  ],
  boss: [
    {
      id: 'pj-sel-b1',
      kind: 'choice',
      level: 3,
      prompt: 'Device A (clock correct) and device B (clock 2 hours fast) both record events offline, then sync fully. What is true?',
      options: [
        { text: 'Both devices end with identical state, because they sort the same set by (at, id) and run the same pure reducer; B\'s events sit 2 hours later in the order than they really happened', correct: true, why: 'Convergence comes from determinism. Correctness of real-world order depends on clocks.' },
        { text: 'The devices diverge until B\'s clock is fixed', why: 'Same events, same order rule, same reducer: same state.' },
        { text: 'B\'s events overwrite A\'s because they look newer', why: 'That is last-writer-wins on blobs. Events are unioned, not overwritten.' },
      ],
    },
    {
      id: 'pj-sel-b2',
      kind: 'multi',
      level: 3,
      prompt: 'Which properties are required for SEL\'s sync to converge? Select all that apply.',
      options: [
        { text: 'Unique event ids, so duplicates are dropped', correct: true, why: 'Without them, retries would double-count.' },
        { text: 'A total order every device computes identically: (at, id)', correct: true, why: 'Ties on at must break the same way everywhere.' },
        { text: 'A pure, deterministic reducer', correct: true, why: 'Same input, same output, on every device.' },
        { text: 'Synchronized device clocks', why: 'Not required for convergence, only for the order to match reality.' },
      ],
    },
    {
      id: 'pj-sel-b3',
      kind: 'choice',
      level: 2,
      prompt: 'A device loses its network halfway through pushing 40 events and pushes all 40 again later. Which two rules together keep the learner\'s record right?',
      options: [
        { text: 'The server stores each id once, and devices pull by the server\'s sequence number, not by event time', correct: true, why: 'Insert-or-ignore makes the retry harmless; the arrival-order cursor makes sure late arrivals are still pulled.' },
        { text: 'The device waits for a full minute before retrying, and the server sorts by time', why: 'Waiting does not stop duplicates, and sorting does not deliver events a time cursor skipped.' },
        { text: 'The server keeps the newest copy of the learner state and discards older ones', why: 'That is last-writer-wins on a blob, which loses progress from the other device.' },
      ],
    },
  ],
};
