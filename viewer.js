// Orthographic orbit viewer. All mesh coordinates are in mm, Z points forward.
function makeViewer(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
 if(!gl){canvas.replaceWith('3D 预览需要 WebGL 2。仍可检查曲线并导出文件。');return {set(){},look(){}}}
 const program=gl.createProgram();
 function shader(kind,src){
  const s=gl.createShader(kind);
  gl.shaderSource(s,'#version 300 es\n'+src); gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s);
 }
 shader(gl.VERTEX_SHADER,`
 in vec3 position,normal;
 uniform mat3 view;
 uniform vec3 scale;
 uniform float middle;
 out vec3 n;
 void main(){
   vec3 q=view*(position-vec3(0.,0.,middle));
   gl_Position=vec4(q*scale,1.);
   n=view*normal;
 }`);
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec3 n;
 out vec4 color;
 void main(){
  vec3 N=normalize(n);
  float light=max(0.,dot(N,normalize(vec3(-.6,.8,.52))));
  float rim=pow(1.-abs(N.z),3.);
  float spec=pow(max(0.,dot(N,normalize(vec3(-.6,.7,1.)))),22.);
  float shade=.115+.23*light+.12*spec+.13*rim+.06*max(0.,N.x);
  color=vec4(shade*vec3(.87,.96,1.08),1.);
 }`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
 const uniform=key=>gl.getUniformLocation(program,key);
 const buffers={};
 for(const name of ['position','normal']){
  const attr=gl.getAttribLocation(program,name);buffers[name]=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers[name]);gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr,3,gl.FLOAT,false,0,0);
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
 let a=.56,b=.58,zoom=1,count=0,radius=1,middle=0;
 function draw(){
  const s=Math.sin(a),c=Math.cos(a),u=Math.sin(b),v=Math.cos(b);
  const dpr=Math.min(2,devicePixelRatio||1);
  const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const k=Math.min(w,h)*zoom*.88/radius;
  gl.uniformMatrix3fv(uniform('view'),false,[c,-s*u,s*v,s,c*u,-c*v,0,v,u]);
  gl.uniform3f(uniform('scale'),k/w,k/h,-.85/radius);
  gl.uniform1f(uniform('middle'),middle);
  gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
 }
 let last;
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=e};
 canvas.onpointermove=e=>{if(last&&last.pointerId===e.pointerId){a-=(e.clientX-last.clientX)*.012;b=Math.max(-Math.PI/2,Math.min(Math.PI/2,b+(e.clientY-last.clientY)*.012));last=e;draw()}};
 canvas.onlostpointercapture=()=>{last=null};
 canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.45,Math.min(5,zoom*Math.exp(-e.deltaY*.001)));draw()};
 new ResizeObserver(draw).observe(canvas);
 return {
  look(yaw,pitch){a=yaw;b=pitch;zoom=1;draw()},
  set({V,F}){
   const xyz=new Float32Array(V.length*3),norm=new Float32Array(xyz.length),indices=new Uint32Array(F.length*3);
   let max=0;V.forEach((v,i)=>{xyz.set(v,i*3);max=Math.max(max,v[2])});
   middle=max/2;radius=0;for(const [x,y,z] of V)radius=Math.max(radius,Math.hypot(x,y,z-middle));
   F.forEach((f,i)=>{
    indices.set(f,3*i);
    const [a,b,c]=f.map(k=>V[k]);
    const u=b.map((t,j)=>t-a[j]),v=c.map((t,j)=>t-a[j]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const len=Math.hypot(...n)||1;
    for(const k of f)for(let j=0;j<3;j++)norm[k*3+j]+=n[j]/len;
   });
   for(const [key,data] of [['position',xyz],['normal',norm]]){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffers[key]);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
   }
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
   count=indices.length;draw();
  }
 };
}
