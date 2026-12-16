// node build.cjs                 -> offline HTML
// node build.cjs profile.json    -> also build STL / GLB models
const fs=require('node:fs'), path=require('node:path');
const g=require('./geometry.js'),glb=require('./display.js');
const out=path.join(__dirname,'dist');
fs.mkdirSync(out,{recursive:true});
function read(name){return fs.readFileSync(path.join(__dirname,name),'utf8')}
const html=read('index.html').replace(/<script src="([\w.-]+)"><\/script>/g,(_,name)=>'<script>\n'+read(name)+'\n</script>');
fs.writeFileSync(path.join(out,'LensHoodDesigner.html'),html);
if(process.argv[2]){
 const params=JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
 const p={...g.initial,...params};
 const error=g.check(p);if(error)throw Error(error);
 const prefix=path.basename(process.argv[2],'.json').replace(/[^a-zA-Z0-9_-]/g,'_');
 for(const ring of [false,true]){
  const m=g.shell(p,ring),name=path.join(out,prefix+(ring?'-fit':'-hood'));
  fs.writeFileSync(name+'.stl',Buffer.from(g.binarySTL(m)),{flag:'wx'});
  fs.writeFileSync(name+'.glb',glb(m),{flag:'wx'});
 }
}
