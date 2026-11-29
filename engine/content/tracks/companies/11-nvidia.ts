import type { Unit } from '../../types.ts';

export const nvidiaPlaybook: Unit = {
  id: 'co-nvidia',
  track: 'companies',
  title: 'NVIDIA playbook',
  icon: 'NV',
  blurb: 'A mandatory in-person onsite, a strict no-AI rule, and C++, OS and concurrency depth on many teams.',
  concepts: [
    {
      id: 'co-nvidia-loop',
      title: 'The NVIDIA loop',
      hook: 'NVIDIA requires you to interview in person before any offer, bans unapproved AI tools by official policy, and lets each team set its own technical depth.',
      predict: {
        prompt: 'Many tech companies now run their loops entirely on video. What do you think NVIDIA requires?',
        options: ['Fully virtual, like most companies', 'At least one in-person interview at an NVIDIA office before any offer', 'In person only for senior roles'],
        reveal: 'NVIDIA\'s official "How We Hire" page says you must interview onsite, in person, "at our office before you can be considered for an offer". Bring a physical ID. Plan travel early.',
      },
      explain: {
        story: {
          body: [
            'NVIDIA is famous for GPUs, but much of its hiring is for software: drivers, CUDA libraries, and cloud, enterprise and platform teams. Formats vary widely by team. A kernel team will ask CUDA and C++; a cloud platform team may look much more like a typical backend loop in Go or Java.',
            'Two things are fixed and official. You must interview in person at an NVIDIA office before an offer, and using unapproved outside tools such as ChatGPT disqualifies you. Treat both as hard rules.',
            'Your best route is to target teams that match your stack (Go, Java, React on cloud and platform teams) and still prepare the fundamentals that come up across NVIDIA: medium DSA, plus OS and concurrency basics.',
          ],
          takeaway: 'In person, no AI, and pick the team whose stack you already know.',
        },
        visual: {
          body: [
            'The Insider Chat is drawn off to the side: it is optional and does not affect the decision.',
          ],
          code: `Recruiter
   |
Technical screen x1-2          (often HackerRank)
   |
Panel: 3-5 sessions x 30-60 min
   +-- medium DSA
   +-- C++ memory / OS / concurrency   (team-dependent)
   +-- GPU-scale design                (inference, job scheduling)
   +-- CUDA                            (kernel teams only)
   |
IN-PERSON onsite at an NVIDIA office   mandatory, bring physical ID
   |
Decision

   ( optional Insider Chat: does not affect the decision )`,
          takeaway: 'Screens, a panel, and a required office visit.',
        },
        math: {
          body: [
            'Official [H]: an onsite, in-person interview "at our office before you can be considered for an offer" is mandatory. AI policy, verbatim: "The use of unapproved outside tools, such as ChatGPT, during the interview will result in the disqualification of candidacy."',
            'Reported [H/M]: 1–2 technical screens, then a panel of 3–5 sessions of 30–60 minutes. Levels [M]: mid-level is IC2; IC3 is senior. Target IC2.',
          ],
          formula: 'Mid-level   = IC2   (IC3 = senior)\nScreens     = 1-2, often HackerRank\nPanel       = 3-5 sessions x 30-60 min\nIn person   = required before any offer [H]\nAI          = unapproved tools -> disqualification [H]',
        },
        example: {
          body: [
            'Sam sees two NVIDIA openings: "CUDA Math Libraries Engineer (C++, CUDA)" and "Cloud Platform Engineer (Go, Kubernetes, PostgreSQL)". The second matches Sam’s Java, Go and PostgreSQL experience; apply there.',
            'Then plan: medium DSA in Java or Go, OS and concurrency basics (threads vs processes, locks, deadlock), one GPU-scale design such as a job scheduler, and travel for the onsite. Ask the recruiter which language they expect and whether C++ questions are in scope.',
          ],
          takeaway: 'Match the team to your stack, then prepare fundamentals and the trip.',
        },
      },
      checks: [
        {
          id: 'co-nvidia-loop-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which NVIDIA hiring rule is stated on its official "How We Hire" page?',
          options: [
            { text: 'You must interview in person at an NVIDIA office before you can be considered for an offer', correct: true, why: 'This is official [H]. Bring a physical ID and plan travel.' },
            { text: 'All interviews are virtual', why: 'NVIDIA explicitly requires an in-person onsite.' },
            { text: 'You must write CUDA in every round', why: 'CUDA is reported only for kernel teams. Formats vary by team.' },
          ],
        },
        {
          id: 'co-nvidia-loop-q2',
          kind: 'choice',
          level: 1,
          prompt: 'What happens if you use ChatGPT during an NVIDIA interview without approval?',
          options: [
            { text: 'Your candidacy is disqualified, per NVIDIA\'s official policy', correct: true, why: 'NVIDIA\'s page says unapproved outside tools such as ChatGPT "will result in the disqualification of candidacy".' },
            { text: 'Nothing, as long as you mention it', why: 'Disclosure does not make an unapproved tool allowed.' },
            { text: 'You lose points in that round only', why: 'The published consequence is disqualification, not a lower score.' },
          ],
        },
        {
          id: 'co-nvidia-loop-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Which NVIDIA role is the best fit for your background?',
          options: [
            { text: 'A cloud or platform team hiring Go, Java and PostgreSQL engineers', correct: true, why: 'The research notes these teams hire Go, Java and React engineers, which matches backend service work like Sam’s.' },
            { text: 'A CUDA kernel optimization team', why: 'Those roles expect deep C++ and CUDA, which is not your background.' },
            { text: 'A GPU hardware verification team', why: 'That is hardware-focused work far from your experience.' },
          ],
        },
        {
          id: 'co-nvidia-loop-q4',
          kind: 'choice',
          level: 3,
          prompt: 'The recruiter offers an optional "Insider Chat" with an engineer. How should you think about it?',
          options: [
            { text: 'Use it to learn about the team and prepare; NVIDIA says it does not affect the decision', correct: true, why: 'It is a free information source with no evaluation attached. Ask about the team\'s stack and loop.' },
            { text: 'Treat it as a hidden technical round', why: 'It is described as not affecting the decision. Prepare questions, not algorithms.' },
            { text: 'Skip it, since it does not count', why: 'It does not count toward the decision, but it is a cheap way to learn what the team asks.' },
          ],
        },
      ],
      minutes: 12,
    },
    {
      id: 'co-nvidia-depth',
      title: 'What NVIDIA screens for',
      hook: 'Many NVIDIA rounds go one level closer to the machine: memory, threads and locks. You can learn them by mapping each to the Java and Go you already know.',
      explain: {
        story: {
          body: [
            'NVIDIA builds the full AI stack, and software is a big part of its advantage over other hardware makers. Its interviewers often probe how things work underneath: who owns memory, what happens when two threads touch the same data, why a program is slow.',
            'You have not written much C++, but you already know the ideas. Java\'s try/finally and Go\'s defer solve the same problem as C++ RAII. Java methods are virtual by default; in C++ you have to ask for it.',
            'NVIDIA\'s hiring page frames the work as "doing your life\'s work" and lists no formal values. Commonly cited values (innovation, intellectual honesty, speed and agility, excellence, one team) are unverified [L], so do not quote them as official. Performance and reliability stories are your best fit.',
          ],
          takeaway: 'Translate Java and Go habits into C++ and OS vocabulary.',
        },
        math: {
          body: [
            'C++ facts worth knowing precisely. RAII means a resource is tied to an object\'s lifetime: acquired in the constructor and released in the destructor, which runs when the object leaves scope, including during exceptions.',
            'Virtual functions: C++ member functions are non-virtual by default; mark them virtual to get dynamic dispatch through a base pointer or reference. A base class used polymorphically needs a virtual destructor, otherwise deleting a derived object through a base pointer is undefined behavior.',
            'Deadlock needs all four Coffman conditions at once. Break any one (most often circular wait, by always taking locks in the same global order) and deadlock cannot happen.',
          ],
          formula: 'unique_ptr  = one owner, freed when owner leaves scope\nshared_ptr  = reference-counted, freed when count hits 0\nreference   = never null, cannot be reseated; pointer can be both\nDeadlock    = mutual exclusion + hold and wait\n            + no preemption + circular wait\nProcess     = own address space;  threads share one',
        },
        example: {
          body: [
            'Interviewer: "How do you make sure a lock is always released?" Show you know the idea in three languages.',
          ],
          code: `// C++: RAII, the destructor unlocks, even if increment() throws
void update(std::mutex& m, Counter& c) {
  std::lock_guard<std::mutex> lock(m);   // locked here
  c.increment();
}                                        // unlocked here, always

// Java: try/finally
lock.lock();
try { c.increment(); } finally { lock.unlock(); }

// Go: defer
mu.Lock()
defer mu.Unlock()
c.Increment()`,
          takeaway: 'RAII, try/finally and defer all tie cleanup to scope.',
          task: {
            title: 'Always release the lock',
            problem: 'Increment a shared counter while holding a lock, in C++, Java and Go, so that the lock is released however the code leaves, including when the increment fails.',
            result: 'After each block the lock is free, even if increment threw.',
          },
        },
        visual: {
          body: [
            'Map your stories to what NVIDIA cares about. Performance and reliability come first.',
          ],
          code: `Performance     -> Tracking API tuning, 30-60%
Reliability     -> Tidewatch outage: rotation, disk alert, second monitor
Systems / infra -> Tidewatch: Go, SQLite, one server, built and run
Services        -> Booking API at Brightside Clinics (300 clinics)
ML adjacency    -> ML POC targeting half the false delay alerts
Reuse at scale  -> Carrier-import library adopted by two teams`,
          takeaway: 'Lead with a measured performance story.',
        },
      },
      checks: [
        {
          id: 'co-nvidia-depth-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is RAII in C++?',
          options: [
            { text: 'Tying a resource to an object\'s lifetime so the destructor releases it when the object leaves scope', correct: true, why: 'Right. std::lock_guard and std::unique_ptr are the standard examples.' },
            { text: 'A garbage collector that frees memory in the background', why: 'Standard C++ has no garbage collector. RAII releases resources deterministically at scope exit.' },
            { text: 'A rule that every class must be allocated with new', why: 'RAII usually means the opposite: prefer stack objects and smart pointers over raw new/delete.' },
          ],
        },
        {
          id: 'co-nvidia-depth-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A C++ base class Shape has a non-virtual destructor. You delete a Circle through a Shape* pointer. What happens?',
          options: [
            { text: 'Undefined behavior; in practice Circle\'s destructor typically does not run, so its resources can leak', correct: true, why: 'A polymorphic base needs a virtual destructor so delete calls the derived destructor first.' },
            { text: 'Circle\'s destructor runs automatically, like in Java', why: 'C++ dispatch is non-virtual by default. Java has no destructors, and its instance methods are virtual by default.' },
            { text: 'A compile error', why: 'It compiles (perhaps with a warning). That is what makes it dangerous.' },
          ],
        },
        {
          id: 'co-nvidia-depth-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Thread A locks X then Y. Thread B locks Y then X. They sometimes freeze. What is the simplest fix?',
          options: [
            { text: 'Make both threads acquire locks in the same order, for example always X before Y', correct: true, why: 'A global lock order breaks the circular-wait condition, so deadlock becomes impossible.' },
            { text: 'Add a sleep between the two lock calls', why: 'Sleeping changes timing but not the circular wait. The deadlock just becomes rarer and harder to debug.' },
            { text: 'Use more threads', why: 'More threads do not remove the cycle and can make contention worse.' },
          ],
        },
        {
          id: 'co-nvidia-depth-q4',
          kind: 'choice',
          level: 3,
          prompt: 'An interviewer asks what NVIDIA\'s values are. What is the most honest answer?',
          options: [
            { text: 'NVIDIA\'s hiring page frames it as "doing your life\'s work"; you have seen values like intellectual honesty cited but are not sure they are an official list', correct: true, why: 'Accurate and honest. The commonly cited values are unverified, and admitting that fits intellectual honesty anyway.' },
            { text: 'Confidently recite a list as official', why: 'The research could not verify an official list. Stating it as fact risks being wrong in front of an insider.' },
            { text: 'Say NVIDIA has no culture', why: 'Inaccurate and dismissive. The hiring page clearly frames the work.' },
          ],
        },
      ],
      minutes: 18,
    },
    {
      id: 'co-nvidia-scripts',
      title: 'Your NVIDIA scripts',
      hook: 'Rehearse an intro that leads with performance, a "Why NVIDIA" about the full AI stack, and a performance-work story told precisely.',
      explain: {
        story: {
          body: [
            'For NVIDIA, lead with performance and reliability. For Sam the API tuning (30–60%) is the headline; Tidewatch shows building and running infrastructure.',
            'Your "Why NVIDIA" should be about software: NVIDIA sells the full AI stack, and the software is a large part of why people choose its hardware. Then name the team\'s surface.',
          ],
          takeaway: 'Lead with measured performance work.',
        },
        visual: {
          body: [
            'A performance story is judged on method, not just the number. Use this shape.',
          ],
          code: `Symptom   (15s)  what was slow, who noticed, how slow
Measure   (30s)  how you found the bottleneck (plan, profiler, logs)
Cause     (20s)  the specific root cause
Fix       (30s)  what you changed and what you rejected
Verify    (25s)  before/after numbers, how you measured
Lesson    (10s)  what you check first now`,
          takeaway: 'Measure before fixing; verify after.',
        },
        example: {
          body: [
            'Questions to ask NVIDIA interviewers: What software surface does this team own? How does it work with hardware teams? What is the release cadence?',
            'These show you understand NVIDIA as a hardware and software company and want to know where your code fits.',
          ],
          takeaway: 'Ask about the software surface, hardware partnership and release cadence.',
        },
      },
      checks: [
        {
          id: 'co-nvidia-scripts-q1',
          kind: 'choice',
          level: 2,
          prompt: 'In your performance story, the interviewer asks, "How did you know that was the bottleneck?" What is the strongest answer?',
          options: [
            { text: 'Describe the measurement: the query plan, profiler or timing logs that pointed there, before you changed anything', correct: true, why: 'Measuring first is the core performance habit, and NVIDIA interviewers probe for it.' },
            { text: '"It just seemed slow, so I rewrote it."', why: 'Guessing without measurement is the classic performance-work mistake.' },
            { text: '"My manager told me."', why: 'It hides your own reasoning, which is what is being evaluated.' },
          ],
        },
        {
          id: 'co-nvidia-scripts-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which "Why NVIDIA" line is strongest for a cloud platform role?',
          options: [
            { text: '"NVIDIA sells the full AI stack, and the platform software is what makes the hardware usable. That is the layer I want to build."', correct: true, why: 'It shows you understand that software is central at NVIDIA and connects that to the role.' },
            { text: '"The stock has done really well."', why: 'About the company\'s finances, not your fit or the work.' },
            { text: '"I like gaming."', why: 'A consumer interest, not an engineering reason for a platform team.' },
          ],
        },
        {
          id: 'co-nvidia-scripts-q3',
          kind: 'choice',
          level: 3,
          prompt: 'You remember the optimization was "30–60% faster" but not the exact per-query numbers. How do you tell it?',
          options: [
            { text: 'Use the range you can stand behind, explain how it was measured, and do not invent precise numbers', correct: true, why: 'Honest ranges with a clear method are credible. Invented specifics fall apart under follow-up.' },
            { text: 'Say 60% for every query since it sounds better', why: 'Overstating is risky; an interviewer probing details will find the gap.' },
            { text: 'Skip numbers entirely', why: 'You have a real measured range. Leaving it out weakens the story.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'co-nvidia-scripts-r1',
          prompt: 'Tell me about yourself.',
          seconds: 60,
          outline: [
            'Now: Acme Freight, Java/Spring Boot, PostgreSQL; performance work',
            'Proof: busiest endpoints 30–60% faster, each fix measured',
            'Systems: the booking API at Brightside; Tidewatch in Go, built and run',
            'How I work: measure first, own what I ship',
            'Bridge: the team\'s software surface in the AI stack',
          ],
          model: "I'm a software engineer at Acme Freight, working in Java and Spring Boot with PostgreSQL. Part of my work there has been performance: I made our busiest endpoints 30 to 60 percent faster, measuring every fix on its own. Before that I built the booking API at Brightside Clinics that about 300 clinics use. On my own I built and run Tidewatch, a small uptime monitor in Go, so I've owned infrastructure end to end, outages included. I don't have a CS degree, so I've learned systems by building and debugging them. [Team name] owns [the software surface from the job post], and that's the layer of the AI stack I want to work on.",
          pitfalls: ['No performance angle', 'Claiming C++ or CUDA depth you do not have', 'Not naming the team'],
          followUps: ['Walk me through the API optimization.', 'What does Tidewatch run on, exactly?'],
          draft: true,
        },
        {
          id: 'co-nvidia-scripts-r2',
          prompt: 'Why NVIDIA?',
          seconds: 60,
          outline: [
            'NVIDIA is the full AI stack; software is part of why the hardware wins',
            'The team\'s specific software surface',
            'Your fit: Go, Java, Postgres, platform and performance work',
            'Your interest in ML (a proof of concept at work)',
          ],
          model: "NVIDIA is one of the few companies that builds the whole AI stack, from chips to the software people actually use, and the software is a big part of why the hardware wins. I want to work on that layer. [Team name] owns [the software surface], which fits my background in Java and Go services, PostgreSQL and performance work. I'm also moving toward ML myself: at Acme I built a proof of concept that targets half as many false delay alerts. I'd like to be close to the platforms that work like that runs on.",
          pitfalls: ['Talking about stock price or gaming', 'Generic "AI is the future"'],
          followUps: ['What do you know about our software stack?', 'How would you work with hardware teams?'],
          draft: true,
        },
        {
          id: 'co-nvidia-scripts-r3',
          prompt: 'Tell me about a time you improved the performance of a system.',
          seconds: 150,
          outline: [
            'Symptom: which endpoint or query was slow, who was affected',
            'Measure: how you found the bottleneck',
            'Cause: the specific root cause',
            'Fix: what you changed and what you rejected',
            'Verify: before and after, 30–60%',
            'Lesson: what you check first now',
          ],
          model: "At Acme Freight, the shipment page was slow at the start of every shift, and dispatchers were the ones waiting. Before changing anything I measured: I timed every endpoint the page called and read the PostgreSQL query plans for the slowest, and that showed most of the time in three queries. The root causes were a missing composite index and a loop running one query per shipment. I fixed them by adding the index and batching the loop into one query, and I considered a cache in front of the whole page but rejected it because the data changes every few minutes. I verified it by timing the same endpoints before and after, and the result was 30 to 60 percent faster depending on the endpoint. What I took away is to always measure first. Now when something is slow, the first thing I do is look at the query plan.",
          pitfalls: ['Starting with the fix instead of the measurement', 'Inventing exact numbers', 'No mention of what you rejected'],
          followUps: ['How did you measure it?', 'What would you do if the fix had not worked?', 'How do you keep it from regressing?'],
          draft: true,
        },
      ],
      minutes: 15,
    },
  ],
  boss: [
    {
      id: 'co-nvidia-q1',
      kind: 'choice',
      level: 2,
      prompt: 'Which pair of NVIDIA rules is official, per its "How We Hire" page?',
      options: [
        { text: 'An in-person onsite before any offer, and disqualification for unapproved outside tools like ChatGPT', correct: true, why: 'Both are stated on NVIDIA\'s official page [H].' },
        { text: 'A take-home project and a hiring committee', why: 'Neither is described as an official NVIDIA rule.' },
        { text: 'CUDA in every round and a published values list', why: 'CUDA is team-specific, and the hiring page lists no formal values.' },
      ],
    },
    {
      id: 'co-nvidia-q2',
      kind: 'choice',
      level: 3,
      prompt: 'Spot the problem in this C++ code.',
      context: 'void transfer(Account& a, Account& b, int amt) {\n  a.mu.lock();\n  b.mu.lock();\n  a.balance -= amt;\n  b.balance += amt;\n  b.mu.unlock();\n  a.mu.unlock();\n}',
      options: [
        { text: 'transfer(x, y) and transfer(y, x) running at once can deadlock, and an exception would leave the locks held', correct: true, why: 'Lock order depends on argument order (circular wait), and manual unlock is not exception-safe. Use std::scoped_lock(a.mu, b.mu), which locks both with deadlock avoidance and RAII release.' },
        { text: 'It is correct; both locks are released at the end', why: 'Releasing at the end does not stop two calls with swapped arguments from waiting on each other.' },
        { text: 'The only problem is that int can overflow', why: 'Overflow is worth a mention, but the deadlock and exception-safety issues are far more serious.' },
      ],
    },
    {
      id: 'co-nvidia-q3',
      kind: 'choice',
      level: 2,
      prompt: 'What is the key difference between a process and a thread?',
      options: [
        { text: 'Each process has its own address space; threads in a process share memory, so they need synchronization', correct: true, why: 'Shared memory makes threads cheap to communicate but creates race conditions.' },
        { text: 'Threads are always faster than processes', why: 'Threads are cheaper to create and switch, but "always faster" is not a meaningful rule.' },
        { text: 'Processes cannot run in parallel', why: 'Multiple processes run in parallel across cores all the time.' },
      ],
    },
  ],
};
