// Operator must explicitly go available. Both parties start audio from their own click.
function startVoice(send,owner,dialog){
 if(!window.RTCPeerConnection||!navigator.mediaDevices?.getUserMedia)return
 const box=document.querySelector('#voice'),remote=document.createElement('audio')
 remote.autoplay=true;remote.controls=true;remote.playsInline=true
 let available=false,pc=null,mic=null,busy=false,room='',mode='',message='',pending='',muted=false,epoch=0
 const request=(op,extra={})=>send('voice',{op,room,available,...extra})
 function show(label,buttons=[]){
 let tag=document.createElement('strong');tag.textContent=label
 let entries=buttons.map(([text,fn])=>{let b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b})
 box.replaceChildren(tag,...entries);if(remote.srcObject)box.append(remote)}
 function end(reason='Call ended',notify=true){
 epoch++;if(notify&&room)request('end').catch(()=>{})
 if(pc){pc.onconnectionstatechange=null;pc.close()}pc=null;mic?.getTracks().forEach(t=>t.stop());mic=null;remote.srcObject=null;room='';mode='';message=reason;pending='';muted=false;idle()}
 function idle(){
 if(owner)show(message||'Browser calls',[[available?'Go offline':'Accept browser calls',()=>{available=!available;message='';idle();poll()}]])
 else if(message)show(message);else box.replaceChildren()}
 function status(t){show(t,[[muted?'Unmute':'Mute',()=>{muted=!muted;mic?.getAudioTracks().forEach(t=>t.enabled=!muted);status(t)}],['Hang up',()=>end()]])}
 async function start(roomID,offer){
 if(mode)return
 const current=++epoch;mode='connecting';room=roomID;show('Allow microphone access to continue.',[['Cancel',()=>end()]])
 try{
 const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false})
 if(current!==epoch){stream.getTracks().forEach(t=>t.stop());return}
 mic=stream;status('Connecting…')
 const config=await request('config')
 if(current!==epoch)return
 const conn=pc=new RTCPeerConnection({iceServers:config.iceServers,iceTransportPolicy:'relay'})
 mic.getTracks().forEach(t=>conn.addTrack(t,mic))
 conn.ontrack=e=>{if(epoch===current){remote.srcObject=e.streams[0];status('On call');remote.play().catch(()=>status('Press play to hear audio'))}}
 conn.onconnectionstatechange=()=>{if(conn.connectionState==='failed')end('Call failed. Please use the phone number.')}
 if(owner)await conn.setRemoteDescription(offer)
 await conn.setLocalDescription(owner?await conn.createAnswer():await conn.createOffer())
 await new Promise((resolve,reject)=>{if(conn.iceGatheringState==='complete')return resolve();let timer=setTimeout(()=>reject(Error()),10000);conn.onicegatheringstatechange=()=>{if(conn.iceGatheringState==='complete'){clearTimeout(timer);resolve()}}})
 if(current!==epoch)return
 if(!conn.localDescription.sdp.includes('typ relay'))throw Error()
 await request(owner?'answer':'offer',{sdp:conn.localDescription})
 if(current!==epoch)return
 mode='live';status(owner?'Connecting audio…':'Calling Raven…')
 }catch{if(epoch===current)end('Voice unavailable. Use phone or chat instead.')}}
 async function poll(){
 if(busy||mode==='connecting'||(!owner&&!dialog.open&&!room))return
 busy=true;let tick=epoch
 try{let info=await request('poll')
 if(tick!==epoch)return
 if(room){
 if(!info.active)return end('Call ended',false)
 if(!owner&&info.answer&&!pc.remoteDescription)await pc.setRemoteDescription(info.answer)
 }else if(owner&&info.offer&&available){pending=info.room;show('Incoming browser call · visitor #'+info.id,[['Answer',()=>start(info.room,info.offer)],['Decline',()=>{request('end',{room:info.room}).catch(()=>{});pending='';idle()}]])}
 else if(owner&&available&&info.ready===false){available=false;message='Voice relay not configured';idle()}else if(owner&&pending){pending='';idle()}
 else if(!owner&&info.available)show(message||'Advisor available',[['Call from browser',()=>start(crypto.randomUUID())]])
 else if(!owner)idle()
 }catch{if(room)end('Voice connection lost');else if(!owner)idle()}finally{busy=false}}
 if(dialog)dialog.addEventListener('close',()=>{if(room)end()})
 window.addEventListener('pagehide',()=>{if(room)end();if(owner){available=false;request('poll').catch(()=>{})}})
 idle();setInterval(poll,2200);poll()}
