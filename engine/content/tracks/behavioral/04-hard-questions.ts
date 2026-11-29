import type { Unit } from '../../types.ts';

export const hardQuestions: Unit = {
  id: 'bh-hard',
  title: 'The hard questions',
  track: 'behavioral',
  icon: 'HQ',
  blurb: "Failure, conflict, disagreeing with your manager, critical feedback, slipping deadlines, AI tools, and the questions you ask back.",
  concepts: [
    {
      id: 'bh-failure',
      title: 'A failure or mistake',
      hook: "They are testing self-awareness and what changed afterwards, not whether you have ever failed.",
      predict: {
        prompt: 'What is the interviewer mostly listening for in “Tell me about a time you failed”?',
        options: ['How serious the failure was', 'Whether you own it and what you changed afterwards', 'Whether it was someone else’s fault'],
        reveal: "Ownership and change. A modest failure, owned plainly, with a lasting change in how you work, scores far better than a dramatic one told defensively.",
      },
      explain: {
        story: {
          body: [
            "Everyone who ships software breaks something. An interviewer who hears “I can’t think of a real failure” concludes either that you do not take risks or that you do not notice your mistakes. Both are worse than the failure itself.",
            "The best failure stories have a mistake that was clearly yours, a real consequence, a calm response, and a change that stuck. Sam’s Tidewatch outage has all four: no log rotation and no disk alert, a night when checks stopped silently, a fix in layers, and limits and alerts built in from the start ever since.",
          ],
          takeaway: 'Own it plainly, keep the failure short, spend the time on what you did and what changed.',
        },
        math: {
          body: [
            "Time split: about 20 percent on the failure and its consequence, 50 percent on how you responded, 30 percent on what you changed permanently and the learning.",
            "Rules. The mistake must be yours, not a teammate’s or the cloud provider’s. It must be real, not a disguised strength like “I work too hard”. It should not be a catastrophic lapse of judgment or ethics. And the change must be something you still do, so you can give a later example of it.",
          ],
          formula: 'Failure (20%) = my mistake + consequence\nResponse (50%) = contain, diagnose, fix\nChange (30%) = what I do differently now + evidence it stuck',
        },
        example: {
          body: [
            "Weak: “My biggest failure is that I’m a perfectionist, so sometimes I spend too long polishing.” Interviewers have heard this thousands of times. It reads as dodging the question.",
            "Strong opening: “On Tidewatch, my own uptime monitor, I let the logs grow with no rotation and no alert on disk space. One night the disk filled, and no site was checked until the next morning.” One sentence of mistake, one of consequence, then on to the response.",
          ],
          takeaway: 'A real, modest, owned failure beats a disguised strength.',
        },
      },
      checks: [
        {
          id: 'bh-failure-q1',
          kind: 'choice',
          level: 1,
          prompt: "What's wrong with answering “My biggest weakness is that I care too much about quality”?",
          options: [
            { text: 'It is a disguised strength, so it reads as dodging and shows no self-awareness', correct: true, why: 'Interviewers recognize it instantly. It tells them nothing about how you handle real mistakes.' },
            { text: 'Nothing; it shows high standards', why: 'It is the most common non-answer. It leaves the self-awareness cell empty.' },
            { text: 'It is too honest', why: 'The problem is the opposite: it avoids honesty about a real mistake.' },
          ],
        },
        {
          id: 'bh-failure-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which version of the Tidewatch failure is stronger?',
          options: [
            { text: '“I never set up log rotation or a disk alert. That was my call, and it is why the checks could stop for hours without anyone knowing.”', correct: true, why: 'Clear ownership of a design gap, with its consequence. That is what makes it a failure story.' },
            { text: '“The server stopped overnight, probably a problem on the hosting provider’s side.”', why: 'It shifts blame to an unconfirmed cause and skips the full disk that was confirmed.' },
            { text: '“Things went down but I fixed it really fast.”', why: 'It was down until the next morning, and it hides the mistake behind the fix.' },
          ],
        },
        {
          id: 'bh-failure-q3',
          kind: 'choice',
          level: 2,
          prompt: 'The interviewer follows up: “What would you do differently?” Best answer?',
          options: [
            { text: 'Name specific things you would have built first: log rotation, a disk alert and a monitor for the monitor', correct: true, why: 'Specific, technical and consistent with the fix that was actually made.' },
            { text: '“I’d be more careful.”', why: 'Too vague to be evidence of learning.' },
            { text: '“Nothing, it all worked out.”', why: 'That denies the learning the question is looking for.' },
          ],
        },
        {
          id: 'bh-failure-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Some interviewers ask for a failure at work, not on a side project. How should you prepare?',
          options: [
            { text: 'Have a second, real work failure ready, even a small one such as a bug you shipped or an estimate you missed, told with the same structure', correct: true, why: 'A modest real work story with a clear lesson is fine. It shows the habit is not limited to side projects.' },
            { text: 'Present the side-project story as if it happened at your job', why: 'That is fabrication.' },
            { text: 'Say you have never failed at work', why: 'Unbelievable, and it signals low self-awareness.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-failure-r1',
          prompt: 'Tell me about a time you made a mistake.',
          seconds: 150,
          outline: ['The mistake in one sentence, owned: no log rotation, no disk alert', 'The consequence: checks stopped overnight, a site down unnoticed', 'How you recovered and diagnosed: a full disk confirmed', 'The layered fix', 'What you changed permanently: limits and alerts before load'],
          model: "The clearest one is on Tidewatch, a small uptime monitor I built and run myself, in Go on one server, checking a few dozen websites for friends and local groups. When I set it up I never added log rotation, and nothing alerted on disk space. That was my decision, and it was a mistake.\n\nOne night the logs filled the disk and the checker stopped. Because the monitor itself wasn't monitored, nothing told me, and a friend's shop site was down for three hours before anyone noticed.\n\nThe next morning I cleared the disk and confirmed the cause from the server's own logs: the write errors started the minute the disk hit 100 percent. There might have been something else going on, but I never found anything, so I don't claim it.\n\nThe fix was layered: log rotation with a size cap, an alert that pages me when the disk passes 80 percent, and a second, independent monitor that checks Tidewatch every five minutes.\n\nThe bigger change was to how I build. The reason it stayed silent for hours was that nothing told me. Now limits and alerts are things I put in before I add load, not after the first outage.",
          pitfalls: ['Blaming the cloud or an unconfirmed network cause', 'Spending a minute on the architecture first', 'Minimizing the impact', 'A learning that is just “be more careful”'],
          followUps: ['What would you do differently from the start?', 'How do you know it will not happen again?', 'How did your users react, and what did you tell them?', 'Tell me about a mistake at your day job.'],
          draft: true,
        },
        {
          id: 'bh-failure-r2',
          prompt: 'Tell me about a mistake you made at work.',
          seconds: 120,
          outline: ['The mistake, owned in one sentence', 'The consequence, honestly sized', 'What you did immediately', 'What you changed afterwards', 'Evidence the change stuck'],
          model: "At [your company], I [the real mistake, for example shipped a change without testing an edge case, or underestimated a task]. The result was [the real consequence, honestly sized, for example a bug that reached a test environment, or a delay of a few days].\n\nAs soon as I realized, I [what you did first, for example told my lead, rolled back or fixed it, and checked whether anything else was affected]. Then I [the deeper fix, for example added the missing test or changed how I estimate].\n\nWhat I changed afterwards is [the lasting habit]. For example, [a later time you used that habit]. It was a small mistake, but it changed how I work.",
          pitfalls: ['Choosing a mistake that was really someone else’s', 'Overdramatizing or trivializing the impact', 'No lasting change'],
          followUps: ['How did your manager react?', 'What would have happened if you had not caught it?', 'Have you made a similar mistake since?'],
          draft: true,
        },
      ],
      minutes: 15,
    },
    {
      id: 'bh-conflict',
      title: 'Conflict with a teammate',
      hook: "Show that you can disagree on substance, understand the other view, resolve it with data or a conversation, and keep the relationship.",
      explain: {
        story: {
          body: [
            "Conflict questions are not asking whether you win arguments. They are asking whether people want to work with you after you disagree with them. The signals are listening, separating the person from the issue, and moving the decision to evidence.",
            "The best conflict stories often end with a compromise or with you changing your mind for a good reason. “They were right about X, so we did Y” is a very strong sentence in a conflict story.",
          ],
          takeaway: 'Disagree on substance, describe them fairly, resolve with evidence, keep the relationship.',
        },
        math: {
          body: [
            "Structure: the disagreement on substance (not personality); their view, stated fairly, ideally with what was right about it; what you did (a one-to-one conversation, data, a small prototype, a compromise, or escalating together to a tie-breaker); the outcome; the relationship afterwards; one learning.",
            "Avoid: describing the other person as difficult or incompetent; stories that are really about your manager (that is a separate question); conflicts you resolved by going around someone; and stories where nothing was at stake.",
          ],
          formula: 'Issue (substance) -> their view fairly -> how I resolved -> outcome -> relationship after -> learning',
        },
        visual: {
          body: [
            "Draw the resolution ladder. Start at the bottom and only climb if the step below did not work. Interviewers like hearing that you started with a direct conversation.",
          ],
          code: `4. Escalate TOGETHER to a tie-breaker (lead, design review)
3. Compromise or time-boxed experiment
2. Bring data / a quick prototype for both options
1. Talk one to one: understand their reasoning first
---------------------------------------------------
0. (never) comment wars, going around them, silent resentment`,
        },
        example: {
          body: [
            "Code-review scaffold, for a real event only: “A teammate [their role] reviewed my PR and wanted [their change]. I thought [your view] because [reason]. Instead of arguing in comments, I asked for a quick call. Their concern was really [their underlying concern], which was fair. We [the resolution]. Since then [how you work together].”",
            "The strongest line in that story is the moment you name their underlying concern. It shows you listened past the surface disagreement.",
          ],
          takeaway: 'Find and name their underlying concern.',
        },
      },
      checks: [
        {
          id: 'bh-conflict-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the first step on the resolution ladder?',
          options: [
            { text: 'A one-to-one conversation to understand their reasoning', correct: true, why: 'Most disagreements soften once you understand the other person’s actual concern.' },
            { text: 'Escalate to your manager', why: 'Escalating first signals you cannot resolve things with peers.' },
            { text: 'Keep arguing in the code review comments', why: 'Comment threads harden positions. Move to a conversation.' },
          ],
        },
        {
          id: 'bh-conflict-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which ending to a conflict story is strongest?',
          options: [
            { text: '“Their point about [X] was right, so we combined it with my approach, and we have worked well together since.”', correct: true, why: 'It shows openness, a good outcome and a healthy relationship.' },
            { text: '“In the end they admitted I was right.”', why: 'Winning is not the signal. It can sound like you need to be right.' },
            { text: '“We never really agreed, but I did it my way.”', why: 'It shows you overrode a teammate without resolution.' },
          ],
        },
        {
          id: 'bh-conflict-q3',
          kind: 'choice',
          level: 3,
          prompt: 'You and a teammate still disagree after talking and looking at data. What is the strongest next step to describe?',
          options: [
            { text: 'Agree together to take it to a tie-breaker, present both options fairly, then fully commit to the decision', correct: true, why: 'Escalating jointly and committing afterwards shows maturity, and it maps to Have Backbone; Disagree and Commit.' },
            { text: 'Quietly implement your version', why: 'Going around a teammate destroys trust.' },
            { text: 'Give in to avoid friction', why: 'Avoiding conflict when it matters is not resolution. Interviewers want backbone with respect.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-conflict-r1',
          prompt: 'Tell me about a conflict you had with a teammate and how you resolved it.',
          seconds: 150,
          outline: ['Setup: who, in role terms, and what you were working on', 'The disagreement on substance', 'Their view fairly, including what was right about it', 'How you resolved it: conversation first, then data', 'Outcome', 'Relationship afterwards and learning'],
          model: "At [your company] I was working on [the work] with [the teammate's role]. We disagreed about [the real issue, for example how to structure a change, whether to refactor first, or how much to test before merging].\n\nI thought [your view] because [your reason]. They thought [their view], because [their reason]. Looking back, they were right that [what was valid in their view].\n\nIt started in [where, for example code review comments], and I could see it going in circles, so I [what you did, for example asked for a quick call]. I asked what their main worry was, and it turned out to be [their underlying concern]. Then I [how you moved it to evidence, for example tried both options on one case, or showed a measurement].\n\nWe ended up [the resolution, for example taking my structure but adding their tests], and [the outcome]. Since then [how you work together, for example we review each other's PRs regularly].\n\nWhat I learned is to find the concern behind someone's position before I defend mine.",
          pitfalls: ['Using the scaffold without a real event', 'Painting the teammate as difficult', 'Winning as the only outcome', 'A disagreement with nothing at stake'],
          followUps: ['What would you do if they still disagreed?', 'How did you feel during it?', 'Was there anything you would handle differently?', 'Have you had a conflict you did not resolve well?'],
          draft: true,
        },
      ],
      minutes: 14,
    },
    {
      id: 'bh-disagree-manager',
      title: 'Disagreeing with your manager',
      hook: "Raise it privately with evidence and an alternative, then commit fully to the decision, which is Amazon’s Have Backbone; Disagree and Commit.",
      explain: {
        story: {
          body: [
            "This question tests two things at once: will you speak up when you think a decision is wrong, and will you then get behind the decision if it goes the other way? Candidates who only show one half lose points: either they never push back, or they push back and then drag their feet.",
            "Most resumes do not show a manager disagreement, so mine your real history. Good places to look: a priority call you questioned, an estimate you thought was unrealistic, a technical approach you would have done differently, or the questions you had to answer to get something approved.",
          ],
          takeaway: 'Push back with evidence, then commit for real.',
        },
        math: {
          body: [
            "Steps: raise it privately and early; bring evidence, not opinion; offer an alternative, not just an objection; listen to their constraints (they often know things you do not); accept the decision; commit fully and make it succeed; revisit only if new evidence appears.",
            "Escalating above your manager is appropriate only for ethics, safety, legal or security concerns, and even then you tell your manager first. In regulated work such as banking, a real compliance or security concern is exactly that case.",
          ],
          formula: 'Private + early -> evidence -> alternative -> listen -> decide -> commit fully\nEscalate past manager: ethics / safety / legal / security only, and say so first',
        },
        example: {
          body: [
            "Weak: “My manager wanted X, I knew it was wrong, so I went to their boss.” It fails both halves: no respectful pushback, and no commitment.",
            "Strong: “I thought [the decision] would cause [a problem], so I asked for a few minutes one on one and showed [evidence]. My manager explained [their constraint, such as a deadline or a dependency] that I had not known. We went with their plan, and I [what you did to make it succeed]. [The outcome.]” Whether you were right afterwards matters less than how you handled it.",
          ],
          takeaway: 'Their constraint, stated fairly, is often the best part of the story.',
        },
      },
      checks: [
        {
          id: 'bh-disagree-manager-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which Amazon Leadership Principle is this question most directly testing?',
          options: [
            { text: 'Have Backbone; Disagree and Commit', correct: true, why: 'It is exactly about challenging respectfully, then committing wholly to the decision.' },
            { text: 'Frugality', why: 'Frugality is about resourcefulness, not disagreement.' },
            { text: 'Think Big', why: 'Think Big is about bold direction, not handling a disagreement with your manager.' },
          ],
        },
        {
          id: 'bh-disagree-manager-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Your manager decides against your recommendation. What should the story show next?',
          options: [
            { text: 'That you committed fully and worked to make their plan succeed', correct: true, why: 'Commitment after disagreement is half of what is being tested.' },
            { text: 'That you kept raising it until they changed their mind', why: 'Relitigating without new evidence reads as not accepting decisions.' },
            { text: 'That you did the minimum because you disagreed', why: 'That is the opposite of commit, and a strong negative signal.' },
          ],
        },
        {
          id: 'bh-disagree-manager-q3',
          kind: 'choice',
          level: 3,
          prompt: 'When is going above your manager the right move?',
          options: [
            { text: 'For a genuine ethics, safety, legal or security concern, after telling your manager you are going to', correct: true, why: 'Those concerns justify escalation, and telling your manager first keeps it honest.' },
            { text: 'Whenever you are sure you are right', why: 'Being sure is not enough. For ordinary technical or priority calls, raise it, then commit.' },
            { text: 'Never, under any circumstances', why: 'Real ethics or security issues can warrant escalation, especially in regulated industries.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-disagree-manager-r1',
          prompt: 'Tell me about a time you disagreed with your manager.',
          seconds: 135,
          outline: ['The decision and why you disagreed', 'How you raised it: privately, early, with evidence', 'The alternative you proposed', 'Their constraint, stated fairly', 'The decision and how you committed', 'Outcome and learning'],
          model: "At [your company], my manager [the decision, for example wanted to prioritize a feature over a fix I thought was important, or set a timeline I thought was too tight]. I disagreed because [your reason, with the evidence you had].\n\nI didn't want to argue in a meeting, so I asked for a few minutes one on one. I showed [your evidence, for example the error rate, the estimate breakdown] and suggested [your alternative].\n\nMy manager listened, and explained [their constraint that you did not know about, for example a commitment to another team or a deadline from leadership]. That changed how I saw it, though I still [your remaining concern, if honest].\n\nWe went with [the decision]. Once it was decided I [how you committed, for example put my effort into making it work, and found a way to reduce the risk I'd worried about by doing X].\n\n[The outcome.] What I took from it is to bring evidence and an alternative when I disagree, and to ask about constraints before assuming the decision is wrong.",
          pitfalls: ['Inventing a disagreement', 'Going over the manager’s head for an ordinary call', 'Not committing afterwards', 'Making the manager look foolish'],
          followUps: ['Were you right in the end?', 'What would you have done if it was a security concern?', 'How is your relationship with that manager?', 'Have you ever disagreed and not said anything?'],
          draft: true,
        },
      ],
      minutes: 13,
    },
    {
      id: 'bh-feedback',
      title: 'Receiving critical feedback',
      hook: "Give specific feedback you actually received, show you took it without defensiveness, and prove the change stuck.",
      explain: {
        story: {
          body: [
            "Interviewers ask this to see whether you are coachable. A good answer has a real piece of feedback that stung a little, a calm reaction, a concrete change, and evidence that the change lasted.",
            "Early-career engineers commonly hear feedback like: PRs too large to review, not asking for help soon enough, communicating status too late, or diving into code before clarifying requirements. If one of those is true for you, it makes a perfectly good story.",
          ],
          takeaway: 'Real feedback, calm reaction, concrete change, proof it stuck.',
        },
        math: {
          body: [
            "Structure: the feedback, quoted as closely as you remember; your honest first reaction in one sentence; what you did to understand it (asked for examples); the specific change; evidence it worked, such as a later result or later feedback.",
            "Avoid: fake feedback (“they said I work too hard”), feedback you rejected without reason, feedback on something trivial, and blaming the person who gave it.",
          ],
          formula: 'Feedback (quoted) -> first reaction (honest, 1 line) -> clarify -> change -> evidence it stuck',
        },
        example: {
          body: [
            "Weak: “My manager said I should speak up more in meetings, so now I do.” No reaction, no specifics, no evidence.",
            "Strong shape: “In a review, [the person’s role] told me [the feedback, for example my PRs were too large to review properly]. My first reaction was to defend it, but I asked for examples, and they were right: [what you saw]. Since then I [the change, for example split work into smaller PRs with a clear description]. [Evidence, for example reviews come back faster and the same person mentioned it later].”",
          ],
          takeaway: 'Asking for examples is the move that shows coachability.',
        },
      },
      checks: [
        {
          id: 'bh-feedback-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the interviewer mainly assessing with a critical-feedback question?',
          options: [
            { text: 'Whether you are coachable: you take feedback calmly and actually change', correct: true, why: 'Yes. They want evidence that feedback to you produces improvement, not defensiveness.' },
            { text: 'Whether you have ever been criticized', why: 'Everyone has. The question is what you did with it.' },
            { text: 'Whether your manager was fair', why: 'Judging the person who gave feedback is not the point and often backfires.' },
          ],
        },
        {
          id: 'bh-feedback-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which detail most strengthens a feedback story?',
          options: [
            { text: 'Evidence the change stuck, such as later results or later feedback', correct: true, why: 'It proves you did not just agree in the moment.' },
            { text: 'How unfair the feedback felt', why: 'Dwelling on unfairness sounds defensive.' },
            { text: 'A list of all the feedback you have ever received', why: 'One real piece, handled well, is stronger than a list.' },
          ],
        },
        {
          id: 'bh-feedback-q3',
          kind: 'choice',
          level: 3,
          prompt: 'You received feedback you disagreed with. Can it be a good story?',
          options: [
            { text: 'Yes, if you sought to understand it, took what was valid, and explained your reasoning respectfully for the rest', correct: true, why: 'Thoughtful partial disagreement shows maturity, as long as you clearly engaged with it.' },
            { text: 'No, only feedback you fully accepted works', why: 'Partial acceptance handled well is a strong story.' },
            { text: 'Yes, as long as you explain why the feedback was wrong', why: 'If the story is only about why they were wrong, it reads as uncoachable.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-feedback-r1',
          prompt: 'Tell me about a time you received critical feedback.',
          seconds: 120,
          outline: ['The feedback, quoted as closely as you remember', 'Your honest first reaction', 'How you clarified it: asked for examples', 'The specific change you made', 'Evidence it stuck'],
          model: "At [your company], [the person's role] told me [the real feedback, as close to their words as you remember]. My honest first reaction was [your reaction, for example to explain why I'd done it that way].\n\nInstead, I asked for a couple of specific examples. [What the examples showed.] Once I saw them, I agreed: [what you realized].\n\nSo I changed [the specific change, for example how I size and describe PRs, or how early I flag risks]. Concretely, I [what you do now].\n\n[Evidence it stuck, for example a later project where it mattered, or the same person mentioning the improvement.] What I took from it is that asking for examples turns feedback from something that stings into something I can act on.",
          pitfalls: ['Fake or flattering feedback', 'Defending yourself for most of the answer', 'No evidence of change'],
          followUps: ['How do you usually ask for feedback?', 'Tell me about feedback you disagreed with.', 'Have you given critical feedback to a peer?'],
          draft: true,
        },
      ],
      minutes: 12,
    },
    {
      id: 'bh-deadline',
      title: 'Missed deadlines and changing priorities',
      hook: "Show that you flagged risk early, offered options, protected what mattered, and learned something about planning.",
      explain: {
        story: {
          body: [
            "Deadlines slip and priorities change; interviewers know that. What they are testing is when you noticed, who you told, and whether you came with options or just bad news.",
            "The worst version is the silent slip: you knew for a week and said nothing until the due date. The best version is that you said “this is at risk” as soon as you knew, proposed choices such as cutting scope or moving the date, and helped the team decide.",
          ],
          takeaway: 'Flag early, bring options, protect quality, learn about estimates.',
        },
        math: {
          body: [
            "Three levers when work is at risk: scope (ship a smaller first version), time (move the date), and people (get help, if that actually speeds things up). Quality, security and correctness are not levers; in a bank especially, you do not cut compliance or security corners to hit a date.",
            "For changing priorities, show that you understood why the priority changed, finished or cleanly paused the previous work, and communicated what was dropped so nobody was surprised.",
          ],
          formula: 'At risk? -> tell owner NOW -> options: cut scope | move date | add help\nNever trade away: correctness, security, compliance',
        },
        example: {
          body: [
            "Weak: “We missed the deadline because requirements kept changing. It wasn’t really anyone’s fault.” No ownership, no options, no learning.",
            "Strong shape: “About [how long] before the date I realized [the work] wouldn’t make it because [the real reason]. I told [the owner] that day, and offered two options: [option A, for example ship without one feature] or [option B, for example a week later]. We chose [option]. I [what you did to deliver]. Since then I [the planning change, for example break estimates into smaller pieces and re-check them mid-way].”",
          ],
          takeaway: 'The time between noticing and telling is what they are scoring.',
        },
      },
      checks: [
        {
          id: 'bh-deadline-q1',
          kind: 'choice',
          level: 1,
          prompt: 'You realize a deliverable will miss its date. When should you say so?',
          options: [
            { text: 'As soon as you know, with options', correct: true, why: 'Early warning lets the team choose between scope, time and help while all three are still possible.' },
            { text: 'On the due date, once you are certain', why: 'Waiting removes options and surprises people who depend on you.' },
            { text: 'Only if someone asks', why: 'Silence about risk is a common reason managers lose trust.' },
          ],
        },
        {
          id: 'bh-deadline-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which is NOT an acceptable lever to hit a date on a compliance application?',
          options: [
            { text: 'Skipping the security and correctness checks', correct: true, why: 'In regulated systems, security and correctness are not negotiable. Cut scope or move the date instead.' },
            { text: 'Shipping a smaller first version', why: 'Cutting scope is a legitimate and often the best lever.' },
            { text: 'Moving the date with stakeholders’ agreement', why: 'A negotiated new date is a legitimate lever.' },
          ],
        },
        {
          id: 'bh-deadline-q3',
          kind: 'choice',
          level: 3,
          prompt: "What's wrong with this answer?",
          context: `"Priorities changed halfway through, so I just switched to the new
project. The old one is probably still sitting there. It was
leadership's call, not mine."`,
          options: [
            { text: 'No clean handoff or pause of the old work, no communication about what was dropped, and it pushes responsibility away', correct: true, why: 'Changing priorities is normal. Leaving work unexplained and disowning it is the problem.' },
            { text: 'Switching projects was the wrong decision', why: 'Following a priority change is fine. How it was handled is the issue.' },
            { text: 'Nothing; leadership made the call', why: 'Leadership chose the priority, but you still own how your work was paused and communicated.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-deadline-r1',
          prompt: 'Tell me about a time you missed a deadline or priorities changed suddenly.',
          seconds: 135,
          outline: ['The work and the deadline or priority change', 'When you noticed the risk', 'Who you told, and how quickly', 'The options you offered', 'What was decided and how you delivered', 'What you changed about planning'],
          model: "At [your company], I was working on [the work] due [when, relative terms are fine]. About [how long] before that, I realized it wouldn't make it, because [the real reason, for example a dependency was late, or I had underestimated part of it].\n\nI told [the owner, by role] that same day rather than hoping to catch up. I came with options: [option A, for example ship the core part on time and the rest a week later] or [option B]. I was clear that [what you would not cut, for example testing on the billing logic].\n\nWe chose [the option]. I [what you did to deliver it], and [the outcome, for example the core shipped on the original date and the rest followed].\n\nWhat I changed afterwards is [the planning habit, for example breaking estimates into smaller pieces and checking them at the halfway point, so I see slips earlier].",
          pitfalls: ['Blaming requirements or other teams', 'Telling people late', 'Cutting quality to hit the date', 'No planning lesson'],
          followUps: ['How do you estimate work now?', 'What would you have done if the date could not move?', 'How did the stakeholders react?', 'Tell me about juggling several priorities at once.'],
          draft: true,
        },
      ],
      minutes: 12,
    },
    {
      id: 'bh-ai-tools',
      title: 'How you use AI coding tools and verify their output',
      hook: "Your strongest modern answer: a specific workflow of context, small tasks, line-by-line review, tests and approval, plus a real time you caught the AI being wrong.",
      explain: {
        story: {
          body: [
            "Treat the AI agent like a very fast junior engineer who has never seen your codebase. It needs context to do good work, it should get tasks small enough to review, and nothing it writes ships until you have read it and the tests agree.",
            "Most engineers who use these tools daily have real material here: instruction files a team adopted, a review rule they follow, a test that caught an agent’s mistake. That is far stronger than “I use Copilot, it’s great.”",
            "The interviewer also wants to know you are not dependent on it. Several loops ban AI by default (Anthropic says so in its candidate guidance), and many include at least one no-AI round. Say plainly that you can work without it, and that the review skill is what makes you effective with it.",
          ],
          takeaway: 'Context in, small tasks, review every line, tests decide, human approves.',
        },
        visual: {
          body: [
            "The workflow you can draw or narrate. Each arrow is a check, not a hand-off.",
          ],
          code: `context            task             agent         me               tests            release
(instruction  --> (small,     --> writes  --> review diff  --> unit/contract --> human
 files, app        clear spec)     change      line by line     /policy, -race    approval
 map, rules)                                   + security       in the build
                                               pass
     ^                                              |
     +---- mistake found? fix the instructions -----+`,
          takeaway: 'When the AI is wrong, fix the context so it is not wrong the same way twice.',
        },
        math: {
          body: [
            "What to verify on every AI change: correctness (tests pass and cover the edge cases you care about); security (input handling, secrets, auth, data exposure); fit (follows your conventions and architecture); dependencies (packages and APIs actually exist and are approved; models do invent them); and scope (it did not change things you did not ask for).",
            "Know your own facts cold: what context you give the agent (instruction files, an application map, written invariants), how big a task you hand over, what your tests and checks are, and who approves a release. Sam, for example, keeps a short instruction file in the Tidewatch repo, runs the Go tests with the race detector on every change, and reads every diff before merging.",
          ],
          formula: 'Verify: correctness | security | fit | dependencies exist | scope\nRule: no line ships that I have not read and a test has not exercised',
        },
        example: {
          body: [
            "Weak: “I use AI a lot, it makes me ten times faster, and I just check that it runs.” It invents a multiplier and describes no verification.",
            "Strong: “I give the agent context through instruction files and an application map, keep tasks small, read every diff, and let tests decide. For example, [a real time the AI was wrong, for example it called a library function that didn’t exist, or quietly changed behavior a test caught], and I [what you did, including updating the instructions].” The example is what makes the answer believable, so fill it with a real one.",
          ],
          takeaway: 'One real “caught it” example is worth more than any productivity claim.',
        },
      },
      checks: [
        {
          id: 'bh-ai-tools-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which answer to “How do you use AI coding tools?” is stronger?',
          options: [
            { text: 'A specific workflow (context files, small tasks, line-by-line review, tests, approval) plus a real example of catching a mistake', correct: true, why: 'Specific process plus evidence is what interviewers want, especially on AI-enabled rounds.' },
            { text: '“I use it for everything and it makes me ten times faster.”', why: 'An unsupported multiplier and no verification. It raises the worry that you ship unreviewed code.' },
            { text: '“I avoid AI tools because they make mistakes.”', why: 'Not true for you, and many teams now expect effective, verified AI use.' },
          ],
        },
        {
          id: 'bh-ai-tools-q2',
          kind: 'multi',
          level: 2,
          prompt: 'What should you verify on every AI-generated change? Select all that apply.',
          options: [
            { text: 'Correctness, through tests that cover edge cases', correct: true, why: 'Plausible-looking code is often subtly wrong. Tests are the referee.' },
            { text: 'That every package and API it uses actually exists and is approved', correct: true, why: 'Models can invent functions and packages, and unapproved dependencies are a security risk.' },
            { text: 'That it did not change code outside the task', correct: true, why: 'Scope creep in AI diffs is common and easy to miss.' },
            { text: 'Nothing, if it compiles', why: 'Compiling says nothing about correctness, security or scope.' },
          ],
        },
        {
          id: 'bh-ai-tools-q3',
          kind: 'choice',
          level: 2,
          prompt: 'An Anthropic interviewer says the coding round is no-AI. How should your AI answer prepare for that?',
          options: [
            { text: 'Make clear you can design, write and debug without AI, and that reviewing AI output relies on exactly those skills', correct: true, why: 'Anthropic bans AI in interviews unless told otherwise. Showing independence removes the dependency worry.' },
            { text: 'Ask whether they could make an exception', why: 'It signals you cannot work without it.' },
            { text: 'Say you are slower without AI but it does not matter', why: 'It concedes the exact weakness the no-AI round is testing.' },
          ],
        },
        {
          id: 'bh-ai-tools-q4',
          kind: 'choice',
          level: 3,
          prompt: 'When the agent makes the same kind of mistake twice, what is the best response?',
          options: [
            { text: 'Fix the code, then update the instruction file or add a test so the mistake is caught or prevented next time', correct: true, why: 'Fixing the context or the guardrail scales. Correcting each instance by hand does not.' },
            { text: 'Switch to a different model', why: 'Sometimes useful, but it does not address missing context or missing tests.' },
            { text: 'Stop using the agent for that kind of task forever', why: 'Overreaction. Better context and checks usually solve it.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-ai-tools-r1',
          prompt: 'How do you use AI coding tools, and how do you make sure their output is correct?',
          seconds: 120,
          outline: ['Your mental model: fast collaborator that needs context and review', 'Context: instruction files and application maps', 'Small tasks, read every diff, security pass', 'Tests and policy checks decide; you approve releases', 'A real example of catching an AI mistake', 'You can work without it'],
          model: "I use AI coding agents every day, and I treat them like a very fast engineer who has never seen the codebase. So most of my effort goes into context and verification.\n\nFor context, I write instruction files: conventions, how to build and test, the architecture, and things the agent must never do. On my side project every repo also has a short map of where things live, so the agent starts from facts instead of guessing.\n\nThen I keep tasks small enough to review, and I read every diff myself. I'm checking that it's correct, that it fits our conventions, that it didn't touch things I didn't ask for, that any library it calls actually exists, and the security side: input handling, secrets, auth.\n\nTests are the referee. The test suite runs with the race detector on every change, so if the agent breaks an invariant the build fails, and nothing ships without my review.\n\nA concrete example: [a real time the AI was wrong, what it did, how you caught it, and what you changed in the instructions or tests].\n\nAnd I'm comfortable working without it. The reason I can review AI output well is that I can write and debug the code myself.",
          pitfalls: ['Unverifiable productivity multipliers', 'No real example of catching a mistake', 'Sounding dependent on AI', 'Describing tools instead of your process'],
          followUps: ['Tell me about a time the AI got something badly wrong.', 'How do you handle AI tools with sensitive or regulated data?', 'What kinds of tasks do you not give to an agent?', 'How would you run an AI-enabled coding round: what would you do first?', 'How do you review a large AI-generated diff?'],
          draft: true,
        },
        {
          id: 'bh-ai-tools-r2',
          prompt: 'Tell me about a time an AI tool gave you wrong output. How did you catch it?',
          seconds: 90,
          outline: ['The task you gave it', 'What it got wrong, specifically', 'How you caught it: review, test, or production signal', 'The fix', 'What you changed so it would not recur'],
          model: "I asked the agent to [the real task]. It came back with code that looked right, but [the specific mistake, for example it used an API that doesn't exist in our version, changed behavior outside the task, or skipped an edge case].\n\nI caught it [how, for example reading the diff, a failing test, or a review pass]. [Why it would have mattered if it had shipped.]\n\nI fixed it by [the fix]. Then, because the same thing could happen again, I [what you changed, for example added a line to the instruction file, or wrote a test for that case]. That's my general rule: when the agent is wrong, I fix the context or the guardrail, not just the instance.",
          pitfalls: ['A vague or invented example', 'Blaming the tool without showing your process', 'No prevention step'],
          followUps: ['How often does that kind of mistake happen?', 'Would a test have caught it if you had not?', 'What kinds of mistakes are hardest to spot?'],
          draft: true,
        },
      ],
      minutes: 16,
    },
    {
      id: 'bh-questions',
      title: 'Questions to ask the interviewer',
      hook: "The last five minutes still count: two or three specific, tailored questions show curiosity, seriousness and judgment.",
      explain: {
        story: {
          body: [
            "“Do you have any questions for me?” is not a formality. An interviewer who hears “No, I think you covered everything” remembers a candidate who was not very curious. One who hears a sharp question about how the team works remembers someone who is already imagining the job.",
            "Tailor to the person. An engineer can tell you about code review and on-call. A hiring manager can tell you what success looks like at six months. A values or culture interviewer can tell you how the team handles disagreement. Asking each the question only they can answer well is a quiet signal of judgment.",
          ],
          takeaway: 'Prepare two or three per interviewer type, and ask the one only they can answer.',
        },
        math: {
          body: [
            "Rules: prepare at least three, because some get answered during the interview; open questions, not yes or no; nothing that is on the careers page; save compensation and benefits for the recruiter; and you may follow up on their answer, which turns it into a conversation.",
            "Timing: if only two minutes remain, ask one good question, not three rushed ones.",
          ],
          formula: 'Engineer  -> day-to-day, code review, testing, on-call, how AI tools are used\nManager   -> success at 6 months, team challenges, how work is chosen\nValues    -> how disagreements are resolved, a decision they are proud of\nRecruiter -> process, timeline, level, compensation',
        },
        example: {
          body: [
            "Strong for an engineer: “What does a typical change look like from idea to production here, and where does it usually get stuck?” or “How does your team use AI coding tools, and how do you review what they produce?”",
            "Strong for a manager: “What would someone in this role have accomplished in their first six months for you to say it was a great hire?” Weak for anyone: “What does your company do?” or “How did I do?”",
          ],
          takeaway: 'Ask what you genuinely want to know, aimed at the person in front of you.',
        },
      },
      checks: [
        {
          id: 'bh-questions-q1',
          kind: 'choice',
          level: 1,
          prompt: 'The interviewer asks if you have questions. Which response is weakest?',
          options: [
            { text: '“No, I think you covered everything.”', correct: true, why: 'It wastes the chance to show curiosity and leaves a flat final impression.' },
            { text: '“What does success look like in the first six months?”', why: 'This is a strong question, especially for a hiring manager.' },
            { text: '“How does the team decide what to build next?”', why: 'This is a strong, open question about how the team works.' },
          ],
        },
        {
          id: 'bh-questions-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which question is best for an engineer interviewer, as opposed to the recruiter?',
          options: [
            { text: '“How does code review work on your team, and how long does a typical change take to reach production?”', correct: true, why: 'Only someone doing the work day to day can answer this well.' },
            { text: '“What is the salary range for this role?”', why: 'Fair to ask, but the recruiter is the right person.' },
            { text: '“What does the company do?”', why: 'That is on the website and signals no preparation.' },
          ],
        },
        {
          id: 'bh-questions-q3',
          kind: 'choice',
          level: 3,
          prompt: 'In a values or culture round at an AI lab, which question fits best?',
          options: [
            { text: '“Can you tell me about a time the team disagreed about whether to ship something, and how it was decided?”', correct: true, why: 'It asks about real decision-making on values, which is what that round is about, and gives you insight into the culture.' },
            { text: '“How many vacation days do I get?”', why: 'A recruiter question, and off topic for a values round.' },
            { text: '“Is AI safety really important to you?”', why: 'Closed and a little confrontational. Ask how values show up in actual decisions instead.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'bh-questions-r1',
          prompt: 'We have a few minutes left. What questions do you have for me?',
          seconds: 60,
          outline: ['Thank them briefly, no long preamble', 'One question about how the work happens', 'One question tailored to this interviewer’s role', 'A follow-up on their answer if time allows', 'Nothing that is on the website'],
          model: "Thanks, I do. First, what does a typical change look like here from idea to production, and where does it usually get stuck? I'm curious because [your real reason, for example I've seen how much review and release process shapes what you can ship].\n\nSecond, since I build with AI agents a lot: how does your team use AI coding tools, and how do you review what they produce?\n\nAnd if there's time, [a question for this interviewer's role, for example for a manager: what would someone in this role have done in their first six months for you to call it a great hire?].",
          pitfalls: ['“No, you covered everything”', 'Asking an engineer about salary', 'Questions answered on the careers page', 'Rushing three questions into one minute'],
          followUps: ['What is most important to you in your next team?', 'Is there anything that would stop you accepting an offer?'],
          draft: true,
        },
      ],
      minutes: 10,
    },
  ],
  boss: [
    {
      id: 'bh-hard-q1',
      kind: 'choice',
      level: 3,
      prompt: '“Tell me about a time you failed.” Which choice of story is strongest?',
      options: [
        { text: 'For Sam: the Tidewatch outage, owning the missing log rotation and disk alert, with the layered fix and the second monitor afterwards', correct: true, why: 'A real mistake owned, a real consequence, and a change that still holds.' },
        { text: 'A time a teammate shipped a bug and you fixed it', why: 'That is their mistake, not yours, so it does not answer the question.' },
        { text: '“I’ve been lucky not to have any real failures.”', why: 'Unbelievable and a sign of low self-awareness.' },
      ],
    },
    {
      id: 'bh-hard-q2',
      kind: 'multi',
      level: 3,
      prompt: "What's wrong with this answer to “How do you verify AI-generated code?” Select all that apply.",
      context: `"Honestly the models are so good now that I mostly trust them.
If it compiles and the page loads, I ship it. It makes me
about ten times faster."`,
      options: [
        { text: 'There is no review or testing process', correct: true, why: 'Right. “It compiles” is not verification.' },
        { text: 'The ten-times claim is unsupported', correct: true, why: 'Right. Invented multipliers invite skepticism.' },
        { text: 'It ignores security and scope', correct: true, why: 'Right. Nothing about inputs, secrets or unrequested changes.' },
        { text: 'It mentions AI at all', why: 'Using AI is fine and often expected. The problem is the missing verification.' },
      ],
    },
    {
      id: 'bh-hard-q3',
      kind: 'choice',
      level: 3,
      prompt: 'Your manager overrides your recommendation on a normal technical choice. Which response best fits Amazon’s principles?',
      options: [
        { text: 'You had already made your case with evidence; now you commit fully and help make their choice work', correct: true, why: 'Have Backbone; Disagree and Commit: challenge respectfully, then commit wholly.' },
        { text: 'You escalate to their manager', why: 'Escalation past your manager is for ethics, safety, legal or security issues, not ordinary technical calls.' },
        { text: 'You implement your version anyway', why: 'That breaks trust and the commit half of the principle.' },
      ],
    },
    {
      id: 'bh-hard-q4',
      kind: 'choice',
      level: 2,
      prompt: 'You will miss a sprint deadline on a risk-screening feature. Which plan is best?',
      options: [
        { text: 'Tell the owner today, offer to ship a smaller version on time or the full version later, and keep the testing on the risk logic', correct: true, why: 'Early warning, real options, and no shortcuts on correctness in a compliance system.' },
        { text: 'Work late, skip tests, and hope to make it', why: 'Skipping tests on compliance logic is the wrong trade, and silence removes everyone’s options.' },
        { text: 'Wait until the sprint review to explain', why: 'Too late. The team loses the chance to adjust.' },
      ],
    },
  ],
};
