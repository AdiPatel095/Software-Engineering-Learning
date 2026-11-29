import type { Unit } from '../../types.ts';

export const coSpacex: Unit = {
  id: 'co-spacex',
  track: 'companies',
  title: 'SpaceX playbook',
  icon: 'SPX',
  blurb: 'A long async coding test, a one-hour presentation to the whole team, simple designs from first principles, and an honest answer about hours.',
  concepts: [
    {
      id: 'co-spacex-loop',
      title: 'The SpaceX loop',
      hook: 'SpaceX gives you a multi-hour async coding test and then an onsite built around a one-hour presentation to the team, which can end the day early if it goes badly.',
      predict: {
        prompt: 'At the SpaceX onsite, who do you think chooses which project you present?',
        options: ['You pick on the day', 'You submit ideas and the team picks one', 'The recruiter assigns a standard project'],
        reveal: 'Candidates report submitting project ideas in advance and the team choosing one. So every idea you submit must be one you can defend for an hour.',
      },
      explain: {
        story: {
          body: [
            'SpaceX interviews feel like a design review with the team you would join. The centrepiece is a one-hour presentation of your own project to the whole team, and reports say it can act as an elimination round. After it come two coding rounds, a system design round and a behavioral round with the hiring manager, plus a facility tour and lunch when it is in person.',
            'Before the onsite, candidates in 2025-2026 report (mostly via interviewing.io, medium confidence) a 15-minute recruiter call, a one-hour hiring-manager call, and an asynchronous Codility assessment of about three hours of work, with a two-week window to complete it. The whole process takes about 4-8 weeks. Confirm each step with your recruiter; formats differ by team.',
            'Most SpaceX roles require US citizenship or permanent residence because of ITAR, the US export-control rules. Check eligibility for each posting before investing in prep.',
          ],
          takeaway: 'The presentation is the gate; coding, design and behavioral follow.',
        },
        visual: {
          body: [
            'Draw the pipeline and circle the presentation. Everything before it is about getting there; on the onsite day it comes first.',
          ],
          code: `recruiter call, 15 min
  -> hiring-manager call, 1 h
  -> async Codility: ~3 h of work, 2-week window
  -> onsite, ~5 h:
       PROJECT PRESENTATION, 1 h, whole team
         (you submit ideas; they pick one; can eliminate)
       coding x2
       system design
       behavioral with the hiring manager
       in person: facility tour + lunch
Timeline: ~4-8 weeks | ITAR: most roles need US citizen/PR`,
          takeaway: 'Async test, then a presentation-first onsite.',
        },
        math: {
          body: [
            'Reported numbers: recruiter 15 minutes; hiring manager 1 hour; Codility about 3 hours within 2 weeks; onsite about 5 hours with a 1-hour presentation; 4-8 weeks overall. Levels are not published.',
            'AI policy: SpaceX publishes none (low confidence); assume AI is banned in every round unless told otherwise. On February 2, 2026 SpaceX acquired xAI (reported by CNN). Reports about other acquisitions and IPO figures conflict and come from single sources, so do not cite them in an interview.',
          ],
          formula: 'Recruiter 15 min | HM 1 h | Codility ~3 h in 2 weeks\nOnsite ~5 h: presentation 1 h + coding x2 + design + behavioral\nTimeline 4-8 weeks | Levels: not published\nAI: none published; assume banned',
        },
        example: {
          body: [
            'A reported coding prompt: track rocket spare parts as they move in and out of refrigeration, and log how long each part has been out. Start with the simplest model that works: each part has an id, a running total of time out, and the time it last left the fridge if it is out now.',
            'Then handle the edge cases the interviewer will push on: a part checked in twice, a part checked out that never existed, and asking for the current total while a part is still out. A vague follow-up such as "now make it multi-site inventory" tests whether you ask clarifying questions before designing.',
          ],
          code: `class PartTracker {
  private final Map<String, Long> outSince = new HashMap<>(); // part -> time it left
  private final Map<String, Long> totalOut = new HashMap<>();

  void checkOut(String part, long now) {
    if (outSince.containsKey(part)) throw new IllegalStateException("already out");
    outSince.put(part, now);
  }

  void checkIn(String part, long now) {
    Long since = outSince.remove(part);
    if (since == null) throw new IllegalStateException("not out");
    totalOut.merge(part, now - since, Long::sum);
  }

  long timeOut(String part, long now) {   // includes the current trip
    long total = totalOut.getOrDefault(part, 0L);
    Long since = outSince.get(part);
    return since == null ? total : total + (now - since);
  }
}`,
          takeaway: 'Simplest model first, then edge cases, then clarify before scaling.',
          task: {
            title: 'Track parts out of the fridge',
            problem: 'Record parts leaving and returning to refrigeration, and report how long a part has been out in total, including a trip still in progress. Leaving twice or returning without leaving is an error.',
            given: 'checkOut("p1", 10); checkIn("p1", 25); checkOut("p1", 40); timeOut("p1", 50)',
            result: '25 (15 for the first trip plus 10 so far)',
          },
        },
      },
      checks: [
        {
          id: 'co-spacex-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: 'How is the onsite presentation project chosen, according to candidate reports?',
          options: [
            { text: 'You submit ideas and the team picks one', correct: true, why: 'So every idea you submit must hold up for a full hour of questions.' },
            { text: 'The interviewer gives you a design problem on the day', why: 'That describes the system design round, not the presentation.' },
            { text: 'You present your Codility solution', why: 'The presentation is about your own project, not the assessment.' },
          ],
        },
        {
          id: 'co-spacex-loop-q2',
          kind: 'choice',
          level: 1,
          prompt: 'Is AI allowed in SpaceX interviews?',
          options: [
            { text: 'SpaceX publishes no policy, so assume it is banned unless told otherwise', correct: true, why: 'Low-confidence area. The safe default everywhere is no outside AI unless explicitly allowed.' },
            { text: 'Yes, since SpaceX acquired xAI', why: 'The acquisition says nothing about interview rules.' },
            { text: 'Only in the async Codility assessment', why: 'Nothing in the research says AI is allowed there. Assume no.' },
          ],
        },
        {
          id: 'co-spacex-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'In the PartTracker code, what does timeOut return for a part that is out right now?',
          options: [
            { text: 'Its completed time out plus the time since it last left', correct: true, why: 'totalOut holds finished trips; the current trip is now − outSince. Missing the current trip is the classic bug here.' },
            { text: 'Only the completed trips', why: 'The method adds the current trip when outSince has the part.' },
            { text: 'Zero until it is checked back in', why: 'That would under-report the time a cold part has been warm, the exact thing the system exists to track.' },
          ],
        },
        {
          id: 'co-spacex-loop-q4',
          kind: 'choice',
          level: 2,
          prompt: 'The Codility assessment is about three hours of work with a two-week window. Best plan?',
          options: [
            { text: 'Schedule a focused block early in the window, after a few timed practice problems, and treat it like a live round', correct: true, why: 'You control when, so pick a time you are rested; leaving it to the last day adds risk.' },
            { text: 'Spread it over two weeks, a few minutes at a time', why: 'It is reported as about three hours of work, likely timed once started. Plan one focused block.' },
            { text: 'Skip it and ask to go straight to the onsite', why: 'It is a gate in the reported process.' },
          ],
        },
        {
          id: 'co-spacex-loop-q5',
          kind: 'choice',
          level: 3,
          prompt: 'You find a SpaceX role you like. What should you check before investing weeks of prep?',
          options: [
            { text: 'Whether the posting requires US citizenship or permanent residence (ITAR), and whether you meet it', correct: true, why: 'Most roles require it. Checking first avoids wasted effort.' },
            { text: 'Whether the team uses Java', why: 'Useful, but eligibility comes first.' },
            { text: 'SpaceX\'s IPO plans', why: 'Reports conflict and do not affect whether you can be hired.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-spacex-values',
      title: 'What SpaceX screens for',
      hook: 'SpaceX screens for ownership, urgency and simplicity, and expects you to know the five-step process: question the requirements, delete, simplify, accelerate, automate.',
      explain: {
        story: {
          body: [
            'SpaceX\'s mission is making humanity multiplanetary. In interviews it shows up less as a values list and more as three themes: own your work completely, move with urgency, and keep designs simple. Interviewers notice when a design has more parts than the problem needs.',
            'Many candidates are asked about Elon Musk\'s five-step engineering process, and the order matters. First question every requirement, then delete parts or steps, then simplify what remains, then speed it up, and only then automate. The classic mistake is optimizing or automating something that should have been deleted.',
            'Expect directness about intensity. A May 2026 Blind review said "Management expects long work hours here." Interviewers are checking whether you know what you are signing up for.',
          ],
          takeaway: 'Ownership, urgency, simplicity; question, delete, simplify, accelerate, automate.',
        },
        math: {
          body: [
            'The five steps in order, with an example from SEL, the sample project, for each: use the same shape for the project you present.',
          ],
          formula: '1 Question requirements  -> does one learner need a hosted database? (SQLite on one\n                            server is enough)\n2 Delete                 -> the rewrite removed React, the bundler and every runtime\n                            npm package; a small renderer of its own replaced them\n3 Simplify               -> one event log and one pure reducer instead of syncing\n                            state objects\n4 Accelerate             -> apply new events on top; replay only when one sorts earlier\n5 Automate               -> fixtures generated from the engine keep the Rust server and\n                            the TypeScript engine in agreement',
          takeaway: 'Never automate a step you should have deleted.',
        },
        example: {
          body: [
            'Sam’s stories mapped to the themes. Ownership: building and running Tidewatch, including the night its disk filled. Urgency: the import library in two weeks; teaching themself to program on a help desk. Simplicity: one shared library instead of an importer per carrier; Tidewatch on one server.',
            'Low-level questions also come up: memory, and data hazards (in a CPU pipeline, an instruction needing a result an earlier instruction has not produced yet, such as read-after-write). C++ matters for flight software teams; Go, Java and full-stack roles focus more on practical coding and design. Read the posting to see which you are facing.',
          ],
          takeaway: 'Every theme has a story; read the posting to gauge how low-level it gets.',
        },
      },
      checks: [
        {
          id: 'co-spacex-values-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the correct order of the five-step process?',
          options: [
            { text: 'Question requirements, delete, simplify, accelerate, automate', correct: true, why: 'Deleting before simplifying and automating last is the whole point.' },
            { text: 'Automate, accelerate, simplify, delete, question', why: 'Reversed. Automating first locks in steps that should not exist.' },
            { text: 'Simplify, question, accelerate, delete, automate', why: 'Questioning requirements comes first, and deleting comes before simplifying.' },
          ],
        },
        {
          id: 'co-spacex-values-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which change to SEL best illustrates the "delete" step?',
          options: [
            { text: 'The rewrite that removed React, the bundler and every runtime npm package', correct: true, why: 'Removing whole dependencies and their code, not just simplifying them, is deletion.' },
            { text: 'Generating test fixtures from the engine', why: 'That is automation, the last step.' },
            { text: 'Applying new events on top instead of replaying every time', why: 'That is acceleration.' },
          ],
        },
        {
          id: 'co-spacex-values-q3',
          kind: 'choice',
          level: 3,
          prompt: 'In a design round you are asked for a multi-site inventory system and immediately propose Kafka, microservices and a cache. What is the likely reaction?',
          options: [
            { text: 'Concern: you added parts before questioning requirements or showing the simple version works', correct: true, why: 'SpaceX values simple designs. Clarify the requirements, start with the simplest design that works, then add parts only when a need appears.' },
            { text: 'Praise for thinking at scale', why: 'Scale without stated need reads as over-engineering here.' },
            { text: 'No reaction; the components are standard', why: 'Interviewers here specifically notice unnecessary complexity.' },
          ],
        },
        {
          id: 'co-spacex-values-q4',
          kind: 'choice',
          level: 2,
          prompt: 'Which of Sam’s stories best shows ownership to SpaceX?',
          options: [
            { text: 'Running Tidewatch through a real outage: proving the disk filled, then adding rotation, a disk alert and a second monitor', correct: true, why: 'Sam built it, it broke, Sam found the cause and fixed it. That is complete ownership.' },
            { text: 'Following a runbook someone else wrote during an on-call shift', why: 'Useful, but following steps is less ownership than fixing the system yourself.' },
            { text: 'Completing a training course', why: 'A learning story, not ownership.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-spacex-scripts',
      title: 'Your SpaceX scripts',
      hook: 'Rehearse a first-principles intro, a concrete "why SpaceX," the opening of a one-hour project presentation, and an honest answer about the hours.',
      explain: {
        story: {
          body: [
            'For SpaceX, open with the hardest thing you built, explained from first principles and kept simple. The plan below uses SEL, the sample project in this checkout: devices that must work offline, one log they must agree on, and a rewrite that deleted most of its dependencies.',
            'The hours question is a test of honesty and self-knowledge, not a loyalty oath. A candidate who says "I\'ll happily work 100 hours forever" sounds naive. A candidate who knows what they are signing up for and why it is worth it to them sounds credible.',
          ],
          takeaway: 'First principles for the project; honesty for the hours.',
        },
        visual: {
          body: [
            'One-hour presentation plan, framed by the five-step process. Prepare a single architecture slide you can return to during questions.',
          ],
          code: `0-5    Problem, users, my role
5-15   First principles: the learner is often offline, so
       each device must work alone -> an event log on every
       device, not state kept only on a server
15-25  Architecture + sync: ids, sequence cursor, replay
25-33  Question/delete/simplify: SQLite for one learner;
       React, the bundler and npm packages deleted
33-40  Failure: a device offline for a week -> full replay;
       what a model returns is validated before it is kept
40-45  What I would change at 10x; single points of failure
45-60  Questions`,
          takeaway: 'Lead with the physics of the problem, then what you deleted.',
        },
        example: {
          body: [
            'Questions to ask the interviewer, from the research: "What gets deleted most often here?" "What does a normal week actually look like?" "How does software relate to hardware schedules?"',
            'Presentation follow-ups to prepare: "Why not keep the state on the server only?" (the learner studies offline), "What is the single point of failure?" (one server and one SQLite file), "What would you delete next?" and "What breaks at many learners?" (replay is linear in the log; add snapshots).',
          ],
          takeaway: 'Ask what a normal week looks like; prepare the hard follow-ups.',
        },
      },
      checks: [
        {
          id: 'co-spacex-scripts-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Asked "Why do you want to work here given the hours?", which answer is strongest?',
          options: [
            { text: 'Acknowledge the intensity plainly, explain why the work is worth it to you, and ask what a normal week looks like', correct: true, why: 'Honest, informed and specific. It also gets you information you need to decide.' },
            { text: '"Hours don\'t matter to me; I\'ll work whatever it takes forever."', why: 'Sounds naive or performative. Interviewers have heard it many times.' },
            { text: '"I\'d hope the hours are better for me."', why: 'Signals a mismatch without showing you understand the trade.' },
          ],
        },
        {
          id: 'co-spacex-scripts-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A panelist asks "Why not keep the learner\'s state only on the server?" Best answer?',
          options: [
            { text: 'The learner studies offline on a phone, so each device must work alone; every device keeps the event log and replays it in one order, so they agree later, at the price of a full replay when a late event arrives', correct: true, why: 'First-principles reasoning plus the honest tradeoff. That is what this round looks for.' },
            { text: 'Servers are too expensive', why: 'Not the reason. The constraint is working offline.' },
            { text: 'I didn\'t think of it', why: 'Weak ownership signal. This choice is the core of the design, and it was deliberate.' },
          ],
        },
        {
          id: 'co-spacex-scripts-q3',
          kind: 'choice',
          level: 1,
          prompt: 'Which "why SpaceX" reason is most specific?',
          options: [
            { text: 'Your code ships on, or supports, real vehicles, and you want that tangible a link between software and outcome', correct: true, why: 'Tangible mission and real hardware are the research-backed angles. Add the team\'s specifics.' },
            { text: 'SpaceX is a famous company', why: 'Fame is generic.' },
            { text: 'You like Elon Musk', why: 'Personal admiration is not a reason about the work, and it can backfire.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-spacex-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: software engineer at Acme Freight, Java/Spring Boot, PostgreSQL',
            'Proof: hardest thing I built, explained simply',
            'Path: booking API at Brightside Clinics; help desk to developer; no CS degree, first principles by necessity',
            'How I work: own what I ship, end to end',
            'Bridge: ownership and tangible outcomes at SpaceX',
          ],
          model: "I'm a software engineer at Acme Freight, working in Java, Spring Boot and PostgreSQL, where I built a reusable library for carrier feeds in two weeks and made our busiest endpoints 30 to 60 percent faster. The hardest thing I've built is my own uptime monitor, Tidewatch: a Go service that checks a few dozen sites from one server, and has to notice when it itself stops. I've run it through a real outage. Before Acme I built the booking API at Brightside Clinics, and I started on an IT help desk. I don't have a CS degree, so I've had to learn things from first principles. SpaceX appeals to me because engineers own their systems end to end and the outcome is physical and real.",
          pitfalls: ['Too much jargon', 'No simple explanation of the hard part', 'Running long'],
          followUps: ['What was the hardest bug in Tidewatch?', 'What would you delete from it today?', 'Why Go?'],
        },
        {
          id: 'co-spacex-scripts-r2',
          prompt: 'Why SpaceX?',
          seconds: 60,
          outline: [
            'Tangible mission: software tied to real vehicles and [the team\'s domain]',
            'Ownership culture: you build it and run it',
            'Simplicity: the five-step process matches how I already work (one shared library instead of an importer per carrier)',
            'What I bring: practical backend, fast learning, production ownership',
          ],
          model: "I want my work to connect to something physical. At SpaceX the software supports [the team's domain, for example launch operations, manufacturing or Starlink], and if it's wrong, something real doesn't happen. I also like how SpaceX thinks about engineering. Questioning requirements and deleting before you optimize is something I've learned on the job: the best change I made at Acme was replacing an importer per carrier with one shared library, instead of maintaining copies of everything. I own what I build end to end, I learn fast, and I'd like to work where that's the normal expectation.",
          pitfalls: ['Only talking about Mars in general terms', 'Not naming the team', 'Hero-worship of leadership'],
          followUps: ['What do you know about this team\'s work?', 'What would you delete in a system you work on today?'],
          draft: true,
        },
        {
          id: 'co-spacex-scripts-r3',
          prompt: 'Begin your project presentation: the problem, the first-principles constraints and your architecture.',
          seconds: 300,
          outline: [
            'Problem and my role: interview prep you play, used offline on a phone and a laptop',
            'First principles: offline devices mean each keeps the log; agreement comes from one order and one reducer',
            'Architecture: a plain TypeScript web app, one Rust server with std only, SQLite',
            'What was deleted and simplified: React, the bundler and every runtime npm package',
            'Preview: sync in detail, a week offline, what changes at 10x',
          ],
          model: "SEL is interview prep you play: each idea is a small game whose mechanic is the idea. Start from the physics of the problem: the learner studies on a phone, often with no network, and on a laptop, so each device has to work alone and they have to agree later. That rules out keeping the state only on a server. Instead every change is an event with a unique id and a time; each device keeps the log, the server stores each id once and hands out a sequence number to pull by, and every device sorts the log the same way and folds it through the same pure reducer. Around it: a web app in plain TypeScript and one Rust server built on the standard library, with SQLite for the log. I questioned what it really needed: SQLite on one server is plenty for one learner, and a rewrite deleted React, the bundler and every runtime npm package in favour of a small renderer of its own. In the rest of the hour I'll walk through sync in detail, what happens when a device has been offline for a week, and what I'd change at 10x.",
          pitfalls: ['Starting with the tech stack instead of the problem', 'Unverified usage numbers', 'Hiding the single points of failure'],
          followUps: ['Why not keep the state on the server?', 'What fails if the server goes down?', 'What would you delete next?', 'What breaks at a thousand learners?'],
          draft: true,
        },
        {
          id: 'co-spacex-scripts-r4',
          prompt: 'Why do you want to work here, given the hours?',
          seconds: 75,
          outline: [
            'Acknowledge plainly: I know the expectations are long hours',
            'Why it is worth it to me: ownership, tangible outcomes, [personal reason]',
            'Evidence I can sustain intensity: [real example]',
            'What I protect to stay effective: [your honest boundary]',
            'Ask what a normal week looks like on this team',
          ],
          model: "I know SpaceX expects long hours. That's consistent in everything I've read, and I'd rather talk about it openly. For me it's worth it because [your honest reason, for example the work is tangible and engineers own their systems end to end]. I've done sustained intense stretches before: [a real example, for example building and running a side project alongside a full-time job, if that's accurate]. What I've learned is that I do my best work when I [what you protect, for example sleep enough to catch my own mistakes], because tired engineers ship bugs. So I'm coming in with my eyes open. Can I ask what a normal week looks like on this team, and what a crunch week looks like?",
          pitfalls: ['Pretending hours don\'t matter at all', 'Sounding reluctant', 'Not asking what a normal week looks like'],
          followUps: ['How do you handle burnout?', 'What would make you leave a job?'],
          draft: true,
        },
      ],
      minutes: 25,
    },
  ],
  boss: [
    {
      id: 'co-spacex-q1',
      kind: 'choice',
      level: 3,
      prompt: 'Your presentation is going well and a senior engineer asks "What would you delete from this system today?" Best answer?',
      options: [
        { text: 'Name a specific component or step, why it exists, why it may no longer be needed, and what you would watch after removing it', correct: true, why: 'Shows you apply "delete" to your own work, with a plan to check the result.' },
        { text: '"Nothing, every part is necessary."', why: 'Signals you have not questioned your own requirements, the first step of the process.' },
        { text: '"I would rewrite it all in Rust."', why: 'A rewrite is not deletion, and it dodges the question.' },
      ],
    },
    {
      id: 'co-spacex-q2',
      kind: 'multi',
      level: 2,
      prompt: 'Which are good SpaceX preparation priorities for you? Select all that apply.',
      options: [
        { text: 'The presentation: an hour of material and tough follow-ups', correct: true, why: 'It is the centrepiece and can eliminate you.' },
        { text: 'Practical coding with clean edge-case handling, AI off', correct: true, why: 'Two coding rounds plus the Codility assessment.' },
        { text: 'Clarifying ambiguous design prompts before designing', correct: true, why: 'Vague prompts such as multi-site inventory are reported.' },
        { text: 'An honest view of the hours', correct: true, why: 'Intensity is part of the culture and will come up.' },
        { text: 'Memorising IPO figures', why: 'Reports conflict and come from single sources; not useful.' },
      ],
    },
    {
      id: 'co-spacex-q3',
      kind: 'choice',
      level: 3,
      prompt: 'Spot the bug: in a first draft of PartTracker, checkIn computes totalOut.put(part, now - since) instead of merge. What goes wrong?',
      options: [
        { text: 'Each check-in overwrites the total, so only the most recent trip is counted', correct: true, why: 'put replaces the value; merge with Long::sum adds to it. A part out three times would report only its last trip.' },
        { text: 'Nothing; put and merge behave the same here', why: 'put replaces; merge combines with the existing value.' },
        { text: 'It throws NullPointerException on the first check-in', why: 'put works fine on a missing key; the bug is silent under-counting.' },
      ],
    },
    {
      id: 'co-spacex-q4',
      kind: 'choice',
      level: 2,
      prompt: 'Which statement about SpaceX is high confidence?',
      options: [
        { text: 'SpaceX acquired xAI on February 2, 2026', correct: true, why: 'Reported by CNN; tagged high confidence in the research.' },
        { text: 'SpaceX allows AI tools in its Codility assessment', why: 'No policy is published; assume banned.' },
        { text: 'SpaceX publishes engineering levels for mid-level hires', why: 'Levels are not published.' },
      ],
    },
  ],
};
