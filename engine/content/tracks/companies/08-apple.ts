import type { Unit } from '../../types.ts';

export const applePlaybook: Unit = {
  id: 'co-apple',
  track: 'companies',
  title: 'Apple playbook',
  icon: 'AP',
  blurb: 'Team-specific loops, domain depth, project deep dives, and craft as the quality bar.',
  concepts: [
    {
      id: 'co-apple-loop',
      title: 'The Apple loop',
      hook: 'At Apple you interview for one specific team, and that team decides what "technical" means in your loop.',
      predict: {
        prompt: 'You pass Google\'s loop and then wait for team match. At Apple, when do you find out which team you would join?',
        options: ['After the onsite, in a team-match phase', 'Before you start: you apply to and interview with one team', 'On your first day'],
        reveal: 'Apple hires into a specific team from the start, so there is no team match afterwards. That also means each team sets its own technical depth, and a No from one team does not block you from applying to others.',
      },
      explain: {
        story: {
          body: [
            'Apple describes itself as "experts leading experts". In hiring, that means the team you apply to runs the loop and probes the domain it works in: networking, OS and concurrency, or JavaScript and the DOM for a web team.',
            'Candidates (2025–2026) describe a long single day of 4–8 rounds, often 5–6, plus a team lunch that may be evaluative. Expect a deep dive on your own projects, practical coding with class design, and questions about the team\'s domain.',
            'Apple is secretive, so you may learn little about the actual product until you join. Prepare from the job description, and confirm the round list with your recruiter.',
          ],
          takeaway: 'One team, one domain, one long day: read the job description like a syllabus.',
        },
        visual: {
          body: [
            'The hiring-manager screen comes early and already includes a project deep dive, so your strongest project story is needed from the second conversation.',
          ],
          code: `Recruiter
   |
Hiring-manager screen  (project deep dive)
   |
Technical phone screen x1-2
   |
Onsite or virtual: 4-8 rounds, often 5-6 in one day
   +-- practical coding + class design
   +-- team domain depth (OS, networking, web, ...)
   +-- project deep dive
   +-- "Why Apple" / product questions
   +-- team lunch (may be evaluative)
   |
2-3 weeks of waiting  ->  offer or templated rejection
Total: about 4-8 weeks`,
          takeaway: 'Deep dive early, domain depth onsite, a long wait after.',
        },
        math: {
          body: [
            'Candidate-reported facts [M]: mid-level is ICT3, and some candidates land at ICT4. The loop is 4–8 rounds, often 5–6. The process takes about 4–8 weeks, with 2–3 weeks of waiting after the onsite.',
            'Rejections are templated, so you usually get no specific feedback. A No from one team does not block other teams.',
            'AI policy: Apple has made no official public statement that the research found. Candidate reports consistently say AI is banned [L/M]. Prepare without it, and confirm with your recruiter.',
          ],
          formula: 'Mid-level   = ICT3 (some land ICT4)\nOnsite      = 4-8 rounds, often 5-6, one day\nTimeline    = 4-8 weeks; 2-3 weeks wait post-onsite\nTeam match  = none (you apply to one team)\nAI          = reported banned',
        },
        example: {
          body: [
            'You find two Apple roles: one is a services team asking for Java, distributed systems and SQL; the other is an iOS framework team asking for Swift and Objective-C. Your stack fits the first; apply there and go deep on its domain.',
            'From that job description, your domain list might be: REST API design and versioning, concurrency in Java, SQL indexing and query plans, and service reliability. Those become your technical prep alongside medium DSA.',
          ],
          takeaway: 'Choose the team whose domain matches your stack, then prep that domain.',
        },
      },
      checks: [
        {
          id: 'co-apple-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the biggest structural difference between Apple\'s loop and Google\'s?',
          options: [
            { text: 'Apple hires into a specific team from the start, so the team sets the domain and there is no team match afterwards', correct: true, why: 'Right. Google often runs team match separately; Apple\'s loop is owned by one team.' },
            { text: 'Apple uses a hiring committee of people who never met you', why: 'That describes Google\'s hiring committee, not Apple.' },
            { text: 'Apple has no coding rounds', why: 'Candidates report practical coding and class design in Apple loops.' },
          ],
        },
        {
          id: 'co-apple-loop-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Apple rejects you with a templated email. What can you do?',
          options: [
            { text: 'Apply to a different Apple team whose domain fits; a No from one team does not block others', correct: true, why: 'Candidates report that decisions are per team, so another team is a fresh start.' },
            { text: 'Nothing: Apple blocks reapplying for 12 months company-wide', why: 'A 12-month reapply wait is Anthropic\'s published rule, not something reported for Apple.' },
            { text: 'Ask for detailed feedback, which Apple always provides', why: 'Rejections are reported as templated, so do not count on detailed feedback.' },
          ],
        },
        {
          id: 'co-apple-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'At lunch with the team on your onsite day, how should you act?',
          options: [
            { text: 'Stay engaged and professional: ask about their work, since lunch may be part of the evaluation', correct: true, why: 'Candidates report that the team lunch can be evaluative. Treat it as a conversation round.' },
            { text: 'Relax completely; it is just a break', why: 'Lunch can feed into the decision. You can be relaxed, but stay engaged.' },
            { text: 'Ask detailed questions about unreleased products', why: 'Apple is secretive. Pushing for product details is awkward; ask about how the team works instead.' },
          ],
        },
        {
          id: 'co-apple-loop-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Your second conversation is with the hiring manager. What should you have ready?',
          options: [
            { text: 'A project deep dive: architecture, your decisions, tradeoffs, what you would change', correct: true, why: 'Apple\'s hiring-manager screen includes a project deep dive, so you need your strongest project story early.' },
            { text: 'Only salary expectations', why: 'Compensation comes up with the recruiter. The hiring manager probes your work.' },
            { text: 'A LeetCode hard solution', why: 'Coding comes in the technical screens. The HM screen centers on your projects.' },
          ],
        },
      ],
      minutes: 12,
    },
    {
      id: 'co-apple-values',
      title: 'What Apple screens for',
      hook: 'Apple looks for craft: domain expertise, care about quality, and the ability to defend your decisions in a "passionate, collaborative debate".',
      explain: {
        story: {
          body: [
            'Apple frames how it works around collaboration ("passionate, collaborative debate") and innovation ("bold yet informed risks"). In interviews this shows up as pushback: interviewers challenge your design choices and want to see you defend them with reasons, then update when you are wrong.',
            'Craft and quality are the thread. A reliability fix, a clean API contract, or a careful vulnerability remediation tells an Apple interviewer more than a long list of technologies.',
          ],
          takeaway: 'Show care about quality and defend your choices with reasons.',
        },
        math: {
          body: [
            'Apple publishes "Apple Values" [H]. Privacy is the one most often tied to engineering decisions, so it is the easiest to connect to your work.',
          ],
          formula: 'Apple Values: Accessibility, Education, Environment,\n  Inclusion and Diversity, Privacy, Racial Equity and Justice,\n  Supply Chain Innovation\nHow Apple works: collaboration ("passionate, collaborative debate"),\n  innovation ("bold yet informed risks"), experts leading experts',
        },
        example: {
          body: [
            'Pick the stories that show quality and depth. Have each one ready as a deep dive where you can draw the architecture and explain every decision.',
          ],
          code: `Craft / quality  -> Booking API contracts used by about 300 clinics
                    (contracts other teams depend on must be exact)
Reliability      -> Tidewatch outage: rotation, disk alert, second monitor
Performance      -> Tracking API tuning, 30-60%
Privacy          -> Patient booking data at Brightside Clinics
                    ([specific practice you followed])
Experts/depth    -> Reusable carrier-import library in two weeks
Bold, informed   -> ML POC targeting half the false delay alerts`,
          takeaway: 'The best Apple stories are about getting details right.',
        },
      },
      checks: [
        {
          id: 'co-apple-values-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which value from Apple\'s published list connects most directly to everyday engineering decisions?',
          options: [
            { text: 'Privacy', correct: true, why: 'Privacy shapes data handling, logging and API design, so it is the easiest value to tie to your work.' },
            { text: 'Frugality', why: 'Frugality is an Amazon Leadership Principle and is not on Apple\'s list.' },
            { text: 'Move fast', why: 'That is one of Meta\'s values, not Apple\'s.' },
          ],
        },
        {
          id: 'co-apple-values-q2',
          kind: 'choice',
          level: 2,
          prompt: 'During your deep dive, an Apple interviewer says, "Why didn\'t you just use a message queue there?" What is the best response?',
          options: [
            { text: 'Explain the tradeoff you weighed, and acknowledge the case where a queue would have been better', correct: true, why: 'This is the "passionate, collaborative debate" Apple describes: defend with reasons, update where they are right.' },
            { text: 'Agree immediately that a queue would have been better', why: 'Folding without reasoning suggests you did not make the decision deliberately.' },
            { text: 'Insist your design was the only correct choice', why: 'Defending without listening fails the collaborative part of the debate.' },
          ],
        },
        {
          id: 'co-apple-values-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Which story best shows craft for an Apple interviewer?',
          options: [
            { text: 'Designing the booking API contracts precisely because hundreds of clinics and a mobile team depended on them', correct: true, why: 'Getting a contract exactly right for many consumers is a quality story with real stakes.' },
            { text: 'Listing every framework you have used', why: 'Breadth without depth is the opposite of what an "experts leading experts" team looks for.' },
            { text: 'Shipping a feature the night before a deadline without tests', why: 'This signals speed over quality, the wrong emphasis for Apple.' },
          ],
        },
      ],
      minutes: 10,
    },
    {
      id: 'co-apple-scripts',
      title: 'Your Apple scripts',
      hook: 'Rehearse an intro that leads with quality, a team-specific "Why Apple", and a craft story you can defend under questioning.',
      explain: {
        story: {
          body: [
            'For Apple, open your intro with craft: something you made reliable, precise or fast. Your "Why Apple" must name the team\'s domain, because Apple hires into teams and generic love for the iPhone does not show fit.',
            'Your craft story should hold up to three levels of "why". Apple interviewers dig into details, so know the alternatives you rejected.',
          ],
          takeaway: 'Lead with quality; tie "why" to the team\'s domain.',
        },
        visual: {
          body: [
            'A craft story has a different emphasis from a generic STAR story: more time on the decisions and the quality bar, less on the setup.',
          ],
          code: `Context  (15s)  what it was, who depended on it
Bar      (20s)  what "good" meant: correctness, compatibility, speed
Choices  (60s)  2-3 decisions, the alternative you rejected, why
Check    (25s)  how you verified it met the bar
Result   (20s)  what happened; what you would refine`,
          takeaway: 'Spend most of the time on decisions and verification.',
        },
        example: {
          body: [
            'Questions to ask Apple interviewers: Who owns decisions in this area? How does the team work with design? What does quality mean here before a release? What would make someone excellent in their first year?',
            'These questions show you care about quality and ownership, and they are safe to ask without prying into unreleased products.',
          ],
          takeaway: 'Ask about ownership, design partnership and the quality bar.',
        },
      },
      checks: [
        {
          id: 'co-apple-scripts-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Which "Why Apple" opening is strongest for a services team role?',
          options: [
            { text: '"Your team runs the backend services behind [product], and reliable APIs at that scale are the work I care most about."', correct: true, why: 'It names the team\'s domain and connects it to your strength.' },
            { text: '"I have loved Apple products since I was a kid."', why: 'Common and sincere, but it shows fandom, not fit for the team.' },
            { text: '"Apple is the most valuable brand in the world."', why: 'About Apple\'s status, not about the work you would do.' },
          ],
        },
        {
          id: 'co-apple-scripts-q2',
          kind: 'choice',
          level: 3,
          prompt: 'In your craft story, where should most of the two or three minutes go?',
          options: [
            { text: 'The decisions you made, the alternatives you rejected, and how you verified quality', correct: true, why: 'Apple interviewers probe decisions and the quality bar. Setup should be brief.' },
            { text: 'Background on the company and project history', why: 'Context matters, but spending most of the time there leaves no room for the craft.' },
            { text: 'Praise from your manager afterwards', why: 'Recognition is a weak signal compared with the decisions themselves.' },
          ],
        },
        {
          id: 'co-apple-scripts-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Which question is the best one to ask an Apple interviewer?',
          options: [
            { text: '"What does quality mean on this team before a release?"', correct: true, why: 'It shows you care about craft and gives you real information about the team.' },
            { text: '"What is the next product you are launching?"', why: 'Apple is secretive; this puts the interviewer in an awkward spot.' },
            { text: '"How soon can I switch teams?"', why: 'Signals you are not committed to the team you applied to.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-apple-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: Acme Freight, Java/Spring Boot, PostgreSQL, shipment tracking',
            'Proof with a quality angle: 30–60% faster endpoints, each fix measured',
            'Path: help desk to developer, the booking API at Brightside Clinics, no CS degree',
            'How I work: measure first, own what I ship',
            'Bridge: this team\'s domain',
          ],
          model: "I'm a software engineer at Acme Freight, working in Java and Spring Boot with PostgreSQL on the platform that tracks every shipment. The work I'm proudest of is about getting details right: I made our busiest endpoints 30 to 60 percent faster, measuring each fix on its own so I knew which ones mattered. Before that I was at Brightside Clinics, where I built version two of the booking API that about 300 clinics use, so the contracts had to be exact. I came from an IT help desk and don't have a CS degree; I learned by shipping. [Team name]'s work on [domain from the job post] is the kind of careful backend work I want to go deeper on.",
          pitfalls: ['Listing technologies instead of showing care for quality', 'Not naming the team', 'Over 75 seconds'],
          followUps: ['Walk me through the optimization.', 'How did you verify the vulnerability fixes?'],
          draft: true,
        },
        {
          id: 'co-apple-scripts-r2',
          prompt: 'Why Apple?',
          seconds: 60,
          outline: [
            'The team\'s specific domain, from the job description',
            'Your fit with that domain',
            'Craft and attention to detail',
            'Privacy, tied to data you have handled',
          ],
          model: "Mainly the team. [Team name] works on [domain from the job post], and that's close to what I do now: backend services where correctness matters more than flash. Second, Apple's reputation for attention to detail matches how I like to work. At Brightside the booking API I built was used by about 300 clinics, and I learned that a small contract mistake becomes everyone's problem. Third, privacy. I've handled patient booking data, so careful data handling is normal for me, and I want to work somewhere that treats it as a product value, not a checkbox.",
          pitfalls: ['Talking about being a fan of the products', 'No mention of the team', 'Asking about unreleased products'],
          followUps: ['What would you improve in one of our products?', 'What do you know about how our team works?'],
          draft: true,
        },
        {
          id: 'co-apple-scripts-r3',
          prompt: 'Tell me about something you built where quality really mattered to you.',
          seconds: 150,
          outline: [
            'Context: the booking API contracts at Brightside Clinics and who depended on them',
            'The quality bar: what "correct" meant for consumers',
            '2–3 decisions with the alternatives you rejected',
            'How you verified it',
            'Result, and what you would refine',
          ],
          model: "At Brightside Clinics I built version two of the booking API, which about 300 clinics use through a new mobile app. The quality bar was the contract: the mobile team built against it in parallel, so any change in field names, types or error shapes would break them. I made a few deliberate decisions. First, we wrote the contract first as an OpenAPI file both teams reviewed, instead of documenting the code afterwards, because it moved the arguments before any code existed. Second, [decision two, for example how errors and empty results were represented]. Third, [decision three, for example versioning or backward compatibility]. To verify it I [how: tests against the contract, review with consumers, staging checks]. The result was that it shipped on the agreed date. If I did it again I'd [one refinement].",
          pitfalls: ['Staying high level so the interviewer cannot probe', 'No alternatives considered', 'Claiming results you cannot back up'],
          followUps: ['Why that error format?', 'How would you change the contract without breaking stores?', 'What did you test, exactly?'],
          draft: true,
        },
      ],
      minutes: 15,
    },
  ],
  boss: [
    {
      id: 'co-apple-q1',
      kind: 'choice',
      level: 3,
      prompt: 'You can apply to an Apple web team (JavaScript, DOM performance) or a services team (Java, distributed systems, SQL). You have two weeks. What is the best plan?',
      options: [
        { text: 'Apply to the services team and prepare its domain: API design, Java concurrency, SQL performance, plus medium DSA', correct: true, why: 'Apple loops are team-specific, so pick the domain that matches your strongest experience and go deep.' },
        { text: 'Apply to both and prepare general LeetCode only', why: 'Domain depth is a large part of Apple loops; general DSA alone leaves a gap.' },
        { text: 'Apply to the web team because React is on your resume', why: 'React is part of your work, but your deepest experience is Java and SQL backends. Lead with your strength.' },
      ],
    },
    {
      id: 'co-apple-q2',
      kind: 'choice',
      level: 2,
      prompt: 'Which statement about Apple\'s process is reported by candidates (2025–2026)?',
      options: [
        { text: 'Mid-level is ICT3, the onsite is often 5–6 rounds in one day, and there is a 2–3 week wait afterwards', correct: true, why: 'All three match the candidate reports in the research.' },
        { text: 'Apple requires an in-person onsite and disqualifies anyone who uses ChatGPT, per its official page', why: 'That describes NVIDIA\'s published rules, not Apple\'s.' },
        { text: 'Apple runs a team-match phase that can take months', why: 'Apple hires into specific teams, so there is no team match after the loop.' },
      ],
    },
    {
      id: 'co-apple-q3',
      kind: 'choice',
      level: 3,
      prompt: 'Your interviewer asks, "What would you improve in one of our products?" What is the best approach?',
      options: [
        { text: 'Pick a product you actually use, name one specific friction, and propose a concrete improvement with its tradeoff', correct: true, why: 'Specific and constructive, with a tradeoff. That is the "bold yet informed" style Apple describes.' },
        { text: 'Say everything is already perfect', why: 'Flattery dodges the question and shows no product judgment.' },
        { text: 'Criticize the company\'s strategy broadly', why: 'Broad criticism without a concrete, buildable improvement is not useful product thinking.' },
      ],
    },
  ],
};
