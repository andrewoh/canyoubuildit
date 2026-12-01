const DRILLS = [
{
  title:"Recover the experiment denominator", topic:"Randomized experiments",
  scenario:"An onboarding test was randomized by user. A dashboard shows higher conversion in control. The growth lead wants to stop the experiment. Find the error before the team acts.",
  contract:"Return the share of all assigned users in each arm who completed at least one task. Each event is (user, completed), where 1 means completed. A user can generate many events or none.",
  setup:`from collections import defaultdict
assignments = {"a": "control", "b": "control", "c": "control",
               "d": "treatment", "e": "treatment", "f": "treatment"}
events = [("a", 1), ("a", 1), ("b", 0),
          ("d", 1), ("e", 1), ("e", 0), ("e", 0)]`,
  hidden:`assignments = {"a":"control", "b":"control", "c":"treatment", "d":"treatment"}
events = [("a", 1), ("a", 1), ("c", 0)]`,
  code:`def estimate(assignments, events):
    observed = defaultdict(list)
    for user, completed in events:
        observed[user].append(completed)
    by_arm = defaultdict(list)
    for user in ~0~:
        flags = observed.get(user, [])
        by_arm[assignments[user]].extend(~1~)
    return {arm: round(sum(y) / len(y), 3)
            for arm, y in sorted(by_arm.items()) if y}

print(estimate(assignments, events))`,
  patches:[
    {label:"Choose the analysis population", opts:["observed","assignments","set(u for u, ok in events if ok)"], correct:1,
    why:["Users who never emit an event disappear. Eligibility begins at assignment.","Every assigned user enters the analysis, including those with no events.","Selecting users who completed a task conditions on the outcome."]},
    {label:"Choose each user's contribution",opts:["flags","[sum(flags)]","[int(any(flags))]"],correct:2,
    why:["Appending every event weights active users more heavily. Users without events contribute nothing.","This gives each user one count, but repeat completions can push the estimated conversion rate above 100%.","One binary outcome per assigned user measures whether that user ever completed the task."]}],
  question:"How would you quantify uncertainty, and what would change if coworkers shared accounts?",
  coaching:"Compute a difference in user-level proportions and its interval. If randomization happens at the workspace level, use a workspace-level analysis or cluster-aware uncertainty estimates. Check the assignment ratio and logging coverage before a rollout decision."
},
{
  title:"Fix a retention window",topic:"Cohort analysis",
  scenario:"Week-two retention appears to have dropped since launch. The growth team wants a rollback. Review the dashboard's Python calculation and decide which cohorts can support that call.",
  contract:"At the start of day 25, report week-two retention for users whose full 14-day observation window has elapsed. A return qualifies on days 7 through 13 after signup. All times are integer day indices.",
  setup:`signups = {"a": 1, "b": 3, "c": 11, "d": 12, "e": 21}
returns = {"a": [2, 8], "b": [17], "c": [24], "d": [20], "e": [24]}
as_of = 25`,
  hidden:`signups = {"a": 0, "b": 0, "c": 21}
returns = {"a": [7], "b": [], "c": []}
as_of = 25`,
  code:`def estimate(signups, returns, as_of):
    eligible = [u for u, start in signups.items()
                if ~0~]
    retained = 0
    for user in eligible:
        start = signups[user]
        retained += any(~1~
                        for day in returns.get(user, []))
    return {"eligible": len(eligible), "retained": retained,
            "rate": round(retained / len(eligible), 3) if eligible else None}

print(estimate(signups, returns, as_of))`,
  patches:[
    {label:"Choose the eligibility rule",opts:["start <= as_of","start + 7 <= as_of","start + 14 <= as_of"],correct:2,
    why:["Users enter the denominator before they have any opportunity to return in week two.","The return window has opened, but those users can still return later in week two.","Every included user had a full 14 days of observation."]},
    {label:"Choose the return window",opts:["day - start >= 7","7 <= day - start < 14","7 < day - start <= 14"],correct:1,
    why:["This credits activity from later weeks to week two.","The interval includes day 7 and excludes day 14, as specified.","The boundaries discard day 7 and accept day 14."]}],
  question:"What would you tell the product lead while waiting for post-launch cohorts to mature?",
  coaching:"Show the mature cohorts on the historical trend and label newer cohorts as pending. If an earlier signal can inform a decision, report it separately with a definition and uncertainty. A causal launch claim also needs a credible counterfactual."
}];
