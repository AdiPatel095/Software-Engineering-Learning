import type { Unit } from '../../types.ts';

export const coMeta: Unit = {
  id: 'co-meta',
  track: 'companies',
  title: 'Meta playbook',
  icon: 'MTA',
  blurb: 'The E4 loop with its fast classic round and 60-minute AI-enabled round, Meta\'s six values, and your scripts.',
  concepts: [
    {
      id: 'co-meta-loop',
      title: 'The Meta loop',
      hook: 'Meta tests speed in a classic round with two problems, and judgment in a 60-minute AI-enabled round where you fix, build and optimize inside a real multi-file codebase.',
      predict: {
        prompt: 'In Meta\'s AI-enabled coding round, what do you think matters most to the score?',
        options: ['Finishing every phase', 'How much code the AI writes for you', 'How you solve, verify and explain, even if you do not finish'],
        reveal: 'Candidates report it is scored on problem solving, code quality, verification and communication, and some received offers without finishing the last phase. Driving the AI well and checking its work counts more than raw completion.',
      },
      explain: {
        story: {
          body: [
            'Meta\'s loop has two personalities. The classic coding round is a sprint: two problems in about 35-40 minutes of coding, no running the code. The AI-enabled round, added in October 2025, is closer to a normal workday: a multi-file codebase, an AI assistant, and three phases of work.',
            'For E4 (mid-level), candidates in 2025-2026 report a recruiter call, sometimes a 90-minute proctored CodeSignal OA (one problem with four progressive stages), a 45-minute phone screen, then a full loop: one classic coding round, one AI-enabled coding round, one design round (system design or product architecture) and one behavioral round. Team selection happens after the loop.',
            'The behavioral round strongly influences your level, so scope matters there: what you drove, how big it was, and what changed because of you. Formats change; confirm the loop with your recruiter.',
          ],
          takeaway: 'Classic round = speed; AI round = judgment and verification; behavioral = level.',
        },
        visual: {
          body: [
            'Draw the loop, then zoom into the AI-enabled round. Its three phases build on each other: the bug you fix in phase 1 is in the code you extend in phase 2, and phase 3 feeds larger inputs that break the phase 2 solution.',
          ],
          code: `recruiter -> [CodeSignal OA: 90 min, 1 problem x 4 stages] (sometimes)
          -> phone screen: 45 min, 2 problems, no execution
          -> full loop (E4):
               classic coding   (2 problems, fast)
               AI-enabled coding (60 min, CoderPad, multi-file)
                  phase 1: fix a bug
                  phase 2: implement the core feature
                  phase 3: optimize (bigger inputs break phase 2)
               design: system design OR product architecture
               behavioral (strongly affects level)
          -> team selection`,
          takeaway: 'Four loop rounds; the AI round has fix, build, optimize phases.',
        },
        math: {
          body: [
            'Level: mid-level is E4. Phone screen: 45 minutes, usually 2 problems in about 35-40 minutes of coding. AI-enabled round: 60 minutes, since October 2025.',
            'AI policy: an internal post (July 2025, reported by 404 Media and Business Insider) said the format is "more representative of the developer environment that our future employees will work in." Meta\'s Full Loop guide bans unauthorized outside help including ChatGPT; only the assistant Meta provides inside the round is allowed. Candidates report choosing among several models (GPT, Claude, Gemini and Llama families), but the exact list varies by report.',
            'Since mid-2026 some E5 and above candidates take a 60-minute "AI-Native Screener" instead of the usual screen; that is low-to-medium confidence and not expected at E4.',
          ],
          formula: 'Phone screen   = 45 min, 2 problems (~17-20 min each)\nClassic round  = 2 problems, no execution\nAI round       = 60 min, 3 phases; scored on solving, quality, verification, communication\nLevel          = E4\nAI             = only Meta\'s assistant, only in the AI round',
        },
        example: {
          body: [
            'Pacing the classic round: two mediums in about 40 minutes means roughly 3 minutes to clarify, 3 to state the approach and complexity, 10 to code, 2 to trace, per problem. If the first problem runs long, say so and move on with a clear plan rather than polishing.',
            'Product architecture suits full-stack engineers: you design the API and data model for a feature such as comments, a news feed or ticket booking, including pagination, IDs and what the client renders. If you can choose, it plays to your Spring Boot and Go API experience.',
          ],
          takeaway: 'About 20 minutes per classic problem; pick product architecture if offered.',
        },
      },
      checks: [
        {
          id: 'co-meta-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: 'In Meta\'s AI-enabled round, which AI may you use?',
          options: [
            { text: 'Only the assistant Meta provides inside the round', correct: true, why: 'Meta\'s Full Loop guide bans unauthorized outside assistance such as ChatGPT. Use the built-in assistant.' },
            { text: 'Any tool you like, since the round is AI-enabled', why: 'AI-enabled means Meta\'s assistant. Outside tools are still banned.' },
            { text: 'None; the name is just branding', why: 'The round does include an AI assistant you are expected to use.' },
          ],
        },
        {
          id: 'co-meta-loop-q2',
          kind: 'choice',
          level: 1,
          prompt: 'How many problems should you expect in Meta\'s 45-minute phone screen?',
          options: [
            { text: 'Usually two, in about 35-40 minutes of coding', correct: true, why: 'Speed is part of Meta\'s classic format. Practise two mediums per 40 minutes.' },
            { text: 'One hard problem', why: 'Reports consistently describe two problems.' },
            { text: 'Four progressive stages of one problem', why: 'That describes Meta\'s CodeSignal OA, not the phone screen.' },
          ],
        },
        {
          id: 'co-meta-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What is the order of the three phases in the AI-enabled round?',
          options: [
            { text: 'Fix a bug, implement the core feature, optimize for larger inputs', correct: true, why: 'Each phase builds on the last; phase 3 inputs are designed to break a naive phase 2 solution.' },
            { text: 'Design, implement, write tests', why: 'Not the reported structure.' },
            { text: 'Optimize, refactor, document', why: 'Optimization comes last, after you have a working implementation.' },
          ],
        },
        {
          id: 'co-meta-loop-q4',
          kind: 'choice',
          level: 2,
          prompt: 'Ten minutes remain and you are still in phase 2 of the AI round. What helps your score most?',
          options: [
            { text: 'Get phase 2 correct and tested, then explain how you would approach the optimization', correct: true, why: 'Candidates have received offers without finishing phase 3. Verified, working code plus clear reasoning scores on all four dimensions.' },
            { text: 'Ask the AI to write phase 3 immediately and paste it in unreviewed', why: 'Unverified code loses on verification and quality, the things the round scores.' },
            { text: 'Stay quiet to focus', why: 'Communication is a scored dimension. Narrate your decisions.' },
          ],
        },
        {
          id: 'co-meta-loop-q5',
          kind: 'choice',
          level: 3,
          prompt: 'Sam’s design round can be system design or product architecture. Which fits Sam’s background better and why?',
          options: [
            { text: 'Product architecture: it centres on APIs, data models and client needs, which matches Sam’s Spring Boot and REST work', correct: true, why: 'Sam has shipped a booking API with its contracts and a tracking platform. Product architecture rewards that.' },
            { text: 'System design: it is always easier', why: 'Neither is easier in general; the point is fit to your experience.' },
            { text: 'It does not matter; they are scored identically', why: 'They emphasise different things. Pick the one where your experience gives you depth.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-meta-values',
      title: 'Meta\'s six values',
      hook: 'Meta\'s six values, announced in February 2022, show up as behavioral prompts about speed, impact, directness and scope.',
      explain: {
        story: {
          body: [
            'Meta\'s behavioral round is about scope and impact: what did you drive, how fast, and what changed. The six values give the vocabulary. "Move fast" is not about being reckless; it is shipping with sensible tradeoffs and owning the consequences.',
            'Because the behavioral round strongly affects leveling, pick stories where you led the work, not just contributed. For E4 that means owning a feature or system end to end, influencing at least your own team, and having a result you can measure.',
          ],
          takeaway: 'Behavioral at Meta = scope, speed with tradeoffs, and measured impact.',
        },
        math: {
          body: [
            'The six values as announced in February 2022, each with the story that fits best, shown with Sam’s stories. Bracketed items need your real details.',
          ],
          formula: 'Move fast                          -> import library in two weeks\nBuild awesome things               -> Tidewatch (Go, SQLite), the booking API\nBe direct and respect your colleagues -> the booking API shape, argued with data\nFocus on long-term impact          -> reusable library other teams adopted; tests added with each fix\nLive in the future                 -> the ML proof of concept on delay alerts\nMeta, Metamates, me                -> the library and its guide shared with other teams',
          takeaway: 'Six values, six stories you already have.',
        },
        example: {
          body: [
            'Prompt: "Tell me about a time you moved fast and it caused a problem." Strong answer for Sam: Tidewatch, launched with no log rotation, whose disk filled one night and stopped every check. Own it, show the fix (rotation, a disk alert, a second monitor), and explain what you would build first next time.',
            'Prompt: "Tell me about a time you gave direct feedback." Use a real case where you told a teammate or lead something uncomfortable, respectfully, with evidence. [Your story.] Meta pairs "be direct" with "respect your colleagues"; show both halves.',
          ],
          takeaway: 'Speed stories should include the tradeoff you accepted and how you contained it.',
        },
      },
      checks: [
        {
          id: 'co-meta-values-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which of these is one of Meta\'s six values announced in 2022?',
          options: [
            { text: 'Focus on long-term impact', correct: true, why: 'One of the six, alongside Move fast, Build awesome things, Be direct and respect your colleagues, Live in the future, and Meta, Metamates, me.' },
            { text: 'Customer Obsession', why: 'That is Amazon\'s first Leadership Principle.' },
            { text: 'Do the simple thing that works', why: 'That is one of Anthropic\'s values.' },
          ],
        },
        {
          id: 'co-meta-values-q2',
          kind: 'choice',
          level: 2,
          prompt: 'You share a library and its guide with other teams so they can use them, rather than keeping them as your team\'s edge. Which value fits best?',
          options: [
            { text: 'Meta, Metamates, me', correct: true, why: 'Company first, then colleagues, then yourself: sharing your work for wider benefit is that value.' },
            { text: 'Move fast', why: 'Sharing may speed others up, but the defining signal is putting the wider org first.' },
            { text: 'Be direct and respect your colleagues', why: 'That value is about candid communication, not sharing tools.' },
          ],
        },
        {
          id: 'co-meta-values-q3',
          kind: 'choice',
          level: 3,
          prompt: 'Why does story scope matter so much in Meta\'s behavioral round?',
          options: [
            { text: 'The behavioral round strongly influences leveling, so the size of what you drove signals E4 versus a lower level', correct: true, why: 'Small-scope stories can lead to a down-level even after strong coding.' },
            { text: 'It does not; only coding affects level', why: 'Reports consistently say behavioral strongly affects level at Meta.' },
            { text: 'Bigger teams always mean a higher level', why: 'Team size is not scope. What you personally drove and changed is.' },
          ],
        },
        {
          id: 'co-meta-values-q4',
          kind: 'multi',
          level: 2,
          prompt: 'Which make a "moved fast" story strong at Meta? Select all that apply.',
          options: [
            { text: 'The tradeoff you consciously accepted', correct: true, why: 'Move fast is about deliberate tradeoffs, not ignoring risk.' },
            { text: 'How you contained or fixed the downside', correct: true, why: 'Owning consequences is part of moving fast responsibly.' },
            { text: 'A measurable result', correct: true, why: 'Impact is what Meta evaluates.' },
            { text: 'Skipping tests to hit the date, with no follow-up', why: 'That shows recklessness without ownership.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-meta-scripts',
      title: 'Your Meta scripts',
      hook: 'Rehearse an end-to-end intro, a concrete "why Meta," your biggest-impact story, and how you will run the AI-enabled round out loud.',
      explain: {
        story: {
          body: [
            'Meta likes engineers who ship whole features. Your intro should show one thing you took from UI through API to database, fast, with a result. For Sam, Tidewatch (a status page, a Go service, SQLite) is the cleanest end-to-end example; the booking API shows production use.',
            'The AI-enabled round is where your daily habits are an advantage. Rehearse narrating your plan before you touch the keyboard, so the interviewer hears judgment from the first minute.',
          ],
          takeaway: 'Show end-to-end shipping, then show judgment with the AI.',
        },
        math: {
          body: [
            'Intro: 15 + 20 + 10 + 5 + 10 = 60 seconds. Biggest-impact story: about 2.5 minutes, weighted toward your actions and the measured result.',
            'AI round time budget (60 min): about 5 minutes reading the code and tests, 15 for the bug fix, 25 for the core feature, 15 for optimization or explaining your plan for it.',
          ],
          formula: 'AI round = 5 read + 15 fix + 25 build + 15 optimize/explain = 60 min',
        },
        example: {
          body: [
            'Questions to ask the interviewer, from the research: "How are engineers measured on impact at E4?" "How do teams use AI agents day to day?" "What does the path from E4 to E5 look like?" "How does product architecture work feed into the roadmap?"',
            'If the interviewer works on a product you use, ask about a decision you can see in it. Specific curiosity reads as product-mindedness, which Meta values.',
          ],
          takeaway: 'Ask about impact measurement, AI agents or the E4 to E5 path.',
        },
      },
      checks: [
        {
          id: 'co-meta-scripts-q1',
          kind: 'choice',
          level: 2,
          prompt: 'In the AI round, the assistant proposes a fix for the phase 1 bug. What should you do first?',
          options: [
            { text: 'Read the diff, check it addresses the root cause you identified, and run the tests', correct: true, why: 'Verification is a scored dimension. Show you understand the bug and confirm the fix.' },
            { text: 'Accept it immediately to save time', why: 'Unreviewed AI output is the main way candidates lose points in this format.' },
            { text: 'Ask the AI whether the fix is correct', why: 'The AI checking its own work is not verification. Tests and your reading are.' },
          ],
        },
        {
          id: 'co-meta-scripts-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which "biggest impact" story signals E4 scope best?',
          options: [
            { text: 'The import library Sam designed and built in two weeks, which two other teams adopted', correct: true, why: 'Sam drove it, it reached beyond Sam’s own team, and it has a clear result.' },
            { text: 'Fixing a typo in a config file that caused an outage', why: 'Real, but small scope. It does not show you drove a larger piece of work.' },
            { text: 'A project your team shipped where you reviewed some pull requests', why: 'Contributing reviews is not driving the work.' },
          ],
        },
        {
          id: 'co-meta-scripts-q3',
          kind: 'choice',
          level: 1,
          prompt: 'Which question to ask a Meta interviewer is strongest?',
          options: [
            { text: '"How are engineers measured on impact at E4 on this team?"', correct: true, why: 'Shows you think about impact the way Meta does, and gives you real information.' },
            { text: '"Is it true Meta is always reorganising?"', why: 'Reads as negative and the interviewer cannot answer it usefully.' },
            { text: '"Can I work fully remote?"', why: 'A fair question for the recruiter, not the technical interviewer.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-meta-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: software engineer at Acme Freight, Java/Spring Boot, PostgreSQL, React',
            'Proof: end to end and fast: import library in two weeks; a booking API about 300 clinics use',
            'Side proof: built and run Tidewatch end to end (Go, SQLite)',
            'Path: support to backend, no CS degree, ship and learn fast',
            'How I work: ship whole features, own them; bridge to Meta',
          ],
          model: "I'm a software engineer at Acme Freight, working in Java, Spring Boot, PostgreSQL and some React on the shipment-tracking platform. I like shipping whole things fast: I built a reusable library for carrier feeds in two weeks that two other teams adopted. Before that, at Brightside Clinics, I built the booking API that about 300 clinics use. On my own I built Tidewatch end to end, a small uptime monitor with a status page, a Go service and SQLite, and I run it myself. I came up through an IT help desk rather than a CS degree, so I learn by building. Meta appeals to me because engineers own product impact at huge scale.",
          pitfalls: ['Only listing stack', 'No measured result', 'Saying you love moving fast without a tradeoff example ready'],
          followUps: ['What did you build first in Tidewatch?', 'How did you decide the library was reusable enough?', 'Tell me about a time speed caused a problem.'],
        },
        {
          id: 'co-meta-scripts-r2',
          prompt: 'Why Meta?',
          seconds: 60,
          outline: [
            'Consumer scale: products billions of people use, specifically [product you use]',
            'Product-minded engineers who own impact, not only tickets',
            'AI-native: Meta leads in AI-enabled interviews and tooling; matches how I work',
            'What I bring: end-to-end shipping, verification habits',
          ],
          model: "I want to work on products at a scale where small engineering decisions change things for a lot of people, and [product you use] is one I use and have opinions about: [one specific observation]. Meta also expects engineers to own product impact, not just close tickets, which is how I work best. I took the import library from idea to adoption because I could see the need. And Meta is ahead on AI-native engineering: you were among the first to let candidates code with an AI assistant, and I'd like to be somewhere that treats those tools as normal and still holds a high bar on verifying what they produce.",
          pitfalls: ['Generic "connecting the world"', 'No product named', 'Only talking about AI'],
          followUps: ['What would you improve in [product]?', 'Which org interests you?'],
          draft: true,
        },
        {
          id: 'co-meta-scripts-r3',
          prompt: 'What is the biggest impact you have driven?',
          seconds: 150,
          outline: [
            'Situation: every new carrier meant a new hand-written importer',
            'What I decided to drive and why',
            'What I built in two weeks: [key design choices that made it reusable]',
            'Adoption: [number of apps or teams], and what it saved them',
            'What I would do differently, and what it taught me about scope',
          ],
          model: "At Acme Freight every new shipping carrier sent tracking updates in its own format, and each team adding a carrier wrote its own importer with its own bugs. I proposed building one reusable library, and I built it in two weeks. The key decisions were a parser per feed format, one shared validation step, and a config file per carrier, so another team could add a carrier with configuration instead of new code. Two other teams use it now, and adding a carrier went from about two weeks of work to about three days. Looking back, I'd talk to a second adopting team before the first version. What it taught me is that the biggest impact often comes from noticing the same problem about to be solved several times.",
          pitfalls: ['Saying "we" for the parts you did', 'Inventing adoption numbers', 'No reflection'],
          followUps: ['How did you get other teams to adopt it?', 'What broke when the second app adopted it?', 'How did you test it?'],
          draft: true,
        },
        {
          id: 'co-meta-scripts-r4',
          prompt: '(AI-enabled round) Before you start, talk me through how you will approach this and use the assistant.',
          seconds: 75,
          outline: [
            'Read first: skim the files and tests myself so I understand the structure',
            'Reproduce: run the tests to see the failure before asking the AI anything',
            'Use the AI for targeted tasks: explaining unfamiliar code, boilerplate, test cases',
            'Verify every change: read the diff, run tests, check edge cases',
            'Narrate decisions and keep complexity in view for the optimization phase',
          ],
          model: "I'll spend the first few minutes reading the code and tests myself so I know how the pieces fit. Then I'll run the tests to reproduce the bug before I ask the assistant anything, so I can tell whether a suggested fix actually addresses the cause. I'll use the assistant for targeted things: explaining an unfamiliar function, writing boilerplate, or suggesting extra test cases. I'll read every diff it gives me and run the tests before moving on, because that's how I work with agents day to day. While I build the core feature I'll keep an eye on complexity, since I expect larger inputs later, and I'll talk you through each decision as I go.",
          pitfalls: ['Prompting the AI before reading any code', 'Long silent stretches', 'Accepting multi-file diffs without reading them'],
          followUps: ['Why did you not just ask the AI to fix it?', 'How do you know the AI-written test is correct?', 'What is the complexity now, and what breaks first at 100x input?'],
        },
      ],
      minutes: 25,
    },
  ],
  boss: [
    {
      id: 'co-meta-q1',
      kind: 'choice',
      level: 3,
      prompt: 'In phase 3 of the AI round, larger inputs make your phase 2 solution time out. The assistant suggests caching. What is the strongest response?',
      options: [
        { text: 'Identify the actual bottleneck and its complexity first, then decide whether caching or a better algorithm fixes it, and verify with the large input', correct: true, why: 'Phase 3 tests whether you reason about complexity rather than accept the first suggestion. Diagnose, choose, verify.' },
        { text: 'Accept caching; the AI knows best', why: 'Caching may hide an O(n²) loop rather than fix it. The round scores your judgment.' },
        { text: 'Tell the interviewer the input is unrealistic', why: 'Phase 3 is designed around larger inputs. Handle them.' },
      ],
    },
    {
      id: 'co-meta-q2',
      kind: 'multi',
      level: 2,
      prompt: 'Which are the four dimensions reported for scoring Meta\'s AI-enabled round? Select all that apply.',
      options: [
        { text: 'Problem solving', correct: true, why: 'One of the four reported dimensions.' },
        { text: 'Code quality', correct: true, why: 'One of the four reported dimensions.' },
        { text: 'Verification', correct: true, why: 'One of the four; this is where reviewing AI output matters.' },
        { text: 'Communication', correct: true, why: 'One of the four; narrate your reasoning.' },
        { text: 'Number of prompts sent to the AI', why: 'Prompt count is not a reported dimension. Quality of judgment is.' },
      ],
    },
    {
      id: 'co-meta-q3',
      kind: 'choice',
      level: 2,
      prompt: 'Your coding went well but your behavioral stories were about small tasks. What is the most likely risk at Meta?',
      options: [
        { text: 'Being leveled below E4, because the behavioral round strongly influences level', correct: true, why: 'Scope in behavioral answers is a leveling signal at Meta.' },
        { text: 'No risk; behavioral is pass or fail only', why: 'Reports say behavioral strongly affects level, not just pass or fail.' },
        { text: 'Automatic rejection', why: 'Not necessarily rejection; down-leveling is the more typical outcome.' },
      ],
    },
    {
      id: 'co-meta-q4',
      kind: 'choice',
      level: 3,
      prompt: 'Which statement about Meta\'s AI policy is accurate as of the research?',
      options: [
        { text: 'Only Meta\'s provided assistant is allowed, and only in the AI-enabled round; outside tools like ChatGPT are banned', correct: true, why: 'Matches the Full Loop guide linked from Meta\'s careers site in October 2026.' },
        { text: 'All rounds now allow any AI tool', why: 'The classic coding round and outside tools are still no-AI.' },
        { text: 'Candidates always get the same single model', why: 'Reports describe a choice among several models, and the list varies.' },
      ],
    },
  ],
};
