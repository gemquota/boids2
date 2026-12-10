export const INPUTS=4,HIDDEN=4,OUTPUTS=2,WEIGHTS=30;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createController(rng){const w=new Float32Array(WEIGHTS);for(let i=0;i<w.length;i++)w[i]=rng.range(-.7,.7);return w;}
export function validateController(w,offset=0){if(!w||w.length-offset<WEIGHTS)return false;for(let i=0;i<WEIGHTS;i++)if(!Number.isFinite(w[offset+i])||Math.abs(w[offset+i])>4)return false;return true;}
export function mutateController(parent,rng,rate=.035){if(!validateController(parent))throw new TypeError("Invalid neural controller");const child=parent.slice();for(let i=0;i<child.length;i++)if(rng.next()<rate)child[i]=clamp(child[i]+rng.range(-.35,.35),-4,4);return child;}
export function inheritController(a,b,rng){if(!validateController(a)||!validateController(b))throw new TypeError("Invalid parental controller");const child=new Float32Array(WEIGHTS);for(let i=0;i<WEIGHTS;i++)child[i]=rng.next()<.5?a[i]:b[i];return child;}
export function evaluateController(w,input,out=new Float32Array(2),offset=0,hidden=new Float32Array(4)){for(let h=0;h<4;h++){let s=w[offset+16+h];for(let i=0;i<4;i++)s+=w[offset+h*4+i]*input[i];hidden[h]=Math.tanh(s);}for(let n=0;n<2;n++){let s=w[offset+28+n];for(let h=0;h<4;h++)s+=w[offset+20+n*4+h]*hidden[h];out[n]=Math.tanh(s);}return out;}
