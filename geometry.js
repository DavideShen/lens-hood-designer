// Inputs in millimetres and degrees. +Z points away from the camera.
// Field definitions: default, lower bound, upper bound, UI increment, label, group.
const fields={
 focal:[28,3,2000,1,'实际焦距 / 短端','optics'],
 longEnd:[300,3,2000,1,'使用长端','zoom'],
 sw:[36,3,120,.1,'感光面宽','optics'],sh:[24,2,120,.1,'感光面高','optics'],
 pupil:[38,0,500,1,'入瞳距底面向后','optics'],diameter:[8,1,250,.1,'有效入瞳直径','optics'],
 margin:[1.5,0,20,.1,'径向安全余量','optics'],cap:[130,5,400,1,'总高度上限','optics'],
 rim:[81,15,300,.05,'安装凸缘 / 镜筒外径','mount'],
 clear:[.24,0,3,.01,'单边间隙','mount'],band:[2.48,1.1,12,.1,'底圈壁厚','mount'],
 base:[6.2,6.2,50,.1,'底圈最小高度','mount'],
 root:[79,12,299,.05,'槽底直径','lugs'],slot:[1.65,.7,12,.05,'槽宽','lugs'],
 face:[2.85,0,28,.05,'前端面到槽前边','lugs'],tip:[.3,0,3,.01,'爪尖单边间隙','lugs'],
 play:[.32,0,3,.01,'轴向余量','lugs'],n:[4,1,16,1,'等分卡爪数','lugs'],
 arc:[30.5,3,300,.25,'单爪圆心角 °','lugs'],phase:[27.75,-360,360,.25,'第一爪中心角 °','lugs'],
 turn:[45,-180,180,.5,'双线标记角度 °','lugs'],
 offset:[.55,.5,25,.05,'挡肩长度','catch'],lip:[.3,.05,6,.05,'挡肩高度','catch'],
 notch:[4.5,1.6,45,.1,'定位槽弧长','catch'],depth:[.65,.05,6,.05,'径向槽深','catch'],
 high:[39,5,400,.5,'长瓣 / 筒高','manual'],side:[23,5,400,.5,'短瓣高度','petal'],
 valley:[13.5,5,400,.5,'谷底高度','petal'],flat:[17,0,60,.5,'长瓣平台半角 °','petal'],
 cut:[54,8,82,.5,'谷底方位 °','petal'],
 wall:[1.85,.9,10,.05,'罩壁厚度','shape'],flare:[.65,0,2,.05,'外扩初始斜率','shape'],
 bend:[29,2,300,1,'外扩衰减长度','shape'],rotation:[0,-180,180,.5,'罩体相对卡口旋转 °','shape'],
 marks:[.39,0,1.5,.05,'外壁标记凸高','shape']
};
const choices={mountType:['detent','bayonet','sleeve'],mode:['manual','fixed','zoom'],form:['petal','round'],hand:[1,-1]};
const initial={...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v[0]])),mountType:'detent',mode:'manual',form:'petal',hand:1};
const rad=Math.PI/180;
const wrapAngle=(a,n)=>((a+n/2)%n+n)%n-n/2;
function derive(p){
 const sleeve=p.mountType==='sleeve',R=p.rim/2+p.clear,T=sleeve?R:p.root/2+p.tip;
 const B=R+p.band,H=sleeve?1.33:p.slot-p.play,seat=sleeve?0:p.face+H+.25;
 return {R,T,B,H,seat,Z:Math.max(p.base,seat+.95,H+1.3)};
}
function check(p,ring=false){
 for(const [k,[,lo,hi,,label]] of Object.entries(fields)){
  if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi)return label+' 应在 '+lo+' 至 '+hi+' 之间';
 }
 for(const k in choices)if(!choices[k].includes(p[k]))return '未知选项 '+k;
 const {R,T,H,Z}=derive(p);
 if(!Number.isInteger(p.n))return '卡爪数须为整数';
 if(p.mountType!=='sleeve'){
  if(H<.62)return '槽宽减去轴向余量需至少 0.62 mm';
  if(p.rim/2-T<.15||R-T<.3)return '爪尖与凸缘的径向咬合不足，请核对外径、槽底和爪尖间隙';
  if(p.arc>=360/p.n-1)return '卡爪相互重叠，请减小单爪角度或卡爪数';
  if(T*rad*p.arc<2)return '单爪圆弧太短，请增大圆心角';
  if(p.mountType==='detent'){
   if(p.depth>R-T+1e-7||p.lip>p.depth)return '需满足 挡肩高度 ≤ 槽深 ≤ 卡爪伸出量 '+(R-T).toFixed(2)+' mm';
   if(p.offset+p.notch+Math.max(1,T*rad*1.55)>p.arc*T*rad)return '挡肩和定位槽放不下，请增大单爪圆心角或缩短定位槽';
  }
 }
 if(ring)return '';
 if(p.sw<p.sh)return '感光面宽度应不小于高度，竖构图请随相机一起旋转';
 if(p.mode==='zoom'&&p.longEnd<p.focal)return '使用长端不能小于短端';
 if(p.mode==='manual'){
  if(p.high<Z+2)return '总高需要大于底圈高度至少 2 mm';
  if(p.form==='petal'&&(p.flat>=p.cut-2||p.valley<Z+2||p.valley>p.side||p.side>p.high))return '检查平台角与谷底角，且底圈高 + 2 ≤ 谷底 ≤ 短瓣 ≤ 长瓣';
 }else if(p.cap<Z+2)return '请提高总高度上限';
 return '';
}
function radiusAt(p,z){
 const {R,Z}=derive(p),d=Math.max(0,z-Z);
 return R+.62+p.flare*d/(1+d/p.bend);
}
function fov(p){return [p.sw,p.sh,Math.hypot(p.sw,p.sh)].map(size=>2*Math.atan(size/(2*p.focal))/rad)}
// Distance from the wall to the rectangular chief-ray footprint, less the pupil radius.
function clearance(p,r,z,a){
 const s=(p.pupil+z)/(2*p.focal);
 const dx=Math.max(0,Math.abs(r*Math.sin(a*rad))-p.sw*s);
 const dy=Math.max(0,Math.abs(r*Math.cos(a*rad))-p.sh*s);
 return Math.hypot(dx,dy)-p.diameter/2-p.margin;
}
function heightProfile(p,N){
 const {Z,R,T,H}=derive(p), heights=[],ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
 const corner=Math.atan2(p.sw,p.sh)/rad;
 if(p.mode!=='manual'){
  const diag=Math.hypot(p.sw,p.sh)/(2*p.focal);
  if(Math.min(T-diag*(p.pupil+H+.23),R-diag*(p.pupil+Z))<p.diameter/2+p.margin)
    throw Error('底圈可能挡光。请核对入瞳位置、直径和实际焦距，或改用更大接口。');
 }
 for(let i=0;i<N;i++){
  const a=360*i/N, b=Math.abs(wrapAngle(a,180));
  if(p.mode==='manual'){
   heights.push(p.form==='round'?p.high:b<p.cut?p.high-(p.high-p.valley)*ease((b-p.flat)/(p.cut-p.flat)):
     p.valley+(p.side-p.valley)*ease((b-p.cut)/(89-p.cut)));
   continue;
  }
  const angle=p.form==='round'?corner:a;
  const fits=z=>clearance(p,radiusAt(p,z),z,angle)>=0;
  let lo=Z+2,hi=p.cap;
  if(!fits(lo))throw Error('当前视场过宽，底圈之后不足 2 mm。请核实尺寸或焦距。');
  if(fits(hi))lo=hi;
  else for(let k=0;k<22;k++){const mid=(lo+hi)/2;if(fits(mid))lo=mid;else hi=mid}
  heights.push(lo);
 }
 if(p.mode!=='manual'&&p.form==='petal'){
  // Limit the edge slope and round transitions, always staying below the local bound.
  const step=2*Math.PI*R/N*2.25;
  for(const sign of [1,-1])for(let j=0;j<2*N;j++){
    const i=(2*N+sign*j)%N;
    heights[i]=Math.min(heights[i],heights[(i-sign+N)%N]+step);
  }
  const w=Math.max(1,Math.round(N/160));
  return heights.map((h,i)=>{
   let v=0;for(let k=-w;k<=w;k++)v+=heights[(i+k+N)%N];
   return Math.min(h,v/(2*w+1));
  });
 }
 return heights;
}
// Arc length is measured at the uncut lug tip T. One pocket per lug. Raised exit shoulder and smooth approach.
function relief(p,a) {
 const {R,T}=derive(p), period=360/p.n;
 const wrap=((a-p.phase+period/2)%period+period)%period-period/2;
 const t=(p.arc/2-p.hand*wrap)*T*rad;
 const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
 const extent=R-T;
 const amount=ease((p.arc/2-Math.abs(wrap))/Math.min(1.55,p.arc*.32));
 const plain=extent*amount;
 if(p.mountType==='sleeve')return {end:R,lug:0,added:0};
 if(p.mountType==='bayonet')return {end:R-plain,lug:amount,added:0};
 // t=0 at the nose. Ramp up, crest, drop into recess, then rise to main land.
 const ramp=Math.min(1.24,p.offset*.60);
 const runIn=ease(t/ramp);
 const floor=extent-p.depth;
 const shoulder=p.lip*(1-ease((t-p.offset)/Math.min(.48,p.offset*.55)));
 const backWall=p.depth*ease((t-p.offset-p.notch+.52)/.52);
 const farEnd=ease((p.arc*T*rad-t)/(T*rad*1.55));
 const proj=(floor+shoulder+backWall)*runIn*farEnd;
 return {end:R-proj,lug:proj/extent,original:R-plain,added:shoulder*runIn*farEnd};
}
function shell(p,ring=false,preview=false){
 if(check(p,ring))throw Error(check(p,ring));
 const {R,T,B,H,seat,Z}=derive(p),V=[],F=[],N=preview?1440:Math.max(1440,Math.ceil(R/12)*360 - 360);
 const heights=ring?null:heightProfile(p,N);
 const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 const wrap=(deg,period=360)=>((deg+period/2)%period+period)%period-period/2;
 const radius=z=>radiusAt(p,z);

 for(let i=0;i<N;i++){
  let a=360*i/N, x=Math.sin(rad*a),y=Math.cos(rad*a);
  let {lug,end}=relief(p,a);
  const mark=(v,w)=>ease((w-Math.abs(wrap(a-v)))/.95);
  const raised=p.marks*(mark(p.rotation,1.65)+(p.mountType==='sleeve'?0:mark(p.turn-2,1.22)+mark(p.turn+2,1.22)));
  let points=[];
  const P=(r,z)=>points.push([r*x,r*y,z]);
  // From rear perimeter up the exterior, over rim, down the interior.
  P(B-.28,0);P(B,.3);P(B,.64);P(B+raised,1.15);P(B+raised,3.9);P(B,4.45);
  P(B,4.72);P(B-.18,4.93);P(B-.18,5.19);P(B,5.4);
  P(B,Z-.2);
  if(ring){
   P(B-.25,Z);P(R+.22,Z);P(R,Z-.23);
  }else{
   const h=heights[((i-Math.round(p.rotation*N/360))%N+N)%N];
   let w=p.wall;
   P(radius(Z)+w,Z+.18);
   for(let j=1;j<=22;j++){
    let z=Z+.18+(h-.66-Z-.18)*j/22;P(radius(z)+w,z);
   }
   P(radius(h-.16)+w-.13,h-.16);P(radius(h)+w-.44,h);
   P(radius(h)+.38,h);P(radius(h-.13)+.11,h-.13);P(radius(h-.36),h-.36);
   for(let j=20;j>=0;j--){let z=Z+(h-.36-Z)*j/21;P(radius(z),z)}
   P(R+.1,Z-.56);P(R,Z-.81);
  }
  P(R,H+.23);P(R-.10*lug,H+.075);P(end+.13*lug,H);P(end,H-.14);
  P(end,.27);P(end+.19,0);
  V.push(...points);
 }
 // Clockwise around Z, so use profile direction first.
 const L=V.length/N;
 for(let i=0;i<N;i++)for(let j=0;j<L;j++){
  let a=i*L+j,b=i*L+(j+1)%L,c=((i+1)%N)*L+j,d=((i+1)%N)*L+(j+1)%L;
  F.push([a,b,d],[a,d,c]);
 }
 return {V,F};
}
function binarySTL({V,F}){
 const buf=new ArrayBuffer(84+50*F.length),d=new DataView(buf);
 let i=84;d.setUint32(80,F.length,true);
 const put=x=>{d.setFloat32(i,x,true);i+=4};
 for(let f of F){
  const [a,b,c]=f.map(j=>V[j]),u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],s=Math.hypot(...n);
  if(s<1e-10)throw Error('degenerate triangle');
  n.forEach(k=>put(k/s));a.forEach(put);b.forEach(put);c.forEach(put);i+=2;
 }
 return buf;
}
if(typeof module!=='undefined')module.exports={fields,choices,clearance,fov,heightProfile,radiusAt,relief,shell,derive,check,initial,binarySTL};
