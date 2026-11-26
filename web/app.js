{
const U={luce:{n:'Luce',u:'kWh',dl:'della luce'},gas:{n:'Gas',u:'Smc',dl:'del gas'},acqua:{n:'Acqua',u:'m³',dl:"dell'acqua"}};
const ICON={
luce:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4a11 11 0 0 0-6.5 19.9c1.3 1 2 2.3 2 3.6V29h9v-1.5c0-1.3.7-2.6 2-3.6A11 11 0 0 0 20 4z" fill="currentColor" opacity=".9"/><rect x="15" y="31" width="10" height="3" rx="1.5" fill="currentColor"/><rect x="16.5" y="35" width="7" height="3" rx="1.5" fill="currentColor"/></svg>',
gas:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3c2 6 9 10 9 19a9 9 0 0 1-18 0c0-5 3-7 4-11 1 3 2 4 3 4 0-5 0-8 2-12z" fill="currentColor" opacity=".9"/><path d="M20 22c1.5 2.5 4 3.5 4 7a4 4 0 0 1-8 0c0-2.5 2.5-4 4-7z" fill="currentColor" opacity=".45"/></svg>',
acqua:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3C15 11 9 17 9 25a11 11 0 0 0 22 0c0-8-6-14-11-22z" fill="currentColor" opacity=".9"/><path d="M15 25a5 5 0 0 0 5 5" stroke="currentColor" stroke-width="2.5" fill="none" opacity=".4" stroke-linecap="round"/></svg>'};
const $=id=>document.getElementById(id);
const DAY=864e5,toN=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/DAY,toS=n=>new Date(n*DAY).toISOString().slice(0,10);
const now=new Date(),TODAY=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/DAY;
const MESI=['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'],MESIL=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'],GG=['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
const fmt=(x,d=1)=>x==null||isNaN(x)?'–':x.toLocaleString('it-IT',{minimumFractionDigits:d,maximumFractionDigits:d});
const eur=x=>x.toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const dd=s=>{const n=new Date(toN(s)*DAY);return n.getUTCDate()+' '+MESI[n.getUTCMonth()]+' '+n.getUTCFullYear()};
const ddl=s=>{const n=new Date(toN(s)*DAY);return GG[n.getUTCDay()]+' '+n.getUTCDate()+' '+MESIL[n.getUTCMonth()]};
const hm=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const num=s=>{s=String(s).trim().replace(/\s/g,'');if(s.includes(',')&&s.includes('.'))s=s.replace(/\./g,'');s=s.replace(',','.');return /^\d*\.?\d+$|^\d+\.$/.test(s)?parseFloat(s):NaN};
const dec=()=>cur=='acqua'?2:1;
let D={prices:{luce:0.3,gas:1.2,acqua:2},r:{luce:[],gas:[],acqua:[]}},info={},ready=false;
let cur='luce',view='30',kind='bar',sel=-1,undoR=null,tmr=0,bars=[];
try{const p=JSON.parse(localStorage.getItem('vista')||'null');if(p){cur=p.cur in U?p.cur:cur;view=p.view||view;kind=p.kind||kind}}catch(e){}
const prefs=()=>{try{localStorage.setItem('vista',JSON.stringify({cur,view,kind}))}catch(e){}};
const mode=()=>document.querySelector('input[name=mode]:checked').value;

const sorted=u=>D.r[u].filter(r=>r.c==null).sort((a,b)=>a.d<b.d?-1:1);
function daily(u){const a=sorted(u),m=new Map();for(let i=1;i<a.length;i++){const n0=toN(a[i-1].d),n1=toN(a[i].d),dv=a[i].v-a[i-1].v;if(n1<=n0||dv<0)continue;const p=dv/(n1-n0);for(let n=n0+1;n<=n1;n++)m.set(n,(m.get(n)||0)+p)}for(const r of D.r[u])if(r.c!=null){const n=toN(r.d);m.set(n,(m.get(n)||0)+r.c)}return m}
function sum(m,a,b){let s=0,c=0;for(let n=a;n<=b;n++)if(m.has(n)){s+=m.get(n);c++}return{s,c}}

function services(){$('services').innerHTML=Object.keys(U).map(u=>{const m=daily(u),k=[...m.keys()],l=k.length?Math.max(...k):null;return`<button class="svc" type="button" data-u="${u}" aria-pressed="${u==cur}">${ICON[u]}<div><b>${U[u].n}</b><small>${l!=null?'ultimo giorno: '+fmt(m.get(l),u=='acqua'?2:1)+' '+U[u].u:D.r[u].length?D.r[u].length+' dati scritti':'nessun dato'}</small></div></button>`}).join('')}
function stats(){const u=U[cur].u,m=daily(cur),keys=[...m.keys()],last=keys.length?Math.max(...keys):null,pr=D.prices[cur]||0;
if(last==null){$('stats').innerHTML=`<h2>Riepilogo ${U[cur].dl}</h2><p class="empty">Qui vedrai quanto consumi e quanto spendi.<br><br>Scrivi il primo dato nel riquadro qui accanto. Se scrivi il numero del contatore, i consumi compaiono dal secondo giorno.</p>`;return}
const w=sum(m,last-6,last),p=sum(m,last-13,last-7),av=w.c?w.s/w.c:0,pav=p.c?p.s/p.c:null,ch=pav?(av-pav)/pav*100:null;
const t=new Date(),y=t.getFullYear(),mo=t.getMonth(),m0=Date.UTC(y,mo,1)/DAY,dim=new Date(y,mo+1,0).getDate(),ms=sum(m,m0,m0+dim-1);
$('stats').innerHTML=`<h2 style="grid-column:1/-1;margin:0">Riepilogo ${U[cur].dl}</h2>
<div class="stat"><span>Ultimo giorno (${dd(toS(last))})</span><strong>${fmt(m.get(last),dec())} ${u}</strong><em>${eur(m.get(last)*pr)}</em></div>
<div class="stat"><span>In media al giorno</span><strong>${fmt(av,dec())} ${u}</strong><em class="${ch==null?'':ch>0?'no':'ok'}">${ch==null?'negli ultimi 7 giorni':(ch>0?'▲ ':'▼ ')+fmt(Math.abs(ch),0)+'% '+(ch>0?'in più':'in meno')+' della settimana prima'}</em></div>
<div class="stat"><span>Spesa di ${MESIL[mo]} finora</span><strong>${eur(ms.s*pr)}</strong><em>a fine mese circa ${eur(av*dim*pr)}</em></div>`}
function nice(x){const p=10**Math.floor(Math.log10(x)),f=x/p;return(f<=1?1:f<=2?2:f<=5?5:10)*p}
function draw(){const s=$('chart'),W=s.clientWidth,H=s.clientHeight;if(!W||!H)return;const m=daily(cur),narrow=W<520;
if(view!='12'){const N=+view;bars=Array.from({length:N},(_,i)=>{const n=TODAY-N+1+i,dt=new Date(n*DAY);return{l:ddl(toS(n)),s:N==7?GG[dt.getUTCDay()].slice(0,3)+' '+dt.getUTCDate():String(dt.getUTCDate()),v:m.has(n)?m.get(n):null,tk:N==7||i%(narrow?7:5)==0||i==N-1}})}
else{const t=new Date();bars=Array.from({length:12},(_,i)=>{const d=new Date(Date.UTC(t.getFullYear(),t.getMonth()-11+i,1)),a=d/DAY,b=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)/DAY,r=sum(m,a,b);return{l:MESIL[d.getUTCMonth()]+' '+d.getUTCFullYear(),s:MESI[d.getUTCMonth()],v:r.c?r.s:null,tk:!narrow||i%2==1}})}
const mx=Math.max(1e-9,...bars.map(b=>b.v||0)),step=nice(mx/3),top=step*Math.ceil(mx/step),L=narrow?38:52,T=12,B=30,cw=W-L-8,ch=H-T-B,bw=cw/bars.length,Y=v=>T+ch-v/top*ch,X=i=>L+i*bw+bw/2;
let g='';for(let k=0;k<=Math.round(top/step);k++){const v=k*step,y=Y(v);g+=`<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${L-8}" y="${y+5}" text-anchor="end" font-size="14" fill="var(--mute)">${fmt(v,step<1?1:0)}</text>`}
if(kind=='line'){let segs=[],cs=[];bars.forEach((b,i)=>{if(b.v!=null)cs.push([X(i),Y(b.v)]);else if(cs.length){segs.push(cs);cs=[]}});if(cs.length)segs.push(cs);
for(const sg of segs){const d=sg.map((p,j)=>(j?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('');if(sg.length>1)g+=`<path d="${d}L${sg[sg.length-1][0]} ${T+ch}L${sg[0][0]} ${T+ch}Z" fill="var(--c)" opacity=".14"/><path d="${d}" fill="none" stroke="var(--c)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`}
if(sel>=0&&bars[sel])g+=`<line x1="${X(sel)}" x2="${X(sel)}" y1="${T}" y2="${T+ch}" stroke="var(--mute)" stroke-dasharray="4 4"/>`;
bars.forEach((b,i)=>{if(b.v!=null)g+=`<circle cx="${X(i)}" cy="${Y(b.v)}" r="${sel==i?7:bars.length>14?3:5}" fill="var(--card)" stroke="var(--c)" stroke-width="2.5"/>`})}
bars.forEach((b,i)=>{const x=L+i*bw,h=b.v?b.v/top*ch:0;if(b.v&&kind=='bar')g+=`<rect pointer-events="none" x="${x+bw*.15}" y="${T+ch-h}" width="${Math.max(1,bw*.7)}" height="${h}" rx="${Math.min(5,bw*.2)}" fill="var(--c)" opacity="${sel<0||sel==i?1:.4}"/>`;
if(b.tk)g+=`<text x="${x+bw/2}" y="${H-8}" text-anchor="middle" font-size="14" fill="var(--mute)">${b.s}</text>`;g+=`<rect class="hit" data-i="${i}" x="${x}" y="${T}" width="${bw}" height="${ch}" fill="transparent"/>`});
if(!bars.some(b=>b.v))g+=`<text x="${L+cw/2}" y="${T+ch/2}" text-anchor="middle" font-size="17" fill="var(--mute)">${narrow?'Ancora nessun consumo':'Ancora nessun consumo in questo periodo'}</text>`;s.innerHTML=g}
function readout(){const b=bars[sel];$('readout').innerHTML=b?`<b style="color:var(--ink)">${b.l}:</b> ${b.v==null?'nessun dato':fmt(b.v,dec())+' '+U[cur].u+' · '+eur(b.v*(D.prices[cur]||0))}`:'Passa sopra o clicca il grafico per leggere il valore di un giorno.'}
function list(){const a=[...D.r[cur]].sort((x,y)=>x.d<y.d?1:x.d>y.d?-1:(x.c!=null)-(y.c!=null)),u=U[cur].u;if(!a.length){$('list').innerHTML='<p class="empty">Ancora nessun dato scritto.</p>';return}
$('list').innerHTML=`<table><thead><tr><th>Giorno</th><th class="r">Hai scritto</th><th class="r">Consumo</th><th></th></tr></thead><tbody>${a.map((r,i)=>{const nota=r.n?`<br><span class="hint">${esc(r.n)}</span>`:'';
if(r.c!=null)return`<tr><td>${dd(r.d)}${nota}</td><td class="r">consumo</td><td class="r">${fmt(r.c,dec())} ${u}</td><td class="r"><button class="small" type="button" data-d="${r.d}" data-k="c">Elimina</button></td></tr>`;
const p=a.slice(i+1).find(x=>x.c==null),dv=p?r.v-p.v:null;return`<tr><td>${dd(r.d)}${nota}</td><td class="r">contatore ${fmt(r.v,r.v%1?2:0)}</td><td class="r">${dv==null?'–':dv<0?'<span class="no">'+fmt(dv,dec())+'</span>':'+'+fmt(dv,dec())+' '+u}</td><td class="r"><button class="small" type="button" data-d="${r.d}" data-k="r">Elimina</button></td></tr>`}).join('')}</tbody></table>`}
function savedBadge(){const b=$('saved');if(!ready){b.textContent='Caricamento…';return}
if(info.error){b.className='saved err';b.textContent='⚠ '+info.error;return}
if(info.excelErr){b.className='saved err';b.textContent='⚠ '+info.excelErr;return}
b.className='saved';b.textContent=info.savedAt?'✔ Tutto salvato alle '+hm(info.savedAt):'✔ Pronta';
$('where').innerHTML=`I dati sono nella cartella:<br><b>${esc(info.folder||'')}</b><br>Dentro trovi anche il file <b>Consumi di casa.xlsx</b> per Excel, aggiornato da solo.`}
function formText(){const m=mode();$('ftitle').textContent='Scrivi il dato '+U[cur].dl;$('fu').textContent=U[cur].u;$('fl').textContent=m=='r'?'Numero del contatore':'Consumo di quel giorno';
$('mh').textContent=m=='r'?'Scrivi tutto il numero che vedi sul contatore. Dal secondo giorno l\'app calcola da sola quanto hai consumato. Per i decimali usa la virgola.':'Scrivi quanto hai consumato in quel giorno. Compare subito nel grafico. Per i decimali usa la virgola.'}
function render(){document.body.dataset.u=cur;for(const b of $('seg').children)b.setAttribute('aria-pressed',b.dataset.v==view);for(const b of $('kind').children)b.setAttribute('aria-pressed',b.dataset.k==kind);
$('ctitle').textContent=view=='12'?'Consumo di ogni mese':'Consumo di ogni giorno';services();formText();stats();draw();readout();list();savedBadge()}
function toast(html,ms=6000){$('toast').innerHTML=html;clearTimeout(toast.t);if(ms)toast.t=setTimeout(()=>$('toast').innerHTML='',ms)}
function updateMsg(r){if(!r)return;if(r.state=='ready'){toast(`È pronta la versione nuova ${esc(r.version)}${r.notes?': '+esc(r.notes):''}. <button type="button" id="restart">Riavvia ora</button>`,0);$('umsg').textContent='Versione '+r.version+' pronta: verrà usata alla prossima apertura.'}else if(r.state=='reinstall'){$('umsg').textContent='C\'è una versione nuova che va installata a mano: chiedi a chi ti ha installato l\'app.'}else if(r.state=='none'){$('umsg').textContent='✔ Hai già l\'ultima versione.'}else if(r.state=='error'){$('umsg').textContent=r.message||'Controllo non riuscito.'}}
function changed(){render();clearTimeout(tmr);tmr=setTimeout(persist,300)}
async function persist(){clearTimeout(tmr);if(!window.app)return;try{info=await window.app.save(D)}catch(e){info={...info,error:'Salvataggio non riuscito'}}savedBadge();refreshCopies()}
async function refreshCopies(){if(!window.app)return;const c=await window.app.copies();$('ncp').textContent=c.length;
$('copies').innerHTML=c.length?c.map(x=>`<li><span>${esc(x.file.replace(/\.json$/,'').replace(/^Copia del /,''))}</span><button class="small" type="button" data-f="${esc(x.file)}">Ripristina</button></li>`).join(''):'<li class="empty">Nessuna copia ancora.</li>'}

$('today').textContent='Oggi è '+ddl(toS(TODAY))+' '+new Date().getFullYear();
$('fd').value=toS(TODAY);
$('services').addEventListener('click',e=>{const b=e.target.closest('.svc');if(!b)return;cur=b.dataset.u;sel=-1;$('msg').textContent='';prefs();render();$('fv').focus()});
$('seg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;view=b.dataset.v;sel=-1;prefs();render()});
$('kind').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;kind=b.dataset.k;prefs();render()});
document.querySelectorAll('input[name=mode]').forEach(i=>i.addEventListener('change',()=>{$('msg').textContent='';formText();$('fv').focus()}));
const pick=e=>{const r=e.target.closest('rect.hit');if(!r)return;const i=+r.dataset.i;if(i===sel)return;sel=i;draw();readout()};
$('chart').addEventListener('mousemove',pick);$('chart').addEventListener('click',pick);$('chart').addEventListener('mouseleave',()=>{sel=-1;draw();readout()});
$('form').addEventListener('submit',e=>{e.preventDefault();const d=$('fd').value,v=num($('fv').value),n=$('fn').value.trim(),u=U[cur].u;
if(!d){$('msg').innerHTML='<span class="no">Scegli il giorno.</span>';return}
if(isNaN(v)||v<0){$('msg').innerHTML='<span class="no">Il numero non va bene. Scrivi solo cifre, con la virgola per i decimali (es. 12,5).</span>';$('fv').focus();return}
let txt;if(mode()=='c'){const a=D.r[cur].filter(r=>!(r.d==d&&r.c!=null));const o={d,c:v};if(n)o.n=n;a.push(o);D.r[cur]=a;txt=`✔ Salvato: ${dd(d)}, consumo ${fmt(v,dec())} ${u}.`}
else{const a=D.r[cur].filter(r=>!(r.d==d&&r.c==null)),prev=a.filter(r=>r.c==null&&r.d<d).sort((x,y)=>x.d<y.d?1:-1)[0];const o={d,v};if(n)o.n=n;a.push(o);D.r[cur]=a;
if(prev&&v<prev.v){$('msg').innerHTML=`<span class="no">Salvato, ma il numero è più basso di quello del ${dd(prev.d)} (${fmt(prev.v,prev.v%1?2:0)}). Controlla di averlo scritto giusto.</span>`;$('fv').value='';$('fn').value='';changed();return}
txt=prev?`✔ Salvato. Dal ${dd(prev.d)} hai consumato ${fmt(v-prev.v,dec())} ${u}.`:`✔ Salvato il contatore del ${dd(d)}. Dalla prossima lettura vedrai i consumi.`}
$('msg').innerHTML=`<span class="ok">${txt}</span>`;$('fv').value='';$('fn').value='';changed();$('fv').focus()});
$('list').addEventListener('click',e=>{const b=e.target.closest('.small');if(!b)return;if(!b.classList.contains('ask')){b.classList.add('ask');b.textContent='Sicuro? Elimina';setTimeout(()=>{if(b.isConnected){b.classList.remove('ask');b.textContent='Elimina'}},4000);return}
const k=b.dataset.k;undoR=JSON.parse(JSON.stringify(D.r));D.r[cur]=D.r[cur].filter(r=>!(r.d==b.dataset.d&&(k=='c')==(r.c!=null)));changed();toast('Dato eliminato. <button type="button" id="undo">Rimettilo</button>',9000)});
$('toast').addEventListener('click',e=>{if(e.target.id=='restart'){window.app.restart();return}if(e.target.id!='undo'||!undoR)return;D.r=undoR;undoR=null;changed();toast('Rimesso a posto.',3000)});
for(const u in U){const i=$('p-'+u);i.addEventListener('change',()=>{const v=num(i.value);if(!isNaN(v)&&v>=0){D.prices[u]=v;i.value=fmt(v,v*100%1?3:2);changed()}else i.value=fmt(D.prices[u],2)})}
const setPrices=()=>{for(const u in U){const v=D.prices[u]||0;$('p-'+u).value=fmt(v,v*100%1?3:2)}};
$('xl').addEventListener('click',async()=>{await persist();const r=await window.app.openExcel();if(r)toast(esc(r))});
$('fold').addEventListener('click',()=>window.app.openFolder());
$('copies').addEventListener('click',async e=>{const b=e.target.closest('.small');if(!b)return;if(!b.classList.contains('ask')){b.classList.add('ask');b.textContent='Sicuro? Ripristina';setTimeout(()=>{if(b.isConnected){b.classList.remove('ask');b.textContent='Ripristina'}},4000);return}
try{const r=await window.app.restore(b.dataset.f);D=r.data;info=r.info;setPrices();render();refreshCopies();toast('✔ Dati ripristinati dalla copia.')}catch(err){toast('Non è stato possibile usare questa copia.')}});
$('imp').addEventListener('click',async()=>{try{const r=await window.app.importFile();if(!r)return;D=r.data;info=r.info;setPrices();render();refreshCopies();$('imsg').innerHTML='<span class="ok">✔ Dati caricati.</span>'}catch(err){$('imsg').innerHTML='<span class="no">Questo file non contiene dati dei consumi.</span>'}});
const ro=new ResizeObserver(draw);ro.observe($('chart'));
render();
$('upd').addEventListener('click',async()=>{$('umsg').textContent='Controllo…';updateMsg(await window.app.checkUpdate())});
if(window.app){window.app.onFlush(()=>D);window.app.onUpdate(updateMsg);window.app.load().then(r=>{D=r.data;info=r.info;ready=true;$('ver').textContent=r.version||'–';if(r.justUpdated){toast(`✔ App aggiornata alla versione ${esc(r.justUpdated.version)}${r.justUpdated.notes?': '+esc(r.justUpdated.notes):''}`,12000);window.app.seenVersion()}setPrices();render();refreshCopies()}).catch(()=>{ready=true;info={error:'Non riesco a leggere i dati'};render()})}
else{ready=true;info={savedAt:null,folder:'(anteprima)'};setPrices();render()}
}
