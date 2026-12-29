(() => {
  if (location.protocol !== "https:" || location.hostname !== "leoniquin.github.io") return;
  if (document.getElementById("niq-web-vst-launch")) return;
  const css = document.createElement("style");
  css.textContent = `
  .niq-web-vst-launch{position:fixed;right:18px;bottom:18px;z-index:99990;border:1px solid #8a6b3d;background:linear-gradient(135deg,#392b18,#17151d);color:#f4d99d;border-radius:12px;padding:12px 15px;font:700 12px system-ui;box-shadow:0 12px 40px #0008;cursor:pointer}
  .niq-web-vst{position:fixed;z-index:99991;right:18px;bottom:68px;width:min(390px,calc(100vw - 24px));max-height:68vh;overflow:auto;background:#11131c;color:#f5f4fa;border:1px solid #80683f;border-radius:14px;box-shadow:0 18px 60px #000b;padding:14px;font:12px system-ui}
  .niq-web-vst[hidden]{display:none}.niq-web-vst button{background:#292633;color:#f5f4fa;border:1px solid #514b5b;border-radius:8px;padding:8px 10px;cursor:pointer;font:inherit}
  .niq-web-vst .primary{background:#d8ad60;color:#18130a;font-weight:700}.niq-web-vst .row{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
  .niq-web-vst .item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px;margin-top:6px;background:#1b1b26;border:1px solid #383543;border-radius:8px}
  .niq-web-vst .name{min-width:0;overflow-wrap:anywhere}.niq-web-vst .status{color:#b8b2c2;line-height:1.5;margin:10px 0}
  .niq-desktop-app .niq-web-vst-launch,.niq-desktop-app .niq-web-vst{display:none!important}
  `;
  document.head.appendChild(css);
  const launch = document.createElement("button");
  launch.id = "niq-web-vst-launch"; launch.className = "niq-web-vst-launch";
  launch.textContent = "VST3 · MOTOR LOCAL";
  const panel = document.createElement("section");
  panel.className = "niq-web-vst"; panel.hidden = true;
  panel.innerHTML = '<div class="row" style="justify-content:space-between"><strong style="color:#f1d28f">VST3 · Conexión con Windows</strong><button id="niq-web-vst-close">×</button></div><div class="row" style="margin-top:12px"><button class="primary" id="niq-web-vst-connect">Conectar EXE</button><button id="niq-web-vst-scan" disabled>Buscar plugins</button></div><div class="status" id="niq-web-vst-status">Abre Doble N Records EXE en tu PC y conecta el motor local.</div><div id="niq-web-vst-results"></div><p style="font-size:10px;color:#c7b995;line-height:1.5;margin-top:12px">La prueba inicial verifica que el VST3 se cargue y procese un bloque de audio. La inserción en la señal de voz en vivo y la interfaz gráfica del plugin siguen en desarrollo.</p>';
  document.body.append(launch,panel);
  const status=panel.querySelector("#niq-web-vst-status"), results=panel.querySelector("#niq-web-vst-results");
  let socket=null, sequence=0; const pending=new Map();
  function request(action,plugin) {
    return new Promise((resolve,reject)=>{
      if(!socket||socket.readyState!==WebSocket.OPEN){reject(new Error("Conecta primero el EXE."));return;}
      const id=String(++sequence); const timer=setTimeout(()=>{pending.delete(id);reject(new Error("El motor no respondió a tiempo."));},35000);
      pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,action,plugin}));
    });
  }
  function connect() {
    if(socket&&socket.readyState===WebSocket.OPEN){status.textContent="Motor local conectado.";return;}
    status.textContent="Conectando con el EXE en este equipo…";
    try{socket=new WebSocket("ws://127.0.0.1:17343");}catch(e){status.textContent="No se pudo iniciar la conexión local.";return;}
    socket.addEventListener("open",()=>{status.textContent="Motor local conectado. Busca los VST3 instalados.";panel.querySelector("#niq-web-vst-scan").disabled=false;});
    socket.addEventListener("message",event=>{let data;try{data=JSON.parse(event.data)}catch(_){return;}const item=pending.get(data.id);if(!item)return;clearTimeout(item.timer);pending.delete(data.id);item.resolve(data);});
    socket.addEventListener("close",()=>{panel.querySelector("#niq-web-vst-scan").disabled=true;status.textContent="Conexión cerrada. Comprueba que el EXE siga abierto.";});
    socket.addEventListener("error",()=>{status.textContent="No se pudo conectar. Abre el EXE actualizado y vuelve a intentar.";});
  }
  launch.addEventListener("click",()=>{panel.hidden=!panel.hidden;if(!panel.hidden)connect();});
  panel.querySelector("#niq-web-vst-close").addEventListener("click",()=>panel.hidden=true);
  panel.querySelector("#niq-web-vst-connect").addEventListener("click",connect);
  panel.querySelector("#niq-web-vst-scan").addEventListener("click",async()=>{
    results.replaceChildren();status.textContent="Buscando plugins VST3…";
    try{const data=await request("scan");if(!data.ok)throw new Error(data.error||"Falló el escaneo.");const plugins=data.plugins||[];status.textContent=plugins.length+" plugin(s) VST3 detectado(s).";
      if(!plugins.length){results.textContent="No se encontraron efectos VST3.";return;}
      for(const plugin of plugins){const row=document.createElement("div");row.className="item";const name=document.createElement("span");name.className="name";name.textContent=plugin.name+" · "+(plugin.vendor||"");const test=document.createElement("button");test.textContent="Probar";test.addEventListener("click",async()=>{test.disabled=true;status.textContent="Cargando "+plugin.name+" y ejecutando prueba…";try{const r=await request("test",plugin);status.textContent=r.ok?"Correcto: "+r.name+" procesó "+r.processedFrames+" muestras.":("No se pudo procesar: "+(r.error||"error"));}catch(e){status.textContent=e.message;}finally{test.disabled=false;}});row.append(name,test);results.appendChild(row);}
    }catch(e){status.textContent=e.message;}
  });
  window.addEventListener("beforeunload",()=>{for(const item of pending.values()){clearTimeout(item.timer);item.reject(new Error("Página cerrada."));}socket?.close();});
})();