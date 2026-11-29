import type { Unit } from '../../types.ts';

export const coGoogle: Unit = {
  id: 'co-google',
  track: 'companies',
  title: 'Google playbook',
  icon: 'GGL',
  blurb: 'The L4 loop (coding-heavy, hiring committee, team match), what Googleyness means in practice, and your scripts.',
  concepts: [
    {
      id: 'co-google-loop',
      title: 'The Google loop',
      hook: 'Google at L4 is mostly algorithm coding without running your code, plus one Googleyness and Leadership round, and a committee that never met you decides the hire and the level.',
      predict: {
        prompt: 'At Google, who do you think makes the final hire decision and sets your level?',
        options: ['The interviewers, by majority vote', 'The hiring manager of the team you join', 'A committee of people who did not interview you'],
        reveal: 'A hiring committee made of people who did not interview you reads the interviewers\' written feedback and decides both the hire and the level. That is why clear communication matters: your interviewer has to be able to write down exactly what you did.',
      },
      explain: {
        story: {
          body: [
            'Google\'s process is like submitting a case file to judges you never meet. Each interviewer writes a detailed report; a hiring committee reads them and decides. Your job in each round is to make your reasoning so visible that the report writes itself.',
            'For mid-level (L4, titled SWE III) candidates in 2025-2026 report: an online work-style questionnaire (the Google Hiring Assessment), a recruiter call, one 45-60 minute technical phone screen, then an onsite of 2-3 coding rounds plus one Googleyness and Leadership (G&L) round. System design usually starts at L5, so at L4 the loop is weighted heavily toward algorithms.',
            'After the committee there is team match, and the order of the two varies; team match increasingly comes first and can take months. Formats change, so confirm your loop with the recruiter.',
          ],
          takeaway: 'Make your reasoning easy to write down: a committee that never met you decides.',
        },
        visual: {
          body: [
            'Draw the pipeline and mark the in-person round. Since June 2025 Google has said at least one round is in person again, which Sundar Pichai stated on record.',
          ],
          code: `GHA (work-style questionnaire)
  -> recruiter call
  -> phone screen: 45-60 min, 1 coding problem + follow-ups
  -> onsite (at least 1 round in person):
       [coding] [coding] [coding?] [Googleyness & Leadership]
       code on Google's platform, not executed
       no system design at L4 (usually starts at L5)
  -> hiring committee (sets hire + level)  <->  team match
       (order varies; team match often first, can take months)
Timeline: 4-12 weeks, longer if team match drags`,
          takeaway: 'Coding x2-3 + G&L, then committee and team match.',
        },
        math: {
          body: [
            'Level: mid-level is L4 (SWE III). The committee can down-level to L3, and code quality plus communication are what usually decide L4 versus L3.',
            'Rubric dimensions, from long-standing Google guidance that the research could not re-fetch this session: General Cognitive Ability, Role-Related Knowledge, Leadership, Googleyness. Treat the names as medium confidence.',
            'AI policy: banned in standard rounds, with disqualification; Google\'s virtual-interview guide is quoted as "Do not use AI during the interview." The exception is a pilot reported in May 2026 by a Google spokesperson: a code comprehension round where you read, debug and optimize an existing 200-500 line codebase using Gemini, for early and mid-career roles on select US teams. Reports say leaning too heavily on the AI drew negative feedback.',
          ],
          formula: 'Phone screen  = 1 x 45-60 min\nOnsite        = 2-3 coding + 1 G&L (+ no system design at L4)\nIn person     >= 1 round (on record, June 2025)\nDecision      = hiring committee (+ level), plus team match\nTimeline      = 4-12 weeks; team match can add months\nAI            = banned; Gemini only in the code comprehension pilot',
        },
        example: {
          body: [
            'A typical coding round: one problem such as merging intervals, then "now what if the input does not fit in memory?" or "what if this runs a million times a second?" The follow-up is where L4 is separated from L3, so leave 10-15 minutes for it.',
            'Because the code is not executed, test it yourself: after writing it, pick a small input and trace each line out loud, then try an empty input and one edge case. Say the complexity before the interviewer asks.',
          ],
          takeaway: 'Solve, trace by hand, state Big-O, then handle "now scale it."',
        },
      },
      checks: [
        {
          id: 'co-google-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: 'You are interviewing for L4. Should you expect a system design round?',
          options: [
            { text: 'Usually not; system design typically starts at L5, so L4 is mostly coding plus G&L', correct: true, why: 'That is the consistent 2025-2026 report. Ask your recruiter, but spend most of your prep on algorithms.' },
            { text: 'Yes, two system design rounds are standard at every level', why: 'Not at L4. Over-preparing design at the expense of algorithms is a common misallocation.' },
            { text: 'Only if you ask for one', why: 'Candidates do not choose round types. The recruiter tells you the loop.' },
          ],
        },
        {
          id: 'co-google-loop-q2',
          kind: 'choice',
          level: 1,
          prompt: 'Who decides your level at Google?',
          options: [
            { text: 'The hiring committee, made of people who did not interview you', correct: true, why: 'The committee reads written feedback and sets hire and level. Your interviewers\' notes are the evidence.' },
            { text: 'Your recruiter', why: 'The recruiter coordinates and advocates, but does not decide level.' },
            { text: 'The team you match with', why: 'Team match places you on a team; the level comes from the committee.' },
          ],
        },
        {
          id: 'co-google-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You finish writing your solution in Google\'s interview editor. What should you do next?',
          options: [
            { text: 'Trace a small example by hand, then an edge case, then state time and space complexity', correct: true, why: 'Code is not executed, so your own walkthrough is the test. It also gives the interviewer evidence to write down.' },
            { text: 'Press run and fix whatever fails', why: 'Standard rounds do not run your code. Plan to verify by tracing.' },
            { text: 'Ask the interviewer whether it is correct', why: 'That hands verification to them. Test it yourself first.' },
          ],
        },
        {
          id: 'co-google-loop-q4',
          kind: 'choice',
          level: 2,
          prompt: 'Google\'s May 2026 pilot round allows an AI assistant. What is it?',
          options: [
            { text: 'A code comprehension round: read, debug and optimize an existing 200-500 line codebase using Gemini', correct: true, why: 'Confirmed by a Google spokesperson. It is a pilot for select US teams, and over-reliance on the AI drew negative feedback.' },
            { text: 'A replacement for all coding rounds where any AI tool is allowed', why: 'It is one pilot round with Gemini only. Standard rounds still ban AI.' },
            { text: 'A take-home project built with Gemini', why: 'It is a live round on an existing codebase, not a take-home build.' },
          ],
        },
        {
          id: 'co-google-loop-q5',
          kind: 'choice',
          level: 3,
          prompt: 'Your interviews went well, but six weeks later you are still in team match. What is the best read?',
          options: [
            { text: 'Normal: team match can take months; keep in touch with the recruiter and take matching calls seriously', correct: true, why: 'Long team match is commonly reported. Treat matching calls as two-way interviews.' },
            { text: 'You were silently rejected', why: 'Rejections are communicated. A long team match is a known pattern, not a no.' },
            { text: 'You should reapply to restart the process faster', why: 'Restarting throws away your passed loop. Ask the recruiter about open teams instead.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-google-values',
      title: 'Googleyness and Leadership',
      hook: 'Google has no published list like Amazon\'s, so the G&L round tests a reported set of traits, led by thriving in ambiguity, plus a technical conversation about your past work.',
      explain: {
        story: {
          body: [
            'Googleyness is less a checklist than a question: would this person make the team better when things are unclear? The reported attributes are thriving in ambiguity, valuing feedback, challenging the status quo, user focus, doing the right thing and caring about the team. These come from third-party guides and candidate reports, not an official page.',
            'Google\'s own touchstone is "Focus on the user and all else will follow," from its "Ten things we know to be true." Reports from 2025-2026 also say the G&L round now includes a technical design conversation about something you built, so prepare to explain one project\'s architecture and tradeoffs, not only behavioral stories.',
          ],
          takeaway: 'G&L = ambiguity, feedback, user focus and team, plus a design talk about your own work.',
        },
        math: {
          body: [
            'Six reported Googleyness attributes, and the story that fits each best, shown with Sam’s stories. Bracketed details are things to fill in from memory before the interview.',
          ],
          formula: 'Thriving in ambiguity     -> ML POC targeting half the false delay alerts\nValuing feedback          -> [a code review or design review that changed your approach]\nChallenging status quo    -> one reusable import library instead of an importer per carrier\nUser focus                -> dispatchers waiting at shift start -> 30-60% faster API\nDoing the right thing     -> telling a friend plainly why their site went unmonitored\nCaring about the team     -> pairing with the teams that adopted the library',
          takeaway: 'One story per attribute, each with your specific action.',
        },
        example: {
          body: [
            'Prompt: "Tell me about a time you received critical feedback." Weak answer: "My manager said I should communicate more, so I did." Strong answer names the specific feedback, what you thought at first, what you changed, and evidence the change worked, such as a review that went faster next time.',
            'Prompt: "Walk me through the design of something you built." Sam would choose the import library or Tidewatch. Draw the main components, name one tradeoff made deliberately (for Tidewatch, SQLite on one server instead of a hosted database), and say what you would change at 10x.',
          ],
          takeaway: 'Specific feedback, specific change, evidence; and one design you can draw.',
        },
      },
      checks: [
        {
          id: 'co-google-values-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Does Google publish an official list of principles like Amazon\'s 16 Leadership Principles?',
          options: [
            { text: 'No. Googleyness attributes come from guides and candidate reports; the official touchstone is "Focus on the user and all else will follow"', correct: true, why: 'Correct, and it is why you should describe them as reported traits rather than quoting a list.' },
            { text: 'Yes, 10 official Googleyness principles', why: '"Ten things we know to be true" is a corporate philosophy page, not an interview rubric of Googleyness traits.' },
            { text: 'Yes, the same 16 as Amazon', why: 'The LPs are Amazon-specific.' },
          ],
        },
        {
          id: 'co-google-values-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A candidate says: "The requirements only said cut false alerts. I wrote down three definitions of a false positive, picked one with the analysts, and built the first test set around it." Which attribute does this show most?',
          options: [
            { text: 'Thriving in ambiguity', correct: true, why: 'Turning a vague goal into a concrete definition and a first step is exactly what ambiguity questions look for.' },
            { text: 'Caring about the team', why: 'Working with the analysts helps, but the core signal is structuring an unclear problem.' },
            { text: 'Challenging the status quo', why: 'Nothing existing is being challenged; the work is defining something new.' },
          ],
        },
        {
          id: 'co-google-values-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Reports say the G&L round now includes a technical design conversation. What should you prepare?',
          options: [
            { text: 'One project you can draw end to end, with a deliberate tradeoff and what you would change at scale', correct: true, why: 'The conversation is about your own past work. A project you built yourself gives you real tradeoffs to discuss.' },
            { text: 'A memorised design for a URL shortener', why: 'That is a generic system design prompt. The G&L conversation is about something you actually built.' },
            { text: 'Nothing; G&L is purely behavioral', why: 'Medium-confidence reports say that changed. Preparing one design costs little.' },
          ],
        },
        {
          id: 'co-google-values-q4',
          kind: 'multi',
          level: 3,
          prompt: 'Which make a "time you received critical feedback" answer strong? Select all that apply.',
          options: [
            { text: 'Quoting the specific feedback', correct: true, why: 'Specific feedback shows you actually heard it.' },
            { text: 'Admitting your first reaction honestly, then what changed your mind', correct: true, why: 'Shows real reflection rather than a polished non-answer.' },
            { text: 'Evidence the change stuck', correct: true, why: 'The result proves you acted on the feedback, not just accepted it.' },
            { text: 'Explaining why the feedback was mostly unfair', why: 'It signals defensiveness, the opposite of valuing feedback.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-google-scripts',
      title: 'Your Google scripts',
      hook: 'Rehearse an intro that shows structured thinking, a concrete "why Google," and a G&L ambiguity story.',
      explain: {
        story: {
          body: [
            'Google interviewers write up how you think. So your intro should lead with a hard problem you reasoned through, such as finding why a query was slow, more than with a list of technologies.',
            'Your "why Google" needs a product you use and can talk about concretely, plus a reason tied to engineering culture: code review, testing, and design docs. Generic answers about scale or prestige blend in with everyone else\'s.',
          ],
          takeaway: 'Lead with reasoning; name a real product.',
        },
        math: {
          body: [
            'Intro: now (15 s), proof (20 s), path (10 s), AI and verification (5 s), bridge (10 s). G&L story: about 2 minutes, then follow-ups.',
            'In a 45-minute coding round, a rough budget: 5 minutes clarifying, 5 explaining the approach and complexity, 20 writing code, 5 tracing tests, 10 for the follow-up. Practice with a timer.',
          ],
          formula: 'Intro = 15 + 20 + 10 + 5 + 10 = 60 s\nCoding (45 min) = 5 clarify + 5 approach + 20 code + 5 trace + 10 follow-up',
        },
        example: {
          body: [
            'Questions to ask the interviewer, from the research: "How does the team balance launches against technical debt?" "What does a strong L4 do in their first 6 months?" "How are design docs reviewed here?" "How is the team using Gemini in its own workflow?"',
            'Ask one that ties to something they said earlier in the interview. A question that follows up on the interviewer\'s own answer is more memorable than any prepared line.',
          ],
          takeaway: 'Ask about design docs, L4 expectations or how they use Gemini.',
        },
      },
      checks: [
        {
          id: 'co-google-scripts-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which "why Google" opener is strongest?',
          options: [
            { text: '"I use [product] every day, and I\'d like to work on the engineering behind it. Google\'s code review and design-doc culture is how I want to grow."', correct: true, why: 'Specific product plus a reason tied to how engineers work. Fill in the product honestly.' },
            { text: '"Google is the best tech company in the world."', why: 'Flattery with no substance. It tells them nothing about you.' },
            { text: '"I want the Google name on my resume."', why: 'Honest maybe, but it signals the brand matters more than the work.' },
          ],
        },
        {
          id: 'co-google-scripts-q2',
          kind: 'choice',
          level: 2,
          prompt: 'In your ambiguity story the ML POC is still in progress and has not hit the 80% target yet. How do you handle the result?',
          options: [
            { text: 'Say it is a target, give the honest current status, and explain what you learned so far', correct: true, why: 'The resume says "targeting." Claiming you hit 80% would be an invented result, and follow-ups would expose it.' },
            { text: 'Say it achieved 80%', why: 'That would be a false claim. Ambiguity stories can end with progress and lessons rather than a final number.' },
            { text: 'Pick a different story because it has no ending', why: 'Unfinished work handled well is a fine ambiguity story. Just be honest about status.' },
          ],
        },
        {
          id: 'co-google-scripts-q3',
          kind: 'choice',
          level: 2,
          prompt: 'The interviewer asks "What would you do differently?" after your ambiguity story. Best response?',
          options: [
            { text: 'Name one concrete change, such as agreeing the definition of success in writing earlier', correct: true, why: 'Specific reflection shows you value feedback and learn, two Googleyness traits.' },
            { text: '"Nothing, it went well."', why: 'Sounds closed to learning. There is always something you would refine.' },
            { text: 'List five things you would change', why: 'Too many and it sounds like the project went badly. One or two specific ones is better.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-google-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: software engineer at Acme Freight, Java/Spring Boot and PostgreSQL, shipment tracking',
            'Proof: a problem I reasoned through, the API work, 30-60% faster, root cause found by measuring',
            'Path: booking API at Brightside Clinics, help desk to developer, no CS degree, self-taught and fast',
            'How I work: measure first, own what I ship',
            'Bridge: Google code review, testing and design-doc culture, and [product]',
          ],
          model: "I'm a software engineer at Acme Freight on the shipment-tracking platform, working in Java, Spring Boot and PostgreSQL. A lot of my best work there has been figuring out why something is slow. Instead of guessing, I measure, read the query plans, find the real cause, and fix that; across our busiest endpoints that's given 30 to 60 percent improvements. I also built a reusable library for carrier feeds in two weeks that two other teams adopted. Before that I built the booking API at Brightside Clinics, and before that I was on an IT help desk, which is how I got into engineering. I don't have a CS degree, so I've learned by building, and I've put real work into algorithms. I'm drawn to Google because of its review and design-doc culture, and because I use [product] every day.",
          pitfalls: ['Reading the resume line by line', 'No reasoning shown, only results', 'Skipping the bridge'],
          followUps: ['What did the execution plan show?', 'How do you verify AI-written code?', 'What are you working on in algorithms?'],
          draft: true,
        },
        {
          id: 'co-google-scripts-r2',
          prompt: 'Why Google?',
          seconds: 60,
          outline: [
            'A product I use daily, named concretely: [product]',
            'Engineering rigor: code review, testing, design docs',
            'Scale: problems where Big-O stops being theory',
            'AI: Google is piloting AI-fluency interviews and builds Gemini; I want to learn how a large org uses AI well',
            'What I would bring: practical backend experience and ownership',
          ],
          model: "I use [product] every day, and [one specific thing you notice or admire about it]. I'd like to work on systems like that. Beyond the product, I want to grow in Google's engineering culture: careful code review, real testing, and design docs that get argued over before anything is built. My background is practical backend work, and at Google's scale the algorithms I've been studying stop being theory. I'm also interested in how Google is bringing AI into engineering work, and how a company this size verifies what those tools produce. I'd bring ownership and fast learning, and I'd get the most growth from that environment.",
          pitfalls: ['No specific product', 'Talking only about perks', 'Overclaiming knowledge of internal tools'],
          followUps: ['What would you change about [product]?', 'Which team interests you most?'],
          draft: true,
        },
        {
          id: 'co-google-scripts-r3',
          prompt: 'Tell me about a time you had to handle ambiguity.',
          seconds: 150,
          outline: [
            'Situation: ML proof of concept to cut false delay alerts, goal of half as many, little definition beyond that',
            'What was unclear: what counts as a real delay, which data, who decides',
            'How I structured it: wrote down assumptions, agreed a definition with [stakeholders], picked a small first slice',
            'What I built first and how I measured it',
            'Honest status and what I learned',
          ],
          model: "At Acme Freight our platform flags shipments as delayed, and most flags turn out to be fine. I started a machine-learning proof of concept with a goal of cutting false delay alerts in half, but almost nothing else was defined: nobody had agreed what counts as a real delay, or which outcome to train on. I didn't wait for perfect answers. I wrote down my assumptions, took them to two dispatch leads to agree a working definition, and picked a small first slice: the three carriers with the most alerts. Then I built a simple rule as the baseline and a model, and measured both in a back test on three months of shipments. Right now it's a proof of concept, not in production; it flagged about 40 percent fewer false delays without missing more real ones. The main thing I learned is that with an ambiguous goal, the first deliverable is a definition everyone agrees on; the model comes second.",
          pitfalls: ['Claiming the 80% was reached', 'Waiting for clarity instead of acting', 'Too much ML jargon, not enough of your decisions'],
          followUps: ['How did you pick the baseline?', 'What would make you stop the project?', 'Who disagreed with your definition?'],
          draft: true,
        },
      ],
      minutes: 20,
    },
  ],
  boss: [
    {
      id: 'co-google-q1',
      kind: 'choice',
      level: 3,
      prompt: 'Which prep plan best matches the Google L4 loop for you?',
      options: [
        { text: 'Mostly algorithms (graphs, DP, complexity) solved aloud without running code, plus G&L stories and one past-work design', correct: true, why: 'L4 is 2-3 coding rounds and G&L. Algorithms are your largest gap and the biggest weight.' },
        { text: 'Mostly system design, since that decides seniority', why: 'System design usually starts at L5. At L4 coding decides the outcome.' },
        { text: 'Mostly AI-assisted practice, since Google now allows Gemini', why: 'Gemini is allowed only in a pilot round. Standard rounds ban AI.' },
      ],
    },
    {
      id: 'co-google-q2',
      kind: 'choice',
      level: 2,
      prompt: 'In the code comprehension pilot, what kind of AI use is likely to score best?',
      options: [
        { text: 'Read the code yourself first, use Gemini for targeted questions, and verify its suggestions before applying them', correct: true, why: 'Reports say heavy reliance on the AI drew negative feedback. Showing your own understanding and verification is the point.' },
        { text: 'Ask Gemini to fix everything and accept its patch', why: 'That shows dependence, not comprehension, and over-reliance was reported negatively.' },
        { text: 'Refuse to use Gemini at all', why: 'The round evaluates AI fluency. Not using the tool skips part of what is measured.' },
      ],
    },
    {
      id: 'co-google-q3',
      kind: 'multi',
      level: 2,
      prompt: 'Which statements about Google are high-confidence (official or on record)? Select all that apply.',
      options: [
        { text: 'At least one interview round is in person again', correct: true, why: 'Sundar Pichai said this on record in June 2025.' },
        { text: 'A Gemini code comprehension round is being piloted for select US teams', correct: true, why: 'A Google spokesperson confirmed the pilot to Business Insider in May 2026.' },
        { text: 'Exactly six official Googleyness attributes are published', why: 'The attribute list comes from guides and candidate reports, medium confidence.' },
      ],
    },
    {
      id: 'co-google-q4',
      kind: 'choice',
      level: 3,
      prompt: 'You solved the problem with 5 minutes left and the interviewer asks "what if the input is 100 times larger and arrives as a stream?" Best move?',
      options: [
        { text: 'Say which part of your solution breaks (memory, a full sort), propose a streaming or incremental approach, and state its complexity', correct: true, why: 'The "now scale it" follow-up separates L4 from L3. Diagnose, propose, quantify.' },
        { text: 'Say it would still work because computers are fast', why: 'That ignores the question. They want you to find the limit.' },
        { text: 'Start rewriting the whole solution in code', why: 'With 5 minutes left, a clear verbal design with complexity is the better use of time.' },
      ],
    },
  ],
};
