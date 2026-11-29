import type { Unit } from '../../types.ts';

export const yourStory: Unit = {
  id: 'bh-your-story',
  title: 'Your story',
  track: 'behavioral',
  icon: 'ME',
  blurb: "Tell me about yourself, walk me through your resume, why now, and how to make a non-traditional path your edge.",
  concepts: [
    {
      id: 'bh-tmay',
      title: 'Tell me about yourself',
      hook: "A 60 to 90 second answer that goes present, past, why next, and plants two or three hooks the interviewer will want to ask about.",
      predict: {
        prompt: 'Where should “Tell me about yourself” start?',
        options: ['Where you grew up or went to school', 'What you do now', 'Why you want this job'],
        reveal: "Start with what you do now. It is the most relevant and most impressive part, and it frames everything after. Then the past explains how you got here, and the close says why this role is the next step.",
      },
      explain: {
        story: {
          body: [
            "This answer is a movie trailer for the interview. It sets the agenda: interviewers often pick their next question from something you mentioned, so every hook you plant is a question you have already prepared for.",
            "Take Sam, the sample learner in these lessons: a biology degree, then IT help desk, then backend Python at a clinic-booking company, then Java at a freight company, with a side project of their own. Told in the right order it sounds like momentum, not a zigzag. Your own arc works the same way.",
          ],
          takeaway: 'Present, past, next. Plant hooks you want to be asked about.',
        },
        visual: {
          body: [
            "Draw it as three blocks with a time budget. The arrow back to the past is short; the arrow forward to this role ends the answer.",
          ],
          code: `[ PRESENT  ~30 s ]  Acme Freight engineer: Java/Spring Boot, PostgreSQL,
                    React; import library, 30-60% faster API, ML POC
        |
[ PAST     ~25 s ]  IT help desk (40 branches) -> Brightside Clinics backend,
                    Python/Django booking API v2; Tidewatch side project
        |
[ NEXT     ~15 s ]  what you want + why this company  -> hand back`,
          takeaway: 'About 30 / 25 / 15 seconds.',
        },
        math: {
          body: [
            "Length: 60 to 90 seconds, which is about 150 to 220 words at a normal speaking pace of roughly 140 to 150 words a minute. Over two minutes, interviewers start waiting for you to finish.",
            "Include: current role and stack, two or three concrete accomplishments with real numbers, the one-sentence version of your path, and a forward-looking close tied to this company. Leave out: personal life history, every job in order, school grades, and anything you do not want to be asked about.",
          ],
          formula: '60-90 s  ~ 150-220 words\nPresent (role + 2 wins) -> Past (path in 2 sentences) -> Next (why this role)\nHooks: 2-3 things you WANT follow-ups on',
        },
        example: {
          body: [
            "Weak: “So I grew up in [place], studied biology, then worked on a help desk, then got a backend job, then moved to Acme Freight, and now I’m looking for something new.” Chronological, no accomplishments, and the close is about leaving.",
            "Strong: “I’m a backend engineer at Acme Freight, working in Java and Spring Boot on the platform that tracks every shipment... I came into engineering from IT support... What I’m looking for next is...” Same facts, but it opens with strength and ends pointed at them.",
          ],
          takeaway: 'Open with your best current self; close facing the company.',
        },
      },
      checks: [
        {
          id: 'bh-tmay-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the recommended order for “Tell me about yourself”?',
          options: [
            { text: 'Present, then past, then why next', correct: true, why: 'Leading with the present puts your most relevant work first, and ending with why next hands the conversation to this role.' },
            { text: 'Strict chronological order from school onward', why: 'That buries your strongest, most recent work at the end and often runs out of time first.' },
            { text: 'Strengths, then weaknesses', why: 'That is a different question. This one is about your professional story.' },
          ],
        },
        {
          id: 'bh-tmay-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which closing line is stronger?',
          options: [
            { text: '“...which is why I’m excited about this role: [a specific thing about the team or product] lines up with what I want to do next.”', correct: true, why: 'It points forward and connects you to them, and it invites the next question.' },
            { text: '“...and I’m looking to leave because my current job is not challenging.”', why: 'It ends on a negative about your employer, which is the last thing they remember.' },
            { text: '“...so yeah, that’s about it.”', why: 'A trailing close wastes the most memorable spot in the answer.' },
          ],
        },
        {
          id: 'bh-tmay-q3',
          kind: 'choice',
          level: 2,
          prompt: 'The interviewer says “I have your resume, just give me the quick version.” What do you do?',
          options: [
            { text: 'Give a 20 to 30 second version: current role, one standout result, and what you want next', correct: true, why: 'They told you the time budget. Respecting it is itself a signal.' },
            { text: 'Give your full 90-second version anyway, since you practiced it', why: 'Ignoring an explicit cue reads as not listening.' },
            { text: 'Say “It’s all on the resume”', why: 'That gives them nothing to work with and sounds dismissive.' },
          ],
        },
        {
          id: 'bh-tmay-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Why might Sam mention Tidewatch, a side project, in this answer?',
          options: [
            { text: 'It plants a hook Sam can defend in depth: end-to-end ownership, a real incident, and decisions made alone', correct: true, why: 'Interviewers often follow hooks. This one leads to Sam\'s strongest ownership material.' },
            { text: 'Because side projects count the same as professional experience', why: 'They are evaluated differently. The value is the depth of ownership and the stories, not equivalence.' },
            { text: 'It is not worth mentioning; only jobs count', why: 'For a candidate with about two years of experience, a running system they built and operate alone is a strong differentiator.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-tmay-r1',
          prompt: 'Tell me about yourself.',
          seconds: 75,
          outline: ['Current role, company and stack in one breath', 'Two concrete wins with real numbers', 'Your path in two sentences: help desk to backend Python to Java', 'The side project as a hook', 'What you want next and why this company'],
          model: "I'm a backend software engineer at Acme Freight, where I work on the platform that tracks shipments and flags the ones running late: Java and Spring Boot, PostgreSQL, and a React front end. A couple of things I'm proud of there: I built a reusable library for importing carrier feeds in about two weeks, which two other teams now use when they add a carrier, and I tuned the tracking API so the busiest endpoints got 30 to 60 percent faster. I've also started a machine-learning proof of concept aimed at cutting false delay alerts.\n\nMy path is a bit unusual. I studied biology, then worked on the IT help desk for a library system with 40 branches, and taught myself to program fixing the tools we used. That led to a junior backend role at Brightside Clinics, building the Python and Django booking API that about 300 clinics use.\n\nOutside work I built and run Tidewatch, a small uptime monitor in Go, end to end on my own.\n\nWhat I'm looking for next is [what you want next, for example owning bigger backend systems at real scale], and that's why [company] stands out to me: [one specific reason].",
          pitfalls: ['Starting with childhood or school', 'Running past 90 seconds', 'Listing technologies with no accomplishment', 'Ending on why you want to leave', 'Overclaiming the ML work as shipped'],
          followUps: ['Tell me more about the import library.', 'What is Tidewatch?', 'Why did you move from support into engineering?', 'Why are you looking to leave Acme Freight?'],
          draft: true,
        },
        {
          id: 'bh-tmay-r2',
          prompt: 'I have your resume. Give me the 30-second version.',
          seconds: 30,
          outline: ['Current role and stack', 'One standout result', 'One line on the path', 'What you want next'],
          model: "I'm a backend engineer at Acme Freight, Java and Spring Boot with PostgreSQL. My highlight there is a reusable import library I built in two weeks that two other teams adopted. Before that I wrote the booking API at Brightside Clinics, after starting on an IT help desk. Next I want [what you want next], which is why I'm here.",
          pitfalls: ['Trying to fit the full version in faster', 'Dropping the result'],
          draft: true,
        },
      ],
      minutes: 15,
    },
    {
      id: 'bh-resume-walk',
      title: 'Walk me through your resume',
      hook: "A two to three minute chronological tour where every role gets one highlight and every move gets a one-line reason.",
      explain: {
        story: {
          body: [
            "This is a guided tour of a house. In each room you point out one great feature, and at each door you say why you went through it. The interviewer is checking that the path makes sense and that each move was a choice, not an accident.",
            "Unlike “tell me about yourself”, this one usually is chronological, because they asked for the resume. But it still should not be a recital. A sentence per role on what you did, one result, and one on why you moved is plenty.",
          ],
          takeaway: 'One highlight per role, one reason per move.',
        },
        visual: {
          body: [
            "Your timeline, with the transition reasons you need to fill in. Every arrow needs a short, positive reason.",
          ],
          code: `B.S. in biology, then self-taught (online courses, a certificate)
   |  [when, and what you studied]
   v
IT help desk - library system, 40 branches
   |  why: kept fixing our own tools -> wanted to build them
   v
Brightside Clinics, junior backend developer (about a year)
   Python/Django, MySQL, booking API v2 used by ~300 clinics
   |  why: [the real reason for the move]
   v
Acme Freight, software engineer (about 14 months, now)
   Java/Spring Boot, PostgreSQL, React; import library, 30-60% faster API, ML POC
   +  side: Tidewatch, an uptime monitor in Go`,
        },
        math: {
          body: [
            "Length: 2 to 3 minutes total. Roughly 20 seconds for education, 30 for the first job, 40 for the second, 50 for the current one, 15 for side projects, and a forward close.",
            "Per role: what the team did, your role, one highlight with a real number or concrete outcome, and why you moved. Give the most time to the most recent role. Keep transition reasons positive and true: toward something, not away from someone.",
          ],
          formula: 'Per role = context (1 sentence) + highlight (1-2 sentences) + why I moved (1 sentence)\nTime weight grows toward the present',
        },
        example: {
          body: [
            "Weak transition: “Then I left Brightside and went to Acme Freight.” The interviewer now wonders why, after about a year.",
            "Strong transition: “After about a year on the booking API I wanted [the real reason, for example a larger system with more data, or Java at scale], and the Acme Freight role gave me that.” One sentence, answers the obvious question before it is asked.",
          ],
          takeaway: 'Answer “why did you move?” before they ask.',
        },
      },
      checks: [
        {
          id: 'bh-resume-walk-q1',
          kind: 'choice',
          level: 1,
          prompt: 'How is “walk me through your resume” different from “tell me about yourself”?',
          options: [
            { text: 'It is longer and usually chronological, with a reason for each move', correct: true, why: 'Right. They asked for the path, so follow it in order, but keep each stop short.' },
            { text: 'It is exactly the same answer', why: 'There is overlap, but this one expects the full path and the reasons between roles.' },
            { text: 'You should read each bullet point aloud', why: 'They can read. Pick one highlight per role and explain the moves.' },
          ],
        },
        {
          id: 'bh-resume-walk-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which role should get the most time?',
          options: [
            { text: 'The current job, the most recent and most relevant', correct: true, why: 'Recent work best predicts what you will do next. Weight the time toward the present.' },
            { text: 'Education, since it explains your background', why: 'It deserves a sentence or two. Spending most of the time there undersells your engineering work.' },
            { text: 'The help-desk years, because they are the most unusual', why: 'They are a great hook and a strength, but they set up the engineering roles; they are not the main event.' },
          ],
        },
        {
          id: 'bh-resume-walk-q3',
          kind: 'choice',
          level: 3,
          prompt: 'Sam moved from Brightside to Acme Freight after about a year. How should Sam handle it in the walkthrough?',
          options: [
            { text: 'Give the real reason in one positive sentence before they ask, and point to what you shipped in that time', correct: true, why: 'Pre-empting the question removes the worry, and evidence of delivery shows the tenure was productive.' },
            { text: 'Skip over the dates and hope they do not notice', why: 'They will notice. Leaving it unaddressed lets them fill in the worst explanation.' },
            { text: 'Explain in detail what was wrong at the old job', why: 'Criticizing a past employer is a red flag, whatever the reason.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-resume-walk-r1',
          prompt: 'Walk me through your resume.',
          seconds: 150,
          outline: ['Education in two sentences', 'The help desk and what pulled you into engineering', 'The first engineering job: one highlight', 'Why you moved, one positive sentence', 'The current job: stack and two highlights with numbers', 'Side projects, then a forward close'],
          model: "Sure. I studied biology, and after college I taught myself to program with online courses and a certificate [timing of each].\n\nMy first job in tech was on the IT help desk for a library system with 40 branches. I kept writing small scripts to fix our own tools, and I wanted to build software instead of supporting it. [How you made the jump, for example an internal opening or someone vouching for you.]\n\nAt Brightside Clinics I was a junior backend developer on the booking platform, Python and Django with MySQL. The highlight was version two of the booking API, which about 300 clinics use; I worked out the contracts with the mobile team before we built it.\n\nAfter about a year I moved to Acme Freight because [the real reason]. There I work in Java and Spring Boot on the shipment-tracking platform. I built a reusable library for importing carrier feeds that two other teams adopted, and I made the busiest tracking endpoints 30 to 60 percent faster.\n\nOn the side I built Tidewatch, a small uptime monitor I run for a few sites. Next I want [what you want next], which is why this role interests me.",
          pitfalls: ['Reading bullets aloud', 'No reason given for each move', 'Equal time on every role', 'Running past three minutes'],
          followUps: ['Why did you leave Brightside after a year?', 'What did you learn on the help desk that you still use?', 'Which of these projects are you proudest of?'],
          draft: true,
        },
      ],
      minutes: 14,
    },
    {
      id: 'bh-why-leaving',
      title: 'Why are you leaving? Why now?',
      hook: "Answer toward something, not away from something, and handle short tenure head-on with what you delivered.",
      explain: {
        story: {
          body: [
            "The interviewer is checking two things: will you leave them quickly too, and is there a problem you are running from. An answer about what you are moving toward answers both.",
            "Sam's tenures are short: about a year at Brightside Clinics and, so far, about 14 months at Acme Freight. That is common early in a career, but expect the question and have an honest, calm answer that shows you finished meaningful work in each place.",
          ],
          takeaway: 'Toward, not away. Short tenure plus real delivery is fine.',
        },
        math: {
          body: [
            "Length: 20 to 40 seconds. One sentence that the current role is good and what you have done there, one or two on what you want next, one on why this role fits.",
            "Never: badmouth a manager, team or employer; mention money first; or give a reason this job also has (if you say “too many meetings” and they have many, you lose). Always: keep it true. If the real reason is something like a reorganization or relocation, say it plainly and briefly.",
          ],
          formula: 'Good where I am + what I did -> what I want next -> why this role gives it\n20-40 s, no negatives about people',
        },
        example: {
          body: [
            "Weak: “Honestly the company is slow and bureaucratic and I’m bored.” It is negative, and every large company has some bureaucracy.",
            "Strong: “I’ve had a good run at Acme Freight: the import library, the performance work, the ML proof of concept. What I want next is [the real pull, for example working on systems at much larger scale, or closer to AI products], and this team is doing exactly that.”",
          ],
          takeaway: 'Lead with what you did, then the pull, then the fit.',
        },
        visual: {
          body: [
            "Picture a seesaw. On one side: “I’m running from X.” On the other: “I’m running toward Y.” Keep almost all the weight on the toward side. If there is an away reason, keep it to one neutral sentence.",
          ],
          code: `AWAY (keep tiny, neutral)          TOWARD (most of the answer)
"the work I wanted isn't here" <--> "I want [Y], and this role is [Y]"
                 ^ pivot: "I've done good work here: [two wins]"`,
        },
      },
      checks: [
        {
          id: 'bh-why-leaving-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which answer to “Why are you leaving?” is stronger?',
          options: [
            { text: '“I’ve done work I’m proud of here, and I want [specific next thing], which this role offers.”', correct: true, why: 'It is positive, specific and ties to them.' },
            { text: '“My manager doesn’t appreciate my work.”', why: 'Negative and about a person. The interviewer wonders what your next manager will hear.' },
            { text: '“Mostly the money.”', why: 'Compensation matters, but leading with it signals you will leave for the next raise.' },
          ],
        },
        {
          id: 'bh-why-leaving-q2',
          kind: 'choice',
          level: 2,
          prompt: '“You’ve only been at your current job about a year. Why move now?” Best approach?',
          options: [
            { text: 'Acknowledge it calmly, point to what you delivered in that time, and give the real forward-looking reason', correct: true, why: 'Owning the fact and showing delivery addresses the flight-risk worry directly.' },
            { text: 'Say you were planning to leave from the start', why: 'That confirms the worry: you join and leave.' },
            { text: 'Change the subject to your skills', why: 'Dodging leaves the concern in their notes.' },
          ],
        },
        {
          id: 'bh-why-leaving-q3',
          kind: 'choice',
          level: 3,
          prompt: 'You say you are leaving because of “too much process”. Why is that risky at Amazon or Google?',
          options: [
            { text: 'Big tech has plenty of process too, so you just named a reason to leave them as well', correct: true, why: 'Avoid reasons the new company shares. Frame what you want, not what you dislike.' },
            { text: 'It is not risky; everyone dislikes process', why: 'Interviewers hear it as “will be unhappy here”. Design reviews, launch reviews and on-call are all process.' },
            { text: 'Because it reveals confidential information', why: 'It does not. The issue is that it predicts dissatisfaction with them.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-why-leaving-r1',
          prompt: 'You have been at your current job just over a year. Why are you looking now?',
          seconds: 40,
          outline: ['Acknowledge the short tenure calmly', 'Two things you delivered there', 'The real pull toward something next', 'Why this role is that thing'],
          model: "That's fair, it has been a little over a year. I've gotten a lot done in that time: I built a reusable import library two other teams adopted, made our busiest endpoints 30 to 60 percent faster, and started an ML proof of concept on false delay alerts. What's pulling me now is [the real reason, for example wanting to work on systems at much bigger scale, or closer to AI products]. This role is [why it fits], so the timing felt right rather than waiting.",
          pitfalls: ['Sounding defensive about tenure', 'Criticizing the employer', 'A reason this company also has'],
          followUps: ['How do I know you will not leave us in a year?', 'What would make you stay where you are?'],
          draft: true,
        },
        {
          id: 'bh-why-leaving-r2',
          prompt: 'Why did you leave your previous job?',
          seconds: 30,
          outline: ['What you did there in one line', 'The true reason, framed forward', 'What the new role gave you'],
          model: "I had a good stretch there: the booking API that about 300 clinics use, and the contracts behind it. I left because [your real reason, said neutrally and briefly], and the Acme Freight role gave me [what it gave you, for example Java on a larger system with much more data].",
          pitfalls: ['Inventing a reason that sounds better', 'Badmouthing the team or company'],
          draft: true,
        },
        {
          id: 'bh-why-leaving-r3',
          prompt: 'Why this company?',
          seconds: 45,
          outline: ['A specific thing about the product, team or mission', 'How it connects to your actual experience', 'What you would bring in the first months', 'No generic praise'],
          model: "Two reasons. First, [something specific about the company's product or engineering, for example a system or a public engineering post you read]. Second, it connects to what I've actually done: [link to your experience, for example the carrier-feed imports, or running my own side project]. I think I could contribute quickly on [an area], and I'd learn a lot from [what you want to learn there].",
          pitfalls: ['“You’re a great company”', 'Reciting the mission statement', 'Nothing about yourself'],
          draft: true,
        },
      ],
      minutes: 12,
    },
    {
      id: 'bh-nontraditional',
      title: 'Your non-traditional path as a strength',
      hook: "A support job, a career change or teaching yourself is evidence of drive and user empathy, as long as you also show you are closing the fundamentals gap.",
      explain: {
        story: {
          body: [
            "A CS degree is one signal that you can learn hard technical things. Sam has different signals: a move from the help desk into engineering, an API that 300 clinics use, and then Java work other teams adopted, all without the degree. That is evidence of learning fast under real conditions.",
            "Support work also gives something many graduates lack: being on the receiving end of software failures, with people waiting. That shows up in how you design error handling, logging and APIs.",
            "The honest weak spot is formal CS: algorithms, Big-O and how computers work. Interviewers may probe it. The strongest stance is to name it plainly and show the plan you are following to close it.",
          ],
          takeaway: 'Name the path once, frame it as evidence, show how you are closing the gaps.',
        },
        math: {
          body: [
            "Rules. Mention the path once, briefly, without apology. Tie each piece to a concrete strength: support or an earlier career to user empathy and debugging, self-teaching to learning fast, real jobs to shipping. Name the gap if asked, and show a specific plan. Never overclaim theory you do not have, and never put down people with degrees.",
            "Evidence from the research: a Triplebyte study found bootcamp graduates stronger at practical web code and clean modular code but weaker at algorithms; interviewing.io data suggests pedigree matters little once people practice. Treat this as directional, not a promise.",
          ],
          formula: 'Support work -> user empathy, debugging under pressure\nSelf-taught, career change -> learns fast, self-driven\nJobs -> ships real systems\nGap -> named + specific plan (DSA, Big-O, fundamentals)',
        },
        example: {
          body: [
            "Interviewer: “I see you don’t have a CS degree.” Weak: “Yeah, sorry, I know that’s a gap, I’m not great at algorithms.” It is apologetic and leaves only the negative.",
            "Strong: “Right, I studied biology and taught myself to program. What that gave me is a habit of learning by shipping: I went from the help desk to an API that 300 clinics use. The formal side, algorithms and complexity, I’ve been working on deliberately, [what you are doing, for example a structured plan of patterns and timed practice]. I’m happy to show you in the coding round.”",
          ],
          takeaway: 'Confident, specific, forward.',
        },
      },
      checks: [
        {
          id: 'bh-nontraditional-q1',
          kind: 'choice',
          level: 1,
          prompt: 'How should you bring up your non-traditional background?',
          options: [
            { text: 'Once, briefly, framed as evidence of a strength', correct: true, why: 'It is part of your story, not a confession. One clear mention with a strength attached is enough.' },
            { text: 'Repeatedly, so they lower their expectations', why: 'That invites them to grade you on the gap instead of the evidence.' },
            { text: 'Never, and hope it does not come up', why: 'It is on your resume. Owning it is stronger than dodging it.' },
          ],
        },
        {
          id: 'bh-nontraditional-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which concrete strength best comes from Sam’s help-desk years?',
          options: [
            { text: 'Empathy for users when software fails, which shapes how you design errors, logs and APIs', correct: true, why: 'This is specific and believable, and you can back it with an example.' },
            { text: 'Being good at algorithms', why: 'Support work does not build algorithm skills. Claiming it would be easy to disprove.' },
            { text: 'Knowing the ticketing tool', why: 'True, but tool knowledge is a weak signal for an engineering role. The deeper lesson is user empathy and triage.' },
          ],
        },
        {
          id: 'bh-nontraditional-q3',
          kind: 'choice',
          level: 3,
          prompt: '“How do you handle the theory side without a CS degree?” Which answer is strongest?',
          options: [
            { text: 'Name the gap, describe the specific study plan you are following, and offer to show it in the coding round', correct: true, why: 'Honest, concrete and confident. It converts a gap into evidence of drive.' },
            { text: '“Theory doesn’t matter in real jobs.”', why: 'Dismissive, and wrong for interviews that test it directly. It signals you will not do well in that round.' },
            { text: '“I just ask AI when I need it.”', why: 'Many rounds ban AI, and it suggests you cannot verify what the AI tells you.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-nontraditional-r1',
          prompt: 'I notice you studied biology rather than computer science. How has that shaped you as an engineer?',
          seconds: 60,
          outline: ['Own it in one sentence, no apology', 'Help desk to engineering as proof of learning fast', 'User empathy from support with a concrete example', 'Name the fundamentals gap and your plan', 'Confident close'],
          model: "It's shaped me a lot, mostly in good ways. I studied biology, taught myself to program, and before engineering I worked on the IT help desk for a 40-branch library system. So I learned to learn by shipping: I went from the help desk to a booking API that 300 clinics use, then to Java at Acme Freight. Support also made me think about the person on the other end. [A concrete example, for example how you write error responses or logs because of what you saw in tickets.] The part I've had to be deliberate about is formal CS, algorithms and complexity. I'm working through [your plan, for example a structured set of patterns with timed practice], and I'm comfortable showing that in the coding rounds.",
          pitfalls: ['Apologizing for the path', 'Claiming theory you have not studied', 'Putting down degrees'],
          followUps: ['What is the hardest CS concept you have had to learn on your own?', 'What is the time complexity of the main thing you built at work?', 'How do you decide what to learn next?'],
          draft: true,
        },
      ],
      minutes: 12,
    },
  ],
  boss: [
    {
      id: 'bh-your-story-q1',
      kind: 'choice',
      level: 3,
      prompt: 'Your “tell me about yourself” runs 2 minutes 40 seconds. What should you cut first?',
      options: [
        { text: 'The chronology of the early years, keeping the present and the close', correct: true, why: 'The present carries your strongest evidence and the close points at the role. Early history compresses best.' },
        { text: 'The close about why this company', why: 'The close is what connects you to them. Cut history instead.' },
        { text: 'The numbers, to save words', why: 'Numbers are the most credible words in the answer.' },
      ],
    },
    {
      id: 'bh-your-story-q2',
      kind: 'multi',
      level: 3,
      prompt: "What's wrong with this answer to “Why are you leaving?” Select all that apply.",
      context: `"Acme is honestly really slow. Everything needs approvals,
and my team doesn't really get modern engineering. I want to go
somewhere that moves faster, plus the pay here isn't great."`,
      options: [
        { text: 'It criticizes the employer and the team', correct: true, why: 'Right. Negativity about people and employers is the biggest red flag in this answer.' },
        { text: '“Approvals” and process exist at every big company, so it predicts unhappiness there too', correct: true, why: 'Right. Avoid reasons the new company shares.' },
        { text: 'It never mentions what was done there or what comes next', correct: true, why: 'Right. No delivery and no forward pull.' },
        { text: 'It is too short', why: 'Short is fine for this question. The content is the problem.' },
      ],
    },
    {
      id: 'bh-your-story-q3',
      kind: 'choice',
      level: 2,
      prompt: 'Which hook in your “tell me about yourself” is most likely to lead to a strong follow-up for you?',
      options: [
        { text: 'The reusable import library other teams adopted', correct: true, why: 'It is real, specific, and Sam can go three layers deep on it: design, approval and adoption.' },
        { text: '“I’m passionate about technology”', why: 'It is not a hook. There is nothing for them to ask about.' },
        { text: 'A list of every language you have touched', why: 'It invites “rate yourself in X” questions on things you used once.' },
      ],
    },
    {
      id: 'bh-your-story-q4',
      kind: 'choice',
      level: 3,
      prompt: 'An Anthropic interviewer asks why you want to work there. Which approach fits a values-heavy loop best?',
      options: [
        { text: 'A specific, personal reason tied to your own experience with AI tools and their failure modes, plus why this team', correct: true, why: 'Values rounds look for genuine, reasoned motivation. Your own use of AI tools gives you real material.' },
        { text: '“Because AI is the future.”', why: 'Generic and canned, exactly what values rounds penalize.' },
        { text: '“Because it’s the best-paying offer I could get.”', why: 'Honest perhaps, but it says nothing about fit or mission.' },
      ],
    },
  ],
};
