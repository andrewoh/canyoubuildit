const $ = id => document.getElementById(id);
const {tasks,schema} = SqlPractice;
const prefix = 'anthropic-dsm-sql.v1.';
const read = (key, fallback) => { try {return localStorage.getItem(prefix+key) ?? fallback} catch{return fallback} };
const write = (key, value) => { try {localStorage.setItem(prefix+key,value)} catch{} };
let task,worker,timeout;
function say(message,tone=''){ $('feedback').textContent=message; $('feedback').dataset.tone=tone; }
function options(){
  $('exercise').replaceChildren(...tasks.map(t=> new Option(t.title+(read(t.id+'.passed','')?' ✓':''),t.id)));
}
function endRun(){
  clearTimeout(timeout);
  if(worker) worker.terminate();
  worker=null;
  $('run').disabled=$('check').disabled=false;
}
function selectTask(id){
  endRun();
  task=tasks.find(t=>t.id===id)||tasks[0];
  $('exercise').value=task.id;
  write('active',task.id);
  $('topic').textContent=task.topic+' · '+task.minutes+' min';
  $('title').textContent=task.title;
  $('brief').textContent=task.brief;
  $('fields').textContent=task.fields.join(', ');
  $('clue').textContent=task.clue;
  $('solution').textContent=task.solution;
  $('question').textContent=task.followup;
  $('answer').open=$('hint').open=false;
  $('schema').replaceChildren(...schema.filter(([table])=>task.tables.includes(table)).map(([name,cols,note])=>{
    const box=document.createElement('div'); box.className='schema';
    for(const [tag,label] of [['strong',name],['code',cols],['small',note]]){const node=document.createElement(tag);node.textContent=label;box.append(node);}
    return box;
  }));
  $('editor').value=read(task.id+'.draft','SELECT *\nFROM '+task.tables[0]+'\nLIMIT 5;');
  $('results').replaceChildren();
  say(read(task.id+'.passed','')?'You previously solved this exercise.':'Run a query to explore the tables, then check your answer.');
}
function show(output){
  const table=document.createElement('table');
  const head=table.createTHead().insertRow();
  for (const name of output.columns){const col=document.createElement('th');col.scope='col';col.textContent=name;head.append(col);}
  const body=table.createTBody();
  for(const values of output.rows){const row=body.insertRow(); for(const value of values) row.insertCell().textContent=value===null?'NULL':String(value);}
  $('results').replaceChildren(table);
}
function run(check){
  endRun(); $('results').replaceChildren(); say('Running query…');
  $('run').disabled=$('check').disabled=true;
  try {worker=new Worker('./runner.js');}
  catch{endRun();say('This browser could not start the SQL worker. Open the lab directly and try again.','bad');return}
  timeout=setTimeout(()=>{endRun();say('Query stopped after 10 seconds. Try a smaller join or a limit.','bad');},10000);
  worker.onerror=()=>{endRun();say('The SQL engine could not load. Refresh this page and try again.','bad');};
  worker.onmessage=({data})=>{
    endRun();
    if(data.error){say(data.error,'bad');return}
    show(data.output);
    if(data.grade==='pass'){
      write(task.id+'.passed','1'); options(); $('exercise').value=task.id;
      say('Correct on both datasets. Open the reference solution for an interview follow-up.','good');
    }else if(data.grade==='mismatch'){
      say('Results differ from the expected columns or rows. Check column names, event dates, duplicate events and accounts with no activity.','bad');
    }else if(data.grade==='edge'){
      say('The sample matches. A second dataset with duplicate events, additional accounts and boundary dates produced different results.','bad');
    }else say(data.output.truncated?'Showing the first 100 rows.':data.output.rows.length+' rows returned.');
  };
  worker.postMessage({task:task.id,sql:$('editor').value,check});
}
$('editor').oninput=()=>write(task.id+'.draft',$('editor').value);
$('editor').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run(false)}};
$('exercise').onchange=()=>selectTask($('exercise').value);
$('run').onclick=()=>run(false);$('check').onclick=()=>run(true);
options();selectTask(new URLSearchParams(location.search).get('exercise')||read('active','activation'));
