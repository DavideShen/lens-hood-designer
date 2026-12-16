const $=id=>document.getElementById(id);
const viewer=makeViewer($('viewport'));
let p={...initial},ring=false,timer;
const sensors=[[36,24],[23.5,15.7],[22.3,14.9],[17.3,13],[13.2,8.8],[43.8,32.9]];
const presets={
 nikon:{},zoom:{mode:'zoom'},
 tele:{mode:'zoom',focal:70,diameter:14},
 demo:{mode:'fixed',mountType:'bayonet',n:3,sw:23.5,sh:15.7,rim:62,root:60,phase:22,arc:40,focal:35,pupil:28,diameter:17.5},
 tube:{mode:'fixed',mountType:'sleeve',rim:58,base:10,form:'round',pupil:25,diameter:18,focal:50}
};
for(const [k,[v,min,max,step,text,group]] of Object.entries(fields)){
 const input=document.createElement('input'),label=document.createElement('label');
 Object.assign(input,{id:'f_'+k,value:v,type:'number',min,max,step,title:min+' – '+max});
 label.append(text,input);$(k==='focal'?'focalRow':group).append(label);
 input.oninput=()=>{if(k==='sw'||k==='sh')$('sensor').selectedIndex=6;change()};
}
for(const k of Object.keys(choices))$(k).onchange=change;
for(const f of [24,28,35,50,70,85,135,200,300]){
 const btn=document.createElement('button');btn.textContent=f;btn.title=f+' mm';
 btn.onclick=()=>{$('f_focal').value=f;change()};$('quick').append(btn);
}
$('sensor').onchange=()=>{const size=sensors[$('sensor').selectedIndex];if(size){$('f_sw').value=size[0];$('f_sh').value=size[1];change()}else $('optics').parentElement.open=true};
$('estimate').onclick=()=>{
 const N=$('aperture').valueAsNumber,d=$('f_focal').valueAsNumber/N;
 if(!Number.isFinite(d)||N<.5||N>128||d<1||d>250){$('error').textContent='请检查光圈值，估算入瞳直径需在 1–250 mm 之间';return}
 $('f_diameter').value=d.toFixed(2);change();
};
function change(){
 $('preset').value='custom';lock(true);clearTimeout(timer);timer=setTimeout(render,140);
}
function lock(flag){for(const name of ['stl','glb','save'])$(name).disabled=flag}
function apply(settings){
 const next={...initial};
 if(!settings||typeof settings!=='object'||Array.isArray(settings))throw Error('需要参数对象');
 for(const key of Object.keys(settings)){
  if(!Object.hasOwn(initial,key))throw Error('未知参数 '+key);
  next[key]=settings[key];
 }
 const problem=check(next);if(problem)throw Error(problem);
 for(const key in fields)$('f_'+key).value=next[key];
 for(const key in choices)$(key).value=next[key];
 const pos=sensors.findIndex(([w,h])=>w===next.sw&&h===next.sh);
 $('sensor').selectedIndex=pos<0?6:pos;render();
}
$('preset').onchange=()=>{ring=false;apply(presets[$('preset').value]);viewer.look(.56,.58)};
$('reset').onclick=()=>{$('preset').value='nikon';$('preset').onchange()};
function chart(h){
 const top=Math.max(...h),v=Math.min(...h),s=h[h.length/4];
 const line=h.slice(0,h.length/2+1).filter((_,i)=>i%4===0).map((n,i)=>
   (8+i*8*304/h.length).toFixed(2)+','+(60-53*n/top).toFixed(2)).join(' ');
 $('curve').innerHTML='<svg viewBox="0 0 320 79" aria-label="罩口高度随角度变化"><polygon points="8,60 '+line+' 312,60" fill="#c0ded1"/><polyline points="'+line+'" fill="none" stroke="#157361" stroke-width="2"/><g font-size="10" fill="#28584d"><text x="8" y="74">上</text><text x="160" y="74" text-anchor="middle">侧面</text><text x="312" y="74" text-anchor="end">下</text></g></svg>';
 $('readout').textContent='上 '+top.toFixed(1)+'  /  侧 '+s.toFixed(1)+'  /  最低 '+v.toFixed(1)+' mm';
 if(p.mode!=='manual')$('readout').textContent+=' · 对角 '+fov(p)[2].toFixed(1)+'°';
}
function render(){
 clearTimeout(timer);lock(true);
 for(const k in fields)p[k]=$('f_'+k).valueAsNumber;
 for(const k in choices)p[k]=k==='hand'?Number($(k).value):$(k).value;
 const auto=p.mode!=='manual',sleeve=p.mountType==='sleeve';
 $('automatic').hidden=!auto;$('manualBox').hidden=auto;$('petal').hidden=p.form==='round';
 $('lugs').hidden=sleeve;$('catchBox').hidden=p.mountType!=='detent';$('zoom').hidden=p.mode!=='zoom';
 $('ring').className=ring?'on':'';$('hood').className=ring?'':'on';
 $('curve').hidden=$('readout').hidden=ring;
 $('title').textContent=ring?'接口试配环':p.form==='petal'?'花瓣遮光罩':'圆形遮光罩';
 $('status').textContent=auto?(p.focal+(p.mode==='zoom'?'–'+p.longEnd:'')+' mm · '+p.sw+' × '+p.sh+' mm'):'手动轮廓 · '+($('preset').value==='nikon'?'NIKON 28–300 R3':'自定义');
 $('stl').textContent=ring?'导出试配环 STL':'导出罩体 STL';
 for(const btn of $('quick').children)btn.className=Number(btn.textContent)===p.focal?'on':'';
 try{
  const error=check(p,ring);if(error)throw Error(error);
  const {R,T,H}=derive(p);
  $('mountInfo').textContent=sleeve?'套筒内径 '+(2*R).toFixed(2)+' mm。无锁紧机构，需另配衬垫固定。':
   '套口 Ø'+(2*R).toFixed(2)+' · 爪尖 Ø'+(2*T).toFixed(2)+' · 爪厚 '+H.toFixed(2)+' mm。按镜头卡轨实测，不能用滤镜口径代替。';
  if(p.mountType==='detent')detail();
  const mesh=shell(p,ring,true);
  if(!ring)chart(heightProfile(p,720));
  const bounds=[0,1,2].map(k=>{
   let lo=Infinity,hi=-Infinity;for(const v of mesh.V){lo=Math.min(lo,v[k]);hi=Math.max(hi,v[k])}return hi-lo;
  });
  $('dims').textContent=bounds.map(v=>v.toFixed(1)).join(' × ')+' mm';
  let note=auto&&!ring?'按 '+p.focal+' mm 估算。'+(p.mode==='zoom'?'长端作区间标记，入瞳固定，需复核变焦后的四角。':'使用更短焦距前请卸下专用罩。'):'';
  if(auto&&!ring&&bounds[2]>=p.cap-.05)note+=' 已达到限高，可调高上限。';
  if(p.wall>p.band+0.3||p.flare>1)note+=' 外扩较陡，请检查悬垂。';
  $('warn').textContent=note;
  $('error').textContent='';$('viewport').style.opacity=1;viewer.set(mesh);lock(false);
 }catch(e){
  $('error').textContent=e.message;$('dims').textContent='当前参数无效，预览暂停';
  $('warn').textContent='';$('viewport').style.opacity=.17;$('curve').hidden=$('readout').hidden=true;
  if(auto)$('optics').parentElement.open=true;
 }
}
function download(name,data,mime){
 const a=document.createElement('a');a.download=name;
 a.href=URL.createObjectURL(new Blob([data],{type:mime}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function nameOfPart(){
 if(ring)return 'fit-'+p.rim;
 return 'hood-'+p.form+'-'+(p.mode==='manual'?'manual':p.focal+(p.mode==='zoom'?'-'+p.longEnd:'')+'mm');
}
$('stl').onclick=()=>download(nameOfPart()+'.stl',binarySTL(shell(p,ring)),'model/stl');
$('glb').onclick=()=>download(nameOfPart()+'.glb',glb(shell(p,ring)),'model/gltf-binary');
$('save').onclick=()=>download(nameOfPart()+'.json',JSON.stringify(p,null,2),'application/json');
$('load').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{if(f.size>65536)throw Error('参数文件过大');const config=JSON.parse((await f.text()).replace(/^\uFEFF/,''));$('preset').value='custom';apply(config)}
 catch(err){$('error').textContent='导入失败，保留原参数。'+err.message}finally{e.target.value=''}
};
$('hood').onclick=()=>{ring=false;render();viewer.look(.56,.58)};
$('ring').onclick=()=>{ring=true;render();viewer.look(.5,-1.1)};
$('iso').onclick=()=>viewer.look(.56,.58);$('sideView').onclick=()=>viewer.look(Math.PI/2,0);$('back').onclick=()=>viewer.look(0,-Math.PI/2);

function detail(){
 const {R,T}=derive(p), len=T*rad*p.arc;
 const span=Math.min(len,p.notch+p.offset+2), X=t=>p.hand>0?308-296*t/span:12+296*t/span;
 const Y=r=>85-(R-r)*53/(R-T);
 let pts=[],cap=[],lower=[];
 for(let j=0;j<=480;j++){
   const t=j*span/480, v=relief(p,p.phase+p.hand*(p.arc/2-t/(T*rad))), x=X(t);
   pts.push(x.toFixed(2)+','+Y(v.end).toFixed(2));
   if(t<=p.offset+.52){cap.push(pts[j]);lower.unshift(x.toFixed(2)+','+Y(v.end+v.added).toFixed(2))}
 }
 const x=X(p.offset*.76), y=Y(T+p.depth-p.lip), label=p.hand>0?243:77;
 const b=X(p.offset+p.notch*.5),w=296*Math.min(2.3,p.notch*.62)/span,h=Y(T+p.depth)-8;
 document.querySelector('#cut svg').innerHTML='<g font-size="11" font-family="Microsoft YaHei, sans-serif"><text x="160" y="13" text-anchor="middle" fill="#484d50">卡爪端部展开 · 径向放大</text><polygon points="'+pts.join(' ')+' '+X(span)+',92 '+X(0)+',92" fill="#353d46"/><polygon points="'+cap.concat(lower).join(' ')+'" fill="#009777"/><rect x="'+(b-w/2)+'" y="23" width="'+w+'" height="'+Math.max(4,h-23)+'" rx="3" stroke="#c77816" stroke-width="1.4" stroke-dasharray="4 2" fill="#ffcb701c"/><path d="M'+x+','+(y+3)+' L'+x+',19 H'+label+'" fill="none" stroke="#008363" stroke-width="1.5"/><text x="'+label+'" y="31" text-anchor="middle" fill="#00674f">挡肩</text><text x="160" y="105" fill="#34383d" text-anchor="middle">槽长 '+p.notch.toFixed(2)+' mm　·　挡肩高 '+p.lip.toFixed(2)+' mm</text></g>';
}

apply({});
