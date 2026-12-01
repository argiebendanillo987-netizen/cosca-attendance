// Data layer on Supabase. Reads come from a local copy (so the app opens offline);
// attendance is saved on the phone first and uploaded when there is internet.
const DOMAIN='@cosca.app';
const toEmail=u=>{u=String(u).trim().toLowerCase();return u.includes('@')?u:u.replace(/\s+/g,'')+DOMAIN};
const DB=(()=>{
 let sb,me=null,secErr='',cache={users:[],students:[],log:[],sections:[]};
 const QK='csca.queue',SK='csca.snap';
 const rq=()=>{try{return JSON.parse(localStorage.getItem(QK))||[]}catch(e){return[]}};
 const wq=q=>{try{localStorage.setItem(QK,JSON.stringify(q))}catch(e){}};
 const mapU=p=>({id:p.id,name:p.full_name,email:p.email,role:p.role,sheetId:p.sheet_id||'',created:p.created_at||''});
 const mapSec=s=>({id:s.id,name:s.name,year:s.year_level||'',tid:s.teacher_id||''});
 const mapS=s=>({id:s.id,no:s.student_no,name:s.full_name,sec:s.section||'',uid:s.card_uid||'',token:s.qr_token});
 const mapL=a=>{const s=cache.students.find(x=>x.id===a.student_id)||{};return{id:a.id,sid:a.student_id,t:new Date(a.scanned_at).getTime(),no:s.no||'',name:s.name||'',sec:a.section||s.sec||'',method:a.method,tid:a.teacher_id,synced:a.synced_to_sheet}};
 let noSec=false;
 const row=l=>{const r={id:l.id,student_id:l.sid,teacher_id:l.tid,scanned_at:new Date(l.t).toISOString(),method:l.method,status:'Present',synced_to_sheet:!!l.synced};if(!noSec)r.section=l.sec||null;return r};
 async function refresh(){
  try{
   const [p,s,a]=await Promise.all([
    sb.from('profiles').select('*').order('created_at'),
    sb.from('students').select('*').order('full_name'),
    sb.from('attendance').select('*').order('scanned_at',{ascending:false}).limit(1000)]);
   const err=p.error||s.error||a.error;if(err)throw err;
   cache.users=p.data.map(mapU);cache.students=s.data.map(mapS);
   if(me){const i=cache.users.findIndex(u=>u.id===me.id);if(i>=0){Object.assign(me,cache.users[i]);cache.users[i]=me}}
   const pend=rq();cache.log=pend.concat(a.data.map(mapL).filter(r=>!pend.some(q=>q.id===r.id)));
   try{const r=await sb.from('sections').select('*').order('name');if(r.error)throw r.error;cache.sections=r.data.map(mapSec);secErr=''}catch(e){secErr=(e&&e.message)||'Sections table missing';cache.sections=cache.sections||[]}
   try{localStorage.setItem(SK,JSON.stringify(cache))}catch(e){}
  }catch(e){
   let s=null;try{s=JSON.parse(localStorage.getItem(SK))}catch(x){}
   if(!s)throw e;cache=s;cache.sections=cache.sections||[];if(me){const m=cache.users.find(u=>u.id===me.id);if(m)me=m}
  }
 }
 async function flush(){const q=rq();if(!q.length||!navigator.onLine)return;
  let{error}=await sb.from('attendance').upsert(q.map(row),{onConflict:'id'});
  if(error&&!noSec&&/section/i.test(error.message||'')){noSec=true;({error}=await sb.from('attendance').upsert(q.map(row),{onConflict:'id'}))}
  if(!error)wq(rq().filter(x=>!q.some(y=>y.id===x.id)))}
 async function load(uid){
  await refresh();const u=cache.users.find(x=>x.id===uid);
  if(!u||u.role==='pending'){await sb.auth.signOut();return{error:'Your account is waiting for the admin to approve it.'}}
  if(u.role==='disabled'){await sb.auth.signOut();return{error:'This account is disabled. Ask the admin.'}}
  me=u;flush().catch(()=>{});return{user:u}}
 const fail=e=>{throw e};
 return{
  async init(){
   if(typeof SUPABASE_URL==='undefined'||String(SUPABASE_KEY).startsWith('PASTE'))throw new Error('Set SUPABASE_URL and SUPABASE_KEY in config.js.');
   if(typeof supabase==='undefined')throw new Error('Could not load Supabase. Check your internet and reload.');
   sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
   addEventListener('online',()=>flush().catch(()=>{}));
   const{data}=await sb.auth.getSession();
   return data.session?load(data.session.user.id):null},
  async login(email,pw){
   const{data,error}=await sb.auth.signInWithPassword({email:toEmail(email),password:pw});
   if(error)return{error:/invalid login/i.test(error.message)?'Wrong email or password.':error.message};
   return load(data.user.id)},
  async createTeacher(name,email,pw){
   const{data,error}=await sb.functions.invoke('swift-task',{body:{name,email:toEmail(email),password:pw}});
   if(error){let m=error.message;try{const b=await error.context.json();if(b.error)m=b.error}catch(e){}return{error:m}}
   if(data&&data.error)return{error:data.error};
   await refresh();return{ok:true}},
  async logout(){await sb.auth.signOut();me=null;cache={users:[],students:[],log:[],sections:[]};try{localStorage.removeItem(SK)}catch(e){}},
  reload:()=>refresh(),
  users:()=>cache.users,students:()=>cache.students,log:()=>cache.log,
  async addStudent(s){
   const{data,error}=await sb.from('students').insert({student_no:s.no,full_name:s.name,section:s.sec||null,card_uid:s.uid||null}).select().single();
   if(error){if(error.code==='23505')return false;fail(error)}
   cache.students.push(mapS(data));cache.students.sort((a,b)=>a.name.localeCompare(b.name));return true},
  async removeStudent(id){const{error}=await sb.from('students').delete().eq('id',id);if(error)fail(error);cache.students=cache.students.filter(s=>s.id!==id)},
  async updateStudent(id,p){
   const u={};if('uid' in p)u.card_uid=p.uid||null;if('sec' in p)u.section=p.sec||null;
   const{error}=await sb.from('students').update(u).eq('id',id);
   if(error){if(error.code==='23505')throw new Error('That card is already linked to another student.');fail(error)}
   Object.assign(cache.students.find(s=>s.id===id),p)},
  async updateTeacher(id,p){
   if(!p.email&&!p.password){const{error}=await sb.from('profiles').update({full_name:p.name}).eq('id',id);if(error)return{error:error.message};await refresh();return{ok:true}}
   const{data,error}=await sb.functions.invoke('admin-update-user',{body:{id,name:p.name,email:p.email?toEmail(p.email):undefined,password:p.password||undefined}});
   if(error){let m=error.message;try{const b=await error.context.json();if(b.error)m=b.error}catch(e){}return{error:m}}
   if(data&&data.error)return{error:data.error};
   await refresh();return{ok:true}},
  sections:()=>cache.sections,sectionsError:()=>secErr,
  async addSection(s){const{data,error}=await sb.from('sections').insert({name:s.name,year_level:s.year||null,teacher_id:s.tid||null}).select().single();
   if(error){if(error.code==='23505')return false;throw error}
   cache.sections.push(mapSec(data));cache.sections.sort((a,b)=>a.name.localeCompare(b.name));return true},
  async removeSection(id){const{error}=await sb.from('sections').delete().eq('id',id);if(error)throw error;cache.sections=cache.sections.filter(s=>s.id!==id)},
  async setRole(id,role){const{error}=await sb.from('profiles').update({role}).eq('id',id);if(error)fail(error);cache.users.find(u=>u.id===id).role=role},
  addLog(l){const e={...l,id:crypto.randomUUID()};cache.log.unshift(e);wq(rq().concat([e]));flush().catch(()=>{})},
  async removeLog(ids){
   wq(rq().filter(x=>!ids.includes(x.id)));
   const{error}=await sb.from('attendance').delete().in('id',ids);
   if(error)fail(error);
   cache.log=cache.log.filter(l=>!ids.includes(l.id));
   try{localStorage.setItem(SK,JSON.stringify(cache))}catch(e){}},
  markSynced(ids){
   cache.log.forEach(l=>{if(ids.includes(l.id))l.synced=true});
   wq(rq().map(l=>ids.includes(l.id)?{...l,synced:true}:l));
   sb.from('attendance').update({synced_to_sheet:true}).in('id',ids).then(()=>{},()=>{})},
  setSheet(id,sid){const u=cache.users.find(x=>x.id===id);if(u)u.sheetId=sid||'';sb.from('profiles').update({sheet_id:sid||null}).eq('id',id).then(()=>{},()=>{})}
 }})();