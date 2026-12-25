import * as T from 'three';
import { laTrum, TRUM } from '../core/game.js';
import { O_TRUM, KHOP_TRUM } from './trum-khop.js';

/**
 * Hai trum bay cua vong 1 va vong 4, ghep tu cac manh anh roi: than, dau, dau ha mieng, duoi, hai canh hai khuc, hai chan.
 * Manh nao cung la mot tam phang nam trong cay khop 3D nen canh dap, chan vuon ra truoc co xa gan that.
 * Ca con dung chung mot do sau (tam) de cac manh khong cat nhau, thu tu truoc sau theo `lop`.
 */
const LOAI = ['daibang', 'sutu'], ANH = 2048, O = 512;
const HUU = Math.PI * 2;
/** nhip: lan dap canh moi giay. vai, khuyu: goc giua cua canh, vaiDap, khuyuDap: bien do dap. chan: goc xoe, co: chan gap ra sau luc bay */
const DANG = {
  daibang: { nhip: 0.95, vai: 0.36, vaiDap: 0.56, khuyu: 0.2, khuyuDap: 0.42, uon: 0.16, chan: 0.2, co: 0.85, no: '#ffb03a', gian: '#ff3a18', lanh: 0, hong: 0.45, quang: 1, vuon: 1.15 },
  sutu: { nhip: 0.78, vai: 0.46, vaiDap: 0.5, khuyu: 0.12, khuyuDap: 0.38, uon: 0.1, chan: 0.12, co: 0.35, no: '#3fffd8', gian: '#9dfff0', lanh: 1, hong: 0.52, quang: 0.42, vuon: 0.85 },
};
const kep = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const em = (x) => { x = kep(x); return x * x * (3 - 2 * x); };

function anhThay() { // khong tai duoc anh thi ve tam hinh don gian, van choi duoc
  const c = document.createElement('canvas');
  c.width = c.height = ANH;
  const g = c.getContext('2d');
  LOAI.forEach((loai, i) => {
    for (const [ten, [x, y]] of Object.entries(O_TRUM)) {
      g.fillStyle = ten === 'than' || ten.startsWith('dau') ? ['#3d78e0', '#f0a52c'][i] : '#aeb9c9';
      g.beginPath();
      g.ellipse(x * O + O / 2, (y + i * 2) * O + O / 2, O * 0.42, ten.startsWith('canh') ? O * 0.18 : O * 0.4, 0, 0, HUU);
      g.fill();
    }
  });
  return new T.CanvasTexture(c);
}
async function napAnh() {
  if (typeof Image === 'undefined') return null;
  const tex = await new T.TextureLoader().loadAsync(new URL('../../assets/trum-bay.webp', import.meta.url).href).catch(anhThay);
  tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}
const anh = await napAnh();

const dinh = `
uniform vec4 o; uniform vec2 khop, uon; uniform vec3 tam; uniform float to, lop, ra;
varying vec2 st, mt;
void main(){
  st=uv;
  vec3 p=vec3((uv.x-khop.x)*to,(uv.y-1.+khop.y)*to,0.);
  // uon: ngon manh tre lai sau goc manh (x cho canh, y cho duoi)
  p.y+=uon.x*p.x*p.x; p.x+=uon.y*p.y*p.y;
  mt=p.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  vec4 c=projectionMatrix*viewMatrix*vec4(tam,1.);
  gl_Position.z=(c.z/c.w-lop*2e-5)*gl_Position.w;
}`;
const to_ = `
uniform sampler2D picture; uniform vec4 o; uniform vec3 sangPhong, mau, mat; uniform float sang, loe, mo, loai, ran, lanh;
varying vec2 st, mt;
void main(){
  if(loai>.5){ // quang sang quanh loi va mat: chi cong them anh sang
    float d=length(st-.5)*2.; if(d>1.)discard;
    float q=pow(1.-d,2.2)+.55*pow(max(0.,1.-abs(d-ran)*9.),2.)*(1.-ran);
    gl_FragColor=vec4(mau*q*sang*mo,1.);
    #include <colorspace_fragment>
    gl_FragColor.a=0.; return;
  }
  vec4 c=texture2D(picture,o.xy+o.zw*st);
  float a=smoothstep(.06,.9,c.a)*mo;
  if(a<.04)discard;
  float am=max(c.r,max(c.g,c.b)),nong=smoothstep(.3,.6,mix(c.r-c.b,(c.g-c.r)*1.05,lanh))*smoothstep(.6,.95,am); // cho tu phat sang: loi, mat, khe sang (cam hoac xanh ngoc)
  float m=mat.z>0.?1.-smoothstep(mat.z*.7,mat.z*1.6,length(vec2(abs(st.x-.5)-mat.x,st.y-mat.y))):0.;
  vec3 rgb=c.rgb*mix(sangPhong,vec3(1.),max(m,nong*.8));
  rgb+=(nong*.55+m)*mau*sang*.9+loe*vec3(1.,.86,.66)*(.35+.65*am);
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a);
}`;

