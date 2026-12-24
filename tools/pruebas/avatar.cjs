/* Headless regression suite: no browser/network required. Run from any cwd. */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..');
let now=0, raf=[];
class El {
 constructor(){this.children=[];this.attrs={};this.style={};this.dataset={};this.isConnected=true;this._html='';this.writes=0;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 getAttribute(k){return this.attrs[k];}
 set innerHTML(s){this.children=[];this._html=s;this.writes++;}
 get innerHTML(){return this._html+this.children.map(e=>e.innerHTML).join('');}
 appendChild(e){this.children.push(e);return e;}
 contains(e){return this===e||this.children.some(x=>x.contains(e));}
 querySelector(s){return s==='video'?null:new El();}
}
const ctx=vm.createContext({window:{},location:{protocol:'https:'},document:{createElementNS:()=>new El(),createElement:()=>new El()},fetch:async()=>({ok:true,json:async()=>[]}),performance:{now:()=>now},requestAnimationFrame(f){raf.push(f);return raf.length;}});
for(const name of ['data.js','animations/models/male.js','anim.js'])vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),ctx);
const V=ctx.window.INHIIT40,A=ctx.window.Anim;
// el <style> lleva los colores de respaldo de los dos personajes (temas): se mira solo el dibujo
const body=s=>s.replace(/<style>[\s\S]*?<\/style>/g,'');
let count=0;
for(const id of Object.keys(V.exercises))for(let i=0;i<=48;i++){
 const phase=i/48,f=V.render(id,phase),m=V.render(id,phase,{model:'male'});
 for(const s of [f,m]){assert(s.startsWith('<svg'));assert(!/NaN|Infinity|undefined/.test(s),id);assert(s.includes('<path'));count++;}
 assert(f!==m,'no male artwork: '+id);
 assert(body(m).includes('#357c87'),'missing male outfit '+id);
}
const json=JSON.stringify;
for(const id of ['squats','russian_twist_easy','russian_twist_hard','lunge_twist'])for(let viewIndex=0;viewIndex<2;viewIndex++)assert.equal(json(V.pose(id,.25,{viewIndex})),json(V.pose(V.exercises[id].views[viewIndex],.25)));
let el=new El(),R=A.mount(el,'lunge_twist',{side:'R'}),L=A.mount(new El(),'lunge_twist',{side:'L'});assert(!R.modern.mirror&&L.modern.mirror);
let combo=el.children[0];A.setPaused(el,true);function step(t){now=t;let q=raf;raf=[];q.forEach(f=>f(now));}
step(100);let n=combo.children[0].writes;step(200);step(300);assert.equal(combo.children[0].writes,n,'paused combo rendered');
A.setModel('male');assert.equal(A.getModel(),'male');assert(body(combo.children[0].innerHTML).includes('#357c87'));A.setModel('female');assert(!body(combo.children[0].innerHTML).includes('#357c87'));A.setPaused(el,false);step(400);
let x=new El(),one=A.mount(x,'push_ups');step(450);let writes=one.svg.writes;step(455);assert.equal(one.svg.writes,writes,'throttle failed');step(495);assert(one.svg.writes>writes);
A.setClassic(true);assert(A.isClassic());A.setClassic(false);
for(const t of [.625,.75,.875]){
 const q=V.pose('up_down_push_ups',t),s=q.arms[1].root,w=q.legs[1].w,h=q.h,d=[w[0]-s[0],w[1]-s[1]];
 const k=((h[0]-s[0])*d[0]+(h[1]-s[1])*d[1])/(d[0]*d[0]+d[1]*d[1]);
 assert(Math.abs(h[1]-(s[1]+k*d[1]))<15,'pelvis alignment');
 assert(q.legs.every(l=>l.k[1]+16<733),'knee unexpectedly on floor');
}
console.log('PASS',count,'SVG frames, both avatars; alias pose, unilateral mirror, paused combo, live avatar switch, throttling, classic');
