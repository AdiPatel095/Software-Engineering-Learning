# Spec: four games on the classic design prompts

Builds on `docs/specs/games-base.md` (read it first; its §3 to §7 apply and are not repeated). Written
2026-11-14 (EST). The fifth game of this unit, `shorten`, is in `games-finish-two.md`.

## 1. Goal and scope

The learner's stated gap: "Interview-format system design: practice the 45-minute framework, estimates and
deep dives on classic prompts". They run a real system and do not need caching or queues explained. What is
missing is each prompt's own hard part, the deep dive an interviewer steers toward. Each game here is that
one hard part, played. All four are in track `system-design`, unit `sd-classics`.

| Game | Idea | The hard part |
| --- | --- | --- |
| `fanout` "Fan out" | `sd-design-news-feed` | push on write or pull on read, per author |
| `lastseat` "The last seat" | `sd-design-ticketmaster` | never sell one seat twice |
| `delivered` "Delivered" | `sd-design-chat`, `sd-design-notifications` | reach a phone that keeps going offline, exactly once on screen |
| `chunks` "Chunks" | `sd-design-dropbox` | send only what the other side lacks |

Included: the four game folders and their four test files. Excluded: everything the base spec excludes.
Facts and vocabulary come from `mobile/src/content/tracks/system-design/05-classic-designs.ts`; a statement
in a game that disagrees with it is a defect.

## 2. `fanout`: Fan out

### 2.1 Definition (exact strings)

- `id` `fanout`; `title` "Fan out"; `pitch` "Choose, author by author, whether a post is pushed to followers or pulled when they look.";
  `concepts` `['sd-design-news-feed']`; `minutes` 6; `counts` `['wrong call', 'wrong calls']`.
- Every level: `goal` "For each author choose how their posts travel. Then run the day.",
  `hint` "Pushing costs a write for every follower, each time the author posts. Pulling costs a fetch each time one of their followers opens a feed. Compare the two numbers."
- `lesson.name` "Fan-out on write, on read, and the hybrid"
- `lesson.principle` "A feed can be built when someone posts or when someone looks. Pushing a post into every follower's list makes reading cheap and posting cost the follower count. Pulling at read time is the opposite. Real feeds do both: they push for ordinary accounts, skip followers who are not active, and pull the few accounts whose following is huge."
- `lesson.interview` "This is the deep dive the news feed prompt exists for. Say the average first: a few hundred followers makes fan-out on write fine. Then say what breaks it: one post to a hundred million followers. Give the hybrid with a follower threshold, then name what else is asked: cursor pagination, feed lists that hold ids and not bodies, and rebuilding the feed of a user who comes back."
- `lesson.code`:

```
void onPost(Post p) {
  postCache.put(p.id, p);
  if (followers(p.author) > CELEBRITY) return;
  for (long f : activeFollowers(p.author))
    feed(f).pushFront(p.id);  // on write
}

List<Post> feed(long user, long cursor) {
  var ids = feed(user).after(cursor, 20);
  for (long star : starsFollowedBy(user))
    ids = merge(ids, recent(star, cursor));
  return postCache.getAll(ids); // hydrate
}
```

### 2.2 Rules (`logic.ts`)

- An author has `followers` F, `active` A (followers who open the app; A = F unless the level says
  otherwise), `posts` P and `opens` O (feed opens by their followers over the day).
- Ways: `push` costs `P * F`; `pull` costs `O`; `active` (only on level 4) costs `P * A`.
- An author's best cost is the least of the ways the level offers; a way is right when it costs the best
  cost (ties are all right).
- A plan is one way per author. Its cost for scoring is the number of authors whose way is not right.
- Par is 0: the test proves the best plan by trying every plan. `fair` is 1 on every level.

### 2.3 Levels

Authors are listed as `name: F followers, P posts, O opens`. Every author starts on the way given.

1. `ordinary` · name "Ordinary people" · start `pull` ·
   `A: 8, 1, 40` · `B: 12, 2, 60` · `C: 20, 1, 100` · `D: 15, 2, 75` · `E: 30, 1, 150` ·
   best: push all five, 112 against 425 pulled ·
   `insight` "Everyone here posts once or twice and is read all day. Pushing costs 112 writes; pulling costs 425 fetches."
