const PALETTE=[[8,39,59],[194,165,111],[42,91,66],[126,105,66],[28,103,72],[111,125,132]];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fract=v=>v-Math.floor(v);
function hash(x,y,seed){return fract(Math.sin(x*127.1+y*311.7+seed*74.7)*43758.5453);}
function noise(x,y,seed){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),a=hash(ix,iy,seed),b=hash(ix+1,iy,seed),c=hash(ix,iy+1,seed),d=hash(ix+1,iy+1,seed);return(a+(b-a)*sx)*(1-sy)+(c+(d-c)*sx)*sy;}
function fbm(x,y,seed){return noise(x,y,seed)*.57+noise(x*2.03,y*2.03,seed+17)*.28+noise(x*4.11,y*4.11,seed+43)*.15;}
function mix(a,b,t){return a+(b-a)*t;}
function makeTerrain(world){
 const scale=4,width=world.width*scale,height=world.height*scale,canvas=document.createElement("canvas");
 canvas.width=width;canvas.height=height;const ctx=canvas.getContext("2d",{alpha:false}),image=ctx.createImageData(width,height),data=image.data,seed=world.seed||1;
 const sample=(x,y)=>world.elevation[clamp(Math.floor(y),0,world.height-1)*world.width+clamp(Math.floor(x),0,world.width-1)]||0;
 for(let py=0;py<height;py++)for(let px=0;px<width;px++){
  const x=px/scale,y=py/scale,ix=Math.floor(x),iy=Math.floor(y),i=iy*world.width+ix,h=world.elevation[i],moist=world.moisture[i],biome=world.biome[i],water=biome===0||h<-.035,shore=!water&&h<.055,micro=fbm(x*.72,y*.72,seed)-.5,grain=hash(px,py,seed)-.5;
  const dx=sample(x+1,y)-sample(x-1,y),dy=sample(x,y+1)-sample(x,y-1),nx=-dx*3.2,ny=-dy*3.2,nz=1,inv=1/Math.hypot(nx,ny,nz),light=clamp((nx*-.42+ny*-.56+nz*.72)*inv,0,1),shade=.57+light*.58+micro*.18+grain*.025;
  const base=water?[7,34,52]:shore?[190,163,112]:PALETTE[biome]||PALETTE[2],altitude=clamp((h-.08)*.8,0,.7),dry=clamp((.35-moist)*.8,0,.22),depth=water?clamp((-.035-h)*.9,0,.55):0,detail=micro*.5+grain*.035;
  const r=water?mix(base[0],3,depth):mix(base[0],132,altitude*.55)+dry*35,g=water?mix(base[1],17,depth):mix(base[1],126,altitude*.45)-dry*14,b=water?mix(base[2],39,depth):mix(base[2],120,altitude*.3)-dry*27,p=(py*width+px)*4;
  data[p]=clamp((r+detail*18)*shade,0,255);data[p+1]=clamp((g+detail*15)*shade,0,255);data[p+2]=clamp((b+detail*11)*shade,0,255);data[p+3]=255;
 }
 ctx.putImageData(image,0,0);
 for(let y=1;y<world.height-1;y++)for(let x=1;x<world.width-1;x++){const i=y*world.width+x,water=world.biome[i]===0||world.elevation[i]<-.035;if(!water)continue;const land=world.biome[i-1]!==0||world.biome[i+1]!==0||world.biome[i-world.width]!==0||world.biome[i+world.width]!==0;if(land){ctx.fillStyle="rgba(208,207,167,.22)";ctx.fillRect(x*scale,y*scale,scale,scale);}}
 return{canvas,scale};
}
function roundedSegment(ctx,x1,y1,x2,y2,r,color,stroke){const dx=x2-x1,dy=y2-y1,a=Math.atan2(dy,dx),length=Math.hypot(dx,dy);ctx.save();ctx.translate((x1+x2)/2,(y1+y2)/2);ctx.rotate(a);ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-length/2,-r,length,r*2,r);ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=Math.max(.45,r*.12);ctx.stroke();}ctx.restore();}
function drawPlant(ctx,x,y,r){ctx.save();ctx.translate(x,y);ctx.strokeStyle="#173e2c";ctx.lineWidth=Math.max(.6,r*.12);ctx.lineCap="round";const branches=3+Math.min(4,Math.floor(r/3));for(let n=0;n<branches;n++){const a=-Math.PI/2+(n-(branches-1)/2)*.62,reach=r*(.7+(n%2)*.22),ex=Math.cos(a)*reach,ey=Math.sin(a)*reach;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(ex*.35,ey*.4,ex,ey);ctx.stroke();ctx.fillStyle=n%2?"#79c985":"#a0d77e";ctx.beginPath();ctx.ellipse(ex,ey,Math.max(.7,r*.23),Math.max(.45,r*.12),a,0,Math.PI*2);ctx.fill();}ctx.fillStyle="#d6c77c";ctx.beginPath();ctx.arc(0,0,Math.max(.7,r*.15),0,Math.PI*2);ctx.fill();ctx.restore();}
function drawOrganism(ctx,o,i,ox,oy,cell){
 const hue=Math.round((o.genomes[i*8+7]||.5)*360),scale=clamp(o.genomes[i*8+5]||1,.5,2.8),x=ox+o.x[i]*cell,y=oy+o.y[i]*cell,base=i*16,segments=[];
 for(let s=0;s<8;s++)segments.push({x:ox+o.segments[base+s*2]*cell,y:oy+o.segments[base+s*2+1]*cell});
 const head=segments[0]||{x,y},next=segments[1]||{x:x-cell,y},angle=Math.atan2(head.y-next.y,head.x-next.x),radius=Math.max(1.7,cell*.31*scale);
 ctx.save();ctx.globalAlpha=.22;ctx.strokeStyle="#000";ctx.lineWidth=radius*2.7;ctx.lineCap="round";ctx.beginPath();segments.forEach((p,s)=>s?ctx.lineTo(p.x+1.2,p.y+2):ctx.moveTo(p.x+1.2,p.y+2));ctx.stroke();ctx.restore();
 for(let s=7;s>=1;s--){const p=segments[s],q=segments[s-1],r=radius*(.83-.25*s/8);roundedSegment(ctx,p.x,p.y,q.x,q.y,r,"hsl("+hue+" 40% "+(38+s*2.1)+"%)","hsla("+hue+",55%,82%,.52)");ctx.fillStyle="hsla("+hue+",60%,88%,.38)";ctx.beginPath();ctx.arc(p.x,p.y,r*.28,0,Math.PI*2);ctx.fill();const a=Math.atan2(q.y-p.y,q.x-p.x),side=Math.max(1,r*.72);for(const sign of [-1,1]){const lx=p.x-Math.sin(a)*side*sign,ly=p.y+Math.cos(a)*side*sign;ctx.strokeStyle="hsla("+hue+",35%,72%,.82)";ctx.lineWidth=Math.max(.55,r*.16);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(lx,ly);ctx.stroke();}}
 ctx.save();ctx.translate(head.x,head.y);ctx.rotate(angle);ctx.fillStyle="hsl("+hue+" 48% 58%)";ctx.strokeStyle="hsl("+hue+" 55% 84%)";ctx.lineWidth=Math.max(.7,radius*.12);ctx.beginPath();ctx.ellipse(0,0,radius*1.35,radius*.92,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle="#07131a";for(const side of [-1,1]){ctx.beginPath();ctx.arc(radius*.65,side*radius*.43,Math.max(.7,radius*.19),0,Math.PI*2);ctx.fill();}ctx.strokeStyle="hsla("+hue+",50%,85%,.8)";ctx.lineWidth=Math.max(.55,radius*.1);for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(radius*.8,side*radius*.25);ctx.quadraticCurveTo(radius*1.7,side*radius*.75,radius*2,side*radius*.58);ctx.stroke();}ctx.restore();
 if(o.fusionId[i]){ctx.strokeStyle="#f6df91";ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(x,y,radius*2.1,0,Math.PI*2);ctx.stroke();}
}
export function createRenderer(canvas){
 const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw new Error("2D canvas unavailable");let terrain=null,terrainWorld=null;
 function resize(){const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(innerWidth*dpr);canvas.height=Math.round(innerHeight*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
 function draw(state,camera,showGrid=false){
  const w=innerWidth,h=innerHeight,world=state.world,cell=Math.min(w/world.width,h/world.height)*camera.zoom,ox=w/2-world.width*cell/2-camera.x*camera.zoom,oy=h/2-world.height*cell/2-camera.y*camera.zoom;
  ctx.fillStyle="#030a10";ctx.fillRect(0,0,w,h);if(terrainWorld!==world){terrain=makeTerrain(world);terrainWorld=world;}ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(terrain.canvas,ox,oy,world.width*cell,world.height*cell);ctx.restore();
  const t=state.tick||0;for(let n=0;n<Math.min(80,Math.floor(world.width*world.height*.006));n++){const x=hash(n,3,state.seed)*world.width,y=hash(n,7,state.seed)*world.height,i=Math.floor(y)*world.width+Math.floor(x);if(world.biome[i]!==0&&world.elevation[i]>=-.035)continue;ctx.fillStyle="rgba(116,203,205,.13)";ctx.fillRect(ox+x*cell,oy+y*cell,Math.max(.6,cell*(.35+hash(n,9,Math.floor(t/24))*1.2)),Math.max(.5,cell*.07));}
  if(showGrid&&cell>3){ctx.strokeStyle="#d7eee018";ctx.lineWidth=.5;for(let x=0;x<=world.width;x++)ctx.strokeRect(ox+x*cell,oy,0,world.height*cell);for(let y=0;y<=world.height;y++)ctx.strokeRect(ox,oy+y*cell,world.width*cell,0);}
  const p=state.plants;for(let i=0;i<p.count;i++)if(p.active[i])drawPlant(ctx,ox+p.x[i]*cell,oy+p.y[i]*cell,Math.max(1.2,Math.sqrt(p.biomass[i])*.28*cell));
  const o=state.organisms;for(let i=0;i<o.count;i++)if(o.active[i])drawOrganism(ctx,o,i,ox,oy,cell);
  ctx.fillStyle="#d9e8e4";ctx.font="10px ui-monospace,monospace";ctx.fillText("SEED "+state.seed+" / "+world.width+" × "+world.height,16,h-20);
 }
 resize();addEventListener("resize",resize);return{draw,resize};
}
