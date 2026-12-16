function glb({V,F}){
 const pos=new Float32Array(V.length*3), normal=new Float32Array(pos.length);
 const ind=new Uint32Array(F.length*3);
 let max=[-1,-1,-1],min=[1,1,1];
 V.forEach(([x,y,z],i)=>{let pt=[x/1e3,z/1e3,-y/1e3];pos.set(pt,3*i);for(let k=0;k<3;k++){min[k]=Math.min(min[k],pos[3*i+k]);max[k]=Math.max(max[k],pos[3*i+k])}});
 F.forEach(([a,b,c],i)=>{
  ind.set([a,b,c],3*i);let u=V[b].map((v,k)=>v-V[a][k]),v=V[c].map((v,k)=>v-V[a][k]);
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],d=Math.hypot(...n);
  for(let k of [a,b,c]){normal[k*3]+=n[0]/d;normal[k*3+1]+=n[2]/d;normal[k*3+2]-=n[1]/d}
 });
 for(let i=0;i<pos.length;i+=3){let d=Math.hypot(normal[i],normal[i+1],normal[i+2]);for(let j=0;j<3;j++)normal[i+j]/=d||1}
 let n=pos.byteLength,size=2*n+ind.byteLength;
 let doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2,material:0}]}],materials:[{pbrMetallicRoughness:{baseColorFactor:[.055,.063,.077,1],metallicFactor:.12,roughnessFactor:.56}}],buffers:[{byteLength:size}],bufferViews:[{buffer:0,byteLength:n},{buffer:0,byteOffset:n,byteLength:n},{buffer:0,byteOffset:2*n,byteLength:ind.byteLength}],accessors:[{bufferView:0,componentType:5126,count:V.length,type:'VEC3',min,max},{bufferView:1,componentType:5126,count:V.length,type:'VEC3'},{bufferView:2,componentType:5125,count:ind.length,type:'SCALAR'}]};
 let txt=JSON.stringify(doc);txt+=' '.repeat((4-txt.length%4)%4);let len=txt.length;
 let data=new Uint8Array(28+len+size);
 new Uint32Array(data.buffer,0,5).set([0x46546c67,2,data.length,len,0x4e4f534a]);
 data.set(new TextEncoder().encode(txt),20);
 new Uint32Array(data.buffer,len+20,2).set([size,0x004e4942]);let at=len+28;
 for(let a of [pos,normal,ind]){data.set(new Uint8Array(a.buffer),at);at+=a.byteLength}
 return data;
}
if(typeof module!=='undefined')module.exports=glb;
