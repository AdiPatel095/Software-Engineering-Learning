import type { Unit } from '../../types.ts';

export const craft: Unit = {
  id: 'bh-craft',
  title: 'The behavioral craft',
  track: 'behavioral',
  icon: 'ST',
  blurb: "How behavioral rounds are scored, how to shape a story so it scores, and how to survive the follow-ups.",
  concepts: [
    {
      id: 'bh-scoring',
      title: 'How behavioral rounds are scored',
      hook: "The interviewer is filling in a rubric with evidence from your stories, so specific, quotable detail is what earns the rating.",
      predict: {
        prompt: 'After a behavioral interview, what does the interviewer usually hand to the debrief or hiring committee?',
        options: ['A gut-feel thumbs up or down', 'Written notes with evidence mapped to specific competencies, plus a rating', 'A recording of the interview'],
        reveal: "At most large tech companies it is written notes plus a rating per competency. The people who make the final call often never met you, so they decide from what the interviewer wrote down. If you were vague, there is nothing to write.",
      },
      explain: {
        story: {
          body: [
            "Picture the interviewer as a court reporter, not a judge. They have a form with boxes like ownership, dealing with ambiguity and conflict, and they are trying to fill each box with things you actually said.",
            "Later they defend a rating to a debrief or a hiring committee. “Seemed sharp” does not survive that room. “Measured the slow endpoints first, found the SQL was the bottleneck, and cut response times 30 to 60 percent” does.",
            "So the goal is not to be likeable. It is to hand the interviewer evidence they can quote: what you did, why, and what changed because of it.",
          ],
          takeaway: 'Give the interviewer sentences they can copy into their notes.',
        },
        visual: {
          body: [
            "This is roughly the sheet the interviewer fills in. Each row is a competency they were asked to cover. Empty evidence cells are what sink candidates, far more often than a weak cell.",
          ],
          code: `Competency        | Evidence (what they said)            | Rating
------------------+--------------------------------------+-------
Ownership         | "I proposed one shared framework..." | Hire
Dive deep         | "I pulled the execution plans..."    | Strong
Ambiguity         | (answer stayed vague, all "we")      | ???
Conflict          | (no real disagreement described)     | No hire
------------------+--------------------------------------+-------
Overall: one empty or weak row can outweigh two good ones`,
          takeaway: 'Vague answers leave cells empty, and empty cells read as no signal.',
        },
        math: {
          body: [
            "Exact rubrics are not public and differ by company, but the common shape is a short scale per competency, often four points from strong no hire to strong hire, plus written justification.",
            "Amazon: every interviewer in the loop is typically assigned two or three Leadership Principles and asks about them, and a Bar Raiser from outside the team sits in the loop. Google: a Googleyness and Leadership round, with written feedback reviewed by a hiring committee; 2026 candidate reports say it now includes a past-project design discussion. Meta: a dedicated behavioral round that candidate reports say also informs the level you are offered. Anthropic: a hiring-manager behavioral round plus a Culture round on values and mission.",
            "Level matters. For mid-level (Google L4, Meta E4, Amazon SDE II) interviewers look for ownership of a feature or project end to end, handling ambiguity inside it, influencing peers, and learning from mistakes. Senior levels expect cross-team scope and setting direction.",
          ],
          formula: 'Signal per answer = what YOU did + why + measurable or concrete result\nScope expected at mid-level = own a project end to end, influence peers',
          takeaway: 'Formats change every 6-12 months; verify per company with your recruiter.',
        },
        example: {
          body: [
            "Question: “Tell me about a time you improved something nobody asked you to.” Answer A: “We had some slow pages, so we looked into it and made them faster, and the team was happy.” The interviewer can write almost nothing: no actor, no method, no result.",
            "Answer B: “Some of our shipment-tracking endpoints were slow. I measured each endpoint and the SQL behind it, found most of the time was in a few queries, fixed those, and response times dropped 30 to 60 percent depending on the endpoint.” Now the ownership, dive-deep and results cells all have evidence.",
          ],
          takeaway: 'Same event, very different notes.',
        },
      },
      checks: [
        {
          id: 'bh-scoring-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the interviewer mainly doing while you tell a behavioral story?',
          options: [
            { text: 'Collecting evidence for specific competencies they will have to justify in writing', correct: true, why: 'Yes. Ratings are defended later from notes, so they listen for concrete actions and results they can quote.' },
            { text: 'Deciding whether they would enjoy working with you', why: 'Rapport helps, but structured interviews are designed to reduce gut feel. They need written evidence per competency.' },
            { text: 'Checking that you use the word STAR', why: 'Nobody scores the framework name. They score the content the structure helps you deliver.' },
          ],
        },
        {
          id: 'bh-scoring-q2',
          kind: 'choice',
          level: 2,
          prompt: 'An Amazon interviewer keeps asking “and what did you personally do?” Why?',
          options: [
            { text: 'Your answer said “we” so often that they cannot attribute any action to you', correct: true, why: 'Right. They rate you, not your team. “We” leaves the evidence cell empty, so they probe until they get “I”.' },
            { text: 'They think you are lying', why: 'Usually not. It is a standard probe when the individual contribution is unclear.' },
            { text: 'Amazon dislikes teamwork', why: 'Amazon values collaboration, but the rating is about your behavior inside the team.' },
          ],
        },
        {
          id: 'bh-scoring-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You are interviewing for a mid-level role (Google L4 / Meta E4). Which story best matches the scope interviewers expect?',
          options: [
            { text: 'You owned a reusable framework from idea to approval to adoption by other teams', correct: true, why: 'Owning a piece of work end to end and influencing others to adopt it is solid mid-level scope, with a hint of more.' },
            { text: 'You fixed a typo in a config file your lead pointed out', why: 'Too small. It shows you can follow instructions, not ownership or judgment.' },
            { text: 'You set the three-year technical strategy for the whole organization', why: 'That is staff-level scope. Claiming it at two years of experience invites skeptical follow-ups.' },
          ],
        },
        {
          id: 'bh-scoring-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Two minutes into your answer, still describing the project background, the interviewer says “Let’s move on to another question.” What most likely happened in their notes?',
          options: [
            { text: 'They ran out of time budget for that competency and got little evidence, so that cell is weak or empty', correct: true, why: 'Interviewers have several competencies to cover in 45 minutes. Long setup spends your time on context they cannot score.' },
            { text: 'They already had enough and rated you strong', why: 'Possible but unlikely after pure background. Setup carries almost no scoring signal.' },
            { text: 'Nothing, moving on is random', why: 'Moving on mid-story is usually time management, and it costs you that evidence.' },
          ],
        },
      ],
      minutes: 12,
    },
    {
      id: 'bh-star',
      title: 'STAR with SAIL emphasis',
      hook: "Use STAR's shape, but spend your time where the points are: your actions, your results and one learning.",
      predict: {
        prompt: 'In a two-minute story, how long should the Situation and Task take?',
        options: ['About a minute, so they understand the context', 'About 15 to 20 seconds', 'Skip it entirely'],
        reveal: "About 15 to 20 seconds, roughly 15 percent. Setup is the most common place candidates lose time, and it earns almost nothing on the rubric.",
      },
      explain: {
        story: {
          body: [
            "Think of a movie trailer. Nobody spends half the trailer on the opening credits. You get one shot of the world, the problem, and then the action.",
            "STAR (Situation, Task, Action, Result) is the shape every tech interviewer recognizes, and Amazon names it on its own prep page. SAIL (Situation, Action, Impact, Learning) is less known but fixes STAR's two bad habits: bloated setup and no learning. So use STAR's shape with SAIL's emphasis.",
            "The action section is the movie. It is where you say what you did, in “I”, with the reasoning behind each choice. Then land the result with a number or a concrete outcome, and finish with one sentence on what you would do the same or differently next time.",
          ],
          takeaway: 'Short setup, long action in “I”, a real result, one learning.',
        },
        math: {
          body: [
            "Time budget for a 120 to 150 second story. Situation plus Task about 15 percent. Action 60 to 70 percent. Result about 15 percent. Learning one sentence.",
            "Rules for the action: first person singular, two to four distinct steps, and the why behind at least one decision. Rules for the result: a measured number if one exists, otherwise a concrete observable outcome such as adoption, an incident that did not recur, or a deadline met. Never invent or round a number up.",
          ],
          formula: 'For a 150 s story:\n  Situation + Task  ~20 s  (15%)\n  Action            ~90 s  (60-70%)\n  Result            ~25 s  (15%)\n  Learning          ~10 s  (one sentence)',
          takeaway: 'If your setup passes 25 seconds, cut it.',
        },
        visual: {
          body: [
            "Draw the story as a bar split by time. Most weak answers look like the first bar. Strong ones look like the second.",
          ],
          code: `Weak:   [SSSSSSSSSSSSSSSSSS|TTTT|AAAAAA|R]       no learning
Strong: [SS|T|AAAAAAAAAAAAAAAAAAAAAAA|RRRR|L]

S = situation  T = task  A = action ("I")  R = result  L = learning`,
          takeaway: 'The action block should be the widest part of the bar.',
        },
        example: {
          body: [
            "Before: “So at Acme Freight we have this shipment-tracking platform, and it flags late shipments, and there are a lot of teams involved, and the architecture is React on the front, then Spring Boot, then PostgreSQL, and some pages were slow, so we worked on it and things got faster.” That is almost all setup and the result is vague.",
            "After: “Some of our tracking endpoints were slow, and dispatchers waited on them at every shift start. I took it on. I measured each endpoint and the SQL behind it, which showed most of the time was in a handful of queries. I fixed those one at a time and checked each change against the same measurements. Response times dropped 30 to 60 percent depending on the endpoint. Now I always capture a baseline before touching performance.” Same facts, but the points are in the right place.",
          ],
          takeaway: 'Move words out of the setup and into the actions.',
        },
      },
      checks: [
        {
          id: 'bh-star-q1',
          kind: 'choice',
          level: 1,
          prompt: 'In the recommended STAR-with-SAIL-emphasis shape, which part should take most of the time?',
          options: [
            { text: 'Action, described in first person', correct: true, why: 'Yes, 60 to 70 percent. It is where the interviewer finds evidence of your judgment and skills.' },
            { text: 'Situation, so the interviewer understands the domain', why: 'The most-cited STAR mistake is overlong setup. One or two sentences of context is enough.' },
            { text: 'Learning, to show reflection', why: 'Learning matters, but one sentence is the right size. A long moral sounds rehearsed.' },
          ],
        },
        {
          id: 'bh-star-q2',
          kind: 'multi',
          level: 2,
          prompt: "What's wrong with this STAR answer? Select all that apply.",
          context: `Q: Tell me about a time you delivered something under time pressure.

A: "Our team had to add a lot of new carriers, and there were
a lot of feeds involved, and leadership wanted it done fast.
We worked really hard and built a library, and we got it done.
Everyone was happy with it."`,
          options: [
            { text: 'It uses “we” throughout, so no action is attributable to the candidate', correct: true, why: 'Right. The interviewer cannot tell what you did versus the team.' },
            { text: 'The result is vague: “got it done” and “everyone was happy” are not outcomes', correct: true, why: 'Right. A stronger result names what changed: built in two weeks, adopted by two other teams.' },
            { text: 'There is no learning', correct: true, why: 'Right. One sentence on what you would repeat or change completes the story.' },
            { text: 'It mentions carrier feeds, which is too technical for a behavioral round', why: 'Technical detail is fine and often helps. The problem is missing actions and results, not the topic.' },
          ],
        },
        {
          id: 'bh-star-q3',
          kind: 'choice',
          level: 2,
          prompt: "Your story has no hard metric: you never measured the time it saved. What's the best way to state the result?",
          options: [
            { text: 'Give a concrete observable outcome, such as other teams adopting it, and say plainly that you did not measure time saved', correct: true, why: 'Concrete outcomes are real evidence, and honesty about what you measured holds up under follow-ups.' },
            { text: 'Estimate a round number like “saved 40 percent of effort” to sound quantified', why: 'An invented number collapses the moment the interviewer asks how you measured it, and it is dishonest.' },
            { text: 'Skip the result and move to the learning', why: 'A story without a result reads as unfinished. Give whatever concrete outcome is true.' },
          ],
        },
        {
          id: 'bh-star-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Which learning sentence is strongest?',
          options: [
            { text: '“Now I capture a baseline before any performance change, so the result is a number instead of a feeling.”', correct: true, why: 'Specific and behavioral: it names a habit you changed and why. Interviewers can believe and quote it.' },
            { text: '“I learned that communication is really important.”', why: 'Generic. Every candidate says this, and it does not show anything changed.' },
            { text: '“I learned that I am a strong engineer.”', why: 'That is self-praise, not learning, and it reads as arrogant.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-star-r1',
          prompt: 'Drill: set up a story like Sam’s import library in under 20 seconds. Situation and task only, then stop at “So I...”.',
          seconds: 20,
          outline: ['One sentence of context: team, app, stack', 'The problem or opportunity in one sentence', 'Your role or task', 'Stop and hand off to the action with “So I...”'],
          model: "At Acme Freight I work on the shipment-tracking platform in Java and Spring Boot. Every new carrier meant a team writing a new importer for its tracking feed, and the third one was mostly the same code again. I wanted to stop that work being repeated. So I...",
          pitfalls: ['Explaining the whole architecture before the problem', 'Listing every team involved', 'Starting with company history'],
          draft: true,
        },
      ],
      minutes: 14,
    },
    {
      id: 'bh-bank',
      title: 'Building your story bank',
      hook: "Eight to ten well-rehearsed stories, each tagged to several categories, can cover almost any behavioral question.",
      explain: {
        story: {
          body: [
            "A good cook does mise en place: everything chopped and ready before service. You should not be inventing stories in the room. You should be picking from a prepared set and adapting the emphasis to the question.",
            "Each story is a card: the headline, the facts and numbers you must know cold, and the categories it can answer. One rich story, like building a framework other teams adopted, can answer initiative, influence and delivering results, depending on which part you stress.",
          ],
          takeaway: 'Prepare stories, not answers. Pick and flex in the room.',
        },
        visual: {
          body: [
            "Draw a grid: your stories down the side, the common categories across the top. Mark the strong fits. The empty columns are your homework. In Sam’s grid below, failure and conflict are the thin columns, and the next units deal with them directly.",
          ],
          code: `                      Impact Own Influ Ambig Deep Learn Cust Fail Confl
Carrier-import library  X     X    X                                  ?
Tracking API 30-60%     X     X               X          X
Delay-alert ML POC            X         X          X     X
Booking API contracts   X          X                     X         X
Help desk to developer                              X    X
Tidewatch disk outage         X         X     X                X`,
          takeaway: 'Thin columns (failure, conflict) are where to dig next.',
        },
        math: {
          body: [
            "Size: prep sources recommend 6 to 8 stories per loop (Simplify) and 8 to 10 for Amazon (Aced), flexed across the Leadership Principles. Aim for each story to fit at least three categories.",
            "Each card holds: a one-line headline; one sentence of situation; two to four actions in “I”; the result with its exact number or concrete outcome; one learning; the categories and Amazon LPs it fits; and the facts a follow-up will test.",
            "Many guides advise against telling the same story to two interviewers in one loop, because each one needs fresh evidence and they compare notes in the debrief. Inside one interview, reusing a story for a second question is fine if you stress a different part and say so.",
          ],
          formula: 'Bank = 8-10 stories\nEach story -> 3+ categories\nEach card = headline | situation | actions (I) | result | learning | tags | cold facts',
        },
        example: {
          body: [
            "Card for the performance story. Headline: made slow tracking endpoints 30 to 60 percent faster. Actions: measured each endpoint and its SQL, found the bottleneck, fixed one cause at a time, verified against the same measurements. Result: 30 to 60 percent depending on endpoint. Learning: baseline first.",
            "Tags: Dive Deep, Insist on the Highest Standards, Customer Obsession, “a time you used data to decide”. Cold facts to memorize: which endpoints, the before and after numbers for the best one, and what exactly 30 to 60 percent measures.",
          ],
          takeaway: 'A card is short enough to review in one minute before an interview.',
        },
      },
      checks: [
        {
          id: 'bh-bank-q1',
          kind: 'choice',
          level: 1,
          prompt: 'How many stories should a full story bank for an Amazon loop hold?',
          options: [
            { text: 'About 8 to 10, each tagged to several categories', correct: true, why: 'That covers the common LPs across four or five interviewers without repeating yourself.' },
            { text: 'One great story you can adapt to anything', why: 'One story stretched to fit everything is a listed pitfall. It also forces repeats across interviewers.' },
            { text: 'One per Leadership Principle, so 16', why: 'Not necessary. Most stories fit several LPs, and 16 shallow stories are harder to keep fresh than 9 deep ones.' },
          ],
        },
        {
          id: 'bh-bank-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Looking at Sam’s story grid, which category is the biggest gap to work on?',
          options: [
            { text: 'Failure and conflict', correct: true, why: 'Right. Each has one story at most. More have to be mined from real friction, not invented.' },
            { text: 'Ownership', why: 'Ownership is well covered: the library, the performance work, the ML proof of concept and Tidewatch all show it.' },
            { text: 'Learning fast', why: 'The help-desk move and the ML proof of concept cover it.' },
          ],
        },
        {
          id: 'bh-bank-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Your second Amazon interviewer asks an ownership question, and your best ownership story is the one you already told the first interviewer. What do you do?',
          options: [
            { text: 'Use a different story from your bank that also shows ownership', correct: true, why: 'Interviewers compare notes. A fresh story gives the debrief new evidence instead of the same data twice.' },
            { text: 'Tell the same story word for word, since this interviewer has not heard it', why: 'It may come up in the debrief, and it suggests a thin bank. Use another story.' },
            { text: 'Say you already answered that with the previous interviewer', why: 'Each interviewer needs their own evidence. Pointing back to another round gives them nothing.' },
          ],
        },
        {
          id: 'bh-bank-q4',
          kind: 'choice',
          level: 3,
          prompt: 'What belongs on a story card besides the STAR beats?',
          options: [
            { text: 'The exact facts a follow-up will test, like real numbers and what you personally built', correct: true, why: 'Follow-ups probe the details. Knowing them cold is what makes the story credible.' },
            { text: 'A memorized word-for-word script', why: 'Memorized delivery sounds robotic, a listed pitfall. Memorize beats and facts, not sentences.' },
            { text: 'Backup numbers to use if the real ones sound too small', why: 'Never. Honest small numbers beat inflated ones that collapse under one follow-up.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-bank-r1',
          prompt: 'Drill: give a one-sentence headline for three different stories you could use for “Tell me about a time you took ownership.”',
          seconds: 45,
          outline: ['Three distinct stories, not three angles on one', 'Each headline names what you did', 'Each includes its result or outcome', 'Under 15 seconds each'],
          model: "One: I proposed and built a reusable library for importing carrier feeds in about two weeks, got approval to make it shared, and two other teams adopted it. Two: I made the slowest tracking endpoints 30 to 60 percent faster by measuring first and fixing one cause at a time. Three: I built and run Tidewatch, a small uptime monitor, end to end, and when its disk filled overnight and checks stopped silently, I fixed it with log rotation, a disk alert and a second monitor.",
          pitfalls: ['Giving three angles on the same project', 'Headlines with no outcome', 'Telling the full story instead of the headline'],
          draft: true,
        },
      ],
      minutes: 15,
    },
    {
      id: 'bh-pitfalls',
      title: 'The pitfalls that cost the most points',
      hook: 'Most lost points come from a handful of repeat mistakes, and each one has a simple fix.',
      explain: {
        story: {
          body: [
            "Interviewers hear the same failure modes all day: the story that is all background, the “we” that hides the candidate, the flawless hero who never made a mistake. When they hear one, they stop collecting evidence and start probing, and you spend your time repairing instead of scoring.",
            "The good news is that these are habits, not talent. Practicing out loud with a timer, and listening back for “we” and for setup length, fixes most of them within a week.",
          ],
          takeaway: 'Most lost points are habits you can fix by rehearsing out loud.',
        },
        math: {
          body: [
            "The ten most-cited pitfalls, with the fix for each. The first three are the most common.",
          ],
          formula: ' 1. Setup is 70% of the answer       -> cap it at ~20 s\n 2. "We" with no personal action      -> say "I", credit others by role\n 3. No numbers                        -> real metric or concrete outcome\n 4. Flawless-hero stories             -> include what went wrong\n 5. Badmouthing others, solo heroics  -> describe views fairly\n 6. Memorized, robotic delivery       -> memorize beats, not words\n 7. One story stretched to everything -> 8-10 story bank\n 8. Not tailored to company values    -> map stories to LPs, etc.\n 9. Cannot go deeper when drilled     -> know 3 layers under each claim\n10. Canned "AI safety matters" (labs) -> give your own reasoning',
          takeaway: 'Setup, “we”, and no numbers: fix these three first.',
        },
        example: {
          body: [
            "Flawless hero: “I built the framework, everyone loved it, it was adopted everywhere, there were no problems.” It sounds rehearsed and it gives a Google or Amazon interviewer no evidence of judgment, because judgment shows in trade-offs and setbacks.",
            "Fixed: “The first version handled [the formats you started with]. When the second team tried it, [a real problem they hit], so I [what you changed]. That taught me to test reuse with a second consumer early.” The setback makes the success believable.",
          ],
          takeaway: 'A real setback inside a success story raises credibility.',
        },
        visual: {
          body: [
            "Listen back to a recording and mark it up like this. Count the “we”s, time the setup, and circle every number. If you have more “we” marks than “I” marks in the action, rewrite it.",
          ],
          code: `0:00 ---- setup ---- 0:48   <- too long (target 0:20)
"we decided" "we built" "we shipped"     we: 3   I: 0
result: "it went well"                   numbers: 0
learning: (none)`,
        },
      },
      checks: [
        {
          id: 'bh-pitfalls-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which STAR mistake is cited most often by interviewers and prep guides?',
          options: [
            { text: 'Spending most of the answer on setup', correct: true, why: 'Yes. Long situation and task sections push out the action, which is where the evidence is.' },
            { text: 'Giving too many numbers', why: 'Missing numbers is the common problem, not too many.' },
            { text: 'Mentioning a failure', why: 'Failures with lessons are welcome. Google explicitly prefers them to flawless stories.' },
          ],
        },
        {
          id: 'bh-pitfalls-q2',
          kind: 'choice',
          level: 2,
          prompt: "What's wrong with this answer to “Tell me about a conflict with a coworker”?",
          context: `"The frontend dev on the project kept changing what they wanted from
my API. Honestly they didn't really understand backend work. I just
built it the right way and eventually they came around."`,
          options: [
            { text: 'It badmouths the coworker and shows no attempt to understand their view or resolve it together', correct: true, why: 'Right. Interviewers listen for empathy and how you resolved it. Dismissing a colleague is a red flag for Earn Trust.' },
            { text: 'It is too short', why: 'Length is a problem, but the bigger one is tone. A longer version with the same attitude would still fail.' },
            { text: 'It should not mention an API in a behavioral round', why: 'Technical context is fine. The problem is how the other person is described and the missing resolution.' },
          ],
        },
        {
          id: 'bh-pitfalls-q3',
          kind: 'choice',
          level: 2,
          prompt: 'How should you rehearse so you avoid sounding robotic without forgetting the details?',
          options: [
            { text: 'Memorize the beats and the exact numbers, and say it in fresh words each time', correct: true, why: 'Beats keep the structure, numbers keep it accurate, and new wording keeps it natural.' },
            { text: 'Memorize a script word for word', why: 'Scripts sound recited and fall apart when the interviewer interrupts with a follow-up.' },
            { text: 'Do not rehearse at all, so it sounds spontaneous', why: 'Unrehearsed stories ramble and lose the setup budget. Rehearse beats, not words.' },
          ],
        },
        {
          id: 'bh-pitfalls-q4',
          kind: 'choice',
          level: 3,
          prompt: 'At Anthropic, the interviewer asks why AI safety matters to you. Which answer avoids the lab-specific pitfall?',
          options: [
            { text: 'One grounded in your own experience, like verifying AI-written code and fixing what AI security scans found, and what that taught you about trusting model output', correct: true, why: 'Personal reasoning tied to real experience is what the Culture round looks for. It is also hard to fake.' },
            { text: '“AI safety is really important because AI is powerful.”', why: 'That is the canned answer prep guides warn about: true but empty, with no personal reasoning.' },
            { text: 'Reciting the company mission statement from the website', why: 'They wrote it. They want to hear how you think, not their own words back.' },
          ],
        },
      ],
      minutes: 12,
    },
    {
      id: 'bh-go-deeper',
      title: 'Handling “go deeper” follow-ups',
      hook: "Follow-ups are where interviewers check that the story is really yours, so prepare three layers of detail under every claim.",
      explain: {
        story: {
          body: [
            "Your story is the tip of an iceberg. The interviewer pokes below the water to check there is real ice underneath: how exactly did you do it, why that way, what did you not do.",
            "Amazon calls this Dive Deep, and interviewers often follow a single story for three to five questions. If every answer holds up, the story is now worth far more than when you first told it. If one answer goes vague, they start wondering what else was vague.",
          ],
          takeaway: 'A story that survives three follow-ups is worth more than a polished one that cracks at the first.',
        },
        visual: {
          body: [
            "For every claim in a story, prepare the three layers below it. Write them on the story card.",
          ],
          code: `CLAIM   "Response times dropped 30-60%."
  |
  +-- HOW   How did you find the bottleneck? How did you measure?
  |
  +-- WHY   Why fix the SQL and not add caching? What else did you try?
  |
  +-- WHAT IF / NOW
            What was left on the table? What would you do differently?`,
          takeaway: 'Claim, how, why, what if.',
        },
        math: {
          body: [
            "The common follow-ups: What exactly did you do versus the team? Why that approach over the alternative? How did you measure the result? What was the hardest part? What did others think, and did anyone disagree? What would you do differently?",
            "Rules for answering. Answer the question asked in one to three sentences, then stop and let them steer. If you do not remember a number, say so and give the honest range (“roughly a third, I don’t have the exact figure”). If a part was someone else’s, say so and name what you did. Never fill a gap with an invented detail: the next follow-up usually exposes it.",
          ],
          formula: 'Answer = direct answer (1-3 sentences) -> stop\nUnknown detail = "I don\'t remember exactly; roughly X" (never invent)\nNot yours = "That was [role]\'s piece; mine was ..."',
        },
        example: {
          body: [
            "Interviewer: “You said 30 to 60 percent. How did you measure that?” Strong: “I timed each endpoint before and after, at shift start, and compared the PostgreSQL query plans. The 60 percent was the shipment list; the smaller gains were where the Java side was a bigger share.” Then stop.",
            "Interviewer: “Why not just add a cache?” Strong: “Caching would have hidden the slow queries but not fixed them, and [a reason that is true for your data, such as freshness rules on compliance data]. Fixing the queries was the root cause.” If you did not consider caching, say that honestly and reason about it now.",
          ],
          takeaway: 'Short, specific, honest, then stop talking.',
        },
      },
      checks: [
        {
          id: 'bh-go-deeper-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why do interviewers ask several follow-ups on one story?',
          options: [
            { text: 'To verify ownership and depth: that you did the work and understand why it worked', correct: true, why: 'Yes. Rehearsed surfaces are easy. Depth under follow-ups is hard to fake.' },
            { text: 'Because your first answer was bad', why: 'Not necessarily. Strong answers get drilled too, because they are worth verifying.' },
            { text: 'To fill time', why: 'Interviewers are short on time. Drilling is deliberate.' },
          ],
        },
        {
          id: 'bh-go-deeper-q2',
          kind: 'choice',
          level: 2,
          prompt: 'The interviewer asks for the exact latency before and after, and you do not remember it. Best response?',
          options: [
            { text: '“I don’t remember the exact figures. The range was 30 to 60 percent depending on the endpoint, and I measured it by timing the endpoints before and after.”', correct: true, why: 'Honest, gives what you do know, and shows the method, which is what they are really checking.' },
            { text: 'Give a plausible-sounding number like “from 800 to 400 milliseconds”', why: 'If it is invented, that is fabrication, and any further follow-up can expose it.' },
            { text: '“I’d have to check, let’s move on.”', why: 'Closing the door loses the chance to show your method. Share what you do know.' },
          ],
        },
        {
          id: 'bh-go-deeper-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Asked “What did your teammates contribute?”, what is the strongest move?',
          options: [
            { text: 'Credit them specifically by role, then restate clearly what you owned', correct: true, why: 'This shows you are a fair collaborator and keeps your own contribution unambiguous.' },
            { text: 'Say you did nearly everything yourself', why: 'Solo heroics is a pitfall. It reads as either untrue or poor collaboration.' },
            { text: 'Say it was all a team effort', why: 'That erases your contribution, the exact thing they are trying to rate.' },
          ],
        },
        {
          id: 'bh-go-deeper-q4',
          kind: 'choice',
          level: 3,
          prompt: '“Why did you fix the queries instead of adding caching?” You never considered caching at the time. Best answer?',
          options: [
            { text: 'Say honestly you went straight to the queries because the measurements pointed there, then reason through caching’s trade-offs now', correct: true, why: 'Honesty plus live reasoning shows judgment. Interviewers value thinking out loud over a neat but false history.' },
            { text: 'Claim you evaluated caching carefully and rejected it', why: 'An invented evaluation will not survive “what did that evaluation show?”' },
            { text: 'Say caching is always a bad idea', why: 'Overgeneralized and wrong. Caching is often the right call; it just does not fix the root cause.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-go-deeper-r1',
          prompt: 'You said the endpoints got 30 to 60 percent faster. How did you measure that, and what was the slowest part?',
          seconds: 60,
          outline: ['Name the measurement method directly', 'Name what the data showed was slowest', 'One sentence on the fix for that part', 'Admit any gap honestly', 'Stop and let them steer'],
          model: "I measured before and after on each endpoint, timing the median at shift start from the same request log, and I captured the PostgreSQL query plans for the slowest queries. The slowest part was the shipment list: a sequential scan because a composite index was missing, and a loop running one query per shipment. I added the index and replaced the loop with one batched query, and that endpoint was the roughly 60 percent case. The ones nearer 30 percent were where the Java side was a bigger share of the time. I don't have every exact millisecond figure in my head, but the method was the same for all of them.",
          pitfalls: ['Restarting the whole story', 'Answering with a vague “we optimized the queries”', 'Inventing millisecond numbers'],
          followUps: ['What is a query plan and what did you look for in it?', 'How did you make sure the results did not change?', 'What would you do if the slow part were in Java, not SQL?'],
          draft: true,
        },
      ],
      minutes: 14,
    },
    {
      id: 'bh-honest-gaps',
      title: 'When you do not have a perfect story',
      hook: "With two years of experience some prompts will not match your history, and an honest near-match beats a polished invention every time.",
      explain: {
        story: {
          body: [
            "You will get questions like “tell me about a time you managed a team” or “a time you disagreed with a VP”. At two years in, you may not have that story, and the interviewer usually knows it from your resume.",
            "What they are testing is the underlying behavior, not the job title. A time you coordinated peers, or scaled your knowledge to other teams, can show the same thing. Saying “the closest I have is...” is not a weakness. It signals integrity, and integrity is scored too.",
            "Fabrication is the one unrecoverable move. Follow-ups expose it, reference checks can expose it, and at companies with values rounds it ends the loop.",
          ],
          takeaway: '“The closest I have is...” is a strong opening, not an apology.',
        },
        math: {
          body: [
            "Use this ladder, top rung first. 1: a real work story that is the closest match, framed honestly. 2: a real story from another context (a side project, an earlier job, school). 3: a smaller-scale version of the behavior. 4: a hypothetical, clearly labelled, with how you would handle it and why.",
            "State the gap in one sentence, then spend the time on the story. Do not apologize twice.",
          ],
          formula: '1. Closest real work story ("The closest I have is...")\n2. Real story, other context (side project, support, school)\n3. Smaller-scale version of the same behavior\n4. Labelled hypothetical ("I haven\'t faced that; here\'s how I\'d approach it")\nNever: an invented story',
        },
        example: {
          body: [
            "Prompt: “Tell me about a time you led a team.” Honest answer from Sam: “I haven’t had a formal lead role yet. The closest is the import library: I didn’t manage anyone, but I had to get two other teams to adopt it, which meant writing the onboarding guide and pairing with each team on their first carrier.”",
            "Prompt: “Tell me about a time you had to fire a vendor.” If nothing fits, use rung four: “I haven’t been in that position. If I were, I’d [your approach], because [your reasoning].” Short, labelled, and reasoned.",
          ],
          takeaway: 'Name the gap once, then deliver real evidence of the behavior.',
        },
      },
      checks: [
        {
          id: 'bh-honest-gaps-q1',
          kind: 'choice',
          level: 1,
          prompt: 'You are asked about something you have never done. What is the first rung of the ladder?',
          options: [
            { text: 'The closest real work story, introduced honestly as the closest match', correct: true, why: 'Real evidence of a similar behavior is the best you can give, and the honest framing builds trust.' },
            { text: 'A hypothetical answer', why: 'Hypotheticals are the last rung. They show reasoning but no evidence.' },
            { text: 'A composite story built from things colleagues did', why: 'Presenting others’ work as yours is fabrication.' },
          ],
        },
        {
          id: 'bh-honest-gaps-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which version is stronger for “Tell me about a time you mentored someone”?',
          options: [
            { text: '“Formally, not yet. The closest is when I [helped a teammate or adopting team ramp up]. I [what you did], and [the outcome].”', correct: true, why: 'Honest about the gap in one line, then concrete evidence of the behavior.' },
            { text: '“I mentor people all the time, it is one of my strengths.”', why: 'An unsupported claim with no story. The follow-up “give me an example” will find the gap anyway.' },
            { text: '“I am only two years in, so I have not had that opportunity. Sorry.”', why: 'Honest but empty. It leaves the competency cell blank. Find the closest real example.' },
          ],
        },
        {
          id: 'bh-honest-gaps-q3',
          kind: 'choice',
          level: 3,
          prompt: 'Why is fabricating a story worse than giving a weaker true one?',
          options: [
            { text: 'Follow-ups and reference checks expose it, and a detected fabrication fails integrity, which no other signal can offset', correct: true, why: 'Right. A weak story costs one cell. A caught fabrication costs the loop.' },
            { text: 'It is not worse if it is never discovered', why: 'Drilling is designed to find unreal stories, and values rounds weigh integrity directly. It is also simply dishonest.' },
            { text: 'Because fabricated stories are usually too long', why: 'Length is not the problem. The problem is that they are untrue and tend to collapse under detail.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-honest-gaps-r1',
          prompt: 'Tell me about a time you led a team or mentored someone.',
          seconds: 90,
          outline: ['Name the gap in one sentence, no apology loop', '“The closest I have is...” and a real story', 'What you did to bring others along', 'Concrete outcome', 'What you want to grow next'],
          model: "I haven't had a formal lead role yet, so let me give you the closest real example. At Acme Freight I built a shared library for importing carrier feeds, and I wanted other teams to use it instead of writing their own. I had no authority over them, so leading meant making it easy to adopt: I wrote a guide for adding a carrier and paired with each of the first two teams on their first one. Both adopted it. On the mentoring side, [a real time you helped someone ramp up, if you have one]. Leading through examples and pairing is something I'd like to grow into formally, [what you want next].",
          pitfalls: ['Apologizing more than once', 'Inflating adoption into “I led a cross-team initiative”', 'Inventing a mentee'],
          followUps: ['How did you know the other teams were actually using them?', 'What would you do differently if you were formally the lead?', 'What kind of mentoring have you received that worked for you?'],
          draft: true,
        },
      ],
      minutes: 12,
    },
  ],
  boss: [
    {
      id: 'bh-craft-q1',
      kind: 'choice',
      level: 3,
      prompt: 'Which version of this result is strongest for a story about the ML proof of concept?',
      options: [
        { text: '“It’s still a proof of concept. We’re targeting about an 80 percent cut in false positives; so far [real measured result, if any].”', correct: true, why: 'Precise about status and target, and only claims measured results. That survives every follow-up.' },
        { text: '“I cut false delay alerts in half.”', why: 'This states a target as a shipped result. The first “when did that go to production?” exposes it.' },
        { text: '“It went really well and everyone was excited.”', why: 'No outcome at all. Enthusiasm is not evidence.' },
      ],
    },
    {
      id: 'bh-craft-q2',
      kind: 'multi',
      level: 3,
      prompt: "What's wrong with this answer to “Tell me about your most impactful project”? Select all that apply.",
      context: `"So, to give some background, Acme Freight is a really big
shipper, and our org has a lot of services. My team is tracking.
It's React, Spring Boot, PostgreSQL. There are a lot of carriers.
Every carrier sends a different feed. Leadership cared about that.
So we made a library and it was adopted. It was a great experience."`,
      options: [
        { text: 'Almost all of it is setup', correct: true, why: 'Right. Six sentences of context and one of action.' },
        { text: 'The action is “we made”, with nothing attributable to the candidate', correct: true, why: 'Right. Where is the proposal, the design, the approval, the help for adopters?' },
        { text: 'The facts the candidate can state are missing: built in about two weeks, approval to share it, adoption by two other teams', correct: true, why: 'Right. The real details are stronger than any adjective.' },
        { text: 'It mentions the tech stack', why: 'One mention of the stack is fine context. The problem is proportion and missing actions.' },
      ],
    },
    {
      id: 'bh-craft-q3',
      kind: 'choice',
      level: 3,
      prompt: 'Mid-story, the interviewer interrupts: “Sorry, what was your role specifically?” What should you do?',
      options: [
        { text: 'Answer in one or two sentences in “I”, then continue from the action, dropping remaining setup', correct: true, why: 'The interruption tells you they are not getting attributable evidence. Give it, then spend the rest of your time on actions.' },
        { text: 'Restart the story from the beginning more carefully', why: 'Restarting burns more time on setup, the thing that probably caused the interruption.' },
        { text: 'Say it was a team effort', why: 'That repeats the problem they just flagged.' },
      ],
    },
    {
      id: 'bh-craft-q4',
      kind: 'choice',
      level: 2,
      prompt: 'Which Amazon Leadership Principle is about disagreeing well?',
      options: [
        { text: 'Have Backbone; Disagree and Commit', correct: true, why: 'It is one principle: challenge decisions respectfully when you disagree, then commit fully once a decision is made.' },
        { text: 'Bias for Action and Frugality', why: 'Those are about speed and doing more with less, not disagreement.' },
        { text: 'Learn and Be Curious and Think Big', why: 'Those are about growth and ambition, not handling disagreement.' },
      ],
    },
  ],
};
