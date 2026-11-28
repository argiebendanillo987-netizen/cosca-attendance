// Data layer. Right now it saves in the browser (localStorage) so the app runs without a server.
// For real use, replace the body of each function with calls to Supabase, Firebase or your own API.
const DB=(()=>{
 const K='csca.db',mem={};let d;
 const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
 const rid=()=>Math.random().toString(36).slice(2,10);
 const save=()=>{try{localStorage.setItem(K,JSON.stringify(d))}catch(e){mem[K]=JSON.stringify(d)}};
 const load=()=>{try{return JSON.parse(localStorage.getItem(K))}catch(e){return mem[K]?JSON.parse(mem[K]):null}};
 return{
  async init(){d=load();if(!d){d={users:[{id:'u0',email:'admin@csca.edu',name:'Administrator',role:'admin',pass:await sha('admin123')}],students:[],log:[]};save()}},
  async login(e,p){const u=d.users.find(x=>x.email===e.trim().toLowerCase());return u&&u.pass===await sha(p)?u:null},
  users:()=>d.users,students:()=>d.students,log:()=>d.log,
  async addUser(name,email,pw,role){email=email.trim().toLowerCase();if(d.users.some(u=>u.email===email))return false;d.users.push({id:rid(),name,email,role,pass:await sha(pw)});save();return true},
  removeUser(id){d.users=d.users.filter(u=>u.id!==id);save()},
  addStudent(s){if(d.students.some(x=>x.no===s.no))return false;d.students.push({id:rid(),uid:'',token:'CSCA-'+rid().toUpperCase(),...s});save();return true},
  removeStudent(id){d.students=d.students.filter(s=>s.id!==id);save()},
  updateStudent(id,p){Object.assign(d.students.find(s=>s.id===id),p);save()},
  addLog(l){d.log.unshift({id:rid(),...l});save()},
  markSynced(ids){d.log.forEach(l=>{if(ids.includes(l.id))l.synced=true});save()},
  clearLog(tid){d.log=d.log.filter(l=>l.tid!==tid);save()},
  setSheet(id,sid){d.users.find(u=>u.id===id).sheetId=sid;save()}
 }})();
