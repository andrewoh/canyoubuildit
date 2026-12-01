importScripts('./vendor/sql-asm.js', './exercises.js');
const engine = initSqlJs();
function query(db, sql) {
  const list = db.iterateStatements(sql);
  let result;
  try {
    for (const stmt of list) {
      if (result) throw new Error('Run one SELECT statement at a time.');
      const first = stmt.getSQL().replace(/^(?:\s+|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)+/g,'');
      if (!/^(SELECT|WITH)\b/i.test(first)) throw new Error('Use SELECT or WITH to explore these read-only tables.');
      const columns = stmt.getColumnNames(), rows = [];
      let truncated = false;
      while (stmt.step()) {
        if (rows.length === 100) { truncated = true; break; }
        rows.push(stmt.get());
      }
      result = { columns, rows, truncated };
    }
  } finally { if (typeof list.return === "function") list.return(); }
  if (!result) throw new Error('Enter a SELECT query to run.');
  return result;
}
function matches(a,b) {
  const normalized = result => result.rows.map(row=>JSON.stringify(row)).sort().join('\n');
  return !a.truncated && a.columns.length === b.columns.length &&
    a.columns.every((value,i)=>value.toLowerCase() === b.columns[i].toLowerCase()) &&
    normalized(a) === normalized(b);
}
self.onmessage = async ({data}) => {
  const SQL = await engine;
  const db = new SQL.Database();
  try {
    const task = SqlPractice.tasks.find(t => t.id === data.task);
    db.run(SqlPractice.seed);
    db.run('PRAGMA query_only=ON');
    const output = query(db,data.sql);
    if (!data.check) return self.postMessage({output});
    const original = matches(output, query(db,task.solution));
    let extra = false;
    if (original) {
      db.run('PRAGMA query_only=OFF');
      db.run(SqlPractice.variation);
      db.run('PRAGMA query_only=ON');
      extra = matches(query(db,data.sql),query(db,task.solution));
    }
    self.postMessage({output, grade: !original ? 'mismatch' : extra ? 'pass' : 'edge'});
  } catch(error) { self.postMessage({error:error.message}); }
  finally { db.close(); }
};