2. `quiet` · name "A quiet network" · start `push` ·
   `A: 40, 3, 20` · `B: 25, 2, 10` · `C: 60, 1, 30` · `D: 10, 4, 12` · `E: 35, 2, 90` ·
   best: pull A to D, push E, 142 against 340 pushed ·
   `insight` "Feeds were rarely opened, so most pushed posts were never read: pulling won for four authors. E was read enough to be worth pushing. The choice is made author by author."
3. `star` · name "One star" · start `push` ·
   `A: 20, 2, 100` · `B: 15, 1, 60` · `C: 30, 2, 150` · `D: 12, 3, 48` · `S: 5000, 10, 20000` ·
   best: push A to D, pull S, 20,151 against 50,151 pushed ·
   `insight` "Ten posts to 5,000 followers is 50,000 writes, most of them for people who will not look today. Pull the star at read time and push everyone else: the hybrid."
4. `asleep` · name "Followers who are not there" · start `push` · the way `active` is offered ·
   `A: 200 (20 active), 2, 100` · `B: 500 (50 active), 1, 300` · `C: 80 (80 active), 1, 400` ·
   `D: 1000 (100 active), 8, 500` · `E: 60 (6 active), 3, 30` ·
   best: active for A, B, E; push or active for C; pull for D; 688 against 9,160 pushed ·
   `insight` "Nine followers in ten had not opened the app in a month. Pushing only to the active ones cut 9,160 writes to 688, and a returning user's feed is rebuilt when they come back."

### 2.4 Board

- **Row 1:** `Readout`: value = the work counted so far by the run (0 before it), label
  "writes and fetches". Status line under it: empty before the run; after it
  "Every author went the cheap way" or "{n} sent the dear way" (`{n}` as "1 author" or "{n} authors").
- **Row 2, the stage:** one `div.fanout__row` per author, `display: grid; gap: 0.25rem`, the rows
  `gap: 0.625rem`, the column at most 30rem wide:
  1. A line: a `Bead d={2.25}` with the author's letter (`t` by index over the count) and a `t-label`
     reading `{F} followers, {P} posts, {O} feed opens`; on level 4
     `{F} followers, {A} active, {P} posts, {O} feed opens`. Numbers have thousands separators; "1 post".
  2. The ways, side by side and equal: one `button.fanout__way` (base long bead, text centered) per way
     offered: `Push`, `Pull`, and on level 4 `Push to active`. The chosen one has the chosen look.
     `data-way="{way}"`, `aria-pressed`.
  3. After the run, at the end of line 1: the cost of the chosen way as `t-figure` at 1.0625rem; a wrong
     author's chosen button has the hot look (kept), and under the buttons a `t-label` reads
     `{Push | Pull | Push to active} would cost {best}`.
- **Row 3:** `Press kind="hue"` "Run the day" (`data-act="run"`).
- **The run:** authors are counted one after another, 450 ms each (all at once under `still()`):
  `feel.bead(i, n)` for a right author, `feel.thud()` for a wrong one; the readout rolls up. 800 ms after
  the last: `run.solve(wrong)`. Nothing spends. Before the run every way button is live; after it nothing is.
- **Keys:** arrow left and right change the focused author's way.

### 2.5 Acceptance

- **FO1** Strings and level data are exactly §2.1 and §2.3; totals in the insights equal what `logic.ts`
  computes (the test asserts 112, 425, 142, 340, 20,151, 50,151, 688, 9,160).
