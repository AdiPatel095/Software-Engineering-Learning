import type { Unit } from '../../types.ts';

export const coAnthropic: Unit = {
  id: 'co-anthropic',
  track: 'companies',
  title: 'Anthropic playbook',
  icon: 'ANT',
  blurb: 'Progressive coding, a values round most candidates reportedly fail, Anthropic\'s seven values, and scripts with your own view on AI safety.',
  concepts: [
    {
      id: 'co-anthropic-loop',
      title: 'The Anthropic loop',
      hook: 'Anthropic screens for mission fit from the application onward, tests progressive test-driven coding, and runs a values round that reportedly decides more outcomes than the code does.',
      predict: {
        prompt: 'Which Anthropic round do you think recruiters say most candidates fail?',
        options: ['The CodeSignal assessment', 'System design', 'The values round'],
        reveal: 'Recruiters reportedly say most candidates fail the values round (medium confidence). Candidates describe it as probing, "like therapy," with ethical hypotheticals. Skepticism is welcome; simply agreeing with the mission is not enough.',
      },
      explain: {
        story: {
          body: [
            'Anthropic\'s process is built to find people who think carefully, not only people who code fast. Mission fit is screened from the first step: the application includes a written "Why Anthropic?" answer, and the 30-minute recruiter call can reject you on fit.',
            'Then comes a CodeSignal assessment, usually 90 minutes: one task that grows through about four levels, where passing all tests at one level unlocks the next. After a hiring-manager call with a project deep dive, the onsite is 4-5 sessions of about an hour over Google Meet: two coding rounds (implementation, object-oriented design, concurrency), one system design round, one values round and one hiring-manager round. Reference checks follow and are taken seriously, then team match.',
            'Those steps are reported by candidates in 2025-2026 (medium confidence). The official careers page confirms interviews over Google Meet, live coding in Colab and CodeSignal, that looking things up is allowed, that no feedback is given, and that you can reapply after 12 months. Confirm your loop with the recruiter.',
          ],
          takeaway: 'Mission fit is screened from the application on; the values round is the hard one.',
        },
        visual: {
          body: [
            'Draw the pipeline with the values checkpoints highlighted: the written answer, the recruiter call and the values round all test the same thing from different angles.',
          ],
          code: `application  (+ written "Why Anthropic?")       <- values
  -> recruiter call, 30 min (can reject on fit)  <- values
  -> CodeSignal: ~90 min, 1 task, ~4 levels
       pass all tests at a level -> next level unlocks
  -> hiring-manager call: project deep dive (+ code review)
  -> onsite, 4-5 x ~1 h on Google Meet:
       [coding] [coding] [system design] [VALUES] [hiring mgr]
  -> references (taken seriously) -> team match
Timeline: ~3-4 weeks; references can add weeks`,
          takeaway: 'Three separate values checkpoints, two coding rounds, references at the end.',
        },
        math: {
          body: [
            'AI policy (official candidate guidance, last updated July 10, 2025): live interviews have "no AI assistance unless we indicate otherwise"; take-homes should be completed "without Claude unless we indicate otherwise"; using AI to prepare is encouraged. Explicitly not allowed: "Using Claude to create experiences," meaning fabricated answers about things you have not done. A pilot AI-assisted interview is rumored (low confidence).',
            'Anthropic does not publish levels, so there is no public mid-level mapping; ask the recruiter how the role is scoped. Two dated, on-record changes: on January 21, 2026 the engineering blog post "Designing AI-resistant technical evaluations" by Tristan Hume said "Each new Claude model has forced us to redesign the test." On October 27, 2026 hiring manager Felix Rieseberg wrote that he stopped coding interviews for his own team; that is one team, not company-wide.',
          ],
          formula: 'Recruiter   = 30 min\nCodeSignal  = ~90 min, ~4 levels (some roles: 60 min live)\nOnsite      = 4-5 x ~1 h: 2 coding, 1 design, 1 values, 1 HM\nTimeline    = ~3-4 weeks (+ references)\nReapply     = after 12 months [official]\nAI          = none unless told [official]; prep with AI encouraged',
        },
        example: {
          body: [
            'A progressive build, as reported: level 1, implement a simple bank with deposit and withdraw; level 2, add transfers and transaction history; level 3, scheduled or conditional transactions; level 4, merging accounts or rollback. The widely circulated bank prompt means over-rehearsed answers may be noticed, so practice the skill (extensible design, a test per level) rather than memorising one solution.',
            'Another reported pattern is data-structure rebuilds: solve with the standard library first, then implement the structure yourself. Concurrency comes up across rounds, so be ready to explain locks, thread safety and races in Java or Python.',
          ],
          takeaway: 'Design so level 4 does not force a rewrite of level 1.',
        },
      },
      checks: [
        {
          id: 'co-anthropic-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Can you use Claude during an Anthropic live interview?',
          options: [
            { text: 'No, not unless they indicate otherwise', correct: true, why: 'Official guidance: "no AI assistance unless we indicate otherwise."' },
            { text: 'Yes, Anthropic encourages Claude in every round', why: 'Anthropic encourages AI for preparation, not during live interviews unless told.' },
            { text: 'Only for looking up syntax', why: 'Looking things up is allowed per the careers page, but AI assistance is not unless indicated.' },
          ],
        },
        {
          id: 'co-anthropic-loop-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which use of AI does Anthropic\'s candidate guidance explicitly rule out, even during preparation?',
          options: [
            { text: 'Using Claude to create experiences: fabricated answers about things you have not done', correct: true, why: 'Preparing with AI is encouraged, but stories must be real. That also means every bracketed detail in your scripts must come from your own memory.' },
            { text: 'Asking Claude to quiz you on concurrency', why: 'That is preparation, which is encouraged.' },
            { text: 'Reading Anthropic\'s published essays', why: 'Reading is expected; the guidance is about AI-fabricated experiences.' },
          ],
        },
        {
          id: 'co-anthropic-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You read that an Anthropic hiring manager stopped doing coding interviews. What does that mean for you?',
          options: [
            { text: 'It applies to his own team; plan for coding rounds unless your recruiter says otherwise', correct: true, why: 'Felix Rieseberg\'s October 27, 2026 post was about his team, not company-wide policy.' },
            { text: 'Anthropic no longer tests coding', why: 'Overgeneralising one manager\'s team practice. The standard loop still has two coding rounds.' },
            { text: 'Coding rounds now allow Claude', why: 'The post says nothing about allowing AI in other teams\' rounds.' },
          ],
        },
        {
          id: 'co-anthropic-loop-q4',
          kind: 'choice',
          level: 3,
          prompt: 'In the CodeSignal assessment you are at level 2 with 30 minutes left, and some level 2 tests still fail. Best move?',
          options: [
            { text: 'Make all level 2 tests pass first, because passing a level is what unlocks the next one', correct: true, why: 'Reported format: all tests at one level must pass to unlock the next. Partial work on level 3 cannot start otherwise.' },
            { text: 'Skip ahead to read level 3 and start it', why: 'Levels unlock by passing tests, so you cannot skip ahead.' },
            { text: 'Rewrite from scratch with a cleaner design', why: 'With 30 minutes left, a rewrite risks ending with nothing passing.' },
          ],
        },
        {
          id: 'co-anthropic-loop-q5',
          kind: 'multi',
          level: 2,
          prompt: 'Which are official (high-confidence) facts from Anthropic\'s careers page? Select all that apply.',
          options: [
            { text: 'Interviews are over Google Meet', correct: true, why: 'Stated on the careers page.' },
            { text: 'Looking things up is allowed in technical rounds', correct: true, why: 'Stated on the careers page.' },
            { text: 'You can reapply after 12 months', correct: true, why: 'Stated on the careers page, along with no feedback being given.' },
            { text: 'Most candidates fail the values round', why: 'That is reportedly what recruiters say (medium confidence), not an official statement.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-anthropic-values',
      title: 'Anthropic\'s seven values',
      hook: 'The values round probes how you actually decide when things are unclear; know the seven values, map real stories to them, and expect to be pushed.',
      explain: {
        story: {
          body: [
            'The values round is less "do you agree with us" and more "how do you think when it is hard." Interviewers ask about times your values were tested, times you changed your mind, and ethical dilemmas with no clean answer, then keep asking why. Candidates describe it as probing, "like therapy."',
            'Skepticism is welcome. A candidate who has read Anthropic\'s writing and disagrees with part of it, thoughtfully, comes across better than one who agrees with everything. "Hold light and shade" is literally one of the values: keep the benefits and the risks in view at the same time.',
          ],
          takeaway: 'Real stories, real reasoning, and room to disagree.',
        },
        math: {
          body: [
            'The seven values exactly as published on Anthropic\'s careers page, with how each tends to show up in questions and which of your stories fits. Bracketed items need your real details.',
          ],
          formula: '1 Act for the global good\n    "a decision where the right thing cost you or your team" -> [your story]\n2 Hold light and shade\n    "a technology you are excited and worried about" -> AI coding tools: speed vs unverified code\n3 Be good to our users\n    "you protected users at a cost" -> [your story], e.g. failing closed on output you cannot check\n4 Ignite a race to the top on safety\n    "you raised a standard beyond your team" -> shared validation in the import library, adopted by two teams\n5 Do the simple thing that works\n    "you chose the simple option" -> Tidewatch on one server with SQLite, not a hosted database\n6 Be helpful, honest, and harmless\n    "you told someone an uncomfortable truth" -> ML POC: honest about a target, not a result\n7 Put the mission first\n    "you put the goal above your own credit" -> [your story]',
          takeaway: 'Seven values; at least five already have a story from your work.',
        },
        example: {
          body: [
            'Prompt: "Tell me about a time you changed your mind." Weak: a trivial preference. Strong: a technical or ethical position you held, what evidence moved you, and what you do differently now. For example, a design you defended and later reversed after an incident [your real example].',
            'Prompt: "An agent you built could save users time but sometimes acts wrongly on their behalf. Ship it?" There is no clean answer. Show your reasoning: who is harmed and how reversibly, what safeguards (fail closed, confirmations, limits) change the picture, what you would measure, and what would make you stop. That is the same reasoning as an app that fails closed on model output it cannot validate.',
            'Remediating vulnerabilities from AI-agent scans and owning verification of agent-written code map well to "Be helpful, honest, and harmless" and to the race-to-the-top idea: you raise the bar on what AI-assisted code must pass before it ships.',
          ],
          takeaway: 'For dilemmas, reason aloud about harm, reversibility, safeguards and stopping points.',
        },
      },
      checks: [
        {
          id: 'co-anthropic-values-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which of these is one of Anthropic\'s seven published values?',
          options: [
            { text: 'Do the simple thing that works', correct: true, why: 'One of the seven, alongside Act for the global good, Hold light and shade, Be good to our users, Ignite a race to the top on safety, Be helpful, honest, and harmless, and Put the mission first.' },
            { text: 'Move fast', why: 'That is one of Meta\'s values.' },
            { text: 'Feel the AGI', why: 'That is reported as an OpenAI value.' },
          ],
        },
        {
          id: 'co-anthropic-values-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Sam explains that Tidewatch runs on one server with SQLite instead of a hosted database and a queue. Which value does this demonstrate most directly?',
          options: [
            { text: 'Do the simple thing that works', correct: true, why: 'Fewer moving parts that still meet the need. Be ready to name the cost: one server is a single point of failure.' },
            { text: 'Ignite a race to the top on safety', why: 'That value is about raising safety standards across the field, not infrastructure choices.' },
            { text: 'Put the mission first', why: 'A tooling choice is not a mission-versus-self tradeoff.' },
          ],
        },
        {
          id: 'co-anthropic-values-q3',
          kind: 'choice',
          level: 3,
          prompt: 'In the values round you give your view on AI risk, and the interviewer argues the opposite side convincingly. Best response?',
          options: [
            { text: 'Engage with the strongest part of their argument, say what it changes for you and what it does not, and explain why', correct: true, why: 'They are testing how you reason under pressure. Updating where warranted and holding where you have reasons is the signal.' },
            { text: 'Immediately agree with them', why: 'Instant agreement looks like telling them what they want to hear, which the round is designed to catch.' },
            { text: 'Repeat your original point more firmly', why: 'Not engaging with a good counterargument signals rigidity.' },
          ],
        },
        {
          id: 'co-anthropic-values-q4',
          kind: 'choice',
          level: 2,
          prompt: 'What does "Hold light and shade" ask of you in an answer?',
          options: [
            { text: 'To hold the real benefits and the real risks of something in view at the same time, without collapsing into hype or doom', correct: true, why: 'Nuance is the value. Answers that are all upside or all fear miss it.' },
            { text: 'To be cheerful in difficult situations', why: 'It is about holding two truths at once, not mood.' },
            { text: 'To keep sensitive information private', why: 'Not the meaning of this value.' },
          ],
        },
        {
          id: 'co-anthropic-values-q5',
          kind: 'choice',
          level: 2,
          prompt: 'Which of Sam’s stories best fits "Ignite a race to the top on safety"?',
          options: [
            { text: 'Building strict shared validation into the import library, so every team that adopted it checked carrier feeds the same careful way', correct: true, why: 'Sam set a higher bar and others followed. That is the race-to-the-top idea at the scale Sam has worked at.' },
            { text: 'Shipping the import library in two weeks', why: 'A speed and reuse story; it does not involve raising safety standards.' },
            { text: 'Moving from the help desk to engineering', why: 'A growth story, not a standards-raising one.' },
          ],
        },
      ],
      minutes: 20,
    },
    {
      id: 'co-anthropic-scripts',
      title: 'Your Anthropic scripts',
      hook: 'Rehearse an honest intro about working with agents, a "why Anthropic" grounded in specific readings with your own position, a values story, and your view on AI safety.',
      explain: {
        story: {
          body: [
            'Your intro should be an honest account of how you work with AI agents: what they do well, where they fail, and how you verify their output. Anthropic builds the models you use, so a candid, specific view is worth more than enthusiasm.',
            'For "why Anthropic," cite specific readings and react to them: Core Views on AI Safety (Anthropic\'s case for empirical safety research at the frontier), Machines of Loving Grace (Dario Amodei\'s essay on what powerful AI could do for the world), and The Adolescence of Technology (his January 2026 essay on the risks). Read them yourself and write down one point you agree with and one you are unsure about. Do not fake a reading you have not done.',
          ],
          takeaway: 'Be candid about agents; cite readings you have actually done and react to them.',
        },
        math: {
          body: [
            'Intro: 60 seconds, same skeleton, but the AI beat grows to about 10 seconds and includes one specific failure you have seen. "Why Anthropic": about 90 seconds, including one genuine disagreement or open question. Values story: about 2.5 minutes, then expect several layers of "why."',
          ],
          formula: 'Intro = 15 now + 15 proof + 10 path + 10 AI (honest) + 10 bridge\nWhy Anthropic = mission + specific reading + agree + open question + why you\nValues story = situation + the tension + what you did + cost + what you learned',
        },
        example: {
          body: [
            'Questions to ask the interviewer, from the research: "How does \'do the simple thing that works\' show up in code review?" "How does the safety mission change engineering tradeoffs on this team?" "What did the team change its mind about recently?"',
            'Follow-ups to expect in the values round: "Why did that matter to you?" "What would you do if your manager disagreed?" "Where would you draw the line?" "What do you think we get wrong?" Prepare an honest answer to the last one.',
          ],
          takeaway: 'Ask what they changed their mind about; prepare for "what do we get wrong?"',
        },
      },
      checks: [
        {
          id: 'co-anthropic-scripts-q1',
          kind: 'choice',
          level: 2,
          prompt: 'What is the strongest "why Anthropic" opener among these?',
          options: [
            { text: '"Reading Core Views on AI Safety, the argument I found most convincing was [point], and the part I\'m still unsure about is [question]."', correct: true, why: 'Specific reading, your own reaction and a real open question. Exactly what the research recommends.' },
            { text: '"I believe in AI safety and Anthropic is the safest AI company."', why: 'A slogan with no reasoning. The values round is designed to see past this.' },
            { text: '"I use Claude every day, so I want to work there."', why: 'Being a user is a start, but it says nothing about the mission or your view.' },
          ],
        },
        {
          id: 'co-anthropic-scripts-q2',
          kind: 'choice',
          level: 3,
          prompt: 'You have not read The Adolescence of Technology yet. An interviewer asks what you thought of it. Best answer?',
          options: [
            { text: 'Say honestly that you have not read it yet, and talk about the essays you have read', correct: true, why: 'Honesty is one of the values, and faked readings fall apart in follow-ups. Better still, read it before the loop.' },
            { text: 'Summarise what you imagine it says', why: 'Bluffing about a reading in a values round is a fast way to fail it.' },
            { text: 'Change the subject to your coding skills', why: 'Evasive. A simple honest answer is better.' },
          ],
        },
        {
          id: 'co-anthropic-scripts-q3',
          kind: 'choice',
          level: 2,
          prompt: 'In your intro, how should you describe your use of AI agents to Anthropic?',
          options: [
            { text: 'Specifically: what you use them for, a real failure you have seen, and how you verify output', correct: true, why: 'The research suggests an honest account including where agents fail. It shows judgment, not just enthusiasm.' },
            { text: 'Avoid mentioning it so they do not doubt your skills', why: 'Hiding it would be odd at the company that makes the models, and your verification habits are a strength.' },
            { text: '"AI does most of my coding now."', why: 'Without the verification part, this reads as dependence rather than skill.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-anthropic-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: software engineer at Acme Freight, Java/Spring Boot, PostgreSQL, shipment tracking',
            'Proof: import library in two weeks; 30-60% faster endpoints',
            'Path: booking API at Brightside Clinics, help desk to developer, no CS degree',
            'Honest AI: where AI tools fail for me; how I verify (tests, written invariants, review)',
            'Bridge: Anthropic builds the models I depend on and treats safety as engineering',
          ],
          model: "I'm a software engineer at Acme Freight, in Java, Spring Boot and PostgreSQL on the shipment-tracking platform. I built a reusable library for carrier feeds there in two weeks that two other teams adopted, and I've made our busiest endpoints 30 to 60 percent faster. Before that I built the booking API at Brightside Clinics, after starting out on an IT help desk; I don't have a CS degree. I use AI coding tools every day, at work and on my own side project. Honestly, they're fast, and they're confidently wrong about things they can't see. [One specific failure you've seen.] So I write the invariants down, enforce them with tests, and review every change myself. Anthropic builds the models I rely on and treats making them safe as an engineering problem, which is the part I care most about.",
          pitfalls: ['Pure enthusiasm about AI with no failure mode', 'Vague verification ("I check it")', 'Generic mission language'],
          followUps: ['Give me another example of an AI tool getting something wrong.', 'What invariants do you write down?', 'How do you decide when not to use one?'],
          draft: true,
        },
        {
          id: 'co-anthropic-scripts-r2',
          prompt: 'Why Anthropic?',
          seconds: 90,
          outline: [
            'The mission in my words, tied to my daily work with agents',
            'A specific reading and the point that convinced me: Core Views on AI Safety',
            'The upside I take seriously: Machines of Loving Grace',
            'My genuine open question or disagreement',
            'What I would bring: verification habits, simple systems, production ownership',
          ],
          model: "I work with AI tools every day, so the question of whether these systems do what we think they do isn't abstract for me; I review everything they write for me before it merges, and [a time that review caught something]. What convinced me about Anthropic was Core Views on AI Safety, especially [the point you found most convincing, for example that you can't do useful safety research without working on capable models]. Machines of Loving Grace made the upside concrete for me too, especially [the part that stuck with you]. Where I'm genuinely unsure is [your honest open question, for example whether a race to the top actually pulls other labs along, or whether it mostly speeds the race up, and how Anthropic would know which is happening]. I'd like to help with the unglamorous side: simple, well-tested systems and verification that keeps up with the models. That's the work I already do.",
          pitfalls: ['Citing an essay you have not read', 'No disagreement or open question', 'Flattery', 'Pretending to be an AI safety researcher'],
          followUps: ['What do you think we get wrong?', 'How would you tell whether the race to the top is working?', 'What did you think of The Adolescence of Technology?'],
          draft: true,
        },
        {
          id: 'co-anthropic-scripts-r3',
          prompt: 'Tell me about a time your values were tested.',
          seconds: 150,
          outline: [
            'Situation: a real moment where the easy path conflicted with what I thought was right',
            'The tension: what each option would cost, and who',
            'What I did and how I raised it',
            'The cost I accepted',
            'What I learned and would do again or differently',
          ],
          model: "[Use a real situation; do not adapt this into a story that did not happen.] One candidate from my work: at [your company or project], [the situation, for example a deadline where shipping on time meant leaving a known security issue unfixed, or a feature users wanted that could put their data at risk]. The easy path was [the easy option], and nobody would have noticed right away. But [why it mattered to you, and who could be harmed]. I [what you did, for example raised it with your lead, fixed it first and moved the date, or kept a safety check even though users complained]. It cost [the real cost: time, a missed date, user frustration]. Looking back, I'd make the same call, and what I'd do differently is [one honest refinement]. The lesson I took is [your lesson in one sentence].",
          pitfalls: ['A story where nothing was actually at stake', 'Making yourself the flawless hero', 'Fabricating or embellishing; Anthropic explicitly rules this out', 'No cost'],
          followUps: ['Why did that matter to you personally?', 'What if your manager had insisted?', 'Where is the line where you would have gone along with it?', 'Have you ever made the other call?'],
          draft: true,
        },
        {
          id: 'co-anthropic-scripts-r4',
          prompt: 'What do you think about AI safety?',
          seconds: 120,
          outline: [
            'My view in one sentence, from a practitioner\'s angle',
            'What I take seriously: capability is outpacing verification',
            'Evidence from my own work with agents and AI scans',
            'Light and shade: the upside is real too',
            'An honest uncertainty, and what I think engineers can do about it',
          ],
          model: "My view comes from using these systems every day, not from research. I think the core problem is that capability is growing faster than our ability to check what the systems are doing. I see a small version of it in my own work: an agent can write a few hundred lines in a minute, and the only reason I trust them is tests, written invariants and my own review. Scale that up to systems acting on their own and the checking has to scale too, or we're trusting things we can't verify. I also take the upside seriously; agents have let me build things alone that would have taken a team. Where I'm uncertain is [your honest uncertainty, for example how much of safety can be solved with engineering and evaluation, versus needing policy and coordination between labs]. What I think engineers like me can do is build the boring parts well: evaluation, monitoring, fail-closed defaults and honest reporting when things break.",
          pitfalls: ['Reciting talking points', 'All doom or all hype', 'Overclaiming research knowledge', 'No personal angle'],
          followUps: ['Which risk worries you most, and why?', 'Do you think frontier labs should slow down?', 'What would change your mind?'],
          draft: true,
        },
      ],
      minutes: 25,
    },
  ],
  boss: [
    {
      id: 'co-anthropic-q1',
      kind: 'choice',
      level: 3,
      prompt: 'An Anthropic take-home arrives with no mention of AI tools. What do you do?',
      options: [
        { text: 'Complete it without Claude, since the guidance says take-homes are done without Claude unless they indicate otherwise', correct: true, why: 'Official guidance: "Complete these without Claude unless we indicate otherwise." Silence means no.' },
        { text: 'Use Claude since nothing forbids it', why: 'The default is no AI. Silence does not mean permission.' },
        { text: 'Use Claude and mention it in the submission', why: 'Disclosure does not make it allowed. Ask the recruiter if unsure.' },
      ],
    },
    {
      id: 'co-anthropic-q2',
      kind: 'choice',
      level: 3,
      prompt: 'A candidate who built an automation product says this. Which value does it demonstrate most directly?',
      context: '"Users asked me to let them switch off a safety lock that pauses automation on unknown errors. I kept it on, because a paused automation is annoying but a banned account cannot be undone, and I explained the reasoning to them."',
      options: [
        { text: 'Be good to our users', correct: true, why: 'Protecting users from an irreversible harm, even against their short-term wishes, and explaining it to them.' },
        { text: 'Do the simple thing that works', why: 'The lock is simple, but the story is about protecting users.' },
        { text: 'Put the mission first', why: 'No mission-versus-self tradeoff is described.' },
      ],
    },
    {
      id: 'co-anthropic-q3',
      kind: 'multi',
      level: 2,
      prompt: 'Which belong in your Anthropic preparation? Select all that apply.',
      options: [
        { text: '4-5 deep, real stories for the values round, plus a written position on AI safety', correct: true, why: 'The values round is reportedly where most candidates fail.' },
        { text: 'Progressive, test-driven implementation practice', correct: true, why: 'The CodeSignal assessment and coding rounds build one task in levels.' },
        { text: 'Concurrency fundamentals', correct: true, why: 'Concurrency is reported across rounds.' },
        { text: 'Lining up references early', correct: true, why: 'References are taken seriously and can add weeks.' },
        { text: 'Memorising the bank solution exactly', why: 'The prompt is widely circulated and over-rehearsed answers may be noticed. Practise the skill, not one answer.' },
      ],
    },
    {
      id: 'co-anthropic-q4',
      kind: 'choice',
      level: 3,
      prompt: 'Asked "What do you think Anthropic gets wrong?", which answer is strongest?',
      options: [
        { text: 'A specific, reasoned concern drawn from their own writing, framed as a question you would want to work on', correct: true, why: 'Shows you read closely, think independently and still want to help. Skepticism is welcome in this round.' },
        { text: '"Nothing, I agree with everything."', why: 'Signalling agreement is exactly what the round is not looking for.' },
        { text: 'A broad attack on the company\'s strategy', why: 'Disagreement is welcome; contempt is not. Be specific and constructive.' },
      ],
    },
  ],
};
