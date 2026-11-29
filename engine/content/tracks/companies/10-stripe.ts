import type { Unit } from '../../types.ts';

export const stripePlaybook: Unit = {
  id: 'co-stripe',
  track: 'companies',
  title: 'Stripe playbook',
  icon: 'ST',
  blurb: 'Practical rounds in your own IDE: Bug Squash, Integration, building from a spec, and idempotency everywhere.',
  concepts: [
    {
      id: 'co-stripe-loop',
      title: 'The Stripe loop',
      hook: 'Stripe tests the job itself: debug a real repo, integrate with an API from its docs, and build from a spec, mostly in your own IDE.',
      predict: {
        prompt: 'In Stripe\'s Bug Squash round you get a real repository with a real bug. What do you think matters most?',
        options: ['Knowing the codebase in advance', 'A fast, systematic debugging process you narrate out loud', 'Writing the most elegant fix'],
        reveal: 'Nobody knows the repo in advance. Candidates report that what is scored is your process: reproduce, read the error, narrow it down, fix, and prove the fix with a test, while explaining your reasoning.',
      },
      explain: {
        story: {
          body: [
            'Most companies test whether you can solve puzzles. Stripe tests whether you can do the work: its signature rounds look like a normal day as a payments engineer. That suits you, because practical backend work is your strength.',
            'Bug Squash gives you a real repository with a real bug. In Stripe\'s older wording, candidates "solve a real historical bug in an open-source project". Integration has you clone a repo, transform JSON, call an API using only its docs, and handle pagination and errors. Both run in your own IDE with web lookup allowed.',
            'The recruiter screen counts as a real round, so prepare for it. Everything here is reported by candidates (2025–2026); confirm your exact rounds and tool rules with your recruiter.',
          ],
          takeaway: 'Stripe tests real work: debugging, integrating and building cleanly.',
        },
        visual: {
          body: [
            'Draw the onsite as five boxes. The API or system design box is reported mainly for L3 (senior); at L2 your onsite leans even more on the practical rounds.',
          ],
          code: `Recruiter screen         (counts as a real round)
   |
Technical screen         practical coding; often HackerRank OA in 2026
   |
Onsite: about 5 rounds
   +-- Coding        build against a spec
   +-- Bug Squash    debug a real repo        (own IDE, web lookup)
   +-- Integration   API from its docs        (own IDE, web lookup)
   +-- API / system design   mainly L3+
   +-- Behavioral / manager
   +-- sometimes a writing exercise`,
          takeaway: 'Three practical rounds are the core of the onsite.',
        },
        math: {
          body: [
            'Levels [M]: mid-level is L2. L3 is senior, roughly equal to Google L5. Target L2.',
            'Bug Squash language [conflict]: older Stripe wording says your language of choice; a newer guide says the interviewer picks. Ask your recruiter.',
            'AI policy: no official statement. 2025 reports say banned. A 2026 Reddit post says AI is banned in Bug Squash and Integration but syntax lookup is fine. A HackerRank round with an embedded AI agent was last reported on Sept 24, 2026 [L/M]. Confirm the rules for each round.',
          ],
          formula: 'Mid-level         = L2   (L3 = senior ~ Google L5)\nOnsite            = ~5 rounds\nBug Squash / Int. = own IDE + web lookup; AI reported banned\nDesign round      = mainly L3+\nAI rules          = confirm per round with the recruiter',
        },
        example: {
          body: [
            'Integration drill: "Fetch all charges from this API and total them by currency." The API returns pages of 100 with a has_more flag and uses starting_after as the cursor, the style Stripe\'s own public API uses.',
            'Talk while you code: loop until has_more is false, use the last item\'s id as the next cursor, retry 429 and 5xx responses with backoff, and never retry a 4xx validation error. Mention that a POST would need an idempotency key before retrying.',
          ],
          code: `List<Charge> all = new ArrayList<>();
String cursor = null;
boolean hasMore = true;
while (hasMore) {
  String url = BASE + "/v1/charges?limit=100"
      + (cursor == null ? "" : "&starting_after=" + cursor);
  JsonNode page = getWithRetry(url);   // retry 429/5xx with backoff
  for (JsonNode c : page.get("data")) {
    all.add(Charge.from(c));
  }
  hasMore = page.get("has_more").asBoolean();
  if (hasMore) cursor = all.get(all.size() - 1).id();
}
Map<String, Long> byCurrency = all.stream().collect(
    groupingBy(Charge::currency, summingLong(Charge::amount)));`,
          takeaway: 'Paginate to the end, retry only what is safe, and say why.',
          task: {
            title: 'Total charges by currency',
            problem: 'Fetch every charge from a paginated API and total the amounts for each currency.',
            given: 'Page 1: usd 500, eur 300, has_more true; page 2: usd 200, has_more false',
            result: '{usd=700, eur=300} (in any order), after two requests',
          },
        },
      },
      checks: [
        {
          id: 'co-stripe-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What happens in Stripe\'s Bug Squash round?',
          options: [
            { text: 'You debug a real bug in a real repository, usually in your own IDE', correct: true, why: 'Right. Stripe\'s older wording describes solving a real historical bug in an open-source project.' },
            { text: 'You solve a LeetCode hard on a whiteboard', why: 'Stripe\'s signature rounds are practical, not whiteboard puzzles.' },
            { text: 'You review a pull request for style issues', why: 'Bug Squash is about finding and fixing a real bug, not reviewing style.' },
          ],
        },
        {
          id: 'co-stripe-loop-q2',
          kind: 'choice',
          level: 2,
          prompt: 'In the Integration round, the API returns HTTP 429 on page 7. What should your code do?',
          options: [
            { text: 'Wait with backoff (respecting any Retry-After header) and retry the same GET', correct: true, why: '429 means rate limited. A GET is safe to retry; backoff avoids making the overload worse.' },
            { text: 'Skip page 7 and continue with page 8', why: 'You would silently lose data, and with cursor pagination you cannot reach page 8 without page 7\'s last id.' },
            { text: 'Crash with a stack trace, since the API is broken', why: '429 is normal, expected behavior from a rate-limited API. Handling it is the point of the round.' },
          ],
        },
        {
          id: 'co-stripe-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Which level should you target at Stripe as a mid-level engineer?',
          options: [
            { text: 'L2', correct: true, why: 'Candidates report L2 as mid-level, with L3 as senior.' },
            { text: 'L3', why: 'L3 is reported as senior, roughly Google L5.' },
            { text: 'ICT3', why: 'ICT3 is Apple\'s label.' },
          ],
        },
        {
          id: 'co-stripe-loop-q4',
          kind: 'choice',
          level: 3,
          prompt: 'The day before your onsite you are unsure whether you may use an AI assistant in Bug Squash. What is the right move?',
          options: [
            { text: 'Ask the recruiter for the rules of each round, and practice debugging without AI either way', correct: true, why: 'Reports conflict and vary by round. Get the answer in writing and be ready to work without AI.' },
            { text: 'Use it; web lookup is allowed, so AI must be too', why: 'Web lookup and AI are different. A 2026 report says AI is banned in Bug Squash even though syntax lookup is fine.' },
            { text: 'Assume the AI-agent HackerRank format applies to every round', why: 'That format was reported for one round type, not the whole onsite.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-stripe-values',
      title: 'What Stripe screens for',
      hook: 'Stripe screens for users-first craft and reliability, and in payments that means idempotency should come up before anyone asks.',
      explain: {
        story: {
          body: [
            'Stripe moves real money. If a network blip makes a client retry a charge, the customer must not pay twice. That is why candidates say idempotency and retries should come up early in design answers, and using idempotency keys earns credit in the Integration round.',
            'An idempotent operation has the same effect whether it runs once or many times. The client sends a unique key with each logical request; the server remembers the first result for that key and replays it on retries instead of doing the work again.',
            'Stripe\'s operating principles also stress craft and writing. Clear names, small functions, tests and a short written explanation all count.',
          ],
          takeaway: 'Same key, same result: retries must never double-charge.',
        },
        math: {
          body: [
            'Stripe\'s operating principles [H] are below. Behavioral answers land best when they show one of these in action.',
            'Idempotency rules, as Stripe\'s public API docs describe its own Idempotency-Key header: the first result for a key, success or error, is saved and replayed; reusing a key with different parameters is rejected; keys can be pruned after they are at least 24 hours old. Your design should follow the same rules.',
          ],
          formula: 'Principles: Users first; Create with craft and beauty;\n  Move with urgency and focus; Collaborate egolessly;\n  Stay curious; Obsess over talent\n\nIdempotent:  f(f(x)) has the same effect as f(x)\nKey rules:   same key + same params  -> replay saved result\n             same key + diff params  -> reject (e.g. 422)\n             same key, still running -> 409, retry later',
        },
        example: {
          body: [
            'Design sketch for POST /payments. The UNIQUE constraint on the key column is what makes this safe under concurrency: two identical requests racing each other cannot both insert the key row.',
            'Failure case to mention: if the server crashes after charging but before saving the result, the key row stays "in progress". Pass the same key to the payment provider so a retry cannot charge twice, and have a recovery job resolve stuck rows.',
          ],
          code: `@PostMapping("/payments")
ResponseEntity<String> create(@RequestHeader("Idempotency-Key") String key,
                              @RequestBody PaymentRequest req) {
  String fp = fingerprint(req);                 // hash of the params
  Optional<Saved> prior = keys.find(key);
  if (prior.isPresent()) {
    Saved s = prior.get();
    if (!s.fingerprint().equals(fp)) return status(422, "key reused");
    if (s.inProgress()) return status(409, "in progress");
    return status(s.code(), s.body());          // replay first result
  }
  keys.insertInProgress(key, fp);  // UNIQUE(key): racing twin -> 409
  Result r = payments.charge(req, key);         // provider gets the key
  keys.complete(key, r.code(), r.body());
  return status(r.code(), r.body());
}`,
          takeaway: 'Key row first, unique constraint for races, replay on retry.',
          task: {
            title: 'Idempotent payment endpoint',
            problem: 'Accept a payment request carrying a client key so that the same key never charges twice: a retry gets the first response, and the key reused for a different request is refused.',
            result: 'One charge per key: a retry replays the first reply; the key with another body gets 422.',
          },
        },
        visual: {
          body: [
            'Map your stories to Stripe\'s principles. For Sam, the booking API is the strongest Stripe story because it is API work that many consumers depended on.',
          ],
          code: `Users first           -> Booking API for about 300 clinics
Craft and beauty      -> Booking API contracts; clean reusable library
Urgency and focus     -> Carrier-import library in two weeks
Collaborate egoless.  -> Pairing with the teams that adopted the library
Stay curious          -> ML POC (target: half the false delay alerts)
Reliability           -> Tidewatch outage: alerting added, owned`,
          takeaway: 'Lead with API and reliability stories.',
        },
      },
      checks: [
        {
          id: 'co-stripe-values-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What does it mean for a POST /payments endpoint to be idempotent?',
          options: [
            { text: 'Sending the same request with the same key twice charges the customer once and returns the same result', correct: true, why: 'Exactly. Retries replay the saved result instead of doing the work again.' },
            { text: 'The endpoint always returns 200', why: 'Idempotency is about effects, not status codes. A replayed error is still idempotent.' },
            { text: 'The endpoint never changes data', why: 'That describes a safe, read-only method like GET. A POST can change data and still be idempotent with a key.' },
          ],
        },
        {
          id: 'co-stripe-values-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Two identical requests with the same Idempotency-Key arrive at the same millisecond on two servers. Both call keys.find(key) and see nothing. What prevents a double charge?',
          options: [
            { text: 'A UNIQUE constraint on the key column, so only one insertInProgress succeeds and the other returns 409', correct: true, why: 'The database enforces the race the application code cannot. The loser backs off and retries later.' },
            { text: 'The find() check, since it runs first', why: 'Both finds can run before either insert. Check-then-act in app code is a classic race.' },
            { text: 'Nothing; this case is too rare to matter', why: 'Client retries after timeouts make near-simultaneous duplicates common in payments.' },
          ],
        },
        {
          id: 'co-stripe-values-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A client reuses an idempotency key but changes the amount from 500 to 5000. What should the server do?',
          options: [
            { text: 'Reject it with an error such as 422, since the key was used with different parameters', correct: true, why: 'Replaying the 500 result would hide a client bug; charging 5000 would break the key\'s meaning. Stripe\'s API also rejects this case.' },
            { text: 'Charge 5000, since it is a new amount', why: 'The key promised "this is the same request". Different params under the same key signal a bug.' },
            { text: 'Replay the original 500 result silently', why: 'The client would believe 5000 was charged. Errors should be loud.' },
          ],
        },
        {
          id: 'co-stripe-values-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Which of Sam’s stories is the best fit for "Create with craft and beauty"?',
          options: [
            { text: 'Designing the booking API contracts that about 300 clinics depended on', correct: true, why: 'A precise, well-designed API contract is the Stripe definition of craft.' },
            { text: 'Moving from the help desk into engineering', why: 'A great growth story, but it is about the path, not craft in a piece of work.' },
            { text: 'Running Tidewatch on one server', why: 'It could show ownership, but the booking API is a more direct API-craft example.' },
          ],
        },
      ],
      minutes: 18,
    },
    {
      id: 'co-stripe-scripts',
      title: 'Your Stripe scripts',
      hook: 'Rehearse your intro, "Why Stripe", and two technical talk-throughs: debugging an unfamiliar repo and designing an idempotent payments endpoint.',
      explain: {
        story: {
          body: [
            'For Stripe, open your intro with an API or integration you made reliable. Then rehearse the two technical walkthroughs, because narrating your process is what Bug Squash and the design discussion score.',
            'Your "Why Stripe" can be specific: the API craft, the writing culture, and the fact that it moves real money. Any work where a wrong answer had real consequences gives you a connection to that last one.',
          ],
          takeaway: 'Lead with APIs and reliability; rehearse narrating your process.',
        },
        visual: {
          body: [
            'The debugging talk-through follows one loop. Say each step out loud as you do it.',
          ],
          code: `1. Read the README, run the tests      (what is the baseline?)
2. Reproduce the bug                    (failing test or script)
3. Read the stack trace bottom-up to your code
4. Narrow: log, breakpoint, git log / blame on suspect files
5. Form one hypothesis, test it, repeat
6. Smallest fix  +  a regression test
7. Run the full suite; explain root cause in two sentences`,
          takeaway: 'Reproduce, narrow, fix, prove.',
        },
        example: {
          body: [
            'Questions to ask Stripe interviewers: How are API changes reviewed for backward compatibility? How does writing shape decisions here? What makes a strong L2 versus an L3?',
            'The backward-compatibility question shows you think like an API owner. Stripe keeps old API versions working for existing integrations, so it is a topic interviewers care about.',
          ],
          takeaway: 'Ask about API compatibility, writing, and the L2 to L3 bar.',
        },
      },
      checks: [
        {
          id: 'co-stripe-scripts-q1',
          kind: 'choice',
          level: 2,
          prompt: 'In Bug Squash you have found a likely culprit after 15 minutes. What should you do before changing code?',
          options: [
            { text: 'Make sure you have a reproduction, ideally a failing test, so you can prove the fix', correct: true, why: 'Without a reproduction you cannot show the fix works. A failing test that goes green is the strongest proof.' },
            { text: 'Rewrite the whole module to be cleaner', why: 'A large rewrite risks new bugs and wastes time. Make the smallest fix first.' },
            { text: 'Stop narrating so you can focus', why: 'Your narration is part of what is scored. Keep the interviewer with you.' },
          ],
        },
        {
          id: 'co-stripe-scripts-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which TMAY hook fits Stripe best?',
          options: [
            { text: 'Building the booking API that about 300 clinics rely on, contract first', correct: true, why: 'APIs many consumers depend on are the heart of Stripe\'s work.' },
            { text: 'Your React UI work', why: 'Real experience, but Stripe\'s core rounds are backend and API focused.' },
            { text: 'A course project', why: 'Your professional API work is a much stronger signal.' },
          ],
        },
        {
          id: 'co-stripe-scripts-q3',
          kind: 'choice',
          level: 3,
          prompt: 'In the payments design talk-through, when should you bring up idempotency?',
          options: [
            { text: 'Early, as soon as you define the create endpoint, because retries are certain in payments', correct: true, why: 'Candidates say idempotency should come up early. Waiting to be asked looks like you missed the main risk.' },
            { text: 'Only if the interviewer asks about it', why: 'At Stripe, not raising it yourself is a missed signal.' },
            { text: 'Never; it is an implementation detail', why: 'In payments it decides whether customers are double-charged. It is a design decision.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-stripe-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: Acme Freight, Java/Spring Boot, PostgreSQL, shipment tracking',
            'Proof: the booking API about 300 clinics use, contract first',
            'Second proof: reusable import library in two weeks, adopted by two teams',
            'How I work: measure first, own what I ship',
            'Bridge: API craft and moving real money',
          ],
          model: "I'm a backend engineer at Acme Freight, working in Java and Spring Boot with PostgreSQL on the platform that tracks every shipment, so correctness under load is daily work for me. Before that I was at Brightside Clinics, where I built version two of the booking API that about 300 clinics use. That's where I learned that an API contract is a promise: [one reliability practice you used, such as how you handled errors, retries or versioning]. At Acme I built a reusable library for carrier feeds in two weeks that two other teams adopted. I came into engineering from an IT help desk, without a CS degree. Stripe is where API craft and moving real money meet, which is exactly the work I want to do.",
          pitfalls: ['No API or reliability angle', 'Listing every technology', 'Claiming idempotency work you did not do'],
          followUps: ['How did you version the booking API?', 'How did you handle failures between services?'],
          draft: true,
        },
        {
          id: 'co-stripe-scripts-r2',
          prompt: 'Why Stripe?',
          seconds: 60,
          outline: [
            'API craft: Stripe\'s API is the product',
            'Real money: correctness and reliability matter',
            'Writing culture',
            'The specific team',
          ],
          model: "Three things. First, at Stripe the API is the product, and the work I've enjoyed most is API work: the booking API at Brightside that about 300 clinics depended on. Second, it moves real money, and I like the pressure to be correct; [a time a wrong answer would have had real consequences in your work]. Third, the writing culture. I wrote the guide other teams use to adopt my library, and I think clear writing is how engineering decisions should get made. And specifically, [team name]'s work on [domain] is [why it interests you].",
          pitfalls: ['"Stripe is a great company" with nothing specific', 'Not connecting to your API work'],
          followUps: ['What do you think makes a great API?', 'How does writing help engineering decisions?'],
          draft: true,
        },
        {
          id: 'co-stripe-scripts-r3',
          prompt: 'You\'ve just cloned a repo you\'ve never seen and there\'s a bug report. Talk me through how you\'d find and fix it.',
          seconds: 120,
          outline: [
            'Orient: README, build, run the test suite for a baseline',
            'Reproduce: turn the bug report into a failing test or script',
            'Narrow: stack trace bottom-up, logs or breakpoints, git log on suspect files',
            'Hypothesize and test one cause at a time',
            'Smallest fix plus a regression test; run the full suite',
            'Explain the root cause in two sentences',
          ],
          model: "First I orient. I read the README, build it, and run the test suite so I know what passes today. Then I reproduce the bug. I try to turn the report into a failing test, because that becomes my proof later. If there's a stack trace, I read it from the bottom up until I hit the project's own code, and that's where I start. To narrow it down, I add logging or a breakpoint around the suspect path and check git log on those files, since recent changes are a common cause. I form one hypothesis at a time and test it, out loud, so you can follow. Once I find the cause, I make the smallest fix that makes the failing test pass, run the full suite to check I didn't break anything, and then explain the root cause in a sentence or two. I use the same loop at work, for example [a real bug you tracked down this way].",
          pitfalls: ['Reading the whole codebase before running anything', 'Fixing without a reproduction', 'Going silent while debugging'],
          followUps: ['What if there is no stack trace?', 'What if the tests are already failing before you start?', 'How would you use git bisect here?'],
        },
        {
          id: 'co-stripe-scripts-r4',
          prompt: 'Design an endpoint for creating a payment. How do you make sure a customer is never charged twice?',
          seconds: 180,
          outline: [
            'Client sends an Idempotency-Key with each logical payment',
            'Server stores the key with a params fingerprint before doing work; UNIQUE constraint handles races',
            'Retry with same key and params replays the saved result; different params is rejected',
            'In-progress duplicates get 409; client retries with backoff',
            'Crash between charge and save: pass the key downstream, recovery job for stuck rows',
            'Key retention, for example at least 24 hours',
          ],
          model: "I'd make POST /payments idempotent with a client-supplied Idempotency-Key header. The client generates one key per logical payment and reuses it on every retry. On the server, before doing any work, I insert a row with the key, a hash of the request parameters, and status in progress. The key column has a unique constraint, so if two identical requests race, only one insert wins and the other gets a 409 and retries later. If the key already exists and is complete, I replay the saved status code and body, even if the first attempt was an error. If the same key comes with different parameters, that's a client bug, so I reject it with a 422. Then the risky case: the server crashes after charging but before saving the result. I'd pass the same key to the payment processor so a retry can't charge twice there either, and run a recovery job that resolves rows stuck in progress. Finally I'd expire keys after a retention window, for example at least 24 hours, which is the window Stripe's own API documents.",
          pitfalls: ['Relying on a check-then-insert in application code without a unique constraint', 'Forgetting the crash-between-steps case', 'Treating idempotency as only a client concern'],
          followUps: ['Where do you store the keys, and how big does that table get?', 'How would webhooks to merchants be made idempotent?', 'What about partial refunds?'],
        },
      ],
      minutes: 20,
    },
  ],
  boss: [
    {
      id: 'co-stripe-q1',
      kind: 'choice',
      level: 3,
      prompt: 'Your client times out on POST /payments and does not know whether the charge happened. What is the correct retry behavior?',
      options: [
        { text: 'Retry with the same Idempotency-Key; the server replays the result if it already charged', correct: true, why: 'This is exactly why idempotency keys exist: the client can safely retry an unknown outcome.' },
        { text: 'Retry with a new key to make sure it goes through', why: 'A new key tells the server it is a new payment, which can charge the customer twice.' },
        { text: 'Never retry payments; show an error to the user', why: 'That loses legitimate payments. Idempotency keys make retries safe.' },
      ],
    },
    {
      id: 'co-stripe-q2',
      kind: 'choice',
      level: 2,
      prompt: 'Which part of your Integration-round code will most likely earn extra credit?',
      context: 'Task: copy all customers from API A to API B. A pages with has_more/starting_after. B has POST /customers that accepts an Idempotency-Key.',
      options: [
        { text: 'Sending a deterministic Idempotency-Key (for example derived from the source customer id) on each POST to B, so reruns do not create duplicates', correct: true, why: 'Candidates report idempotency keys earn credit in Integration. Deterministic keys make the whole job safely re-runnable.' },
        { text: 'Loading everything into memory first to save time', why: 'This does not improve correctness and can fail on large datasets.' },
        { text: 'Catching all exceptions and continuing silently', why: 'Silent failures lose data. Handle specific errors and report the rest.' },
      ],
    },
    {
      id: 'co-stripe-q3',
      kind: 'choice',
      level: 2,
      prompt: 'Which statement about Stripe\'s interviews is best supported by the research?',
      options: [
        { text: 'Bug Squash and Integration run in your own IDE with web lookup allowed, and AI rules vary by round, so confirm them', correct: true, why: 'That matches the research, including the conflicting AI reports.' },
        { text: 'Stripe officially allows AI assistants in every round', why: 'There is no official statement, and most reports say AI is banned in Bug Squash and Integration.' },
        { text: 'Every Stripe candidate gets a system design round', why: 'The API/system design round is reported mainly for L3 and above.' },
      ],
    },
    {
      id: 'co-stripe-q4',
      kind: 'choice',
      level: 3,
      prompt: 'Spot the bug in this idempotency logic.',
      context: 'Saved s = keys.find(key);\nif (s != null) return replay(s);\nResult r = payments.charge(req);\nkeys.save(key, r);\nreturn r;',
      options: [
        { text: 'Two concurrent requests can both see no saved key and both charge; the key must be claimed (unique insert) before charging', correct: true, why: 'Check-then-act race. Insert the key row first under a unique constraint, then charge.' },
        { text: 'replay() should charge again to be safe', why: 'Charging again defeats the purpose of idempotency.' },
        { text: 'There is no bug; find() is fast enough to avoid races', why: 'Speed does not prevent races. Only an atomic claim does.' },
      ],
    },
  ],
};
