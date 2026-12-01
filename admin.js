/* Admin pages: dashboard, sections, attendance log, reports, monitor, SMS center, import, edit teacher */
const I=d=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const ICON={
 dash:I('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
 users:I('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>'),
 layers:I('<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/>'),
 book:I('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M19 19v2H6"/>'),
 list:I('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'),
 chart:I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
 mon:I('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 21h8M12 16v5"/>'),
 msg:I('<path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12Z"/>'),
 qr:I('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 12h8"/>'),
 sheet:I('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M12 3v18"/>')};
const YEARS=['1st Year','2nd Year','3rd Year','4th Year','5th Year'];
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const todayKey=()=>dayKey(Date.now());
const tm=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const logsOn=(k,sec)=>DB.log().filter(l=>dayKey(l.t)===k&&(!sec||l.sec===sec));
const ph=(t,s,acts)=>'<div class="ph"><div><h2>'+t+'</h2><p>'+s+'</p></div><div class="acts">'+(acts||'')+'</div></div>';
const secOpts=(sel,all)=>(all!=null?'<option value="">'+all+'</option>':'')+DB.sections().map(s=>'<option'+(s.name===sel?' selected':'')+'>'+esc(s.name)+'</option>').join('');
const teacherName=id=>{const u=DB.users().find(x=>x.id===id);return u?(u.name||u.email):''};
const initial=n=>esc((String(n||'?').trim()[0]||'?').toUpperCase());
function dl(name,rows){const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
 const b=new Blob(['﻿'+rows.map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'}),a=document.createElement('a');
 a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function parseCsv(t){return t.replace(/^﻿/,'').split(/\r?\n/).filter(x=>x.trim()).map(line=>{const r=[];let c='',q=false;
 for(let i=0;i<line.length;i++){const ch=line[i];if(q){if(ch==='"'){if(line[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}else if(ch==='"')q=true;else if(ch===','){r.push(c.trim());c=''}else c+=ch}
 r.push(c.trim());return r})}

/* create the admin-only pages */
['a-dash','a-sec','a-log','a-rep','a-mon','a-sms'].forEach(id=>{const s=document.createElement('section');s.id=id;document.querySelector('main').appendChild(s)});

function aRender(id,tick){id=id||cur;
 if(id==='a-dash')rDash();
 else if(id==='a-sec'&&!tick)rSec();
 else if(id==='a-log')rLogA();
 else if(id==='a-rep')rRep();
 else if(id==='a-mon')rMon();
 else if(id==='a-sms'&&!tick)rSms()}

/* ---------- dashboard ---------- */
function lineChart(labels,vals){const W=520,H=190,p=30,mx=Math.max(1,...vals),x=i=>p+i*(W-2*p)/Math.max(1,vals.length-1),y=v=>H-26-(v/mx)*(H-56);
 const pts=vals.map((v,i)=>x(i)+','+y(v)).join(' ');
 return '<svg viewBox="0 0 '+W+' '+H+'" class="chart" role="img" aria-label="Students present in the last 7 days">'
 +[0,.5,1].map(f=>'<line x1="'+p+'" x2="'+(W-p)+'" y1="'+y(mx*f)+'" y2="'+y(mx*f)+'" stroke="#e6d6e0"/><text x="4" y="'+(y(mx*f)+4)+'" font-size="11" fill="#6a5a63">'+Math.round(mx*f)+'</text>').join('')
 +'<polygon points="'+x(0)+','+y(0)+' '+pts+' '+x(vals.length-1)+','+y(0)+'" fill="rgba(109,15,27,.12)"/><polyline points="'+pts+'" fill="none" stroke="#6d0f1b" stroke-width="3" stroke-linejoin="round"/>'
 +vals.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="4" fill="#6d0f1b"/><text x="'+x(i)+'" y="'+(y(v)-9)+'" font-size="11" text-anchor="middle" fill="#3d0509">'+v+'</text>').join('')
 +labels.map((l,i)=>'<text x="'+x(i)+'" y="'+(H-6)+'" font-size="11" text-anchor="middle" fill="#6a5a63">'+l+'</text>').join('')+'</svg>'}
function donut(p,tot){const C=2*Math.PI*54,f=tot?p/tot:0;
 return '<svg viewBox="0 0 140 140" class="donut" role="img" aria-label="'+Math.round(f*100)+'% present today"><circle cx="70" cy="70" r="54" fill="none" stroke="#efe0f3" stroke-width="16"/><circle cx="70" cy="70" r="54" fill="none" stroke="#6d0f1b" stroke-width="16" stroke-linecap="round" stroke-dasharray="'+(C*f)+' '+C+'" transform="rotate(-90 70 70)"/><text x="70" y="77" text-anchor="middle" font-size="24" font-weight="700" fill="#3d0509">'+Math.round(f*100)+'%</text></svg>'}
function rDash(){const S=DB.students(),k=todayKey(),L=logsOn(k),pres=new Set(L.map(l=>l.sid)).size,abs=Math.max(0,S.length-pres);
 const days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return{k:dayKey(d),lb:d.toLocaleDateString([],{weekday:'short'})}});
 const vals=days.map(d=>new Set(logsOn(d.k).map(l=>l.sid)).size);
 const names=[...new Set(S.map(s=>s.sec).filter(Boolean))].sort();
 const bars=names.map(n=>{const tot=S.filter(s=>s.sec===n).length,pr=new Set(L.filter(l=>l.sec===n).map(l=>l.sid)).size;
  return '<div class="bar"><div class="bl"><b>'+esc(n)+'</b><span>'+pr+' / '+tot+'</span></div><div class="bt"><i style="width:'+(tot?Math.round(pr/tot*100):0)+'%"></i></div></div>'}).join('');
 const recent=L.slice().sort((a,b)=>b.t-a.t).slice(0,6).map(l=>'<div class="rec"><span class="av">'+initial(l.name)+'</span><div><b>'+esc(l.name)+'</b><small>'+esc(l.sec||'No section')+' · '+l.method+'</small></div><em>'+tm(l.t)+'</em></div>').join('');
 $('#a-dash').innerHTML=ph('Admin Overview','Welcome back, '+esc(me.name||'admin'))
 +'<div class="stats"><div class="stat"><small>Students</small><b>'+S.length+'</b></div><div class="stat"><small>Present today</small><b>'+pres+'</b></div><div class="stat"><small>Absent today</small><b>'+abs+'</b></div><div class="stat"><small>Teachers</small><b>'+DB.users().filter(u=>u.role==='teacher').length+'</b></div></div>'
 +'<div class="two"><div class="panel"><h3>Attendance trend (7 days)</h3>'+lineChart(days.map(d=>d.lb),vals)+'</div>'
 +'<div class="panel"><h3>Student status today</h3><div class="dn">'+donut(pres,S.length)+'<ul class="lg"><li><i style="background:#6d0f1b"></i>Present '+pres+'</li><li><i style="background:#efe0f3;border:1px solid #c9a6d3"></i>Absent '+abs+'</li></ul></div></div></div>'
 +'<div class="two"><div class="panel"><h3>Recent attendance</h3>'+(recent||'<div class="empty">No scans yet today.</div>')+'</div>'
 +'<div class="panel"><h3>Top sections today</h3>'+(bars||'<div class="empty">Add sections and assign students to see this.</div>')+'</div></div>'}

/* ---------- sections & levels ---------- */
function rSec(){const T=DB.users().filter(u=>u.role==='teacher'),S=DB.students(),err=DB.sectionsError();
 $('#a-sec').innerHTML=ph('Sections & Levels','Create sections and assign a teacher')
 +(err?'<div class="note">Sections are not set up in the database yet. Run <b>supabase/admin_features.sql</b> in the Supabase SQL Editor, then reload. ('+esc(err)+')</div>':'')
 +'<div class="panel"><div class="grid3"><input id="sn" placeholder="Section name (e.g. Criminology 1A)"><select id="sy">'+YEARS.map(y=>'<option>'+y+'</option>').join('')+'</select><select id="st"><option value="">Assigned teacher</option>'+T.map(u=>'<option value="'+u.id+'">'+esc(u.name||u.email)+'</option>').join('')+'</select></div><button id="sAdd">Add section</button></div>'
 +(DB.sections().length?'<div class="tw"><table><thead><tr><th>Section</th><th>Year level</th><th>Assigned teacher</th><th>Students</th><th>Actions</th></tr></thead><tbody>'+DB.sections().map(s=>'<tr><td><b>'+esc(s.name)+'</b></td><td><span class="pill q">'+esc(s.year||'-')+'</span></td><td>'+esc(teacherName(s.tid)||'Not assigned')+'</td><td>'+S.filter(x=>x.sec===s.name).length+'</td><td><button class="sm ghost" data-del="'+s.id+'">Delete</button></td></tr>').join('')+'</tbody></table></div>':'<div class="empty">No sections yet.</div>')}
$('#a-sec').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
 try{
  if(b.id==='sAdd'){const name=$('#sn').value.trim();if(!name)return toast('Enter a section name.');
   if(!await DB.addSection({name,year:$('#sy').value,tid:$('#st').value}))return toast('That section already exists.');toast('Section added.',1);rSec()}
  if(b.dataset.del){const s=DB.sections().find(x=>x.id===b.dataset.del);if(s&&confirm('Delete section '+s.name+'? Students keep their section name.')){await DB.removeSection(s.id);rSec()}}
 }catch(err){toast(err.message||'Could not save. Run supabase/admin_features.sql first.')}};

/* ---------- attendance log ---------- */
function logRows(){const k=$('#lgD').value||todayKey(),sec=$('#lgS').value,q=$('#lgQ').value.toLowerCase();
 return logsOn(k,sec).filter(l=>(l.name+l.no).toLowerCase().includes(q)).sort((a,b)=>b.t-a.t)}
function rLogA(){
 if(!$('#lgBody')){$('#a-log').innerHTML=ph('Attendance Log','Every scan from every teacher <span class="pill ok">Live</span>','<button class="sm" id="lgMan">Manual entry</button>')
  +'<div class="panel"><div class="grid3"><input type="date" id="lgD" value="'+todayKey()+'"><select id="lgS"></select><input id="lgQ" placeholder="Search name or number"></div></div><div id="lgBody"></div>';
  ['lgD','lgS','lgQ'].forEach(i=>{$('#'+i).oninput=rLogA})}
 const sel=$('#lgS'),cur0=sel.value;sel.innerHTML=secOpts(cur0,'All sections');sel.value=cur0;
 const rows=logRows();
 $('#lgBody').innerHTML=rows.length?'<div class="tw"><table><thead><tr><th>Student</th><th>Section</th><th>Time</th><th>Method</th><th>Teacher</th><th></th></tr></thead><tbody>'+rows.map(l=>'<tr><td><b>'+esc(l.name)+'</b><br><small>'+esc(l.no)+'</small></td><td>'+esc(l.sec||'-')+'</td><td>'+tm(l.t)+'</td><td><span class="pill'+(l.method==='QR'?' q':'')+'">'+l.method+'</span></td><td>'+esc(teacherName(l.tid))+'</td><td><button class="sm ghost" data-id="'+l.id+'">Remove</button></td></tr>').join('')+'</tbody></table></div>':'<div class="empty">No attendance for this day.</div>'}
$('#a-log').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
 if(b.id==='lgMan'){$('#mn').value='';$('#mdlg').showModal();return}
 if(b.dataset.id&&confirm('Remove this attendance record?')){try{await DB.removeLog([b.dataset.id]);rLogA();toast('Removed.',1)}catch(err){toast(err.message||'Could not remove.')}}};
$('#mdl').innerHTML='';
function fillMdl(){$('#mdl').innerHTML=DB.students().map(s=>'<option value="'+esc(s.no+' — '+s.name)+'">').join('')}
$('#mx').onclick=()=>$('#mdlg').close();
$('#mok').onclick=()=>{const v=$('#mn').value.trim(),no=v.split(' — ')[0].trim(),s=DB.students().find(x=>x.no===no)||DB.students().find(x=>x.name.toLowerCase()===v.toLowerCase());
 if(!s)return toast('Pick a student from the list.');
 const k=($('#lgD')&&$('#lgD').value)||todayKey(),now=new Date(),t=k===todayKey()?Date.now():new Date(k+'T'+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0')).getTime();
 DB.addLog({sid:s.id,t,no:s.no,name:s.name,sec:s.sec,method:'Manual',tid:me.id,synced:false});
 $('#mdlg').close();rLogA();toast(s.name+' marked present.',1)};
$('#mn').addEventListener('focus',fillMdl);

/* ---------- reports ---------- */
function repData(){const k=$('#rpD').value||todayKey(),sec=$('#rpS').value,L=logsOn(k);
 return DB.students().filter(s=>!sec||s.sec===sec).map(s=>{const a=L.filter(l=>l.sid===s.id).sort((x,y)=>x.t-y.t);
  return{s,first:a[0]?tm(a[0].t):'',last:a.length>1?tm(a[a.length-1].t):'',ok:!!a.length}})}
function rRep(){
 if(!$('#rpBody')){$('#a-rep').innerHTML=ph('Attendance Reports','Review and export school logs','<button class="sm ghost noprint" id="rpP">Print report</button><button class="sm noprint" id="rpC">Export CSV</button>')
  +'<div class="panel noprint"><div class="grid3"><input type="date" id="rpD" value="'+todayKey()+'"><select id="rpS"></select><button class="ghost" id="rpR">Reset</button></div></div><div id="rpBody"></div>';
  ['rpD','rpS'].forEach(i=>$('#'+i).oninput=rRep)}
 const sel=$('#rpS'),c0=sel.value;sel.innerHTML=secOpts(c0,'All sections');sel.value=c0;
 const R=repData(),p=R.filter(r=>r.ok).length;
 $('#rpBody').innerHTML='<p class="mute">'+esc($('#rpD').value)+' · '+(sel.value||'All sections')+' · '+p+' present, '+(R.length-p)+' absent</p>'
 +(R.length?'<div class="tw"><table><thead><tr><th>Student</th><th>Number</th><th>Section</th><th>First scan</th><th>Last scan</th><th>Status</th></tr></thead><tbody>'+R.map(r=>'<tr><td><b>'+esc(r.s.name)+'</b></td><td>'+esc(r.s.no)+'</td><td>'+esc(r.s.sec||'-')+'</td><td>'+(r.first||'--:--')+'</td><td>'+(r.last||'--:--')+'</td><td><span class="pill'+(r.ok?' ok':' q')+'">'+(r.ok?'Present':'Absent')+'</span></td></tr>').join('')+'</tbody></table></div>':'<div class="empty">No students.</div>')}
$('#a-rep').onclick=e=>{const b=e.target.closest('button');if(!b)return;
 if(b.id==='rpP')window.print();
 if(b.id==='rpC')dl('attendance-'+$('#rpD').value+'.csv',[['Student','Number','Section','First scan','Last scan','Status']].concat(repData().map(r=>[r.s.name,r.s.no,r.s.sec||'',r.first,r.last,r.ok?'Present':'Absent'])));
 if(b.id==='rpR'){$('#rpD').value=todayKey();$('#rpS').value='';rRep()}};

/* ---------- monitor display ---------- */
let monLast='';
function rMon(){
 if(!$('#monin')){$('#a-mon').innerHTML=ph('Monitor Display','Show this on a big screen near the entrance','<button class="sm" id="monFs">Full screen</button>')+'<div id="monwrap" class="mon"><div id="monin"></div></div>'}
 const L=DB.log().slice().sort((a,b)=>b.t-a.t),l=L[0],k=todayKey(),pres=new Set(logsOn(k).map(x=>x.sid)).size,tot=DB.students().length;
 const pop=l&&l.id!==monLast;if(l)monLast=l.id;
 $('#monin').innerHTML='<div class="mtop"><b>CCJE COSCA</b><span>'+new Date().toLocaleDateString([],{weekday:'long',month:'long',day:'numeric'})+'</span></div>'
 +'<div class="mstats"><div><b>'+pres+'</b><small>Present</small></div><div><b>'+Math.max(0,tot-pres)+'</b><small>Not yet in</small></div><div><b>'+tot+'</b><small>Enrolled</small></div></div>'
 +(l?'<div class="mbig"><div class="mav'+(pop?' pop':'')+'">'+initial(l.name)+'</div><h2>'+esc(l.name)+'</h2><p>'+esc(l.no)+' · '+esc(l.sec||'No section')+'</p><div class="in">IN · '+tm(l.t)+'</div></div>':'<div class="mbig"><p>Waiting for the first tap…</p></div>')
 +'<div class="mlist">'+L.slice(0,6).map(x=>'<div class="rec"><span class="av">'+initial(x.name)+'</span><div><b>'+esc(x.name)+'</b><small>'+esc(x.sec||'No section')+'</small></div><em>'+tm(x.t)+'</em></div>').join('')+'</div>'}
$('#a-mon').onclick=e=>{if(e.target.closest('#monFs')){const w=$('#monwrap');if(document.fullscreenElement)document.exitFullscreen();else if(w.requestFullscreen)w.requestFullscreen();else toast('Full screen is not supported here.')}};

/* ---------- SMS center (screens only: sending needs a gateway) ---------- */
function rSms(){const S=DB.students(),names=[...new Set(S.map(s=>s.sec).filter(Boolean))].sort();
 $('#a-sms').innerHTML=ph('SMS Center','Notify parents about attendance')
 +'<div class="note">Sending is not connected. It needs an SMS gateway and a server function, and parent phone numbers are not stored yet. You can write and copy messages here.</div>'
 +'<div class="stats"><div class="stat"><small>Students</small><b>'+S.length+'</b></div><div class="stat"><small>Sent</small><b>0</b></div><div class="stat"><small>Failed</small><b>0</b></div><div class="stat"><small>Gateway</small><b style="font-size:16px">Not connected</b></div></div>'
 +'<div class="two"><div class="panel"><h3>Grade checklist</h3>'+(names.length?names.map(n=>'<label class="chk"><input type="checkbox" checked> '+esc(n)+' <small>('+S.filter(s=>s.sec===n).length+')</small></label>').join(''):'<div class="empty">No sections yet.</div>')+'</div>'
 +'<div class="panel"><h3>Direct section notification</h3><textarea id="smsT" rows="5" placeholder="Write a message…">Good day! Your child {name} was marked present today at {time}. - CCJE COSCA</textarea><div class="row"><button class="ghost" id="smsC">Copy message</button><button id="smsS" disabled>Send (not connected)</button></div></div></div>'}
$('#a-sms').onclick=async e=>{if(e.target.id==='smsC'){try{await navigator.clipboard.writeText($('#smsT').value);toast('Message copied.',1)}catch(x){toast('Copy is blocked in this browser.')}}};

/* ---------- admin: student search, section, import ---------- */
$('#asr').oninput=()=>rStuAdmin();
$('#aList').onchange=async e=>{const sel=e.target.closest('select');if(!sel)return;
 try{await DB.updateStudent(sel.dataset.id,{sec:sel.value});toast('Section saved.',1)}catch(err){toast(err.message||'Could not save.')}};
let impMode='';
const pick=m=>{impMode=m;$('#imp').value='';$('#imp').click()};
$('#aImp').onclick=()=>pick('stu');$('#tImp').onclick=()=>pick('tea');
$('#imp').onchange=async()=>{const f=$('#imp').files[0];if(!f)return;let rows;try{rows=parseCsv(await f.text())}catch(e){return toast('Could not read that file.')}
 if(rows.length&&/name/i.test(rows[0][0]))rows.shift();if(!rows.length)return toast('The file has no rows.');
 let ok=0,dup=0,bad=0;toast('Importing '+rows.length+' rows…',1);
 for(const r of rows){
  if(impMode==='stu'){const[name,no,uid,sec]=r;if(!name||!no){bad++;continue}try{(await DB.addStudent({name,no,uid:uid||'',sec:sec||''}))?ok++:dup++}catch(e){bad++}}
  else{const[name,user,pw]=r;if(!name||!user||!pw||pw.length<6||/[^a-z0-9._-]/i.test(user)){bad++;continue}try{const x=await DB.createTeacher(name,user,pw);x.error?(/already|exists|registered/i.test(x.error)?dup++:bad++):ok++}catch(e){bad++}}}
 render();toast(ok+' added'+(dup?', '+dup+' already existed':'')+(bad?', '+bad+' skipped':'')+'.',1)};

/* ---------- admin: edit teacher ---------- */
let editing=null;
function editTeacher(u){editing=u;$('#en').value=u.name||'';$('#eu').value=String(u.email||'').replace(DOMAIN,'');$('#ep').value='';$('#edlg').showModal()}
$('#ex').onclick=()=>$('#edlg').close();
$('#eok').onclick=async()=>{if(!editing)return;const name=$('#en').value.trim(),user=$('#eu').value.trim(),pw=$('#ep').value;
 if(!name)return toast('Enter a name.');if(pw&&pw.length<6)return toast('Password needs 6+ characters.');
 if(/[^a-z0-9._-]/i.test(user.replace(/@.*$/,'')))return toast('Username can use letters, numbers, dot, dash and underscore only.');
 const oldU=String(editing.email||'').replace(DOMAIN,''),p={name,password:pw};if(user&&user!==oldU)p.email=user;
 $('#eok').disabled=true;
 try{const r=await DB.updateTeacher(editing.id,p);if(r.error)return toast(r.error+(p.email||p.password?' (Needs the admin-update-user function. See README.)':''));
  $('#edlg').close();rTeachers();toast('Teacher updated.',1)}
 catch(e){toast('Could not save. Check your internet.')}finally{$('#eok').disabled=false}};

/* live refresh for admin pages */
let tk=0;setInterval(()=>{if(!me||me.role!=='admin'||document.hidden)return;tk++;
 if(!(cur==='a-mon'||tk%3===0))return;if(!['a-dash','a-log','a-mon','a-rep'].includes(cur))return;
 DB.reload().then(()=>aRender(cur,true),()=>{})},4000);
