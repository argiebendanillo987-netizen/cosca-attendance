const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=t=>new Date(t).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const NAV={admin:[['a-dash','Dashboard','dash'],['a-tea','Teachers','users'],['a-sec','Sections','layers'],['a-stu','Students','book'],['a-log','Attendance','list'],['a-rep','Reports','chart'],['a-mon','Monitor','mon']],teacher:[['t-scan','Scan','qr'],['t-stu','Students','users'],['t-log','Log','list'],['t-sheet','Sheets','sheet']]};
const HEAD=['Section','Date','Time','Student ID','Name','Method','Status'];
let cur='',scanSec='',me=null,linking=null,stream=null,timer=null,lastQ='',gtok=null,gclient=null;

let initErr='';
addEventListener('error',e=>{const l=$('#lerr');if(l&&!me)l.textContent='App error: '+e.message+' (line '+e.lineno+'). Make sure ALL app files are updated.'});
function toast(m,ok){const t=$('#toast');t.textContent=m;t.className=ok?'ok':'';t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',ok?3000:9000)}

/* ---------- login / navigation ---------- */
async function doLogin(){
 const em=$('#em').value.trim(),pw=$('#pw').value;
 if(!em||!pw){$('#lerr').textContent='Enter your username and password.';return}
 $('#lerr').textContent='';
 try{const r=await DB.login(em,pw);if(r.error){$('#lerr').textContent=r.error;return}me=r.user;enter()}
 catch(e){$('#lerr').textContent=initErr||('Error: '+((e&&e.message)||e))}}
function enter(){
 $('#login').classList.remove('on');$('#app').hidden=false;$('#who').textContent=me.name+' · '+me.role;
 document.body.classList.toggle('adm',me.role==='admin');
 $('nav').innerHTML=NAV[me.role].map(n=>'<button data-t="'+n[0]+'" aria-label="'+n[1]+'">'+ICON[n[2]]+'<span>'+n[1]+'</span></button>').join('');go(NAV[me.role][0][0])}
function logout(){stopQr();me=null;cur='';document.body.classList.remove('adm');DB.logout();$('#app').hidden=true;$('#login').classList.add('on');$('#pw').value=''}
function go(id){cur=id;
 document.querySelectorAll('main section').forEach(e=>e.classList.toggle('on',e.id===id));
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===id));
 {const nb=document.querySelector('nav button.on');if(nb&&nb.scrollIntoView)nb.scrollIntoView({inline:'center',block:'nearest'})}
 if(id!=='t-scan')stopQr();render();DB.reload().then(render,()=>{})}
function render(){if(me.role==='admin'){rStuAdmin();rTeachers();aRender(cur)}else{rScanSec();rStuTeacher();rLog();rSheet()}}
$('#bLogin').onclick=doLogin;$('#pw').onkeydown=e=>{if(e.key==='Enter')doLogin()};$('#out').onclick=logout;
$('nav').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.t)};
$('#dx').onclick=()=>$('#dlg').close();

/* ---------- admin: students ---------- */
$('#aAdd').onclick=async()=>{
 const name=$('#an').value.trim(),no=$('#ano').value.trim();
 if(!name||!no)return toast('Enter a name and student number.');
 try{if(!await DB.addStudent({name,no,uid:$('#asec').value.trim(),sec:$('#asel').value}))return toast('That student number or QR number already exists.')}
 catch(e){return toast('Could not save: '+(e.message||e))}
 ['#an','#ano','#asec','#asel'].forEach(i=>$(i).value='');rStuAdmin();toast('Student saved to the database.',1)};
