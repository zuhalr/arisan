import { createBackend } from './backend.js';

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.NumberFormat('id-ID');const rp=n=>(n<0?'−':'')+'Rp'+fmt.format(Math.abs(Math.round(n||0)));
const BLN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const idx=k=>{const[y,m]=k.split('-').map(Number);return y*12+m-1};
const key=i=>Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
const lab=k=>BLN[idx(k)%12]+' '+Math.floor(idx(k)/12);const sLab=k=>BLN[idx(k)%12].slice(0,3)+' '+String(Math.floor(idx(k)/12)).slice(2);
const todayD=()=>{const d=new Date(Date.now()+7*3600e3);return d.toISOString().slice(0,10)};
const now=new Date();const today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const randInt=n=>{const a=new Uint32Array(1),lim=Math.floor(4294967296/n)*n;do crypto.getRandomValues(a);while(a[0]>=lim);return a[0]%n};
const num=v=>{const n=parseInt(String(v).replace(/[^\d]/g,''),10);return isNaN(n)?0:n};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
const merge=(a,b)=>{if(!isObj(b))return b==null?a:b;const o=isObj(a)?{...a}:{};for(const k in b)o[k]=merge(o[k],b[k]);return o};
const ls={get(k,d){try{const v=localStorage.getItem('arisan.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('arisan.'+k,JSON.stringify(v))}catch(e){}}};
/* kocokan tanpa login: dibuka seterusnya (sama dengan publikBuka() di firestore.rules). Untuk menutup pada waktu tertentu: isi Date.UTC(...) */
const PUBLIK_SAMPAI=Infinity;const publikBuka=()=>Date.now()<PUBLIK_SAMPAI;
/* bulan k terkunci mulai tanggal 10 bulan berikutnya pukul 00.00 WIB; setelah itu hanya pemilik yang bisa mengubah (sama dengan terkunci() di firestore.rules) */
const kunciDari=k=>{const i=idx(k)+1;return Date.UTC(Math.floor(i/12),i%12,10)-7*3600e3};
const terkunci=k=>!S.owner&&Date.now()>=kunciDari(k);
const roM=k=>!S.canWrite||terkunci(k);
const DEF={nama:'Arisan 2026',iuran:100000,hadiah:1980000,perBulan:4,konsumsi:10000,mulai:today,tuanRumah:true,modeTR:'pilih',kasPersen:10};

const S={noteId:null,trEdit:null,cfg:null,peserta:null,bulan:{},exists:{},db:null,mem:false,canWrite:false,user:null,peran:null,admin:false,pengurus:[],loaded:{cfg:false,ps:false,bl:false,kc:false,info:false},braw:{},kocok:{},info:null,publik:false,owner:false,
  M:null,view:'kocokan',absent:{},drawn:null,busy:false,sound:ls.get('sound',true),onlyPaid:ls.get('onlyPaid',false),iF:'all',pF:'all',editId:null};
const Q={};
const cfg=()=>({...DEF,...(S.cfg||{})});
const pathOf=k=>'bulan/'+k;
/* hasil kocokan (pemenang, jumlah, tempat, catatan sah/batal) disimpan di kocokan/{bulan} yang boleh dibaca tanpa login; iuran & kas tetap di bulan/{bulan} */
const KF=['menang','jumlah','tempat','sah','batal'];
function saveMonth(k,patch,replace){const kp={},bp={};for(const f in patch)(KF.includes(f)?kp:bp)[f]=patch[f];
  if(replace){save('kocokan/'+k,kp,true);save(pathOf(k),bp,true);return}
  if(Object.keys(kp).length)save('kocokan/'+k,kp);if(Object.keys(bp).length)save(pathOf(k),bp)}
function compose(){const o={};for(const k in S.braw)o[k]={...S.braw[k]};
  for(const k in S.kocok){const d=o[k]||(o[k]={});for(const f of KF)if(S.kocok[k][f]!==undefined)d[f]=S.kocok[k][f]}S.bulan=o}
const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':JSON.stringify(v);
const tsMs=t=>!t?0:typeof t.toMillis==='function'?t.toMillis():typeof t.seconds==='number'?t.seconds*1000:0;
const jam=t=>{const ms=tsMs(t);if(!ms)return'';const d=new Date(ms),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');return(k===today?'':d.getDate()+' '+BLN[d.getMonth()].slice(0,3)+' ')+'pukul '+String(d.getHours()).padStart(2,'0')+'.'+String(d.getMinutes()).padStart(2,'0')};
const mon=k=>{const q=Q[pathOf(k)];let d=S.bulan[k]||{};if(q){d=merge(d,q.inflight);d=q.replace?q.patch:merge(d,q.patch)}return d||{}};
const plist=()=>S.peserta||[];
/* peserta disimpan per orang di arisan/peserta.p {id:{nama,aktif,mulai,keluar?}} supaya dua HP tidak saling menimpa; list[] = format lama */
function pesertaFrom(d){const m=new Map();for(const p of(d&&d.list)||[])m.set(p.id,p);
  for(const[id,v]of Object.entries((d&&d.p)||{}))if(v&&v.nama)m.set(id,{...v,id});return[...m.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)}
const newId=pre=>pre+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2600)}
function note(t){const e=$('#note');e.hidden=!t;e.textContent=t||''}

/* ---- penyimpanan: satu tulis per dokumen, digabung bila beruntun ---- */
function save(path,patch,replace){
  if(!S.canWrite||!S.db){toast('Belum masuk — perubahan tidak disimpan');return}
  const mk=/^(bulan|kocokan)\/(\d{4}-\d{2})$/.exec(path);if(mk&&terkunci(mk[2])){toast(lab(mk[2])+' sudah terkunci. Hanya pemilik yang bisa mengubahnya.');render();return}
  S.db.doc(path).set(patch,!replace).catch(e=>{const c=e&&e.code;
    toast(c==='permission-denied'?'Tidak punya izin menyimpan. Pastikan akun Anda terdaftar sebagai pengurus.':'Gagal menyimpan ('+(c||'galat')+'). Coba lagi.')});
  render();
}
function applyMem(path,patch){
  if(path==='arisan/pengaturan')S.cfg=merge(S.cfg||{},patch);
  else if(path==='arisan/peserta')S.peserta=pesertaFrom(patch);
  else{const k=path.split('/')[1];S.bulan[k]=merge(S.bulan[k]||{},patch)}
}

/* ---- turunan ---- */
function months(){const c=cfg();let end=Math.max(idx(today),...Object.keys(S.bulan).map(idx),idx(c.mulai));const o=[];for(let i=idx(c.mulai);i<=end+1;i++)o.push(key(i));return o}
function owes(p,k){const c=cfg();if(!p.aktif&&!p.keluar)return false;const i=idx(k);return i>=idx(p.mulai||c.mulai)&&i>=idx(c.mulai)&&(!p.keluar||i<=idx(p.keluar))}
function paidIn(k,id){const b=(mon(k).bayar||{})[id];return b?Math.max(0,b.c||0)+Math.max(0,b.t||0):0}
function saldo(upto){const c=cfg(),ms=months().filter(k=>idx(k)<=idx(upto)),o={};for(const p of plist()){let s=0;for(const k of ms){s+=paidIn(k,p.id);if(owes(p,k))s-=c.iuran}o[p.id]=s}return o}
function wins(){const o={};for(const k of months())(mon(k).menang||[]).forEach((id,i)=>{if(!o[id])o[id]={k,no:i+1}});return o}
function sorted(){return plist().slice().sort((a,b)=>a.nama.localeCompare(b.nama,'id'))}
const byId=id=>plist().find(p=>p.id===id);
function linesOf(k){const m=mon(k);
  if(m.pengeluaran)return Object.entries(m.pengeluaran).filter(([,v])=>v&&v.k!==undefined).sort((a,b)=>(a[1].u||0)-(b[1].u||0)||(a[0]<b[0]?-1:1)).map(([id,v])=>({id,k:v.k,j:+v.j||0}));
  return(m.keluar||defLines(k)).map((l,i)=>({id:(m.keluar?'k':'d')+i,k:l.k,j:+l.j||0}))}
function kas(k){const c=cfg(),m=mon(k),masuk=Object.values(m.bayar||{}).reduce((s,b)=>s+Math.max(0,b.c||0)+Math.max(0,b.t||0),0),hadiah=(m.menang||[]).length*c.hadiah;
  const lines=linesOf(k);const lain=lines.reduce((s,l)=>s+(+l.j||0),0);return{masuk,hadiah,lain,sisa:masuk-hadiah-lain,lines}}
function defLines(k){const c=cfg(),n=plist().filter(p=>owes(p,k)).length;return n&&c.konsumsi?[{k:'Konsumsi '+fmt.format(c.konsumsi)+' × '+n,j:c.konsumsi*n}]:[]}
function eligible(){const k=S.M,w=wins(),sal=onlyPaid()?saldo(k):{},ab=S.absent[k]||new Set();
  return sorted().filter(p=>p.aktif&&!w[p.id]&&!ab.has(p.id)&&(!onlyPaid()||sal[p.id]>=0))}
const onlyPaid=()=>S.onlyPaid&&!S.publik;
const nextK=k=>key(idx(k)+1);
function quota(k){const m=mon(k),n=(m.menang||[]).length;if(typeof m.jumlah==='number')return Math.max(m.jumlah,n);if(idx(k)<idx(today)&&n)return n;return cfg().perBulan}
const hostOf=k=>(mon(k).menang||[])[0];
function tempatOf(k){const m=mon(k),h=cfg().tuanRumah&&hostOf(k)&&byId(hostOf(k));return m.tempat||(h?'Rumah '+h.nama:'')}
/* sasaran kocokan berikutnya: nama pertama yang keluar = tuan rumah (Arisan 1) bulan depan, lalu sisa pemenang bulan ini */
function target(k){const n=(mon(k).menang||[]).length,q=quota(k),nk=nextK(k),pool=eligible().length;
  const c=cfg();
  if(c.tuanRumah&&c.modeTR==='kocok'&&!(mon(nk).menang||[]).length&&pool>Math.max(0,q-n))return{k:nk,no:1,host:true};
  if(c.tuanRumah&&c.modeTR!=='kocok'&&n===0)return{k,no:1,host:false,needHost:true};
  return n<q?{k,no:n+1,host:false}:null}

/* ---- tampilan ---- */
let raf=0;function render(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})}
function busyIn(el){const a=document.activeElement;return el.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)}
function setHTML(el,h){if(busyIn(el)){el.dataset.stale=1;return}el.innerHTML=h;delete el.dataset.stale}
document.addEventListener('focusout',e=>{setTimeout(()=>{if(document.querySelector('[data-stale]'))render()},0)});

