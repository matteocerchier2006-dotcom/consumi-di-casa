{
const U={luce:{n:'Luce',u:'kWh',dl:'della luce'},gas:{n:'Gas',u:'Smc',dl:'del gas'},acqua:{n:'Acqua',u:'m³',dl:"dell'acqua"}};
const ICON={
luce:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4a11 11 0 0 0-6.5 19.9c1.3 1 2 2.3 2 3.6V29h9v-1.5c0-1.3.7-2.6 2-3.6A11 11 0 0 0 20 4z" fill="currentColor"/><rect x="15" y="31" width="10" height="3" rx="1.5" fill="currentColor"/><rect x="16.5" y="35" width="7" height="3" rx="1.5" fill="currentColor"/></svg>',
gas:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3c2 6 9 10 9 19a9 9 0 0 1-18 0c0-5 3-7 4-11 1 3 2 4 3 4 0-5 0-8 2-12z" fill="currentColor"/><path d="M20 22c1.5 2.5 4 3.5 4 7a4 4 0 0 1-8 0c0-2.5 2.5-4 4-7z" fill="#fff" opacity=".45"/></svg>',
acqua:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3C15 11 9 17 9 25a11 11 0 0 0 22 0c0-8-6-14-11-22z" fill="currentColor"/><path d="M15 25a5 5 0 0 0 5 5" stroke="#fff" stroke-width="2.5" fill="none" opacity=".5" stroke-linecap="round"/></svg>'};
const $=id=>document.getElementById(id);
const DAY=864e5,toN=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/DAY,toS=n=>new Date(n*DAY).toISOString().slice(0,10);
const now=new Date(),TODAY=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/DAY;
const MESI=['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'],MESIL=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'],GG=['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const fmt=(x,d=1)=>x==null||isNaN(x)?'–':x.toLocaleString('it-IT',{minimumFractionDigits:d,maximumFractionDigits:d});
const eur=x=>x.toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const ud=n=>new Date(n*DAY);
const dd=s=>{const n=ud(toN(s));return n.getUTCDate()+' '+MESI[n.getUTCMonth()]+' '+n.getUTCFullYear()};
const ddl=n=>{const d=ud(n);return GG[d.getUTCDay()]+' '+d.getUTCDate()+' '+MESIL[d.getUTCMonth()]};
const hm=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const num=s=>{s=String(s).trim().replace(/\s/g,'');if(s.includes(',')&&s.includes('.'))s=s.replace(/\./g,'');s=s.replace(',','.');return /^\d*\.?\d+$|^\d+\.$/.test(s)?parseFloat(s):NaN};
const dec=()=>cur=='acqua'?2:1;
const monthStart=(y,m)=>Date.UTC(y,m,1)/DAY,dim=(y,m)=>new Date(Date.UTC(y,m+1,0)).getUTCDate();

let D={prices:{luce:0.3,gas:1.2,acqua:2},r:{luce:[],gas:[],acqua:[]}},info={},ready=false;
let cur='luce',view='m',kind='bar',anc=TODAY,sel=-1,undoR=null,tmr=0,bars=[],period={};
const ui=()=>D.ui||(D.ui={theme:'chiaro',size:'normale'});
const mode=()=>document.querySelector('input[name=mode]:checked').value;

const sorted=u=>D.r[u].filter(r=>r.c==null).sort((a,b)=>a.d<b.d?-1:1);
function daily(u){const a=sorted(u),m=new Map();for(let i=1;i<a.length;i++){const n0=toN(a[i-1].d),n1=toN(a[i].d),dv=a[i].v-a[i-1].v;if(n1<=n0||dv<0)continue;const p=dv/(n1-n0);for(let n=n0+1;n<=n1;n++)m.set(n,(m.get(n)||0)+p)}for(const r of D.r[u])if(r.c!=null){const n=toN(r.d);m.set(n,(m.get(n)||0)+r.c)}return m}
function sum(m,a,b){let s=0,c=0;for(let n=a;n<=b;n++)if(m.has(n)){s+=m.get(n);c++}return{s,c}}

function look(){document.body.dataset.theme=ui().theme||'chiaro';document.body.dataset.size=ui().size||'normale';
for(const b of $('themes').children)b.setAttribute('aria-pressed',b.dataset.t==document.body.dataset.theme);for(const b of $('sizes').children)b.setAttribute('aria-pressed',b.dataset.s==document.body.dataset.size)}
function services(){$('services').innerHTML=Object.keys(U).map(u=>{const m=daily(u),k=[...m.keys()],l=k.length?Math.max(...k):null;return`<button class="svc" type="button" data-u="${u}" aria-pressed="${u==cur}">${ICON[u]}<div><b>${U[u].n}</b><small>${l!=null?'ultimo giorno: '+fmt(m.get(l),u=='acqua'?2:1)+' '+U[u].u:D.r[u].length?D.r[u].length+' dati scritti':'nessun dato'}</small></div></button>`}).join('')}
function stats(){const u=U[cur].u,m=daily(cur),keys=[...m.keys()],last=keys.length?Math.max(...keys):null,pr=D.prices[cur]||0;
if(last==null){$('stats').innerHTML=`<p class="empty" style="grid-column:1/-1;margin:0">Qui vedrai quanto consumi e quanto spendi. Scrivi il primo dato qui sopra: se è il numero del contatore, i consumi compaiono dal giorno dopo.</p>`;return}
const w=sum(m,last-6,last),p=sum(m,last-13,last-7),av=w.c?w.s/w.c:0,pav=p.c?p.s/p.c:null,ch=pav?(av-pav)/pav*100:null;
const t=new Date(),y=t.getFullYear(),mo=t.getMonth(),m0=monthStart(y,mo),nd=dim(y,mo),ms=sum(m,m0,m0+nd-1);
$('stats').innerHTML=`<div class="stat"><span>Ultimo giorno (${dd(toS(last))})</span><strong>${fmt(m.get(last),dec())} ${u}</strong><em>${eur(m.get(last)*pr)}</em></div>
<div class="stat"><span>In media al giorno</span><strong>${fmt(av,dec())} ${u}</strong><em class="${ch==null?'':ch>0?'no':'ok'}">${ch==null?'negli ultimi 7 giorni':(ch>0?'▲ ':'▼ ')+fmt(Math.abs(ch),0)+'% '+(ch>0?'in più':'in meno')+' della settimana prima'}</em></div>
<div class="stat"><span>Spesa di ${MESIL[mo]} finora</span><strong>${eur(ms.s*pr)}</strong><em>a fine mese circa ${eur(av*nd*pr)}</em></div>`}

function buildPeriod(){const m=daily(cur),a=ud(anc),y=a.getUTCFullYear(),mo=a.getUTCMonth();
if(view=='w'){const st=anc-((a.getUTCDay()+6)%7);bars=Array.from({length:7},(_,i)=>{const n=st+i,d=ud(n);return{n,l:ddl(n),s:GG[d.getUTCDay()].slice(0,3)+' '+d.getUTCDate(),v:m.has(n)?m.get(n):null,tk:true,fut:n>TODAY}});
const e=ud(st+6),s=ud(st);period={a:st,b:st+6,title:s.getUTCMonth()==e.getUTCMonth()?`${s.getUTCDate()} – ${e.getUTCDate()} ${MESIL[e.getUTCMonth()]} ${e.getUTCFullYear()}`:`${s.getUTCDate()} ${MESI[s.getUTCMonth()]} – ${e.getUTCDate()} ${MESI[e.getUTCMonth()]} ${e.getUTCFullYear()}`,label:'questa settimana'}}
else if(view=='m'){const st=monthStart(y,mo),n=dim(y,mo);bars=Array.from({length:n},(_,i)=>({n:st+i,l:ddl(st+i),s:String(i+1),v:m.has(st+i)?m.get(st+i):null,tk:true,fut:st+i>TODAY}));period={a:st,b:st+n-1,title:cap(MESIL[mo])+' '+y,label:'il mese'}}
else{bars=Array.from({length:12},(_,i)=>{const a2=monthStart(y,i),b2=a2+dim(y,i)-1,r=sum(m,a2,b2);return{n:a2,l:MESIL[i]+' '+y,s:MESI[i],v:r.c?r.s:null,tk:true,fut:a2>TODAY,month:i}});period={a:monthStart(y,0),b:monthStart(y,11)+30,title:String(y),label:"l'anno"}}
const tot=sum(m,period.a,period.b);period.tot=tot}
function nice(x){const p=10**Math.floor(Math.log10(x)),f=x/p;return(f<=1?1:f<=2?2:f<=5?5:10)*p}
function draw(){const s=$('chart'),W=s.clientWidth,H=s.clientHeight;if(!W||!H)return;const narrow=W<520;
const mx=Math.max(1e-9,...bars.map(b=>b.v||0)),step=nice(mx/3),top=step*Math.ceil(mx/step),L=narrow?40:54,T=12,B=30,cw=W-L-8,ch=H-T-B,bw=cw/bars.length,Y=v=>T+ch-v/top*ch,X=i=>L+i*bw+bw/2;
const every=bw>=24?1:bw>=13?2:5;
let g='';for(let k=0;k<=Math.round(top/step);k++){const v=k*step,y=Y(v);g+=`<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${L-8}" y="${y+5}" text-anchor="end" font-size="14" fill="var(--mute)">${fmt(v,step<1?1:0)}</text>`}
if(kind=='line'){let segs=[],cs=[];bars.forEach((b,i)=>{if(b.v!=null)cs.push([X(i),Y(b.v)]);else if(cs.length){segs.push(cs);cs=[]}});if(cs.length)segs.push(cs);
for(const sg of segs){const d=sg.map((p,j)=>(j?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('');if(sg.length>1)g+=`<path d="${d}L${sg[sg.length-1][0]} ${T+ch}L${sg[0][0]} ${T+ch}Z" fill="var(--c)" opacity=".15"/><path d="${d}" fill="none" stroke="var(--c)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`}
if(sel>=0&&bars[sel])g+=`<line x1="${X(sel)}" x2="${X(sel)}" y1="${T}" y2="${T+ch}" stroke="var(--mute)" stroke-dasharray="4 4"/>`;
bars.forEach((b,i)=>{if(b.v!=null)g+=`<circle cx="${X(i)}" cy="${Y(b.v)}" r="${sel==i?7:bars.length>14?3.5:5}" fill="var(--card)" stroke="var(--c)" stroke-width="2.5"/>`})}
bars.forEach((b,i)=>{const x=L+i*bw,h=b.v?b.v/top*ch:0;
if(b.v&&kind=='bar')g+=`<rect pointer-events="none" x="${x+bw*.14}" y="${T+ch-h}" width="${Math.max(1,bw*.72)}" height="${h}" rx="${Math.min(5,bw*.2)}" fill="var(--c)" opacity="${sel<0||sel==i?1:.4}"/>`;
const lab=view!='m'||i%every==0||(i==bars.length-1&&(bars.length-1)%every>=Math.ceil(every/2));if(lab)g+=`<text x="${x+bw/2}" y="${H-8}" text-anchor="middle" font-size="14" fill="var(--mute)" font-weight="${b.n==TODAY||(view=='y'&&ud(TODAY).getUTCMonth()==i&&ud(TODAY).getUTCFullYear()==ud(anc).getUTCFullYear())?700:400}">${b.s}</text>`;
g+=`<rect class="hit" data-i="${i}" x="${x}" y="${T}" width="${bw}" height="${ch}" fill="transparent" style="cursor:pointer"/>`});
if(!bars.some(b=>b.v))g+=`<text x="${L+cw/2}" y="${T+ch/2}" text-anchor="middle" font-size="17" fill="var(--mute)">Nessun consumo in questo periodo</text>`;s.innerHTML=g}
function readout(){const b=bars[sel],pr=D.prices[cur]||0;$('readout').innerHTML=b?`<b style="color:var(--ink)">${cap(b.l)}:</b> ${b.v==null?'nessun dato':fmt(b.v,dec())+' '+U[cur].u+' · '+eur(b.v*pr)}`:view=='y'?'Clicca un mese per vederlo giorno per giorno.':'Clicca un giorno per leggere il valore.'}
function calendar(){if(view!='m'){$('calbox').innerHTML='';return}const a=ud(period.a),pad=(a.getUTCDay()+6)%7,vs=bars.filter(b=>b.v).map(b=>b.v),mx=Math.max(1e-9,...vs),mn=vs.length>1?Math.min(...vs):0,u=U[cur].u;
let h='<div class="cal">'+['lun','mar','mer','gio','ven','sab','dom'].map(x=>`<div class="h">${x}</div>`).join('')+'<div></div>'.repeat(pad);
bars.forEach((b,i)=>{const p=b.v?Math.round(12+78*(mx>mn?(b.v-mn)/(mx-mn):1)):0;h+=`<button type="button" data-i="${i}" class="${b.v==null?'none':''} ${p>55?'dark':''} ${sel==i?'sel':''} ${b.fut?'fut':''}" style="--p:${p}%" aria-label="${esc(cap(b.l))}: ${b.v==null?'nessun dato':fmt(b.v,dec())+' '+u}"><b>${i+1}</b><span>${b.v==null?'–':fmt(b.v,dec())}</span></button>`});
$('calbox').innerHTML=h+'</div><div class="legend">Poco <i></i> Tanto · valori in '+u+'</div>'}
function chartCard(){buildPeriod();for(const b of $('seg').children)b.setAttribute('aria-pressed',b.dataset.v==view);for(const b of $('kind').children)b.setAttribute('aria-pressed',b.dataset.k==kind);
$('ctitle').textContent=view=='y'?'Consumi di ogni mese':'Consumi giorno per giorno';$('ptitle').textContent=period.title;
$('next').disabled=period.b>=TODAY;$('now').hidden=period.a<=TODAY&&TODAY<=period.b;
$('ptot').innerHTML=period.tot.c?`Totale ${period.label}: <b>${fmt(period.tot.s,dec())} ${U[cur].u}</b> · ${eur(period.tot.s*(D.prices[cur]||0))}`:'';draw();readout();calendar()}
function list(){const a=[...D.r[cur]].sort((x,y)=>x.d<y.d?1:x.d>y.d?-1:(x.c!=null)-(y.c!=null)),u=U[cur].u;if(!a.length){$('list').innerHTML='<p class="empty">Ancora nessun dato scritto.</p>';return}
$('list').innerHTML=`<table><thead><tr><th>Giorno</th><th class="r">Contatore</th><th class="r">Consumo</th><th></th></tr></thead><tbody>${a.map((r,i)=>{const nota=r.n?`<br><span class="hint">${esc(r.n)}</span>`:'';
if(r.c!=null)return`<tr><td>${dd(r.d)}${nota}</td><td class="r" style="color:var(--mute)">–</td><td class="r">${fmt(r.c,dec())} ${u}</td><td class="r"><button class="small" type="button" data-d="${r.d}" data-k="c">Elimina</button></td></tr>`;
const p=a.slice(i+1).find(x=>x.c==null),dv=p?r.v-p.v:null;return`<tr><td>${dd(r.d)}${nota}</td><td class="r">${fmt(r.v,r.v%1?2:0)}</td><td class="r">${dv==null?'–':dv<0?'<span class="no">'+fmt(dv,dec())+'</span>':'+'+fmt(dv,dec())+' '+u}</td><td class="r"><button class="small" type="button" data-d="${r.d}" data-k="r">Elimina</button></td></tr>`}).join('')}</tbody></table>`}
function savedBadge(){const b=$('saved');if(!ready){b.textContent='Caricamento…';return}
if(info.error||info.excelErr){b.className='saved err';b.textContent='⚠ '+(info.error||info.excelErr);return}
b.className='saved';b.textContent=info.savedAt?'✔ Tutto salvato alle '+hm(info.savedAt):'✔ Pronta';
$('where').innerHTML=`I dati sono nella cartella:<br><b>${esc(info.folder||'')}</b><br>Dentro trovi anche il file <b>Consumi di casa.xlsx</b> con tabelle e grafici, aggiornato da solo.`}
function dayChips(){const v=$('fd').value;for(const b of document.querySelectorAll('.days .chip'))b.setAttribute('aria-pressed',v==toS(TODAY-+b.dataset.day))}
function formText(){const m=mode();$('ftitle').textContent='Scrivi il dato '+U[cur].dl;$('fu').textContent=U[cur].u;$('fl').textContent=m=='r'?'Scrivi il numero del contatore':'Scrivi quanto hai consumato';
$('mh').textContent=m=='r'?'Scrivi tutto il numero che vedi sul contatore. Dal secondo giorno l\'app calcola da sola quanto hai consumato. Per i decimali usa la virgola.':'Scrivi quanto hai consumato in quel giorno: compare subito nel grafico. Per i decimali usa la virgola.';dayChips()}
function render(){document.body.dataset.u=cur;look();services();formText();stats();chartCard();list();savedBadge()}
function toast(html,ms=6000){$('toast').innerHTML=html;clearTimeout(toast.t);if(ms)toast.t=setTimeout(()=>$('toast').innerHTML='',ms)}
function updateMsg(r){if(!r)return;if(r.state=='ready'){toast(`È pronta la versione nuova ${esc(r.version)}${r.notes?': '+esc(r.notes):''}. <button type="button" id="restart">Riavvia ora</button>`,0);$('umsg').textContent='Versione '+r.version+' pronta: verrà usata alla prossima apertura.'}else if(r.state=='reinstall'){$('umsg').textContent='C\'è una versione nuova che va installata a mano: chiedi a chi ti ha installato l\'app.'}else if(r.state=='none'){$('umsg').textContent='✔ Hai già l\'ultima versione.'}else if(r.state=='error'){$('umsg').textContent=r.message||'Controllo non riuscito.'}}
function changed(){render();clearTimeout(tmr);tmr=setTimeout(persist,300)}
async function persist(){clearTimeout(tmr);if(!window.app)return;try{info=await window.app.save(D)}catch(e){info={...info,error:'Salvataggio non riuscito'}}savedBadge();refreshCopies()}
async function refreshCopies(){if(!window.app)return;const c=await window.app.copies();$('ncp').textContent=c.length;
$('copies').innerHTML=c.length?c.map(x=>`<li><span>${esc(x.file.replace(/\.json$/,'').replace(/^Copia del /,''))}</span><button class="small" type="button" data-f="${esc(x.file)}">Ripristina</button></li>`).join(''):'<li class="empty">Nessuna copia ancora.</li>'}
const setPrices=()=>{for(const u in U){const v=D.prices[u]||0;$('p-'+u).value=fmt(v,v*100%1?3:2)}};
const savePrefs=()=>{ui().view=view;ui().kind=kind;clearTimeout(tmr);tmr=setTimeout(persist,600)};
const applyPrefs=()=>{view=['w','m','y'].includes(ui().view)?ui().view:'m';kind=ui().kind=='line'?'line':'bar'};

$('today').textContent='Oggi è '+ddl(TODAY)+' '+new Date().getFullYear();
$('fd').value=toS(TODAY);
$('services').addEventListener('click',e=>{const b=e.target.closest('.svc');if(!b)return;cur=b.dataset.u;sel=-1;$('msg').textContent='';render();$('fv').focus()});
$('seg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;view=b.dataset.v;sel=-1;chartCard();savePrefs()});
$('kind').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;kind=b.dataset.k;chartCard();savePrefs()});
function move(k){const a=ud(anc);if(view=='w')anc+=7*k;else if(view=='m'){const y=a.getUTCFullYear(),m=a.getUTCMonth()+k;anc=Date.UTC(y,m,1)/DAY}else anc=Date.UTC(a.getUTCFullYear()+k,0,1)/DAY;if(anc>TODAY)anc=TODAY;sel=-1;chartCard()}
$('prev').addEventListener('click',()=>move(-1));$('next').addEventListener('click',()=>move(1));$('now').addEventListener('click',()=>{anc=TODAY;sel=-1;chartCard()});
document.addEventListener('keydown',e=>{if(e.target.tagName=='INPUT')return;if(e.key=='ArrowLeft')move(-1);if(e.key=='ArrowRight'&&!$('next').disabled)move(1)});
document.querySelectorAll('input[name=mode]').forEach(i=>i.addEventListener('change',()=>{$('msg').textContent='';formText();$('fv').focus()}));
document.querySelector('.days').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;$('fd').value=toS(TODAY-+b.dataset.day);dayChips()});
$('fd').addEventListener('change',dayChips);
$('addnote').addEventListener('click',()=>{$('notebox').hidden=false;$('addnote').hidden=true;$('fn').focus()});
const pick=e=>{const r=e.target.closest('rect.hit');if(!r)return;const i=+r.dataset.i;if(e.type=='click'&&view=='y'){anc=bars[i].n>TODAY?TODAY:bars[i].n;view='m';sel=-1;chartCard();savePrefs();return}if(i===sel)return;sel=i;draw();readout();if(view=='m')calendar()};
$('chart').addEventListener('mousemove',pick);$('chart').addEventListener('click',pick);$('chart').addEventListener('mouseleave',()=>{if(view=='m')return;sel=-1;draw();readout()});
$('calbox').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b)return;sel=+b.dataset.i;draw();readout();calendar()});
$('form').addEventListener('submit',e=>{e.preventDefault();const d=$('fd').value,v=num($('fv').value),n=$('fn').value.trim(),u=U[cur].u;
if(!d){$('msg').innerHTML='<span class="no">Scegli il giorno.</span>';return}
if(toN(d)>TODAY){$('msg').innerHTML='<span class="no">Il giorno scelto è nel futuro. Scegli oggi o un giorno passato.</span>';return}
if(isNaN(v)||v<0){$('msg').innerHTML='<span class="no">Il numero non va bene. Scrivi solo cifre, con la virgola per i decimali (es. 12,5).</span>';$('fv').focus();return}
let txt;if(mode()=='c'){const a=D.r[cur].filter(r=>!(r.d==d&&r.c!=null));const o={d,c:v};if(n)o.n=n;a.push(o);D.r[cur]=a;txt=`✔ Salvato: ${dd(d)}, consumo ${fmt(v,dec())} ${u}.`}
else{const a=D.r[cur].filter(r=>!(r.d==d&&r.c==null)),prev=a.filter(r=>r.c==null&&r.d<d).sort((x,y)=>x.d<y.d?1:-1)[0];const o={d,v};if(n)o.n=n;a.push(o);D.r[cur]=a;
if(prev&&v<prev.v){$('msg').innerHTML=`<span class="no">Salvato, ma il numero è più basso di quello del ${dd(prev.d)} (${fmt(prev.v,prev.v%1?2:0)}). Controlla di averlo scritto giusto.</span>`;$('fv').value='';$('fn').value='';changed();return}
txt=prev?`✔ Salvato. Dal ${dd(prev.d)} hai consumato ${fmt(v-prev.v,dec())} ${u}.`:`✔ Salvato il contatore del ${dd(d)}. Dalla prossima lettura vedrai i consumi.`}
$('msg').innerHTML=`<span class="ok">${txt}</span>`;$('fv').value='';$('fn').value='';$('notebox').hidden=true;$('addnote').hidden=false;$('fd').value=toS(TODAY);anc=toN(d)>TODAY?TODAY:toN(d);changed();$('fv').focus()});
$('list').addEventListener('click',e=>{const b=e.target.closest('.small');if(!b)return;if(!b.classList.contains('ask')){b.classList.add('ask');b.textContent='Sicuro? Elimina';setTimeout(()=>{if(b.isConnected){b.classList.remove('ask');b.textContent='Elimina'}},4000);return}
const k=b.dataset.k;undoR=JSON.parse(JSON.stringify(D.r));D.r[cur]=D.r[cur].filter(r=>!(r.d==b.dataset.d&&(k=='c')==(r.c!=null)));changed();toast('Dato eliminato. <button type="button" id="undo">Rimettilo</button>',9000)});
$('toast').addEventListener('click',e=>{if(e.target.id=='restart'){window.app.restart();return}if(e.target.id!='undo'||!undoR)return;D.r=undoR;undoR=null;changed();toast('Rimesso a posto.',3000)});
for(const u in U){const i=$('p-'+u);i.addEventListener('change',()=>{const v=num(i.value);if(!isNaN(v)&&v>=0){D.prices[u]=v;i.value=fmt(v,v*100%1?3:2);changed()}else i.value=fmt(D.prices[u],2)})}
$('themes').addEventListener('click',e=>{const b=e.target.closest('.look');if(!b)return;ui().theme=b.dataset.t;look();chartCard();clearTimeout(tmr);tmr=setTimeout(persist,600)});
$('sizes').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;ui().size=b.dataset.s;look();chartCard();clearTimeout(tmr);tmr=setTimeout(persist,600)});
$('golook').addEventListener('click',()=>$('look').scrollIntoView({behavior:'smooth'}));
$('xl').addEventListener('click',async()=>{await persist();const r=await window.app.openExcel();if(r)toast(esc(r))});
$('fold').addEventListener('click',()=>window.app.openFolder());
$('copies').addEventListener('click',async e=>{const b=e.target.closest('.small');if(!b)return;if(!b.classList.contains('ask')){b.classList.add('ask');b.textContent='Sicuro? Ripristina';setTimeout(()=>{if(b.isConnected){b.classList.remove('ask');b.textContent='Ripristina'}},4000);return}
try{const r=await window.app.restore(b.dataset.f);D=r.data;info=r.info;applyPrefs();setPrices();render();refreshCopies();toast('✔ Dati ripristinati dalla copia.')}catch(err){toast('Non è stato possibile usare questa copia.')}});
$('imp').addEventListener('click',async()=>{try{const r=await window.app.importFile();if(!r)return;D=r.data;info=r.info;applyPrefs();setPrices();render();refreshCopies();$('imsg').innerHTML='<span class="ok">✔ Dati caricati.</span>'}catch(err){$('imsg').innerHTML='<span class="no">Questo file non contiene dati dei consumi.</span>'}});
$('upd').addEventListener('click',async()=>{$('umsg').textContent='Controllo…';updateMsg(await window.app.checkUpdate())});
const ro=new ResizeObserver(draw);ro.observe($('chart'));
render();
if(window.app){window.app.onFlush(()=>D);window.app.onUpdate(updateMsg);window.app.load().then(r=>{D=r.data;info=r.info;ready=true;$('ver').textContent=r.version||'–';applyPrefs();
if(r.justUpdated){toast(`✔ App aggiornata alla versione ${esc(r.justUpdated.version)}${r.justUpdated.notes?': '+esc(r.justUpdated.notes):''}`,15000);window.app.seenVersion()}setPrices();render();refreshCopies()}).catch(()=>{ready=true;info={error:'Non riesco a leggere i dati'};render()})}
else{ready=true;info={savedAt:null,folder:'(anteprima)'};setPrices();render()}
}