function rStuAdmin(){const all=DB.students(),q=($('#asr').value||'').toLowerCase(),s=all.filter(x=>(x.name+x.no+(x.sec||'')).toLowerCase().includes(q)),sc=DB.sections();
 const sel=$('#asel'),v=sel.value;sel.innerHTML='<option value="">Section (optional)</option>'+sc.map(c=>'<option>'+esc(c.name)+'</option>').join('');sel.value=v;
 $('#aCount').textContent='Students ('+all.length+')';
 $('#aList').innerHTML=s.length?s.map(x=>'<div class="card"><b>'+esc(x.name)+(x.uid?'<span class="pill">Card linked</span>':'<span class="pill q">No card</span>')+'</b><span>'+esc(x.no)+' · QR: '+esc(x.uid||'none')+'</span><select data-id="'+x.id+'" aria-label="Section"><option value="">No section</option>'+sc.map(c=>'<option'+(c.name===x.sec?' selected':'')+'>'+esc(c.name)+'</option>').join('')+(x.sec&&!sc.some(c=>c.name===x.sec)?'<option selected>'+esc(x.sec)+'</option>':'')+'</select><div class="row"><button class="sm" data-a="link" data-id="'+x.id+'">'+(x.uid?'Replace card':'Link card')+'</button><button class="sm ghost" data-a="qr" data-id="'+x.id+'">QR</button></div><div class="row"><button class="sm ghost" data-a="qrlink" data-id="'+x.id+'">Scan existing ID QR</button></div><div class="row">'+(x.uid?'<button class="sm ghost" data-a="unlink" data-id="'+x.id+'">Unlink card</button>':'')+'<button class="sm ghost" data-a="del" data-id="'+x.id+'">Remove</button></div></div>').join(''):'<div class="empty">No students found.</div>'}
$('#aList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const s=DB.students().find(x=>x.id===b.dataset.id),a=b.dataset.a;if(!s)return;
 try{
  if(a==='del'&&confirm('Remove '+s.name+' from the database?')){await DB.removeStudent(s.id);rStuAdmin()}
  if(a==='unlink'&&confirm('Unlink the card of '+s.name+'?')){await DB.updateStudent(s.id,{uid:''});rStuAdmin()}
 }catch(err){toast(err.message||'Could not save.')}
 if(a==='link')linkCard(s);
 if(a==='qr')showQr(s);
 if(a==='qrlink')qrLink(s)};
function showQr(s){$('#dn').textContent=s.name;$('#qrbox').innerHTML='';new QRCode($('#qrbox'),{text:s.token,width:200,height:200});$('#dlg').showModal()}
/* Only the admin can write/link NFC cards */
async function linkCard(s){$('#ln').textContent=s.name;$('#ldlg').showModal();
 const ok=await startNfc(async id=>{if(!id)return;const o=DB.students().find(x=>x.uid===id&&x.id!==s.id);
  if(o)return toast('That card already belongs to '+o.name);
  try{await DB.updateStudent(s.id,{uid:id})}catch(err){return toast(err.message||'Could not save the card.')}
  stopNfc();$('#ldlg').close();rStuAdmin();toast('Card linked to '+s.name,1)});
 if(!ok)$('#ldlg').close()}
$('#lx').onclick=()=>{stopNfc();$('#ldlg').close()};

/* Link a student's EXISTING printed ID QR: scan it once and save its content */
async function qrLink(s){$('#qn').textContent=s.name;$('#qdlg').showModal();let done=false;
 const ok=await scanQr($('#qvid'),async r=>{r=String(r).trim();if(done||!r)return;
  const o=DB.students().find(x=>x.uid===r&&x.id!==s.id);
  if(o){toast('That QR already belongs to '+o.name);return}
  done=true;stopQr();
  try{await DB.updateStudent(s.id,{uid:r})}catch(err){done=false;$('#qdlg').close();return toast(err.message||'Could not save the QR.')}
  $('#qdlg').close();rStuAdmin();toast('ID QR linked to '+s.name,1)});
 if(!ok)$('#qdlg').close()}
if($('#qx'))$('#qx').onclick=()=>{stopQr();$('#qdlg').close()};

/* ---------- admin: teachers ---------- */
$('#tAdd').onclick=async()=>{const n=$('#tn').value.trim(),m=$('#te').value.trim(),p=$('#tp').value;
 if(!n||!m||p.length<6)return toast('Enter a name, a username and a password of 6+ characters.');
 if(/[^a-z0-9._-]/i.test(m))return toast('Username can use letters, numbers, dot, dash and underscore only.');
 $('#tAdd').disabled=true;
 try{const r=await DB.createTeacher(n,m,p);if(r.error)return toast(r.error);
  ['#tn','#te','#tp'].forEach(i=>$(i).value='');rTeachers();toast('Teacher account created.',1)}
 catch(e){toast('Could not create the account. Check your internet.')}
 finally{$('#tAdd').disabled=false}};
