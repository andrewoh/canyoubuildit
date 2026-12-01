// Original interview exercises. All numerical scenarios are fictional.
// Each rubric item is an observable behavior for self-assessment.
const studyCase = (id, title, prompt, probes, rubric, example) => ({ id, title, prompt, probes, rubric, example });
const round = (id, shortTitle, title, minutes, description, cases) => ({ id, shortTitle, title, minutes, description, cases });

export const rounds = [
  round("recruiter", "Recruiter", "Recruiter screen", 25, "Connect your experience, motivation, and preferred scope to a concrete role.", [
    studyCase("career-arc", "Your next chapter", "A recruiter asks why you want to manage data scientists working on frontier AI products. Give a 90-second answer grounded in your own work.", [
      "Which decision in your current role best predicts what you would contribute here?",
      "What would you need to learn in your first month? What question would you ask the recruiter?"
    ], [
      "Names one decision you personally shaped and the consequence you can verify.",
      "Connects a specific AI product measurement problem to a real skill.",
      "Asks a question that reveals the actual team mandate and hiring bar."
    ], "Build the answer around one true decision. For example, if you led evaluation of an analyst assistant, describe the error you found, how you defined acceptable evidence, and which release decision changed. Use a measured outcome only if you have one. Then ask who owns release criteria and which decisions the manager is expected to improve."),
    studyCase("scope", "What kind of manager?", "A recruiter describes a hands-on manager role on a small DS team. They ask whether the scope is a fit and when you last worked directly with data.", [
      "Give a specific example of work you did yourself. Where did someone on your team go deeper?",
      "What information about the team would change your interest?"
    ], [
      "Separates direct analytical work from outcomes delivered through reports.",
      "Explains which hands-on work improves team judgment and what you delegate.",
      "Clarifies headcount, partners, expected ownership, and success by month six."
    ], "Choose an analysis you can reconstruct from the unit of analysis through the final call. Name the part you personally executed and the part a teammate owned. Explain one way hands-on work changed how you coached the team. Ask which decisions the team struggles with today and how much of the first six months is expected to go to building versus managing.")
  ]),
  round("hiring-manager", "Hiring manager", "Hiring manager deep dive", 45, "Reconstruct a consequential decision from the evidence through the outcome.", [
    studyCase("decision-audit", "Defend a launch decision", "Bring a real project where your analysis changed a launch, pricing, or roadmap decision. Walk through the decision as if the interviewer had been the original decision maker.", [
      "What did the team believe before the analysis? Which specific finding changed that belief?",
      "What competing explanation survives, and how did you check what happened after the decision?"
    ], [
      "States the decision, alternatives, business stakes, and decision owner.",
      "Explains how the study design limited what the team could conclude.",
      "Identifies personal contribution, team contribution, and a verifiable outcome."
    ], "Open with the decision and which option the team preferred beforehand. Reconstruct one diagnostic that could have reversed your advice. Describe who changed the plan and what happened in the next measurement window. If the counterfactual was never observed, say which impact you measured directly and which benefit remains an estimate."),
    studyCase("first-quarter", "Build the first-quarter plan", "You inherit four scientists and three competing requests: improve Claude onboarding, diagnose API reliability, and measure enterprise adoption. The VP wants a 90-day plan by Friday.", [
      "API incidents doubled last week, but attribution is unclear. What changes first?",
      "Which work would you decline? How would you explain that to the partner?"
    ], [
      "Uses decision deadlines, downside, and tractability to order the work.",
      "Assigns owners and defines what can be learned in the first two weeks.",
      "Explains how to stop or redirect projects and keep partners informed."
    ], "Reserve one scientist with the reliability engineer for a short incident diagnosis and define a clear escalation path. Pair another with onboarding PMs to audit the activation funnel. Ask enterprise leads which renewal decision their metric would change and when. At week two, use incident severity, instrumentation quality, and decision deadlines to commit capacity and tell partners which work is deferred.")
  ]),
  round("product", "Product sense", "Product analytics and strategy", 45, "Choose a product goal, define useful measures, and recommend an action.", [
    studyCase("activation", "Which first session matters?", "A team can fund either a paid-search expansion or a guided first task in Claude. Both teams claim their idea will grow paid subscriptions. Choose what to fund under a fixed budget.", [
      "People completing the suggested task convert at 3× the rate of others. What could explain that?",
      "Paid search adds 1,000 incremental subscribers at $90 each. Onboarding is estimated to add 600 for $30,000. Each incremental subscriber is worth $130 in contribution before intervention cost. Assume both fit the budget. Decide."
    ], [
      "Defines the objective and the relevant time horizon and population.",
      "Addresses intent, selection bias, and acquisition incrementality.",
      "Compares incremental contribution and names evidence that could reverse the call."
    ], "Use incremental contribution at a common horizon. The paid-search case produces $40,000 and onboarding $48,000. Fund onboarding on the point estimates, then question its less certain lift. At $130 per incremental subscriber, onboarding needs at least 539 subscribers to beat $40,000 after its $30,000 cost. Randomize eligibility for guidance and preserve a valid acquisition holdout. The 3× observational ratio could reflect preexisting intent."),
    studyCase("empty-seats", "The empty-seat puzzle", "A team plan has strong renewals, but weekly active seats fell from 54% to 42%. Sales wants to add a reminder campaign. What would you investigate and recommend?", [
      "Many new contracts were provisioned at the end of the quarter. How would you distinguish a denominator change from a product problem?",
      "Tenured accounts are stable, but many new admins never invite a second user. Which intervention would you try?"
    ], [
      "Distinguishes purchased, provisioned, invited, activated, and returning seats.",
      "Compares same-age account cohorts and checks within-account trends.",
      "Targets an identified failure point and defines success with a guardrail."
    ], "Recompute the funnel by contract age and compare the same accounts over time. A surge in newly provisioned seats lowers the blended rate even if every cohort behaves identically. If the drop sits between first admin use and invitations, trial team setup guidance at the account level. Measure the share with a second activated member within 14 days, then assess sustained usage and unwanted invitation complaints.")
  ]),
  round("experimentation", "Experiments", "Experimentation and inference", 45, "Design a credible comparison and make a decision under uncertainty.", [
    studyCase("shared-workspace", "A feature that spills over", "An assistant can now reuse a shared project brief. The PM proposes a user-level A/B test for team customers. Coworkers can use outputs produced by treated users. Design the experiment.", [
      "Most workspaces have fewer than ten users, but three customers account for 22% of seats. How do you handle that?",
      "Task completion rose by 1.2 percentage points, with a 95% interval of −0.6 to +3.0. The smallest worthwhile lift is +1.0. What do you tell the PM?"
    ], [
      "Justifies randomization at workspace or organization level given interference.",
      "Specifies estimand, treatment assignment, unequal sizes, and cluster-aware uncertainty.",
      "Compares the interval with both plausible harm and the minimum worthwhile gain."
    ], "Randomize at the boundary where a brief can be shared. Stratify by size and baseline completion, and simulate power using historical clusters. Agree whether a typical customer or a typical seat should receive equal weight. Analyze by assignment with cluster-aware intervals. The result allows a small loss and a useful gain. If the decision deadline permits, use a prespecified extension with valid inference or run a fresh test. Otherwise use the downside, cost, and reversibility to decide."),
    studyCase("geo-holdout", "Is paid search paying back?", "Marketing attributes 900 incremental paid subscriptions to a $96,000 search campaign. A matched geo holdout estimates only 400 incremental paid subscribers, with a plausible range of 200–600. Each contributes $24 per active month. Finance wants payback within nine months. Should spending expand?", [
      "Explain why the platform and the holdout can disagree. What would invalidate the geo estimate?",
      "Only 70% of these subscribers remain at month six. What changes about your payback calculation?"
    ], [
      "Separates platform attribution from incremental gains against a credible counterfactual.",
      "Computes incremental CAC and compares a retention-adjusted payback with the finance target.",
      "Checks geo balance, spillover, pretrends, concurrent campaigns, and uncertainty before scaling."
    ], "At 400 incremental payers, CAC is $240. With no churn, payback takes ten months versus the nine-month target. The range implies CAC of $160–$480 and roughly 6.7–20 months before churn. At nine months, even with perfect retention the campaign needs at least 445 incremental payers. With churn, sum each month's survival-weighted $24 margin until it covers CAC. One retention snapshot is insufficient to compute exact payback. Validate geo assignment, pretrends and leakage, then hold the broad increase while testing whether a lower-spend campaign clears the threshold."),
    studyCase("denominator", "The test that looks too good", "A new model increases successful tool calls from 82% to 87% among attempted calls. Treated sessions attempt 20% fewer calls. A PM wants to roll it out immediately.", [
      "Give an example where each percentage is correct and users still receive less value.",
      "You have human-review capacity for 200 sessions. What would you sample and which estimand would you report?"
    ], [
      "Recognizes attempted calls as a post-treatment denominator.",
      "Defines an outcome over all eligible assigned tasks and includes non-attempts.",
      "Uses blinded sampling with suitable weighting and specifies a rollout decision."
    ], "For every 100 former attempts, 82 succeeded. With 80 attempts at 87%, about 70 succeed. Fewer calls might reflect greater efficiency or more abandoned tasks. Use task fulfillment per eligible assigned session and sample both attempts and non-attempts across arms. Blind reviewers to model, weight oversampled strata back to the intended population, and report uncertainty alongside cost and serious errors before ramping.")
  ]),
  round("technical", "Technical", "SQL and Python analysis", 50, "Work at event-level grain, explain your assumptions, and check edge cases.", [
    studyCase("sql-retention", "Seven-day return rate", "Write SQL for D7 return rate by signup date. users(user_id, signup_ts) has one row per user. events(event_id, user_id, ts, event_name) can contain repeated events. Dates are UTC. A return is any 'task_completed' on calendar day seven. Data is complete through Nov 30, 2026.", [
      "How does your query handle a user with no events and one with five qualifying events?",
      "If 'return' instead means any activity on days one through seven, what changes?"
    ], [
      "Includes all signups with a fully observable day seven.",
      "Matches on user and exact UTC day while preserving zero-event users.",
      "Counts each user once and explains a small hand-check."
    ], "With timestamps already in UTC, use PostgreSQL: WITH u AS (SELECT user_id, signup_ts::date AS d FROM users WHERE signup_ts::date <= DATE '2026-11-23'), r AS (SELECT DISTINCT user_id, ts::date AS d FROM events WHERE event_name = 'task_completed') SELECT u.d, COUNT(r.user_id)::numeric / COUNT(*) AS d7 FROM u LEFT JOIN r ON r.user_id = u.user_id AND r.d = u.d + 7 GROUP BY u.d. Check two users, one returning five times and one absent: the result is 0.5. For a range, use EXISTS per signup to keep one row per user."),
    studyCase("python-evals", "Compare two model versions", "Sketch Python to compare two models on the same 400 prompts. You receive (prompt_id, family, model, pass_flag). Some keys repeat and some pairs are missing. Estimate the difference in pass rate and describe its uncertainty.", [
      "What should happen if two records for the same model and prompt disagree?",
      "Half the prompts are paraphrases from four templates. Does a prompt-level bootstrap still make sense?"
    ], [
      "Audits duplicate keys and missing pairs before estimating performance.",
      "Computes paired within-prompt differences with an explicit target population.",
      "Matches the uncertainty calculation to the sampling and dependence structure."
    ], "Check groupby(['prompt_id','model']).size() and conflicting judgments first. Resolve duplicated or repeated trials using the evaluation protocol. Pivot the verified labels by model and compute d = wide['B'] - wide['A'] on the shared prompts, after casting flags to integers. Report d.mean(), missing counts by family, and a sensitivity check on omitted prompts. If templates are the sampling unit, resample templates with their paired prompts. With only four dominant templates, inspect template-by-template sensitivity and collect broader coverage.")
  ]),
  round("people", "People leadership", "People management", 45, "Practice difficult feedback, delegation, development, and team design.", [
    studyCase("senior-scientist", "A strong scientist has lost trust", "A senior scientist produces rigorous work, but PMs avoid involving them. Two partners describe surprise findings and recommendations delivered too late. Lead your next one-on-one.", [
      "The scientist says the PMs moved the deadline twice. What would you say?",
      "At 30 days, partners feel better, but decisions are still late. What changes?"
    ], [
      "Separates observable behavior and impact from hearsay or judgments.",
      "Listens for shared process failures and gives direct, actionable feedback.",
      "Sets an explicit support plan, decision milestones, and a review date."
    ], "Say which decision missed its window and ask the scientist to reconstruct the timing. Validate a real deadline change while making early communication an expectation. Agree on a one-page decision brief and an interim readout for the next two projects. Ask the PM to name an owner and decision date. At 30 days review actual decisions and timeliness, then adjust scope, support, or the performance plan based on evidence."),
    studyCase("the-single-expert", "Your best analyst is a bottleneck", "One staff scientist reviews every important model analysis. They want a promotion, while three newer teammates wait days for reviews. How would you change the system and coach the staff scientist?", [
      "A new teammate misses a critical denominator error after you delegate review. How do you respond?",
      "Which evidence would show the staff scientist is growing in scope?"
    ], [
      "Diagnoses bottlenecks using observed queues and decision risks.",
      "Defines delegated review with training, ownership, and escalation paths.",
      "Evaluates staff-level impact through others' capability and decision quality."
    ], "Map time-to-review and error severity. Pair the staff scientist with emerging reviewers, write down the highest-risk checks, and delegate lower-risk analyses first. Debrief the missed error with the analyst and reviewer, add a denominator check to the shared review guide, and sample subsequent decisions. Judge the staff scientist by reduced review delays, stable audit quality, and peers independently owning important decisions.")
  ]),
  round("influence", "Partnership", "Cross-functional leadership", 45, "Help research, engineering, product, and commercial partners make a decision.", [
    studyCase("metric-conflict", "Resolve a disputed launch metric", "Research reports a benchmark gain for a new assistant. Support sees more complaints from enterprise users. The GM wants a recommendation in 48 hours. Lead the decision.", [
      "Support cases come from just two large accounts. Research argues that they are unrepresentative. What do you do?",
      "The launch date is fixed. Which release options do you put in front of the GM?"
    ], [
      "Clarifies the decision owner, deadline, and reversible release options.",
      "Reconciles benchmark, complaint, and exposure data against specific affected tasks.",
      "Assigns owners, monitoring thresholds, and escalation or rollback authority."
    ], "Clarify where rollout can be limited. Pair support examples with session counts for the affected workflows and sample matched production-like tasks with a blinded human review. Two customers may be commercially material even if the broader benchmark improves. Present a gated rollout, an opt-in pilot, and a delay with anticipated costs. Name the person who can stop the ramp and which severe failure would trigger it."),
    studyCase("portfolio", "Say no to a powerful partner", "Sales wants a renewal-risk score by next month. Product wants the same scientist on reliability work. Both leaders have executive backing. You own one available scientist. Make the call.", [
      "Sales already promised a score to the field. What can you offer this week?",
      "The VP asks why the teams cannot simply work in parallel. What constraint do you explain?"
    ], [
      "Quantifies the actual decision, resource constraint, and cost of delay.",
      "Tests whether each deliverable would change a near-term action.",
      "Offers a bounded interim option with stakeholders and an explicit revisit date."
    ], "Ask which accounts would receive a different intervention and who can deliver it. Compare that opportunity with the severity, exposure, and deadline of reliability work. If account teams lack intervention capacity, offer a transparent watchlist from observable signals while the scientist diagnoses reliability. Document the decision, a date to revisit the model, and the capacity or evidence that would change the priority.")
  ]),
  round("mission", "Mission & judgment", "Mission, values, and AI judgment", 45, "Explain an honest tradeoff, how you handle uncertainty, and when you would speak up.", [
    studyCase("rare-harms", "A rare failure in a model evaluation", "An assistant scores better on ordinary tasks. In a targeted review, two of 200 high-risk examples contain serious errors versus zero for the previous model. A broad rollout is planned for Friday. What do you recommend?", [
      "A partner says the difference is statistically insignificant. What would you ask them?",
      "How could you learn more while limiting exposure to the affected use case?"
    ], [
      "Separates targeted evaluation prevalence from population prevalence.",
      "Treats severity, uncertainty, and reversibility as decision inputs.",
      "Defines an investigation, release conditions, and escalation owner."
    ], "Pause expansion into the implicated use case while reviewers reproduce and classify the two errors. The targeted set estimates behavior on that slice, and zero of 200 leaves uncertainty even for the earlier model. Compare paired cases, commission an independent review, and expand coverage around the failure mode. A limited release elsewhere requires an enforceable boundary, monitoring, rollback ownership, and agreement from the responsible safety and product leads."),
    studyCase("real-disagreement", "When you changed your mind", "Tell the interviewer about a real choice where your initial recommendation conflicted with a colleague's evidence or values. What did you do and what did you learn?", [
      "What was the strongest argument against your original position?",
      "Which new evidence would make you revisit your final choice?"
    ], [
      "Identifies an actual decision and personal stake in the original position.",
      "Presents the opposing argument fairly and identifies what changed your judgment.",
      "Describes the tradeoff and makes a concrete change to future practice."
    ], "Choose an incident where the opposing view affected the decision. Reconstruct the evidence as it existed then and state what you initially missed. Explain what you gave up when you revised the plan. Close with one specific change you made afterward, such as agreeing a safety threshold before running a launch test, and whether anyone used it on a later decision.")
  ]),
  round("presentation", "Presentation", "Case presentation and defense", 45, "Present an executive recommendation and defend it under questioning.", [
    studyCase("trial-readout", "Should the free trial ship?", "Prepare a five-minute executive readout. In a randomized trial, each arm had 20,000 eligible users. Paid conversion was 1,160 in treatment and 1,000 in control. Each incremental payer contributes $80 over 90 days. Serving the offer cost $18,000 beyond control. Assume complete follow-up.", [
      "A PM leads with a 16% conversion lift. What do you put on slide one?",
      "A high-intent slice looks profitable, but the team found it after reviewing 20 segments. What do you recommend?"
    ], [
      "Computes absolute lift, incremental customers, and contribution after cost.",
      "Addresses sampling uncertainty, assumptions, and subgroup selection.",
      "Ends with a decision, ownership, and the next evidence needed."
    ], "I would hold the broad launch. Conversion rose 0.8 percentage points from 5.0% to 5.8%, adding an estimated 160 payers. Their $12,800 contribution falls $5,200 short of the offer cost. Break-even requires 225 incremental payers, or 1.125 points of lift. A rough 95% interval on lift is 0.36 to 1.24 points, so profitability remains possible. Use the exploratory segment to motivate a prospectively powered follow-up with a margin-based decision rule."),
    studyCase("project-talk", "Your work under questioning", "Prepare a six-minute talk about a decision your team influenced. Use three slides or three spoken sections. Expect a technical and an executive interruption.", [
      "Technical interruption: Which assumption does the most work here, and how did you stress-test it?",
      "Executive interruption: Put the analysis aside. What should I do on Monday morning?"
    ], [
      "Leads with a concrete recommendation, decision owner, and stakes.",
      "Connects the analytical method to its strongest credible alternative.",
      "Answers both audiences directly and names one practical next action."
    ], "Use the first section to state the decision, the options, and the recommended action. Use the second for the smallest exhibit that distinguishes the options, including uncertainty and a plausible alternative interpretation. Close with the owner, rollout, and reversal condition. In the defense, answer the interruption in one sentence before adding detail. Use a real measured outcome or clearly mark where follow-up was unavailable.")
  ])
];
export default rounds;