function draw(){
  const c=cfg(),ms=months();
  if(!S.M||!ms.includes(S.M))S.M=ms.includes(today)?today:ms[ms.length-1];
  const ps=plist(),aktif=ps.filter(p=>p.aktif).length;
  $('#tNama').textContent=c.nama;document.title=c.nama;
  $('#tSub').textContent=!S.loaded.ps?'Memuat data…':S.publik?`${aktif} peserta · ${c.perBulan} pemenang per bulan · kocokan tanpa login`:`${aktif} peserta · iuran ${rp(c.iuran)} · ${c.perBulan} pemenang per bulan`;
  const pn=$('#pendNote'),pd=S.canWrite&&Object.values(PEND).some(Boolean);pn.hidden=!pd;if(pd)pn.textContent='Ada perubahan yang belum terkirim ke server. Sudah tersimpan di HP ini dan terkirim otomatis begitu tersambung.';
  const lk=S.canWrite&&terkunci(S.M),ln=$('#lockNote');ln.hidden=!lk;if(lk)ln.textContent=lab(S.M)+' sudah terkunci sejak '+new Date(kunciDari(S.M)).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'})+'. Hanya pemilik yang bisa mengubahnya.';
  $('#login').hidden=!S.publik;$('#out').hidden=S.publik;$('#who').textContent=S.publik?'':(S.user&&S.user.email)||'';
  const sel=$('#mSel');const opts=ms.map(k=>`<option value="${k}">${lab(k)}</option>`).join('');if(sel.dataset.o!==opts){sel.innerHTML=opts;sel.dataset.o=opts}sel.value=S.M;
  $('#mPrev').disabled=S.M===ms[0];$('#mNext').disabled=S.M===ms[ms.length-1];
  for(const b of document.querySelectorAll('#tabs button'))b.setAttribute('aria-selected',b.dataset.tab===S.view);
  for(const v of document.querySelectorAll('.view'))v.hidden=v.id!=='v-'+S.view;
  ({kocokan:drawKocok,iuran:drawIuran,kas:drawKas,peserta:drawPeserta,atur:drawAtur})[S.view]();
}

/* gelas */
let slipN=-1;
function drawSlips(n){const show=Math.min(n,30);if(show===slipN)return;slipN=show;let h='',seed=7;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const cols=['#ffffff','#ffd6de','#ffe7a3','#cfe5ff','#d2f4dc'];
  for(let i=0;i<show;i++){const row=Math.floor(i/5),y=314-row*15-r()*6,w=78+row*3,x=150+(r()*2-1)*w*.8;
    h+=`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(r()*70-35).toFixed(0)})"><g class="sj" style="--d:${(.12+r()*.14).toFixed(2)}s"><use href="#slipShape" fill="${cols[i%5]}"/></g></g>`}
  $('#slips').innerHTML=h}

function drawKocok(){
  const c=cfg(),k=S.M,m=mon(k),menang=m.menang||[],q=quota(k),pool=eligible(),w=wins(),nk=nextK(k),tg=target(k),ro=S.publik?!(publikBuka()&&(k===today||k===nextK(today))):roM(k),host=c.tuanRumah,live=(S.canWrite&&!terkunci(tg?tg.k:k))||(S.publik&&publikBuka()&&!!tg&&tg.k===today),sah=m.sah||{};
  drawSlips(pool.length);
  $('#kTitle').textContent='Kocokan '+lab(k);
  const tp=tempatOf(k);
  $('#kSub').textContent=(tp?tp+' · ':'')+`${pool.length} nama di gelas · ${menang.length} dari ${q} pemenang sudah keluar`;
  const pap=$('#paper'),tl=t=>t.host?'tuan rumah '+lab(t.k)+' (Arisan 1 bulan itu)':'Arisan ke-'+t.no+' '+lab(t.k);
  if(!S.busy){
    if(S.drawn&&S.tgt){const p=byId(S.drawn);$('#pK').textContent='Keluar untuk '+tl(S.tgt);$('#pName').textContent=p?p.nama:'—';pap.className='paper'}
    else if(tg&&tg.needHost){pap.className='paper idle';$('#pK').textContent='Tentukan dulu tuan rumah '+lab(k);$('#pName').textContent=ro?'Menunggu pengurus menentukan':'Pilih nama di baris Arisan 1'}
    else{pap.className='paper idle';$('#pK').textContent=tg?'Berikutnya: '+tl(tg):'Kocokan bulan ini lengkap';
      $('#pName').textContent=!plist().length?'Belum ada peserta':!tg?'Semua pemenang sudah keluar':pool.length?'Tekan tombol Kocok':'Gelas kosong'}}
  $('#kActs').innerHTML=S.drawn&&!S.busy
    ?`<button class="kocok" data-k="ok">${S.tgt.host?'Sahkan jadi tuan rumah '+BLN[idx(S.tgt.k)%12]:'Sahkan jadi Arisan ke-'+S.tgt.no}</button><button class="btn" data-k="back">Masukkan lagi ke gelas</button>`
    :`<button class="kocok" data-k="go" ${S.busy||!tg||tg.needHost||!pool.length||!live?'disabled':''}>${S.busy?'Mengocok…':'Kocok!'}</button>${S.publik?`<span class="sub">${k===today?'Tanpa login · pemenang yang disahkan langsung tercatat beserta jamnya':'Tanpa login, kocok hanya bisa untuk bulan berjalan ('+lab(today)+')'}</span>`:ro?'<span class="sub">Mode lihat saja</span>':''}`;
  $('#qN').textContent=q;$('#qMinus').disabled=ro||S.busy||q<=Math.max(1,menang.length);$('#qPlus').disabled=ro||S.busy||q>=12;
  const pilih=host&&c.modeTR!=='kocok',bebas=sorted().filter(p=>p.aktif&&!w[p.id]);
  const trForm=kk=>`<form class="trf" data-tr="${kk}"><select class="in" name="id" aria-label="Pilih tuan rumah ${esc(lab(kk))}" required><option value="">Pilih nama…</option>${bebas.map(p=>`<option value="${esc(p.id)}">${esc(p.nama)}</option>`).join('')}</select><button class="btn light">Simpan</button><button type="button" class="btn" data-trcancel>Batal</button></form>`;
  let sl='';for(let i=0;i<Math.max(q,menang.length);i++){const id=menang[i],p=id&&byId(id),setHost=!p&&i===0&&pilih&&!ro;
    if(setHost&&S.trEdit===k){sl+=`<li class="empty edit"><span class="k">Arisan 1</span>${trForm(k)}</li>`;continue}
    const sr=p&&sah[id],by=sr?'disahkan '+(jam(sr.t)?jam(sr.t)+' · ':'')+(sr.oleh==='tanpa login'?'tanpa login':S.publik?'oleh pengurus':esc(sr.oleh||''))+(typeof sr.ulang==='number'?' · dikocok '+(sr.ulang+1)+' kali':'')+(sr.ket?' · '+esc(sr.ket):''):'';
    sl+=`<li class="${p?'':'empty'}"><span class="k">Arisan ${i+1}</span><span class="n">${p?esc(p.nama):setHost?'tuan rumah belum ditentukan':'belum dikocok'}${host&&i===0?' <small class="tag">tuan rumah</small>':''}${by?`<span class="by">${by}</span>`:''}</span>${p&&!ro?`<button data-undo="${k}|${i}">batalkan</button>`:setHost?`<button data-trset="${k}">tentukan</button>`:''}</li>`}
  if(host){const nm=mon(nk).menang||[],h=nm[0]&&byId(nm[0]);
    if(!h&&pilih&&!ro&&S.trEdit===nk)sl+=`<li class="next empty edit"><span class="k">${esc(BLN[idx(nk)%12])}</span>${trForm(nk)}</li>`;
    else sl+=`<li class="next ${h?'':'empty'}"><span class="k">${esc(BLN[idx(nk)%12])}</span><span class="n">${h?esc(h.nama):pilih?'belum ditentukan':'keluar di kocokan pertama'} <small class="tag">tuan rumah bulan depan</small></span>${h&&!ro&&nm.length===1?`<button data-undo="${nk}|0">batalkan</button>`:!h&&pilih&&!ro?`<button data-trset="${nk}">tentukan</button>`:''}</li>`}
  setHTML($('#slots'),sl);
  $('#optPaid').checked=onlyPaid();$('#optPaid').closest('label').hidden=S.publik;$('#btnSound').textContent='Suara: '+(S.sound?'nyala':'mati');
  const ab=S.absent[k]||new Set(),cand=sorted().filter(p=>p.aktif&&!w[p.id]),salK=onlyPaid()?saldo(k):{};
  $('#poolT').textContent=`Isi gelas (${pool.length})`;
  $('#chips').innerHTML=cand.map(p=>{const unp=onlyPaid()&&salK[p.id]<0;return `<button class="chip ${ab.has(p.id)||unp?'off':''}" data-id="${esc(p.id)}" aria-pressed="${ab.has(p.id)}">${esc(p.nama)}${unp?' · belum lunas':''}</button>`}).join('')||'<span class="mute">Belum ada nama.</span>';
  const done=months().filter(x=>(mon(x).menang||[]).length).reverse();
  $('#hist').innerHTML=done.map(x=>{const t=tempatOf(x);return `<li><b>${lab(x)}${t?`<br><small>${esc(t)}</small>`:''}</b><ol>${mon(x).menang.map((id,i)=>`<li>${esc(byId(id)?.nama||'?')}${host&&i===0?' <small>(tuan rumah)</small>':''}</li>`).join('')}</ol></li>`}).join('')||'<li class="mute">Belum ada pemenang.</li>';
  const left=sorted().filter(p=>p.aktif&&!w[p.id]).length;
  if(left){const need=Math.ceil((left+menang.length)/c.perBulan);$('#proj').textContent=`${Object.keys(w).length} sudah dapat, ${left} belum. Dengan ${c.perBulan} pemenang per bulan, putaran ini perkiraan selesai ${lab(key(idx(k)+need-1))}.`}
  else $('#proj').textContent=Object.keys(w).length?'Semua peserta aktif sudah dapat arisan — putaran selesai.':'';
}

