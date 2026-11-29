import type { Unit } from '../../types.ts';

export const coOpenai: Unit = {
  id: 'co-openai',
  track: 'companies',
  title: 'OpenAI playbook',
  icon: 'OAI',
  blurb: 'Practical multi-part coding, a 45-minute project presentation, mission fit in every round, and your scripts.',
  concepts: [
    {
      id: 'co-openai-loop',
      title: 'The OpenAI loop',
      hook: 'OpenAI\'s finals are 4-6 hours of practical coding, deep design, a project presentation and behavioral rounds, and the AI rules change from round to round.',
      predict: {
        prompt: 'OpenAI\'s project presentation round is reportedly designed to expose one thing. What do you guess it is?',
        options: ['Whether your slides look polished', 'Whether you really owned the work you describe', 'Whether you know OpenAI\'s products'],
        reveal: 'Candidates and guides describe it as exposing borrowed ownership: people presenting work they were near but did not drive. Deep questions about your decisions, failures and tradeoffs separate the owner from a bystander.',
      },
      explain: {
        story: {
          body: [
            'OpenAI\'s loop feels like a sample of real work. The coding is practical and multi-part, closer to building a small feature fast than to a puzzle. The presentation asks you to defend something you built. Mission fit is tested across rounds rather than in a single dedicated round.',
            'Officially, OpenAI\'s interview guide describes "4–6 hours of final interviews with 4–6 people over 1–2 days," virtual by default with a San Francisco option. Before finals, 2025-2026 candidates report a recruiter call, a hiring-manager screen, then coding and system design screens (sometimes back to back) or a take-home with a live review. References may be requested.',
            'The research could not fetch OpenAI\'s own pages directly (they returned 403), so the official wording is quoted from sources that cite it. Formats change; confirm each round with your recruiter.',
          ],
          takeaway: 'Practical coding, a presentation you must truly own, and mission fit everywhere.',
        },
        visual: {
          body: [
            'Draw the screens, then the finals. Mark the presentation and the behavioral rounds with their reported lengths, because those are the ones you can fully prepare in advance.',
          ],
          code: `recruiter -> hiring-manager screen
  -> coding + system design screens (or take-home + live review)
  -> finals: "4-6 hours ... with 4-6 people over 1-2 days" [official]
       practical coding    ~4 parts, CoderPad or your own IDE
       system design       deep, in Excalidraw
       project presentation 45 min, slides expected
       behavioral          45 min, with a senior manager
       teamwork            30 min
       (sometimes) beta agentic-coding round
  -> references (may be requested)`,
          takeaway: 'Coding, design, 45-min presentation, 45-min behavioral, 30-min teamwork.',
        },
        math: {
          body: [
            'Official [quoted]: 4-6 hours of finals with 4-6 people over 1-2 days. Reported [medium confidence]: presentation 45 minutes, behavioral 45 minutes with a senior manager, teamwork 30 minutes, practical coding in about 4 parts.',
            'AI policy, official: "Expectations for AI and other tools vary by interview: some formats intentionally allow them, while others are designed to assess your independent problem-solving without AI tools." In the reported beta agentic round you get a codebase too big to finish by hand and are expected to steer an agent. Ask before every round which rules apply.',
            'Levels: down-leveling is commonly reported. One guide frames OpenAI\'s L4 as roughly Google L5 (low confidence). With about two years of experience, expect to be scoped around OpenAI L3-L4 and ask the recruiter directly.',
          ],
          formula: 'Finals       = 4-6 h, 4-6 people, 1-2 days [official]\nPresentation = 45 min | Behavioral = 45 min | Teamwork = 30 min [reported]\nCoding       = ~4 parts, practical [reported]\nAI           = varies by round [official]; ask each time',
        },
        example: {
          body: [
            'Practical coding example from reports: build a key-value store with versioned or time-based reads (get the value as of time t), then add serialize and deserialize, then handle edge cases. Each part builds on the last, so clean structure early saves you later.',
            'Strategy: write a small test for each part before moving on, keep functions small, and say out loud what you are deferring. The volume of correct code under time pressure is what is being measured.',
          ],
          code: `// Part 1 of a versioned KV store (Java)
class VersionedKV {
  private final Map<String, TreeMap<Long, String>> data = new HashMap<>();

  void put(String key, long time, String value) {
    data.computeIfAbsent(key, k -> new TreeMap<>()).put(time, value);
  }

  String get(String key, long time) {           // value as of time
    TreeMap<Long, String> versions = data.get(key);
    if (versions == null) return null;
    Map.Entry<Long, String> e = versions.floorEntry(time); // O(log v)
    return e == null ? null : e.getValue();
  }
}`,
          takeaway: 'Clean structure plus a test per part; the parts build on each other.',
          task: {
            title: 'Time-based key-value store',
            problem: 'Store values for a key at given times, and return the value a key had as of a time t: the one written at the latest time not after t, or nothing if none.',
            given: 'put("a", 1, "x"); put("a", 5, "y"); get("a", 3); get("a", 0)',
            result: 'get("a", 3) returns "x"; get("a", 0) returns null',
          },
        },
      },
      checks: [
        {
          id: 'co-openai-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: 'How does OpenAI\'s interview guide describe the final interviews?',
          options: [
            { text: '4-6 hours of final interviews with 4-6 people over 1-2 days', correct: true, why: 'That is the official wording, quoted by third parties because the page returned 403 to the research.' },
            { text: 'Four 55-minute interviews', why: 'That is Amazon\'s official description.' },
            { text: 'A single 3-hour take-home', why: 'A take-home can replace some screens, but finals are 4-6 hours of interviews.' },
          ],
        },
        {
          id: 'co-openai-loop-q2',
          kind: 'choice',
          level: 1,
          prompt: 'Is AI allowed in OpenAI interviews?',
          options: [
            { text: 'It varies by round: some formats intentionally allow it, others test you without AI', correct: true, why: 'That is OpenAI\'s official position. Ask before each round.' },
            { text: 'Always allowed', why: 'Some rounds are designed to assess independent problem-solving without AI.' },
            { text: 'Never allowed', why: 'Some formats intentionally allow AI, including a reported beta agentic round.' },
          ],
        },
        {
          id: 'co-openai-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'In the presentation, a panelist asks "What would have happened if you had not been on the project?" What are they testing?',
          options: [
            { text: 'Whether you actually owned the decisions, or presented work you were near', correct: true, why: 'The presentation is reported to expose borrowed ownership. Answer with specific decisions only you made.' },
            { text: 'Whether you are modest', why: 'Modesty is fine, but the question is about evidence of ownership.' },
            { text: 'Whether your team was understaffed', why: 'Staffing is not the point. They want to know what you uniquely drove.' },
          ],
        },
        {
          id: 'co-openai-loop-q4',
          kind: 'choice',
          level: 3,
          prompt: 'In the versioned KV store above, what is the time complexity of get for a key with v versions, and why?',
          options: [
            { text: 'O(log v), because TreeMap.floorEntry is a balanced-tree search', correct: true, why: 'TreeMap is a red-black tree; floorEntry walks one root-to-leaf path. The HashMap lookup for the key is O(1) on average.' },
            { text: 'O(v), because it scans every version', why: 'A TreeMap does not scan; floorEntry uses the tree ordering.' },
            { text: 'O(1), because both maps are hash maps', why: 'The inner map is a TreeMap, which is what makes "as of time t" efficient.' },
          ],
        },
        {
          id: 'co-openai-loop-q5',
          kind: 'choice',
          level: 2,
          prompt: 'You may be down-leveled at OpenAI. What is the right preparation?',
          options: [
            { text: 'Ask the recruiter which level the role is scoped at, and evaluate the offer on the work and growth rather than the title alone', correct: true, why: 'Down-leveling is commonly reported and levels do not map neatly across companies. Know the scope before you negotiate.' },
            { text: 'Insist on L5 to match other offers', why: 'Level mappings across companies are rough and low confidence. Insisting without data can backfire.' },
            { text: 'Ignore levels entirely', why: 'Level affects pay and expectations. Ask, then decide.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-openai-values',
      title: 'Mission and values at OpenAI',
      hook: 'OpenAI tests mission fit across rounds; know the reported values, know the mission, and have a real view on why OpenAI and on safety in your own work.',
      explain: {
        story: {
          body: [
            'OpenAI\'s stated mission is to ensure that artificial general intelligence benefits all of humanity, set out in the OpenAI Charter. Interviewers want to see that you have thought about what that means for the work, not that you can repeat it. Re-read the current Charter and careers page before the loop; they change.',
            'The research reports the current careers-page values as Humanity first, Act with humility, Feel the AGI, and Ship joy, plus operating principles: Find a way, Creativity over control, Update quickly, Intense focus. These are medium confidence because the page returned 403. The October 2023 list (AGI focus, Intense and scrappy, Scale, Make something people love, Team spirit) may be outdated.',
            'Common behavioral themes: "Why OpenAI and not a competitor?" and "Tell me about safety considerations in your own work." Have concrete answers for both.',
          ],
          takeaway: 'Know the mission and reported values; bring real views, not slogans.',
        },
        math: {
          body: [
            'Reported values and operating principles, mapped to your stories. All labels are medium confidence; check the live careers page.',
          ],
          formula: 'Humanity first        -> dispatchers trusting delay alerts again\nAct with humility     -> ML POC: honest about a target not yet reached\nFeel the AGI          -> [how you build with AI tools and verify them]\nShip joy              -> a booking API about 300 clinics use\nFind a way            -> import library in two weeks\nUpdate quickly        -> Tidewatch outage: rotation, disk alert, second monitor\nIntense focus         -> teaching yourself to program on a help desk\nCreativity over control -> [a time you found a new approach instead of following the plan]',
        },
        example: {
          body: [
            '"Tell me about safety considerations in your own work." Bring one concrete decision. SEL, the sample project, has one: whatever a model returns (a tutor’s skill assessment, a grade, a new problem) is validated before it becomes data, unknown skill ids are dropped and levels clamped, and code a model writes is never executed. The tradeoff: some useful model output is thrown away; the app chose to fail closed.',
            '"Why OpenAI and not a competitor?" Do not criticise other labs. Say what is specific to OpenAI: deployment at massive scale, products you actually use such as Codex and agents, and how you think about iterative deployment. It is fine to say you are talking to other companies if asked directly.',
          ],
          takeaway: 'Safety in your own work: fail-closed design with a stated tradeoff.',
        },
      },
      checks: [
        {
          id: 'co-openai-values-q1',
          kind: 'choice',
          level: 1,
          prompt: 'How is mission fit evaluated at OpenAI, according to the research?',
          options: [
            { text: 'Across rounds rather than in one dedicated round', correct: true, why: 'Any interviewer may probe it, so your view should come through naturally in several rounds.' },
            { text: 'Only in the recruiter call', why: 'It is reported throughout the loop.' },
            { text: 'Through a written essay only', why: 'That describes Anthropic\'s application question, not OpenAI\'s loop.' },
          ],
        },
        {
          id: 'co-openai-values-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which is the best story for "safety considerations in your own work"?',
          options: [
            { text: 'An app failing closed on model output: unknown skill ids dropped, levels clamped, generated code never run', correct: true, why: 'Concrete design, a real risk, and a tradeoff accepted. That is what the question looks for.' },
            { text: '"I always follow the company security policy."', why: 'Generic compliance, no decision or tradeoff.' },
            { text: 'A general opinion about AGI risk', why: 'The question asks about your own work. Bring a concrete engineering decision.' },
          ],
        },
        {
          id: 'co-openai-values-q3',
          kind: 'choice',
          level: 2,
          prompt: 'How confident should you be that "Feel the AGI" and "Ship joy" are current OpenAI values?',
          options: [
            { text: 'Medium: several sources report them, but the careers page could not be fetched; check it yourself', correct: true, why: 'Be precise about confidence and verify on the live page before the loop.' },
            { text: 'Certain: they are in the 2018 Charter', why: 'The Charter is a different document. These values are reported from the current careers page.' },
            { text: 'They were replaced in 2023', why: 'The 2023 list is the older one; these are reported as the current values.' },
          ],
        },
        {
          id: 'co-openai-values-q4',
          kind: 'choice',
          level: 3,
          prompt: '"Why OpenAI and not Anthropic or Google?" Best approach?',
          options: [
            { text: 'Name what is specific to OpenAI that you value, without disparaging other labs', correct: true, why: 'Specific positives show you chose deliberately. Criticising others reads poorly and invites debate.' },
            { text: 'Explain why the other labs are worse', why: 'Negative comparisons rarely land well and are hard to defend.' },
            { text: 'Say you have no preference', why: 'Honest but weak. It signals you have not thought about the mission.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-openai-scripts',
      title: 'Your OpenAI scripts',
      hook: 'Rehearse an ownership-first intro, a "why OpenAI" with a real position, and the structure of a 45-minute project presentation.',
      explain: {
        story: {
          body: [
            'Your presentation is the round you can win before you walk in. Pick the project you know most deeply: one you designed, built and ran, with real incidents and tradeoffs. The plan below uses SEL, the sample project in this checkout, because everyone running it can read its code.',
            'A 45-minute slot is a talk plus a long Q&A. Plan about 25 minutes of slides and keep 15-20 minutes for questions; the deep questions are where ownership shows.',
          ],
          takeaway: 'Present what you know deepest; leave a third of the time for questions.',
        },
        visual: {
          body: [
            'Your 45-minute plan, slide by slide. Each block lists what goes on screen. Keep one architecture diagram you can return to during Q&A.',
          ],
          code: `0-3    Problem + who uses it + my role
3-9    Architecture: web app (TypeScript) on phone and laptop
       -> one Rust server (std only) -> SQLite event log;
       tutor turns relayed to T3 Code, grading via a model proxy
9-17   Deep dive: event sourcing + offline-first sync
       (envelopes, insert-or-ignore by id, seq cursor, replay)
17-22  Failure: a device offline for a week, then syncing
       -> late events sort earlier -> full replay
22-26  Tradeoffs: SQLite for one learner; replay instead of
       last-writer-wins; validating every model output
26-28  At 10x / 100x learners, and how it was tested
28-45  Q&A`,
          takeaway: 'Problem, architecture, one deep dive, one incident, tradeoffs, scale, Q&A.',
        },
        math: {
          body: [
            'Facts to have ready, from SEL’s own code: every change is an event with a unique id, the device and its time; the server stores each id once and hands out an increasing sequence number as the pull cursor; devices sort by time, then id, and replay the whole log when a late event belongs earlier; the server stores only event types the engine knows.',
            'A failure to walk through: a phone offline for a week records 40 answers, then syncs. Its events carry last week’s times, so they sort before what the laptop already applied; the laptop replays from scratch and both devices land on the same state. The cost is one full replay, linear in the log.',
          ],
          formula: 'state = fold(apply, init, sort(log, (at, id)))\nstore: insert-or-ignore by id | pull: seq > cursor\nreplay iff a new event sorts before the newest applied',
        },
        example: {
          body: [
            'Questions to ask the interviewer, from the research: "How does the team decide what ships?" "How do safety reviews interact with launches?" "What does excellent look like in the first 90 days?"',
            'Likely presentation follow-ups: "Where are the single points of failure?" (one server and one SQLite file), "What would you change at 100x?" (partition the log per learner, snapshots so replay is not linear forever), and "What happens when two devices disagree?" (they cannot for long: same events, same order, same reducer).',
          ],
          takeaway: 'Prepare the uncomfortable questions, starting with single points of failure.',
        },
      },
      checks: [
        {
          id: 'co-openai-scripts-q1',
          kind: 'choice',
          level: 2,
          prompt: 'How should you split a 45-minute presentation slot?',
          options: [
            { text: 'About 25-28 minutes of talk and 15-20 minutes of Q&A', correct: true, why: 'The deep questions show ownership. A talk that fills all 45 minutes leaves no room for the most important part.' },
            { text: '45 minutes of slides to show depth', why: 'Panelists will interrupt anyway, and you lose the chance to answer probes.' },
            { text: '10 minutes of slides and 35 of Q&A', why: 'Too little setup; the panel needs enough architecture to ask good questions.' },
          ],
        },
        {
          id: 'co-openai-scripts-q2',
          kind: 'choice',
          level: 3,
          prompt: 'A panelist asks "How does SEL stop a retried upload from counting an answer twice?" Best answer?',
          options: [
            { text: 'Every event has a unique id; the server stores each id once with insert-or-ignore, and devices merge by id, so a retry changes nothing', correct: true, why: 'This is the real design, explained in layers. Ownership shows in the details.' },
            { text: 'The server locks the learner while a device uploads', why: 'Not how SEL works. Never describe a design that was not built.' },
            { text: 'Devices never retry, so it cannot happen', why: 'Networks drop responses, so retries are normal; that is exactly why storing by id exists.' },
          ],
        },
        {
          id: 'co-openai-scripts-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Which "why OpenAI" opener is strongest?',
          options: [
            { text: '"I use [an OpenAI product] every day, and I have a specific view on iterative deployment I would like to work on: [your view]."', correct: true, why: 'Specific product experience plus a real position on how OpenAI ships.' },
            { text: '"OpenAI is the most famous AI company."', why: 'Fame is not a reason they care about.' },
            { text: '"I want to work on AGI."', why: 'Too broad. Say what part and why you.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-openai-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: software engineer at Acme Freight, Java/Spring Boot, PostgreSQL',
            'Proof: shipped fast and owned it: import library in two weeks; built and run Tidewatch',
            'Path: booking API at Brightside Clinics; help desk to developer; no CS degree',
            'AI: an ML proof of concept on delay alerts, honest about the target',
            'Bridge: OpenAI ships agentic products at scale',
          ],
          model: "I'm a software engineer at Acme Freight, in Java, Spring Boot and PostgreSQL. I like shipping fast and owning what I ship. I built a reusable library for carrier feeds in two weeks that two other teams adopted, and on my own I built Tidewatch, a small uptime monitor in Go that I run myself, outages included. Before that I built the booking API at Brightside Clinics, and before that I was on an IT help desk. I don't have a CS degree; I learn by building. Lately I've been working on a machine-learning proof of concept to cut false delay alerts, and I've learned how much of that work is defining the problem honestly. OpenAI is building tools at a scale nobody else has, and that's the work I want to be part of.",
          pitfalls: ['Overselling the AI angle without proof', 'Not saying clearly what was yours', 'Going over 75 seconds'],
          followUps: ['Show me Tidewatch. What was the hardest part?', 'What did the proof of concept get wrong?', 'How do you know when a model is good enough?'],
        },
        {
          id: 'co-openai-scripts-r2',
          prompt: 'Why OpenAI?',
          seconds: 90,
          outline: [
            "Mission in my words: AGI that benefits all of humanity, the OpenAI Charter",
            'Deployment at scale: products I use daily',
            'My nuanced position: iterative deployment teaches fast, but verification has to keep pace',
            'Evidence from my own work: [how you check what AI tools produce]',
            'What I would bring and want to work on: [team or product]',
          ],
          model: "The Charter's mission, making sure AGI benefits all of humanity, only means something if the technology is actually in people's hands, and OpenAI puts it there at a scale nobody else does. I use [products] every day, so I see both the value and the gaps up close. My honest position is that iterative deployment is right: you learn more from real use than from theory. But it's only defensible if verification scales as fast as capability. In my own work, [how you check what AI tools produce, and a time that caught something], and that loop of models producing and something else checking is where I think a lot of the real safety and quality work now lives. Where I'm less sure is [an honest open question, for example whether release speed leaves enough time for that verification to mature]. I'd like to work on [team or product], and I'd bring practical backend experience plus a habit of owning the verification.",
          pitfalls: ['Reciting the mission with no view of your own', 'Pure enthusiasm with no nuance', 'Disparaging other labs'],
          followUps: ['Why not Anthropic or Google DeepMind?', 'What risk from AI concerns you most?', 'How would you know verification was keeping pace?'],
          draft: true,
        },
        {
          id: 'co-openai-scripts-r3',
          prompt: 'Start your project presentation: give us the problem, your role and the architecture.',
          seconds: 300,
          outline: [
            'Problem and users: interview prep you play; one learner on a phone and a laptop, often offline',
            'My role: [what you built, and what you can explain from the code]',
            'Architecture: a TypeScript web app, one Rust server with std only, an SQLite event log, a tutor relayed to T3 Code',
            'Core idea: store events, derive state, replay one sorted log on every device',
            'Preview: one deep dive, one incident, tradeoffs, what I would change at scale',
          ],
          model: "SEL is interview prep you play: every idea in the curriculum is a small game whose mechanic is the idea. One learner uses it on a phone and a laptop, often offline, so the core problem is keeping two devices in agreement without a network. The architecture: a web app in plain TypeScript that installs on a phone, and one Rust server built on the standard library alone, with the learner's record in SQLite. The core idea is event sourcing. Every change is an event; the server stores each event once by id and hands out an increasing sequence number; every device sorts the log by time and id and folds it through the same pure reducer, so they land on the same state. The server also relays tutor conversations to T3 Code and grades typed answers through a model proxy, and whatever a model returns is validated before it becomes data. In the next twenty minutes I'll go deep on sync, walk through what happens when a device has been offline for a week, explain the tradeoffs I'd defend, and what changes at many learners.",
          pitfalls: ['Too much product detail, too little engineering', 'Claiming numbers you cannot back up', 'No diagram to anchor the talk', 'Getting defensive about weak spots'],
          followUps: ['Where are the single points of failure?', 'Why SQLite and not Postgres?', 'Why not last-writer-wins?', 'What does a model get wrong, and how is it caught?'],
          draft: true,
        },
        {
          id: 'co-openai-scripts-r4',
          prompt: 'Tell me about a safety or risk consideration in your own work.',
          seconds: 120,
          outline: [
            'Risk: a model’s output becomes permanent data in the learner’s record',
            'Decision: fail closed: unknown skill ids dropped, levels clamped, written code never run',
            'Supporting measures: the server stores only known event types; a written problem gets a blind check',
            'Tradeoff accepted: some useful model output is thrown away',
            'Lesson: decide in advance which failures you would rather have',
          ],
          model: "In SEL, the app I'd present, the biggest risk isn't downtime; it's a model's output quietly becoming permanent data. A tutor reply ends with a block of skill assessments, and those become events in the learner's log, which is never rewritten. So the server fails closed: an assessment for a skill id it doesn't know is dropped, a level outside zero to one is clamped, and notes are capped. Grades come back the same way, and when a model writes a new practice problem, the code is checked blind by a second call and never executed. The server also stores only event types the engine knows. The cost is real: some useful output gets thrown away when a model formats it wrong. I accept that, because a wrong event is in the record forever. The lesson is to decide ahead of time which failure you'd rather have.",
          pitfalls: ['Answering with general AI risk instead of your own work', 'No tradeoff', 'Overstating security guarantees'],
          followUps: ['How often is output thrown away?', 'How would you do this for an AI agent acting for a user?', 'Who decides what counts as valid?'],
        },
      ],
      minutes: 25,
    },
  ],
  boss: [
    {
      id: 'co-openai-q1',
      kind: 'choice',
      level: 3,
      prompt: 'You get the beta agentic-coding round: the codebase is too big to finish by hand. What is the winning approach?',
      options: [
        { text: 'Steer the agent with clear, scoped tasks, review its changes, run tests, and narrate your plan and priorities', correct: true, why: 'The round reportedly expects you to steer an agent. Judgment, scoping and verification are the signal.' },
        { text: 'Ignore the agent and code as much as possible yourself', why: 'The codebase is designed to be too big for that. You would miss what the round measures.' },
        { text: 'Give the agent one huge prompt and wait', why: 'One giant prompt with no checkpoints produces unverifiable output.' },
      ],
    },
    {
      id: 'co-openai-q2',
      kind: 'multi',
      level: 2,
      prompt: 'Which belong in your OpenAI preparation? Select all that apply.',
      options: [
        { text: 'Multi-part practical coding with tests, fast, AI off', correct: true, why: 'Several rounds test independent problem-solving without AI.' },
        { text: 'A presentation deck for one project you fully owned', correct: true, why: 'The 45-minute presentation is reported and slides are expected.' },
        { text: 'Practice steering agents', correct: true, why: 'In case you get the agentic beta round.' },
        { text: 'Memorising OpenAI\'s org chart', why: 'Not tested. Spend that time on the presentation and coding.' },
      ],
    },
    {
      id: 'co-openai-q3',
      kind: 'choice',
      level: 3,
      prompt: 'During Q&A a panelist says: "Your fleet has one Cloud SQL instance in one zone. Isn\'t that a big risk?" Best response?',
      options: [
        { text: 'Agree it is a single point of failure, explain why it was acceptable at current scale, and describe what you would add (replica, multi-zone, snapshots) and when', correct: true, why: 'Owning weak spots with a plan shows judgment. Defensiveness reads as borrowed or shallow ownership.' },
        { text: 'Say Google Cloud never goes down', why: 'Untrue, and it dodges the question.' },
        { text: 'Say it was a temporary setup someone else chose', why: 'You built it. Deflecting ownership is the worst answer in this round.' },
      ],
    },
    {
      id: 'co-openai-q4',
      kind: 'choice',
      level: 2,
      prompt: 'Which statement about OpenAI is official (high confidence)?',
      options: [
        { text: 'AI expectations vary by interview: some formats allow it, others test you without AI', correct: true, why: 'This is quoted from OpenAI\'s interview guide.' },
        { text: 'OpenAI L4 equals Google L5', why: 'That is one guide\'s framing, low confidence.' },
        { text: 'The project presentation is exactly 45 minutes', why: 'Reported by candidates (medium confidence), not stated officially in the research.' },
      ],
    },
  ],
};
