import type { Unit } from '../../types.ts';

export const microsoftPlaybook: Unit = {
  id: 'co-microsoft',
  track: 'companies',
  title: 'Microsoft playbook',
  icon: 'MS',
  blurb: 'Team-designed loops, the "As Appropriate" round, and growth mindset as the behavioral lens.',
  concepts: [
    {
      id: 'co-microsoft-loop',
      title: 'The Microsoft loop',
      hook: 'Microsoft has no single loop: each team designs its own, so your first job is finding out which rounds you will get.',
      predict: {
        prompt: 'Your Microsoft loop ends with an extra interview with a senior leader that was not on the original schedule. What do you think that means?',
        options: ['Something went wrong and they want a second opinion', 'You are doing well and a senior person is making the final call', 'It is a random extra round every candidate gets'],
        reveal: 'Candidates (2025–2026) consistently describe this "As Appropriate" (AA) round as a strong positive signal: the team brings in a senior leader when the earlier rounds went well enough that a hire is on the table. It is still a real interview, so treat it seriously.',
      },
      explain: {
        story: {
          body: [
            "Think of Microsoft as many mid-sized companies sharing one HR system. Azure, Office, GitHub-adjacent orgs and CoreAI each decide how many rounds you get, what the rounds cover, and who sits in them.",
            "What stays fairly constant, according to candidates in 2025–2026: medium data structures and algorithms rounds, a low-level design round, behavioral questions woven through every round, and sometimes a final \"As Appropriate\" round with a senior leader. Growth mindset, the \"learn-it-all, not know-it-all\" idea, is the cultural lens every interviewer brings.",
            "Because loops vary, never prepare from someone else's loop alone. Ask your recruiter for the exact round list, and confirm everything here with them.",
          ],
          takeaway: 'Same company, different loops: confirm your round list with the recruiter first.',
        },
        visual: {
          body: [
            'Draw the pipeline left to right. Optional steps are in brackets; the loop rounds are interchangeable boxes whose mix the team chooses.',
            'The AA box at the end is drawn dashed: not everyone gets it, and getting it is usually good news.',
          ],
          code: `Recruiter
   |
[Codility OA: 90 min, 2 problems]      optional
   |
[Technical screen]                     more common at 62+
   |
Loop on Teams: 4-5 rounds x 45-60 min
   +-- DSA (medium)      x2-3
   +-- Low-level design  x1   (LRU cache, parking lot, elevator)
   +-- System design     x1   (usually 62+)
   +-- behavioral questions inside every round
   |
- - AA round (senior leader) - -       not always; strong signal
   |
Decision`,
          takeaway: 'Fixed spine, team-chosen middle, optional AA at the end.',
        },
        math: {
          body: [
            'Level mapping (candidate-reported [M]): mid-level is 61–62, titled SWE II. System design rounds usually start at 62. Promotion questions are framed as "62 to 63".',
            'Format facts reported by candidates (2025–2026): the optional Codility OA is 90 minutes for 2 problems; loop rounds are 45–60 minutes each, 4–5 of them, on Microsoft Teams.',
            'AI policy: Microsoft has published no company-wide candidate rule. Some orgs such as CoreAI and Copilot-adjacent teams reportedly run variants where GitHub Copilot is allowed [L]. Default assumption: AI is banned unless your interview packet says otherwise.',
          ],
          formula: 'Mid-level target   = 61-62 (SWE II)\nOA (optional)      = 90 min, 2 problems\nLoop               = 4-5 rounds x 45-60 min, on Teams\nSystem design      = usually 62+\nAI                 = banned unless the packet says otherwise',
        },
        example: {
          body: [
            'The recruiter emails: "Your loop is four interviews next Thursday, plus possibly an AA." You have six days. Reply with four questions: which rounds are coding vs design, is there a system design round at this level, which language and editor, and are any AI tools such as Copilot allowed.',
            'Suppose the answer is: three coding rounds and one low-level design, no system design, Java is fine, no AI. Then your week is medium DSA in Java without autocomplete, one LRU cache and one parking-lot design drill, and a growth-mindset story ready for every round, since behavioral questions show up everywhere.',
          ],
          takeaway: 'Turn the recruiter answer into a round-by-round prep plan.',
        },
      },
      checks: [
        {
          id: 'co-microsoft-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which statement about Microsoft loops is most accurate for 2025–2026?',
          options: [
            { text: 'Each team designs its own loop, so round types and counts vary', correct: true, why: 'Right. Candidates consistently report team-by-team variation, which is why you ask the recruiter for your exact rounds.' },
            { text: 'Every candidate gets the same five rounds, set centrally by HR', why: 'That describes a centralized process like Amazon\'s published SDE II loop, not Microsoft. Microsoft loops vary by team.' },
            { text: 'Microsoft has dropped coding rounds in favor of take-homes', why: 'Candidate reports still show 2–3 DSA rounds per loop. Do not skip algorithm prep.' },
          ],
        },
        {
          id: 'co-microsoft-loop-q2',
          kind: 'choice',
          level: 1,
          prompt: 'What level should you target at Microsoft as a mid-level engineer with about two years of experience?',
          options: [
            { text: '61–62 (SWE II)', correct: true, why: 'Candidate-reported mapping puts mid-level at 61–62, with system design usually appearing at 62.' },
            { text: '65 (Principal)', why: 'That is a staff/principal band, far beyond a two-year engineer.' },
            { text: 'L4, the same label Google uses', why: 'Microsoft uses numeric levels like 61 and 62, not Google\'s L-numbers. Use the right vocabulary with the recruiter.' },
          ],
        },
        {
          id: 'co-microsoft-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'After four rounds, the coordinator adds a 45-minute conversation with a partner-level engineering leader. How should you treat it?',
          options: [
            { text: 'As a real interview and a good sign: prepare stories and expect probing on judgment and growth', correct: true, why: 'Candidates describe the As Appropriate round as a strong positive signal, but it is still evaluated. Bring your best stories and questions.' },
            { text: 'As a formality, since the decision is already made', why: 'A positive signal is not a done deal. Coasting in the final round can still cost the offer.' },
            { text: 'As a sign you failed a round and need a tiebreaker', why: 'Candidates report the opposite: the AA round usually appears when the loop is going well.' },
          ],
        },
        {
          id: 'co-microsoft-loop-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Your recruiter says the team is in a Copilot-adjacent org. The interview packet does not mention AI tools. What do you do?',
          options: [
            { text: 'Ask the recruiter in writing whether any AI tools are allowed, and prepare to code without them', correct: true, why: 'Some Copilot-adjacent orgs reportedly allow Copilot, but there is no company-wide rule. Unless it is stated, assume banned, and get the answer in writing.' },
            { text: 'Use Copilot quietly, since the org builds it', why: 'Using an unapproved tool can end your candidacy. The org you interview with does not change the default.' },
            { text: 'Assume AI is required and skip practicing without it', why: 'Even orgs with AI variants run standard rounds too. You must be able to code without assistance.' },
          ],
        },
      ],
      minutes: 12,
    },
    {
      id: 'co-microsoft-values',
      title: 'What Microsoft screens for',
      hook: 'Microsoft interviewers listen for growth mindset: how you learn, take feedback and recover from mistakes. Most resumes have more material for it than candidates think.',
      explain: {
        story: {
          body: [
            'Microsoft\'s culture framing is growth mindset: be a "learn-it-all, not a know-it-all". In an interview, that means the interviewer cares as much about how you got better as about what you already knew.',
            'A career change is a growth-mindset story on its own. Sam, the sample learner, moved from an IT help desk into engineering, shipped a booking API in Python, then picked up Java at Acme Freight, all with no CS degree. Say it plainly; do not apologize for it.',
            'The trap is a "failure" story that is secretly a brag. Interviewers want a real miss, what you changed, and evidence the change stuck.',
          ],
          takeaway: 'Growth mindset = a real miss, a specific change, proof it stuck.',
        },
        math: {
          body: [
            'Microsoft\'s published Trust Code lists three values and five culture attributes [H]. Know the exact words; interviewers recognize them.',
            'Behavioral themes reported by candidates: learning from failure, acting on feedback, and cross-team work. Expect at least one of these in most rounds, not only a dedicated behavioral round.',
          ],
          formula: 'Values:  Respect, Integrity, Accountability\nCulture: Growth mindset, Customer obsessed, One Microsoft,\n         Diverse and inclusive, Making a difference',
        },
        example: {
          body: [
            'Map each attribute to one story you can tell in two minutes. Build these as STAR stories in the behavioral track; here you just pick which one fits.',
            'One Microsoft is about cross-team work. A story where something you built was adopted beyond your own team is exactly that signal.',
          ],
          code: `Growth mindset     -> Help desk -> developer; Java at Acme after Python
Customer obsessed  -> Dispatchers waiting at shift start -> 30-60% faster;
                      booking API for about 300 clinics
One Microsoft      -> Carrier-import library adopted by two other teams
Accountability     -> Tidewatch outage: owned, fixed, alerting added
Making a diff.     -> ML POC targeting half the false delay alerts`,
          takeaway: 'One story per attribute, with cross-team adoption as the One Microsoft proof.',
        },
      },
      checks: [
        {
          id: 'co-microsoft-values-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which phrase captures Microsoft\'s growth mindset framing?',
          options: [
            { text: 'Learn-it-all, not know-it-all', correct: true, why: 'This is the standard Microsoft phrasing. Interviewers listen for how you learn, not only what you know.' },
            { text: 'Disagree and commit', why: 'That is an Amazon Leadership Principle (and also appears in Netflix\'s memo), not Microsoft\'s framing.' },
            { text: 'Move fast and break things', why: 'That is an old Meta motto. Microsoft frames culture around growth mindset.' },
          ],
        },
        {
          id: 'co-microsoft-values-q2',
          kind: 'choice',
          level: 2,
          prompt: 'The interviewer asks about cross-team collaboration. Which of your stories fits "One Microsoft" best?',
          options: [
            { text: 'The reusable import library two other teams adopted for their carriers', correct: true, why: 'It is work that crossed team boundaries and was reused by others, which is the One Microsoft signal.' },
            { text: 'Building Tidewatch on your own', why: 'A strong ownership story, but a solo side project does not show cross-team collaboration.' },
            { text: 'The 30–60% API tuning', why: 'Good impact story, but it is about performance within your app, not working across teams.' },
          ],
        },
        {
          id: 'co-microsoft-values-q3',
          kind: 'choice',
          level: 3,
          prompt: 'Which failure story will land worst with a Microsoft interviewer?',
          options: [
            { text: '"My biggest weakness is that I care too much and work too hard."', correct: true, why: 'A disguised brag shows no real miss and no learning, which is the opposite of growth mindset.' },
            { text: 'A real mistake in your first Go service, the feedback you got, and the habit you built afterwards', why: 'This is a strong answer: a real miss, specific change, and evidence it stuck.' },
            { text: 'A time an AI agent produced subtly wrong code you shipped, and how you changed your verification', why: 'This works well if true: honest, specific, and it shows you learned to own verification.' },
          ],
        },
        {
          id: 'co-microsoft-values-q4',
          kind: 'multi',
          level: 2,
          prompt: 'Which are among Microsoft\'s three published values in its Trust Code? Select all that apply.',
          options: [
            { text: 'Respect', correct: true, why: 'Yes. Respect, Integrity and Accountability are the three values.' },
            { text: 'Integrity', correct: true, why: 'Yes. One of the three values.' },
            { text: 'Accountability', correct: true, why: 'Yes. One of the three values; your vulnerability remediation story fits it.' },
            { text: 'Frugality', why: 'Frugality is an Amazon Leadership Principle, not a Microsoft value.' },
          ],
        },
      ],
      minutes: 12,
    },
    {
      id: 'co-microsoft-scripts',
      title: 'Your Microsoft scripts',
      hook: 'Three answers to rehearse out loud, tuned for Microsoft: who you are, why Microsoft, and what you learned from a miss.',
      explain: {
        story: {
          body: [
            'For Microsoft, lead your intro with learning. Sam’s hook is picking up Python and shipping an API with it, then picking up Java at Acme Freight and shipping again.',
            'Your "Why Microsoft" should be concrete: enterprise scale on Azure, the large Java and Spring footprint on Azure, and GitHub Copilot and agent tooling if you use them. Name the specific team from the job post.',
          ],
          takeaway: 'Lead with how fast you learn, then tie it to the team.',
        },
        visual: {
          body: [
            'Every intro uses the same 60-second skeleton. Fill in the Microsoft-specific hook and bridge.',
          ],
          code: `0s  -- Now (15s):   Acme Freight, Java/Spring Boot, PostgreSQL
15s -- Proof (20s): import library in 2 weeks; 30-60% faster endpoints
35s -- Path (10s):  help desk -> developer; Python, then Java; no CS degree
45s -- How (5s):    measure first, own what I ship
50s -- Bridge (10s): why this Microsoft team
60s`,
          takeaway: 'Now, Proof, Path, How, Bridge.',
        },
        example: {
          body: [
            'Questions to ask your interviewers (from research on what Microsoft teams respond well to): How does this team practice growth mindset in code reviews or retrospectives? Who are the team\'s internal customers? How is Copilot used day to day here? What does it take to move from 62 to 63?',
            'Pick two per round and vary them. Asking the AA interviewer about the 62 to 63 path shows you are thinking about growth, which fits the culture.',
          ],
          takeaway: 'Ask about growth mindset in practice and the path from 62 to 63.',
        },
      },
      checks: [
        {
          id: 'co-microsoft-scripts-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Which "Why Microsoft" line is strongest?',
          options: [
            { text: '"I work in Java and Spring every day on a platform other teams build on, so a team building on Azure is where I can contribute and keep learning."', correct: true, why: 'It ties your actual work to Microsoft\'s actual stack, and ends on learning.' },
            { text: '"Microsoft is a huge, stable company with great benefits."', why: 'True but generic, and it is about what you get, not what you bring.' },
            { text: '"I have always used Windows."', why: 'Consumer familiarity says nothing about engineering fit.' },
          ],
        },
        {
          id: 'co-microsoft-scripts-q2',
          kind: 'choice',
          level: 2,
          prompt: 'In your 60-second intro, how should you mention not having a CS degree?',
          options: [
            { text: 'In one line, framed as evidence you learn fast: a biology degree, self-taught, then help desk to developer', correct: true, why: 'Brief and forward-looking. For Microsoft especially, it is a growth-mindset proof point.' },
            { text: 'Spend 20 seconds explaining why you did not finish a degree', why: 'That eats the time you need for proof and makes the gap the headline.' },
            { text: 'Leave it out and hope nobody notices', why: 'It is on your resume. Owning it briefly reads as confident; hiding it reads as anxious.' },
          ],
        },
        {
          id: 'co-microsoft-scripts-q3',
          kind: 'choice',
          level: 3,
          prompt: 'In your learning-from-failure answer, the interviewer asks "What would you do differently today?" What is the best move?',
          options: [
            { text: 'Name the specific practice you use now and one time it caught a problem since', correct: true, why: 'Evidence the lesson stuck is the core of a growth-mindset answer.' },
            { text: 'Say you would not change anything because it worked out', why: 'That signals no learning, which is exactly what this question probes for.' },
            { text: 'Blame the unclear requirements you were given', why: 'Shifting blame reads as a fixed mindset and low accountability.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-microsoft-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: software engineer at Acme Freight, Java/Spring Boot, PostgreSQL, shipment tracking',
            'Proof: reusable import library in two weeks, adopted by two teams; 30–60% faster endpoints',
            'Path: help desk to developer, booking API at Brightside Clinics, no CS degree',
            'How I work: measure first, own what I ship',
            'Bridge: why this Microsoft team',
          ],
          model: "I'm a software engineer at Acme Freight. I work in Java and Spring Boot with PostgreSQL on the platform that tracks shipments and flags the late ones. A recent example: I built a reusable library for importing carrier feeds in two weeks, and two other teams adopted it. I've also made our busiest endpoints 30 to 60 percent faster. My path is a bit unusual. I studied biology, worked on an IT help desk, taught myself to program, and got my first developer job at Brightside Clinics building the booking API that about 300 clinics use. I don't have a CS degree, so learning fast is how I've built my career. I own what I ship: tests, review, and how it behaves in production. That's why [team name from the job post] appeals to me: [one concrete reason tied to Azure, Java on Azure, or the product].",
          pitfalls: ['Reading the resume in order instead of leading with what you do now', 'Going past 75 seconds', 'Ending without a bridge to this team'],
          followUps: ['Tell me more about the import library.', 'How did you get up to speed in Java?', 'How do you know a fix worked?'],
          draft: true,
        },
        {
          id: 'co-microsoft-scripts-r2',
          prompt: 'Why Microsoft?',
          seconds: 60,
          outline: [
            'Specific team or product from the job post',
            'Stack fit: Java/Spring on Azure, services at enterprise scale',
            'Tooling fit: Copilot and the developer tools you actually use',
            'Culture fit: growth mindset matches your path',
          ],
          model: "Three reasons. First, the work: [team name] builds [what the team builds], and that's enterprise-scale backend work like what I do now in Java and Spring Boot, just with far more customers depending on it. Second, the tooling: Microsoft builds the tools I use every day, [which ones, and what you would want to see up close]. Third, the culture. 'Learn-it-all' describes how I got here: from a help desk into engineering, then Python, then Java at scale. I want a team that expects that kind of growth and helps people do it.",
          pitfalls: ['Generic praise for the company', 'Talking only about what you gain', 'Not naming the team'],
          followUps: ['What do you know about our team\'s product?', 'How would you use Copilot on this team?'],
          draft: true,
        },
        {
          id: 'co-microsoft-scripts-r3',
          prompt: 'Tell me about a time you failed or got something wrong. What did you learn?',
          seconds: 150,
          outline: [
            'Situation: a real, specific mistake with stakes',
            'Your part: own it without blaming others',
            'Feedback or signal that showed you the miss',
            'What you changed: a concrete practice',
            'Proof it stuck: a later time the practice paid off',
          ],
          model: "In my first developer job, at Brightside Clinics, I was learning Python and Django on a live codebase. On one of my early booking endpoints I [the specific mistake, for example a contract or error-handling issue], and it showed up when [how it surfaced: review comment, failing consumer, incident]. That was on me. I'd tested the happy path and assumed the rest. I fixed it with [the fix], then asked the reviewer to walk me through what they look for in an API change. Since then I [the practice you adopted, for example writing failure-case tests first or checking every consumer of a contract]. It paid off later when [a time the practice caught something]. The bigger lesson was that I learn fastest when I ask for the reviewer's checklist instead of only fixing the one comment.",
          pitfalls: ['A fake failure that is really a strength', 'Blaming teammates or requirements', 'No evidence that the lesson stuck'],
          followUps: ['How did your manager react?', 'What would you do differently today?', 'How do you look for feedback now?'],
          draft: true,
        },
      ],
      minutes: 15,
    },
  ],
  boss: [
    {
      id: 'co-microsoft-q1',
      kind: 'choice',
      level: 3,
      prompt: 'A friend interviewed with a different Microsoft org last year and had no low-level design round. You are interviewing next month. What is the best prep decision?',
      options: [
        { text: 'Ask your recruiter for your round list, and prepare a low-level design (LRU cache, parking lot) unless they rule it out', correct: true, why: 'Loops vary by team. Low-level design is common in candidate reports, so prepare unless your recruiter says it is not in your loop.' },
        { text: 'Skip low-level design, since your friend did not get it', why: 'One data point from another org does not describe your loop. Microsoft teams design their own.' },
        { text: 'Focus only on system design, since that is what decides SWE II', why: 'At 61–62, DSA and low-level design usually dominate; system design is mostly reported at 62+.' },
      ],
    },
    {
      id: 'co-microsoft-q2',
      kind: 'choice',
      level: 2,
      prompt: 'Which pairing of Microsoft attribute and one of Sam’s stories is weakest?',
      options: [
        { text: 'Customer obsessed: Sam built Tidewatch on their own in their spare time', correct: true, why: 'A side project shows initiative, but with only a few friends using it, it is a weak fit for customer obsession. The faster tracking page for dispatchers fits better.' },
        { text: 'Accountability: Sam owned the Tidewatch outage and added the alerting it lacked', why: 'A good fit. Owning the mistake and the fix is accountability.' },
        { text: 'Growth mindset: help desk to developer, then Java at Acme Freight', why: 'A strong fit. It is direct evidence of learning fast.' },
      ],
    },
    {
      id: 'co-microsoft-q3',
      kind: 'choice',
      level: 2,
      prompt: 'Which statement about AI tools in Microsoft interviews is accurate as of late 2026?',
      options: [
        { text: 'There is no published company-wide rule; some Copilot-adjacent orgs reportedly allow Copilot, so assume banned unless told', correct: true, why: 'This matches the research: no public rule, low-confidence reports of Copilot variants, so the safe default is no AI.' },
        { text: 'Microsoft requires Copilot in every coding round', why: 'Nothing supports this. Only some orgs reportedly run Copilot variants.' },
        { text: 'Microsoft publishes the same disqualification rule as NVIDIA', why: 'NVIDIA has a published disqualification rule. Microsoft has no published company-wide rule.' },
      ],
    },
    {
      id: 'co-microsoft-q4',
      kind: 'choice',
      level: 3,
      prompt: 'In your AA round, the leader asks, "What would you want to learn in your first year here?" Which answer fits best?',
      options: [
        { text: 'A specific skill gap tied to the team, such as deeper distributed-systems design on Azure, and how you would close it', correct: true, why: 'Specific, honest and tied to the team: a growth-mindset answer that also shows you understand the role.' },
        { text: '"I already know most of what I need."', why: 'A know-it-all answer to a learn-it-all question.' },
        { text: '"Whatever my manager tells me to learn."', why: 'Passive. It shows no ownership of your own growth.' },
      ],
    },
  ],
};