export function createTrum(scene, kit = {}) {
  const goc = new T.Group();
  goc.visible = false;
  goc.rotation.order = 'YXZ';
  scene.add(goc);
  const chung = { picture: { value: anh }, sangPhong: kit.sangPhong ?? { value: new T.Color(0xffffff) }, tam: { value: new T.Vector3() }, sang: { value: 0 }, loe: { value: 0 }, mo: { value: 1 }, mau: { value: new T.Color('#ff9a30') }, ran: { value: 0 }, lanh: { value: 0 } };
  const luoi = new T.PlaneGeometry(1, 1, 8, 4), don = new T.PlaneGeometry(1, 1);
  const chat = new T.ShaderMaterial({ vertexShader: dinh, fragmentShader: to_, side: T.DoubleSide, transparent: true, premultipliedAlpha: true });
  const quangChat = chat.clone();
  quangChat.depthWrite = false;

  function manh(loai, ten, lop) {
    const k = KHOP_TRUM[loai][ten], [x, y] = O_TRUM[ten], hang = y + LOAI.indexOf(loai) * 2;
    const m = new T.Mesh(luoi, chat.clone());
    Object.assign(m.material, { uniforms: { ...chung,
      o: { value: new T.Vector4((x * O + 1) / ANH, 1 - ((hang + 1) * O - 1) / ANH, (O - 2) / ANH, (O - 2) / ANH) },
      khop: { value: new T.Vector2(...k.khop) }, to: { value: k.to }, lop: { value: lop }, uon: { value: new T.Vector2() },
      mat: { value: new T.Vector3(...(k.mat ?? [0, 0, 0])) }, loai: { value: 0 },
    } });
    m.frustumCulled = false;
    m.renderOrder = -2 + lop * 0.01; // truoc quai nho, dan va tia lua
    m.position.set(...(k.gan ?? [0, 0]), 0);
    return m;
  }
  function quang(to, lop) {
    const m = new T.Mesh(don, quangChat.clone());
    m.material.uniforms = { ...chung, o: { value: new T.Vector4() }, khop: { value: new T.Vector2(0.5, 0.5) }, to: { value: to }, lop: { value: lop }, uon: { value: new T.Vector2() }, mat: { value: new T.Vector3() }, loai: { value: 1 }, sang: { value: 0 } };
    m.frustumCulled = false;
    m.renderOrder = -2 + lop * 0.01;
    return m;
  }

  /** Dung cay khop cua mot con. canh va chan ben trai nam trong nhom lat nguoc nen dung chung mot cach tinh goc */
  function dung(loai) {
    if (!['than', 'dau', 'dauHa', 'duoi', 'canhTrong', 'canhNgoai', 'chan'].every((t) => KHOP_TRUM[loai]?.[t])) return null;
    const nhom = new T.Group(), than = new T.Group(), ds = [], them = (cha, ten, lop) => { const m = manh(loai, ten, lop); cha.add(m); ds.push(m); return m; };
    nhom.add(than);
    const duoi = them(than, 'duoi', 1), ben = [1, -1].map((s) => {
      const b = new T.Group();
      b.scale.x = s;
      than.add(b);
      const trong = them(b, 'canhTrong', 4), ngoai = them(trong, 'canhNgoai', 3);
      return { s, trong, ngoai, chan: them(b, 'chan', 6) };
    });
    const minh = them(than, 'than', 5), dau = them(than, 'dau', 8), ha = them(than, 'dauHa', 8), loi = quang(0.95, 7), hong = quang(0.8, 9);
    hong.material.uniforms.mau = { value: new T.Color('#ff9a30') }; // trong hong hai con deu co lua cam
    than.add(loi, hong);
    nhom.visible = false;
    goc.add(nhom);
    return { loai, nhom, than, duoi, ben, minh, dau, ha, loi, hong, ds, dang: DANG[loai] };
  }
  const con = Object.fromEntries(LOAI.map((l) => [l, dung(l)]));

  // Trang thai cu dong cua con dang ra tran
  const s = { id: null, loai: null, tuoi: 0, phase: 0, leo: 0, ngang: 0, toi: 0, duoi: 0, duoiV: 0, hit: 0, ha: 0, gian: 0, lay: 0, lao: 0, gong: 0, choang: 0, xoe: 0, chet: 0 };
  const xac = { con: null, t: 0 }; // con vua bi ha: manh roi ra roi mo dan
  const ngau = (i) => Math.sin(i * 12.9898 + 4.1) * 0.5 + Math.sin(i * 78.233) * 0.5;

  function an() {
    for (const l of LOAI) if (con[l]) con[l].nhom.visible = false;
    goc.visible = false;
  }
  function moi(d) {
    Object.assign(s, { id: d.id, loai: d.type, tuoi: 0, leo: 0, ngang: 0, toi: 0, duoi: 0, duoiV: 0, hit: 0, ha: 0, gian: d.phase === 2 ? 1 : 0, lay: 0, lao: 0, gong: 0, choang: 0, xoe: 0 });
    xac.con = null;
    an();
  }
  function veDang(c, dt, time) { // tinh goc tung khop tu trang thai s
    const g = c.dang, dap = kep(0.62 + 0.5 * s.leo + 0.35 * s.gian + 0.5 * s.lay, 0.22, 1.25) * (1 - 0.85 * s.lao) * (1 - 0.75 * s.choang);
    s.phase = (s.phase + dt * HUU * g.nhip * (0.75 + 0.45 * kep(s.leo + 0.3) + 0.35 * s.gian + 0.3 * s.lay)) % (HUU * 1000);
    const song = Math.sin(s.phase), tre = Math.sin(s.phase - 0.95), tre2 = Math.sin(s.phase - 1.7), luon = 1 - kep(dap);
    // Dap xuong thi than nang len; lay da thi nguoi ra sau
    c.than.position.set(0, (-0.055 * song * dap - 0.05 * s.choang), 0);
    c.than.rotation.set(-0.16 * s.lay + 0.12 * s.lao, 0, 0.04 * Math.sin(time * 9) * s.choang + 0.05 * s.hit * Math.sin(s.hit * 14));
    for (const { s: b, trong, ngoai, chan } of c.ben) {
      const nghieng = -b * 0.22 * s.ngang, run = b * 0.18 * s.hit * Math.sin(s.hit * 11);
      const vai = g.vai + g.vaiDap * song * dap + 0.12 * luon + 0.42 * s.lay + 0.4 * s.lao + 0.3 * s.xoe - 0.95 * s.choang + nghieng + run;
      const khuyu = g.khuyu + g.khuyuDap * tre * dap - 0.12 * luon + 0.25 * s.lay + 0.25 * s.lao + 0.18 * s.xoe - 0.35 * s.choang - run;
      const quet = 0.28 * Math.cos(s.phase) * dap + 0.6 * s.lao + 0.2 * s.lay; // canh dua truoc sau, luc lao thi cup ra sau
      trong.rotation.set(0.3 * Math.cos(s.phase) * dap, quet * 0.75, vai, 'ZYX');
      ngoai.rotation.set(0.16 * Math.cos(s.phase - 0.9) * dap, quet * 0.35, khuyu, 'ZYX');
      trong.material.uniforms.uon.value.x = 0.05 * tre * dap;
      ngoai.material.uniforms.uon.value.x = g.uon * tre2 * dap + 0.05 * luon - 0.1 * s.choang;
      // Chan: binh thuong dung dua, luc lao thi vuon vuot ve phia nguoi choi
      const vuon = em(s.lao * 1.2);
      chan.rotation.set(g.co * (1 - vuon) * (1 - 0.7 * s.choang) - g.vuon * vuon + 0.14 * Math.sin(s.phase - 1.2 + b * 0.5) * dap + 0.18 * s.toi, 0, g.chan + 0.12 * vuon - 0.1 * s.choang - b * 0.14 * s.ngang + 0.05 * Math.sin(time * 1.7 + b));
    }
    // Duoi tre theo than nhu lo xo
    s.duoiV += ((-0.42 * s.ngang + 0.1 * Math.sin(time * 1.5) - s.duoi) * 38 - s.duoiV * 7) * Math.min(dt, 0.04);
    s.duoi += s.duoiV * Math.min(dt, 0.04);
    c.duoi.rotation.set(0.1 * tre * dap + 0.4 * s.lao, 0, s.duoi);
    c.duoi.material.uniforms.uon.value.y = -0.12 * s.duoiV * 0.35 - 0.1 * s.duoi;
    // Dau nhin nguoi choi: giat lai khi lay da, rung khi gam, guc khi choang
    const mo = s.ha > 0 || s.lao > 0.25 || s.choang > 0.4, gam = Math.min(1, s.ha * 3), k = mo ? c.ha : c.dau, [hx, hy] = KHOP_TRUM[c.loai].dau.gan;
    c.dau.visible = !mo;
    c.ha.visible = mo;
    k.position.set(hx, hy - 0.06 * s.lay - 0.1 * s.choang + 0.02 * song * dap - 0.12 * s.lao, 0.05 * s.lao);
    k.rotation.set(-0.2 * s.lay + 0.25 * s.lao + 0.3 * s.choang, 0.12 * Math.sin(time * 0.9), -0.12 * s.ngang + 0.05 * Math.sin(time * 1.3) + 0.035 * gam * Math.sin(time * 46) + 0.22 * s.choang * Math.sin(time * 5));
    k.scale.setScalar(1 + 0.07 * gam + 0.05 * s.lao);
    // Loi sang: thoi thop, gong don thi sang bung len va co vong lan
    const nhay = 0.5 + 0.5 * Math.sin(time * (s.gian ? 9 : 4)), nap = Math.max(s.gong, s.lao);
    chung.sang.value = 0.04 + 0.1 * nhay + 0.12 * s.gian + 0.4 * nap;
    chung.mau.value.set(g.no).lerp(_gian.set(g.gian), 0.55 * s.gian);
    chung.lanh.value = g.lanh;
    c.loi.material.uniforms.sang.value = g.quang * (0.1 + 0.08 * nhay + 0.1 * s.gian + 0.4 * nap) * (1 - 0.65 * s.choang * (0.5 + 0.5 * Math.sin(time * 37)));
    c.loi.scale.setScalar(1 + 1.1 * nap + 0.06 * nhay);
    chung.ran.value = nap > 0.02 ? 1 - (time * 1.6) % 1 : 1;
    c.hong.position.set(k.position.x, k.position.y + g.hong, 0.1);
    c.hong.material.uniforms.sang.value = mo ? 0.12 + 0.35 * gam + 0.2 * s.gong : 0;
    c.hong.visible = mo;
  }
  const _gian = new T.Color();

  function update(d, camera, dt, time) {
    if (!d) {
      if (xac.con) roiXac(dt); else if (goc.visible) an();
      return;
    }
    const c = con[d.type];
    if (!c) return;
    if (s.id !== d.id) moi(d);
    goc.visible = c.nhom.visible = true;
    s.tuoi += dt;
    goc.position.set(d.x, d.y, d.z);
    goc.scale.setScalar(TRUM[d.type].to);
    goc.rotation.set(d.cui ?? 0, d.facing ?? 0, d.nghieng ?? 0);
    chung.tam.value.copy(goc.position);
    const k = 1 - Math.exp(-7 * dt), xa = Math.max(0.01, Math.hypot(d.x, d.z));
    const ngang = ((d.vx || 0) * Math.cos(d.facing) - (d.vz || 0) * Math.sin(d.facing)) / 5, toi = -((d.x * (d.vx || 0) + d.z * (d.vz || 0)) / xa) / 6;
    s.leo += k * (Math.tanh((d.vy || 0) * 0.9) - s.leo);
    s.ngang += k * (Math.tanh(ngang) - s.ngang);
    s.toi += k * (Math.tanh(toi) - s.toi);
    const lao = d.charging > 0 && d.don === 0;
    s.lay += (1 - Math.exp(-6 * dt)) * ((lao && d.charging < 0.58 ? em(d.charging * 3) : d.charging > 0 && d.don === 1 ? 0.45 : 0) - s.lay);
    s.lao += (1 - Math.exp((lao ? -13 : -4) * dt)) * ((lao && d.charging >= 0.58 ? 1 : 0) - s.lao);
    s.gong += (1 - Math.exp(-9 * dt)) * ((d.charging > 0 ? em(d.charging) * 0.9 + 0.1 : 0) - s.gong);
    s.choang += (1 - Math.exp(-9 * dt)) * ((d.stagger > 0 ? 1 : 0) - s.choang);
    s.gian += k * ((d.phase === 2 ? 1 : 0) - s.gian);
    s.xoe = Math.max(0, s.xoe - dt * 1.4);
    s.ha = Math.max(0, s.ha - dt);
    s.hit = Math.max(0, s.hit - dt * 5);
    chung.loe.value = Math.max(d.flash || 0, s.hit) ** 2 * 0.6;
    chung.mo.value = em(s.tuoi / 0.35);
    veDang(c, dt, time);
  }

  /** Bi ha: tung manh bung ra, xoay roi xuong va mo dan */
  function roiXac(dt) {
    const c = xac.con;
    xac.t += dt;
    const u = xac.t / 1.5;
    if (u >= 1) { xac.con = null; an(); traVe(c); return; }
    goc.position.y = xac.y - 1.5 * u * u;
    chung.tam.value.copy(goc.position);
    chung.mo.value = 1 - em((u - 0.55) / 0.45);
    chung.loe.value = Math.max(0, 0.75 - u * 5);
    chung.sang.value = Math.max(0, 1 - u * 2);
    c.loi.material.uniforms.sang.value = Math.max(0, 1.6 - u * 4);
    c.loi.scale.setScalar(1 + u * 2.5);
    c.hong.visible = false;
    for (const [i, m] of xac.ds.entries()) {
      const r = ngau(i + 1), q = ngau(i + 31);
      m.m.position.set(m.x + (m.x * 1.5 + r * 0.9) * u, m.y + (0.9 + q) * u - 3.4 * u * u, m.z + r * u);
      m.m.rotation.z = m.r + (r > 0 ? 1 : -1) * (1.2 + Math.abs(q) * 2.2) * u;
    }
  }
  function traVe(c) { // dat lai cho cac manh ve khop
    for (const [ten, m] of [['duoi', c.duoi], ['dau', c.dau], ['dauHa', c.ha], ...c.ben.flatMap((b) => [['canhTrong', b.trong], ['canhNgoai', b.ngoai], ['chan', b.chan]])]) m.position.set(...KHOP_TRUM[c.loai][ten].gan, 0);
    c.minh.position.set(0, 0, 0);
    for (const m of c.ds) m.rotation.set(0, 0, 0);
  }

  function handleEvent(e) {
    if (e.type === 'droneDown' && laTrum(e.droneType) && con[e.droneType]) {
      const c = con[e.droneType];
      if (s.id !== e.id || !goc.visible) return;
      Object.assign(xac, { con: c, t: 0, y: goc.position.y, ds: c.ds.filter((m) => m.visible && m !== c.ben[0].ngoai && m !== c.ben[1].ngoai).map((m) => ({ m, x: m.position.x, y: m.position.y, z: m.position.z, r: m.rotation.z })) });
      s.id = null;
      return;
    }
    if (e.id !== s.id) return;
    if (e.type === 'droneHit') s.hit = e.crit ? 1 : 0.55;
    else if (e.type === 'trumDen') s.ha = 0;
    else if (e.type === 'trumPhun') { s.ha = 0.95; s.xoe = 1; }
    else if (e.type === 'trumGian') { s.ha = 1.3; s.xoe = 1; }
    else if (e.type === 'trumGong' && e.don === 0) s.ha = 0.5;
    else if (e.type === 'tiaBan') { s.ha = e.giay; s.xoe = 1; }
    else if (e.type === 'tiaTat') s.ha = 0;
    else if (e.type === 'trumChoang') s.ha = 0;
  }
  function reset() {
    if (xac.con) traVe(xac.con);
    xac.con = null;
    s.id = null;
    an();
  }
  return { root: goc, update, handleEvent, reset, con };
}
