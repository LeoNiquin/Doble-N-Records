(() => {
  if (location.protocol !== "https:" || location.hostname !== "leoniquin.github.io") return;
  let socket=null, seq=0; const pending=new Map();
  function connect(){
    return new Promise((resolve,reject)=>{
      if(socket?.readyState===WebSocket.OPEN){resolve(true);return;}
      try{socket=new WebSocket("ws://127.0.0.1:17343");}catch(e){reject(e);return;}
      const timer=setTimeout(()=>reject(new Error("No se pudo conectar con Doble N Records EXE.")),5000);
      socket.addEventListener("open",()=>{clearTimeout(timer);resolve(true);},{once:true});
      socket.addEventListener("error",()=>{clearTimeout(timer);reject(new Error("Abre el EXE actualizado en esta PC."));},{once:true});
      socket.addEventListener("message",event=>{let data;try{data=JSON.parse(event.data)}catch(_){return;}const p=pending.get(data.id);if(p){clearTimeout(p.timer);pending.delete(data.id);p.resolve(data);}});
      socket.addEventListener("close",()=>{for(const p of pending.values()){clearTimeout(p.timer);p.reject(new Error("Se cerró la conexión con el EXE."));}pending.clear();});
    });
  }
  async function request(action,plugin,audio,folderPath){
    await connect();
    return new Promise((resolve,reject)=>{
      const id=String(++seq),timer=setTimeout(()=>{pending.delete(id);reject(new Error("El motor VST3 agotó el tiempo de espera."));},180000);
      pending.set(id,{resolve,reject,timer});
      socket.send(JSON.stringify({id,action,plugin,audio,folderPath}));
    });
  }
  window.NiqVstBridge=Object.freeze({
    scan:(folderPath)=>request("scan",null,null,folderPath),
    chooseFolder:()=>request("choose-folder"),
    process:async(plugin,arrayBuffer)=>{
      const bytes=new Uint8Array(arrayBuffer);let binary="";const chunk=0x8000;
      for(let i=0;i<bytes.length;i+=chunk)binary+=String.fromCharCode(...bytes.subarray(i,Math.min(i+chunk,bytes.length)));
      const result=await request("process",plugin,btoa(binary));
      if(!result.ok)throw new Error(result.error||"Error de procesamiento VST3.");
      const raw=atob(result.audio),out=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
      return out.buffer;
    }
  });
})();