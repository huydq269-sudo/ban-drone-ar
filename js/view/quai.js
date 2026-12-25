import * as T from 'three';
import { QUAI, SAN } from '../core/game.js';
import { LOAI_QUAI, KHOP, O_MANH } from './quai-khop.js';

const LIVE = 16, DEAD = 12, CAP = (LIVE + DEAD) * 7;
const clamp = x => Math.max(0, Math.min(x, 1));
function smooth(x) { x = clamp(x); return x*x*(3-2*x); }
const url = new URL('../../assets/quai-bay.webp', import.meta.url);

function drawSpare() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 1024;
  const ctx = c.getContext('2d');
  function dot(x,y,a,b,color) {
    ctx.fillStyle=color; ctx.beginPath(); ctx.ellipse(x,y,a,b,0,0,Math.PI*2); ctx.fill();
  }
  LOAI_QUAI.forEach((name,i)=>{
    const color = ['#9554ec','#ffc51a','#15ceb4','#ff7416'][i];
    for (const [part,[x,y,w,h]] of Object.entries(O_MANH)) {
      ctx.setTransform(w,0,0,h,x+i%2*1024,y+(i>>1)*512);
      if (part==='than') dot(.5,.5,.408,.408,color);
      else if (part==='dau') {
        dot(.5,.53,.4,.36,color);
        for (const u of [.33,.67]) {dot(u,.5,.12,.13,'white'); dot(u,.5,.065,.08,'#092044');}
      } else if(part==='duoi') dot(.5,.45,.12,.43,color);
      else dot(.5,.5,.49,.21,part==='canhNgoai'?'#b9edff':color);
    }
  });
  return new T.CanvasTexture(c);
}
async function loadAtlas(){
  if(typeof Image==='undefined') return null;
  const tex=await new T.TextureLoader().loadAsync(url.href).catch(drawSpare);
  tex.colorSpace=T.SRGBColorSpace;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.anisotropy=2;
  return tex;
}
const atlas=await loadAtlas();
// Local offsets, positive Y upwards. Keep the atlas layout out of the animation code.
const parts=LOAI_QUAI.map((name,i)=>{
  const out={};
  for(const [key,[x,y,w,h]] of Object.entries(O_MANH)){
    const {to,khop,gan}=KHOP[name][key];
    const mat=KHOP[name][key].mat??[0,0,0];
    out[key]={size:to,mx:mat[0],my:1-mat[1],mr:mat[2],x:(.5-khop[0])*to,y:(khop[1]-.5)*to,
      ax:gan?.[0]??0,ay:gan?.[1]??0,u:(x+i%2*1024+1)/2048,v:1-(y+(i>>1)*512+h-1)/1024,
      w:(w-2)/2048,h:(h-2)/1024};
  }
  return out;
});

const vertexShader=`
attribute vec4 tile, effect, face, tam; // tam: tam than con quai, w: thu tu ve trong mot con
varying vec4 rect, fx, mat;
varying vec2 st;
void main(){
  rect=tile; fx=effect; mat=face; st=uv;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  // Ca con chung mot do sau, manh ve sau nhich ra truoc mot chut: cac lop canh khong cat nhau khi cup lai
  vec4 c=projectionMatrix*modelViewMatrix*vec4(tam.xyz,1.);
  gl_Position.z=(c.z/c.w-tam.w*2e-5)*gl_Position.w;
}`;
const fragmentShader=`
uniform sampler2D picture;
uniform vec3 sangPhong;
varying vec4 rect, fx, mat; // mat: lech ngang, do cao (tu duoi len), ban kinh mat
varying vec2 st;
void main(){
  vec2 p=st;
  float bite=fx.x;
  bool face=fx.w>1.5;
  // Feet are painted into the lower corners of the body tile.
  if(fx.w>.5 && !face){
    float foot=(1.-smoothstep(.07,.32,p.y))*smoothstep(.07,.23,abs(p.x-.5));
    p.x+=foot*(fx.w-1.)*.055;
  }
  vec4 c=texture2D(picture,rect.xy+rect.zw*p);
  float a=c.a;
  if(fx.w<-.01){
    vec2 d=vec2(0.,-fx.w*abs(p.x-.06)*.08);
    vec4 b=texture2D(picture,rect.xy+rect.zw*clamp(p+d,0.,1.));
    vec4 e=texture2D(picture,rect.xy+rect.zw*clamp(p-d,0.,1.));
    a=.56*c.a+.22*(b.a+e.a);
    c.rgb=(.56*c.rgb*c.a+.22*(b.rgb*b.a+e.rgb*e.a))/max(.001,a);
  }
  // Vien mem that: ve tu xa den gan (xem update), tron mau da nhan do trong nen khong co quang den hay trang.
  a=smoothstep(.06,.92,a)*fx.z*(fx.w<-.01?.8:1.); // canh mong cua ong, bo: hoi trong nhu kinh mo
  if(a<.05)discard;
  float eye=length(vec2(abs(p.x-.5)-mat.x,p.y-mat.y));
  float mask=face?1.-smoothstep(mat.z*.75,mat.z*1.5,eye):0.;
  float lit=smoothstep(.69,.97,max(c.g,min(c.r,c.b)))*smoothstep(.32,.72,max(c.r,c.b));
  vec3 rgb=c.rgb*mix(sangPhong,vec3(1.),max(mask,lit));
  rgb+=mask*bite*vec3(2.2,.64,.032);
  rgb+=fx.y*vec3(1.,.84,.62);
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a);
}`;