let AC=null;function ac(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();return AC}catch(e){return null}}
function rattle(ms){const a=S.sound&&ac();if(!a)return;try{for(let i=0;i<ms/85;i++){const t=a.currentTime+i*.085+Math.random()*.03,len=Math.floor(a.sampleRate*.035),b=a.createBuffer(1,len,a.sampleRate),d=b.getChannelData(0);
  for(let j=0;j<len;j++)d[j]=(Math.random()*2-1)*Math.pow(1-j/len,3);const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=1500+Math.random()*1800;g.gain.value=.45;s.connect(f).connect(g).connect(a.destination);s.start(t)}}catch(e){}}
function ding(){const a=S.sound&&ac();if(!a)return;try{[659,880,1319].forEach((fr,i)=>{const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+i*.12;o.type='triangle';o.frequency.value=fr;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.28,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.6);o.connect(g).connect(a.destination);o.start(t);o.stop(t+.65)})}catch(e){}}

async function kocok(){
  const pool=eligible(),tg=target(S.M);if(S.busy||!pool.length||!tg||tg.needHost)return;
  S.busy=true;S.drawn=null;S.tgt=tg;ac();draw();
  const ms=reduce?300:2600,jar=$('#jar'),pap=$('#paper');pap.className='paper roll';$('#pK').textContent='Mengocok…';
  jar.classList.add('shake');rattle(ms);
  const t0=Date.now();while(Date.now()-t0<ms){$('#pName').textContent=pool[randInt(pool.length)].nama;await wait(90)}
  jar.classList.remove('shake');
  const pick=pool[randInt(pool.length)];
  if(!reduce){const f=$('#fly');f.classList.remove('go');void f.getBBox();f.classList.add('go');await wait(650)}
  S.drawn=pick.id;S.busy=false;ding();draw();$('#paper').classList.add('show');
}
$('#kActs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.k;
  if(a==='go')kocok();
  else if(a==='back'){const kk=ukey(S.tgt);ls.set(kk,(ls.get(kk,0)||0)+1);S.drawn=null;render()}
  else if(a==='ok'){const t=S.tgt,id=S.drawn,arr=[...(mon(t.k).menang||[])];if(!arr.includes(id))arr.push(id);const p=byId(id);S.drawn=null;
    const uk=ukey(t),rec={t:B.db.ts(),oleh:S.publik?'tanpa login':S.user.email,ulang:ls.get(uk,0)||0};ls.set(uk,0);
    if(S.publik){B.db.doc('kocokan/'+t.k).set({menang:arr,sah:{[id]:rec}},true).catch(e=>toast(e&&e.code==='permission-denied'?'Gagal mengesahkan: hasil kocokan sudah berubah atau bulan ini sudah lengkap. Coba lagi.':'Gagal mengesahkan ('+(e&&e.code||'galat')+'). Coba lagi.'));render()}
    else saveMonth(t.k,{menang:arr,sah:{[id]:rec}});
    toast((p?p.nama:'Pemenang')+(t.host?' jadi tuan rumah '+lab(t.k)+' (Arisan 1)':' disahkan jadi Arisan ke-'+arr.length))}});
const ukey=t=>'ulang.'+(t?t.k+'.'+t.no:'');
/* simpan hasil kocokan: pengurus lewat saveMonth; tanpa login langsung ke kocokan/{bulan} (dibatasi aturan) */
const who=()=>S.publik?'tanpa login':S.user.email;
function saveK(k,patch){if(!S.publik){saveMonth(k,patch);return}
  B.db.doc('kocokan/'+k).set(patch,true).catch(e=>toast(e&&e.code==='permission-denied'?'Gagal menyimpan: data kocokan sudah berubah atau bulan ini tidak bisa diubah tanpa login.':'Gagal menyimpan ('+(e&&e.code||'galat')+'). Coba lagi.'));render()}
function setQ(d){const k=S.M,n=(mon(k).menang||[]).length,v=Math.min(12,Math.max(1,n,quota(k)+d));saveK(k,{jumlah:v});toast(`Pemenang ${lab(k)}: ${v} orang`)}
$('#qMinus').addEventListener('click',()=>setQ(-1));$('#qPlus').addEventListener('click',()=>setQ(1));
let armed=null;
function confirmTap(b,id,txt){if(armed===id){armed=null;return true}armed=id;b.textContent=txt||'yakin? ketuk lagi';setTimeout(()=>{if(armed===id){armed=null;render()}},4000);return false}
$('#slots').addEventListener('submit',e=>{e.preventDefault();const f=e.target,kk=f.dataset.tr,id=f.id.value;if(!id)return;const arr=[...(mon(kk).menang||[])];
  if(arr.length){toast('Arisan 1 '+lab(kk)+' sudah terisi');S.trEdit=null;render();return}S.trEdit=null;document.activeElement?.blur();saveK(kk,{menang:[id],sah:{[id]:{t:B.db.ts(),oleh:who()}}});toast((byId(id)?.nama||'Peserta')+' jadi tuan rumah '+lab(kk)+' (Arisan 1)')});
$('#slots').addEventListener('click',e=>{const t=e.target.closest('[data-trset]');if(t){S.trEdit=t.dataset.trset;drawKocok();setTimeout(()=>document.querySelector('#slots .trf select')?.focus(),30);return}
  if(e.target.closest('[data-trcancel]')){S.trEdit=null;document.activeElement?.blur();drawKocok();return}
  const b=e.target.closest('[data-undo]');if(!b)return;const[k,i]=b.dataset.undo.split('|');
  if(!confirmTap(b,'undo'+b.dataset.undo))return;const arr=[...(mon(k).menang||[])],gone=arr.splice(+i,1)[0];if(!gone)return;saveK(k,{menang:arr,batal:{[gone]:{t:B.db.ts(),oleh:who()}},sah:{[gone]:B.db.del()}});toast('Dibatalkan, nama kembali ke gelas')});
