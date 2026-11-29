import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Kind } from './logic.ts';

export type Setup = {
  /** handoff: run the program to its end. The others: change the program until no schedule goes wrong. */
  kind: Kind;
};

const level = (id: Kind, name: string, par: number, fair: number, goal: string, how: string, hint: string, insight: string, aim?: string): Level<Setup> => ({ id, name, par, fair, goal, how, ...(aim ? { aim } : {}), hint, insight, setup: { kind: id } });

const game: GameDef<Setup> = {
  id: 'pipes',
  title: 'Channels',
  pitch: 'Run goroutines through channels until the program finishes.',
  track: 'fundamentals',
  unit: 'fn-go',
  concepts: ['fn-go-channels', 'fn-go-context', 'fn-go-scheduler'],
  minutes: 8,
  counts: ['turn', 'turns'],
  aim: 'A turn is one tap on a goroutine, even one that is asleep. Fewest wins.',
  levels: [
    level(
      'handoff',
      'The handoff',
      5,
      7,
      'Unbuffered Go channels: main sends a job to a worker on one channel and receives the result on another. Run both goroutines until the program finishes.',
      'Tap a goroutine to give it a turn; a turn given to one that is asleep is wasted. The level ends when every goroutine is done.',
      'A send and a receive on an unbuffered channel happen together. Look at who stands at each end of the pipe.',
      'The job crossed only when main stood at the send and the worker at the receive; then both moved on. An unbuffered channel is a meeting, not a mailbox.',
    ),
    level(
      'early',
      'Nobody there',
      0,
      1,
      'A Go deadlock: main sends on the unbuffered channel msg before starting the printer that receives, so it sleeps for ever. Change one thing so it always ends.',
      'Tap the msg pipe to give it a seat, or a step of main to swap its two steps. Then press Search every schedule; a safe one ends it.',
      'Either the value needs somewhere to wait, or the receiver has to exist before the send.',
      'A seat lets the send leave its value and move on; starting the printer first lets the two meet at the pipe. Either way nobody is left asleep. Go ends the broken version with the words: all goroutines are asleep.',
      'A search that finds a schedule going wrong costs 1. None is perfect.',
    ),
    level(
      'leak',
      'The leak',
      0,
      1,
      'A goroutine leak: the caller takes the first of three rows and returns, and the worker blocks for ever sending the rest. Change it so the worker always ends.',
      'Tap a step or an empty seat in a column to change it, or the row pipe to give it a seat. Then press Search every schedule.',
      'The worker needs a second thing to wait for, and somebody has to make it happen.',
      'Each send now waits for two things: someone to take the row, or done being closed. The caller closes done as it leaves, so the worker sees it and returns. A seat in the pipe only moves the leak one send later.',
      'A search that finds a schedule going wrong costs 1. None is perfect.',
    ),
    level(
      'fanin',
      'Fan-in',
      0,
      2,
      'Closing a Go channel: three workers send into results and main ranges over it, but nobody closes it, so the range never ends. Put the close where it belongs.',
      'Tap an empty close seat in a column to put the close there; tap it again to take it out. Then press Search every schedule.',
      'Close too early and a worker panics; close where nothing reaches it and the range never ends. Who knows that every worker has finished?',
      'Only something that waits for all three workers knows that no more sends are coming. Closing there ends the range in all 90 schedules. A worker closing the channel cuts the others off: a send on a closed channel panics.',
      'A search that finds a schedule going wrong costs 1. None is perfect.',
    ),
  ],
  lesson: {
    name: 'Channels, goroutine leaks and close',
    principle:
      'An unbuffered channel is a meeting, not a mailbox: a send completes only when a receiver takes the value. A goroutine blocked on a channel that nobody will use again never ends; it is leaked. Cancellation (a context, or a done channel in a select) and close are how goroutines are told that it is time to stop.',
    interview:
      'Know the table cold: a send on a closed channel panics, a receive from a closed one returns the zero value at once, a nil channel blocks for ever. The sending side closes, once; with several senders, one goroutine waits for them all and then closes. Put every blocking send or receive in a select with ctx.Done(). A leak shows as a goroutine count that only climbs: read the pprof goroutine profile, or run goleak in tests.',
    code: `func first(rows []Row) Row {
    out := make(chan Row) // a handoff
    done := make(chan struct{})
    defer close(done) // says that we left
    go func() {
        for _, r := range rows {
            select {
            case out <- r: // someone took it
            case <-done: return // or ctx.Done()
            }
        }
    }()
    return <-out
}
// One closer, after wg.Wait. (wg.Go: Go 1.25)
func fanIn(jobs []Job) (sum int) {
    results := make(chan int)
    var wg sync.WaitGroup
    for _, j := range jobs {
        wg.Go(func() { results <- work(j) })
    }
    go func() { wg.Wait(); close(results) }()
    for r := range results { sum += r }
    return
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
