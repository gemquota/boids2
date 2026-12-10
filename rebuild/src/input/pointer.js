export function bindCameraInput(canvas, camera, reset) {
  const points = new Map(); let last = null, pinch = 0, lastTap = 0;
  const distance = () => { const p = [...points.values()]; return p.length < 2 ? 0 : Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y); };
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); points.set(e.pointerId,{x:e.clientX,y:e.clientY}); if(points.size===1) last={x:e.clientX,y:e.clientY}; if(points.size===2) pinch=distance(); const now=Date.now(); if(now-lastTap<300) reset(); lastTap=now; });
  canvas.addEventListener("pointermove", e => { if(!points.has(e.pointerId)) return; const prev=points.get(e.pointerId); points.set(e.pointerId,{x:e.clientX,y:e.clientY}); if(points.size===1 && last){camera.x-=(e.clientX-prev.x)/camera.zoom;camera.y-=(e.clientY-prev.y)/camera.zoom;} else if(points.size===2){const d=distance();if(pinch>0)camera.zoom=Math.max(.35,Math.min(8,camera.zoom*d/pinch));pinch=d;} });
  const end=e=>{points.delete(e.pointerId);last=null;pinch=distance();}; canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);
  canvas.addEventListener("wheel",e=>{e.preventDefault();camera.zoom=Math.max(.35,Math.min(8,camera.zoom*Math.exp(-e.deltaY*.001)));},{passive:false});
}