$('#chips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b||S.busy)return;const set=S.absent[S.M]||(S.absent[S.M]=new Set());
  set.has(b.dataset.id)?set.delete(b.dataset.id):set.add(b.dataset.id);render()});
$('#optPaid').addEventListener('change',e=>{S.onlyPaid=e.target.checked;ls.set('onlyPaid',S.onlyPaid);render()});
$('#btnSound').addEventListener('click',()=>{S.sound=!S.sound;ls.set('sound',S.sound);render()});
$('#btnFull').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#stage').requestFullscreen()}catch(e){toast('Layar penuh tidak tersedia di sini')}});

/* iuran */
function statusOf(s,paidNow){if(s<0)return['bad',!paidNow&&-s===cfg().iuran?'Belum bayar':'Kurang '+rp(-s)];if(s>0)return['ok','Lunas · lebih '+rp(s)+' (titipan)'];return['ok',paidNow?'Lunas':'Lunas dari titipan']}
function drawIuran(){
  const c=cfg(),k=S.M,m=mon(k),bay=m.bayar||{},sal=saldo(k),q=$('#iSearch').value.trim().toUpperCase();
  const rows=sorted().filter(p=>owes(p,k)||bay[p.id]);
  let cash=0,tf=0,bad=[];for(const p of rows){const b=bay[p.id]||{};cash+=b.c||0;tf+=b.t||0;if(sal[p.id]<0)bad.push(p)}
  const target=rows.filter(p=>owes(p,k)).length*c.iuran,got=cash+tf;
  $('#iTitle').textContent='Iuran '+lab(k);
  $('#iSum').innerHTML=`<div><b>${rp(got)}</b><span>terkumpul dari ${rp(target)}</span><div class="meter"><i style="width:${target?Math.min(100,got/target*100).toFixed(1):0}%"></i></div></div>
    <div><b>${rp(cash)}</b><span>cash</span></div><div><b>${rp(tf)}</b><span>transfer</span></div><div><b>${bad.length} orang</b><span>belum lunas</span></div>`;
  const ro=roM(k);let i=0;
  const list=rows.filter(p=>(!q||p.nama.includes(q))&&(S.iF==='all'||(S.iF==='bad'?sal[p.id]<0:sal[p.id]>=0)));
  setHTML($('#iList'),list.map(p=>{const b=bay[p.id]||{},paid=(b.c||0)+(b.t||0),[cl,tx]=statusOf(sal[p.id],paid);i++;
    return `<div class="row" data-id="${esc(p.id)}"><div class="who"><span class="no">${i}</span><div><b>${esc(p.nama)}</b><span class="st ${cl}">${tx}</span>${b.n?` <small>· ${esc(b.n)}</small>`:''}</div></div>
    <div class="pay">${ro?`<span class="st">${paid?rp(paid)+(b.c?' cash':' transfer'):'—'}</span>`:`<button class="pm ${b.c?'on':''}" data-a="c" aria-pressed="${!!b.c}">Cash</button><button class="pm ${b.t?'on':''}" data-a="t" aria-pressed="${!!b.t}">TF</button>
    ${paid?`<div class="amt"><button data-a="m" aria-label="Kurangi">−</button><span>${rp(paid)}</span><button data-a="p" aria-label="Tambah">+</button></div>`:''}<button class="pm nb" data-a="n" aria-label="Catatan pembayaran"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg><span>Catatan</span></button>`}</div>
    ${S.noteId===p.id?`<form class="nf" data-note="${esc(p.id)}"><input class="in" name="n" value="${esc(b.n||'')}" placeholder="mis. titipan Desember, transfer ke Bu Muji" aria-label="Catatan pembayaran ${esc(p.nama)}"><button class="btn pri">Simpan</button><button type="button" class="btn" data-ncancel>Batal</button></form>`:''}</div>`}).join('')||'<p class="mute">Tidak ada peserta yang cocok.</p>');
}
$('#iList').addEventListener('click',e=>{if(e.target.closest('[data-ncancel]')){S.noteId=null;document.activeElement?.blur();drawIuran();return}
  const b=e.target.closest('button[data-a]');if(!b)return;const id=b.closest('.row').dataset.id,c=cfg(),k=S.M;
  if(b.dataset.a==='n'){S.noteId=S.noteId===id?null:id;drawIuran();setTimeout(()=>document.querySelector('#iList .nf input')?.focus(),30);return}
  const cur=(mon(k).bayar||{})[id]||{},x={c:Math.max(0,cur.c||0),t:Math.max(0,cur.t||0)},a=b.dataset.a,I=c.iuran,inc=B.db.inc;let pt;
  if(a==='c')pt=x.c?{c:0}:{c:x.t||I,t:0};else if(a==='t')pt=x.t?{t:0}:{t:x.c||I,c:0};
  else if(a==='p')pt=x.c?{c:inc(I)}:x.t?{t:inc(I)}:{c:I};
  else if(a==='m')pt=x.c?(x.c>I?{c:inc(-I)}:{c:0}):(x.t>I?{t:inc(-I)}:{t:0});
  saveMonth(k,{bayar:{[id]:pt}})});
$('#iList').addEventListener('submit',e=>{e.preventDefault();const f=e.target,id=f.dataset.note,v=f.n.value.trim();S.noteId=null;document.activeElement?.blur();
  saveMonth(S.M,{bayar:{[id]:{n:v}}});toast(v?'Catatan disimpan':'Catatan dihapus')});
$('#iSearch').addEventListener('input',()=>drawIuran());
$('#iFilter').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.iF=b.dataset.f;for(const x of e.currentTarget.children)x.setAttribute('aria-pressed',x===b);drawIuran()});
$('#iCopy').addEventListener('click',async()=>{const k=S.M,sal=saldo(k),l=sorted().filter(p=>(owes(p,k)||(mon(k).bayar||{})[p.id])&&sal[p.id]<0);
  const t=`${cfg().nama} — belum lunas s.d. ${lab(k)}:\n`+(l.map((p,i)=>`${i+1}. ${p.nama} (kurang ${rp(-sal[p.id])})`).join('\n')||'Semua sudah lunas.');
  copyText(t,'Daftar disalin — tinggal tempel di grup WhatsApp')});
async function copyText(t,ok){try{await navigator.clipboard.writeText(t);toast(ok)}catch(e){const ta=document.createElement('textarea');ta.value=t;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();let r=false;try{r=document.execCommand('copy')}catch(_){}ta.remove();toast(r?ok:'Gagal menyalin di tampilan ini')}}

