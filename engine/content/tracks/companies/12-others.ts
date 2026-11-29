import type { Unit } from '../../types.ts';

export const otherCompaniesPlaybook: Unit = {
  id: 'co-others',
  track: 'companies',
  title: 'Other companies',
  icon: 'OT',
  blurb: 'Databricks, xAI, Tesla, Palantir and Scale AI in brief, plus a 30-minute method for researching any loop.',
  concepts: [
    {
      id: 'co-others-databricks-xai',
      title: 'Databricks and xAI',
      hook: 'Databricks weighs references and concurrency heavily over a long process; xAI runs a short, intense loop built around defending your best work.',
      explain: {
        story: {
          body: [
            'Databricks builds a data and AI platform on distributed systems, so its loop leans that way. Candidates (2025–2026) report medium-to-hard coding, a dedicated multithreading round, distributed system design, a hiring committee, and references that carry real weight: one manager and two senior peers. Two to three months is common.',
            'xAI is the opposite in pace. Your application includes a "Statement of Exceptional Work", and later you defend it live. The loop is short and intense: one practical coding problem that escalates through 5 levels, systems design, and a deep dive on your work. SpaceX acquired xAI on Feb 2, 2026, so expect overlap with SpaceX\'s intensity and culture.',
            'All of this is reported by candidates; confirm the exact rounds with your recruiter.',
          ],
          takeaway: 'Databricks: concurrency plus references. xAI: defend your best work, fast.',
        },
        visual: {
          body: [
            'The two shapes side by side. At Databricks, line up references early. At xAI, the deep dive starts with what you wrote in the application.',
          ],
          code: `DATABRICKS (about 2-3 months)
Recruiter -> Tech screen -> Panel 4-6 rounds -> Hiring committee
                            + coding (medium-hard)       + references:
                            + multithreading               1 manager,
                            + distributed design           2 senior peers

xAI (short, intense; part of SpaceX since Feb 2026)
Application + Statement of Exceptional Work
   -> practical coding: 1 problem, 5 escalating levels
   -> systems design
   -> deep dive: defend your statement live`,
          takeaway: 'Different paces, different signature rounds.',
        },
        math: {
          body: [
            'Databricks [M]: panel of 4–6 rounds; references from one manager and two senior peers, weighted heavily; 2–3 months common. Ask your current and past managers early, because Databricks references can decide a close call.',
            'xAI [M]: Statement of Exceptional Work, defended live; coding is one problem with 5 escalating levels, so get each level fully working before moving on. Acquisition by SpaceX on Feb 2, 2026 is reported by CNN [H].',
          ],
          formula: 'Databricks: 4-6 round panel, multithreading round,\n            refs = 1 manager + 2 senior peers, 2-3 months\nxAI:        Statement of Exceptional Work -> defended live\n            coding = 1 problem x 5 levels',
        },
        example: {
          body: [
            'Choosing the work for an xAI statement: pick the one thing you can defend for 30 minutes at any depth. A project you built and run yourself is a strong candidate, because every design decision was yours.',
            'Draft: "I built and operate [the project], [what it does and for whom]. The hardest part was [specific technical problem], which I solved by [approach]. It runs [scale or usage you can verify]." Keep every claim one you can explain from memory.',
          ],
          takeaway: 'Pick the work where every decision was yours.',
        },
      },
      checks: [
        {
          id: 'co-others-databricks-xai-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which round is distinctive in candidate reports of Databricks loops?',
          options: [
            { text: 'A dedicated multithreading round', correct: true, why: 'Candidates report a multithreading round alongside coding and distributed design, which fits a company built on distributed data systems.' },
            { text: 'A Bug Squash round in your own IDE', why: 'Bug Squash is Stripe\'s signature round.' },
            { text: 'A culture memo round', why: 'That describes Netflix.' },
          ],
        },
        {
          id: 'co-others-databricks-xai-q2',
          kind: 'choice',
          level: 2,
          prompt: 'In xAI\'s coding round, the problem has 5 escalating levels. You are on level 2 and have a partial idea for level 3. What should you do?',
          options: [
            { text: 'Make level 2 fully correct and tested before starting level 3', correct: true, why: 'In escalating formats, each level builds on the last. A broken base makes later levels fail too.' },
            { text: 'Start level 3 now to show ambition', why: 'Skipping ahead with a shaky base usually costs more than it gains.' },
            { text: 'Rewrite level 1 for elegance', why: 'Polishing passed work spends time without adding progress.' },
          ],
        },
        {
          id: 'co-others-databricks-xai-q3',
          kind: 'choice',
          level: 3,
          prompt: 'You are interviewing at Databricks in six weeks. What should you do this week that most candidates leave too late?',
          options: [
            { text: 'Line up references: one manager and two senior peers who know your work', correct: true, why: 'Databricks weighs references heavily. Asking early gives people time and avoids a last-minute delay.' },
            { text: 'Buy a plane ticket for the mandatory in-person onsite', why: 'The mandatory in-person rule is NVIDIA\'s published policy, not reported for Databricks.' },
            { text: 'Write a Statement of Exceptional Work', why: 'That is part of xAI\'s application, not Databricks\'.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-others-databricks-xai-r1',
          prompt: 'Walk me through the exceptional work you described in your application. What exactly did you do?',
          seconds: 180,
          outline: [
            'What it is and who uses it, in one sentence',
            'The architecture: the main parts and how they connect',
            'The hardest technical problem and how you solved it',
            'A decision you would make differently',
            'What you did yourself versus what tools or others did',
          ],
          model: "I built and run [the project]. In one sentence: [what it does and for whom]. [The main parts and how requests or jobs flow through them.] The hardest problem was [a specific technical problem, for example scheduling, concurrency or reliability], and I solved it by [your approach], after trying [the first approach] and seeing [why it failed]. I'm precise about my role: I made the architecture decisions, reviewed and tested everything that went in, including what AI tools wrote, and debugged it when it broke, like when [a real incident]. If I started again, I'd [one change], because [reason].",
          pitfalls: ['Claims you cannot explain at depth', 'Hiding or overstating the role AI agents played', 'No hard problem, only features'],
          followUps: ['Why Postgres over something else?', 'What breaks first if usage grows 10x?', 'What did the agents get wrong?'],
          draft: true,
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-others-tesla-palantir',
      title: 'Tesla and Palantir',
      hook: 'Tesla probes first principles and asks for evidence of excellence; Palantir tests how you break down a vague real-world problem before any code.',
      explain: {
        story: {
          body: [
            'Tesla puts the hiring manager first: you talk with them before any technical evaluation. Then comes a Codility or HackerRank OA (some teams use a Go/React take-home) and a panel of 3–5 rounds with "first-principles" probing: why does this work, what is it really made of. A 1–2 page "Evidence of Excellence" write-up is increasingly requested.',
            'Palantir\'s signature is the Decomposition round: a vague real-world problem, broken down with little code. Candidates report it has the highest weight and the lowest pass rate. There is also a Re-engineering round (find and fix bugs in 80–500 lines) and a learning round where you read unfamiliar code.',
            'Both are reported by candidates (2025–2026); confirm with your recruiter.',
          ],
          takeaway: 'Tesla: first principles plus written evidence. Palantir: decomposition is the round that matters most.',
        },
        visual: {
          body: [
            'The Palantir decomposition answer is a tree you draw while you talk. Start wide (who and why), then go narrow (data, then the first thing to build).',
          ],
          code: `Vague problem: "Reduce late deliveries for a delivery chain"
 |
 +-- Who is affected?   customers, drivers, store managers
 +-- What is "late"?    define the metric (promised vs actual time)
 +-- Why late?          prep time | driver supply | routing | weather
 +-- What data exists?  order timestamps, driver GPS, store staffing
 +-- Smallest useful thing:
 |     dashboard: lateness by store, hour and cause
 +-- Then: prediction (staffing), then intervention (routing)`,
          takeaway: 'Users, metric, causes, data, smallest useful build.',
        },
        example: {
          body: [
            'Tesla Evidence of Excellence, drafted from Sam’s resume: "At Acme Freight I built a reusable library for carrier feeds in two weeks; two other teams adopted it, and adding a carrier went from about two weeks to about three days. At Brightside Clinics I built the booking API about 300 clinics use. I built and run Tidewatch, an uptime monitor in Go." Keep it to claims you can defend.',
            'For first-principles probing, practice explaining one thing all the way down: why your SQL optimization worked, from the query to the index structure to the disk reads it avoided.',
          ],
          takeaway: 'Write evidence you can defend, and explain one thing to the bottom.',
        },
      },
      checks: [
        {
          id: 'co-others-tesla-palantir-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which Palantir round do candidates report as the highest weight and lowest pass rate?',
          options: [
            { text: 'Decomposition: breaking down a vague real-world problem', correct: true, why: 'Candidates consistently single it out. Practice talking through vague problems before you write any code.' },
            { text: 'The OA', why: 'Not reported as Palantir\'s highest-weight round.' },
            { text: 'Re-engineering', why: 'Re-engineering (finding bugs in 80–500 lines) matters, but Decomposition is the one reported as decisive.' },
          ],
        },
        {
          id: 'co-others-tesla-palantir-q2',
          kind: 'choice',
          level: 2,
          prompt: 'In a Palantir decomposition round you are told: "Help a hospital reduce wait times." What should you do first?',
          options: [
            { text: 'Ask who is waiting for what, and how wait time is measured, before proposing anything', correct: true, why: 'Defining users and the metric first is what separates decomposition from jumping to a solution.' },
            { text: 'Propose a machine learning model to predict wait times', why: 'Jumping to a solution before defining the problem is the most common way to fail this round.' },
            { text: 'Start coding a queue data structure', why: 'This round uses little code. Coding first skips the actual skill being tested.' },
          ],
        },
        {
          id: 'co-others-tesla-palantir-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What is unusual about the order of Tesla\'s process, as reported by candidates?',
          options: [
            { text: 'The hiring-manager conversation comes before the technical evaluation', correct: true, why: 'Tesla reportedly starts with the hiring manager, so your project stories matter from the first call.' },
            { text: 'The onsite comes before the recruiter call', why: 'Nothing reports this; the recruiter is still first.' },
            { text: 'There are no technical rounds', why: 'Candidates report an OA or take-home and a 3–5 round panel.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-others-tesla-palantir-r1',
          prompt: 'A regional delivery chain says too many orders arrive late. How would you approach this?',
          seconds: 180,
          outline: [
            'Clarify users and the goal: customers, drivers, store managers',
            'Define the metric: promised versus actual delivery time',
            'Break down causes: prep, driver supply, routing, external factors',
            'Name the data you would need and whether it exists',
            'Propose the smallest useful first build, then next steps',
            'State tradeoffs and what you would measure to know it worked',
          ],
          model: "Before proposing anything, I'd want to know who cares and how we measure late. Customers care about the time they were promised, store managers care about which stores and hours are worst, and drivers care about realistic routes. So I'd define lateness as actual delivery time minus promised time, and look at its distribution, not just the average. Then I'd split the delivery into stages: order to prep finished, prep to driver pickup, and pickup to the door. Each stage has a different cause and owner. Next, data: order timestamps, driver assignment and GPS if we have it, and staffing schedules. The smallest useful thing is a dashboard showing lateness by store, hour and stage, so managers can see where time is lost. Once we know the biggest stage, we can build the targeted fix, for example staffing forecasts if prep is the problem, or better driver dispatch if pickup is. I'd measure success as the share of orders within the promised time, store by store.",
          pitfalls: ['Proposing machine learning before defining the metric', 'Ignoring who the users are', 'Never naming a first concrete deliverable'],
          followUps: ['What if the data you need does not exist?', 'How would you prioritize between stores?', 'What would you build in the first two weeks?'],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-others-scale',
      title: 'Scale AI',
      hook: 'Scale AI tests speed in a reported card-game simulation, debugging, AI-data system design, and a values round on its Credo.',
      explain: {
        story: {
          body: [
            'Scale AI provides data for training and evaluating AI models, so its design questions are about data pipelines: labeling, quality control and LLM evaluation. Candidates (2025–2026) report a HackerRank OA, a speed-focused card-game simulation that shows up in both the OA and a live round, a debugging round, AI-data system design, and a 45-minute "Credo" values round.',
            'The card game rewards modeling state cleanly and fast: cards, hands, turns and rules as small classes with clear methods. Any ML or data-labeling work you have done gives you real material for the AI-data design and values conversations.',
            'Read Scale\'s Credo on its careers site before the values round; the research does not include its text. Confirm the rounds with your recruiter.',
          ],
          takeaway: 'Fast clean modeling, debugging, data-pipeline design, and the Credo.',
        },
        visual: {
          body: [
            'A labeling pipeline is the core AI-data design. Draw it as a loop with quality control in the middle.',
          ],
          code: `Raw data -> Task queue -> Labelers (human or model-assisted)
                               |
                         Quality control
                         +-- gold-standard tasks (known answers)
                         +-- consensus: 2-3 labels per item
                         +-- reviewer audits on disagreement
                               |
                         Labeled dataset -> export to customer
                               |
            Labeler accuracy scores feed back into task routing`,
          takeaway: 'Labels are only as good as the quality-control loop.',
        },
        example: {
          body: [
            'Interviewer: "Labels from one labeler group disagree with the rest 30% of the time. What do you do?" Walk through it: check their accuracy on gold-standard tasks first, then look at whether the instructions are ambiguous for the items they disagree on, then decide between retraining, clearer guidelines, or routing those tasks elsewhere.',
            'Bring your own story here if you have one. Sam’s would be the delay-alert proof of concept: agreeing what a real delay is came before any model, which is exactly what "correct" labels mean. Use it in both the design and values rounds, with details you can confirm.',
          ],
          takeaway: 'Measure against known answers before blaming people or data.',
        },
      },
      checks: [
        {
          id: 'co-others-scale-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which item is reported in both Scale AI\'s OA and a live round?',
          options: [
            { text: 'A speed-focused card-game simulation', correct: true, why: 'Candidates report it in both. Practice modeling game state as small classes quickly.' },
            { text: 'A culture memo discussion', why: 'That is Netflix.' },
            { text: 'A project presentation with slides', why: 'Presentation rounds are reported at OpenAI and SpaceX, not Scale AI.' },
          ],
        },
        {
          id: 'co-others-scale-q2',
          kind: 'choice',
          level: 2,
          prompt: 'In a labeling-pipeline design, how do you detect a labeler who is consistently wrong?',
          options: [
            { text: 'Mix in gold-standard tasks with known answers and track each labeler\'s accuracy on them', correct: true, why: 'Gold tasks give a ground truth to measure against, which consensus alone cannot do when the majority is wrong.' },
            { text: 'Trust whatever the majority says', why: 'Majority vote helps, but if the majority shares a misunderstanding it confirms the error.' },
            { text: 'Ask labelers to rate their own confidence', why: 'Self-reported confidence is a weak signal of actual accuracy.' },
          ],
        },
        {
          id: 'co-others-scale-q3',
          kind: 'choice',
          level: 3,
          prompt: 'You have 40 minutes for the card-game simulation and the rules are long. What is the best first five minutes?',
          options: [
            { text: 'Sketch the core classes (Card, Player, Game) and the turn loop, then implement the simplest rule end to end', correct: true, why: 'A working skeleton early lets you add rules one at a time and always have something running.' },
            { text: 'Implement every rule perfectly before running anything', why: 'In a speed round, a full design with nothing running is risky. Build incrementally.' },
            { text: 'Ask the interviewer to shorten the rules', why: 'Clarifying questions are good, but asking to change the task is not.' },
          ],
        },
      ],
      minutes: 12,
    },
    {
      id: 'co-others-research',
      title: 'How to research any company\'s loop in 30 minutes',
      hook: 'A repeatable 30-minute routine that turns scattered sources into a confident round-by-round prep plan for any company.',
      explain: {
        story: {
          body: [
            'Company formats change every year and differ by team, so memorized facts expire. What lasts is a method: start from official sources, add dated candidate reports, tag how confident you are in each fact, and confirm the rest with the recruiter.',
            'The playbooks in this track use three tags. [H] means an official page or on-record statement. [M] means several 2025–2026 reports agree. [L] means one source, conflicting sources or rumor. Use the same tags in your own notes.',
          ],
          takeaway: 'Official first, then dated reports, then confirm with the recruiter.',
        },
        visual: {
          body: [
            'Spend the 30 minutes in five blocks. The output is one page: a round list, an AI policy, mapped stories and recruiter questions.',
          ],
          code: `0-5   Official: careers page, "how we hire", candidate AI policy
5-12  Reports: 3+ candidate accounts from the last 12-18 months
         same format in 3+ sources -> [M]; one source -> [L]
12-18 Values: copy the exact words; map one story to each
18-24 Job post: team, stack, level -> domain prep list
24-30 Write: round list + AI rule + stories + questions
         for the recruiter on everything still [L]`,
          takeaway: 'Five blocks, one page out.',
        },
        math: {
          body: [
            'Precise rules for tagging. A fact is [H] only if it comes from the company or an on-record statement. It is [M] if several recent, independent reports agree. Anything else is [L], including a single detailed post, however convincing.',
            'Date everything. A 2023 report about a company that changed its process in 2025 is worse than none. Prefer reports from the last 12–18 months, and note the date next to each fact.',
          ],
          formula: '[H] = official page or on-record statement\n[M] = 3+ independent recent reports agree\n[L] = 1 source, conflicting sources, or rumor\nConfirm every [L] that changes your prep with the recruiter',
        },
        example: {
          body: [
            'Worked case: you get a call from a company not in this app. Official page: they say "4 interviews, virtual" and nothing about AI. Three recent reports describe a practical coding round, a system design round and a project deep dive; one mentions a take-home. So: coding, design and deep dive are [M]; the take-home is [L]; the AI policy is unknown.',
            'Your recruiter email then asks: "Is there a take-home? Which language? Are any AI tools allowed in any round? Is system design expected at this level?" The answers turn your [L] items into facts and tell you exactly what to practice.',
          ],
          takeaway: 'Tag, then convert unknowns into recruiter questions.',
        },
      },
      checks: [
        {
          id: 'co-others-research-q1',
          kind: 'choice',
          level: 1,
          prompt: 'A single detailed Reddit post from 2026 describes a company\'s new round. How should you tag it?',
          options: [
            { text: '[L]: one source, until others confirm it', correct: true, why: 'Detail is not corroboration. One source stays low confidence.' },
            { text: '[H]: it is recent and detailed', why: '[H] is reserved for official pages or on-record statements.' },
            { text: 'Ignore it completely', why: 'It is still useful: prepare lightly and ask the recruiter to confirm.' },
          ],
        },
        {
          id: 'co-others-research-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What is the best first source when researching a loop?',
          options: [
            { text: 'The company\'s own careers or "how we hire" page, including any candidate AI policy', correct: true, why: 'Official sources are the only [H] facts, and AI rules can disqualify you, so check them first.' },
            { text: 'A paid prep course', why: 'Courses can help, but they summarize other sources and may be out of date.' },
            { text: 'A friend\'s interview from three years ago', why: 'Old and from one team. Formats change often.' },
          ],
        },
        {
          id: 'co-others-research-q3',
          kind: 'choice',
          level: 3,
          prompt: 'Your research is complete, but the AI policy is unknown and one report mentions an AI-assisted round. What do you do?',
          options: [
            { text: 'Ask the recruiter in writing, prepare to code without AI, and practice one AI-assisted session in case', correct: true, why: 'Covers both possibilities and turns the unknown into a confirmed rule before interview day.' },
            { text: 'Assume AI is allowed everywhere', why: 'Most companies ban outside AI by default. Guessing wrong can disqualify you.' },
            { text: 'Never ask, to avoid looking like you want to cheat', why: 'Asking about tool rules is normal and professional. Not asking is the risk.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-others-research-r1',
          prompt: 'Recruiter: Before we schedule, do you have any questions about the process?',
          seconds: 60,
          outline: [
            'Thank them and confirm the role and level',
            'Ask for the round list: types, lengths, interviewers',
            'Ask about language, editor and whether code is run',
            'Ask about AI tools in each round',
            'Ask about in-person requirements, timeline and what strong candidates do well',
          ],
          model: "Yes, thank you. First, just to confirm, this is for [role] at [level], on [team]? Could you walk me through the rounds: how many, what each one covers, and how long they are? For the coding rounds, can I use Java, and will I be in a shared editor or my own IDE, and will the code be run? Are any AI tools allowed in any round, or should I assume none? Is any part in person? And roughly what's the timeline after the final round? Last one: is there anything candidates who do well here tend to prepare that others miss?",
          pitfalls: ['Saying "no questions"', 'Asking about pay before the process is clear (unless they raise it)', 'Not asking about AI rules'],
          followUps: ['Do you have a preferred timeline to interview?', 'Are you interviewing elsewhere?'],
          draft: true,
        },
      ],
      minutes: 12,
    },
  ],
  boss: [
    {
      id: 'co-others-q1',
      kind: 'choice',
      level: 2,
      prompt: 'Match the signature element to the company. Which pairing is correct?',
      options: [
        { text: 'xAI: Statement of Exceptional Work, defended live', correct: true, why: 'xAI\'s application includes the statement, and candidates defend it in a deep dive.' },
        { text: 'Tesla: Bug Squash round', why: 'Bug Squash is Stripe. Tesla is known for first-principles probing and Evidence of Excellence.' },
        { text: 'Databricks: Decomposition round', why: 'Decomposition is Palantir. Databricks is known for multithreading and heavy references.' },
      ],
    },
    {
      id: 'co-others-q2',
      kind: 'choice',
      level: 3,
      prompt: 'You have interviews with Palantir and Scale AI in the same month. Which prep overlaps most?',
      options: [
        { text: 'Reading and fixing unfamiliar code: Palantir\'s Re-engineering and learning rounds and Scale AI\'s debugging round', correct: true, why: 'Both companies test working in code you did not write, so one debugging practice routine serves both.' },
        { text: 'A written values statement', why: 'Scale has a Credo round, but Palantir is not reported to have a matching written statement.' },
        { text: 'GPU kernel programming', why: 'Neither company\'s reported loop includes GPU kernels.' },
      ],
    },
    {
      id: 'co-others-q3',
      kind: 'choice',
      level: 2,
      prompt: 'Which fact should be tagged [H] rather than [M] or [L]?',
      options: [
        { text: 'SpaceX acquired xAI on Feb 2, 2026, reported by CNN', correct: true, why: 'An on-record news report of a corporate event counts as high confidence in this research.' },
        { text: 'Databricks references come from one manager and two senior peers', why: 'This comes from candidate reports and guides, so it is [M].' },
        { text: 'Scale AI\'s card-game simulation appears in the OA', why: 'Reported by candidates, so [M], not official.' },
      ],
    },
    {
      id: 'co-others-q4',
      kind: 'choice',
      level: 3,
      prompt: 'A Tesla hiring manager asks, in your first call, "Why does your SQL change make the query faster?" What is the strongest kind of answer?',
      options: [
        { text: 'Explain from first principles: what the database did before (for example scanning), what the change let it do instead, and how you measured the difference', correct: true, why: 'Tesla probes first principles. Explaining the mechanism and the measurement shows real understanding.' },
        { text: '"The DBA said it would help."', why: 'Deferring to someone else hides your own understanding, which is what they are testing.' },
        { text: '"It was 30–60% faster" with no explanation', why: 'The number matters, but without the mechanism it does not answer "why".' },
      ],
    },
  ],
};
