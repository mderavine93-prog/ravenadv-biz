(()=>{
 const one=(q,p=document)=>p.querySelector(q)
 const list=one('[data-directory]')
 if(list){
  const cards=[...list.querySelectorAll('.tile')], q=one('input',list), category=one('select',list)
  const filter=()=>{
   const words=q.value.trim().toLowerCase().split(/\s+/)
   for(const card of cards)card.hidden=!!(category.value&&card.dataset.category!==category.value)||!words.every(w=>(card.textContent+' '+card.dataset.key).toLowerCase().includes(w))
   const count=cards.filter(c=>!c.hidden).length
   one('.count',list).textContent=count?count+' of '+cards.length+' industry stories':'No match. Clear the filters or try a broader topic like payroll.'
  }
  q.oninput=category.onchange=filter
  one('button',list).onclick=()=>{q.value=category.value='';filter();q.focus()}
  filter()
 }
 const money=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
 for(const f of document.querySelectorAll('[data-math]')){
  const inputs=[...f.querySelectorAll('input')]
  function update(){
   const [a,b,c]=inputs.map(i=>Math.round(i.valueAsNumber*100))
   let v
   if(!inputs.every(i=>i.validity.valid))v='Enter a valid dollar amount in each field.'
   else if(f.dataset.math==='gap') v= a>b+c?money.format((a-b-c)/100)+' still to cover':money.format((b+c-a)/100)+' left after these bills'
   else v=b<=c?'Each sale needs to cover its variable cost first.':Math.ceil(a/(b-c)).toLocaleString('en-US')+' '+f.dataset.unit+' to recover the purchase'
   one('output',f).textContent=v
  }
  f.oninput=update
  one('button',f).onclick=()=>{for(const i of inputs)i.value=i.defaultValue;update()}
  update()
 }
 const preview=one('#reader')
 if(preview){
  const route=()=>{
   const selected=document.getElementById('page-'+location.hash.slice(1))
   for(const el of preview.children)el.hidden=el!==(selected||preview.firstElementChild)
   window.scrollTo(0,0)
  }
  window.addEventListener('hashchange',route);route()
 }
})()
