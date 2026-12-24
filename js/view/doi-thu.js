import * as T from 'three';

// So tài: bốn góc và thanh giáp do HUD vẽ. Chỉ hiện hiệu ứng lúc có sự kiện.
export function createDoiThu(scene, kit) {
  const root = new T.Group();
  scene.add(root);
  const up = new T.Vector3(), right = new T.Vector3();
  let width = .8, height = 1.6;
  const count = 112, paths = 5, steps = 6;
  const particles = Array.from({length:count}, () => ({
    x:0,y:0,z:0,vx:0,vy:0,vz:0,left:0,life:1,size:0
  }));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'white');
  glow.addColorStop(.28,'white');
  glow.addColorStop(.48,'rgba(255,255,255,.45)');
  glow.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0,0,64,64);
  const map = new T.CanvasTexture(canvas);
  const opts = {transparent:true, depthWrite:false, blending:T.AdditiveBlending, toneMapped:false};
  const dots = new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({...opts,map}),count);
  dots.instanceMatrix.setUsage(T.DynamicDrawUsage);
  dots.frustumCulled = false;
  dots.count = 0;
  root.add(dots);
  const matrix = new T.Matrix4(), color = new T.Color(), pos = new T.Vector3(), scale = new T.Vector3();
  const arcs = new T.BufferGeometry();
  const coords = new T.BufferAttribute(new Float32Array(paths*steps*6),3).setUsage(T.DynamicDrawUsage);
  arcs.setAttribute('position',coords);
  const bolts = new T.LineSegments(arcs,new T.LineBasicMaterial({...opts,color:0x86faff}));
  bolts.frustumCulled = bolts.visible = false;
  root.add(bolts);
  const flash = new T.Sprite(new T.SpriteMaterial({...opts,map,color:0xffb139}));
  root.add(flash);
  flash.visible = false;
  let timer = 0, muzzle = 0, cursor = 0;
  function burst(x,y,z,finish) {
    const size = Math.min(width,height*.6);
    for(let i=0;i<(finish?88:10);i++){
      const p=particles[cursor++%count], a=Math.random()*Math.PI*2;
      const u=finish?(Math.random()-.5)*width*.93:0;
      const v=finish?(Math.random()-.5)*height*.95:0;
      p.x=x+u*right.x+v*up.x;
      p.y=y+u*right.y+v*up.y;
      p.z=z+u*right.z+v*up.z;
      const speed=size*(.4+Math.random()*1.5);
      p.vx=Math.cos(a)*speed;
      p.vy=Math.sin(a)*speed+(finish?height*.62:0);
      p.vz=(Math.random()-.5)*size;
      p.life=p.left=finish?.42+.54*Math.random():.09+.15*Math.random();
      p.size=size*(.025+Math.random()*.095);
    }
  }
  function trung(x,y,z) {
    timer=.14;
    burst(x,y,z,false);
    const r=Math.min(width,height*.6)*.32;
    let index=0;
    for(let i=0;i<paths;i++){
      const angle=(i+Math.random()*.6)*Math.PI*2/paths;
      let px=x,py=y,pz=z;
      for(let j=1;j<=steps;j++){
        const a=angle+(Math.random()-.5)*.56;
        const u=Math.cos(a)*j*r/steps, v=Math.sin(a)*j*r/steps;
        coords.setXYZ(index++,px,py,pz);
        px=x+right.x*u+up.x*v;
        py=y+right.y*u+up.y*v;
        pz=z+right.z*u+up.z*v;
        coords.setXYZ(index++,px,py,pz);
      }
    }
    coords.needsUpdate=true;
  }
  function ban(x,y,z) { muzzle=.095; flash.position.set(x,y,z); }
  function haGuc(x,y,z) { burst(x,y,z,true); }
  function update(dt,dich,camera){
    if(!dich){ reset(); return; }
    right.setFromMatrixColumn(camera.matrixWorld,0);
    up.setFromMatrixColumn(camera.matrixWorld,1);
    if(dich.thay){width=Math.max(.18,dich.rong);height=Math.max(.32,dich.cao);}
    timer=Math.max(0,timer-dt);
    muzzle=Math.max(0,muzzle-dt);
    bolts.visible=timer>0;
    bolts.material.opacity=timer/.14;
    flash.visible=muzzle>0;
    flash.scale.setScalar(width*4*muzzle);
    let n=0;
    for(let i=0;i<count;i++){
      const p=particles[i];
      if(p.left<=0 || (p.left-=dt)<=0) continue;
      pos.set(p.x+=dt*p.vx,p.y+=dt*p.vy,p.z+=dt*p.vz);
      scale.setScalar(p.size*Math.sqrt(p.left/p.life));
      dots.setMatrixAt(n,matrix.compose(pos,camera.quaternion,scale));
      dots.setColorAt(n++,color.setHex(i%3===0?0xffffff:0x25ddff).multiplyScalar(p.left/p.life));
    }
    dots.count=n;
    if(n)dots.instanceMatrix.needsUpdate=dots.instanceColor.needsUpdate=true;
  }
  function reset(){
    if(cursor)for(let i=0;i<count;i++)particles[i].left=0;
    cursor=timer=muzzle=dots.count=0;
    flash.visible=bolts.visible=false;
  }
  return {update,trung,ban,haGuc,reset};
}
