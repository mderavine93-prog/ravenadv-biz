(()=>{
const $=q=>document.querySelector(q),range=$('#amount'),plan=$('#plan'),canvas=plan.querySelector('canvas'),ctx=canvas.getContext('2d'),money=x=>'$'+x.toLocaleString('en-US')
let angle=.45,drag=null,parts=[45,35,20],names=['Operations','Inventory','Reserve'],colors=['#00b479','#103e33','#83eac0'],reduce=matchMedia('(prefers-reduced-motion: reduce)')
function update(){
 $('#value').textContent=$('#total').textContent=money(+range.value)
 range.style.setProperty('--v',(range.value-5000)/2450+'%')
 if(!reduce.matches)$('#chart').style.transform='scale('+(1+(range.value-50000)/5000000)+')'
 draw()}
function draw(){
 let start=angle,faces=[],tops=[]
 const coords=(r,t,h=0,x=0,y=0)=>[400+x+r*Math.cos(t),177+y+r*.535*Math.sin(t)+h]
 for(let i=0;i<3;i++){
 let n=parts[i],end=start+n*Math.PI/50,mid=(start+end)/2,x=13*Math.cos(mid),y=9*Math.sin(mid),point=(r,t,h)=>coords(r,t,h,x,y)
 const input=$('#r'+i);input.value=n;input.style.setProperty('--v',n+'%')
 $('#v'+i).textContent=n+'% · '+money(range.value*n/100)
 if(n>0){
 let top=[]
 for(let j=0;j<=n*2;j++){
 let a=start+(end-start)*j/(2*n),b=a+Math.PI/100
 top.push(point(285,a))
 if(j===2*n)break
 for(let r of [285,142])if((r===285)===(Math.sin(a)>0)){
 faces.push([y+r*Math.sin(a),[point(r,a),point(r,b),point(r,b,66),point(r,a,66)],colors[i],.32+.14*Math.cos(2*a)])}}
 for(let j=n*2;j>=0;j--)top.push(point(142,start+(end-start)*j/(2*n)))
 for(let t of [start,end])faces.push([y+200*Math.sin(t),[point(142,t),point(285,t),point(285,t,66),point(142,t,66)],colors[i],.3])
 tops.push([0,top,colors[i],0])}
 start=end}
 ctx.clearRect(0,0,800,430)
 function face([z,points,c,shade]){
 ctx.beginPath();points.forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath();ctx.fillStyle=c;ctx.fill();ctx.lineWidth=1.4;ctx.strokeStyle=c;ctx.stroke();ctx.fillStyle='rgba(0,32,25,'+shade+')';ctx.fill();ctx.strokeStyle=shade?ctx.fillStyle:'#ffffffa6';ctx.stroke()}
 faces.sort((a,b)=>a[0]-b[0]).forEach(face);tops.forEach(face)}
names.forEach((s,i)=>{
 $('#parts').insertAdjacentHTML('beforeend','<label style="--chip:'+colors[i]+'" for="r'+i+'">'+s+'<b id="v'+i+'"></b></label><input id="r'+i+'" type="range" min="0" max="100">')
 $('#r'+i).oninput=e=>{let j=(i+1)%3,k=(i+2)%3,n=+e.target.value;parts[j]=Math.round((100-n)*(parts[j]+parts[k]?parts[j]/(parts[j]+parts[k]):.5));parts[k]=100-n-parts[j];parts[i]=n;draw()}})
range.oninput=update;update()
$('#build').onclick=()=>plan.showModal()
$('#continue').onclick=()=>plan.close()
canvas.onpointerdown=e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{if(drag!==null){angle+=(e.clientX-drag)*.013;drag=e.clientX;draw()}}
canvas.onlostpointercapture=()=>drag=null
canvas.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();angle+=e.key==='ArrowRight'?.2:-.2;draw()}}
$('#saveplan').onclick=()=>{
 let a=document.createElement('a');a.download='Raven-budget.csv';a.href=URL.createObjectURL(new Blob(['Category,Percent,USD\r\n'+parts.map((p,i)=>[names[i],p,range.value*p/100].join(',')).join('\r\n')+'\r\nTotal,100,'+range.value],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
})()
