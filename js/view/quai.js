import * as THREE from 'three';
import { QUAI, SAN, laQuai } from '../core/game.js';

const LIVE=16, DEAD=12, MAX=LIVE+DEAD;
const names=['doi','ong','rongcon','bocanh'];
const rate=[19,15,8,7];
const atlasURL=new URL('../../assets/quai-may.webp',import.meta.url);
const atlas=typeof Image==='undefined'?null:await new THREE.TextureLoader().loadAsync(atlasURL.href).catch(drawSpare);
// Mạng rớt đúng lúc tải ảnh: vẽ tạm bốn quả bóng có mắt để game vẫn chơi được.
function drawSpare(){
  const c=document.createElement('canvas');c.width=c.height=1024;
  const g=c.getContext('2d');
  ['#d3222c','#8f2fd0','#4fae22','#f06a12'].forEach((color,i)=>{
    const x=256+512*(i%2),y=256+512*(i>>1);
    const dot=(dx,dy,r,fill)=>{g.fillStyle=fill;g.beginPath();g.arc(x+dx,y+dy,r,0,7);g.fill();};
    dot(0,0,i===1?160:225,color);
    for(const s of [-1,1]){dot(s*62,-20,42,'#fff');dot(s*62,-14,22,'#0b2a33');}
  });
  return new THREE.CanvasTexture(c);
}
if(atlas) atlas.colorSpace=THREE.SRGBColorSpace;

// Một ô 512 px mỗi loài. Tọa độ trong ảnh mẫu tính từ góc trên trái.
// Trọng số tăng từ khớp đến bàn chân, mỗi cặp chân có góc pha riêng.
const vertexShader=`
  attribute vec4 motion;
  attribute vec4 action;
  varying vec2 pixel;
  varying vec4 state;
  varying float reveal;
  void main(){
    float kind=motion.x, cycle=motion.y, run=motion.z, jump=motion.w;
    float bite=action.x, hit=action.y, rise=action.z, death=action.w;
    bool spider=kind==1., frog=kind==2., turtle=kind==3.;
    vec2 p=vec2(uv.x,1.-uv.y);
    if(spider) p.y=.5+(p.y-.5)*512./330.;
    else p.y=(p.y*512.-8.)/496.;
    p.x=(p.x*512.-8.)/496.;
    pixel=p;
    state=vec4(kind,bite,hit,death);
    float side=sign(p.x-.5), x=abs(p.x-.5), y=p.y;
    float swing=cycle+side*1.5708;
    float bob=.031*sin(cycle*2.)*run;
    float weight=0., stride=.145;
    vec2 pos=vec2((p.x-.5)*2.15,(.501-y)*2.15);
    if(spider){
      // Giữ thân nhện đủ lớn, thu gọn sải chân.
      pos.x=side*(min(x,.15)*6.4+max(0.,x-.15)*2.29);
      pos.y=(.402-y)*3.62+max(0.,y-.61)*2.66;
      // Sóng bước dọc theo các khớp, phần ngoài chân đổi hướng chậm hơn gối.
      float leg=y-.58*x;
      swing+=leg*12.+.55;
      weight=smoothstep(.133,.415,x);
      stride=.109;
    }else if(frog){
      pos.x*=1.09;
      pos.y*=1.11;
      float rear=smoothstep(.19,.29,x);
      weight=max(rear*smoothstep(.44,.82,y),smoothstep(.68,.88,y));
      swing=cycle+side*.33;
      pos.x+=side*weight*(.11*cos(swing)*run+.13*jump);
      pos.y+=weight*(jump*(rear*.47-.17)-.05*sin(swing)*run);
      bob=.05*sin(cycle)*run-.06*jump;
      stride=.075;
    }else if(turtle){
      pos.x*=1.08;
      pos.y*=1.045;
      weight=max(smoothstep(.65,.94,y),smoothstep(.32,.46,x)*smoothstep(.41,.76,y));
      swing+=smoothstep(.26,.455,x)*2.8;
      stride=.088;
      bob=.023*cos(2.*cycle)*run;
    }else{
      pos.y=(.436-y)*2.52+max(0.,y-.71)*1.18;
      pos.x*=1.21;
      weight=max(smoothstep(.67,.88,y),smoothstep(.33,.45,x)*smoothstep(.47,.74,y));
      swing+=smoothstep(.245,.45,x)*2.7;
      stride=.124;
      float claw=smoothstep(.16,.26,x)*(1.-smoothstep(.34,.43,x))*smoothstep(.44,.59,y)*(1.-smoothstep(.71,.8,y));
      pos.x+=side*claw*(bite*.18+.025*sin(cycle));
      pos.y+=claw*(.05*bite+.03*cos(cycle));
    }
    float stepWeight=run*weight;
    float lift=max(0.,sin(swing));
    pos.x+=stride*stepWeight*cos(swing);
    pos.y+=stepWeight*(stride*lift-.042*cos(swing));
    pos.y+=bob*(1.-weight);
    pos.x*=1.+bite*.035;
    pos.y*=1.-bite*.045;
    float roll=(turtle?.058:.033)*sin(cycle)*run+hit*.07;
    pos=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*pos;
    float squash=smoothstep(0.,.26,death);
    pos.x*=1.+.13*squash;
    pos.y=(pos.y+1.)*(1.-.72*squash)-1.+.65*sin(death*3.14159);
    pos.y-=2.22*(1.-rise);
    // Cổ chân gập khi chạm sàn thay vì cắt cụt mũi chân.
    if(rise>=1. && death==0. && jump<.01 && pos.y<-.84)
      pos.y=-.84-.17*(1.-exp((pos.y+.84)*5.88));
    reveal=pos.y+1.03;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(pos,0.,1.);
  }`;