- **FO2** The test proves par 0 on each level by trying every plan, that the best plan is the one named in
  §2.3 (with the tie on level 4's C), and that pushing everyone has 0, 4, 1 and 4 wrong calls.
- **FO3** Driven: setting the best plan and running ends "At par." on all four levels; leaving level 3 as
  dealt ends "1 over par." with S marked and "Pull would cost 20,000" under it.
- **FO4** At 440 x 956 all five authors and the press are in view without scrolling on levels 1 to 3; on
  level 4 the stage may scroll.

## 3. `lastseat`: The last seat

### 3.1 Definition (exact strings)

- `id` `lastseat`; `title` "The last seat"; `pitch` "Two buyers, one seat: sell it twice, then make that impossible.";
  `concepts` `['sd-design-ticketmaster']`; `minutes` 7; `counts` `['step', 'steps']`.
- `lesson.name` "Hold, then a conditional claim"
- `lesson.principle` "Looking at a seat and booking it are two steps with a gap between them, and two buyers can both pass the look before either books. Close the gap by making the claim one conditional write, so the database is the judge, and give it an expiry so an abandoned checkout frees the seat. A payment that arrives after its hold has gone changes nothing and is refunded."
- `lesson.interview` "Name the seat states: available, reserved until a time, booked. Say why a row lock held through payment fails: payment takes minutes. Give the conditional update and what zero rows changed means. Then the surge: millions for a few thousand seats, so a waiting room admits people at the rate the database can take."
- `lesson.code`:

```
-- reserve: one row changed means it is yours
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
-- 0 rows: the hold was lost. Refund.
```

### 3.2 Rules (`logic.ts`)

Buyers are A (index 0) and B (index 1). A buyer's steps, in order: `look`, `choose`, `pay`, `ticket`.

- **Plain checkout** (levels 1 and 2 before a remedy):
  - `look`: the buyer remembers whether the seat is unsold. If it is sold the buyer stops (finished, no
    ticket).
  - `choose`, `pay`: nothing shared changes.
  - `ticket`: the buyer gets a ticket and the seat is sold; `tickets` goes up by 1, whatever it was.
- **Remedies** (level 2), each changing the steps:
  - `hold` "Hold the seat when it is chosen": `choose` succeeds only when the seat is unsold and not held
    by the other buyer, and then holds it; otherwise the buyer stops. `ticket` succeeds only for the holder.
  - `guard` "Book only if it is still free": `ticket` succeeds only when the seat is unsold; otherwise the
    buyer stops and is refunded.
  - `relook` "Look again before paying": a second `look` is inserted before `pay` (five steps); it stops
    the buyer when the seat is sold.
- A schedule is a list of buyer indices; a buyer who has finished or stopped cannot be scheduled.
- `worst(remedy)`: the schedule, found by search over all schedules, that ends with the most tickets; ties
  go to the shortest, then to the first in order with A before B.
- **Par, level 1:** the fewest steps of any schedule that ends with two tickets (search; expected 8).

### 3.3 Levels

1. `break` · name "Sell it twice" · `par` 8, `fair` 13 ·
   `goal` "One seat is left. Tap a buyer to run their next step. End with two tickets for the same seat."
   · `hint` "Both have to look before either one gets a ticket." ·
   `insight` "Both buyers looked while the seat was free, and nothing checked again at the moment of booking. The look and the booking were two steps with a gap between them."
   - Cost: every step run spends 1. When both buyers have finished or stopped with one ticket: status
     "one ticket: nothing went wrong", `feel.thud()`, and after 900 ms both buyers start again; the count
     stays. With two tickets: `run.solve()` after 1000 ms.
2. `fix` · name "Close the gap" · `par` 0, `fair` 1 · `counts` shown as steps; a wrong remedy spends 1 ·
   `goal` "Two of these three stop the double sale. Try each of those: the game plays its worst schedule against it."
   · `hint` "One of them still leaves a gap between the last look and the booking." ·
   `insight` "A hold claimed the seat when it was chosen, and a conditional booking let the database refuse the second buyer. Looking again only moved the gap: both looked twice and both booked."
   - Pressing a remedy not yet tried plays `worst(remedy)` on the columns, one step every 400 ms (all at
     once under `still()`). Ending with one ticket: status "{remedy label}: one ticket", `feel.run(2)`,
     the press is marked right. Ending with two: status "{remedy label}: two tickets", `feel.thud()`,
     `run.spend()`, the press is marked wrong. When `hold` and `guard` are both right: `run.solve()` after
     1000 ms.
3. `late` · name "A late payment" · `par` 0, `fair` 1 ·
   `goal` "A held the seat and took too long to pay. The hold ran out and B booked the seat. Now the payment of A arrives. Choose what the system does."
   · `hint` "The confirm is a conditional write too. What does it change now?" ·
   `insight` "The confirm changed no row, because the booking it named no longer held the seat. So A is refused and refunded automatically, and B keeps the only ticket."
   - Three presses, in this order: `Give A a ticket as well` (wrong: status "two tickets for one seat"),
     `Take the seat back from B` (wrong: status "B already holds a ticket"), `Refuse A and refund`
     (right). A wrong press spends 1, thuds and is marked wrong; the right one marks right, `feel.clack()`,
     and `run.solve()` after 1000 ms.
4. `rush` · name "Two hundred at the door" · `par` 0, `fair` 2 ·
   `goal` "200 buyers arrive at once for 20 seats, and the booking service can take 25 a turn. Choose how many the waiting room lets in each turn, for ten turns."
   · `hint` "More than the service can take is no faster. Fewer than twenty leaves people outside at the end." ·
   `insight` "Let in at the rate the database can take: 20 or 25 a turn cleared the queue with the service never over its limit. Only 20 of the 200 could ever win, so the rest of the load was pointless to accept."
   - Rates offered: 5, 10, 15, 20, 25, 30, 40, 50. Over ten turns, each turn admits `min(rate, waiting)`.
     `over` = turns in which more than 25 were admitted; `left` = buyers still waiting after turn 10.
     Cost = `over + ceil(left / 10)`. The test proves the cost of every rate: 15, 10, 5, 0, 0, 6, 5, 4.
   - Choosing a rate and pressing `Open the doors` plays the ten turns, 300 ms each (all at once under
     `still()`), then `run.solve(cost)` after 800 ms. One run only.

### 3.4 Board

- **Row 1:** `Readout`: levels 1 to 3: value = tickets issued for the seat, label "tickets for this seat";
  level 4: value = buyers still in the waiting room, label "still waiting". Status line under it.
- **Row 2, the stage:**
  - Levels 1 to 3: the seat, a `Bead d={3}` centered: `state="seat"` while unsold and not held; filled in
    the track's color with the holder's letter while held; `state="hot"` when two tickets exist; otherwise
    filled holding the buyer's letter once sold; `aria-label="the seat: {free | held by A | sold to B |
    sold twice}"`. Under it the two buyers as columns with `Threads` from `../lostupdate/Threads.tsx`
    (`name` "A", "B"; pills "look", "choose", "pay", "get the ticket", and "look again" where the remedy
    adds it; `note` "saw it free", "saw it sold", "holds it", "stopped", "has a ticket"; `mood` `ended`
    when finished or stopped; `hot` for both when two tickets exist). Level 1: a column is pressed to run
    its next step. Levels 2 and 3: the columns are not pressable; level 3 shows them as its goal says
    (A at `pay`, B finished with a ticket).
  - Level 4: two rods, each a `t-label` and a `Tally`: "waiting room" (`total` 200 shown as 20 beads, each
    10 buyers) and "let in this turn" (`total` 50 as 10 beads of 5, `over` beads beyond 25 hot); under them
    a `t-label` "turn {k} of 10".
