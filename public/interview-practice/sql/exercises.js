/* Original exercises. Dataset represents fictional activity in an AI workspace product. */
(function (root) {
  const schema = [
    ['accounts', 'account_id INTEGER PRIMARY KEY, signup_day TEXT, channel TEXT', 'One row per account. Dates are UTC calendar dates.'],
    ['events', 'event_id INTEGER PRIMARY KEY, account_id INTEGER, day TEXT, kind TEXT', 'One row per event. An account may have multiple events per day.'],
    ['assignments', 'account_id INTEGER PRIMARY KEY, arm TEXT, assigned_day TEXT', 'One row per randomized account. Some accounts have no events.']
  ];
  const seed = `
  CREATE TABLE accounts(account_id INTEGER PRIMARY KEY, signup_day TEXT, channel TEXT);
  CREATE TABLE events(event_id INTEGER PRIMARY KEY, account_id INTEGER, day TEXT, kind TEXT);
  CREATE TABLE assignments(account_id INTEGER PRIMARY KEY, arm TEXT, assigned_day TEXT);
  INSERT INTO accounts VALUES
    (1,'2026-01-01','organic'),(2,'2026-01-01','search'),(3,'2026-01-02','organic'),
    (4,'2026-01-03','search'),(5,'2026-01-04','partner'),(6,'2026-01-05','organic'),
    (7,'2026-01-06','search'),(8,'2026-01-07','organic'),(9,'2026-01-09','partner'),
    (10,'2026-01-12','organic'),(11,'2026-01-13','search'),(12,'2026-01-15','search');
  INSERT INTO assignments VALUES
    (1,'control','2026-01-01'),(2,'variant','2026-01-02'),(3,'control','2026-01-03'),
    (4,'variant','2026-01-03'),(5,'control','2026-01-04'),(6,'variant','2026-01-05'),
    (7,'control','2026-01-06'),(8,'variant','2026-01-07');
  INSERT INTO events VALUES
    (1,1,'2026-01-01','task'),(2,1,'2026-01-01','task'),(3,1,'2026-01-08','task'),
    (4,2,'2026-01-01','task'),(5,2,'2026-01-08','open'),(6,3,'2026-01-02','open'),
    (7,3,'2026-01-04','task'),(8,3,'2026-01-09','task'),(9,4,'2026-01-04','task'),
    (10,4,'2026-01-05','task'),(11,5,'2026-01-11','open'),(12,6,'2026-01-08','task'),
    (13,6,'2026-01-12','task'),(14,8,'2026-01-07','task'),(15,8,'2026-01-07','task'),
    (16,8,'2026-01-14','task'),(17,9,'2026-01-09','task'),(18,10,'2026-01-13','task'),
    (19,12,'2026-01-15','open');
  `;
  const variation = `
  INSERT INTO accounts VALUES (13,'2026-01-01','partner'),(14,'2026-01-02','organic'),(15,'2026-01-08','search');
  INSERT INTO assignments VALUES (13,'control','2026-01-02'),(14,'variant','2026-01-02');
  INSERT INTO events VALUES (20,13,'2026-01-01','task'),(21,13,'2026-01-04','task'),(22,13,'2026-01-08','task'),
     (23,14,'2026-01-02','task'),(24,14,'2026-01-02','task'),(25,15,'2026-01-15','task');
  `;
  const tasks = [
    {
      id:'activation', title:'First-day activation', topic:'Grain & cohorts', minutes:10,
      brief:'Which acquisition channels bring in accounts that complete a task on their first day? For each channel, return the number of signups and the number of distinct accounts with a task event on their signup day. Include every account, even if it has no events.',
      fields:['channel','signups','activated'], tables:['accounts','events'],
      followup:'Suppose the search channel has a higher activation rate. What would you check before shifting spend toward it?',
      clue:'Start from accounts. Keep the date and event filters inside the LEFT JOIN or use EXISTS, so zero-event accounts stay in the denominator.',
      solution:`SELECT a.channel, COUNT(DISTINCT a.account_id) AS signups,
       COUNT(DISTINCT e.account_id) AS activated
FROM accounts AS a
LEFT JOIN events AS e
  ON e.account_id = a.account_id
 AND e.day = a.signup_day
 AND e.kind = 'task'
GROUP BY a.channel;`
    },
    {
      id:'retention',title:'Day-seven retention',topic:'Retention & censoring',minutes:12,
      brief:'Events are complete through January 15, 2026 inclusive. For each signup date with a full seven-day observation window, report the cohort size and the number of accounts that completed a task exactly seven calendar days after signup. Include eligible dates with zero retained accounts.',
      fields:['signup_day','eligible','retained'],tables:['accounts','events'],
      followup:'An executive wants to use this metric for a product customers use weekly. What alternate retention measure would you put beside it?',
      clue:"A January 8 signup can mature on January 15. SQLite’s date(day, '+7 days') computes the seventh day after signup.",
      solution:`SELECT a.signup_day, COUNT(DISTINCT a.account_id) AS eligible,
       COUNT(DISTINCT e.account_id) AS retained
FROM accounts AS a
LEFT JOIN events AS e
  ON e.account_id = a.account_id
 AND e.day = date(a.signup_day, '+7 days')
 AND e.kind = 'task'
WHERE date(a.signup_day, '+7 days') <= '2026-01-15'
GROUP BY a.signup_day;`
    },
    {
      id:'experiment',title:'Assigned versus exposed',topic:'Experiment analysis',minutes:15,
      brief:'A randomized onboarding experiment assigned accounts to control and variant. For each arm, calculate the number assigned, the number completing at least one task during the assignment day or either of the following two calendar days, and the completion percentage rounded to one decimal (0–100). All assignment windows are mature. Analyze by assigned arm.',
      fields:['arm','assigned','completed','completion_pct'],tables:['assignments','events'],
      followup:'The variant appears to outperform control in a larger run. What checks would make you hesitate to recommend launch?',
      clue:'Guard against tasks from before assignment and duplicate tasks. Preserve all randomized accounts. Multiply by 100.0 for floating-point division.',
      solution:`WITH outcomes AS (
  SELECT r.arm, r.account_id, MAX(e.event_id IS NOT NULL) AS completed
  FROM assignments AS r
  LEFT JOIN events AS e
    ON e.account_id = r.account_id
   AND e.kind = 'task'
   AND e.day BETWEEN r.assigned_day AND date(r.assigned_day, '+2 days')
  GROUP BY r.arm, r.account_id
)
SELECT arm, COUNT(*) AS assigned, SUM(completed) AS completed,
       ROUND(100.0 * AVG(completed), 1) AS completion_pct
FROM outcomes
GROUP BY arm;`
    }
  ];
  root.SqlPractice = {schema,seed,variation,tasks};
})(globalThis);