/* kas */
function drawKas(){
  const c=cfg(),pk=(+c.kasPersen||0)/100,ms=months().filter(k=>idx(k)<=Math.max(idx(today),idx(S.M))),k=S.M;let run=0,kc=0,tot={masuk:0,hadiah:0,lain:0,kas:0},sel=null;
  const rows=ms.map(x=>{const r=kas(x),kx=Math.round(r.masuk*pk);run+=r.sisa;kc+=kx;tot.masuk+=r.masuk;tot.hadiah+=r.hadiah;tot.lain+=r.lain;tot.kas+=kx;if(x===k)sel={...r,run,kc};
    return `<tr data-k="${x}" class="${x===k?'sel':''}"><td>${lab(x)}</td><td class="num" data-l="Masuk">${rp(r.masuk)}</td><td class="num" data-l="Hadiah">${rp(r.hadiah)}</td><td class="num" data-l="Konsumsi & lain">${rp(r.lain)}</td><td class="num" data-l="Sisa">${rp(r.sisa)}</td><td class="num" data-l="Kas ${fmt.format(c.kasPersen||0)}%">${rp(kx)}</td><td class="num hi" data-l="Saldo bendahara">${rp(run)}</td></tr>`}).join('');
  $('#kasTbl').innerHTML=`<thead><tr><th>Bulan</th><th class="num">Masuk</th><th class="num">Hadiah</th><th class="num">Konsumsi &amp; lain</th><th class="num">Sisa</th><th class="num">Kas ${fmt.format(c.kasPersen||0)}%</th><th class="num">Saldo bendahara</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td>Total</td><td class="num" data-l="Masuk">${rp(tot.masuk)}</td><td class="num" data-l="Hadiah">${rp(tot.hadiah)}</td><td class="num" data-l="Konsumsi & lain">${rp(tot.lain)}</td><td class="num" data-l="Sisa">${rp(tot.masuk-tot.hadiah-tot.lain)}</td><td class="num" data-l="Kas ${fmt.format(c.kasPersen||0)}%">${rp(tot.kas)}</td><td></td></tr></tfoot>`;
  if(!sel){const r=kas(k);sel={...r,run,kc}}
  $('#kasTitle').textContent='Kas arisan s.d. '+lab(k);
  $('#kasBig').innerHTML=`<div class="kb main"><small>Saldo di bendahara</small><b>${rp(sel.run)}</b><span>kas + sisa iuran atau iuran lebih</span></div>
    <div class="kb"><small>Kas ${fmt.format(c.kasPersen||0)}% dari pemasukan</small><b>${rp(sel.kc)}</b></div>
    <div class="kb"><small>Sisa / lebih iuran</small><b>${rp(sel.run-sel.kc)}</b></div>
    <div class="kb"><small>Sisa bulan ${esc(lab(k))}</small><b class="${sel.sisa<0?'neg':'pos'}">${sel.sisa<0?'−':'+'}${rp(Math.abs(sel.sisa))}</b></div>`;
  const m=mon(k),n=(m.menang||[]).length;
  $('#kdTitle').textContent='Pengeluaran '+lab(k);
  $('#kdHadiah').innerHTML=`<span>Hadiah ${n} pemenang × ${rp(c.hadiah)}</span><b class="num">${rp(n*c.hadiah)}</b>`;
  const ro=roM(S.M);
  setHTML($('#kdLines'),sel.lines.map((l,i)=>`<div class="line" data-id="${esc(l.id)}"><input class="in" data-f="k" value="${esc(l.k)}" aria-label="Keterangan" ${ro?'disabled':''}><input class="in num" data-f="j" inputmode="numeric" value="${fmt.format(+l.j||0)}" aria-label="Jumlah" ${ro?'disabled':''}>${ro?'':`<button class="x" data-del="${esc(l.id)}" aria-label="Hapus baris">×</button>`}</div>`).join('')+(m.pengeluaran||m.keluar?'':'<p class="mute">Baris konsumsi di atas otomatis (konsumsi per orang × peserta). Ubah bila berbeda.</p>'));
  $('#kdAdd').disabled=ro;
  const hh=c.tuanRumah&&hostOf(k)&&byId(hostOf(k));$('#kdTempat').placeholder=hh?'Otomatis: Rumah '+hh.nama+' (Arisan 1)':'Otomatis dari Arisan 1, atau ketik sendiri';
  for(const[id,f]of[['#kdTempat','tempat'],['#kdCatatan','catatan']]){const el=$(id);el.disabled=ro;if(document.activeElement!==el)el.value=m[f]||''}
}
/* bila bulan belum punya daftar per baris, salin baris yang tampil (otomatis/format lama) dulu, lalu ubah satu baris saja */
function lineBase(k){const m=mon(k);if(m.pengeluaran)return{pengeluaran:{}};const o={};linesOf(k).forEach((l,i)=>o[l.id]={k:l.k,j:l.j,u:i});const p={pengeluaran:o};if(m.keluar)p.keluar=B.db.del();return p}
$('#kasTbl').addEventListener('click',e=>{const r=e.target.closest('tr[data-k]');if(r){S.M=r.dataset.k;render()}});
$('#kdLines').addEventListener('change',e=>{const ln=e.target.closest('.line');if(!ln)return;const id=ln.dataset.id,f=e.target.dataset.f,v=f==='j'?num(e.target.value):e.target.value.trim(),p=lineBase(S.M);
  p.pengeluaran[id]={...(p.pengeluaran[id]||{}),[f]:v};saveMonth(S.M,p)});
$('#kdLines').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(!b)return;const id=b.dataset.del,p=lineBase(S.M);
  if(p.keluar||!mon(S.M).pengeluaran)delete p.pengeluaran[id];else p.pengeluaran[id]=B.db.del();saveMonth(S.M,p)});
$('#kdAdd').addEventListener('click',()=>{const p=lineBase(S.M);p.pengeluaran[newId('l')]={k:'Pengeluaran lain',j:0,u:Date.now()};saveMonth(S.M,p);setTimeout(()=>{const x=document.querySelectorAll('#kdLines .line input[data-f=k]');x[x.length-1]?.select()},120)});
$('#kdTempat').addEventListener('change',e=>saveMonth(S.M,{tempat:e.target.value.trim()}));
$('#kdCatatan').addEventListener('change',e=>saveMonth(S.M,{catatan:e.target.value.trim()}));

/* peserta */
function drawPeserta(){
  const k=S.M,w=wins(),sal=saldo(k),q=$('#pSearch').value.trim().toUpperCase(),all=sorted(),akt=all.filter(p=>p.aktif);
  const sud=akt.filter(p=>w[p.id]).length;
  $('#pSum').innerHTML=`<div><b>${akt.length}</b><span>peserta aktif</span></div><div><b>${sud}</b><span>sudah dapat arisan</span></div><div><b>${akt.length-sud}</b><span>belum dapat</span></div><div><b>${akt.filter(p=>sal[p.id]<0).length}</b><span>belum lunas s.d. ${esc(sLab(k))}</span></div>`;
  const f=S.pF,list=all.filter(p=>(!q||p.nama.includes(q))&&(f==='all'?p.aktif:f==='non'?!p.aktif:f==='sudah'?p.aktif&&w[p.id]:p.aktif&&!w[p.id]));
  const ro=!S.canWrite;
  setHTML($('#pTbl'),list.map((p,i)=>{
    if(S.editId===p.id)return `<form class="grid2 row" data-edit="${esc(p.id)}"><label class="f">Nama<input class="in" name="nama" value="${esc(p.nama)}" required></label>
      <label class="f">Mulai wajib iuran<input class="in" type="month" name="mulai" value="${esc(p.mulai||cfg().mulai)}"></label>
      <label class="f" style="display:flex;align-items:center;gap:10px"><input type="checkbox" name="aktif" ${p.aktif?'checked':''} style="width:22px;height:22px"> Aktif (bila dimatikan: keluar setelah ${esc(lab(k))}, riwayat tetap tersimpan)</label>
      <div class="acts"><button class="btn pri">Simpan</button><button class="btn" type="button" data-cancel>Batal</button></div></form>`;
    const [cl,tx]=owes(p,k)||sal[p.id]?statusOf(sal[p.id],paidIn(k,p.id)):['more','—'];const wi=w[p.id];
    return `<div class="row"><div class="who"><span class="no">${i+1}</span><div><b>${esc(p.nama)}${p.aktif?'':' <small>(nonaktif)</small>'}</b><span class="st ${wi?'more':''}">${wi?`Dapat ${esc(lab(wi.k))} · Arisan ke-${wi.no}`:'Belum dapat'}</span> · <span class="st ${cl}">${tx}</span></div></div>
      <div class="pay">${ro?'':`<button class="btn" data-ed="${esc(p.id)}">Ubah</button>`}</div></div>`}).join('')||'<p class="mute">Tidak ada peserta yang cocok.</p>');
  $('#pAdd').disabled=ro;
}
$('#pSearch').addEventListener('input',()=>drawPeserta());
$('#pFilter').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.pF=b.dataset.f;for(const x of e.currentTarget.children)x.setAttribute('aria-pressed',x===b);drawPeserta()});
$('#pTbl').addEventListener('click',e=>{const b=e.target.closest('[data-ed]');if(b){S.editId=b.dataset.ed;drawPeserta();$('#pTbl input[name=nama]')?.focus()}if(e.target.closest('[data-cancel]')){S.editId=null;drawPeserta()}});
$('#pTbl').addEventListener('submit',e=>{e.preventDefault();const f=e.target,id=f.dataset.edit,fd=new FormData(f),nama=String(fd.get('nama')).trim().toUpperCase();if(!nama)return;
  const aktif=!!fd.get('aktif'),p0=byId(id)||{},o={nama,mulai:String(fd.get('mulai')||p0.mulai||cfg().mulai),aktif:!!p0.aktif};
  if(!aktif&&p0.aktif){o.aktif=false;o.keluar=S.M}else if(aktif){o.aktif=true;if(p0.keluar)o.keluar=B.db.del()}else if(p0.keluar)o.keluar=p0.keluar;
  S.editId=null;document.activeElement?.blur();save('arisan/peserta',{p:{[id]:o}});toast('Data peserta disimpan')});
$('#pAdd').addEventListener('click',()=>{const names=$('#pNew').value.split('\n').map(s=>s.trim().replace(/\s+/g,' ').toUpperCase()).filter(Boolean);if(!names.length)return;
  const cur=plist(),have=new Set(cur.map(p=>p.nama));
  const add={};for(const nama of names.filter(x=>!have.has(x)))add[newId('p')]={nama,aktif:true,mulai:S.M};const na=Object.keys(add).length;
  if(!na){toast('Nama-nama itu sudah terdaftar');return}$('#pNew').value='';save('arisan/peserta',{p:add});toast(na+' peserta ditambahkan');return;toast(add.length+' peserta ditambahkan')});

