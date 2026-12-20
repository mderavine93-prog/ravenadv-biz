(()=>{
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)]
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',$('#nav').classList.toggle('show'))
$('#nav').onclick=()=>{if($('#nav').classList.contains('show'))$('#menu').click()}
const options=[
['Working capital','Cover a gap between paying your team and collecting an invoice, or stock up before a busy season.','working-capital'],
['Merchant cash advances','Explore an advance in exchange for a portion of future business receivables.','merchant-cash-advance'],
['Equipment financing','Replace a work truck, upgrade machinery or add tools for a new contract.','equipment-financing'],
['Real estate & agriculture','Discuss capital needs for a commercial property, farm or seasonal operation.','real-estate-agriculture'],
['Business credit cards','Review card options for recurring expenses, including what happens after introductory pricing ends.','credit-card-products'],
['Advisor review','Bring an existing offer or a question. Walk through the numbers with a person before you commit.','advisor-review']]
options.forEach(([name,desc,hash],i)=>$('#products').insertAdjacentHTML('beforeend','<article><b>0'+(i+1)+'</b><h3>'+name+'</h3><p>'+desc+'</p><a href="https://ravenadv.biz/services.html#'+hash+'">Learn more <svg><use href="#arr"/></svg></a></article>'))
const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2,minimumFractionDigits:0})
function compare(){
const costs=all('.offers article').map(a=>{
 const [net,total]=[...a.querySelectorAll('input')].map(i=>i.checkValidity()?Math.round(i.valueAsNumber*100):NaN)
 const diff=total>=net?total-net:NaN;a.querySelector('output').textContent=isFinite(diff)?money(diff/100):'Check values';return diff})
const d=costs[0]-costs[1];$('#difference').textContent=!isFinite(d)?'Enter positive amounts with payback at least equal to cash received.':d===0?'Both dollar costs are equal.':'Offer '+(d>0?'B':'A')+' costs '+money(Math.abs(d)/100)+' less in total dollars.'}
function reset(){$('.offers').innerHTML=['A','B'].map((n,i)=>'<article><h3>Offer '+n+'</h3>'+['Cash received ($)','Total payback ($)'].map((l,j)=>'<label>'+l+'<input type="number" min="0.01" step="0.01" max="999999999" required inputmode="decimal" value="'+(j?32000+i*1500:25000)+'"></label>').join('')+'Dollar cost<output></output></article>').join('');compare()}
reset();$('.reset').onclick=reset;$('.offers').oninput=compare
let enabled=false,track=navigator.globalPrivacyControl!==true&&navigator.doNotTrack!=='1',lastSeen=0,section='home',busy=false,session=''
try{track=track&&localStorage.ravenVisits!=='off';session=sessionStorage.ravenTab||crypto.randomUUID();sessionStorage.ravenTab=session}catch{session=crypto.randomUUID()}
const desk=$('#desk'),msg=$('#reply'),tabs=all('.tabs button')
const guide=[["How to apply","Start online, then prepare your last three months of business bank statements and month-to-date activity.","Apply now","https://app.omniphone.app/funding"],["Compare costs","Use cash received after fees and total payback to compare two offers. Check payment timing with an advisor.","Open calculator","#compare"],["Funding types","Explore working capital, equipment, receivables and other options with Raven.","View options","#options"],["Talk to a person","Book a free 30-minute conversation or use the contact controls below.","Book a call","https://calendly.com/maxim-ravenadv/30min"]];guide.forEach(([q,a,label,url])=>{let b=document.createElement("button");b.textContent=q;b.onclick=()=>{let l=document.createElement("a");l.href=url;l.textContent=label;l.onclick=()=>desk.close();$("#answer").replaceChildren(a+" ",l)};$("#answers").append(b)})
function tab(i){tabs.forEach((t,k)=>t.classList.toggle('on',i===k));$('#talk').hidden=i===1;$('#request').hidden=i===0;msg.textContent=''}
tabs.forEach((t,i)=>t.onclick=()=>tab(i))
function open(i){tab(i);desk.showModal();if(enabled)poll()}
$('#chat').onclick=()=>open(0);$('[data-contact]').onclick=()=>open(1)
all('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
$('#prefs').onclick=()=>{$('#toggle').textContent=track?'Turn visit analytics off':'Enable visit analytics';$('#settings').showModal()}
$('#toggle').onclick=()=>{track=!track;try{localStorage.ravenVisits=track?'on':'off'}catch{}$('#settings').close();if(track)poll()}
function state(ok){enabled=ok;$('#interactive').hidden=!ok;$('#status').textContent=ok?'Leave a message and keep this page open for replies, or request a callback.':'Live messaging is offline. Call us or choose a time for a free conversation.'}
state(false)
async function api(action,data={}){
 const r=await fetch('/raven-api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({session,...data}),keepalive:true,signal:AbortSignal.timeout(7500)})
 if(!r.ok)throw Error();return r.json()}
async function poll(){
 if(!enabled||busy||document.hidden||(!track&&!desk.open))return
 busy=true
 try{
 let source='Direct';try{source=new URL(document.referrer).hostname}catch{}
 const {messages}=await api('pulse',track?{section,source,device:innerWidth<741?'Mobile':'Desktop'}:{})
 if(!desk.open){$('#chat').classList.toggle('new',messages.some(m=>m.role==='owner'&&m.id>lastSeen));return}
 if($('#talk').hidden)return
 $('#chat').classList.remove('new')
 const thread=$('#thread')
 if(messages.length&&lastSeen!==messages.at(-1).id){
 thread.replaceChildren(...messages.map(m=>{let a=document.createElement('p');a.className=m.role;a.textContent=(m.role==='owner'?'Advisor · ':'You · ')+m.text;return a}));thread.scrollTop=thread.scrollHeight;lastSeen=messages.at(-1).id}
 }catch{if(desk.open)msg.textContent='Connection interrupted. Retrying…'}finally{busy=false}}
for(const form of [$('#talk'),$('#request')])form.onsubmit=async e=>{
 e.preventDefault();let d=Object.fromEntries(new FormData(form)),button=form.querySelector('button')
 if(form.id==='request'){d.number=d.number.replace(/[^0-9]/g,'').replace(/^1/,'');if(!/^[2-9]\d{9}$/.test(d.number)){msg.textContent='Enter a ten-digit US phone number.';return}d.consent=true}
 button.disabled=true
 try{await api(form.id,d);form.reset();msg.textContent=form.id==='talk'?'Message sent.':'Callback requested. An advisor will follow up.';poll()}
 catch{msg.textContent='Could not confirm delivery. Please call or schedule above.'}finally{button.disabled=false}}
const observe=new IntersectionObserver(()=>{section=all('main section').find(s=>s.getBoundingClientRect().bottom>innerHeight*.32)?.id||'footer';if(enabled&&track)poll()},{rootMargin:'-30% 0px -66% 0px'})
all('main section').forEach(s=>observe.observe(s))
function event(kind){if(enabled&&track)api('event',{kind}).catch(()=>{})}
document.addEventListener('click',e=>{let a=e.target.closest('a');if(a)event(a.protocol==='tel:'?'phone':a.hostname==='calendly.com'?'booking':a.hostname==='app.omniphone.app'?'application':a.href.includes('services.html')?'service':'navigation')})
$('.offers').addEventListener('change',()=>event('calculator'),{once:true})
document.addEventListener('visibilitychange',poll)
if(['ravenadv.biz','www.ravenadv.biz','localhost','127.0.0.1'].includes(location.hostname)&&location.port!=='4173'&&location.protocol!=='file:'){
 api('status').then(info=>{if(!info.ready)return;state(true);startVoice(api,false,desk);poll();setInterval(poll,5000);let start
 const check=()=>{if(document.hidden||!track){start=0;return}if(!start)start=Date.now();if(Date.now()-start>=8000){clearInterval(timer);event('visit')}}
 const timer=setInterval(check,1000);check()}).catch(()=>state(false))}
})()
;(()=>{
const symbols=['M3 8v12h18V8z M5 8V5l13-3v6 M21 12h-6v4h6','M4 8h16l-4-4 M20 16H4l4 4 M12 3v18','M2 6h12v11H2z M14 10h5l3 4v3h-8 M5 17a2 2 0 1 0 4 0 M16 17a2 2 0 1 0 4 0','M2 11 12 3l10 8 M5 9v12h14V9 M10 21v-7h4v7','M2 5h20v14H2z M2 10h20 M6 15h4','M3 13V9a9 9 0 0 1 18 0v6a5 5 0 0 1-5 5h-4 M3 10h4v6H3z M21 10h-4v6h4z']
document.querySelectorAll('#products b').forEach((b,i)=>b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[i]+'"/></svg>')
})()
