// Run with node test.cjs (no package installation needed).
const assert=require('node:assert/strict');
const g=require('./geometry.js'), glb=require('./display.js');
const preset=require('./nikon-r3.json');
const base={...g.initial,...preset};
assert.deepEqual(base,g.initial);
function validate(p,ring=false){
 const m=g.shell(p,ring),n=m.V.length;
 const edges=new Map();
 let volume=0;
 for(const f of m.F){
  for(let i=0;i<3;i++){
   const u=f[i],v=f[(i+1)%3],key=Math.min(u,v)*n+Math.max(u,v);
   const sign=u<v?1:-1;
   if(edges.has(key)){assert.equal(edges.get(key),-sign);edges.set(key,0)}
   else edges.set(key,sign);
  }
  const [a,b,c]=f.map(i=>m.V[i]);
  volume+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);
 }
 assert(volume>0 && Number.isFinite(volume));
 assert.equal(n-edges.size+m.F.length,0);
 for(const dir of edges.values())assert.equal(dir,0);
 assert.equal(g.binarySTL(m).byteLength,84+50*m.F.length);
 const binary=glb(m);assert.equal(new DataView(binary.buffer).getUint32(0,true),0x46546c67);
 console.log(p.mode,p.mountType,p.form,ring?'fit':'hood',m.F.length,'triangles',Math.round(volume/6),'mm³');
}
validate(base);validate(base,true);
const fixed={...base,mode:'fixed'};
for(const p of [fixed,{...fixed,mode:'zoom',focal:70,diameter:14},
 {...fixed,mountType:'bayonet',n:3,rim:62,root:60,phase:22,arc:40,sw:23.5,sh:15.7,focal:35,pupil:28,diameter:17.5},
 {...fixed,mountType:'sleeve',rim:58,form:'round',base:10,pupil:25,diameter:18,focal:50},
 {...base,hand:-1,n:6,arc:20,rotation:30,wall:.9},
 {...base,mountType:'sleeve',rim:15,form:'round',flare:0},
 {...base,mountType:'bayonet',n:16,rim:160,root:157,arc:11}]){
 validate(p);
 if(p.mode==='manual')continue;
 const heights=g.heightProfile(p,1440),{Z}=g.derive(p);
 for(let i=0;i<heights.length;i++){
  assert(heights[i]>=Z+2-1e-7&&heights[i]<=p.cap+1e-7);
  for(let t=0;t<=30;t++){
   const z=Z+(heights[i]-Z)*t/30;
   assert(g.clearance(p,g.radiusAt(p,z),z,i/4)>-1e-6);
  }
 }
}
assert.deepEqual(g.heightProfile(fixed,720),g.heightProfile({...fixed,mode:'zoom',longEnd:300},720));
const low=g.heightProfile(fixed,720),high=g.heightProfile({...fixed,focal:50},720);
assert(high.every((v,i)=>v>=low[i]));
assert.throws(()=>g.shell({...fixed,focal:14}));
assert.throws(()=>g.shell({...fixed,mode:'zoom',longEnd:20}));
assert.throws(()=>g.shell({...base,lip:1}));
assert.throws(()=>g.shell({...base,n:16}));
assert.throws(()=>g.shell({...base,root:90}));
assert.throws(()=>g.shell({...base,phase:NaN}));
assert.throws(()=>g.shell({...base,slot:.7,play:.6}));
assert.throws(()=>g.shell({...base,wall:0}));
console.log('PASS');
