(()=>{
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)]
const more=$('#more'), menu=$('#menu'), nav=$('#nav'), narrow=matchMedia('(max-width:1050px)')
function toggleNav(open){
 nav.classList.toggle('show',open)
 menu.setAttribute('aria-expanded',String(open))
 more.open=open&&narrow.matches
}
menu.onclick=()=>toggleNav(!nav.classList.contains('show'))
document.addEventListener('click',e=>{
 if(!menu.contains(e.target)&&(!nav.contains(e.target)||e.target.closest('a')))toggleNav(false)
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&(more.open||nav.classList.contains('show'))){
  toggleNav(false)
  ;(narrow.matches?menu:more.querySelector('summary')).focus()
 }
})
narrow.addEventListener('change',()=>toggleNav(false))
const options=[
['Working capital','Cover a gap between paying your team and collecting an invoice, or stock up before a busy season.','working-capital'],
['Operating Capital','Pay suppliers or cover daily expenses by selling a share of future business receivables.','merchant-cash-advance'],
['Equipment financing','Replace a work truck, upgrade machinery or add tools for a new contract.','equipment-financing'],
['Real estate & agriculture','Discuss capital needs for a commercial property, farm or seasonal operation.','real-estate-agriculture'],
['Business credit cards','Review card options for recurring expenses, including what happens after introductory pricing ends.','credit-card-products'],
['Advisor review','Bring an existing offer or a question. Walk through the numbers with a person before you commit.','advisor-review']]
options.forEach(([name,desc,hash],i)=>$('#products').insertAdjacentHTML('beforeend','<article><b>0'+(i+1)+'</b><h3>'+name+'</h3><p>'+desc+'</p><a href="/services.html#'+hash+'" aria-label="Learn more about '+name.replace(/&/g,"&amp;")+'">Learn more <svg><use href="#arr"/></svg></a></article>'))
const dollars=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
const fields=all('#refi input')
function estimate(){
 const valid=fields.every(i=>i.validity.valid)
 const [amount,current,annual,years]=fields.map(i=>i.valueAsNumber)
 const rate=annual/1200, months=years*12
 const payment=rate?amount*rate/-Math.expm1(-months*Math.log1p(rate)):amount/months
 const delta=Math.round(payment*100)-Math.round(current*100)
 $('#estimate').textContent=valid?dollars.format(payment):'—'
 $('#change').textContent=!valid?'Check the highlighted fields. Use 1–30 whole years and a rate of 0–60%.':delta===0?'Same monthly payment':dollars.format(Math.abs(delta)/100)+(delta<0?' less':' more')+' each month'
}
$('#refi').oninput=estimate
$('.reset').onclick=()=>{for(const i of fields)i.value=i.defaultValue;estimate()}
estimate()
const cities=$('#cities')
function slide(dir){
 const edge=cities.scrollWidth-cities.clientWidth
 const step=cities.children[1].offsetLeft-cities.children[0].offsetLeft
 const x=cities.scrollLeft
 cities.scrollTo({left:dir>0&&x>=edge-2?0:dir<0&&x<=2?edge:x+dir*step,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
$('#prevCity').onclick=()=>slide(-1)
$('#nextCity').onclick=()=>slide(1)
let enabled=false,track=navigator.globalPrivacyControl!==true&&navigator.doNotTrack!=='1',lastSeen=0,section='home',busy=false,session=''
try{track=track&&localStorage.ravenVisits!=='off';session=sessionStorage.ravenTab||crypto.randomUUID();sessionStorage.ravenTab=session}catch{session=crypto.randomUUID()}
const desk=$('#desk'),msg=$('#reply'),tabs=all('.tabs button')
const guide=[["How to apply","Start online, then prepare your last three months of business bank statements and month-to-date activity.","Apply now","/apply/"],["Refinance a property","Estimate principal and interest on a new commercial mortgage and compare it with your current payment.","Open calculator","#compare"],["Funding types","Explore working capital, equipment, receivables and other options with Raven.","View options","#options"],["Talk to a person","Book a free 30-minute conversation or use the contact controls below.","Book a call","https://calendly.com/maxim-ravenadv/30min"]];guide.forEach(([q,a,label,url])=>{let b=document.createElement("button");b.textContent=q;b.onclick=()=>{let l=document.createElement("a");l.href=url;l.textContent=label;l.onclick=()=>desk.close();$("#answer").replaceChildren(a+" ",l)};$("#answers").append(b)})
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
document.addEventListener('click',e=>{let a=e.target.closest('a');if(a)event(a.protocol==='tel:'?'phone':a.hostname==='calendly.com'?'booking':(a.hostname==='app.omniphone.app'||(a.origin===location.origin&&/^\/apply\/?$/.test(a.pathname)))?'application':a.href.includes('services.html')?'service':'navigation')})
$('.offers').addEventListener('change',()=>event('calculator'),{once:true})
document.addEventListener('visibilitychange',poll)
/* Static site: live chat backend disabled so /raven-api/status does not 405. */
})()
;(()=>{
const symbols=['M3 8v12h18V8z M5 8V5l13-3v6 M21 12h-6v4h6','M4 8h16l-4-4 M20 16H4l4 4 M12 3v18','M2 6h12v11H2z M14 10h5l3 4v3h-8 M5 17a2 2 0 1 0 4 0 M16 17a2 2 0 1 0 4 0','M2 11 12 3l10 8 M5 9v12h14V9 M10 21v-7h4v7','M2 5h20v14H2z M2 10h20 M6 15h4','M3 13V9a9 9 0 0 1 18 0v6a5 5 0 0 1-5 5h-4 M3 10h4v6H3z M21 10h-4v6h4z']
document.querySelectorAll('#products b').forEach((b,i)=>b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[i]+'"/></svg>')
})()

// Consolidate the edge-added FAQ into the existing page FAQ without losing unique answers.
// The edge block is optional: leave pages that do not have it unchanged.
;(()=>{
 const faq=document.querySelector('#faq')
 const seo=document.querySelector('.raven-seo-links')
 if(!faq||!seo)return
 const heading=[...seo.children].find(el=>el.tagName==='H2'&&el.textContent.trim().toLowerCase()==='frequently asked questions')
 if(!heading)return
 const pairs=[]
 let cursor=heading.nextElementSibling
 while(cursor&&cursor.tagName==='H3'){
  const answer=cursor.nextElementSibling
  if(!answer||answer.tagName!=='P')return
  pairs.push([cursor,answer])
  cursor=answer.nextElementSibling
 }
 if(!pairs.length)return
 const existing=[...faq.querySelectorAll('summary')].map(el=>el.textContent.trim().toLowerCase().replace(/[^a-z0-9 ]/g,''))
 for(const [question,answer] of pairs){
  const label=question.textContent.trim().toLowerCase().replace(/[^a-z0-9 ]/g,'')
  if(!existing.some(key=>label===key||label.startsWith(key+' '))){
   const details=document.createElement('details')
   const summary=document.createElement('summary')
   summary.textContent=question.textContent.trim()
   details.append(summary,answer)
   faq.append(details)
  }else answer.remove()
  question.remove()
 }
 heading.remove()
})()