/* atur */
function drawAtur(){drawPengurus();const c=cfg(),f=$('#cfgForm');for(const n of['nama','mulai','iuran','hadiah','perBulan','konsumsi','kasPersen']){const el=f.elements[n];if(document.activeElement!==el)el.value=typeof c[n]==='number'&&n!=='perBulan'&&n!=='kasPersen'?fmt.format(c[n]):(c[n]??'');el.disabled=!S.owner}f.elements.modeTR.value=c.tuanRumah===false?'off':(c.modeTR==='kocok'?'kocok':'pilih');f.elements.modeTR.disabled=!S.owner;f.querySelector('button[type=submit]').hidden=!S.owner;$('#cfgOwnerOnly').hidden=S.owner;$('#restoreWrap').hidden=!S.owner;$('#bkWrap').hidden=!S.owner;const bd=$('#bkDate');if(!bd.value)bd.value=todayD()}
$('#cfgForm').addEventListener('submit',e=>{e.preventDefault();if(!S.owner){toast('Hanya pemilik yang bisa mengubah pengaturan');return}const f=e.target.elements,o={nama:f.nama.value.trim()||'Arisan',mulai:f.mulai.value||cfg().mulai,iuran:num(f.iuran.value),hadiah:num(f.hadiah.value),perBulan:Math.max(1,num(f.perBulan.value)),konsumsi:num(f.konsumsi.value),kasPersen:Math.min(100,num(f.kasPersen.value)),tuanRumah:f.modeTR.value!=='off',modeTR:f.modeTR.value==='kocok'?'kocok':'pilih'};
  if(!o.iuran){toast('Isi besar iuran');return}document.activeElement?.blur();save('arisan/pengaturan',o);toast('Pengaturan disimpan')});
function offer(filename,data){try{const blob=data instanceof Blob?data:new Blob([data],{type:/\.json$/.test(filename)?'application/json':'application/octet-stream'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);toast('File diunduh: '+filename)}catch(e){toast('Gagal mengunduh file')}}
function loadXLSX(){return window.XLSX?Promise.resolve(window.XLSX):new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=()=>res(window.XLSX);s.onerror=rej;document.head.appendChild(s)})}
$('#dlXlsx').addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='Menyiapkan…';
  try{const X=await loadXLSX(),c=cfg(),ms=months().filter(k=>idx(k)<=Math.max(idx(today),idx(S.M))),last=ms[ms.length-1],sal=saldo(last),w=wins();
    const iur=[['No','Nama',...ms.map(sLab),'Total bayar','Saldo iuran','Dapat arisan']];
    sorted().forEach((p,i)=>{const row=ms.map(k=>paidIn(k,p.id)||'');iur.push([i+1,p.nama+(p.aktif?'':' (nonaktif)'),...row,row.reduce((s,v)=>s+(+v||0),0),sal[p.id],w[p.id]?lab(w[p.id].k)+' ke-'+w[p.id].no:''])});
    const pem=[['Bulan','Arisan ke','Nama','Hadiah']];ms.forEach(k=>(mon(k).menang||[]).forEach((id,i)=>pem.push([lab(k),i+1,byId(id)?.nama||'?',c.hadiah])));
    const kp=(+c.kasPersen||0)/100,kk=[['Bulan','Masuk','Hadiah','Konsumsi & lain','Sisa','Kas '+(c.kasPersen||0)+'%','Saldo bendahara','Rincian pengeluaran','Tempat']];let run=0;
    ms.forEach(k=>{const r=kas(k);run+=r.sisa;kk.push([lab(k),r.masuk,r.hadiah,r.lain,r.sisa,Math.round(r.masuk*kp),run,r.lines.map(l=>l.k+': '+fmt.format(l.j)).join('; '),tempatOf(k)])});
    const wb=X.utils.book_new();X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(iur),'Iuran');X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(pem),'Pemenang');X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(kk),'Kas');
    offer(c.nama+' - rekap '+sLab(last)+'.xlsx',new Blob([X.write(wb,{type:'array',bookType:'xlsx'})]))}
  catch(err){toast('Gagal menyiapkan Excel')}b.disabled=false;b.textContent='Unduh rekap Excel'});
/* template Excel bulan berikutnya, format sama dengan Excel arisan (sheet per bulan: NO., NAMA, CASH, TRANSFER, KEKURANGAN, bulan berikutnya) */
const EXJS='https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js',EXJS_SRI='sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz';
function loadExcelJS(){return window.ExcelJS?Promise.resolve(window.ExcelJS):new Promise((res,rej)=>{const s=document.createElement('script');s.src=EXJS;s.integrity=EXJS_SRI;s.crossOrigin='anonymous';s.onload=()=>res(window.ExcelJS);s.onerror=rej;document.head.appendChild(s)})}
const SINGK=['JAN','FEB','MAR','APR','MEI','JUNI','JULI','AUG','SEPT','OKT','NOV','DES'];
async function dlTemplate(b){const t0=b.textContent;b.disabled=true;b.textContent='Menyiapkan…';
  try{const E=await loadExcelJS(),c=cfg(),k=S.M,nk=nextK(k),nn=nextK(nk),I=c.iuran,sal=saldo(k),ps=sorted().filter(p=>owes(p,nk));
    const RP='_-[$Rp-3809]* #,##0.00_-;\\-[$Rp-3809]* #,##0.00_-;_-[$Rp-3809]* "-"??_-;_-@_-',thin={style:'thin'},bd={top:thin,left:thin,bottom:thin,right:thin},ar={name:'Arial',size:10};
    const wb=new E.Workbook(),ws=wb.addWorksheet(SINGK[idx(nk)%12]);
    ws.columns=[{width:6},{width:22},{width:20.1},{width:18.3},{width:14.3},{width:13.7},{width:30}];
    ['NO.','NAMA','CASH','TRANSFER','KEKURANGAN',BLN[idx(nn)%12].toUpperCase()].forEach((v,i)=>{const x=ws.getRow(1).getCell(i+1);x.value=v;
      x.font={...ar,bold:true,color:{argb:'FFFFFFFF'}};x.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF2E75B6'}};x.border=bd;x.alignment={horizontal:'center'}});
    ps.forEach((p,i)=>{const r=ws.getRow(i+2),s0=sal[p.id]||0,kur=Math.max(0,-s0);
      const a=r.getCell(1);a.value=i+1;a.font=ar;a.border=bd;a.alignment={horizontal:'center'};const n=r.getCell(2);n.value=p.nama;n.font=ar;n.border=bd;
      r.getCell(3).numFmt=RP;r.getCell(4).numFmt=RP;
      if(kur>0){r.getCell(5).value=Math.ceil(kur/I);if(kur%I)r.getCell(7).value='kurang '+rp(kur)}
      if(s0>0)r.getCell(7).value='titipan '+rp(s0)+(s0>=I?', '+BLN[idx(nk)%12].toLowerCase()+' sudah lunas':'');
      const pb=(mon(nk).bayar||{})[p.id];if(pb){if(pb.c>0)r.getCell(3).value=pb.c;if(pb.t>0)r.getCell(4).value=pb.t;if(pb.n)r.getCell(7).value=pb.n}});
    const L=ps.length+8,J=L+1,T=J+2,A0=T+3,win=mon(nk).menang||[],q=quota(nk),K=A0+q,SU=K+1,SA=SU+3,KS=SA+2,set=(a,v,f)=>{const x=ws.getCell(a);x.value=v;if(f)x.numFmt=f};
    set('C'+L,'cash',RP);set('D'+L,'transfer',RP);set('E'+L,'kurang');
    set('B'+J,'JUMLAH');for(const col of'CDEF')set(col+J,{formula:`SUM(${col}2:${col}${L})`},col==='C'||col==='D'?RP:null);
    set('B'+T,'TOTAL');set('C'+T,{formula:`C${J}+D${J}`},RP);set('D'+T,{formula:`((${ps.length}+E${J})*${I})`},RP);
    for(let i=0;i<q;i++){const id=win[i];set('B'+(A0+i),'ARISAN '+(i+1)+' '+(id?(byId(id)?.nama||''):''));set('C'+(A0+i),c.hadiah,RP)}
    set('B'+K,'KONSUMSI');set('C'+K,(+c.konsumsi||0)*ps.length,RP);set('C'+SU,{formula:`SUM(C${A0}:C${K})`},RP);
    set('B'+SA,'SALDO');set('C'+SA,{formula:`C${T}-C${SU}-C${SU+1}-C${SU+2}`},RP);
    set('B'+KS,'KAS');set('C'+KS,{formula:+c.kasPersen===10?`C${T}/10`:`C${T}*${+c.kasPersen||0}/100`},RP);
    const host=win[0]&&byId(win[0]);set('B'+(KS+2),'Bulan '+BLN[idx(nk)%12].toLowerCase()+' di '+(mon(nk).tempat||('rumah '+(host?host.nama:''))));
    const buf=await wb.xlsx.writeBuffer();
    offer(c.nama+' - template '+SINGK[idx(nk)%12]+' '+nk.slice(0,4)+'.xlsx',new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));toast('Template '+lab(nk)+' siap diunduh')}
  catch(err){toast('Gagal menyiapkan template Excel')}b.disabled=false;b.textContent=t0}
for(const id of['#dlTpl','#dlTpl2'])$(id).addEventListener('click',e=>dlTemplate(e.currentTarget));
function backupObj(){const bulan={};for(const k of months()){const m=mon(k);if(Object.keys(m).length)bulan[k]=m}return{versi:1,cfg:cfg(),peserta:plist(),bulan}}
$('#dlJson').addEventListener('click',()=>offer('arisan-cadangan-'+todayD()+'.json',JSON.stringify(backupObj(),null,1)));
$('#bkGet').addEventListener('click',e=>busyBtn(e.currentTarget,async()=>{const d=$('#bkDate').value;if(!d)return;
  try{const s=await B.db.doc('cadangan/'+d).get();if(!s.exists){toast('Tidak ada cadangan untuk '+d);return}const x=s.data();offer('arisan-cadangan-otomatis-'+d+'.json',JSON.stringify(JSON.parse(x.data),null,1))}
  catch(err){toast('Gagal mengambil cadangan ('+(err.code||'galat')+')')}}));
/* cadangan harian otomatis: sekali per hari, saat aplikasi pengurus pertama kali selesai memuat data */
let bkDone=false;
async function autoBackup(){if(bkDone||!S.canWrite||S.publik||!plist().length)return;bkDone=true;const d=todayD();if(ls.get('bk',null)===d)return;
  try{if(S.owner){const s=await B.db.doc('cadangan/'+d).get();if(s.exists){ls.set('bk',d);return}}
    await B.db.doc('cadangan/'+d).set({versi:1,dibuat:B.db.ts(),oleh:S.user.email.toLowerCase(),data:JSON.stringify(backupObj())},false);ls.set('bk',d)}
  catch(e){if(e&&e.code==='permission-denied')ls.set('bk',d)}}
let pend=null;
$('#upJson').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;if(!S.owner){toast('Hanya pemilik yang bisa memulihkan cadangan');return}const box=$('#restoreBox');
  try{const d=JSON.parse(await file.text());if(!d||!Array.isArray(d.peserta)||!isObj(d.bulan))throw 0;pend=d;box.hidden=false;
    box.innerHTML=`<span>Cadangan berisi ${d.peserta.length} peserta dan ${Object.keys(d.bulan).length} bulan. Semua data sekarang akan ditimpa.</span><span class="acts"><button class="btn pri" data-r="ok">Timpa dengan cadangan</button><button class="btn" data-r="no">Batal</button></span>`}
  catch(err){pend=null;box.hidden=true;toast('File cadangan tidak dikenali')}});
