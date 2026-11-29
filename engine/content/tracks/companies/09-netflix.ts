import type { Unit } from '../../types.ts';

export const netflixPlaybook: Unit = {
  id: 'co-netflix',
  track: 'companies',
  title: 'Netflix playbook',
  icon: 'NF',
  blurb: 'Practical coding, design and data modeling, judged against the culture memo and the keeper test.',
  concepts: [
    {
      id: 'co-netflix-loop',
      title: 'The Netflix loop',
      hook: 'Netflix runs a fast, team-owned loop where the culture memo is the bar in every round, not only the behavioral ones.',
      predict: {
        prompt: 'Candidates often say one part of the Netflix loop surprised them most. Which do you guess?',
        options: ['The coding difficulty', 'The behavioral and culture rounds', 'The system design scale'],
        reveal: 'Candidates repeatedly describe the culture rounds as a "much harder vibe check than I expected". Netflix often runs two of them, and interviewers know the culture memo in detail.',
      },
      explain: {
        story: {
          body: [
            'Netflix hires few people and leans senior, so each team runs its own process and moves quickly: candidates report 3–5 weeks end to end. The technical rounds are practical: build a cache or a rate limiter, design something at streaming or ads scale, and model data.',
            'What makes Netflix different is how seriously it treats culture. The culture memo describes how people are expected to work, and interviewers test you against it in every round. Often two whole rounds are about it.',
            'Netflix leans senior, so as a mid-level engineer you should target roles at L4 rather than L5, which Netflix calls Senior. Everything here is reported by candidates (2025–2026); confirm the format with your recruiter.',
          ],
          takeaway: 'Practical technical rounds, culture as the bar everywhere, and target L4.',
        },
        visual: {
          body: [
            'The hiring manager appears before the onsite, not only at the end. Treat that conversation as a culture round.',
          ],
          code: `Recruiter
   |
Technical screen      (reported example: build a TTL cache)
   |
Hiring-manager conversation
   |
Onsite: 4-5 rounds (sometimes up to 8)
   +-- practical coding  (caches, rate limiters)
   +-- system design     (streaming / ads scale)
   +-- data modeling
   +-- culture rounds    x2 is common
   |
Decision        total: about 3-5 weeks`,
          takeaway: 'Short timeline, practical rounds, two culture rounds.',
        },
        math: {
          body: [
            'Levels [M, sources conflict]: Netflix introduced levels in 2022. External hiring is mostly L4–L6, and L5 is "Senior". As a mid-level candidate with about two years of experience, aim for L4 roles.',
            'Format [M]: onsite 4–5 rounds, sometimes up to 8; often 2 culture rounds; 3–5 weeks total. Each team owns its format.',
            'AI policy [L]: Netflix has no published policy and sources conflict; some early-career CodeSignal assessments reportedly include AI. Assume no AI unless told, and ask.',
          ],
          formula: 'Target level  = L4 (L5 = Senior)\nOnsite        = 4-5 rounds, up to 8; often 2 culture\nTimeline      = 3-5 weeks\nAI            = unclear; assume banned, ask the recruiter',
        },
        example: {
          body: [
            'One reported screen is a TTL cache: put(key, value, ttl) and get(key), where expired entries return nothing. Start simple, say the tradeoffs out loud, then extend.',
            'Lazy expiry (check on read) is O(1) per call but leaves dead entries in memory. Mention the follow-ups before you are asked: a background sweep or a priority queue ordered by expiry time, a size cap with LRU eviction, and thread safety with ConcurrentHashMap. Injecting the clock makes it testable.',
          ],
          code: `class TtlCache<K, V> {
  private record Entry<V>(V value, long expiresAt) {}
  private final Map<K, Entry<V>> map = new HashMap<>();
  private final LongSupplier clock;          // inject for tests

  TtlCache(LongSupplier clock) { this.clock = clock; }

  void put(K key, V value, long ttlMillis) {
    map.put(key, new Entry<>(value, clock.getAsLong() + ttlMillis));
  }

  V get(K key) {
    Entry<V> e = map.get(key);
    if (e == null) return null;
    if (clock.getAsLong() >= e.expiresAt()) {  // lazy expiry
      map.remove(key);
      return null;
    }
    return e.value();
  }
}`,
          takeaway: 'Ship the simple version, then name memory, eviction and concurrency follow-ups.',
          task: {
            title: 'Cache with expiry',
            problem: 'Store a value under a key for a given number of milliseconds; reading the key returns the value until it expires and nothing from then on.',
            given: 'clock at 0: put("k", "v", 100); get("k") at clock 50, then at clock 100',
            result: '"v" at 50; null at 100',
          },
        },
      },
      checks: [
        {
          id: 'co-netflix-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: 'As a mid-level engineer, which Netflix level should you target?',
          options: [
            { text: 'L4', correct: true, why: 'Netflix calls L5 "Senior" and leans senior in hiring, so L4 roles are the realistic mid-level target.' },
            { text: 'L5', why: 'Reported as Senior at Netflix. With about two years of experience, aim for L4.' },
            { text: 'E4', why: 'E4 is Meta\'s mid-level label, not Netflix\'s.' },
          ],
        },
        {
          id: 'co-netflix-loop-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Your TTL cache passes the basic test. The interviewer says: "This runs for a week with millions of keys that are written once and never read again." What is the problem?',
          options: [
            { text: 'Lazy expiry never removes entries that are not read, so memory grows without bound', correct: true, why: 'Expired entries only disappear on get(). Add a periodic sweep, an expiry-ordered queue, or a size cap.' },
            { text: 'get() becomes O(n) as the map grows', why: 'HashMap get stays O(1) on average. The issue is memory, not lookup time.' },
            { text: 'Nothing, because Java\'s garbage collector removes expired entries', why: 'The map still holds references to them, so the garbage collector cannot reclaim them.' },
          ],
        },
        {
          id: 'co-netflix-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Which statement about Netflix\'s loop is reported by candidates (2025–2026)?',
          options: [
            { text: 'It often includes two culture rounds, and the whole process takes about 3–5 weeks', correct: true, why: 'Both match the research. The culture rounds are where many candidates are surprised.' },
            { text: 'It has a single centralized format for every team', why: 'Each Netflix team owns its format.' },
            { text: 'It requires an in-person onsite by official policy', why: 'That is NVIDIA\'s published rule, not Netflix\'s.' },
          ],
        },
        {
          id: 'co-netflix-loop-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Your recruiter says the onsite has coding, system design, data modeling and two "culture" rounds. Where should your extra prep time go, given your profile?',
          options: [
            { text: 'Culture stories mapped to the memo, plus data modeling, since your practical coding is already a strength', correct: true, why: 'Two of the rounds test the memo, and data modeling is easy to under-prepare. Practical coding suits your background.' },
            { text: 'Only LeetCode hards', why: 'Netflix coding is reported as practical, and hards would leave the culture rounds unprepared.' },
            { text: 'Nothing for culture; just be yourself', why: 'Candidates call the culture rounds a much harder vibe check than expected. Being yourself still needs prepared, specific stories.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-netflix-values',
      title: 'What Netflix screens for',
      hook: 'Netflix screens for judgment and candor, and the keeper test describes the bar.',
      explain: {
        story: {
          body: [
            'The keeper test asks a manager: "if X wanted to leave, would I fight to keep them?" and "knowing everything I know today, would I hire X again?" Your interviewers are asking the hiring version: would this person be a keeper here?',
            'The memo prefers "context, not control": engineers get context and are trusted to decide. That is why interviewers dig into decisions you made without being told, feedback you gave directly, and times you disagreed and then committed.',
            'Rehearsed values words will not work. They want specific moments where you used judgment or said something hard.',
          ],
          takeaway: 'Show decisions you owned and feedback you delivered, with specifics.',
        },
        math: {
          body: [
            'From the culture memo [H]. Learn the names; interviewers use these exact terms.',
          ],
          formula: 'Sections: The Dream Team; People Over Process;\n          Uncomfortably Exciting; Great and Always Better\nValues:   Selflessness, Judgment, Candor, Creativity,\n          Courage, Inclusion, Curiosity, Resilience\nKeeper test: "if X wanted to leave, would I fight to keep them?"\n             "knowing everything I know today, would I hire X again?"\nTerms:    context not control; highly aligned, loosely coupled;\n          informed captain; farming for dissent; disagree then commit',
        },
        example: {
          body: [
            'Map your stories to memo values. Candor needs a real feedback moment; build it with the details you remember.',
            'An "informed captain" owns a decision after gathering input. Sam’s import library fits: be ready to say who was consulted on the reusable design and what was decided.',
          ],
          code: `Judgment / informed captain -> Reusable carrier-import library,
                               built in two weeks, adopted by two teams
Candor                      -> [feedback you gave: who, what, how]
Courage                     -> Help desk -> developer, no CS degree
Selflessness                -> Pairing with the teams that adopted the library
Curiosity                   -> ML POC targeting half the false delay alerts;
                               building Tidewatch
Resilience                  -> The Tidewatch outage, owned and fixed
Great and Always Better     -> Tracking API tuning, 30-60%`,
          takeaway: 'One story per memo value, with Candor built from a real moment.',
        },
      },
      checks: [
        {
          id: 'co-netflix-values-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What does the Netflix keeper test ask?',
          options: [
            { text: 'If this person wanted to leave, would I fight to keep them?', correct: true, why: 'That is the memo\'s wording. The second form is "knowing everything I know today, would I hire X again?"' },
            { text: 'Has this person met all their quarterly goals?', why: 'The keeper test is a judgment about value to the team, not a goal checklist.' },
            { text: 'Has this person been here long enough to be promoted?', why: 'Tenure plays no part in the keeper test.' },
          ],
        },
        {
          id: 'co-netflix-values-q2',
          kind: 'choice',
          level: 2,
          prompt: 'An interviewer asks, "Tell me about a decision you made without full information." Which memo idea are they probing?',
          options: [
            { text: 'Judgment, and acting as the informed captain', correct: true, why: 'Netflix trusts engineers to decide with context. They want to see how you gathered input and then owned the call.' },
            { text: 'Process compliance', why: 'Netflix explicitly puts "People Over Process". Following process is not the signal here.' },
            { text: 'Selflessness', why: 'Selflessness is about putting the team first. This question is about deciding under uncertainty.' },
          ],
        },
        {
          id: 'co-netflix-values-q3',
          kind: 'choice',
          level: 3,
          prompt: 'You have no polished story about giving candid feedback. What is the best preparation?',
          options: [
            { text: 'Find a real, smaller moment, such as a code review or design comment where you said something uncomfortable, and tell it with specifics', correct: true, why: 'A modest, true story with real detail beats a grand invented one. Interviewers probe two levels deep and catch made-up stories.' },
            { text: 'Invent a dramatic story about confronting a senior leader', why: 'Invented stories fall apart under follow-up questions, and fabrication ends your candidacy.' },
            { text: 'Say Netflix\'s candor culture is not for you', why: 'Candor is a core memo value; this answer ends the interview.' },
          ],
        },
        {
          id: 'co-netflix-values-q4',
          kind: 'multi',
          level: 2,
          prompt: 'Which are named values in Netflix\'s culture memo? Select all that apply.',
          options: [
            { text: 'Candor', correct: true, why: 'Yes. Candor is one of the eight named values.' },
            { text: 'Judgment', correct: true, why: 'Yes. Judgment is one of the eight named values.' },
            { text: 'Courage', correct: true, why: 'Yes. Courage is one of the eight named values.' },
            { text: 'Customer Obsession', why: 'That is Amazon\'s first Leadership Principle, not a Netflix value.' },
          ],
        },
      ],
      minutes: 12,
    },
    {
      id: 'co-netflix-scripts',
      title: 'Your Netflix scripts',
      hook: 'Rehearse an intro that leads with judgment, a "Why Netflix" grounded in the memo, and a candid-feedback story.',
      explain: {
        story: {
          body: [
            'For Netflix, open with judgment and independence: a decision you made as the informed captain. For Sam that is the import library: what was weighed, and that two other teams adopted it.',
            'Your "Why Netflix" should reference freedom with responsibility and the team\'s domain. Do not just praise the culture; show you have read the memo and know what it asks of you.',
          ],
          takeaway: 'Lead with a decision you owned.',
        },
        visual: {
          body: [
            'A candor story has a specific shape. Interviewers look for how you delivered the feedback and what happened to the relationship, not just that you were blunt.',
          ],
          code: `Situation  (20s)  who, what you noticed, why it mattered
Choice     (20s)  why you said it instead of staying quiet
Delivery   (40s)  when, where, the actual words, specific + kind
Response   (30s)  how they took it; what changed
Reflection (20s)  what you would do the same or differently`,
          takeaway: 'Show the delivery and the outcome, not just the bluntness.',
        },
        example: {
          body: [
            'Questions to ask Netflix interviewers: How does this team farm for dissent? What context do engineers get, and what decisions do they own? What does the keeper test look like in practice here?',
            'Asking about the keeper test is fine at Netflix. It shows you read the memo and are thinking about the bar honestly.',
          ],
          takeaway: 'Ask how the memo works in practice on this team.',
        },
      },
      checks: [
        {
          id: 'co-netflix-scripts-q1',
          kind: 'choice',
          level: 2,
          prompt: 'In your candid-feedback story, which detail matters most to a Netflix interviewer?',
          options: [
            { text: 'How you delivered it, with the actual words, and what changed afterwards', correct: true, why: 'Candor at Netflix is about being direct and useful. Delivery and outcome show both.' },
            { text: 'That you were right and the other person was wrong', why: 'Being right is not the point; the point is helping someone improve.' },
            { text: 'That you escalated to their manager first', why: 'Going around someone is the opposite of candor. The memo values saying it to the person directly.' },
          ],
        },
        {
          id: 'co-netflix-scripts-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which "Why Netflix" line is strongest?',
          options: [
            { text: '"Context, not control is how I already work best. Give me the goal and the constraints and I will own the decision, and I want a team where that is the norm."', correct: true, why: 'It shows you know the memo and backs it with a real example.' },
            { text: '"I love watching Netflix."', why: 'Being a fan says nothing about engineering fit.' },
            { text: '"I hear the pay is top of market."', why: 'Possibly true, but leading with pay suggests the wrong motivation.' },
          ],
        },
        {
          id: 'co-netflix-scripts-q3',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer follows up: "How did they react, and would you do anything differently?" Your feedback was not well received. What do you say?',
          options: [
            { text: 'Be honest about the reaction, explain what you learned about delivery, and what you do differently now', correct: true, why: 'Honesty plus learning shows candor and judgment. Netflix values this more than a perfect outcome.' },
            { text: 'Claim it went perfectly', why: 'An interviewer probing deeper will notice, and it costs you on candor.' },
            { text: 'Say they were too sensitive', why: 'Blaming the listener signals you lack judgment about delivery.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-netflix-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: Acme Freight, Java/Spring Boot, PostgreSQL, shipment tracking',
            'Proof as judgment: chose to build a reusable import library; two teams adopted it',
            'Path: help desk to developer, the booking API at Brightside Clinics; no CS degree',
            'How I work: measure first, own what I ship',
            'Bridge: freedom with responsibility and this team\'s domain',
          ],
          model: "I'm a software engineer at Acme Freight, in Java and Spring Boot with PostgreSQL, on the platform that tracks shipments and flags the late ones. When I saw every team writing its own importer for each new carrier, I proposed and built one reusable library instead; that was my call to make the case for, and it took two weeks. Two other teams adopted it. I've also made our busiest endpoints 30 to 60 percent faster. Before that I built the booking API at Brightside Clinics, after moving into engineering from an IT help desk. I don't have a CS degree. I learn by owning problems. I'm drawn to Netflix because context, not control is how I work best, and [team name]'s work on [domain] is where I'd like to apply it.",
          pitfalls: ['Reciting the memo instead of showing it in your work', 'No decision you personally owned', 'Over 75 seconds'],
          followUps: ['Why reusable instead of one-off?', 'Who disagreed with that decision?'],
          draft: true,
        },
        {
          id: 'co-netflix-scripts-r2',
          prompt: 'Why Netflix?',
          seconds: 60,
          outline: [
            'Freedom and responsibility: context, not control',
            'High talent density: you want to be stretched',
            'The team\'s specific domain',
            'Honest view of the bar: the keeper test',
          ],
          model: "A few reasons. The memo's idea of context, not control is how I already do my best work. At Acme nobody asked me for the import library; I had the context to see the repeated work, and making it reusable is what let other teams adopt it. I want more of that, with people who are better than me, and Netflix's focus on talent density means I'd be stretched. Then the work itself: [team name] works on [domain from the job post], and [one specific reason it interests you]. I've also read about the keeper test, and I'd rather work somewhere that's honest about the bar than somewhere that isn't.",
          pitfalls: ['Praising the culture without evidence you live it', 'Ignoring the keeper test as if it were scary', 'Not naming the team'],
          followUps: ['How do you feel about the keeper test?', 'What does freedom and responsibility mean to you?'],
          draft: true,
        },
        {
          id: 'co-netflix-scripts-r3',
          prompt: 'Tell me about a time you gave someone candid feedback.',
          seconds: 150,
          outline: [
            'Situation: who, what you noticed, why it mattered',
            'Why you chose to say it',
            'Delivery: when, where, the words you used',
            'Their response and what changed',
            'What you learned about giving feedback',
          ],
          model: "At [your company], [a teammate or peer] was [the behavior or work issue, for example merging changes without tests, or a design that would not scale]. It mattered because [the consequence for the team or users]. I thought about staying quiet since [why it was uncomfortable], but it would have kept costing us. So I [when and where: one-on-one, in a review], and I said something like, '[the actual words, specific and about the work]'. I gave [an example] and offered [help or an alternative]. They [their reaction], and afterwards [what changed]. What I learned is that feedback lands when it's specific, private and comes with a way forward, and I [what you do now].",
          pitfalls: ['Feedback that was really a complaint to a manager', 'No actual words', 'A story where you were simply right and they were wrong'],
          followUps: ['How did they take it?', 'Have you received hard feedback yourself?', 'What would you do if they had ignored it?'],
          draft: true,
        },
      ],
      minutes: 15,
    },
  ],
  boss: [
    {
      id: 'co-netflix-q1',
      kind: 'choice',
      level: 3,
      prompt: 'In a culture round: "Your team decided on an approach you disagreed with. What did you do?" Which answer fits the memo best?',
      options: [
        { text: 'You raised the concern with specifics, the team heard it and chose differently, you committed fully and checked the outcome afterwards', correct: true, why: 'Disagree, then commit: candor first, then full commitment. Netflix uses this exact framing.' },
        { text: 'You went along silently to avoid conflict', why: 'Silence fails candor. Netflix wants dissent voiced before the decision.' },
        { text: 'You kept building your own approach on the side', why: 'That fails the commit half and undermines the team.' },
      ],
    },
    {
      id: 'co-netflix-q2',
      kind: 'choice',
      level: 2,
      prompt: 'Your TTL cache is used by many request threads. What is the most direct fix in Java?',
      options: [
        { text: 'Switch to ConcurrentHashMap and use its atomic methods for check-then-remove, such as remove(key, entry)', correct: true, why: 'Thread-safe map plus atomic conditional removal avoids races where one thread removes a value another just refreshed.' },
        { text: 'Keep HashMap; reads are safe without synchronization', why: 'HashMap is not thread-safe. Concurrent writes can corrupt it or lose updates.' },
        { text: 'Make every method sleep briefly to avoid collisions', why: 'Sleeping does not create mutual exclusion and only adds latency.' },
      ],
    },
    {
      id: 'co-netflix-q3',
      kind: 'choice',
      level: 2,
      prompt: 'What does "highly aligned, loosely coupled" mean for how you would work at Netflix?',
      options: [
        { text: 'Teams agree on goals and context, then make their own decisions without heavy cross-team approval', correct: true, why: 'Alignment comes from shared context; execution is independent. That is why judgment matters so much in interviews.' },
        { text: 'Services should share one database to stay aligned', why: 'The phrase is about how teams work, not database design.' },
        { text: 'Every decision is reviewed by a central architecture board', why: 'That is high control, which the memo explicitly avoids.' },
      ],
    },
  ],
};
