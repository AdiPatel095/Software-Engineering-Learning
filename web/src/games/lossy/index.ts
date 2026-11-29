import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { par, type Mode, type Plan, type Setup } from './logic.ts';

export type { Setup };

const level = (id: string, name: string, mode: Mode, plan: Plan, goal: string, how: string, hint: string, insight: string, aim?: string): Level<Setup> => ({
  id,
  name,
  par: par({ mode, plan }),
  // A sender that resends more than was lost: three sends to spare.
  fair: par({ mode, plan }) + 3,
  goal,
  how,
  ...(aim ? { aim } : {}),
  hint,
  insight,
  setup: { mode, plan },
});

const game: GameDef<Setup> = {
  id: 'lossy',
  title: 'Lossy line',
  pitch: 'Get eight beads across a line that loses some.',
  track: 'fundamentals',
  unit: 'fn-net',
  concepts: ['fn-net-tcp-udp'],
  minutes: 8,
  counts: ['send', 'sends'],
  aim: 'A send is one bead put on the line. Fewest wins.',
  levels: [
    level(
      'clean',
      'A clean line',
      'stream',
      {},
      'Reliable delivery, as in TCP: get beads 1 to 8 across a line that takes 2 turns to cross. The far end says only how far its unbroken run reaches.',
      'Tap a bead in your row at the bottom to send it; once all are sent, Wait a turn passes one. It ends when the far end has all 8.',
      'The line takes two turns to cross, so the far end is always two beads behind you. Send each bead once, then wait for the last two.',
      'Eight sends for eight beads. The far end never named a bead: it said how far its unbroken run reached, two turns behind you.',
    ),
    level(
      'one',
      'One lost',
      'stream',
      { 4: 'x' },
      'Reliable delivery, as in TCP: get beads 1 to 8 across a line that takes 2 turns and loses one bead. The far end says only how far its unbroken run reaches.',
      'Tap a bead in your row at the bottom to send it; once all are sent, Wait a turn passes one. It ends when the far end has all 8.',
      'When the far end keeps saying the same number, it lacks the bead right after that number, and may well be holding the ones after it. Send that one again and nothing else.',
      'Only bead 4 was lost. The far end kept saying 3 and held the later beads back, until one more copy of 4 let them all through.',
    ),
    level(
      'burst',
      'Three lost',
      'stream',
      { 3: 'x', 4: 'x', 5: 'x' },
      'Reliable delivery, as in TCP: get beads 1 to 8 across a line that takes 2 turns and loses 3 in a row. The far end says only how far its unbroken run reaches.',
      'Tap a bead in your row at the bottom to send it; once all are sent, Wait a turn passes one. It ends when the far end has all 8.',
      'The number the far end says is where its unbroken run ends, so the next bead is missing. It says nothing about the ones after that until the gap is filled.',
      'Each resend moved the acknowledgement to the next gap and no further: a cumulative acknowledgement names one missing bead at a time. Three lost, three resends.',
    ),
    level(
      'late',
      'Late or lost',
      'stream',
      { 2: '2', 5: 'x' },
      'Reliable delivery, as in TCP: get beads 1 to 8 over a 2-turn line that loses one, delays one up to 2 turns. The far end says how far its unbroken run reaches.',
      'Tap a bead in your row at the bottom to send it; once all are sent, Wait a turn passes one. It ends when the far end has all 8.',
      'A bead that is only late comes in by the second repeat. Once the far end has said the same number three more times, that bead is lost: send it again then, not before.',
      'The first stall was a late bead, and a second copy of it would have been a send wasted. The second stall repeated three times, which a bead held back two turns cannot cause, so that one was lost. Resending on the third repeat is fast retransmit.',
    ),
    level(
      'call',
      'A live call',
      'call',
      { 3: 'x', 6: 'x' },
      'A live call, as over UDP: beads 1 to 8 are moments of speech, never acknowledged. The far end waits 2 turns for each, then plays on without it. Get it across.',
      'Tap each bead in your row at the bottom once it is spoken, then Wait a turn. It ends when all are sent and the line is clear.',
      'Nothing is acknowledged on this line. A second copy takes three turns to get there, and the far end waits two.',
      'Two moments never arrived and the call went on without them. A second copy needs three turns to arrive and the far end waits two, so sending again could only cost.',
      'Counts 1 a bead put on the line and 1 a moment that could have played and did not. Fewest wins.',
    ),
  ],
  lesson: {
    name: 'TCP and UDP',
    principle:
      'TCP numbers the bytes, acknowledges them cumulatively and sends again what is missing, so the receiver hands the application one ordered stream, at the price of waiting for every gap to be filled. UDP sends each datagram once and forgets it. That is the right trade when late data is worthless, as it is on a call.',
    interview:
      'Say what each one costs. TCP opens with a three-way handshake, SYN, SYN-ACK, ACK: one round trip before any data. Head-of-line blocking is what you saw when later beads sat at the far end behind a gap: one lost segment holds up everything after it, which is why HTTP/3 moved to QUIC over UDP. Three duplicate acknowledgements trigger a fast retransmit of the missing segment without waiting for the timer.',
    code: `// The sender's side of cumulative acks.
int base = 0;     // first byte not yet acked
int dupAcks = 0;

void onAck(int ack) { // all below ack arrived
  if (ack > base) {   // the unbroken run grew
    base = ack;
    dupAcks = 0;
    restartTimer();
  } else if (++dupAcks == 3) {
    // The same number three more times: fast
    // retransmit of the missing segment only.
    resend(base);
  }
}

void onTimeout() {     // nothing came back
  resend(base);
  restartTimer();
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