$('#restoreBox').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(!b)return;const box=$('#restoreBox');box.hidden=true;
  if(b.dataset.r==='ok'&&pend){const d=pend;if(isObj(d.cfg))save('arisan/pengaturan',d.cfg,true);const pm={};for(const p of d.peserta){const{id,...r}=p;if(id)pm[id]=r}save('arisan/peserta',{p:pm},true);
    for(const k in d.bulan){const m={...d.bulan[k]};if(Array.isArray(m.keluar)){m.pengeluaran=Object.fromEntries(m.keluar.map((l,i)=>['k'+i,{k:l.k,j:+l.j||0,u:i}]));delete m.keluar}d.bulan[k]=m}
    for(const k of months())if(!d.bulan[k]&&S.bulan[k])saveMonth(k,{},true);for(const k in d.bulan)if(/^\d{4}-\d{2}$/.test(k))saveMonth(k,d.bulan[k],true);toast('Data dipulihkan dari cadangan')}pend=null});

/* navigasi */
const TABS=['kocokan','iuran','kas','peserta','atur'];
function route(){const h=location.hash.slice(1);S.view=!S.publik&&TABS.includes(h)?h:'kocokan';render()}
window.addEventListener('hashchange',route);
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b)location.hash=b.dataset.tab});
$('#mSel').addEventListener('change',e=>{if(S.busy){e.target.value=S.M;return}S.M=e.target.value;S.drawn=null;render()});
$('#mPrev').addEventListener('click',()=>{if(S.busy)return;const ms=months(),i=ms.indexOf(S.M);if(i>0){S.M=ms[i-1];S.drawn=null;render()}});
$('#mNext').addEventListener('click',()=>{if(S.busy)return;const ms=months(),i=ms.indexOf(S.M);if(i<ms.length-1){S.M=ms[i+1];S.drawn=null;render()}});
route();

/* ---- masuk & muat data ---- */
const OWNERS=['robbani.zuhal@gmail.com'];
const AUTHMSG={'auth/invalid-credential':'Email atau kata sandi salah.','auth/wrong-password':'Email atau kata sandi salah.','auth/user-not-found':'Email belum punya akun. Pilih Daftar akun baru.',
  'auth/email-already-in-use':'Email ini sudah punya akun. Pilih Masuk, atau Lupa kata sandi.','auth/weak-password':'Kata sandi minimal 8 karakter.','auth/invalid-email':'Format email tidak valid.',
  'auth/missing-password':'Isi kata sandi.','auth/too-many-requests':'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.','auth/network-request-failed':'Koneksi internet bermasalah. Coba lagi.',
  'auth/operation-not-allowed':'Login email/password belum diaktifkan di Firebase.','auth/unauthorized-domain':'Alamat situs ini belum diizinkan di Firebase Authentication.'};
const amsg=e=>AUTHMSG[e&&e.code]||('Gagal ('+((e&&e.code)||'galat')+').');
let B=null,unsubs=[];
function showAuth(v){$('#auth').hidden=false;document.body.classList.add('locked');for(const el of document.querySelectorAll('#auth [data-v]'))el.hidden=el.dataset.v!==v;
  for(const m of document.querySelectorAll('#auth .amsg'))m.textContent='';$('#aBack').hidden=!!S.user||v==='muat'||!publikBuka();const f=document.querySelector(`#auth [data-v="${v}"] input`);if(f)setTimeout(()=>f.focus(),50)}
function hideAuth(){$('#auth').hidden=true;document.body.classList.remove('locked')}
function stopData(){unsubs.forEach(u=>{try{u()}catch(e){}});unsubs=[];clearTimeout(syncT);for(const k in PEND)delete PEND[k];S.cfg=null;S.peserta=null;S.bulan={};S.braw={};S.kocok={};S.info=null;S.pengurus=[];S.loaded={cfg:false,ps:false,bl:false,kc:false,info:false};S.drawn=null;slipN=-1;
  S.publik=false;document.body.classList.remove('publik')}