- **Row 3, actions:**
  - Level 1: none (the row keeps its height).
  - Level 2: the three remedies as `button.lastseat__row` (base long bead), stacked on a phone and side by
    side on a well wider than 40rem, `data-remedy="hold | guard | relook"`, labels as §3.2; right is the
    done look, wrong the hot look, both kept and disabled.
  - Level 3: the three presses as `button.lastseat__row`, stacked, `data-choice="both | takeback | refund"`.
  - Level 4: the eight rates as `button.lastseat__rate` in a row of eight on a wide well and two rows of
    four on a phone (each at least 2.75rem square, `t-figure` at 1.0625rem, chosen look when picked,
    `data-rate="{n}"`), then `Press kind="hue"` "Open the doors" (`data-act="open"`), disabled until a rate
    is picked.

### 3.5 Acceptance

- **LS1** Strings are exactly §3.1 and §3.3; the lesson code's lines are 46 characters or fewer.
- **LS2** The test proves: level 1's par by search; that a plain checkout can end with two tickets and
  that `hold` and `guard` cannot under any schedule; that `relook` can; the eight costs of level 4.
- **LS3** Driven: level 1 `A, B, A, A, A, B, B, B` ends "At par."; `A, A, A, A, B` then the same line costs
  13 and ends "5 over par."; level 2 `hold` then `guard` ends "At par.", `relook` first costs 1; level 3
  `refund` ends "At par."; level 4 rate 20 and rate 25 each end "At par.", rate 30 ends "Solved, 6 over
  par."
