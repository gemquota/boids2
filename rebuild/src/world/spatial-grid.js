export function createSpatialGrid(width, height, cellSize, capacity) {
  const cols=Math.ceil(width/cellSize), rows=Math.ceil(height/cellSize), heads=new Int32Array(cols*rows), next=new Int32Array(capacity);
  function rebuild(x,y,active,count) {
    heads.fill(-1);
    for(let i=0;i<count;i++) if(active[i]) {
      const cx=Math.max(0,Math.min(cols-1,Math.floor(x[i]/cellSize))), cy=Math.max(0,Math.min(rows-1,Math.floor(y[i]/cellSize))), cell=cy*cols+cx;
      next[i]=heads[cell]; heads[cell]=i;
    }
  }
  function visit(x,y,radius,callback) {
    const minX=Math.max(0,Math.floor((x-radius)/cellSize)),maxX=Math.min(cols-1,Math.floor((x+radius)/cellSize));
    const minY=Math.max(0,Math.floor((y-radius)/cellSize)),maxY=Math.min(rows-1,Math.floor((y+radius)/cellSize)),r2=radius*radius;
    for(let cy=minY;cy<=maxY;cy++) for(let cx=minX;cx<=maxX;cx++) for(let i=heads[cy*cols+cx];i!==-1;i=next[i]) {
      const dx=gridX[i]-x,dy=gridY[i]-y;if(dx*dx+dy*dy<=r2)callback(i,dx,dy);
    }
  }
  let gridX=null,gridY=null;
  return {rebuild(x,y,active,count){gridX=x;gridY=y;rebuild(x,y,active,count);},visit,cellSize,cols,rows};
}
