import { lazy } from '../../ui/view.ts';

import type { GameDef } from '../types.ts';
import { fewestToDouble, rushPar } from './logic.ts';

export type Setup = { kind: 'break' | 'fix' | 'late' | 'rush' };

const game: GameDef<Setup> = {
  id: 'lastseat',
  title: 'The last seat',
  pitch: 'Two buyers, one seat: sell it twice, then make that impossible.',
  track: 'system-design',
  unit: 'sd-classics',
  concepts: ['sd-design-ticketmaster'],
  minutes: 7,
  counts: ['step', 'steps'],
  aim: 'A step is one buyer step you run. Fewest wins.',
  levels: [
    {
      id: 'break',
      name: 'Sell it twice',
      par: fewestToDouble(),
      fair: fewestToDouble() + 5,
      goal: 'A race condition in ticket booking: one seat is left and two buyers, A and B, check out. As the scheduler, make it end with two tickets for the same seat.',
      how: 'Tap a buyer\'s column to run their next step: look, choose, pay, get the ticket. It ends at two tickets; one ticket starts over.',
      hint: 'Both have to look before either one gets a ticket.',
      insight: 'Both buyers looked while the seat was free, and nothing checked again at the moment of booking. The look and the booking were two steps with a gap between them.',
      setup: { kind: 'break' },
    },
    {
      id: 'fix',
      name: 'Close the gap',
      par: 0,
      fair: 1,
      goal: 'A race condition in ticket booking: two buyers, one seat. Two of the three fixes listed stop the seat being sold twice. Find both of them.',
      how: 'Tap a fix; the game plays the worst schedule of the two buyers against it. The level ends once both fixes that hold are found.',
      aim: 'Counts each fix tried that still sells the seat twice. None is best.',
      hint: 'One of them still leaves a gap between the last look and the booking.',
      insight: 'A hold claimed the seat when it was chosen, and a conditional booking let the database refuse the second buyer. Looking again only moved the gap: both looked twice and both booked.',
      setup: { kind: 'fix' },
    },
    {
      id: 'late',
      name: 'A late payment',
      par: 0,
      fair: 1,
      goal: 'Ticket booking with seat holds: A held the seat and paid too late; the hold ran out and B booked it. A\'s payment now arrives. Decide what the system does.',
      how: 'Tap one of the three choices. The level ends on the one that leaves one ticket for the seat and nobody paying without one.',
      aim: 'Counts each choice tried that is wrong. None is best.',
      hint: 'The confirm is a conditional write too. What does it change now?',
      insight: 'The confirm changed no row, because the booking it named no longer held the seat. So A is refused and refunded automatically, and B keeps the only ticket.',
      setup: { kind: 'late' },
    },
    {
      id: 'rush',
      name: 'Two hundred at the door',
      par: rushPar(),
      fair: rushPar() + 2,
      goal: 'A virtual waiting room: 200 buyers arrive at once for 20 seats and the booking service takes 25 a turn. Choose how many it lets in each turn, for 10 turns.',
      how: 'Tap a number, the people let in each turn, then press Open the doors. The 10 turns then run and the level ends.',
      aim: 'Counts each turn over the limit of 25, plus 1 per 10, or part, left waiting. None is best.',
      hint: 'More than the service can take is no faster. Fewer than twenty leaves people outside at the end.',
      insight: 'Let in at the rate the database can take: 20 or 25 a turn cleared the queue with the service never over its limit. Only 20 of the 200 could ever win, so the rest of the load was pointless to accept.',
      setup: { kind: 'rush' },
    },
  ],
  lesson: {
    name: 'Hold, then a conditional claim',
    principle:
      'Looking at a seat and booking it are two steps with a gap between them, and two buyers can both pass the look before either books. Close the gap by making the claim one conditional write, so the database is the judge, and give it an expiry so an abandoned checkout frees the seat. A payment that arrives after its hold has gone changes nothing and is refunded.',
    interview:
      'Name the seat states: available, reserved until a time, booked. Say why a row lock held through payment fails: payment takes minutes. Give the conditional update and what zero rows changed means. Then the surge: millions for a few thousand seats, so a waiting room admits people at the rate the database can take.',
    code: `-- reserve: one row changed means it is yours
UPDATE tickets
SET status = 'RESERVED', booking_id = :b,
    reserved_until = now() + interval '10 min'
WHERE id = :t
  AND (status = 'AVAILABLE'
       OR (status = 'RESERVED'
           AND reserved_until < now()));

-- confirm, from the payment webhook
UPDATE tickets SET status = 'BOOKED'
WHERE id = :t AND booking_id = :b
  AND status = 'RESERVED';
-- 0 rows: the hold was lost. Refund.`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