const PEND={};const pendOf=(k,s)=>{PEND[k]=!!(s&&s.metadata&&s.metadata.hasPendingWrites)};
function startData(){
  note('Memuat data arisan…');
  const slow=setTimeout(()=>{if(!(S.loaded.cfg&&S.loaded.ps&&S.loaded.bl&&S.loaded.kc))note('Data belum bisa dimuat. Periksa koneksi internet — halaman akan memperbarui sendiri begitu tersambung.')},10000);
  const ready=()=>{syncPublik();if(S.loaded.cfg&&S.loaded.ps&&S.loaded.bl&&S.loaded.kc){clearTimeout(slow);setTimeout(autoBackup,2500);note(!navigator.onLine?OFF:plist().length?'':S.admin?'Database masih kosong. Buka Atur → Pulihkan dari cadangan untuk memasukkan data lama, atau tambahkan peserta di tab Peserta.':'Belum ada peserta.')}};
  const fail=e=>{clearTimeout(slow);note(e&&e.code==='permission-denied'?'Akun ini tidak punya izin membaca data arisan.':'Data tidak bisa dimuat ('+(e&&e.code||'galat')+').')};
  unsubs.push(B.db.doc('arisan/pengaturan').onSnapshot(s=>{S.cfg=s.exists?s.data():null;pendOf('cfg',s);S.loaded.cfg=true;ready();render()},fail));
  unsubs.push(B.db.doc('arisan/peserta').onSnapshot(s=>{S.peserta=s.exists?pesertaFrom(s.data()):[];pendOf('ps',s);S.loaded.ps=true;ready();render()},fail));
  unsubs.push(B.db.collection('bulan').onSnapshot(qs=>{const b={};for(const d of qs.docs)b[d.id]=d.data();S.braw=b;pendOf('bl',qs);compose();S.loaded.bl=true;ready();render()},fail));
  unsubs.push(B.db.collection('kocokan').onSnapshot(qs=>{const b={};for(const d of qs.docs)b[d.id]=d.data();S.kocok=b;pendOf('kc',qs);compose();S.loaded.kc=true;ready();render()},fail));
  unsubs.push(B.db.doc('publik/info').onSnapshot(s=>{S.info=s.exists?s.data():null;S.loaded.info=true;ready()},()=>{}));
  unsubs.push(B.db.collection('pengurus').onSnapshot(qs=>{S.pengurus=qs.docs.map(d=>({email:d.id,...d.data()}));render()},()=>{}));
}
/* salinan untuk kocokan tanpa login: nama arisan, aturan tuan rumah, daftar nama, siapa yang sudah dapat */
let syncT=0;
function syncPublik(){if(!S.canWrite||S.publik)return;clearTimeout(syncT);syncT=setTimeout(()=>{
  const L=S.loaded;if(!(L.cfg&&L.ps&&L.bl&&L.kc&&L.info)||!plist().length)return;
  const c=cfg(),ps=plist();
  const info={nama:c.nama,perBulan:c.perBulan,tuanRumah:c.tuanRumah!==false,modeTR:c.modeTR==='kocok'?'kocok':'pilih',mulai:c.mulai,
    peserta:ps.map(p=>({id:p.id,nama:p.nama,aktif:!!p.aktif})),ids:ps.filter(p=>p.aktif).map(p=>p.id),sudah:Object.keys(wins()).sort()};
  if(canon(info)!==canon(S.info))S.db.doc('publik/info').set(info,false).catch(()=>{});
  if(!S.kocok[today])S.db.doc('kocokan/'+today).set({},true).catch(()=>{});
},1200)}
/* tanpa login: hanya tab Kocokan */
function startPublic(){
  S.publik=true;document.body.classList.add('publik');S.view='kocokan';note('Memuat kocokan…');
  const left=PUBLIK_SAMPAI-Date.now();if(left>0&&left<2147483647)setTimeout(()=>{if(S.publik&&!S.user)onUser(null)},left+1000);
  const fail=e=>note('Kocokan belum bisa dimuat ('+(e&&e.code||'galat')+'). Periksa koneksi lalu muat ulang halaman.');
  const ready=()=>{if(S.loaded.info&&S.loaded.kc)note(navigator.onLine?'':OFF)};
  unsubs.push(B.db.doc('publik/info').onSnapshot(s=>{const d=s.exists?s.data():{},o={};for(const f of['nama','perBulan','tuanRumah','modeTR','mulai'])if(d[f]!==undefined)o[f]=d[f];
    S.info=d;S.cfg=o;S.peserta=d.peserta||[];S.loaded.cfg=S.loaded.ps=S.loaded.info=true;ready();render()},fail));
  unsubs.push(B.db.collection('kocokan').onSnapshot(qs=>{const b={};for(const d of qs.docs)b[d.id]=d.data();S.kocok=b;S.braw={};compose();S.loaded.bl=S.loaded.kc=true;ready();render()},fail));
}
async function onUser(u){
  stopData();S.db=null;S.canWrite=false;S.owner=false;bkDone=false;
  if(!u){S.user=null;if(!publikBuka()){showAuth('masuk');return}hideAuth();startPublic();route();return}
  S.user=u;$('#who').textContent=u.email;
  if(!u.emailVerified){$('#aVerEmail').textContent=u.email;showAuth('verif');return}
  const email=u.email.toLowerCase();let peran=OWNERS.includes(email)?'pemilik':null;
  if(!peran){showAuth('muat');try{const s=await B.db.doc('pengurus/'+email).get();if(s.exists)peran=s.data().peran||'pengurus'}
    catch(e){if(e&&e.code!=='permission-denied'){$('#aNotEmail').textContent=u.email;showAuth('bukan');$('#aNotMsg').textContent='Tidak bisa memeriksa akun ('+(e.code||'galat')+'). Periksa koneksi lalu tekan Periksa lagi.';return}}}
  if(!peran){$('#aNotEmail').textContent=u.email;showAuth('bukan');return}
  S.peran=peran;S.owner=peran==='pemilik';S.admin=peran==='pemilik'||peran==='admin';S.canWrite=true;S.db=B.db;
  hideAuth();startData();render();
}
const OFF='Sedang offline. Perubahan tetap tersimpan di perangkat ini dan dikirim otomatis begitu online.';
window.addEventListener('offline',()=>note(OFF));window.addEventListener('online',()=>{if($('#note').textContent===OFF)note('')});
async function busyBtn(btn,fn){const t=btn.textContent;btn.disabled=true;btn.textContent='Sebentar…';try{await fn()}finally{btn.disabled=false;btn.textContent=t}}
$('#login').addEventListener('click',()=>showAuth('masuk'));
$('#auth').addEventListener('click',e=>{if(e.target.closest('[data-close]')){hideAuth();return}const g=e.target.closest('[data-go]');if(g){showAuth(g.dataset.go);return}if(e.target.closest('[data-out]'))B&&B.auth.signOut()});
$('#fMasuk').addEventListener('submit',e=>{e.preventDefault();const f=e.target,m=f.querySelector('.amsg');m.textContent='';
  busyBtn(f.querySelector('button.pri'),async()=>{try{await B.auth.signIn(f.email.value.trim(),f.pass.value)}catch(err){m.textContent=amsg(err)}})});
$('#fDaftar').addEventListener('submit',e=>{e.preventDefault();const f=e.target,m=f.querySelector('.amsg');m.textContent='';
  if(f.pass.value.length<8){m.textContent='Kata sandi minimal 8 karakter.';return}if(f.pass.value!==f.pass2.value){m.textContent='Kedua kata sandi tidak sama.';return}
  busyBtn(f.querySelector('button.pri'),async()=>{try{await B.auth.signUp(f.email.value.trim(),f.pass.value)}catch(err){m.textContent=amsg(err)}})});
$('#fLupa').addEventListener('submit',e=>{e.preventDefault();const f=e.target,m=f.querySelector('.amsg');
  busyBtn(f.querySelector('button.pri'),async()=>{try{await B.auth.reset(f.email.value.trim());m.textContent='Tautan untuk membuat kata sandi baru sudah dikirim. Cek email Anda (juga folder Spam).'}catch(err){m.textContent=amsg(err)}})});
$('#aVerDone').addEventListener('click',e=>busyBtn(e.currentTarget,async()=>{try{const u=await B.auth.refresh();if(u&&u.emailVerified)onUser(u);else $('#aVerMsg').textContent='Email belum terverifikasi. Klik tautan di email dulu, lalu coba lagi.'}catch(err){$('#aVerMsg').textContent=amsg(err)}}));
$('#aVerSend').addEventListener('click',e=>busyBtn(e.currentTarget,async()=>{try{await B.auth.sendVerify();$('#aVerMsg').textContent='Email verifikasi dikirim ulang.'}catch(err){$('#aVerMsg').textContent=amsg(err)}}));
$('#aNotCheck').addEventListener('click',e=>busyBtn(e.currentTarget,async()=>{try{await onUser(await B.auth.refresh())}catch(err){$('#aNotMsg').textContent=amsg(err)}}));
$('#out').addEventListener('click',()=>B&&B.auth.signOut());

/* pengurus (tab Atur) */
function drawPengurus(){
  const list=[...OWNERS.map(e=>({email:e,peran:'pemilik'})),...(S.pengurus||[]).filter(p=>!OWNERS.includes(p.email)).sort((a,b)=>a.email.localeCompare(b.email))];
  const lb={pemilik:'Pemilik',admin:'Admin',pengurus:'Pengurus'};
  setHTML($('#pgList'),list.map(p=>`<div class="row"><div class="who"><div><b>${esc(p.email)}</b><span class="st more">${lb[p.peran]||'Pengurus'}${S.user&&p.email===S.user.email.toLowerCase()?' · Anda':''}</span></div></div>
    <div class="pay">${S.admin&&p.peran!=='pemilik'?`<button class="btn" data-pgdel="${esc(p.email)}">Hapus</button>`:''}</div></div>`).join(''));
  $('#pgForm').hidden=!S.admin;
}
$('#pgForm').addEventListener('submit',e=>{e.preventDefault();const f=e.target,email=f.email.value.trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){toast('Format email tidak valid');return}
  B.db.doc('pengurus/'+email).set({peran:f.peran.value,ditambah:new Date().toISOString(),oleh:S.user.email},false).then(()=>toast(email+' ditambahkan sebagai pengurus')).catch(err=>toast('Gagal menambah ('+(err.code||'galat')+')'));f.reset()});
$('#pgList').addEventListener('click',e=>{const b=e.target.closest('[data-pgdel]');if(!b)return;if(!confirmTap(b,'pg'+b.dataset.pgdel,'Yakin? Ketuk lagi'))return;
  B.db.doc('pengurus/'+b.dataset.pgdel).delete().then(()=>toast('Pengurus dihapus')).catch(err=>toast('Gagal menghapus ('+(err.code||'galat')+')'))});

showAuth('muat');
try{B=createBackend();B.auth.onChange(onUser)}catch(e){showAuth('masuk');document.querySelector('#fMasuk .amsg').textContent='Aplikasi gagal dimuat. Muat ulang halaman.'}