- **LS4** On level 2 the replay against `relook` shows two tickets and the seat hot.

## 4. `delivered`: Delivered

### 4.1 Definition (exact strings)

- `id` `delivered`; `title` "Delivered"; `pitch` "Carry one message to a phone that keeps going offline, and show it exactly once.";
  `concepts` `['sd-design-chat', 'sd-design-notifications']`; `minutes` 7; `counts` `['wrong hop', 'wrong hops']`.
- `lesson.name` "Store first, at-least-once, dedupe by id"
- `lesson.principle` "Persist a message before you acknowledge it, so nothing is lost once the sender sees sent. Push it down a live connection when there is one; otherwise leave it in the inbox and send a push notification that only wakes the phone. A phone that comes back asks for everything after the last id it has. Because an acknowledgement can be lost, the server sends again, and the phone drops what it has already shown."
- `lesson.interview` "Walk the path: socket to a chat server, persist, look up the recipient in the connection registry, publish, push down, acknowledge. Then the offline case: inbox per device plus APNs or FCM. Say at-least-once and where duplicates are removed: a client message id on send, the message id on receive. Order comes from ids the server assigns."
- `lesson.code`:

```
void onSend(Msg m) {      // from the sender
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
if (shown.add(m.id)) render(m);
```

### 4.2 Rules (`logic.ts`)

- **Places:** `server` "chat server", `store` "message store", `registry` "connection registry",
  `inbox` "inbox", `push` "push service", `phone` "phone". The message starts at the sender.
- A **walk** level has a route: the places to visit, in order. Tapping the next place of the route moves the
  message there and costs nothing. Tapping any other place costs 1 (`run.spend()`), does not move the
  message, and shows that place's line:
  - `server`: "The chat server holds the live sockets."
  - `store`: "The store keeps every message, in order, by chat."
  - `registry`: "The registry says which server holds a device's socket."
  - `inbox`: "The inbox holds what a device has not acknowledged."
  - `push`: "The push service can only wake a phone."
  - `phone`: "The phone shows what reaches it."
- A **choice** level offers presses; a wrong press costs what the level says.
- Par is 0 on every level; the test walks each route and checks every other tap costs 1.

### 4.3 Levels

1. `online` · name "Both online" · walk `server`, `store`, `registry`, `server`, `phone` · `fair` 2 ·
   `goal` "Both phones are online. Carry the message, place by place, to the other phone."
   · `hint` "Nothing is sent on until it has been kept." ·
   `insight` "Stored before anything else, so it could not be lost. The registry named the server holding the other socket, and that server pushed it down."
2. `offline` · name "Nobody home" · walk `server`, `store`, `registry`, `inbox`, `push` · `fair` 2 ·
   `goal` "The other phone is offline. Carry the message as far as it can go."
   · `hint` "With no socket the message waits, and something else wakes the phone." ·
   `insight` "The message waits in the inbox. The push notification carried no message, only a nudge: the phone fetches when it wakes."
   - The registry's note reads "no socket". The run ends at `push`; the phone shows nothing.
3. `back` · name "Back online" · the message now starts at the phone, which holds ids up to 41; the inbox
   holds 42 and 43 · walk `server`, `inbox`, `phone`, `server`, `inbox` · `fair` 2 ·
   `goal` "The phone is back and has everything up to 41. Fetch what it missed, then say so."
   · `hint` "It asks for what comes after 41, and the inbox is cleared only when the phone has said it has them." ·
   `insight` "The phone asked for everything after 41, a cursor, and got 42 and 43. Its acknowledgement is what emptied the inbox."