const fragmentShader=`
  uniform sampler2D sheet;
  varying vec2 pixel;
  varying vec4 state;
  varying float reveal;
  void main(){
    float kind=state.x,bite=state.y,hit=state.z,death=state.w;
    if(reveal<0. || pixel.y<0. || pixel.y>1.) discard;
    bool spider=kind==1.,frog=kind==2.,turtle=kind==3.;
    vec2 p=pixel;
    float x=abs(p.x-.5);
    vec2 eye=spider?vec2(.085,.47):frog?vec2(.21,.233):turtle?vec2(.108,.58):vec2(.14,.48);
    vec2 mouth=spider?vec2(.543,.046):frog?vec2(.435,.236):turtle?vec2(.667,.083):vec2(.57,.071);
    float a=x/mouth.y;
    float mid=mouth.x-a*a*(frog?.077:.021);
    float gap=sqrt(max(0.,1.-a*a))*bite*(spider?.044:frog?.087:.078);
    float dy=p.y-mid;
    if(a<1.) p.y-=sign(dy)*gap*(1.-smoothstep(gap,gap+.095,abs(dy)));
    vec2 size=vec2(496.,spider?330.:496.);
    vec2 tile=vec2(mod(kind,2.),floor(kind*.5));
    vec2 st=(tile+.5+(p-.5)*size/512.)*.5;
    vec4 texel=texture2D(sheet,vec2(st.x,1.-st.y));
    if(texel.a<.44) discard;
    vec3 col=texel.rgb;
    if(gap>.001&&abs(dy)<gap){
      float height=dy/gap;
      col=mix(vec3(.038,.002,.008),vec3(.78,.048,.037),smoothstep(.08,.69,height));
      if(height<-.36-abs(a-.57)*4.2) col=vec3(1.,.91,.68);
    }
    vec2 offset=(vec2(x,pixel.y)-eye)/(spider?vec2(.049,.082):turtle?vec2(.06,.064):vec2(.095,.1));
    float glow=exp(-dot(offset,offset)*1.45)*bite;
    col+=glow*vec3(1.85,.87,.22);
    col=mix(col,vec3(1.,.85,.53),hit*.79);
    if(death>.29){
      float grain=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));
      if(grain<smoothstep(.29,1.,death)) discard;
    }
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

function batch(root,geo,mat){
  const mesh=new THREE.InstancedMesh(geo,mat,MAX);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false;
  mesh.count=0;
  root.add(mesh);
  return mesh;
}
function slots(n){
  return Array.from({length:n},()=>({id:null,kind:0,x:0,y:0,z:0,r:0,age:0,cycle:0,hit:0,seen:false}));
}

export function createQuai(scene, kit){
  const root=new THREE.Group();
  scene.add(root);
  const grid=new THREE.PlaneGeometry(1,1,32,30);
  const motion=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(THREE.DynamicDrawUsage);
  const action=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(THREE.DynamicDrawUsage);
  grid.setAttribute('motion',motion);
  grid.setAttribute('action',action);
  const body=batch(root,grid,new THREE.ShaderMaterial({
    uniforms:{sheet:{value:atlas}},vertexShader,fragmentShader,toneMapped:false
  }));
  const shadow=batch(root,new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      void main(){gl_FragColor=vec4(.035,.019,.012,.48*pow(max(0.,1.-dot(p,p)),2.));}`
  }));
  const alive=slots(LIVE),dead=slots(DEAD);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3();
  const ground=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2);
  const up=new THREE.Vector3(0,1,0),origin=new THREE.Vector3();
  let cursor=0;
  function find(id){
    for(let i=0;i<LIVE;i++) if(alive[i].id===id) return alive[i];
    return null;
  }
  function assign(d,kind,age){
    for(let i=0;i<LIVE;i++){
      const a=alive[i];
      if(a.id!==null) continue;
      a.id=d.id;a.kind=kind;a.age=age;a.cycle=(d.id*2.399963)%6.283185;
      a.seen=false;a.hit=0;
      return a;
    }
    return null;
  }
  function handleEvent(e){
    if(!e || e.id==null || (e.droneType!=null&&!laQuai(e.droneType))) return;
    const a=find(e.id);
    if(e.type==='droneHit'){
      if(a) a.hit=1;
      return;
    }
    if(!laQuai(e.droneType)) return;
    const k=names.indexOf(e.droneType);
    if(e.type==='quaiLen'&&!a) assign(e,k,0);
    if(e.type==='quaiCan'&&a) a.cycle=Math.round(a.cycle/Math.PI)*Math.PI;
    if(e.type==='droneDown'){
      const b=dead[cursor];cursor=(cursor+1)%DEAD;
      b.id=e.id;b.kind=k;b.age=0;b.x=e.x;b.y=e.y;b.z=e.z;
      b.r=QUAI[e.droneType].radius;b.cycle=a?a.cycle:0;
      if(a) a.id=null;
    }
  }
  function draw(i,a,camera,run,jump,bite,hit,rise,death){
    const r=a.r;
    p.set(a.x,a.y,a.z);
    const target=camera?camera.position:origin;
    m.lookAt(target,p,up);
    q.setFromRotationMatrix(m);
    const recoil=Math.min(.038,.034*hit+.03*bite);
    const f=recoil/Math.max(.01,p.distanceTo(target));
    p.x+=(p.x-target.x)*f;p.y+=(p.y-target.y)*f;p.z+=(p.z-target.z)*f;
    body.setMatrixAt(i,m.compose(p,q,s.setScalar(r)));
    motion.setXYZW(i,a.kind,a.cycle,run,jump);
    action.setXYZW(i,bite,hit,rise,death);
    const radius=r*(1.47-.7*jump)*rise*(1-death*death);
    shadow.setMatrixAt(i,m.compose(p.set(a.x,SAN+.003,a.z),ground,s.set(radius,radius*.92,1)));
  }
  function update(ds,camera,dt,time){
    let n=0;
    for(let i=0;i<LIVE;i++) alive[i].seen=false;
    for(let i=0;i<ds.length&&n<LIVE;i++){
      const d=ds[i];
      if(d.dead||!laQuai(d.type)) continue;
      const a=find(d.id)||assign(d,names.indexOf(d.type),.3);
      if(!a) continue;
      a.seen=true;a.age+=dt;
      a.x=d.x;a.y=d.y;a.z=d.z;a.r=d.radius;
      const speed=Math.min(1.45,Math.hypot(d.vx,d.vz)/QUAI[d.type].toc);
      const jump=Math.min(1,Math.max(0,(d.y-SAN-d.radius)/.75));
      const bite=Math.min(1,d.charging||0);
      a.cycle+=dt*rate[a.kind]*(.42+.58*speed)*(1-.8*bite);
      const u=Math.min(1,a.age/.30);
      draw(n++,a,camera,Math.min(1,speed)*(1-bite),jump,bite,
        Math.max(a.hit,d.flash||0),u*u*(3-2*u),0);
      a.hit=Math.max(0,a.hit-dt*9);
    }
    for(let i=0;i<LIVE;i++) if(!alive[i].seen) alive[i].id=null;
    for(let i=0;i<DEAD;i++){
      const a=dead[i];
      if(a.id===null) continue;
      a.age+=dt;
      if(a.age>=.45-1e-8){a.id=null;continue;}
      draw(n++,a,camera,0,0,0,Math.max(0,1-a.age*12),1,a.age/.45);
    }
    body.count=shadow.count=n;
    if(n){
      body.instanceMatrix.needsUpdate=shadow.instanceMatrix.needsUpdate=true;
      motion.needsUpdate=action.needsUpdate=true;
    }
  }
  function reset(){
    for(let i=0;i<LIVE;i++) alive[i].id=null;
    for(let i=0;i<DEAD;i++) dead[i].id=null;
    cursor=body.count=shadow.count=0;
  }
  return {root,update,handleEvent,reset};
}
