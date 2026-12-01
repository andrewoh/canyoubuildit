const el = id => document.getElementById(id);
const escapeHtml = value => value.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const key = "loopbook-python-v1";
let saved = {};
try {saved = JSON.parse(localStorage.getItem(key)) || {}} catch {}
let current = 0;
function persist() {try {localStorage.setItem(key, JSON.stringify(saved))} catch {}}
function workingCode(decorate=false) {
  const d = DRILLS[current];
  return d.code.split(/(~[01]~)/).map(part=>{
    if (part[0]!=="~") return decorate ? escapeHtml(part) : part;
    const i = +part[1], value = d.patches[i].opts[+el("patch"+i).value];
    return decorate ? "<mark>"+escapeHtml(value)+"</mark>" : value;
  }).join("");
}
function nav() {
  el("drills").replaceChildren(...DRILLS.map((d,i)=>{
    const b=document.createElement("button");
    b.textContent=d.title+(saved[i]?.passed ? " ✓":"");
    b.setAttribute("aria-current",String(i===current));
    b.onclick=()=>openDrill(i);
    return b;
  }));
}
function openDrill(i) {
  current=i;nav();const d=DRILLS[i];
  for(const name of ["topic","title","scenario","contract","setup"]) el(name).textContent=d[name];
  el("results").hidden=true;
  const fields=el("choices");fields.replaceChildren();
  d.patches.forEach((p,n)=>{
    const label=document.createElement("label"),select=document.createElement("select");
    label.htmlFor=select.id="patch"+n;label.textContent=p.label;
    p.opts.forEach((o,j)=>select.add(new Option(o,String(j))));
    const stored=saved[i]?.choices?.[n];
    if(Number.isInteger(stored)&&p.opts[stored])select.value=String(stored);
    select.onchange=()=>{
      saved[i]={...saved[i],choices:d.patches.map((_,j)=>+el("patch"+j).value)};persist();
      el("code").innerHTML=workingCode(true);el("results").hidden=true;
    };
    fields.append(label,select);
  });
  el("code").innerHTML=workingCode(true);
}
el("form").onsubmit=event=>{
  event.preventDefault();const d=DRILLS[current];
  const choices=d.patches.map((_,i)=>+el("patch"+i).value);
  const correct=d.patches.map(p=>p.correct).join("");
  const output=OUTPUTS[current][choices.join("")], expected=OUTPUTS[current][correct];
  const passed=choices.join("")===correct;
  saved[current]={choices,passed:passed||!!saved[current]?.passed};persist();nav();
  const report=el("results");
  const feedback=d.patches.map((p,i)=>"<li><b>"+(p.correct===choices[i]?"Correct":"Revisit")+".</b> "+escapeHtml(p.why[choices[i]])+"</li>").join("");
  const outputBlock=(i,title)=>"<details"+(i===0?" open":"")+"><summary>"+title+"</summary>"+(i===1?"<pre>"+escapeHtml(d.hidden)+"</pre>":"")+"<pre>Your output\n"+escapeHtml(output[i])+"\nExpected\n"+escapeHtml(expected[i])+"</pre></details>";
  report.innerHTML="<h3>"+(passed?"Both fixes hold up.":"Review your patch.")+"</h3><ul>"+feedback+"</ul><p>Outputs were precomputed with CPython for each patch combination. Download the current script to run or modify it yourself.</p>"+outputBlock(0,"Example fixture")+outputBlock(1,"Boundary fixture")+(passed?"<h3>Interviewer follow-up</h3><p>"+escapeHtml(d.question)+"</p><details><summary>Compare your reasoning</summary><p>"+escapeHtml(d.coaching)+"</p></details>":"");
  report.hidden=false;report.scrollIntoView({block:"nearest"});
};
el("download").onclick=()=>{
 const d=DRILLS[current], contents=d.setup+"\n\n"+workingCode()+"\n";
 const url=URL.createObjectURL(new Blob([contents],{type:"text/x-python"}));
 const a=document.createElement("a");a.href=url;a.download=current?"retention.py":"conversion.py";a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
};
openDrill(0);
