import { lazy } from '../../ui/view.ts';

import type { GameDef } from '../types.ts';
import type { ChoiceLevel, WalkLevel } from './logic.ts';

export type Setup = { kind: 'walk'; level: WalkLevel } | { kind: 'choice'; level: ChoiceLevel };

const game: GameDef<Setup> = {
  id: 'delivered',
  title: 'Delivered',
  pitch: 'Carry one message to a phone that keeps going offline, and show it exactly once.',
  track: 'system-design',
  unit: 'sd-classics',
  concepts: ['sd-design-chat', 'sd-design-notifications'],
  minutes: 7,
  counts: ['wrong hop', 'wrong hops'],
  aim: 'A wrong hop is a tap on a place the message does not go next. None is best.',
  levels: [
    {
      id: 'online',
      name: 'Both online',
      par: 0,
      fair: 2,
      goal: 'Chat delivery with both phones online: carry one message from the sender through the chat backend so it cannot be lost and reaches the other phone.',
      how: 'Tap the place the message goes next; a place can be used twice. The level ends when the phone shows the message.',
      hint: 'Nothing is sent on until it has been kept.',
      insight: 'Stored before anything else, so it could not be lost. The registry named the server holding the other socket, and that server pushed it down.',
      setup: { kind: 'walk', level: 'online' },
    },
    {
      id: 'offline',
      name: 'Nobody home',
      par: 0,
      fair: 2,
      goal: 'Chat delivery to a phone that is offline: carry one message from the sender through the chat backend as far as it can go before the phone reconnects.',
      how: 'Tap the place the message goes next; a place can be used twice. The level ends when the message has gone as far as it can.',
      hint: 'With no socket the message waits, and something else wakes the phone.',
      insight: 'The message waits in the inbox. The push notification carried no message, only a nudge: the phone fetches when it wakes.',
      setup: { kind: 'walk', level: 'offline' },
    },
    {
      id: 'back',
      name: 'Back online',
      par: 0,
      fair: 2,
      goal: 'Chat sync after reconnecting: the phone holds messages up to id 41 and the inbox holds 42 and 43. Deliver what it missed, then clear the inbox.',
      how: 'Start from the phone and tap the place each step goes next; a place can be used twice. The level ends when the inbox is empty.',
      hint: 'It asks for what comes after 41, and the inbox is cleared only when the phone has said it has them.',
      insight: 'The phone asked for everything after 41, a cursor, and got 42 and 43. Its acknowledgement is what emptied the inbox.',
      setup: { kind: 'walk', level: 'back' },
    },
    {
      id: 'lostack',
      name: 'The acknowledgement is lost',
      par: 0,
      fair: 0,
      goal: 'At-least-once delivery: the phone showed message 42, its acknowledgement was lost, and the server sent 42 again. Decide what the phone does so 42 shows once.',
      how: 'Tap Show it or Drop it: same id. The level ends on the choice that leaves 42 shown once.',
      aim: 'Choosing what shows 42 twice adds 3. None is best.',
      hint: 'The phone keeps the ids it has shown.',
      insight: 'Delivery is at-least-once, so the same message can arrive twice. The phone had already shown id 42 and dropped the copy. That is what makes it look like exactly once.',
      setup: { kind: 'choice', level: 'lostack' },
    },
    {
      id: 'group',
      name: 'A group of two hundred',
      par: 0,
      fair: 0,
      goal: 'A group chat of 200 members: store one message as a copy in every member\'s inbox, or write it once for members to pull. It is judged on writes.',
      how: 'Tap Copy it into every inbox or Write it once, members pull. The level ends on the choice that makes the fewest writes.',
      aim: 'Choosing the way with more writes adds 2. None is best.',
      hint: 'Count the writes each way.',
      insight: 'One write to the chat, and each member pulls from their own cursor. Copying it into 200 inboxes is 200 writes for every message; that is fine at 100 members and not at 100,000.',
      setup: { kind: 'choice', level: 'group' },
    },
  ],
  lesson: {
    name: 'Store first, at-least-once, dedupe by id',
    principle:
      'Persist a message before you acknowledge it, so nothing is lost once the sender sees sent. Push it down a live connection when there is one; otherwise leave it in the inbox and send a push notification that only wakes the phone. A phone that comes back asks for everything after the last id it has. Because an acknowledgement can be lost, the server sends again, and the phone drops what it has already shown.',
    interview:
      'Walk the path: socket to a chat server, persist, look up the recipient in the connection registry, publish, push down, acknowledge. Then the offline case: inbox per device plus APNs or FCM. Say at-least-once and where duplicates are removed: a client message id on send, the message id on receive. Order comes from ids the server assigns.',
    code: `void onSend(Msg m) {      // from the sender
  if (store.seen(m.clientMsgId)) return;
  m.id = ids.next(m.chatId);  // server order
  store.put(m);               // persist first
  ack(m.sender, m.clientMsgId);  // "sent"
  for (Device d : devicesOf(m.to)) {
    inbox(d).add(m.id);
    String s = registry.serverOf(d);
    if (s != null) publish(s, d, m);
    else pushProvider.nudge(d);  // no body
  }
}

void onAck(Device d, long id) {
  inbox(d).remove(id);
}

// the phone: show a message once
if (shown.add(m.id)) render(m);`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