function slot(){
  return {id:null,type:'',age:0,x:0,y:0,z:0,r:0,phase:0,bank:0,vy:0,vz:0,
    hit:0,seen:false,tail:0,bite:0,xoe:0,xa:0,chet:0,
    vetCho:0,vetBan:false,wx:0,wy:0,wz:0,vx:0,dv:0,het:.33,chayCho:0,dayLui:0,quay:0};
}
export function createQuai(scene,kit={}){
  const root=new T.Group(); scene.add(root);
  const geometry=new T.PlaneGeometry(1,1);
  function attr(name){
    const a=new T.InstancedBufferAttribute(new Float32Array(CAP*4),4).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name,a); return a;
  }
  const tile=attr('tile'),effect=attr('effect'),face=attr('face'),tam=attr('tam');
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,transparent:true,premultipliedAlpha:true,
    uniforms:{picture:{value:atlas},sangPhong:kit.sangPhong??{value:new T.Color(0xffffff)}}});
  const flock=new T.InstancedMesh(geometry,material,CAP);
  flock.instanceMatrix.setUsage(T.DynamicDrawUsage);
  flock.frustumCulled=false; flock.renderOrder=-1; /* sau vat dac, truoc tia lua va dan */ flock.count=0; root.add(flock);
  const live=Array.from({length:LIVE},slot),dead=Array.from({length:DEAD},slot);
  const order=new Array(LIVE+DEAD).fill(null); let count=0; // con xa ve truoc
  let cursor=0,n=0,first=0,flash=0,alpha=1,bite=0;
  function find(id){
    for(let i=0;i<LIVE;i++) if(live[i].id===id)return live[i];
  }
  function spawn(id,type,age){
    for(let i=0;i<LIVE;i++)if(live[i].id===null){
      const a=live[i];a.id=id;a.type=type;a.age=age;
      a.phase=(Number(id)||i)*2.39996%6.28319;
      a.hit=a.bank=a.vy=a.vz=a.tail=a.bite=a.xoe=a.vetCho=a.dayLui=a.quay=0;a.vetBan=false;
      return a;
    }
  }
  function handleEvent(e){
    if(e.droneType && !LOAI_QUAI.includes(e.droneType))return;
    const a=find(e.id);
    if(e.type==='quaiLen'&&!a)spawn(e.id,e.droneType,0);
    if(e.type==='quaiCan'&&a)a.bite=.01;
    if(e.type==='droneHit'&&a)a.hit=1;
    if(e.type==='droneDown'&&LOAI_QUAI.includes(e.droneType)){
      const b=dead[cursor];cursor=(cursor+1)%DEAD;
      b.id=e.id;b.type=e.droneType;b.x=e.x;b.y=e.y;b.z=e.z;
      b.age=0;b.het=.33;b.chayCho=0;b.phase=a?.phase??0;b.bank=a?.bank??0;b.tail=a?.tail??0;
      b.r=QUAI[b.type].radius;b.hit=b.bite=b.xoe=0;
      const nang=e.sung==='lua'||e.sung==='phao';
      const dLen=Math.max(.1,Math.hypot(e.x,e.y,e.z)),nx=e.x/dLen,ny=e.y/dLen,nz=e.z/dLen;
      const hLen=Math.max(.1,Math.hypot(e.x,e.z)),dir=(Number(e.id)||0)%2?1:-1;
      const sx=-e.z/hLen*dir,sz=e.x/hLen*dir;
      b.dayLui=nang?1:0;
      if(nang){
        b.vx=nx*6.8+sx*1.8;b.vy=Math.max(.4,ny*2.2+1.4);b.vz=nz*6.8+sz*1.8;
      }else{
        b.vx=nx*1.8+sx*2.6;b.vy=ny*.6-1.2;b.vz=nz*1.8+sz*2.6;
      }
      if(a)a.id=null;
    }
  }
  const base=new T.Matrix4(),local=new T.Matrix4(),world=new T.Matrix4();
  const pos=new T.Vector3(),origin=new T.Vector3(),up=new T.Vector3(0,1,0),tip=new T.Vector3();
  const scale=new T.Vector3(),rot=new T.Quaternion(),angles=new T.Euler();
  // Piece matrices use radius units. A mirrored basis flips the artwork but not the hinge.
  function piece(part,x,y,z,angle,side,sx,sy,kind,back=0){
    const c=Math.cos(angle),s=Math.sin(angle),u=side*c*sx,v=s*sx,w=-side*s*sy,h=c*sy;
    local.set(u*part.size,w*part.size,0,x+u*part.x+w*part.y,
              v*part.size,h*part.size,0,y+v*part.x+h*part.y,
              -part.size*back,0,1,z-part.x*back,0,0,0,1);
    flock.setMatrixAt(n,world.multiplyMatrices(base,local));
    tile.setXYZW(n,part.u,part.v,part.w,part.h);
    face.setXYZW(n,part.mx,part.my,part.mr,0);tam.setXYZW(n,pos.x,pos.y,pos.z,n-first);
    effect.setXYZW(n++,bite,flash,alpha,kind);
  }
  function draw(a,death){
    first=n;
    const type=a.type,bat=type==='doi',bee=type==='ong',beetle=type==='bocanh';
    const p=parts[LOAI_QUAI.indexOf(type)],phase=a.phase;
    const glide=smooth((.4-a.vy)/.84);
    const amp=bee||beetle?1:(1-.89*glide)*(bat?.67+.33*Math.sin(.29*phase):1);
    // xoe: can xong charging ve 0 ngay, canh phai xoe dan ra chu khong bat mot phat
    const du=smooth(a.xoe),wind=smooth(a.bite/.35),load=Math.max(wind,du),dive=Math.max(smooth((a.bite-.42)/.25),du),fold=smooth(death*3);
    const lift=wind*(1-dive),wave=Math.sin(phase),roll=a.bank+.28*a.hit*Math.sin(10*a.hit);
    bite=load;alpha=smooth(a.age/.3);flash=Math.max(0,2*a.hit-1);
    if(death){alpha=1-smooth((death-.82)/.18);flash=.45+.55*Math.abs(Math.sin(death*28))}
    const r=a.r*(1-.18*death*death),recoil=1+.048*Math.sin(a.hit*Math.PI);
    pos.set(a.x*recoil,a.y*recoil+r*(.036*lift-.052*dive-.035*amp*wave),a.z*recoil);
    base.lookAt(origin,pos,up);
    rot.setFromEuler(angles.set(.25*dive-.15*lift+.109*Math.tanh(a.vz*.22)-.1*a.vy,death?0:a.quay,
      roll+death*(a.dayLui?10.5:8.5)*(a.id%2?1:-1),'ZXY'));
    base.multiply(local.makeRotationFromQuaternion(rot)).scale(scale.setScalar(r)).setPosition(pos);
    if(!death&&a.vetBan){
      a.vetBan=false;
      const manh=a.bite>.35?1.25:.85;
      for(let s=-1;s<=1;s+=2){
        tip.set(s*1.48,.14,-.1).applyMatrix4(base);
        kit.vetCanh?.(tip.x,tip.y,tip.z,a.wx,a.wy,a.wz,type,manh);
      }
    }
    const inner=p.canhTrong,outer=p.canhNgoai;
    for(let s=-1;s<=1;s+=2){
      const wobble=s*.43*a.hit*Math.sin(a.hit*12);
      const flap=amp*(1-load*.87)*(1-fold);
      const angle=(beetle?.59:bee?.45+.34*wave*flap:.14+(bat?.66:.81)*flap*wave)
          +.71*lift-.68*dive-1.17*fold+wobble;
      const lag=flap*Math.sin(phase-.96);
      const out=bee||beetle?(bee?-.13:.02)+lag*.41+.43*lift-.91*dive-1.4*fold-wobble
          :angle*.4+.64*lag-.16+.49*lift-.6*dive-.73*fold-wobble;
      const sweep=(bee||beetle?1:.65)*(1-.52*dive-.43*fold+.17*fold*dive);
      const x=inner.ax,y=inner.ay;
      // Twin wings pivot separately; segmented wings share the moving elbow.
      const separate=bee||beetle;
      const ex=separate?x+outer.ax:x+outer.ax*sweep*Math.cos(angle)-outer.ay*Math.sin(angle);
      const ey=separate?y+outer.ay:y+outer.ax*sweep*Math.sin(angle)+outer.ay*Math.cos(angle);
      const back=.075+.24*dive+.21*fold+.042*lag;
      piece(outer,s*ex,ey,-.13-(separate?0:outer.ax*back),out,s,sweep,1,separate?-1.55:0,back);
      piece(inner,s*x,y,-.09,angle,s,sweep,1,bee?-1.8:0,back);
    }
    piece(p.duoi,p.duoi.ax,p.duoi.ay,-.07,.21*Math.sin(phase*.51-.9)-a.tail,1,1,1,0);
    piece(p.than,p.than.ax,p.than.ay,0,0,1,1,1,1+.31*Math.sin(phase*.5-1.3)-.19*a.tail);
    piece(p.dau,p.dau.ax,p.dau.ay+.066*lift-.099*dive,.06,-roll*.89,1,1,1,2);
  }
  function xep(a,chet){
    a.chet=chet;a.xa=a.x*a.x+a.y*a.y+a.z*a.z;let i=count++;
    while(i>0&&order[i-1].xa<a.xa){order[i]=order[i-1];i--}
    order[i]=a;
  }
  function update(ds,camera,dt,time){
    n=count=0;
    for(let i=0;i<LIVE;i++)live[i].seen=false;
    const k=1-Math.exp(-11*dt);
    for(let i=0;i<ds.length;i++){
      const d=ds[i];
      if(d.dead||!LOAI_QUAI.includes(d.type))continue;
      const a=find(d.id)||spawn(d.id,d.type,.3);if(!a)continue;
      a.type=d.type;a.x=d.x;a.y=d.y;a.z=d.z;a.r=d.radius;a.seen=true;a.age+=dt;
      const dist=Math.max(.001,Math.hypot(d.x,d.z)),vx=d.vx||0,vy=d.vy||0,vz=d.vz||0;
      const lateral=(-d.z*vx+d.x*vz)/dist;
      const bankMax=d.type==='doi'?.78:d.type==='bocanh'?.30:.52;
      a.wx=vx;a.wy=vy;a.wz=vz;
      a.bank+=k*(-bankMax*Math.tanh(.55*lateral)-a.bank);
      a.quay+=(1-Math.exp(-6*dt))*((d.charging?0:.62*Math.tanh(.42*lateral))-a.quay); // quay minh ve huong dang bay
      a.vy+=k*(Math.tanh(vy)-a.vy);
      a.vz+=k*(-(d.x*vx+d.z*vz)/dist-a.vz);
      a.tail+=(1-Math.exp(-5*dt))*(a.bank*.84-a.tail);
      a.bite=d.charging||0;a.xoe=a.bite>.42?clamp((a.bite-.42)/.25):Math.max(0,a.xoe-dt*3.2);a.hit=Math.max(d.flash||0,a.hit-dt*5,0);
      const speed=Math.hypot(vx,vy,vz);
      if((a.vetCho-=dt)<=0&&(speed>2.6||a.bite>.35||(d.type==='doi'&&Math.abs(a.bank)>.32))){
        a.vetCho=.04;a.vetBan=true;
      }
      const hz=d.type==='doi'?5.6:d.type==='ong'?13.4:d.type==='bocanh'?8.8:2.13;
      a.phase+=dt*6.283185*hz*(1+.055*Math.sin(a.id*7.82)+.075*a.vy)*(1-.85*a.hit);
      xep(a,0);
    }
    for(let i=0;i<LIVE;i++)if(!live[i].seen)live[i].id=null;
    for(let i=0;i<DEAD;i++){
      const b=dead[i];if(b.id===null)continue;
      b.age+=dt;
      if(b.age>=b.het-1e-8){kit.noCuoi?.(b.x,b.y,b.z,b.type,b.dayLui);b.id=null;continue}
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.vy-=5.8*dt;
      if(b.y<SAN+.18)b.y=SAN+.18;
      if((b.chayCho-=dt)<=0){b.chayCho=.045;kit.chayRoi?.(b.x,b.y,b.z,b.type)}
      xep(b,b.age/b.het);
    }
    for(let i=0;i<count;i++)draw(order[i],order[i].chet);
    flock.count=n;
    if(n)flock.instanceMatrix.needsUpdate=tile.needsUpdate=effect.needsUpdate=face.needsUpdate=tam.needsUpdate=true;
  }
  function reset(){
    for(let i=0;i<LIVE;i++)live[i].id=null;
    for(let i=0;i<DEAD;i++)dead[i].id=null;
    cursor=flock.count=0;
  }
  return {root,update,handleEvent,reset};
}