const uname=u=>String(u.email||'').replace(DOMAIN,'');
function rTeachers(){const t=DB.users().filter(u=>u.role!=='admin');
 $('#tList').innerHTML=t.length?'<div class="tw"><table><thead><tr><th>Name</th><th>Username</th><th>Status</th><th>Registered</th><th>Actions</th></tr></thead><tbody>'+t.map(u=>'<tr><td><b>'+esc(u.name||u.email)+'</b></td><td>'+esc(uname(u))+'</td><td><span class="pill'+(u.role==='teacher'?' ok':' q')+'">'+(u.role==='teacher'?'Approved':u.role==='pending'?'Waiting':'Disabled')+'</span></td><td>'+(u.created?new Date(u.created).toLocaleDateString():'')+'</td><td class="ac"><button class="sm ghost" data-e="'+u.id+'">Edit</button> '+(u.role==='teacher'?'<button class="sm ghost" data-r="disabled" data-id="'+u.id+'">Disable</button>':'<button class="sm" data-r="teacher" data-id="'+u.id+'">'+(u.role==='pending'?'Approve':'Enable')+'</button>')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">No teacher accounts yet. Create one above.</div>'}
$('#tList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.e){const u=DB.users().find(x=>x.id===b.dataset.e);if(u)editTeacher(u);return}
 try{await DB.setRole(b.dataset.id,b.dataset.r);rTeachers()}catch(err){toast(err.message||'Could not save.')}};

/* ---------- teacher: class list ---------- */
$('#q').oninput=rStuTeacher;
function rStuTeacher(){const q=$('#q').value.toLowerCase(),s=DB.students().filter(x=>(x.name+x.no+(x.sec||'')).toLowerCase().includes(q));
 $('#tStuList').innerHTML=s.length?s.map(x=>'<div class="card"><b>'+esc(x.name)+(x.uid?'<span class="pill">Card linked</span>':'<span class="pill q">No card</span>')+'</b><span>'+esc(x.no)+'</span><div class="row"><button class="sm ghost" data-a="qr" data-id="'+x.id+'">Show QR</button></div></div>').join(''):'<div class="empty">No students found. The admin adds students to the database.</div>'}
$('#tStuList').onclick=e=>{const b=e.target.closest('button');if(!b)return;const s=DB.students().find(x=>x.id===b.dataset.id);
 if(b.dataset.a==='qr')showQr(s)};

/* ---------- teacher: scanning ---------- */
const secList=()=>{const all=[...new Set(DB.sections().map(s=>s.name).concat(DB.students().map(s=>s.sec).filter(Boolean)))],mineS=DB.sections().filter(s=>s.tid===me.id).map(s=>s.name);
 return(mineS.length?mineS:all).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'}))};
function rScanSec(){const sel=$('#scanSec'),L=secList();
 if(!scanSec){try{scanSec=localStorage.getItem('scanSec_'+me.id)||''}catch(e){}}
 if(!L.includes(scanSec))scanSec='';
 sel.innerHTML='<option value="">'+(L.length?'Choose a section…':'No sections yet. Ask the admin to add them.')+'</option>'+L.map(n=>'<option'+(n===scanSec?' selected':'')+'>'+esc(n)+'</option>').join('');sel.disabled=!L.length}
$('#scanSec').onchange=()=>{scanSec=$('#scanSec').value;try{localStorage.setItem('scanSec_'+me.id,scanSec)}catch(e){}};
function onId(id,method){id=String(id).trim();if(!id)return;
 if(linking){const o=DB.students().find(s=>s.uid===id&&s.id!==linking.id);
  if(o)toast('That card belongs to '+o.name);else{DB.updateStudent(linking.id,{uid:id});toast('Card linked to '+linking.name,1)}
  linking=null;$('#seal').classList.remove('live');$('#hint').textContent='Choose how students check in.';return}
 const s=DB.students().find(x=>x.uid===id||x.token===id||x.no===id);
 if(!s)return toast('Not in the database. Ask the admin to add this student.');
 if(secList().length&&!scanSec)return toast('Choose the section you are scanning first.');
 if(scanSec&&s.sec&&s.sec!==scanSec&&!confirm(s.name+' belongs to '+s.sec+'. Mark present in '+scanSec+' anyway?'))return;
 const sec=scanSec||s.sec,now=Date.now();
 if(DB.log().find(l=>l.tid===me.id&&l.no===s.no&&now-l.t<60000))return toast(s.name+' was just marked.');
 DB.addLog({sid:s.id,t:now,no:s.no,name:s.name,sec,method,tid:me.id,synced:false});
 $('#lastBox').innerHTML='<div class="card last"><b>'+esc(s.name)+' · Present</b><span>'+esc(sec||'')+' · '+fmt(now)+' · '+method+'</span></div>';
 toast(s.name+' marked present',1);if(gtok&&me.sheetId)syncLog(true)}
let nfcAbort=null;
function stopNfc(){if(nfcAbort)nfcAbort.abort();nfcAbort=null;$('#seal').classList.remove('live')}
async function startNfc(cb){
 if(!('NDEFReader' in window)){toast('NFC works only on Android phones with Chrome. Use a QR code or enter the ID by hand.');return false}
 try{stopNfc();nfcAbort=new AbortController();const r=new NDEFReader();await r.scan({signal:nfcAbort.signal});$('#seal').classList.add('live');$('#hint').textContent='Hold a card to the back of the phone.';r.onreading=e=>cb(e.serialNumber||'');return true}catch(e){toast('NFC could not start. Check that NFC is on.');return false}}
async function scanQr(v,cb){stopQr();
 try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch(e){const n=e&&e.name;toast(n==='NotAllowedError'||n==='SecurityError'?'Camera blocked. Allow camera for this site: tap the lock icon by the address bar > Permissions > Camera > Allow. If it still fails, check Android Settings > Apps > Chrome > Permissions > Camera.':n==='NotFoundError'?'No camera found on this device.':n==='NotReadableError'?'The camera is being used by another app. Close it and try again.':'Camera error: '+(n||e));return false}
 v.srcObject=stream;v.hidden=false;await v.play();
 const det='BarcodeDetector' in window?new BarcodeDetector({formats:['qr_code']}):null,cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
 timer=setInterval(async()=>{if(v.readyState<2)return;let r=null;
  if(det){const a=await det.detect(v).catch(()=>[]);r=a[0]&&a[0].rawValue}
  else if(window.jsQR){cv.width=v.videoWidth;cv.height=v.videoHeight;cx.drawImage(v,0,0);const d=cx.getImageData(0,0,cv.width,cv.height),q=jsQR(d.data,d.width,d.height);r=q&&q.data}
  if(r)cb(r)},300);return true}
const startQr=()=>scanQr($('#vid'),r=>{if(r!==lastQ){lastQ=r;onId(r,'QR');setTimeout(()=>lastQ='',3000)}});
function stopQr(){clearInterval(timer);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('#vid').hidden=true;const q=$('#qvid');if(q)q.hidden=true}
$('#bNfc').onclick=()=>startNfc(id=>onId(id,'NFC'));$('#bQr').onclick=startQr;
$('#bMan').onclick=()=>{onId($('#manual').value,'Manual');$('#manual').value=''};

/* ---------- teacher: log ---------- */
const mine=()=>DB.log().filter(l=>l.tid===me.id);
function rLog(){const L=mine(),day=new Date().toDateString(),n=L.filter(l=>new Date(l.t).toDateString()===day).length;
 $('#sum').textContent=n+' present today · '+L.filter(l=>!l.synced).length+' not yet in Google Sheets';
 $('#logList').innerHTML=L.length?'<button id="bClrAll" class="ghost" style="width:100%;margin-bottom:10px">Remove all my logs</button>'+L.slice(0,100).map(l=>'<div class="card"><b>'+esc(l.name)+'<span class="pill'+(l.method==='QR'?' q':'')+'">'+l.method+'</span>'+(l.synced?'<span class="pill ok">In sheet</span>':'')+'</b><span>'+esc(l.no)+(l.sec?' · '+esc(l.sec):'')+' · '+fmt(l.t)+'</span><div class="row"><button class="sm ghost" data-id="'+l.id+'">Remove</button></div></div>').join(''):'<div class="empty">No attendance yet. Scans appear here.</div>'}
$('#logList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
 const all=b.id==='bClrAll',ids=all?mine().map(l=>l.id):[b.dataset.id];
 if(!ids.length||!confirm(all?'Remove ALL '+ids.length+' attendance records from the database? This cannot be undone. Rows already in your Google Sheet stay there.':'Remove this attendance record? A row already in your Google Sheet stays there.'))return;
 try{await DB.removeLog(ids);rLog();toast('Removed.',1)}catch(err){toast(err.message||'Could not remove. Check your internet.')}};
const rowOf=l=>{const t=new Date(l.t);return[l.sec||'No Section',t.toLocaleDateString(),t.toLocaleTimeString(),l.no,l.name,l.method,'Present']};
$('#bCsv').onclick=async()=>{const q=v=>'"'+String(v).replace(/"/g,'""')+'"',csv=[HEAD].concat(mine().map(rowOf)).map(r=>r.map(q).join(',')).join('\n');
 try{await navigator.clipboard.writeText(csv);toast('CSV copied.',1)}catch(e){toast('Copy is blocked in this browser.')}};

/* ---------- teacher: Google Sheets ---------- */
function gAuth(){return new Promise((ok,no)=>{
 if(typeof GOOGLE_CLIENT_ID==='undefined'||GOOGLE_CLIENT_ID.startsWith('YOUR_'))return no(new Error('Set GOOGLE_CLIENT_ID in config.js first.'));
 if(!window.google||!google.accounts)return no(new Error('Google sign-in did not load. Check your internet.'));
 gclient=gclient||google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:'https://www.googleapis.com/auth/drive.file',callback:r=>r.error?no(new Error('Google sign-in was cancelled.')):(gtok=r.access_token,ok())});
 gclient.requestAccessToken()})}
async function gapi(path,method,body){
 const r=await fetch('https://sheets.googleapis.com/v4/spreadsheets'+path,{method:method||'GET',headers:{Authorization:'Bearer '+gtok,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 if(r.status===401){gtok=null;throw new Error('Google session expired. Try again.')}
 if(r.status===404||r.status===403)throw new Error('Google could not open your sheet. It may be deleted, or opened with a different Google account. Tap Disconnect, then connect again.');
 if(!r.ok)throw new Error('Google error '+r.status+'. Make sure the Sheets API is enabled.');
 return r.json()}
const ensure=async()=>{if(!gtok)await gAuth()};
async function connectSheet(){try{await gAuth();
 const s=await gapi('','POST',{properties:{title:'CCJE COSCA Attendance - '+me.name},sheets:[{properties:{title:'Roster'}}]});
 DB.setSheet(me.id,s.spreadsheetId);toast('Sheet created in your Google Drive.',1);rSheet()}catch(e){toast(e.message)}}
async function sendRoster(){
 if(!me.sheetId){go('t-sheet');return toast('Connect Google Sheets first.')}
 try{await ensure();const id=me.sheetId;
  await gapi('/'+id+'/values/Roster!A:D:clear','POST',{});
  const by=(x,y)=>(x.sec||'~').localeCompare(y.sec||'~',undefined,{numeric:true,sensitivity:'base'})||x.name.localeCompare(y.name);
  const rows=[['Section','Student ID','Name','Card linked']].concat(DB.students().slice().sort(by).map(s=>[s.sec||'No Section',s.no,s.name,s.uid?'Yes':'No']));
  await gapi('/'+id+'/values/Roster!A1?valueInputOption=USER_ENTERED','PUT',{values:rows});
  toast(rows.length-1+' students added to your sheet.',1)}catch(e){toast(e.message)}}
const tabName=s=>String(s||'No Section').replace(/[\[\]*?\/\\:]/g,'-').trim().slice(0,99)||'No Section';
const q1=t=>"'"+t.replace(/'/g,"''")+"'";
async function ensureTabs(id,names){const m=await gapi('/'+id+'?fields=sheets.properties.title'),have=new Set((m.sheets||[]).map(s=>s.properties.title)),need=names.filter(n=>!have.has(n));
 if(!need.length)return;
 await gapi('/'+id+':batchUpdate','POST',{requests:need.map(title=>({addSheet:{properties:{title}}}))});
 for(const n of need)await gapi('/'+id+'/values/'+encodeURIComponent(q1(n)+'!A1')+'?valueInputOption=RAW','PUT',{values:[HEAD]})}
let syncing=false,again=false;
async function syncLog(quiet){
 if(syncing){again=true;return}
 const p=mine().filter(l=>!l.synced);if(!p.length){if(!quiet)toast('Everything is already in your sheet.',1);return}
 syncing=true;
 try{await ensure();const g={};p.forEach(l=>{const n=tabName(l.sec);(g[n]=g[n]||[]).push(l)});
  await ensureTabs(me.sheetId,Object.keys(g));
  for(const n of Object.keys(g)){await gapi('/'+me.sheetId+'/values/'+encodeURIComponent(q1(n)+'!A:G')+':append?valueInputOption=USER_ENTERED','POST',{values:g[n].map(rowOf)});DB.markSynced(g[n].map(l=>l.id))}
  rLog();rSheet();if(!quiet)toast(p.length+' records added to your sheet (one tab per section).',1)}
 catch(e){if(!quiet)toast(e.message)}
 finally{syncing=false;if(again){again=false;syncLog(true)}}}
function rSheet(){const n=mine().filter(l=>!l.synced).length;
 $('#sheetBox').innerHTML=me.sheetId
 ?'<div class="card last"><b>Connected</b><span>'+n+' records waiting to sync</span></div><button id="s1" style="width:100%;margin-bottom:10px">Add students to my sheet</button><button id="s2" class="ghost" style="width:100%;margin-bottom:10px">Sync attendance now</button><a class="btn" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/'+me.sheetId+'">Open my sheet</a><button id="s3" class="sm ghost">Disconnect</button>'
 :'<div class="card"><b>Not connected</b><span>Connect to create an attendance sheet in your Google Drive. The app only sees files it creates.</span></div><button id="s0" style="width:100%">Connect Google Sheets</button>';
 const b=id=>$(id);if(b('#s0'))b('#s0').onclick=connectSheet;if(b('#s1'))b('#s1').onclick=sendRoster;if(b('#s2'))b('#s2').onclick=()=>syncLog(false);
 if(b('#s3'))b('#s3').onclick=()=>{if(confirm('Disconnect this sheet? Your records stay in the database.')){DB.setSheet(me.id,'');gtok=null;rSheet()}}}
$('#bRoster').onclick=sendRoster;

/* ---------- start ---------- */
/* ---------- install button (Chrome on Android) ---------- */
function showInstall(){document.querySelectorAll('.js-install').forEach(b=>b.hidden=!window.__ip)}
document.querySelectorAll('.js-install').forEach(b=>b.onclick=async()=>{
 const p=window.__ip;if(!p)return;p.prompt();await p.userChoice;window.__ip=null;showInstall()});
addEventListener('ipready',showInstall);addEventListener('appinstalled',()=>{window.__ip=null;showInstall()});
showInstall();

/* ---------- iPhone / iPad: no Web NFC, so QR is the main way ---------- */
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if(!('NDEFReader' in window)){
 $('#bNfc').hidden=true;$('#bQr').classList.remove('ghost');
 $('#hint').textContent='Scan a student’s QR code, or enter the ID by hand.'}
if(isIOS&&!navigator.standalone){
 $('#login .card').insertAdjacentHTML('beforeend','<small class="mute" style="display:block;margin-top:10px">To install on iPhone: tap the Share button, then “Add to Home Screen”.</small>')}

const tcm=document.querySelector('meta[name=theme-color]');if(tcm)tcm.content='#6d0f1b';

addEventListener('DOMContentLoaded',async()=>{try{const r=await DB.init();if(r&&r.user){me=r.user;enter()}}catch(e){initErr=(e&&e.message)||String(e);$('#lerr').textContent=initErr}});
