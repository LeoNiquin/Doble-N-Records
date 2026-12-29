(() => {
  if (document.getElementById("niq-vst-dock")) return;
  const style = document.createElement("style");
  style.textContent = `
  #niq-vst-dock{position:fixed;z-index:99999;right:18px;bottom:18px;width:min(390px,calc(100vw - 24px));max-height:65vh;display:flex;flex-direction:column;background:#11131c;border:1px solid #80683f;border-radius:14px;box-shadow:0 18px 60px #000b;color:#f5f4fa;font:12px system-ui}
  #niq-vst-dock *{box-sizing:border-box}#niq-vst-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:#211b12;border-radius:14px 14px 0 0;cursor:move;color:#f1d28f;font-weight:700}
  #niq-vst-body{padding:12px;overflow:auto}#niq-vst-actions{display:flex;gap:8px;margin-bottom:10px}
  #niq-vst-dock button{background:#292633;color:#f5f4fa;border:1px solid #514b5b;border-radius:8px;padding:8px 10px;cursor:pointer;font:inherit}
  #niq-vst-scan{background:#d8ad60!important;color:#18130a!important;font-weight:700}
  #niq-vst-status{color:#b8b2c2;font-size:11px;margin:8px 0;line-height:1.5}
  #niq-vst-results,#niq-vst-chain{display:grid;gap:6px}
  .niq-vst-item{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px;background:#1b1b26;border:1px solid #383543;border-radius:8px}
  .niq-vst-item[draggable=true]{cursor:grab}.niq-vst-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #niq-vst-chain{min-height:42px;padding:7px;border:1px dashed #66563c;border-radius:9px}
  #niq-vst-note{font-size:10px;color:#c7b995;line-height:1.5;margin-top:10px}
  #niq-vst-toggle{font-size:11px}#niq-vst-close{padding:3px 8px!important}
  `;
  document.head.appendChild(style);
  const dock = document.createElement("section");
  dock.id = "niq-vst-dock";
  dock.innerHTML = `<header id="niq-vst-head"><span>VST3 · EFECTOS</span><button id="niq-vst-close" aria-label="Cerrar">×</button></header>
  <div id="niq-vst-body"><div id="niq-vst-actions"><button id="niq-vst-scan">Buscar VST3 instalados</button><button id="niq-vst-toggle">Ocultar</button></div>
  <div id="niq-vst-status">Busca plugins VST3 instalados en Windows.</div><div id="niq-vst-results"></div>
  <h4 style="margin:14px 0 7px;color:#f1d28f">Cadena de voz · orden de efectos</h4><div id="niq-vst-chain">Arrastra aquí los efectos detectados para ordenar la cadena.</div>
  <div id="niq-vst-note">El botón Probar abre el módulo, crea una instancia VST3 y ejecuta una llamada real de procesamiento sobre un bloque de prueba. La conexión de estos plugins a la señal en vivo de la voz y la ventana gráfica nativa todavía se están integrando.</div></div>`;
  document.body.appendChild(dock);
  const status = dock.querySelector("#niq-vst-status"), results = dock.querySelector("#niq-vst-results"), chain = dock.querySelector("#niq-vst-chain"), body = dock.querySelector("#niq-vst-body");
  let dragged = null;
  function makeItem(plugin, isChain=false) {
    const el = document.createElement("div"); el.className = "niq-vst-item"; el.draggable = true;
    const name = document.createElement("span"); name.className = "niq-vst-name"; name.textContent = plugin.name + (plugin.vendor ? " · " + plugin.vendor : "");
    el.appendChild(name);
    if (!isChain) {
      const controls=document.createElement("span"); controls.style.display="flex"; controls.style.gap="5px";
      const add=document.createElement("button"); add.textContent="Añadir"; add.addEventListener("click",()=>chain.appendChild(makeItem(plugin,true)));
      const test=document.createElement("button"); test.textContent="Probar"; test.title="Inicializa el VST3 y ejecuta un bloque de audio de prueba";
      test.addEventListener("click",async()=>{test.disabled=true;status.textContent="Cargando e inicializando "+plugin.name+"…";try{const r=await window.niqVst.test({path:plugin.path,classId:plugin.classId});status.textContent=r.ok?("VST3 cargado y procesó "+r.processedFrames+" muestras · "+r.inputBuses+" entrada(s) / "+r.outputBuses+" salida(s)."):("No se pudo procesar: "+(r.error||"error desconocido"));}catch(err){status.textContent="Error al probar VST3: "+String(err);}finally{test.disabled=false;}});
      controls.append(add,test);el.appendChild(controls);
    }
    el.addEventListener("dragstart",()=>{dragged=el;});
    el.addEventListener("dragover",e=>e.preventDefault());
    el.addEventListener("drop",e=>{e.preventDefault();if(dragged&&dragged!==el)el.parentNode.insertBefore(dragged,el);});
    return el;
  }
  dock.querySelector("#niq-vst-scan").addEventListener("click", async () => {
    if (!window.niqVst?.scan) { status.textContent="El puente nativo no está disponible."; return; }
    status.textContent="Buscando módulos VST3…"; results.replaceChildren();
    const response=await window.niqVst.scan();
    if(!response.ok){status.textContent=response.error||"No se pudo escanear.";return;}
    const plugins=response.plugins||[]; status.textContent=plugins.length+" efecto(s) detectado(s) en "+(response.summary.modulesSeen||0)+" módulo(s).";
    if(!plugins.length){results.textContent="No se detectaron efectos VST3.";return;}
    for(const plugin of plugins){const item=makeItem(plugin);results.appendChild(item);}
  });
  chain.addEventListener("dragover",e=>e.preventDefault());
  chain.addEventListener("drop",e=>{e.preventDefault();if(dragged&&dragged.parentNode===results)chain.appendChild(makeItem({name:dragged.querySelector(".niq-vst-name").textContent},true));else if(dragged)chain.appendChild(dragged);});
  dock.querySelector("#niq-vst-close").addEventListener("click",()=>dock.remove());
  dock.querySelector("#niq-vst-toggle").addEventListener("click",e=>{body.hidden=!body.hidden;e.target.textContent=body.hidden?"Mostrar":"Ocultar";});
  const head=dock.querySelector("#niq-vst-head");let drag=null;
  head.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;const r=dock.getBoundingClientRect();drag={x:e.clientX,y:e.clientY,left:r.left,top:r.top};head.setPointerCapture(e.pointerId);});
  head.addEventListener("pointermove",e=>{if(!drag)return;dock.style.left=Math.max(0,Math.min(innerWidth-dock.offsetWidth,drag.left+e.clientX-drag.x))+"px";dock.style.top=Math.max(0,Math.min(innerHeight-60,drag.top+e.clientY-drag.y))+"px";dock.style.right="auto";dock.style.bottom="auto";});
  const stop=()=>drag=null;head.addEventListener("pointerup",stop);head.addEventListener("pointercancel",stop);
})();