import type { Unit } from '../../types.ts';

// A sample story bank: the stories of Sam, the fictional learner these lessons use as their example (a biology
// graduate who moved from an IT help desk into engineering: Brightside Clinics, then Acme Freight, plus a side
// project). Every company and number here is invented. Your own stories go in the personal overlay, which
// replaces this file (README, "Your own content").
export const storyBank: Unit = {
  id: 'bh-stories',
  title: 'A story bank, worked through',
  track: 'behavioral',
  icon: 'SB',
  blurb: "Six stories from a sample learner's work, each scripted in STAR with the follow-ups to expect, plus how to map them to any prompt. Build yours the same way.",
  concepts: [
    {
      id: 'bh-story-carrier-import',
      title: 'The reusable carrier-import library',
      hook: "An initiative story with influence in it: Sam saw the same work repeated, built one shared answer in two weeks, got approval to make it shared, and two other teams adopted it.",
      explain: {
        story: {
          body: [
            "At Acme Freight every new shipping carrier sent its tracking updates in its own format, and each team that added a carrier wrote its own importer, with its own bugs. Nobody assigned Sam a fix. Sam noticed the third copy of the same parsing code and proposed one library instead.",
            "What lifts it above a plain coding story is the influence. Making the library shared needed the manager and the platform lead to agree, and it only counted once other teams actually used it. The action time goes on how Sam earned both, not only on the code.",
          ],
          takeaway: 'Initiative plus influence: spot repeated pain, build the shared fix, earn approval and adoption.',
        },
        visual: {
          body: ['The skeleton, with a time budget for a 150 second telling.'],
          code: `S  (15 s) Tracking platform, Java/Spring Boot. Each new carrier
          meant a new hand-written importer, three so far.
T  (5 s)  One shared library instead of a copy per carrier.
A  (85 s) 1. Compared the three importers: 80% the same steps
          2. Built v1 in about two weeks: a parser per format,
             shared validation, config for each new carrier
          3. Demoed it on a real feed to the manager and platform lead
          4. Paired with the first adopting team on their carrier
R  (30 s) Two other teams adopted it; a new carrier went from
          about two weeks of work to about three days
L  (10 s) A working prototype persuades faster than a proposal.`,
        },
        math: {
          body: [
            "The facts of the story: three importers already written, a first version in about two weeks, approval from the manager and the platform lead, adoption by two other teams, and onboarding a carrier down from about two weeks to about three days, which the teams measured on their next carriers.",
            "Best Amazon LP fits: Invent and Simplify (one library instead of many copies), Ownership (it went beyond Sam's own carrier), Earn Trust (approval and adoption). Categories: initiative, influence without authority, biggest impact, cross-team work.",
            "In your own version of a story like this, state only what you can back up. If you never measured the time saved, say adoption is the result and do not estimate a percentage.",
          ],
          formula: 'Facts: ~2 weeks to v1 | approval | 2 teams adopted | ~2 weeks -> ~3 days per carrier\nAir time: action 55%, result 20%, setup 10%, learning 7%',
        },
      },
      checks: [
        {
          id: 'bh-story-carrier-import-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Which Amazon Leadership Principle does this story show best as its primary fit?',
          options: [
            { text: 'Invent and Simplify', correct: true, why: 'Replacing a hand-written importer per carrier with one shared library is the core of the story.' },
            { text: 'Frugality', why: 'Saving effort is a side effect; Frugality is about doing more with constrained resources, not the main thread here.' },
            { text: 'Disagree and Commit', why: 'There is no disagreement-then-commitment arc in this story.' },
          ],
        },
        {
          id: 'bh-story-carrier-import-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Told for an influence question, which part of the action deserves the most airtime?',
          options: [
            { text: 'How Sam won approval and helped the first team adopt it', correct: true, why: 'For influence, the evidence is in persuading and enabling others, not in the code itself.' },
            { text: 'The class design of the parsers', why: 'Have it ready for a technical follow-up, but it is not influence evidence.' },
            { text: 'The history of each carrier format', why: 'That is setup. One sentence is enough.' },
          ],
        },
        {
          id: 'bh-story-carrier-import-q3',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer asks “How much time did it save?” Suppose the teams had never measured it. Best answer?',
          options: [
            { text: '“We didn’t measure it directly. What I can tell you is that two teams used it instead of writing their own importers.”', correct: true, why: 'Honest about the gap, and it gives the concrete outcome that is known.' },
            { text: '“About 60 percent of their import work.”', why: 'An invented number, and “how did you calculate that?” comes next.' },
            { text: '“A lot.”', why: 'Vague. Give the concrete outcome you do have.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-story-carrier-import-r1',
          prompt: 'Tell me about a time you took initiative on something beyond your assigned work.',
          seconds: 150,
          outline: ['Setup in 15 seconds: the platform and the repeated work', 'How you checked it was worth doing', 'Version one in two weeks: two or three design choices', 'How you got approval', 'Adoption, and how you helped', 'One learning'],
          model: "At Acme Freight I work on the platform that tracks shipments, in Java and Spring Boot. Every time we added a shipping carrier, a team wrote a new importer for its tracking feed, and when the third one came up I noticed most of the code was the same parsing and validation again.\n\nSo I compared the three importers and found about 80 percent of the steps were shared. I built a first version of a library in about two weeks: a parser for each feed format, one shared validation step, and a config file for each new carrier instead of new code.\n\nMaking it the standard wasn't my call alone, so I demoed it to my manager and the platform lead on a real carrier's feed. Their main question was who would own bugs in it; I offered to own it for the first quarter. They approved it, and I paired with the first team that used it on their carrier.\n\nTwo other teams have adopted it since, and adding a carrier went from about two weeks of work to about three days. What I took from it is that a working prototype persuades faster than a proposal.",
          pitfalls: ['A minute of background on carriers', 'Saying “we built” for the parts you built', 'Inflating the adoption', 'Skipping why approval was needed'],
          followUps: ['What were the main components?', 'How did you keep it reusable without over-engineering it?', 'Who pushed back, and how?', 'Who owns bugs in it now?'],
        },
      ],
      minutes: 14,
    },
    {
      id: 'bh-story-slow-api',
      title: 'Making the tracking API 30 to 60 percent faster',
      hook: 'A dive-deep story: Sam measured before changing anything, read the query plans, fixed one thing at a time and measured again.',
      explain: {
        story: {
          body: [
            "Dispatchers complained that the shipment page took seconds to load at the start of every shift. Instead of guessing, Sam timed each endpoint the page called and found three that took most of the time.",
            "The query plans showed the causes: a sequential scan where a composite index was missing, an N+1 loop that ran one query per shipment, and a carrier lookup repeated on every request. Sam fixed them one at a time and re-ran the same measurement after each, so each fix had its own number.",
          ],
          takeaway: 'Measure, find the cause, change one thing, measure again.',
        },
        visual: {
          body: ['The skeleton, with a time budget for a 120 second telling.'],
          code: `S  (15 s) Shipment page slow at shift start; dispatchers waiting
T  (5 s)  Find out where the time goes and fix the causes
A  (70 s) 1. Timed every endpoint the page calls: 3 take most of it
          2. Query plans: seq scan (missing composite index),
             N+1 loop per shipment, carrier lookup every request
          3. One fix at a time, same measurement after each
R  (20 s) The three endpoints 30 to 60 percent faster
L  (10 s) Measure before and after every change`,
        },
        math: {
          body: [
            "The facts: three endpoints, three causes, each fix measured on its own; response times down 30 to 60 percent depending on the endpoint, measured the same way before and after.",
            "Know what the percentage measures: median response time of each endpoint at shift start, from the same timing log. If you cannot say what a number measures, do not use it.",
            "Categories: dive deep, using data to decide, customer focus.",
          ],
          formula: 'Result per endpoint = (before - after) / before, same measurement both times\nOne change per measurement, or you cannot tell which fix helped',
        },
      },
      checks: [
        {
          id: 'bh-story-slow-api-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why does Sam make one change at a time?',
          options: [
            { text: 'So each fix has its own measured effect, and a fix that does nothing is not kept by accident', correct: true, why: 'Several changes at once give one number for all of them.' },
            { text: 'Because the team only allows one commit a day', why: 'Process is not the reason; attributing the effect is.' },
            { text: 'Because indexes cannot be added together', why: 'They can. The point is measurement.' },
          ],
        },
        {
          id: 'bh-story-slow-api-q2',
          kind: 'choice',
          level: 2,
          prompt: 'The interviewer asks “How do you know it was 30 to 60 percent?” Best answer?',
          options: [
            { text: 'Name the measurement: the median response time of each endpoint at shift start, from the same timing log before and after', correct: true, why: 'A number with its method is evidence; a number without one is a claim.' },
            { text: '“The users said it was much faster.”', why: 'Nice, but it does not support a percentage.' },
            { text: '“It felt about that much faster.”', why: 'That admits the number was never measured.' },
          ],
        },
        {
          id: 'bh-story-slow-api-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Which question is this story the strongest fit for?',
          options: [
            { text: 'A time you dug into the details to solve a problem', correct: true, why: 'The method is the story: measure, read the plans, fix, measure again.' },
            { text: 'A conflict with a coworker', why: 'There is no conflict in it.' },
            { text: 'A time you failed', why: 'It is a success story as told.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-story-slow-api-r1',
          prompt: 'Tell me about a time you used data to solve a technical problem.',
          seconds: 120,
          outline: ['The symptom and who felt it', 'How you measured', 'The three causes you found', 'One fix at a time, measured', 'The result and what it measures', 'The habit you kept'],
          model: "Dispatchers at Acme Freight complained that the shipment page took several seconds to load at the start of each shift, which is exactly when they need it.\n\nRather than guess, I timed every endpoint the page called and found three that took most of the time. Their PostgreSQL query plans showed three causes: a sequential scan because a composite index on carrier and status was missing, an N+1 loop that ran one query per shipment, and a carrier lookup repeated on every request.\n\nI fixed them one at a time: the index first, then one batched query instead of the loop, then a small cache for the carrier lookup, and I re-ran the same timing after each change so every fix had its own number.\n\nThe three endpoints got 30 to 60 percent faster, measured as the median at shift start before and after. The habit I kept is to measure before and after every change.",
          pitfalls: ['A result with no method', 'Several fixes with one number', 'Claiming the whole page got that much faster'],
          followUps: ['What did the query plan show exactly?', 'Why a cache, and how do you keep it fresh?', 'What would you do if the index slowed down writes?'],
        },
      ],
      minutes: 12,
    },
    {
      id: 'bh-story-delay-model',
      title: 'An ML proof of concept for false delay alerts',
      hook: 'An ambiguity story: no agreed definition of “late”, no labels, and a target rather than a result. Told honestly, it is a strong one.',
      explain: {
        story: {
          body: [
            "The platform flagged a shipment as delayed whenever a scan was overdue, and most flags turned out to be fine: the carrier just scanned late. Dispatchers learned to ignore them. Sam was asked to look at whether a model could cut the false alerts in half.",
            "Nothing was defined. Late by how much? Which outcome counts as a real delay? Sam got the dispatch leads to agree on a definition first, built a simple rule as the baseline, and only then tried a model, judged by how many real delays it would miss.",
          ],
          takeaway: 'Define the label, beat a baseline, and say plainly that a target is not a result.',
        },
        visual: {
          body: ['The skeleton, with a time budget for a 120 second telling.'],
          code: `S  (15 s) Delay alerts mostly false; dispatchers ignore them
T  (5 s)  See whether a model can halve the false alerts
A  (70 s) 1. Agreed a definition of a real delay with dispatch leads
          2. Rule baseline first: carrier's own scan history
          3. Model (gradient-boosted trees) judged on missed delays
R  (20 s) Proof of concept: fewer false alerts in a back test,
          not in production; the target is still a target
L  (10 s) Define the label before choosing the model`,
        },
        math: {
          body: [
            "The facts: a proof of concept, not in production. In a back test on three months of shipments it flagged about 40 percent fewer false delays than the current rule while missing no more real ones. Half as many false alerts is the target, not a result.",
            "The trade-off to name: a missed real delay costs more than a false alarm, so the model is judged by recall on real delays at the number of alerts dispatchers can review, not by accuracy.",
            "Categories: ambiguity, learning fast, using data to decide.",
          ],
          formula: 'Judge by: recall on real delays at the alert volume people can review\nSay: “a proof of concept that targets half the false alerts”, never “cut them in half”',
        },
      },
      checks: [
        {
          id: 'bh-story-delay-model-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Which sentence is honest about this story?',
          options: [
            { text: '“It’s a proof of concept targeting half as many false alerts; in a back test it got about 40 percent fewer.”', correct: true, why: 'It separates the target from what was measured.' },
            { text: '“I cut false alerts in half with machine learning.”', why: 'That tells the target as a result, and the next follow-up breaks it.' },
            { text: '“The model is 95 percent accurate.”', why: 'Accuracy is the wrong measure when most alerts are false, and it was never the goal.' },
          ],
        },
        {
          id: 'bh-story-delay-model-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Why did Sam agree on a definition of a real delay before trying a model?',
          options: [
            { text: 'Without a label there is nothing to train on or measure against', correct: true, why: 'The label is the most important decision in the whole project.' },
            { text: 'Because the model library needed it as a setting', why: 'It is not a setting; it is the target the model learns.' },
            { text: 'To delay the work until requirements were final', why: 'It was done to make the work possible, not to postpone it.' },
          ],
        },
        {
          id: 'bh-story-delay-model-q3',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer asks why the model is not judged on accuracy. Best answer?',
          options: [
            { text: 'Most alerts are false, so a model that says “not late” every time is very accurate and useless; recall on real delays at a reviewable alert volume is what matters', correct: true, why: 'Class imbalance makes accuracy misleading, and the cost of a miss is higher.' },
            { text: 'Accuracy is too hard to compute', why: 'It is easy to compute; it just measures the wrong thing here.' },
            { text: 'Because the model was never tested', why: 'It was back-tested. The question is which number to report.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-story-delay-model-r1',
          prompt: 'Tell me about a time you worked on a problem that was ambiguous or poorly defined.',
          seconds: 120,
          outline: ['The problem and why it was unclear', 'How you made it clear enough to act', 'Baseline first, then the model', 'The honest result: a proof of concept and a back test', 'What you learned'],
          model: "At Acme Freight our platform flagged a shipment as delayed whenever a carrier scan was overdue, and most flags were false; the carrier had just scanned late. Dispatchers had started ignoring them. I was asked to see whether a model could cut the false alerts in half.\n\nThe hard part was that nothing was defined: late by how much, and judged by what? I sat with two dispatch leads and we agreed that a real delay means the shipment arrives more than four hours after its promised window. That gave me a label.\n\nI built a simple rule first, using each carrier's own history of late scans, as the baseline. Then I tried gradient-boosted trees and judged them by how many real delays they would miss at the number of alerts dispatchers can actually review.\n\nIt's a proof of concept, not in production. In a back test on three months of shipments it flagged about 40 percent fewer false delays than the current rule without missing more real ones. Half is still the target. What I learned is to define the label before choosing a model.",
          pitfalls: ['Telling the target as a result', 'Leading with the algorithm', 'Reporting accuracy'],
          followUps: ['What features did you use?', 'How would you roll it out safely?', 'What happens when a carrier changes how it scans?'],
        },
      ],
      minutes: 13,
    },
    {
      id: 'bh-story-booking-api',
      title: 'Contracts for the booking API, and a disagreement about its shape',
      hook: 'A cross-team story with a real disagreement in it: Sam wanted small endpoints, the mobile lead wanted one big one, and the data settled it.',
      explain: {
        story: {
          body: [
            "At Brightside Clinics, Sam built version two of the booking API while the mobile team built the app against it. They wrote the contract first, as an OpenAPI file both teams reviewed, so neither side waited on the other.",
            "The mobile lead wanted one endpoint returning everything the booking screen needed; Sam wanted smaller ones that other screens could reuse. The lead's reason was real: clinics on slow networks paid for every round trip. They measured the screen together and agreed on one screen endpoint built from the small ones.",
          ],
          takeaway: 'Contract first, the other view stated fairly, and a decision made on data.',
        },
        visual: {
          body: ['The skeleton, with a time budget for a 150 second telling.'],
          code: `S  (15 s) Booking API v2, Python/Django; mobile team in parallel
T  (5 s)  Ship the API without blocking the app
A  (90 s) 1. Contract first: OpenAPI file both teams reviewed
          2. Disagreement: one big screen endpoint vs small ones
          3. Their reason, fairly: round trips on slow clinic networks
          4. Measured the screen together; agreed a screen endpoint
             composed from the small ones
R  (25 s) Shipped on the agreed date; about 300 clinics use it
L  (15 s) Ask for the reason behind a request before arguing`,
        },
        math: {
          body: [
            "The facts: a contract-first API, reviewed by both teams; one real disagreement on the response shape, settled by measuring the screen on a slow network; shipped on the agreed date and now used by about 300 clinics.",
            "A disagreement story needs the other view stated fairly, how it was resolved beyond explaining, the outcome, and the working relationship afterwards. Here, Sam and the mobile lead kept reviewing each other's changes for the rest of the project.",
            "Categories: disagreement, cross-team work, biggest impact.",
          ],
          formula: 'Disagreement = substance + their view fairly + how it was resolved + outcome + relationship after',
        },
      },
      checks: [
        {
          id: 'bh-story-booking-api-q1',
          kind: 'choice',
          level: 2,
          prompt: 'What makes this a disagreement story rather than “I was right and won”?',
          options: [
            { text: 'Sam states the mobile lead’s reason fairly, and the outcome is a design that met both needs', correct: true, why: 'Interviewers score listening and resolution, not victory.' },
            { text: 'The API shipped on time', why: 'A good outcome, but not what makes it a disagreement story.' },
            { text: 'Sam’s design was technically better', why: 'Framing it that way turns it back into a story about winning.' },
          ],
        },
        {
          id: 'bh-story-booking-api-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Why write the contract before the code?',
          options: [
            { text: 'Both teams can build in parallel against the same agreed shapes, and disagreements surface before code is written', correct: true, why: 'It moves the arguments to the cheapest point.' },
            { text: 'Because Django requires an OpenAPI file', why: 'It does not; it is a team choice.' },
            { text: 'To avoid writing tests', why: 'A contract helps testing; it does not replace it.' },
          ],
        },
        {
          id: 'bh-story-booking-api-q3',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer asks “What would you have done if you could not agree?” Best answer?',
          options: [
            { text: 'Write down both options with their costs and take them to the person who owns the decision together, then commit to the call', correct: true, why: 'Escalating together, with the trade-off written down, keeps the relationship and gets a decision.' },
            { text: 'Build it my way and let the app adapt', why: 'That wins the argument and loses the partner team.' },
            { text: 'Give in to avoid conflict', why: 'Avoidance can ship the wrong design; disagreeing well is the skill.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-story-booking-api-r1',
          prompt: 'Tell me about a time you disagreed with another team.',
          seconds: 150,
          outline: ['Setup in 15 seconds', 'The disagreement on substance', 'Their view, stated fairly', 'How it was resolved: data, not argument', 'Outcome', 'The relationship afterwards and one learning'],
          model: "At Brightside Clinics I built version two of the booking API while the mobile team built the new app against it. We wrote the contract first, as an OpenAPI file both teams reviewed, so nobody had to wait.\n\nThe mobile lead wanted one endpoint that returned everything the booking screen needed. I wanted smaller endpoints that other screens could reuse. Their reason was a good one: many clinics have slow networks, and every round trip shows up as a spinner.\n\nInstead of going back and forth in comments, we sat down with the screen and measured it on a throttled connection. Three small calls in sequence were too slow. So we agreed on one screen endpoint that the server builds from the small ones: one round trip for the app, reusable pieces for everyone else.\n\nIt shipped on the agreed date, and about 300 clinics use it now. We kept reviewing each other's changes for the rest of the project. What I learned is to ask for the reason behind a request before arguing with the request.",
          pitfalls: ['Making the other team look bad', 'Winning as the only outcome', 'No relationship-afterwards beat'],
          followUps: ['Looking back, who was right?', 'How did you version the API?', 'Did you ever have to escalate?'],
        },
      ],
      minutes: 13,
    },
    {
      id: 'bh-story-help-desk',
      title: 'From the help desk to backend developer',
      hook: 'A growth story: Sam started on an IT help desk, automated their own tickets away, and turned that into a developer job.',
      explain: {
        story: {
          body: [
            "Sam spent two years on the IT help desk of a library system with 40 branches. The same three tickets came in every week, so Sam taught themself Python in the evenings and wrote scripts that fixed two of them without a person.",
            "The scripts got noticed by the systems team, who asked Sam to help with their internal tools. Those tools became the portfolio that got Sam a junior backend role at Brightside Clinics.",
          ],
          takeaway: 'A growth story shows the push, the evidence and the step it led to.',
        },
        visual: {
          body: ['The skeleton, with a time budget for a 90 second telling.'],
          code: `S  (15 s) IT help desk, 40 library branches, same tickets weekly
T  (5 s)  Stop fixing the same thing by hand
A  (45 s) 1. Learned Python in the evenings
          2. Scripts fixed two recurring tickets automatically
          3. Helped the systems team with their internal tools
R  (15 s) Those tools became the portfolio for a backend role
L  (10 s) Learn by fixing something real`,
        },
        math: {
          body: [
            "The facts: two years on the help desk, two recurring ticket types automated, work for the systems team, then a junior backend role.",
            "Tie each beat to something an engineer needs: support work gives empathy for people waiting on broken software; automating your own job shows initiative; the move shows learning fast.",
            "Categories: growth, learning fast, customer focus.",
          ],
          formula: 'Growth = the push (what you did beyond the role) + the evidence + the step it led to',
        },
      },
      checks: [
        {
          id: 'bh-story-help-desk-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which question does this story answer best?',
          options: [
            { text: 'A time you pushed yourself to grow beyond your role', correct: true, why: 'It is a growth story: the push, the evidence and the step it led to.' },
            { text: 'A time you disagreed with your manager', why: 'There is no disagreement in it.' },
            { text: 'Your most technically complex project', why: 'The scripts were simple; the story is about growth, not complexity.' },
          ],
        },
        {
          id: 'bh-story-help-desk-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which detail makes the story believable?',
          options: [
            { text: 'The specific tickets the scripts fixed and who noticed them', correct: true, why: 'Specifics are what an interviewer can write down and probe.' },
            { text: '“I’ve always been passionate about technology.”', why: 'Anyone can say it; it is not evidence.' },
            { text: 'A list of every language learned since', why: 'A list is not a story.' },
          ],
        },
        {
          id: 'bh-story-help-desk-q3',
          kind: 'choice',
          level: 2,
          prompt: 'How long should the help-desk part be in an answer about a backend system?',
          options: [
            { text: 'A sentence, as context; the help-desk story is for growth questions', correct: true, why: 'Match the story to the question; context earns one line.' },
            { text: 'Half the answer, because it is unusual', why: 'Unusual is a hook, not the main event.' },
            { text: 'Leave it out of every answer', why: 'It is a strength; it just belongs to the right question.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-story-help-desk-r1',
          prompt: 'Tell me about a time you pushed yourself to grow beyond your role.',
          seconds: 90,
          outline: ['The role and the repeated problem', 'What you learned and built', 'Who noticed and what followed', 'The step it led to', 'One learning'],
          model: "Before I was an engineer I spent two years on the IT help desk for a library system with 40 branches. Every week the same three tickets came in, and two of them were fixed by the same steps every time.\n\nSo I taught myself Python in the evenings and wrote scripts that fixed those two automatically: one reset a stuck print queue, the other rebuilt a branch's catalog cache. The weekly count of those tickets went to almost zero.\n\nThe systems team noticed and asked me to help with their internal tools, which I did for about six months alongside the help desk. Those tools were the portfolio that got me my first backend role, at Brightside Clinics. What I took from it is that I learn fastest by fixing something real.",
          pitfalls: ['Apologizing for the path', 'No concrete evidence', 'Running long on the early years'],
          followUps: ['What was the hardest part of teaching yourself?', 'What did support teach you that you still use?'],
        },
      ],
      minutes: 10,
    },
    {
      id: 'bh-story-side-project',
      title: 'Tidewatch: owning it end to end, and the night the alerts stopped',
      hook: 'A failure and ownership story from a side project: Sam’s own mistake, a real consequence, a fix, and a change Sam still makes.',
      explain: {
        story: {
          body: [
            "Tidewatch is a small uptime monitor Sam built in Go and runs on one server, checking a few dozen websites for friends and local groups. Sam built it, deploys it and is the only one on call.",
            "One night its logs filled the disk. The checker stopped, and nothing noticed, because the monitor had no monitor. A friend's shop site was down for three hours before anyone knew. The mistake was Sam's: no log rotation, and no alert on disk space.",
          ],
          takeaway: 'Own the mistake, show the fix, name the change you still make.',
        },
        visual: {
          body: ['The skeleton, with a time budget for a 120 second telling: about 20 percent on the failure, 50 on the response, 30 on what changed.'],
          code: `S  (15 s) Tidewatch: uptime monitor, Go + SQLite, one server
T  (5 s)  It is mine end to end, including on-call
A  (60 s) 1. Logs filled the disk; the checker stopped silently
          2. A site was down 3 hours unnoticed
          3. Fixed: log rotation, disk alert at 80 percent
          4. A second, independent monitor checks Tidewatch
R  (20 s) No silent stop since; the alert fired once, early
L  (20 s) Limits and alerts go in before load, not after`,
        },
        math: {
          body: [
            "The facts: the disk filled, checks stopped for about six hours, one site was down three hours without an alert; the fix was log rotation, a disk alert at 80 percent and a second monitor; the disk alert has fired once since, days before the disk would have filled.",
            "A failure story needs a mistake that was yours, a real consequence, what you did, and what you changed for good. Blaming the hosting provider would turn it into a story about someone else.",
            "Categories: failure, ownership, dive deep.",
          ],
          formula: 'Failure = my mistake + consequence + my response + permanent change (20/50/30)',
        },
      },
      checks: [
        {
          id: 'bh-story-side-project-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which part makes this a failure story rather than an incident report?',
          options: [
            { text: 'Sam owns the cause: no log rotation and no disk alert were Sam’s decisions', correct: true, why: 'A failure story needs a mistake that is yours.' },
            { text: 'The number of sites monitored', why: 'Context, not ownership.' },
            { text: 'The programming language used', why: 'Irrelevant to the failure.' },
          ],
        },
        {
          id: 'bh-story-side-project-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which learning is strongest?',
          options: [
            { text: '“Limits and alerts go in before I add load, not after the first outage.”', correct: true, why: 'It is a specific change in behavior, and it can be checked.' },
            { text: '“I learned to be more careful.”', why: 'Not a change anyone could see.' },
            { text: '“Side projects are risky.”', why: 'A conclusion about projects, not about what Sam does differently.' },
          ],
        },
        {
          id: 'bh-story-side-project-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Is a side project a fair source for an ownership story?',
          options: [
            { text: 'Yes, when you really run it: you made the decisions, carried the on-call, and can go deep on what broke', correct: true, why: 'Ownership is about who decides and who fixes, and a side project you operate is all yours.' },
            { text: 'No, only paid work counts', why: 'Interviewers accept real ownership wherever it happened; say clearly that it is a side project.' },
            { text: 'Only if it made money', why: 'Revenue is not the test; real users and real decisions are.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-story-side-project-r1',
          prompt: 'Tell me about a time you failed.',
          seconds: 120,
          outline: ['What the project is and that it is yours', 'The mistake, owned', 'The consequence', 'What you did that night and after', 'What you do differently now'],
          model: "I built and run a small uptime monitor called Tidewatch, in Go on one server, for a few dozen websites of friends and local groups. I'm the only person on call for it.\n\nOne night its logs filled the disk and the checker stopped. Nothing told me, because the monitor itself wasn't monitored, and a friend's shop site was down for three hours before anyone knew. That was my mistake: I'd never set up log rotation or an alert on disk space.\n\nThe next morning I cleared the disk, added log rotation, and added an alert that pages me at 80 percent full. Then I set up a second, independent monitor that checks Tidewatch every five minutes, so a silent stop gets noticed. I also told my friend exactly what happened.\n\nThe disk alert has fired once since, days before it would have filled. What I do differently now is put limits and alerts in before I add load, not after the first outage.",
          pitfalls: ['Blaming the hosting provider', '“I learned to be more careful”', 'Spending most of the time on the failure itself'],
          followUps: ['Why didn’t you have alerting from the start?', 'What else could fail silently?', 'How would this change with paying customers?'],
        },
      ],
      minutes: 12,
    },
    {
      id: 'bh-story-map',
      title: 'Mapping stories to failure, conflict, disagreement and ambiguity',
      hook: 'Map each story to the kinds of question it can answer once, and any phrasing finds a story. Then find the empty columns and mine real friction for them.',
      explain: {
        story: {
          body: [
            "Interviewers ask the same few categories in many disguises. “A time you failed”, “a mistake” and “something you would do differently” are one category. “A conflict”, “a disagreement”, “pushback” and “a difficult coworker” are another. Map your stories to categories once, and you can answer any phrasing.",
            "Most resumes are rich in impact and thin on conflict and failure; resumes list successes. The friction usually hides inside them: who questioned the shared library, the shape argument on the booking API, an estimate that slipped.",
            "Mining is not inventing. You are looking for real moments of tension you have not thought of as stories yet. If, after honest digging, a category is empty, use the honest-gap ladder instead of making one up.",
          ],
          takeaway: 'Same categories, many phrasings. Mine real friction; never invent it.',
        },
        visual: {
          body: ['Sam’s map. P is the primary fit, S a secondary fit if the details support it, and ? means it only works if real friction existed.'],
          code: `Story                    Failure  Conflict  Disagree  Ambiguity  Mgr-disagree
Carrier-import library      -        ?         ?         S          ? (approval)
Tracking API 30-60%         -        -         -         -          -
Delay-alert ML POC          -        -         ?         P          -
Booking API contracts       -        ?         P         -          -
Help desk to developer      -        -         -         -          -
Tidewatch disk outage       P        -         -         S          -

Mining questions for the ? cells:
  Who questioned or pushed back on this?   Did I change my mind?
  Did anything slip, break or get redone?  What would I do differently?`,
          takeaway: 'Turn each ? into a yes (with real details) or a no.',
        },
        math: {
          body: [
            "A conflict or disagreement story needs: a real difference on substance, not personality; the other view stated fairly; what you did to resolve it (talk one to one, bring data, prototype, compromise, or escalate together); the outcome; and the working relationship afterwards.",
            "A failure story needs: a mistake that was yours, not someone else’s; a real consequence; what you did about it; and what you changed permanently. About 20 percent on the failure, 50 percent on the response, 30 percent on what changed.",
            "An ambiguity story needs: what was unclear, how you made it clear enough to act, the decision you made with incomplete information, and how you reduced risk while unsure.",
          ],
          formula: 'Conflict  = substance + their view fairly + your resolution + outcome + relationship after\nFailure   = my mistake + consequence + my response + permanent change (20/50/30)\nAmbiguity = what was unclear + how I clarified + decision + risk control',
        },
        example: {
          body: [
            "Sam has no manager-disagreement story yet. The honest answer is: “I haven’t had a serious disagreement with a manager; the closest is when my manager asked who would own the shared library, and I [what really happened].” A small real story beats a dramatic invented one.",
            "Build your own map the same way: one row per story, one column per category, and every ? either mined into a real story or left empty on purpose.",
          ],
          takeaway: 'Scaffolds are for real events only.',
        },
      },
      checks: [
        {
          id: 'bh-story-map-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which of Sam’s stories is the clearest fit for “Tell me about a time you failed”?',
          options: [
            { text: 'The Tidewatch disk outage', correct: true, why: 'It has a mistake Sam owns, a consequence, a fix and a lasting change.' },
            { text: 'The 30 to 60 percent API work', why: 'A success story with no failure in it as told.' },
            { text: 'The carrier-import library', why: 'A success story; it only becomes a failure story if something really went wrong.' },
          ],
        },
        {
          id: 'bh-story-map-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which story best fits “Tell me about a decision you made with incomplete information”?',
          options: [
            { text: 'The delay-alert proof of concept', correct: true, why: 'No agreed definition and no labels at the start: classic incomplete information.' },
            { text: 'The help-desk story', why: 'A growth story, not a decision under incomplete information.' },
            { text: 'The API performance story', why: 'The problem was measurable from the start; it is a dive-deep story.' },
          ],
        },
        {
          id: 'bh-story-map-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You have no obvious conflict story. What is the best way to find one?',
          options: [
            { text: 'Go through each real story asking who pushed back, where you changed your mind, and what got redone', correct: true, why: 'Real friction usually hides inside success stories.' },
            { text: 'Combine details from a few colleagues’ conflicts into one story', why: 'That is fabrication, and follow-ups will expose it.' },
            { text: 'Say “I get along with everyone, so I don’t have conflicts”', why: 'Interviewers read that as low self-awareness or avoidance.' },
          ],
        },
        {
          id: 'bh-story-map-q4',
          kind: 'choice',
          level: 3,
          prompt: "What's missing from this conflict story?",
          context: `"The mobile lead and I disagreed about the API shape for the
booking screen. I explained why my design was better, and we went
with mine. It shipped on time."`,
          options: [
            { text: 'Their view stated fairly, how it was actually resolved beyond explaining, and the relationship afterwards', correct: true, why: 'As told, it is “I was right and won”. Interviewers want listening, resolution and a healthy relationship.' },
            { text: 'Nothing; it is complete', why: 'It has a disagreement and an outcome, but none of the signals conflict questions score.' },
            { text: 'A bigger number for the result', why: 'The gap is in the resolution and empathy, not the metric.' },
          ],
        },
      ],
      minutes: 14,
    },
  ],
  boss: [
    {
      id: 'bh-stories-q1',
      kind: 'choice',
      level: 3,
      prompt: 'An Amazon interviewer asks a Dive Deep question. Which of Sam’s stories and which emphasis fit best?',
      options: [
        { text: 'The API performance story, emphasizing measuring first, the query plans and measuring each fix', correct: true, why: 'Dive Deep is about getting to the root through data, which is that story’s method.' },
        { text: 'The help-desk story, emphasizing motivation', why: 'A good growth story, but it shows little technical investigation.' },
        { text: 'The carrier-import library, emphasizing adoption', why: 'Adoption is influence evidence, not dive-deep evidence.' },
      ],
    },
    {
      id: 'bh-stories-q2',
      kind: 'multi',
      level: 3,
      prompt: 'Which of these could Sam say as stated? Select all that apply.',
      options: [
        { text: 'Two other teams adopted the import library', correct: true, why: 'Measured and true in the story.' },
        { text: 'Three endpoints got 30 to 60 percent faster, by median response time at shift start', correct: true, why: 'A number with its method.' },
        { text: 'The model cut false delay alerts in half', why: 'No: half is the target. The back test showed about 40 percent fewer, and it is not in production.' },
        { text: 'Tidewatch never goes down', why: 'Unmeasured and contradicted by the story itself.' },
      ],
    },
    {
      id: 'bh-stories-q3',
      kind: 'choice',
      level: 3,
      prompt: 'Sam told the import-library story to the first interviewer as initiative. The third interviewer asks about disagreeing with another team. Best choice?',
      options: [
        { text: 'The booking API contracts story', correct: true, why: 'It fits disagreement directly and gives the debrief fresh evidence.' },
        { text: 'Retell the import library with the approval part stressed', why: 'Approval was not a disagreement, and the debrief would hear the same story twice.' },
        { text: 'The API performance story', why: 'It has no disagreement in it.' },
      ],
    },
  ],
};
