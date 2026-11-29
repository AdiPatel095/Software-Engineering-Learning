import type { Unit } from '../../types.ts';

export const coAmazon: Unit = {
  id: 'co-amazon',
  track: 'companies',
  title: 'Amazon playbook',
  icon: 'AMZ',
  blurb: 'The SDE II loop, all 16 Leadership Principles mapped to your stories, and the scripts you say out loud.',
  concepts: [
    {
      id: 'co-amazon-loop',
      title: 'The Amazon loop',
      hook: "Amazon runs an online assessment, then about four 55-minute interviews where every round also tests Leadership Principles, so you prepare stories as seriously as code.",
      predict: {
        prompt: 'In an Amazon coding round, roughly how much of the hour do you think goes to behavioral (Leadership Principle) questions?',
        options: ['Almost none: coding rounds are pure coding', 'A few minutes at the end', 'Often half or more'],
        reveal: "Candidates consistently report that LP questions come up in every round and often take more than half the time, including in coding and design rounds. That is why Amazon weighs behavioral prep more heavily than most companies.",
      },
      explain: {
        story: {
          body: [
            "Think of Amazon's loop as several separate auditions where each judge has been handed a short list of Leadership Principles to score. The coding problem is one part of the audition. Your stories about past work are the other part, and they come up in every room.",
            "The process starts with an online assessment (OA), then a loop that Amazon's official SDE II prep page describes as four 55-minute interviews. Candidates in 2025-2026 report four or five, usually two coding, one system design, and one low-level (object-oriented) design or extra coding round.",
            "One interviewer is usually a Bar Raiser, someone from outside the hiring team whose job is to keep the hiring bar consistent. That is reported widely by candidates, though Amazon's own prep page does not mention it. Formats change, so confirm the exact shape with your recruiter.",
          ],
          takeaway: 'Every Amazon round is half audition on code, half audition on Leadership Principles.',
        },
        visual: {
          body: [
            'Draw the pipeline left to right: OA, then the loop, then a decision. Under each loop round, write the LPs that interviewer might own; you will not be told which, but every round has some.',
            'The OA itself has three timed sections. Many candidates rush the design-scenario section because they spent their energy on the coding questions; budget for all three.',
          ],
          code: `Online assessment [official prep page]
  90 min  coding: 2 questions
  20 min  "Systems Design scenarios"
   8 min  Work Style Survey (LP-based)
  (2026 reports [M]: some OAs add a "repository repair"
   task: fix failing tests in a small codebase)
        |
        v
Loop: "four 55-minute interviews" [official]; 4-5 reported
  [coding] [coding] [system design] [OOD or coding]
     LPs     LPs         LPs            LPs
  one interviewer is often the Bar Raiser (reported)
        |
        v
Decision "within 5 business days" [official]`,
          takeaway: 'OA (coding + design scenarios + work style), then about four 55-minute rounds, all with LPs.',
        },
        math: {
          body: [
            'Official numbers from the SDE II prep page: OA is 90 minutes for two coding questions, 20 minutes of systems design scenarios and an 8-minute Work Style Survey. The loop is four 55-minute interviews, and the outcome comes within 5 business days.',
            "Mid-level is L5, titled SDE II. With about two years of professional experience you sit near the SDE I / SDE II line, so ask the recruiter which level the role is scoped at. One Bar Raiser estimated 10-15% of candidates are down-leveled; that is a single source, so treat it as a rough signal.",
            'AI policy: banned by default. Internal guidelines reported in February 2025 say "please do not use gen AI tools during your interview unless explicitly permitted," and breaking that can disqualify you. The exception is a newer coding assessment (announced around January 2026) where you work with an interactive AI assistant that Amazon provides; use only that assistant, and only when the platform offers it.',
          ],
          formula: 'OA      = 90 min (2 coding) + 20 min (design scenarios) + 8 min (work style)\nLoop    = 4 x 55 min (official), 4-5 reported\nLevel   = L5 / SDE II (mid-level)\nResult  = within 5 business days\nAI      = banned unless explicitly permitted; Amazon-provided assistant only in that variant',
          takeaway: 'Know the official numbers; label the reported ones as reported.',
        },
        example: {
          body: [
            "A typical 55-minute coding round, as candidates describe it: 5 minutes of introductions, 15 to 25 minutes of LP questions with follow-ups, then 25 to 30 minutes for one LeetCode-medium problem such as a BFS over a grid or merging intervals. That leaves little slack, so your stories must be tight and your code must be ready to write.",
            'Amazon\'s prep page asks for "syntactically correct code—no pseudo code." So talk through your approach in plain words first, get a nod, then write real Java with correct types, imports you would need and edge cases handled. Pseudocode that you plan to "clean up later" reads as incomplete.',
            "The LP part is scored on specifics. Use STAR (situation, task, action, result) with a number in the result, and say \"I\" for what you did. Expect the interviewer to dig two levels deep: \"What exactly did you change?\" then \"How did you know it worked?\"",
          ],
          takeaway: 'Short STAR stories plus real, compilable Java in about 30 minutes is the round.',
        },
      },
      checks: [
        {
          id: 'co-amazon-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: "How does Amazon's official SDE II prep page describe the loop?",
          options: [
            { text: 'Four 55-minute interviews', correct: true, why: "That is the official wording. Candidates report four or five rounds, so confirm with your recruiter." },
            { text: 'Six 45-minute interviews over two days', why: 'That is closer to how OpenAI describes 4-6 hours of finals. Amazon officially says four 55-minute interviews.' },
            { text: 'Three coding rounds and a hiring committee review', why: 'The hiring committee is Google. Amazon uses a loop with a Bar Raiser rather than a separate committee of non-interviewers.' },
          ],
        },
        {
          id: 'co-amazon-loop-q2',
          kind: 'choice',
          level: 1,
          prompt: 'You are in a standard Amazon loop coding round. Can you use ChatGPT or Copilot?',
          options: [
            { text: 'No. Gen AI tools are not allowed unless explicitly permitted, and using them can disqualify you', correct: true, why: 'Internal guidelines reported in 2025 say exactly this, and an Amazon spokesperson confirmed candidates must acknowledge the rule.' },
            { text: 'Yes, Amazon encourages AI tools in all rounds since 2026', why: "Amazon added one assessment variant with its own AI assistant. That is an exception, not the default, and it never covers outside tools." },
            { text: 'Yes, as long as you say out loud that you are using it', why: 'Disclosure does not make it allowed. The rule is no gen AI unless explicitly permitted.' },
          ],
        },
        {
          id: 'co-amazon-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Twenty minutes into the coding part, you have an approach and the interviewer says "go ahead." What should you write?',
          options: [
            { text: 'Real, syntactically correct Java, narrating as you go', correct: true, why: 'Amazon\'s prep page asks for "syntactically correct code—no pseudo code." Narrating keeps the interviewer able to follow and give hints.' },
            { text: 'Pseudocode first, then translate it if time allows', why: 'Time rarely allows, and pseudocode is explicitly not what Amazon asks for. Plan in words, then write real code once.' },
            { text: 'Just the core function body, skipping types and edge cases to save time', why: 'Missing types and edge cases read as incomplete code. Handle empty input and bounds; they are cheap signals of standards.' },
          ],
        },
        {
          id: 'co-amazon-loop-q4',
          kind: 'choice',
          level: 2,
          prompt: 'How confident should you be that a Bar Raiser will be in your loop?',
          options: [
            { text: "Fairly confident: candidates widely report one, but Amazon's own prep page doesn't mention it", correct: true, why: 'This is a medium-confidence fact: many consistent reports, no official statement on that page. State it that way and do not build your plan around spotting who it is.' },
            { text: 'Certain: it is printed in the official interview schedule', why: 'The official SDE II prep page does not mention the Bar Raiser. Be precise about what is official versus reported.' },
            { text: "Unlikely: Bar Raisers were discontinued years ago", why: 'No research supports that. 2025-2026 candidate accounts still describe a Bar Raiser from outside the hiring team.' },
          ],
        },
        {
          id: 'co-amazon-loop-q5',
          kind: 'multi',
          level: 3,
          prompt: 'You get the OA link. Which plans match what the official prep page and 2026 reports say? Select all that apply.',
          options: [
            { text: 'Budget energy for the 20-minute systems design scenarios after the 90-minute coding section', correct: true, why: 'The design scenarios are a separate official section and easy to neglect after the coding part.' },
            { text: 'Answer the Work Style Survey with the Leadership Principles in mind, honestly and consistently', correct: true, why: 'The 8-minute survey is tied to the LPs. Consistent, honest answers matter more than trying to game it.' },
            { text: 'Practice fixing failing tests in a small unfamiliar codebase', correct: true, why: 'Some 2026 reports describe a "repository repair" task. It is medium confidence, and the practice helps elsewhere too.' },
            { text: 'Skip the coding section if the design section looks easier', why: 'Both coding questions count. Skipping a section is never a good trade.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'co-amazon-values',
      title: 'The 16 Leadership Principles, mapped to your stories',
      hook: 'Each interviewer owns a few of the 16 Leadership Principles, so you need a story ready for every one and you need to recognise which principle a question is really probing.',
      explain: {
        story: {
          body: [
            "Amazon publishes 16 Leadership Principles (LPs) and assigns specific ones to each interviewer. A question like \"Tell me about a time you simplified something\" is the interviewer checking off Invent and Simplify; they will dig until they find out whether you actually did it.",
            "You do not need 16 separate stories. You need 8 to 10 strong ones, each told so it can be pointed at two or three principles. Sam's carrier-import library, for example, can be Invent and Simplify, Deliver Results or Think Big depending on which part is stressed.",
            'One source says weak Dive Deep answers are the most common reason for a No at SDE II. That is a single source, but it matches the pattern: vague answers fail. Every story needs the specific thing you looked at, the specific change you made, and a number.',
          ],
          takeaway: 'Eight to ten detailed stories, each aimed at two or three LPs, cover all sixteen.',
        },
        math: {
          body: [
            "These are the 16 principle names exactly as Amazon publishes them. The one-line meanings after each are short paraphrases, not Amazon's full text; read the full wording on amazon.jobs before the loop.",
            "Two were added in 2021 (Strive to be Earth's Best Employer; Success and Scale Bring Broad Responsibility). They come up less often for SDE II, but a short ready answer still helps.",
          ],
          formula: "1  Customer Obsession          start from the customer and work backwards\n2  Ownership                   act for the long term; never say \"not my job\"\n3  Invent and Simplify         find simpler ways; reuse ideas from anywhere\n4  Are Right, A Lot            good judgment; seek views that disprove yours\n5  Learn and Be Curious        keep learning, explore new things\n6  Hire and Develop the Best   raise the bar; coach others\n7  Insist on the Highest Standards  fix defects so they stay fixed\n8  Think Big                   bold direction beyond the obvious\n9  Bias for Action             speed matters; many decisions are reversible\n10 Frugality                   more with less; constraints breed invention\n11 Earn Trust                  listen, be candid, admit mistakes\n12 Dive Deep                   know the details; audit often\n13 Have Backbone; Disagree and Commit  challenge, then commit fully\n14 Deliver Results             key inputs, right quality, on time\n15 Strive to be Earth's Best Employer  safer, more productive teams\n16 Success and Scale Bring Broad Responsibility  weigh wider impact",
          takeaway: 'Learn the 16 names verbatim; paraphrase the meanings in your own words.',
        },
        visual: {
          body: [
            'Picture a grid: your stories down the side, the 16 LPs across the top. Mark the primary principle for each story with a P and secondary fits with an s. A good bank has at least one P in every column you are likely to be asked. The grid below is Sam’s, the sample learner’s.',
            'Gaps show where to write a new story. Have Backbone; Disagree and Commit is the usual gap, so the scripts concept has a template for it. Bracketed items are details you still need to fill in from memory.',
          ],
          code: `Story                                   Primary LP        Also fits
Carrier-import library (2 weeks)        Invent & Simplify Deliver Results, Think Big, Bias for Action
Tracking API tuning (30-60%)            Dive Deep         Insist on Highest Standards, Customer Obs.
Delay-alert ML POC (target: half)       Think Big         Are Right A Lot, Learn and Be Curious
Booking API contracts (300 clinics)     Customer Obs.     Deliver Results, Earn Trust, Backbone
Help desk -> developer                  Learn & Curious   Ownership, Customer Obs.
Tidewatch: built and run, disk outage   Ownership         Frugality, Dive Deep (incident), Bias for Action
[a disagreement you had]                Backbone; D&C     Earn Trust, Are Right A Lot`,
          takeaway: 'Map every story to one primary LP and two backups, then fill the gaps.',
        },
        example: {
          body: [
            "Customer Obsession: \"Tell me about a time you went above and beyond for a customer.\" Sam uses the API tuning: dispatchers waited on the shipment page at every shift start, and the fix started from their complaint. The booking API also works; the customer is the clinic staff on slow networks.",
            "Ownership: \"A time you took on something outside your job.\" The carrier-import library, or running Tidewatch alone, including its outage. Invent and Simplify: the import library, one library instead of an importer per carrier. Are Right, A Lot: a call made with incomplete data on the ML proof of concept, such as how a real delay was defined.",
            "Learn and Be Curious: teaching yourself to program on a help desk, or learning enough ML for the delay-alert proof of concept. Hire and Develop the Best: pairing with the teams that adopted the library. Insist on the Highest Standards: measuring every performance fix on its own. Think Big: designing the library for every future carrier, not only the next one, or the target of half the false alerts.",
            "Bias for Action: the library's first version in two weeks. Frugality: Tidewatch runs on one small server for a few dozen sites. Earn Trust: telling a friend exactly what happened when their site went unmonitored. Dive Deep: the 30-60% API gains, told down to the query plan. Have Backbone: the booking API's shape, argued with data. Deliver Results: the library in two weeks, adopted by two teams. Success and Scale: dispatchers no longer ignoring delay alerts.",
          ],
          takeaway: 'Every LP needs a story from your own resume; the bracketed ones need your real details.',
        },
      },
      checks: [
        {
          id: 'co-amazon-values-q1',
          kind: 'choice',
          level: 2,
          prompt: 'A candidate gives this answer. Which Leadership Principle does it demonstrate most directly?',
          context: '"The approval screen was slow, so I pulled the execution plans for the three queries behind it. One was scanning the whole table because the filter column had no index, and the controller was calling it once per row. I added the index, batched the calls, and the endpoint got about 40% faster."',
          options: [
            { text: 'Dive Deep', correct: true, why: 'Execution plans, the specific missing index and the per-row calls: this is knowing the details and auditing them. It is the principle reported as the most common SDE II gap.' },
            { text: 'Think Big', why: 'Think Big is about bold direction and scope. This answer is valuable precisely because it is narrow and detailed.' },
            { text: 'Frugality', why: 'Speeding up a query can save resources, but nothing here is about doing more with less budget. The evidence is investigation depth.' },
            { text: 'Hire and Develop the Best', why: 'No one is being coached or hired. This is individual technical investigation.' },
          ],
        },
        {
          id: 'co-amazon-values-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Sam tells the carrier-import story: instead of each team writing a new importer for every carrier, Sam built one reusable library in two weeks. Which LP is this primarily aimed at?',
          options: [
            { text: 'Invent and Simplify', correct: true, why: 'Replacing many one-off importers with one reusable library is the core of Invent and Simplify. Deliver Results and Bias for Action are good secondary angles.' },
            { text: 'Have Backbone; Disagree and Commit', why: 'Nothing in the story involves disagreement. Save that LP for a story with a real conflict of views.' },
            { text: "Strive to be Earth's Best Employer", why: "That LP is about making work safer and better for employees. A reusable library helps teams, but its main signal is simplification." },
          ],
        },
        {
          id: 'co-amazon-values-q3',
          kind: 'multi',
          level: 2,
          prompt: 'The interviewer asks Sam for an Ownership story. Which of Sam’s stories fit well? Select all that apply.',
          options: [
            { text: 'Proposing and building the carrier-import library nobody had asked for', correct: true, why: 'Seeing repeated work across teams and fixing it, rather than waiting for someone else, is acting like an owner.' },
            { text: 'Building and running Tidewatch, including its overnight outage', correct: true, why: 'Built it and runs it: the clearest ownership story Sam has, with a real incident and fix.' },
            { text: 'Being assigned a ticket and closing it on time', why: 'Doing assigned work on time is expected. Ownership means going beyond scope or taking the long-term view.' },
            { text: 'Automating recurring help-desk tickets instead of fixing them by hand every week', correct: true, why: 'Taking responsibility for problems instead of only routing tickets is an Ownership angle, with Learn and Be Curious as backup.' },
          ],
        },
        {
          id: 'co-amazon-values-q4',
          kind: 'choice',
          level: 3,
          prompt: 'You finish a story with "...and we shipped it and the team was happy." The interviewer asks "What did you do specifically?" What went wrong?',
          options: [
            { text: 'The story used "we" and had no measurable result, so your own actions and impact are unclear', correct: true, why: 'Amazon scores your actions and results. Say "I" for your part and close with a number or concrete outcome.' },
            { text: 'Nothing; the interviewer always asks that to fill time', why: 'Follow-ups probe gaps. This one says your role was not clear.' },
            { text: 'You should have named the LP you were demonstrating', why: 'Naming the LP is unnecessary and can sound rehearsed. Clear actions and results show it for you.' },
          ],
        },
        {
          id: 'co-amazon-values-q5',
          kind: 'choice',
          level: 3,
          prompt: '"Tell me about a time you were wrong." Which principle is most likely being probed, and what does a strong answer include?',
          options: [
            { text: 'Are Right, A Lot (and Earn Trust): what you believed, the evidence that proved you wrong, how you changed course and told people', correct: true, why: 'The principle includes seeking out views that disprove your own. A real mistake, owned and corrected, is the signal.' },
            { text: 'Deliver Results: show the project still shipped on time', why: 'Shipping anyway avoids the question. They want to see how you handle being wrong.' },
            { text: 'Customer Obsession: explain that the customer requirement was unclear', why: 'Blaming unclear requirements dodges the mistake. It reads as low ownership.' },
          ],
        },
      ],
      minutes: 25,
    },
    {
      id: 'co-amazon-scripts',
      title: 'Your Amazon scripts',
      hook: 'Rehearse four answers out loud: a 60-second intro, why Amazon, a Disagree and Commit story, and a Dive Deep story, each with the follow-ups Amazon is known for.',
      explain: {
        story: {
          body: [
            "At Amazon the intro is not small talk. It sets up the stories you will tell later, so lead with something a customer depended on and one number you can defend under follow-up questions.",
            "Find the angle where you already work the Amazon way. For Sam it is: builds it and runs it (Tidewatch), measures before changing anything (the API work), and fixes repeated work for other teams (the import library). Say that plainly, then let the stories prove it.",
          ],
          takeaway: 'Intro = customer outcome + one number + you own what you build.',
        },
        math: {
          body: [
            'The 60-second intro skeleton: now (15 s), proof with a number (20 s), path (10 s), how you work with AI agents and own the verification (5 s), bridge to Amazon (10 s). At a natural pace that is about 150 words.',
            'A STAR story for an LP question runs about 2 minutes: situation and task in 20-30 seconds, actions in about 60 (the part they score), result with a number in 15-20, and one line on what you learned. Then expect two levels of follow-up.',
          ],
          formula: 'Intro: 15 s now + 20 s proof + 10 s path + 5 s AI + 10 s bridge = 60 s (~150 words)\nSTAR:  S+T 25 s | A 60 s | R 20 s | lesson 10 s = ~2 min',
        },
        example: {
          body: [
            'Follow-up drill. After any story, answer these two levels deep without notes: "What exactly did you do, versus the team?" then "What data told you it worked?" then "What would you do differently?" If any answer is vague, the story needs more detail before the loop.',
            'Questions to ask the interviewer, from the research: "Which Leadership Principles does this team find hardest to live up to?" "What does on-call look like, and what was the last COE?" (a Correction of Error is Amazon\'s post-incident review). "How does the team decide between building something and using an internal service?" "What separates SDE II from SDE III here?"',
          ],
          takeaway: 'Drill every story two follow-ups deep, and close with a sharp question about on-call or COEs.',
        },
      },
      checks: [
        {
          id: 'co-amazon-scripts-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which opening line best fits an Amazon intro?',
          options: [
            { text: '"I build the Java services behind the platform that tracks every shipment and flags the late ones, and I made its busiest endpoints 30 to 60 percent faster."', correct: true, why: 'It leads with what the system does for its users and a number you can defend, which is what Amazon expects.' },
            { text: '"I am passionate about technology and have always loved coding."', why: 'Generic and unverifiable. It gives the interviewer nothing to dig into.' },
            { text: '"I have worked with React, Java, Spring Boot, PostgreSQL, Python, Django, Go and MySQL."', why: 'A stack list without an outcome. Put the stack inside a sentence about what you built and for whom.' },
          ],
        },
        {
          id: 'co-amazon-scripts-q2',
          kind: 'choice',
          level: 2,
          prompt: 'In a Disagree and Commit story, the decision went against you. What must the second half of the story show?',
          options: [
            { text: 'That you committed fully: what you did to make the chosen approach succeed, and how it turned out', correct: true, why: 'The principle is "disagree, then commit wholly." Interviewers listen for real commitment after the call, not quiet resistance.' },
            { text: 'That you were eventually proven right', why: 'Being right later is a nice twist, but the signal is how you behaved after the decision. "I told you so" endings hurt.' },
            { text: 'That you escalated to a director to overturn it', why: 'Escalating after a fair decision shows the opposite of commit. Disagreement belongs before the decision.' },
          ],
        },
        {
          id: 'co-amazon-scripts-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You have 10 minutes left and the interviewer asks if you have questions. Which is strongest?',
          options: [
            { text: '"What does on-call look like here, and what was the last COE about?"', correct: true, why: 'It shows you care about operating what you build, and COEs are a real Amazon mechanism. You also learn a lot about the team.' },
            { text: '"What does Amazon do?"', why: 'Signals no preparation.' },
            { text: '"How soon can I transfer to another team?"', why: 'It signals you are already planning to leave the team you are interviewing for.' },
          ],
        },
        {
          id: 'co-amazon-scripts-q4',
          kind: 'choice',
          level: 3,
          prompt: 'You have no measured number for a story yet. What should you do before the loop?',
          options: [
            { text: 'Find the real figure (tickets, timings, adoption) or describe the outcome concretely without a number', correct: true, why: 'Invented numbers collapse under follow-up and break Earn Trust. A real proxy or an honest concrete outcome is better.' },
            { text: 'Estimate a plausible percentage; interviewers cannot check it', why: 'They will probe how you measured it, and a made-up number falls apart. It is also dishonest.' },
            { text: 'Drop the story entirely', why: 'A strong story without a number is still useful. Look for a real measure first.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-amazon-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: software engineer at Acme Freight, Java/Spring Boot, PostgreSQL, the shipment-tracking platform',
            'Proof: reusable carrier-import library in two weeks, adopted by two teams; 30-60% faster endpoints',
            'Path: booking API at Brightside Clinics, before that an IT help desk; no CS degree, learn fast',
            'How I work: measure first, and I own what I ship (tests, review, production behavior)',
            'Bridge: Amazon builds it and runs it, which is how I already work',
          ],
          model: "I'm a software engineer at Acme Freight, working in Java and Spring Boot with PostgreSQL on the platform that tracks shipments and flags the late ones. The piece I'm proudest of is a reusable library for importing carrier feeds that I built in two weeks; two other teams now use it instead of writing their own importers. I've also made our busiest endpoints 30 to 60 percent faster. Before that I was at Brightside Clinics building the booking API that about 300 clinics use, and before that I was on an IT help desk, which is what pulled me into engineering. I don't have a CS degree; I learned by building, and I learn fast. I own what I ship: tests, review and how it behaves in production. That's why Amazon appeals to me. You build it and you run it, and that's how I already work.",
          pitfalls: ['Listing technologies without an outcome', 'Apologising for not having a CS degree instead of framing it as learning fast', 'Running past 75 seconds'],
          followUps: ['Walk me through the import library. What made it reusable?', 'How did you measure the 30-60%?', 'What do you own end to end today?'],
        },
        {
          id: 'co-amazon-scripts-r2',
          prompt: 'Why Amazon?',
          seconds: 60,
          outline: [
            'Operational ownership: build it and run it, on-call and COEs',
            'Scale: systems where a 25% gain matters to millions of customers',
            'Written, mechanism-driven culture fits how I already document for AI agents and teams',
            'AI tooling: Amazon names Q, Cline and Kiro in its own newsroom; I want to work where that is mainstream',
            'Specific team or product: [the team and what draws you to it]',
          ],
          model: "Three reasons. First, ownership. At Amazon you build a service and you run it, on-call and all, and I already work that way: I run my own uptime monitor, and I took on the shared import library at work without being asked. Second, scale. When I make an endpoint 30 to 60 percent faster today it helps a few hundred dispatchers; at Amazon the same work reaches millions of customers. Third, the written culture. I wrote the guide other teams use to adopt my library, so mechanisms and clear documents already feel natural to me. For this role specifically, [the team, and what about its product or customers draws you].",
          pitfalls: ['Generic praise ("Amazon is a great company")', 'Leading with pay or brand', 'Not naming the team'],
          followUps: ['Which Leadership Principle resonates most with you, and why?', 'What do you know about this team?'],
          draft: true,
        },
        {
          id: 'co-amazon-scripts-r3',
          prompt: 'Tell me about a time you disagreed with your team or manager and then committed.',
          seconds: 150,
          outline: [
            'Situation: the decision and what was at stake, in two sentences',
            'My position and the data behind it',
            'How I disagreed: privately, early, with evidence, to the person who owned the call',
            'The decision went the other way; what I did to commit fully',
            'Result with a concrete outcome, and what I learned',
          ],
          model: "At [your company], we were deciding [the decision, for example how to version an API]. [Who] wanted [their approach]. I thought [your approach] was safer because [your reason], and I had [the evidence: a test, a measurement, a past incident]. I set up a short conversation with [them] before the design was final, walked through the evidence, and asked what I was missing. They had a point I hadn't weighed, [their reason], and the team went with their approach. Once it was decided I treated it as my plan too: I [what you did to make it work, for example wrote the tests for the risky case you were worried about]. The result was [outcome]. What I took from it is to raise disagreements early, with data, and then put my full effort behind the call so the team only has one plan.",
          pitfalls: ['Choosing a trivial disagreement (tabs versus spaces)', 'Making the other person look foolish', 'An ending where you quietly did it your way anyway', 'No outcome'],
          followUps: ['What would you have done if you were sure it would fail?', 'How did you know it was time to commit?', 'Did your view turn out right?'],
          draft: true,
        },
        {
          id: 'co-amazon-scripts-r4',
          prompt: 'Tell me about a time you had to dig into the details to solve a problem.',
          seconds: 150,
          outline: [
            'Situation: what was slow and who it affected',
            'How I investigated: measured first, then read execution plans or traces',
            'The specific root cause',
            'The fix, and how I verified it did not break anything',
            'Result: 30-60% faster, how I measured it',
          ],
          model: "At Acme Freight, dispatchers were waiting on the shipment page at the start of every shift. Rather than guess, I measured where the time went: I timed every endpoint the page called and captured the PostgreSQL query plans for the slowest ones. The plans showed a sequential scan because a composite index was missing, and a loop that queried the database once per shipment. I added the index and replaced the loop with one batched query, then compared the responses before and after to make sure the results were identical. Response times dropped 30 to 60 percent depending on the endpoint, and I applied the same approach to the carrier lookup. The lesson I keep is to measure before changing anything; the slow part was not where I first assumed.",
          pitfalls: ['Saying "I optimized it" without the root cause', 'Not explaining how the gain was measured', 'Claiming a number you cannot back up'],
          followUps: ['What did the execution plan show exactly?', 'How did you make sure the change was safe?', 'What would you look at next?'],
          draft: true,
        },
      ],
      minutes: 25,
    },
  ],
  boss: [
    {
      id: 'co-amazon-q1',
      kind: 'choice',
      level: 3,
      prompt: 'You are offered the newer Amazon coding assessment that includes an interactive AI assistant. What is the right approach?',
      options: [
        { text: 'Use only the assistant the platform provides, check its output, and explain your reasoning', correct: true, why: 'That variant is officially described as working with an interactive AI assistant. Outside tools are still banned, and verification is what you are being watched for.' },
        { text: 'Since AI is allowed, also open your own coding agent in another window', why: 'Only the provided assistant is permitted. Outside gen AI tools remain a disqualification risk.' },
        { text: 'Avoid the assistant entirely to prove you can code alone', why: 'The variant is designed around using the assistant. Refusing it wastes the format; use it well and verify it.' },
      ],
    },
    {
      id: 'co-amazon-q2',
      kind: 'choice',
      level: 3,
      prompt: 'Which LP does this answer demonstrate most directly?',
      context: '"The AI security scan flagged [n] issues in a module my team did not originally write. Nobody was assigned to them, so I triaged them by severity, fixed the high ones first, added tests so they would not come back, and told the owning team what I changed."',
      options: [
        { text: 'Ownership', correct: true, why: 'Unassigned problems outside your own code, fixed with the long term in mind (tests) and communicated: textbook Ownership.' },
        { text: 'Bias for Action', why: 'There is speed here, but the defining signal is taking responsibility for something that was not yours.' },
        { text: 'Learn and Be Curious', why: 'Nothing in the answer is about learning or exploring something new.' },
        { text: 'Frugality', why: 'No resource constraint is described.' },
      ],
    },
    {
      id: 'co-amazon-q3',
      kind: 'multi',
      level: 2,
      prompt: 'Which of these are official, high-confidence facts about the Amazon SDE II process? Select all that apply.',
      options: [
        { text: 'The OA has 90 minutes for two coding questions', correct: true, why: 'Stated on the official SDE II prep page.' },
        { text: 'The loop is described as four 55-minute interviews', correct: true, why: 'Official wording; candidates report four or five.' },
        { text: 'Exactly 10-15% of candidates are down-leveled', why: 'That came from one Bar Raiser estimate. Low confidence, not an official fact.' },
        { text: 'Amazon asks for syntactically correct code, not pseudocode', correct: true, why: 'The prep page asks for "syntactically correct code—no pseudo code."' },
      ],
    },
    {
      id: 'co-amazon-q4',
      kind: 'choice',
      level: 3,
      prompt: 'Your Dive Deep story gets the follow-up "How did you know the 30% gain was real and not just a quiet day?" Best answer?',
      options: [
        { text: 'Describe the before-and-after measurement: same queries, comparable load, repeated runs, and what production timings showed afterwards', correct: true, why: 'Dive Deep is about the details of your evidence. A controlled comparison plus production confirmation answers the doubt directly.' },
        { text: '"The users said it felt faster."', why: 'Anecdote, not data. Amazon specifically probes when data and anecdote disagree.' },
        { text: '"My manager approved the change, so it was verified."', why: 'Approval is not measurement. It also hands ownership of the result to someone else.' },
      ],
    },
  ],
};