4. `lostack` · name "The acknowledgement is lost" · choice · `fair` 0 ·
   `goal` "The phone showed 42, but its acknowledgement never arrived, so the server sent 42 again. Choose what the phone does with it."
   · `hint` "The phone keeps the ids it has shown." ·
   `insight` "Delivery is at-least-once, so the same message can arrive twice. The phone had already shown id 42 and dropped the copy. That is what makes it look like exactly once."
   - Presses: `Show it` (wrong, costs 3, status "the user sees 42 twice") and `Drop it: same id` (right).
5. `group` · name "A group of two hundred" · choice · `fair` 0 ·
   `goal` "One message to a group of 200. Choose how it is written."
   · `hint` "Count the writes each way." ·
   `insight` "One write to the chat, and each member pulls from their own cursor. Copying it into 200 inboxes is 200 writes for every message; that is fine at 100 members and not at 100,000."
   - Presses: `Copy it into every inbox` (wrong, costs 2, status "200 writes for one message") and
     `Write it once, members pull` (right, status "1 write").

A right press: `feel.clack()`, marked right, `run.solve()` after 1000 ms.

### 4.4 Board

Built like the walk levels of `hops` (read `web/src/games/hops/Board.tsx` and its stylesheet; reuse nothing
from its files, write this game's own).

- **Row 1:** `Readout`: value = messages shown on the other phone (levels 1 to 4) or writes made (level 5),
  label "shown on the phone" or "writes". Status line under it: the last place's line or the level's
  status.
- **Row 2, the stage** (walk levels): the six places as `button.delivered__spot`, each a `Bead d={3}`
  (`state="seat"`; filled in the track's color once visited; the place holding the message has `held`)
  over a `t-label` with its name, laid out on a 3 by 2 grid, columns `repeat(3, minmax(0, 1fr))`,
  `gap: 1.25rem 0.5rem`, in this order: `server`, `store`, `registry`; `phone`, `push`, `inbox`.
  `data-place="{id}"`. The sender is a small bead (1.75rem) with the label "sender" above `server`, joined
  to it by a rod; on level 3 it is labelled "phone, up to 41" and the `phone` spot is the start. A second
  line of `t-label` under a place's name shows its note when it has one ("no socket", "42, 43", "empty").
  A refused tap shows the spot hot for 600 ms.
- **Row 2** (choice levels): the stage shows the phone as a `Bead d={3}` holding the count of times 42 is
  shown (level 4) or the 200 members as a `Tally` of 20 beads (level 5).
- **Row 3:** walk levels: none (the row keeps its height). Choice levels: the two presses as
  `button.delivered__row` (base long bead), stacked, `data-choice="{show | drop | copy | once}"`.
- **Sound:** `feel.bead(i, n)` for a right hop, `feel.thud()` for a wrong one.

### 4.5 Acceptance

- **DL1** Strings, places, routes and costs are exactly §4.1 to §4.3; the lesson code's lines are 46
  characters or fewer.
- **DL2** The test walks each route at cost 0 and proves that at every point of every walk each of the
  other five places costs exactly 1 and moves nothing; that `Show it` costs 3 and `Copy it into every
  inbox` costs 2.
- **DL3** Driven: each of the three routes ends "At par."; a wrong first tap on level 1 (`phone`) shows
  "The phone shows what reaches it." and the count at 1; levels 4 and 5 end "At par." with the right press
  and "Solved, 3 over par." and "Solved, 2 over par." after the wrong one then the right one.
- **DL4** On level 2 the phone's bead stays empty and the readout stays 0.

## 5. `chunks`: Chunks

### 5.1 Definition (exact strings)

- `id` `chunks`; `title` "Chunks"; `pitch` "Sync a changed file by sending only the blocks the server does not have.";
  `concepts` `['sd-design-dropbox']`; `minutes` 6; `counts` `['upload', 'uploads']`.
- `lesson.name` "Hashed chunks: delta sync and dedup"
- `lesson.principle` "Cut a file into blocks and name each block by the hash of its content. To sync, send the list of hashes and upload only the blocks the server lacks. The same names give deduplication for free. Blocks of a fixed size have a trap: one byte inserted at the front moves every boundary and changes every hash, so cut where the content says instead. Two edits of the same version are a conflict to keep, never to resolve silently."
- `lesson.interview` "Split metadata from bytes: a database for the catalog, blob storage for chunks. Upload in three steps: send the chunk hashes, get presigned URLs for the missing ones, commit the new version. Say the numbers: 5 MB chunks make a 50 GB file 10,000 parts. Then sync: a cursor into the change log, and a commit that carries its base version so the second writer gets a conflict copy."
- `lesson.code`:

```
Version sync(File f, long baseVersion) {
  List<String> hashes = new ArrayList<>();
  for (Chunk c : chunker.cut(f)) // by content
    hashes.add(sha256(c.bytes));
  // one call: which of these do you lack?
  Set<String> missing = meta.missing(hashes);
  for (Chunk c : chunker.cut(f))
    if (missing.contains(sha256(c.bytes)))
      blob.put(presign(c), c.bytes);
  try {
    return meta.commit(
        f.id, baseVersion, hashes);
  } catch (StaleBase e) {         // someone
    return meta.conflictCopy(f, hashes);
  }                               // else won
}
```

### 5.2 Rules (`logic.ts`)

- The file on this device is a row of 8 blocks. The server holds some blocks. What the player cannot see
  until hashes are compared: which of the device's blocks the server already has.
- **Upload a block** (tap it): `run.spend()`; the server now has it. Uploading a block the server already
  has is wasted and still costs 1.
- **Compare hashes** (once per level, a press): `run.spend()`; every block then shows whether the server
  has it.
- **Cutting** (level 3 only, a two-way choice, free, allowed only before comparing or uploading):
  `fixed` "blocks of a fixed size" or `content` "cut where the content says". It decides which blocks
  differ from the server's.
- **Done** (a press): when the server has all 8 blocks, `run.solve()`. Otherwise it is refused:
  `run.spend()`, `feel.thud()`, status "{n} blocks are still missing" ("1 block is still missing").
- **Par** is the least cost of any play that ends solved and that uses only what the player can know, by
  search over: compare or not, the cutting where offered, and the set of blocks uploaded. Without
  comparing, any block may be missing, so a play that does not compare has to upload all 8. (Clarified
  2026-11-14, 1:30 AM EST: read literally, uploading only the block that happens to be missing cost 1.) **Fair** is 8: uploading every block without looking.

### 5.3 Levels

Blocks are numbered 1 to 8. "Lacks" lists the blocks the server does not have.

1. `one` · name "One block changed" · lacks 5 · `par` 2, `fair` 8 ·
   `goal` "One block of this file changed since the last sync. Get the server up to date for as few uploads as you can."
   · `hint` "A list of hashes is small and costs one upload. It tells you which blocks the server lacks." ·
   `insight` "A hash list costs one upload and shows that only block 5 differs: two uploads against eight."
2. `three` · name "Three blocks changed" · lacks 2, 5, 7 · `par` 4, `fair` 8 ·
   `goal` "Three blocks changed. Get the server up to date."
   · same hint ·
   `insight` "One list and three blocks: four uploads. The cost follows what changed, not the size of the file."
3. `shift` · name "One byte at the front" · cutting is offered and starts on `fixed` · with `fixed` the
   server lacks all 8; with `content` it lacks block 1 only · `par` 2, `fair` 8 ·
   `goal` "One byte was inserted at the very front of the file. Choose how the file is cut, then get the server up to date."
   · `hint` "With blocks of a fixed size, what happens to every boundary after the new byte?" ·
   `insight` "With fixed sizes the new byte pushed every boundary along, so all eight hashes changed. Cut where the content says, and only the first block was new."
4. `shared` · name "Someone else has it" · a new file; the server lacks 3, 6, 8 (it already holds the
   other five from another user's file) · `par` 4, `fair` 8 ·
   `goal` "This file is new to you, but five of its blocks are already on the server from another user. Get it up there."
   · same hint as level 1 ·
   `insight` "Five blocks are already stored under the same hashes and need not be sent. That is deduplication, and it comes from naming blocks by their content."
5. `both` · name "Two edits, one file" · choice · `par` 0, `fair` 0 ·
   `goal` "Two devices changed the same version of this file while offline. This one commits second. Choose what happens."
   · `hint` "The commit says which version it started from." ·
   `insight` "The second commit named a base version that was no longer the newest, so it was kept as a conflict copy beside the first. Nobody's work vanished."
   - Presses: `Last save wins` (wrong: costs 5, status "the other edit is gone") and
     `Keep both, mark the conflict` (right: `run.solve()` after 1000 ms).

### 5.4 Board

- **Row 1:** `Readout`: before comparing, value = 8 minus the blocks uploaded so far, label "blocks the
  server may lack"; after comparing, value = the blocks the server really lacks, label "blocks the server
  lacks". Status line under it.
- **Row 2, the stage** (levels 1 to 4), two rods one above the other, each with a `t-label` at its start:
  "this device" and "server". Each rod holds 8 beads, `gap: 0.25rem`,
  `--d: min(max(3rem, 7cqh), calc((100cqw - 2rem) / 8 - 0.25rem))`: 44 px or more on a 420 px well.
  (Corrected 2026-11-14, 1:30 AM EST: the default size for 8 across came out at 41 px.)
  - Device beads are `button`s (`data-block="{n}"`, `aria-label="block {n}"`), `t` by block number.
    Before comparing they all look the same. After comparing, a block the server lacks is ringed
    (`held`); one it has is `state="dim"`.
  - Server beads: `state="unknown"` before comparing; after it, the block's own color when the server has
    it and `state="seat"` when it lacks it. An uploaded block arrives on the server rod (300 ms,
    `var(--clack)`) and takes its color at once, compared or not.
  - Level 3, above the rods: the cutting as two `button.chunks__row` side by side, `Fixed size` and
    `By content` (`data-cut="fixed | content"`), the chosen one in the chosen look; disabled once
    anything has been spent. Changing it redraws which device blocks match.
- **Row 2** (level 5): two device beads labelled "laptop" and "phone", each with a `t-label` "edited
  version 7", and a server bead "version 8, from the laptop".
- **Row 3:** levels 1 to 4: `Press kind="quiet"` "Compare hashes" (`data-act="compare"`, disabled once
  used) and `Press kind="hue"` "Done" (`data-act="done"`). Level 5: the two presses as
  `button.chunks__row`, stacked, `data-choice="last | both"`.
- **Sound:** before comparing, every upload sounds the same, `feel.clack()`: the sound must not tell a
  needed block from a wasted one. After comparing: `feel.bead(i, 8)` for an upload the server lacked,
  `feel.thud()` for a wasted one. Comparing itself: `feel.clack()`. (Corrected 2026-11-14, 1:30 AM EST.)

### 5.5 Acceptance

- **CH1** Strings and level data are exactly §5.1 and §5.3; the lesson code's lines are 46 characters or
  fewer.
- **CH2** The test proves each par by the search of §5.2 (2, 4, 2, 4, 0), that fair is 8 on levels 1 to
  4, that a wasted upload costs 1 and changes nothing, that `Done` refused costs 1, and that on level 3
  `fixed` cannot do better than 8.
- **CH3** Driven: level 1 `compare`, block 5, `done` ends "At par."; level 2 `compare`, blocks 2, 5, 7,
  `done`; level 3 `By content`, `compare`, block 1, `done`; level 4 `compare`, blocks 3, 6, 8, `done`;
  level 5 `both`: each ends "At par.". On level 1, all eight blocks then `done` ends "6 over par." (two
  marks); `done` with nothing uploaded is refused with "1 block is still missing" and the count at 1.
- **CH4** Before comparing, nothing on the board tells a block the server has from one it lacks (the
  reviewer reads the DOM: no attribute, class or label differs).

## 6. Order of work and report

Build in this order, finishing one before starting the next: `chunks`, `fanout`, `delivered`, `lastseat`.
Report as base spec §7, per game. Every time written for a person is America/New_York, labelled EST or EDT.
