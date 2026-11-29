# Games: the classic design prompts (track `system-design`, unit `sd-classics`)

Build these five. Rules for building are in `web/GAMES.md`; read its "Who it is for" first.

The gap these answer, in the learner's own baseline: "Interview-format system design: you reason well about
real systems; practice ... deep dives on classic prompts". The learner runs a real system and does not need
caching or queues explained. What is missing is each prompt's own hard part, the deep dive an interviewer
steers toward. Each game is that one hard part, played. Take the facts and the vocabulary from the
curriculum's walkthroughs: `mobile/src/content/tracks/system-design/05-classic-designs.ts`. Turn-based.

## `shorten` — "Shorten" (concepts `sd-design-url-shortener`, `sd-unique-ids`)
Three app servers hand out short codes for arriving links, and no two links may get the same code.
The player serves each request by choosing how that server gets a code: "random code, then check the
database" (1 trip, and another on every collision: the game is an adversary that makes a collision whenever
the keyspace allows it to matter); "ask the counter service" (1 trip per request; when the counter is down
nothing can be issued); "take a block of 100 numbers from the counter" (1 trip per block, then free until the
block runs out, and blocks survive a counter outage). The number is shown turned into base 62.
Cost is trips plus 5 for each request that could not be served. Readout: "trips to shared state".
Levels: 12 requests, all three ways open (find blocks); a counter outage in the middle; a server restart
that loses its block (the gap in the sequence is fine: say so in the insight). Then two short levels on the
other decisions: slide the code length to the fewest characters that hold 100 million links a month for five
years (62^n shown live); and choose the redirect for a product that counts clicks (a permanent redirect is
remembered by browsers and the clicks vanish: play ten clicks and count what reaches the server).
Par by search over the choices.
Lesson: uniqueness without a trip per request comes from handing out ranges; base 62 of a counter gives
short codes with no collisions; read-heavy, so cache; 301 against 302 is an analytics decision.

## `fanout` — "Fan out" (concept `sd-design-news-feed`)
People who follow each other (beads and links), posts, and people opening their feed. For each author the
player chooses how their posts travel: "push" (on posting, write into every follower's feed: costs the
follower count) or "pull" (on opening a feed, fetch from each pulled author the reader follows: 1 each).
Tap an author to switch. "Run the day" plays a script of posts and feed opens and counts the work.
Readout: "writes and fetches". Cost is the work beyond the best assignment; par 0, computed exactly per
author (the choice for one author does not depend on the others).
Levels: ordinary people who post rarely and read often (push everyone); a quiet network where feeds are
rarely opened (pull); one author with 5,000 followers who posts ten times (push for everyone but them);
followers who have not opened the app in a month (a third choice appears: push only to active followers).
Lesson: fan-out on write makes reads cheap and posts expensive, fan-out on read the opposite; real feeds are
hybrid, pushing for ordinary accounts and pulling for the few with huge followings. This is the deep dive
the prompt exists for; say what else gets asked (ranking, pagination by cursor, a cache of the feed).

## `lastseat` — "The last seat" (concept `sd-design-ticketmaster`)
Two buyers, one seat. Each buyer's steps are a column of beads: see the seat is free, choose it, pay (slow),
get the ticket. The player is the scheduler: tap a buyer to run their next step.
Level 1, break it: both buyers end with a ticket for the same seat. Cost is the steps taken; par is the
shortest such schedule (breadth-first search). Level 2, fix it: drag one remedy onto the step where it
belongs: "hold the seat for five minutes" on choosing, or "book only if still free" on the final write, or
"check again before paying" (which does not close the gap); the game replays its worst schedule against the
choice. Cost is wrong attempts; par 0. Level 3: the hold runs out while a buyer is still paying, and the
other buyer takes the seat: choose what the system does with the late payment (refuse and refund, never give
two tickets). Level 4: 200 buyers arrive at once for 20 seats: slide how many are let in per turn from a
waiting room; cost is turns the booking service was over its capacity plus buyers left waiting past the end.
Readout: "tickets for this seat".
Lesson: checking and booking are two steps with a gap between them. Close it with a hold that expires, and
make the final write conditional so the database is the judge; a waiting room protects the system on the day
tickets open. Name the pieces an interviewer expects: the seat states, the hold's expiry, the idempotent
confirm.

## `delivered` — "Delivered" (concepts `sd-design-chat`, `sd-design-notifications`)
A message has to reach a phone that keeps going offline. A small map: sender, the connection server holding
live sockets, the message store, the push service, the recipient's phone. The player moves the message hop
by hop (tap the next place). A wrong hop costs 1 and says what that place is for. The phone's state changes
by script (online, offline, back online, an acknowledgement lost on the way back).
Levels: both online (through the socket, stored first); recipient offline (store, then a push notification:
the push carries no message body in this design, only a nudge); the phone comes back (it asks for
everything after the last id it has: a cursor, not "everything"); an acknowledgement is lost (the server
sends again: the phone must drop the duplicate by id, or the user sees the message twice: cost 3); a group
of 200 (write once and let members pull by cursor, or copy into 200 inboxes: count the writes both ways).
Readout: "messages shown on the phone" (it should end at exactly one per message).
Par 0. Lesson: store before you send; sockets for the online, push for the offline, a cursor to catch up;
delivery is at-least-once, so the client dedupes by id and orders by a server sequence.

## `chunks` — "Chunks" (concept `sd-design-dropbox`)
A file is a row of block beads; a block's color is its hash. The file changes and has to be synced to the
server, a block upload costing 1 and a hash list costing 1 for the whole file.
Level 1: one block in the middle changes: upload the whole file or compare hashes and send one block.
Level 2: three blocks change. Level 3: one byte is inserted at the front. With fixed-size blocks every
block's content shifts, every color changes and everything must be sent; the player then switches to
"cut blocks where the content says" (content-defined chunking) and sees only the first block change.
Level 4: the same block already exists on the server from another user: sending its hash is enough.
Level 5: two devices changed the same file while offline: the player chooses between "last save wins" (the
other edit is shown vanishing: cost 5) and "keep both, mark the conflict".
Readout: "blocks uploaded". Par by search over the choices in each level.
Lesson: sync is "send only what the other side lacks": split files into blocks, name blocks by their hash,
upload the missing ones; content-defined boundaries survive inserts; the same hashes give deduplication; a
conflict is kept, never silently resolved.
