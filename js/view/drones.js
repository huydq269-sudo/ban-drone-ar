import * as THREE from 'three';
import {
  bakePart,
  mergeGeometries,
  extrudePolygon,
  beveledBox,
  beveledPolygon,
} from './geom.js';

/**
 * Helper: build a structural beveled arm connecting p0 -> p1 in 3D space.
 */
function buildArmGeometry(p0, p1, w, h, b = 0.008) {
  const v0 = new THREE.Vector3(p0[0], p0[1], p0[2]);
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
  const dir = new THREE.Vector3().subVectors(v1, v0);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(v0, v1).multiplyScalar(0.5);

  const g = beveledBox(w, h, len, b, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    dir.clone().normalize()
  );
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
  return bakePart(g, { matrix: m, uvScale: 2.5 });
}

/**
 * Helper: build Boss Drone's open floating large hexagonal shield panels (merged into 1 geometry).
 * Leaves wide open windows so the silver-black fortress armor inside stays razor clear!
 */
function buildBossHexShieldGeometry() {
  const panels = [];
  const panelSize = 1.48;

  // 6 large perimeter hex panels orbiting cleanly outside the 6 ducted turbo-rotors
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const rad = 2.46;
    const yOff = i % 2 === 0 ? 0.28 : -0.22;
    const pitch = i % 2 === 0 ? -0.15 : 0.13;

    const p = new THREE.Vector3(Math.sin(a) * rad, yOff, Math.cos(a) * rad);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, a, 0, 'YXZ'));
    const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1));
    panels.push(bakePart(new THREE.PlaneGeometry(panelSize, panelSize), { matrix: m }));
  }

  // 2 slanted upper-crown hex panels framing the top without closing it into a cage
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI + Math.PI / 3;
    const rad = 1.46;
    const p = new THREE.Vector3(Math.sin(a) * rad, 1.34, Math.cos(a) * rad);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.74, a, 0, 'YXZ'));
    const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1));
    panels.push(bakePart(new THREE.PlaneGeometry(panelSize * 0.86, panelSize * 0.86), { matrix: m }));
  }

  return mergeGeometries(panels);
}

// Mau nhuom tung chat lieu so voi hoa van titan dung chung: [mau dich, kim loai, do nham]
const NEN_TITAN = new THREE.Color('#b4c0ce');
const CHAT = {
  titan: ['#b4c0ce', 0.86, 0.27],
  gunmetal: ['#5c6673', 0.84, 0.34],
  darkMetal: ['#39414b', 0.74, 0.42],
  chrome: ['#e6eef6', 0.94, 0.16],
  bronze: ['#a07f60', 0.88, 0.28],
  canopy: ['#0d1620', 0.92, 0.08],
};
const PHAT_SANG = { glowOrange: '#ff6414', glowMagenta: '#ff22c4', glowRed: '#ff1a28', glowGold: '#ffb010', glowCyan: '#1cecff' };

/**
 * Gop moi manh kim loai cua mot loai drone thanh 1 khoi (chat lieu ghi tren tung dinh),
 * moi manh phat sang thanh 1 khoi nua. Nho vay ca dan drone cung loai chi ton 2 luot ve.
 */
function dungKhuon(B, info) {
  const than = [], sang = [], dichThan = [], dichSang = [];
  for (const ten of Object.keys(B)) {
    if (!B[ten].length) continue;
    const g = mergeGeometries(B[ten]), n = g.attributes.position.count;
    if (CHAT[ten]) { than.push(g); dichThan.push([ten, n]); } else { sang.push(g); dichSang.push([ten, n]); }
  }
  const thanGeo = mergeGeometries(than), sangGeo = mergeGeometries(sang), c = new THREE.Color(), trang = new THREE.Color('#fff4e2');
  let i = 0; const mau = new Float32Array(thanGeo.attributes.position.count * 3), chat = new Float32Array(thanGeo.attributes.position.count * 2);
  for (const [ten, n] of dichThan) {
    const [hex, kl, nham] = CHAT[ten]; c.set(hex);
    for (let k = 0; k < n; k++, i++) { mau[i * 3] = c.r / NEN_TITAN.r; mau[i * 3 + 1] = c.g / NEN_TITAN.g; mau[i * 3 + 2] = c.b / NEN_TITAN.b; chat[i * 2] = kl; chat[i * 2 + 1] = nham; }
  }
  thanGeo.setAttribute('color', new THREE.BufferAttribute(mau, 3)); thanGeo.setAttribute('aChat', new THREE.BufferAttribute(chat, 2));
  // Mat cam bien: giua trang nong, ria ngả ve mau cua loai
  const ps = sangGeo.attributes.position, mauS = new Float32Array(ps.count * 3); i = 0;
  for (const [ten, n] of dichSang) {
    for (let k = 0; k < n; k++, i++) {
      const d = Math.hypot(ps.getX(i) - info.mat[0], ps.getY(i) - info.mat[1]) / info.matR, truoc = ps.getZ(i) > info.mat[2] - info.matR * 0.6;
      c.set(PHAT_SANG[ten]).lerp(trang, truoc && d < 1.05 ? Math.max(0.10, 0.95 - d * 1.15) : 0.12); mauS[i * 3] = c.r; mauS[i * 3 + 1] = c.g; mauS[i * 3 + 2] = c.b;
    }
  }
  sangGeo.setAttribute('color', new THREE.BufferAttribute(mauS, 3)); sangGeo.deleteAttribute('uv'); sangGeo.deleteAttribute('normal');
  return { than: thanGeo, sang: sangGeo, ...info };
}

/**
 * ============================================================================
 * 1. NORMAL DRONE ('thuong') — Hit radius 0.56, max reach <= 0.952
 * Matches mau-chinh-drone.png: faceted bright-titanium shell, dark dorsal canopy,
 * curved landing skids, underbelly gimbal camera, 4 swept arms with orange LEDs,
 * dark brushless motors, blurred rotors, soft additive thruster glow, glowing orange eye.
 * ============================================================================
 */
function khuonThuong() {
  const B = {
    titan: [],
    gunmetal: [],
    darkMetal: [],
    chrome: [],
    bronze: [],
    canopy: [],
    glowOrange: [],
    glowCyan: [],
  };

  // --- 1A. Sculpted Multi-Plate Bright Silver Titanium Carapace ---
  const spinePts = [
    [-0.44, 0.03],
    [-0.36, 0.17],
    [-0.08, 0.25],
    [0.24, 0.21],
    [0.44, 0.07],
    [0.42, -0.04],
    [0.22, -0.10],
    [-0.24, -0.10],
    [-0.44, -0.02],
  ];
  B.titan.push(
    bakePart(extrudePolygon(spinePts, 0.30, { size: 0.026, thickness: 0.026, segments: 2 }), {
      pos: [0, 0.01, 0],
      rot: [0, -Math.PI * 0.5, 0],
      uvScale: 1.9,
    })
  );

  const cheekPts = [
    [-0.38, -0.01],
    [-0.28, 0.14],
    [0.05, 0.18],
    [0.34, 0.10],
    [0.40, -0.02],
    [0.22, -0.08],
    [-0.24, -0.07],
  ];
  for (const side of [-1, 1]) {
    B.titan.push(
      bakePart(extrudePolygon(cheekPts, 0.13, { size: 0.018, thickness: 0.018, segments: 2 }), {
        pos: [side * 0.23, 0.015, -0.01],
        rot: [0, -Math.PI * 0.5, side * 0.22],
        rotOrder: 'ZYX',
        uvScale: 2.1,
      })
    );
    B.titan.push(
      bakePart(beveledBox(0.14, 0.055, 0.44, 0.012, 2), {
        pos: [side * 0.31, 0.055, -0.02],
        rot: [0.06, side * 0.14, side * -0.32],
        uvScale: 2.2,
      })
    );
    const finPts = [
      [-0.42, 0.12],
      [-0.49, 0.25],
      [-0.36, 0.23],
      [-0.26, 0.12],
    ];
    B.titan.push(
      bakePart(extrudePolygon(finPts, 0.022, { size: 0.005, thickness: 0.005, segments: 1 }), {
        pos: [side * 0.14, 0.02, 0],
        rot: [0, -Math.PI * 0.5, side * -0.22],
        rotOrder: 'ZYX',
        uvScale: 2.5,
      })
    );
  }

  // --- 1B. Dark Smoked Dorsal Visor Canopy ---
  const canopyPts = [
    [-0.16, 0.19],
    [-0.04, 0.265],
    [0.20, 0.235],
    [0.33, 0.155],
    [0.18, 0.145],
    [-0.14, 0.155],
  ];
  B.canopy.push(
    bakePart(extrudePolygon(canopyPts, 0.20, { size: 0.016, thickness: 0.016, segments: 2 }), {
      pos: [0, 0.015, 0.02],
      rot: [0, -Math.PI * 0.5, 0],
      uvScale: 2.0,
    })
  );

  // --- 1C. Lower Armored Gunmetal Belly Chassis & Rear Radiator ---
  B.gunmetal.push(
    bakePart(beveledBox(0.50, 0.16, 0.74, 0.022, 2), {
      pos: [0, -0.08, -0.02],
      uvScale: 2.0,
    })
  );
  B.darkMetal.push(
    bakePart(beveledBox(0.36, 0.09, 0.56, 0.014, 1), {
      pos: [0, -0.155, -0.04],
      uvScale: 2.4,
    })
  );
  for (let i = -2; i <= 2; i++) {
    B.darkMetal.push(
      bakePart(beveledBox(0.24, 0.014, 0.03, 0.003, 1), {
        pos: [0, 0.02 + i * 0.028, -0.465],
        uvScale: 3.0,
      })
    );
  }

  // --- 1D. Front Cyclops Eye Core Housing & Glowing Fiery Orange Lens ---
  B.darkMetal.push(
    bakePart(beveledPolygon(8, 0.155, 0.11, 0.014, Math.PI / 8), {
      pos: [0, -0.005, 0.435],
      uvScale: 2.8,
    })
  );
  B.darkMetal.push(
    bakePart(new THREE.CylinderGeometry(0.112, 0.122, 0.075, 16), {
      pos: [0, -0.005, 0.465],
      rot: [Math.PI * 0.5, 0, 0],
      uvScale: 3.0,
    })
  );
  B.chrome.push(
    bakePart(new THREE.TorusGeometry(0.098, 0.011, 8, 20), {
      pos: [0, -0.005, 0.495],
      uvScale: 4.0,
    })
  );
  B.glowOrange.push(
    bakePart(new THREE.SphereGeometry(0.086, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), {
      pos: [0, -0.005, 0.462],
      rot: [Math.PI * 0.5, 0, 0],
      uvScale: 2.5,
    })
  );

  // --- 1E. Underbelly Gimbal Camera Turret ---
  B.gunmetal.push(
    bakePart(beveledBox(0.18, 0.036, 0.20, 0.006, 1), {
      pos: [0, -0.20, 0.13],
      uvScale: 3.0,
    })
  );
  for (const side of [-1, 1]) {
    B.gunmetal.push(
      bakePart(beveledBox(0.026, 0.125, 0.044, 0.004, 1), {
        pos: [side * 0.095, -0.26, 0.13],
        uvScale: 3.2,
      })
    );
  }
  B.darkMetal.push(
    bakePart(beveledBox(0.155, 0.115, 0.175, 0.012, 2), {
      pos: [0, -0.295, 0.145],
      uvScale: 3.0,
    })
  );
  B.gunmetal.push(
    bakePart(new THREE.CylinderGeometry(0.056, 0.064, 0.068, 16), {
      pos: [0, -0.295, 0.238],
      rot: [Math.PI * 0.5, 0, 0],
      uvScale: 3.5,
    })
  );
  B.chrome.push(
    bakePart(new THREE.TorusGeometry(0.048, 0.006, 8, 18), {
      pos: [0, -0.295, 0.272],
      uvScale: 4.0,
    })
  );
  B.canopy.push(
    bakePart(new THREE.SphereGeometry(0.046, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), {
      pos: [0, -0.295, 0.256],
      rot: [Math.PI * 0.5, 0, 0],
      uvScale: 3.0,
    })
  );
  B.glowCyan.push(
    bakePart(new THREE.BoxGeometry(0.018, 0.012, 0.008), {
      pos: [0.054, -0.262, 0.235],
      uvScale: 4.0,
    })
  );

  // --- 1F. Curved Tactical Landing Skids ---
  for (const side of [-1, 1]) {
    const sx = side * 0.22;
    const ox = side * 0.265;
    const frontLeg = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.72, -0.14, 0.20),
      new THREE.Vector3(ox, -0.25, 0.25),
      new THREE.Vector3(ox, -0.40, 0.22),
    ]);
    B.darkMetal.push(bakePart(new THREE.TubeGeometry(frontLeg, 10, 0.017, 8, false), { uvScale: 3.5 }));

    const rearLeg = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.72, -0.14, -0.24),
      new THREE.Vector3(ox, -0.25, -0.29),
      new THREE.Vector3(ox, -0.40, -0.27),
    ]);
    B.darkMetal.push(bakePart(new THREE.TubeGeometry(rearLeg, 10, 0.017, 8, false), { uvScale: 3.5 }));

    const skidRail = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ox, -0.375, 0.30),
      new THREE.Vector3(ox, -0.405, 0.21),
      new THREE.Vector3(ox, -0.405, -0.27),
      new THREE.Vector3(ox, -0.382, -0.34),
    ]);
    B.gunmetal.push(bakePart(new THREE.TubeGeometry(skidRail, 14, 0.018, 8, false), { uvScale: 3.5 }));

    for (const tz of [0.305, -0.345]) {
      B.chrome.push(
        bakePart(new THREE.SphereGeometry(0.022, 8, 6), {
          pos: [ox, -0.378, tz],
          uvScale: 4.0,
        })
      );
    }
  }

  // --- 1G. 4 Swept Arms, Orange Arm LEDs, Brushless Motors & Rotors ---
  const armSpecs = [
    { root: [-0.22, 0.01, 0.17], hub: [-0.57, 0.02, 0.41], dir: 1 },
    { root: [0.22, 0.01, 0.17], hub: [0.57, 0.02, 0.41], dir: -1 },
    { root: [-0.21, 0.02, -0.19], hub: [-0.56, 0.04, -0.43], dir: -1 },
    { root: [0.21, 0.02, -0.19], hub: [0.56, 0.04, -0.43], dir: 1 },
  ];

  const rotors = [];
  const nozzles = [];

  for (const arm of armSpecs) {
    const { root, hub, dir } = arm;
    B.gunmetal.push(buildArmGeometry(root, hub, 0.088, 0.068, 0.010));
    B.titan.push(
      buildArmGeometry(
        [root[0], root[1] + 0.030, root[2]],
        [hub[0] * 0.88, hub[1] + 0.028, hub[2] * 0.88],
        0.056,
        0.024,
        0.006
      )
    );
    const sideSign = hub[0] > 0 ? 1 : -1;
    const zSign = hub[2] > 0 ? 1 : -1;
    const ledStart = [
      THREE.MathUtils.lerp(root[0], hub[0], 0.34),
      THREE.MathUtils.lerp(root[1], hub[1], 0.34) - 0.004,
      THREE.MathUtils.lerp(root[2], hub[2], 0.34) + zSign * 0.038,
    ];
    const ledEnd = [
      THREE.MathUtils.lerp(root[0], hub[0], 0.78),
      THREE.MathUtils.lerp(root[1], hub[1], 0.78) - 0.004,
      THREE.MathUtils.lerp(root[2], hub[2], 0.78) + zSign * 0.038,
    ];
    B.glowOrange.push(buildArmGeometry(ledStart, ledEnd, 0.016, 0.014, 0.002));

    const [hx, hy, hz] = hub;
    B.darkMetal.push(
      bakePart(new THREE.CylinderGeometry(0.086, 0.096, 0.115, 16), {
        pos: [hx, hy - 0.005, hz],
        uvScale: 3.0,
      })
    );
    B.gunmetal.push(
      bakePart(new THREE.CylinderGeometry(0.098, 0.092, 0.042, 16), {
        pos: [hx, hy + 0.032, hz],
        uvScale: 3.2,
      })
    );
    B.bronze.push(
      bakePart(new THREE.CylinderGeometry(0.099, 0.099, 0.016, 16), {
        pos: [hx, hy + 0.004, hz],
        uvScale: 3.5,
      })
    );
    B.chrome.push(
      bakePart(new THREE.CylinderGeometry(0.018, 0.044, 0.048, 12), {
        pos: [hx, hy + 0.086, hz],
        uvScale: 4.0,
      })
    );
    B.glowCyan.push(
      bakePart(new THREE.CylinderGeometry(0.062, 0.048, 0.026, 14), {
        pos: [hx, hy - 0.072, hz],
        uvScale: 3.5,
      })
    );
    B.glowOrange.push(
      bakePart(beveledBox(0.022, 0.012, 0.048, 0.002, 1), {
        pos: [hx + sideSign * 0.086, hy + 0.014, hz],
        uvScale: 4.0,
      })
    );

    nozzles.push([hx, hy - 0.068, hz]);

    rotors.push({ x: hx, y: hy + 0.084, z: hz, r: 0.235, dir: dir });
  }

  return dungKhuon(B, { rotors, nozzles, mat: [0, -0.005, 0.462], matR: 0.09, quang: [0, -0.005, 0.56], hpY: 0.52 });
}

/**
 * ============================================================================
 * 2. FAST DRONE ('nhanh') — Hit radius 0.42, max reach <= 0.714
 * Sleek razor-thin titanium dart silhouette, neon magenta-pink core & wing blades.
 * ============================================================================
 */
function khuonNhanh() {
  const B = {
    titan: [],
    gunmetal: [],
    darkMetal: [],
    chrome: [],
    canopy: [],
    glowMagenta: [],
  };

  const hullPts = [
    [-0.40, 0.04],
    [-0.22, 0.14],
    [0.06, 0.16],
    [0.41, 0.01],
    [0.34, -0.07],
    [-0.14, -0.09],
    [-0.38, -0.03],
  ];
  B.titan.push(
    bakePart(extrudePolygon(hullPts, 0.24, { size: 0.018, thickness: 0.018, segments: 2 }), {
      pos: [0, 0.01, 0],
      rot: [0, -Math.PI * 0.5, 0],
      uvScale: 2.2,
    })
  );

  for (const side of [-1, 1]) {
    const wingPts = [
      [-0.30, -0.02],
      [-0.08, 0.09],
      [0.24, 0.04],
      [0.30, -0.04],
      [-0.22, -0.06],
    ];
    B.titan.push(
      bakePart(extrudePolygon(wingPts, 0.10, { size: 0.012, thickness: 0.012, segments: 2 }), {
        pos: [side * 0.18, 0.01, -0.02],
        rot: [0, -Math.PI * 0.5, side * 0.30],
        rotOrder: 'ZYX',
        uvScale: 2.4,
      })
    );
    const finPts = [
      [-0.38, 0.05],
      [-0.48, 0.26],
      [-0.32, 0.22],
      [-0.18, 0.07],
    ];
    B.gunmetal.push(
      bakePart(extrudePolygon(finPts, 0.018, { size: 0.004, thickness: 0.004, segments: 1 }), {
        pos: [side * 0.14, 0.02, 0],
        rot: [0, -Math.PI * 0.5, side * -0.42],
        rotOrder: 'ZYX',
        uvScale: 2.8,
      })
    );
    B.glowMagenta.push(
      bakePart(beveledBox(0.012, 0.14, 0.016, 0.002, 1), {
        pos: [side * 0.20, 0.145, -0.27],
        rot: [-0.52, 0, side * -0.42],
        rotOrder: 'ZYX',
        uvScale: 3.5,
      })
    );
  }

  const visorPts = [
    [-0.14, 0.12],
    [0.02, 0.175],
    [0.26, 0.105],
    [0.33, 0.055],
    [0.14, 0.065],
    [-0.12, 0.085],
  ];
  B.canopy.push(
    bakePart(extrudePolygon(visorPts, 0.16, { size: 0.012, thickness: 0.012, segments: 2 }), {
      pos: [0, 0.012, 0.01],
      rot: [0, -Math.PI * 0.5, 0],
      uvScale: 2.2,
    })
  );

  B.gunmetal.push(
    bakePart(beveledBox(0.32, 0.11, 0.56, 0.016, 2), {
      pos: [0, -0.06, -0.02],
      uvScale: 2.4,
    })
  );
  B.darkMetal.push(
    bakePart(beveledBox(0.11, 0.07, 0.16, 0.008, 1), {
      pos: [0, -0.145, 0.14],
      uvScale: 3.2,
    })
  );
  B.canopy.push(
    bakePart(new THREE.SphereGeometry(0.032, 12, 8), {
      pos: [0, -0.145, 0.215],
      uvScale: 3.0,
    })
  );

  B.darkMetal.push(
    bakePart(beveledBox(0.175, 0.095, 0.075, 0.010, 2), {
      pos: [0, -0.005, 0.385],
      uvScale: 3.0,
    })
  );
  B.glowMagenta.push(
    bakePart(beveledBox(0.135, 0.044, 0.040, 0.006, 2), {
      pos: [0, -0.005, 0.412],
      uvScale: 3.0,
    })
  );
  B.glowMagenta.push(
    bakePart(new THREE.SphereGeometry(0.042, 14, 10), {
      pos: [0, -0.005, 0.422],
      uvScale: 3.0,
    })
  );

  const armSpecs = [
    { root: [-0.14, 0.0, 0.12], hub: [-0.42, 0.0, 0.28], dir: 1 },
    { root: [0.14, 0.0, 0.12], hub: [0.42, 0.0, 0.28], dir: -1 },
    { root: [-0.14, 0.01, -0.14], hub: [-0.44, 0.02, -0.30], dir: -1 },
    { root: [0.14, 0.01, -0.14], hub: [0.44, 0.02, -0.30], dir: 1 },
  ];

  const rotors = [];
  const nozzles = [];

  for (const arm of armSpecs) {
    const { root, hub, dir } = arm;
    B.gunmetal.push(buildArmGeometry(root, hub, 0.062, 0.042, 0.007));
    B.titan.push(
      buildArmGeometry(
        [root[0], root[1] + 0.020, root[2]],
        [hub[0] * 0.86, hub[1] + 0.018, hub[2] * 0.86],
        0.042,
        0.016,
        0.004
      )
    );
    const zSign = hub[2] > 0 ? 1 : -1;
    B.glowMagenta.push(
      buildArmGeometry(
        [
          THREE.MathUtils.lerp(root[0], hub[0], 0.25),
          THREE.MathUtils.lerp(root[1], hub[1], 0.25),
          THREE.MathUtils.lerp(root[2], hub[2], 0.25) + zSign * 0.026,
        ],
        [
          THREE.MathUtils.lerp(root[0], hub[0], 0.80),
          THREE.MathUtils.lerp(root[1], hub[1], 0.80),
          THREE.MathUtils.lerp(root[2], hub[2], 0.80) + zSign * 0.026,
        ],
        0.012,
        0.012,
        0.002
      )
    );

    const [hx, hy, hz] = hub;
    B.darkMetal.push(
      bakePart(new THREE.CylinderGeometry(0.064, 0.072, 0.088, 14), {
        pos: [hx, hy, hz],
        uvScale: 3.2,
      })
    );
    B.chrome.push(
      bakePart(new THREE.CylinderGeometry(0.014, 0.032, 0.036, 10), {
        pos: [hx, hy + 0.064, hz],
        uvScale: 4.0,
      })
    );
    B.glowMagenta.push(
      bakePart(new THREE.CylinderGeometry(0.048, 0.036, 0.020, 12), {
        pos: [hx, hy - 0.052, hz],
        uvScale: 3.5,
      })
    );

    nozzles.push([hx, hy - 0.050, hz]);

    rotors.push({ x: hx, y: hy + 0.062, z: hz, r: 0.175, dir: dir });
  }

  return dungKhuon(B, { rotors, nozzles, mat: [0, -0.005, 0.422], matR: 0.05, quang: [0, -0.005, 0.47], hpY: 0.42 });
}

/**
 * ============================================================================
 * 3. BOSS DRONE ('trum') — Hit radius 1.45, max reach <= 2.465
 * Heavy silver-black tiered hexagonal fortress armor, blazing crimson core & narrow slits,
 * 6 ducted turbo-rotors with soft additive thruster glow, and open slowly rotating large
 * transparent hexagonal shield panels with glowing rims.
 * ============================================================================
 */
function khuonTrum() {
  const B = {
    titan: [],
    gunmetal: [],
    darkMetal: [],
    chrome: [],
    canopy: [],
    glowRed: [],
    glowCyan: [],
  };

  // --- 3A. Heavy Tiered Silver-Black Hexagonal Fortress Carapace ---
  B.gunmetal.push(
    bakePart(beveledPolygon(6, 1.24, 0.56, 0.055, 0), {
      pos: [0, -0.04, 0],
      rot: [Math.PI * 0.5, 0, 0],
      uvScale: 0.9,
    })
  );
  B.darkMetal.push(
    bakePart(beveledPolygon(6, 0.94, 0.34, 0.045, 0), {
      pos: [0, -0.40, 0],
      rot: [Math.PI * 0.5, 0, 0],
      uvScale: 1.0,
    })
  );
  B.titan.push(
    bakePart(beveledPolygon(6, 1.12, 0.32, 0.055, 0), {
      pos: [0, 0.30, 0],
      rot: [Math.PI * 0.5, 0, 0],
      uvScale: 0.95,
    })
  );
  B.titan.push(
    bakePart(beveledPolygon(6, 0.72, 0.20, 0.040, 0), {
      pos: [0, 0.52, -0.04],
      rot: [Math.PI * 0.5, 0, 0],
      uvScale: 1.1,
    })
  );
  B.canopy.push(
    bakePart(beveledPolygon(6, 0.44, 0.14, 0.032, 0), {
      pos: [0, 0.64, 0.06],
      rot: [Math.PI * 0.5, 0, 0],
      uvScale: 1.4,
    })
  );

  // 6 Heavy Sloped Silver Titanium Reactive Armor Plates + Crisp Narrow Red Radiator Slits
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);

    if (i !== 0) {
      B.titan.push(
        bakePart(beveledBox(0.92, 0.42, 0.14, 0.028, 2), {
          pos: [sinA * 1.14, 0.08, cosA * 1.14],
          rot: [0, a, 0],
          uvScale: 1.1,
        })
      );
    } else {
      // Split silver armored brow & chin plates framing the crimson reactor core
      B.titan.push(
        bakePart(beveledBox(1.08, 0.22, 0.18, 0.028, 2), {
          pos: [0, 0.35, 1.14],
          rot: [0.22, 0, 0],
          uvScale: 1.1,
        })
      );
      B.titan.push(
        bakePart(beveledBox(0.94, 0.16, 0.16, 0.024, 2), {
          pos: [0, -0.35, 1.08],
          rot: [-0.24, 0, 0],
          uvScale: 1.1,
        })
      );
    }

    // Crisp recessed narrow crimson radiator slit around upper silver-black collar
    B.glowRed.push(
      bakePart(beveledBox(0.42, 0.042, 0.05, 0.006, 1), {
        pos: [sinA * 0.98, 0.43, cosA * 0.98],
        rot: [0, a, 0],
        uvScale: 2.0,
      })
    );
  }

  // --- 3B. Massive Armored Crimson Reactor Eye Core (front +Z) ---
  B.darkMetal.push(
    bakePart(beveledPolygon(6, 0.45, 0.24, 0.032, 0), {
      pos: [0, 0.0, 1.14],
      uvScale: 1.6,
    })
  );
  B.gunmetal.push(
    bakePart(new THREE.TorusGeometry(0.32, 0.036, 10, 24), {
      pos: [0, 0.0, 1.25],
      uvScale: 2.5,
    })
  );
  B.chrome.push(
    bakePart(new THREE.TorusGeometry(0.24, 0.022, 8, 20), {
      pos: [0, 0.0, 1.27],
      uvScale: 3.0,
    })
  );
  B.glowRed.push(
    bakePart(new THREE.SphereGeometry(0.245, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), {
      pos: [0, 0.0, 1.18],
      rot: [Math.PI * 0.5, 0, 0],
      uvScale: 1.8,
    })
  );

  // --- 3C. Twin Heavy Underbelly Plasma Cannon Turrets ---
  for (const side of [-1, 1]) {
    B.darkMetal.push(
      bakePart(beveledBox(0.28, 0.24, 0.58, 0.024, 2), {
        pos: [side * 0.58, -0.54, 0.36],
        uvScale: 1.8,
      })
    );
    B.gunmetal.push(
      bakePart(new THREE.CylinderGeometry(0.065, 0.075, 0.46, 14), {
        pos: [side * 0.58, -0.54, 0.78],
        rot: [Math.PI * 0.5, 0, 0],
        uvScale: 2.5,
      })
    );
    B.glowRed.push(
      bakePart(new THREE.CylinderGeometry(0.040, 0.040, 0.05, 12), {
        pos: [side * 0.58, -0.54, 1.00],
        rot: [Math.PI * 0.5, 0, 0],
        uvScale: 3.0,
      })
    );
  }

  // --- 3D. 6 Heavy Silver-Black Radial Arms + Ducted Turbo-Rotor Rings ---
  const armAngles = [
    Math.PI * 0.20,
    Math.PI * 0.50,
    Math.PI * 0.80,
    -Math.PI * 0.20,
    -Math.PI * 0.50,
    -Math.PI * 0.80,
  ];

  const rotors = [];
  const nozzles = [];

  for (let i = 0; i < armAngles.length; i++) {
    const a = armAngles[i];
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    const root = [sx * 0.95, 0.02, cz * 0.95];
    const hub = [sx * 1.86, 0.04, cz * 1.86];

    B.gunmetal.push(buildArmGeometry(root, hub, 0.24, 0.17, 0.024));
    B.titan.push(
      buildArmGeometry(
        [sx * 0.98, 0.11, cz * 0.98],
        [sx * 1.58, 0.12, cz * 1.58],
        0.17,
        0.075,
        0.015
      )
    );
    // Slim recessed glowing crimson slit along each heavy arm
    B.glowRed.push(
      buildArmGeometry(
        [sx * 1.15, 0.02, cz * 1.15],
        [sx * 1.48, 0.03, cz * 1.48],
        0.248,
        0.020,
        0.003
      )
    );

    const [hx, hy, hz] = hub;
    B.darkMetal.push(
      bakePart(new THREE.TorusGeometry(0.49, 0.056, 10, 20), {
        pos: [hx, hy + 0.02, hz],
        rot: [Math.PI * 0.5, 0, 0],
        uvScale: 1.8,
      })
    );
    B.titan.push(
      bakePart(new THREE.TorusGeometry(0.51, 0.026, 8, 20), {
        pos: [hx, hy + 0.068, hz],
        rot: [Math.PI * 0.5, 0, 0],
        uvScale: 2.0,
      })
    );
    B.darkMetal.push(
      bakePart(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 14), {
        pos: [hx, hy, hz],
        uvScale: 2.0,
      })
    );
    B.chrome.push(
      bakePart(new THREE.CylinderGeometry(0.04, 0.09, 0.08, 12), {
        pos: [hx, hy + 0.14, hz],
        uvScale: 3.0,
      })
    );
    B.glowCyan.push(
      bakePart(new THREE.CylinderGeometry(0.11, 0.08, 0.05, 12), {
        pos: [hx, hy - 0.12, hz],
        uvScale: 2.5,
      })
    );
    B.glowRed.push(
      bakePart(beveledBox(0.06, 0.036, 0.10, 0.006, 1), {
        pos: [hx + sx * 0.53, hy + 0.02, hz + cz * 0.53],
        rot: [0, a, 0],
        uvScale: 3.0,
      })
    );

    nozzles.push([hx, hy - 0.12, hz]);

    rotors.push({ x: hx, y: hy + 0.09, z: hz, r: 0.44, dir: i % 2 === 0 ? 1 : -1 });
  }

  return dungKhuon(B, { rotors, nozzles, mat: [0, 0, 1.18], matR: 0.25, quang: [0, 0, 1.42], hpY: 1.5 });
}

/**
 * ============================================================================
 * 4. HEAVY DRONE ('tank') — Hit radius 0.75: than luc giac det, giap suon, hai phao, bon canh boc vanh, loi vang.
 * ============================================================================
 */
function khuonNang() {
  const B = { titan: [], gunmetal: [], darkMetal: [], chrome: [], canopy: [], glowGold: [], glowCyan: [] };
  B.gunmetal.push(bakePart(beveledPolygon(6, 0.60, 0.26, 0.03, 0), { pos: [0, -0.02, 0], rot: [Math.PI * 0.5, 0, 0], uvScale: 1.4 }));
  B.titan.push(bakePart(beveledPolygon(6, 0.52, 0.14, 0.03, 0), { pos: [0, 0.16, -0.02], rot: [Math.PI * 0.5, 0, 0], uvScale: 1.5 }));
  B.titan.push(bakePart(beveledPolygon(6, 0.32, 0.10, 0.022, 0), { pos: [0, 0.26, -0.05], rot: [Math.PI * 0.5, 0, 0], uvScale: 1.8 }));
  B.canopy.push(bakePart(beveledPolygon(6, 0.19, 0.07, 0.016, 0), { pos: [0, 0.32, -0.02], rot: [Math.PI * 0.5, 0, 0], uvScale: 2 }));
  B.darkMetal.push(bakePart(beveledPolygon(6, 0.44, 0.16, 0.024, 0), { pos: [0, -0.20, 0], rot: [Math.PI * 0.5, 0, 0], uvScale: 1.6 }));
  // Giap tran, cam va hai ma day
  B.titan.push(bakePart(beveledBox(0.56, 0.12, 0.12, 0.02, 2), { pos: [0, 0.175, 0.53], rot: [0.28, 0, 0], uvScale: 1.8 }));
  B.titan.push(bakePart(beveledBox(0.46, 0.09, 0.11, 0.018, 2), { pos: [0, -0.185, 0.50], rot: [-0.28, 0, 0], uvScale: 1.8 }));
  for (const side of [-1, 1]) {
    B.titan.push(bakePart(beveledBox(0.13, 0.34, 0.62, 0.028, 2), { pos: [side * 0.60, 0.0, 0.04], rot: [0, side * 0.10, side * -0.16], uvScale: 1.6 }));
    B.gunmetal.push(bakePart(beveledBox(0.06, 0.20, 0.40, 0.014, 1), { pos: [side * 0.68, -0.01, 0.06], rot: [0, side * 0.10, side * -0.16], uvScale: 2 }));
    B.glowGold.push(bakePart(beveledBox(0.02, 0.028, 0.30, 0.004, 1), { pos: [side * 0.715, 0.035, 0.07], rot: [0, side * 0.10, side * -0.16], uvScale: 3 }));
    // Phao doi treo duoi bung
    B.darkMetal.push(bakePart(beveledBox(0.15, 0.13, 0.32, 0.016, 2), { pos: [side * 0.30, -0.30, 0.18], uvScale: 2.2 }));
    B.gunmetal.push(bakePart(new THREE.CylinderGeometry(0.036, 0.043, 0.30, 14), { pos: [side * 0.30, -0.30, 0.46], rot: [Math.PI * 0.5, 0, 0], uvScale: 3 }));
    B.chrome.push(bakePart(new THREE.TorusGeometry(0.039, 0.008, 6, 14), { pos: [side * 0.30, -0.30, 0.61], uvScale: 4 }));
    B.glowGold.push(bakePart(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12), { pos: [side * 0.30, -0.30, 0.605], rot: [Math.PI * 0.5, 0, 0], uvScale: 3 }));
  }
  // Mat cam bien
  B.darkMetal.push(bakePart(beveledPolygon(6, 0.215, 0.14, 0.02, 0), { pos: [0, 0, 0.55], uvScale: 2.4 }));
  B.chrome.push(bakePart(new THREE.TorusGeometry(0.142, 0.014, 8, 22), { pos: [0, 0, 0.625], uvScale: 3.5 }));
  B.glowGold.push(bakePart(new THREE.SphereGeometry(0.125, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), { pos: [0, 0, 0.575], rot: [Math.PI * 0.5, 0, 0], uvScale: 2 }));
  const rotors = [], nozzles = [];
  for (const [i, a] of [0.27, 0.73, -0.73, -0.27].entries()) {
    const sx = Math.sin(a * Math.PI), cz = Math.cos(a * Math.PI), hx = sx * 1.0, hz = cz * 0.94, hy = 0.08;
    B.gunmetal.push(buildArmGeometry([sx * 0.46, 0.03, cz * 0.46], [sx * 0.76, 0.07, cz * 0.72], 0.15, 0.10, 0.014));
    B.darkMetal.push(bakePart(new THREE.TorusGeometry(0.255, 0.032, 8, 20), { pos: [hx, hy + 0.01, hz], rot: [Math.PI * 0.5, 0, 0], uvScale: 2.4 }));
    B.titan.push(bakePart(new THREE.TorusGeometry(0.268, 0.015, 6, 20), { pos: [hx, hy + 0.04, hz], rot: [Math.PI * 0.5, 0, 0], uvScale: 2.6 }));
    B.darkMetal.push(bakePart(new THREE.CylinderGeometry(0.075, 0.085, 0.13, 14), { pos: [hx, hy, hz], uvScale: 3 }));
    B.chrome.push(bakePart(new THREE.CylinderGeometry(0.02, 0.05, 0.045, 10), { pos: [hx, hy + 0.085, hz], uvScale: 4 }));
    B.glowCyan.push(bakePart(new THREE.CylinderGeometry(0.06, 0.045, 0.03, 12), { pos: [hx, hy - 0.075, hz], uvScale: 3 }));
    rotors.push({ x: hx, y: hy + 0.055, z: hz, r: 0.235, dir: i % 2 ? -1 : 1 }); nozzles.push([hx, hy - 0.075, hz]);
  }
  return dungKhuon(B, { rotors, nozzles, mat: [0, 0, 0.575], matR: 0.13, quang: [0, 0, 0.74], hpY: 0.62 });
}

// ============================================================================
// QUAN LY DAN DRONE: tat ca ve bang InstancedMesh, chiec ngoai khung hinh thi bo qua
// ============================================================================
const LOAI = {
  scout: { khuon: khuonNhanh, r: 0.42, mau: '#ff5ad6', luaMau: '#ff5ae4', lua: [0.17, 0.27], quang: [0.40, 0.32], canh: 44, lac: 0.11, tan: 4.6, nga: 0.22 },
  gunner: { khuon: khuonThuong, r: 0.56, mau: '#ff8a3c', luaMau: '#4cdcff', lua: [0.22, 0.34], quang: [0.44, 0.44], canh: 36, lac: 0.075, tan: 3.0, nga: 0.14 },
  tank: { khuon: khuonNang, r: 0.75, mau: '#ffc04a', luaMau: '#4cdcff', lua: [0.27, 0.40], quang: [0.62, 0.62], canh: 32, lac: 0.06, tan: 2.4, nga: 0.09 },
  boss: { khuon: khuonTrum, r: 1.45, mau: '#ff4a48', luaMau: '#4cdcff', lua: [0.50, 0.72], quang: [1.20, 1.20], canh: 26, lac: 0.045, tan: 1.7, nga: 0.06 },
};
const TOI_DA = 40, TOI_DA_CANH = 170;
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _look = new THREE.Matrix4();
const _than = new THREE.Matrix4(), _toi = new THREE.Vector3(), _phai = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color(), _up = new THREE.Vector3(0, 1, 0), _goc = new THREE.Vector3(), _cau = new THREE.Sphere(), _nam = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI * 0.5, 0, 0));
const kep = (x, a, b) => Math.min(b, Math.max(a, x));

export function createDroneManager(scene, kit) {
  const { materials, textures } = kit;

  // Mot chat lieu cho moi loai drone: kim loai va do nham doc tu dinh, chop sang rieng tung chiec khi trung dan
  const matThan = new THREE.MeshStandardMaterial({ map: materials.titan.map, vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 1.35 });
  matThan.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aChat;\nattribute float iChop;\nvarying vec2 vChat;\nvarying float vChop;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvChat = aChat;\nvChop = iChop;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vChat;\nvarying float vChop;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vChat.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vChat.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.86, 0.68) * vChop;');
  };
  const matSang = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

  const them = (geo, mat, max, thuTu = 0) => { const x = new THREE.InstancedMesh(geo, mat, max); x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.frustumCulled = false; x.renderOrder = thuTu; x.setColorAt(0, _c.set(0xffffff)); x.count = 0; x.visible = false; scene.add(x); return x; };
  const khoi = {};
  for (const ten of Object.keys(LOAI)) {
    const k = LOAI[ten].khuon(); k.chop = new THREE.InstancedBufferAttribute(new Float32Array(TOI_DA), 1); k.chop.setUsage(THREE.DynamicDrawUsage); k.than.setAttribute('iChop', k.chop);
    k.meshThan = them(k.than, matThan, TOI_DA); k.meshSang = them(k.sang, matSang, TOI_DA); khoi[ten] = k;
  }
  const tam = new THREE.PlaneGeometry(1, 1), cong = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
  const canh = them(new THREE.CircleGeometry(1, 22), new THREE.MeshBasicMaterial({ map: textures.rotor, transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide }), TOI_DA_CANH, 1);
  const luaGeo = mergeGeometries([0, 1, 2].map((i) => bakePart(new THREE.PlaneGeometry(1, 1), { pos: [0, -0.42, 0], rot: [0, i * Math.PI / 3, 0] })));
  const lua = them(luaGeo, new THREE.MeshBasicMaterial({ ...cong, map: textures.plume, opacity: 0.55, side: THREE.DoubleSide }), TOI_DA_CANH, 2);
  const quang = them(tam, new THREE.MeshBasicMaterial({ ...cong, map: textures.glowWhite, opacity: 0.9 }), TOI_DA, 3);
  const vongNap = them(tam, new THREE.MeshBasicMaterial({ map: textures.vongTrang, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }), TOI_DA, 4);
  const thanhGeo = new THREE.PlaneGeometry(1, 1); thanhGeo.translate(0.5, 0, 0);
  const mauNen = them(thanhGeo, new THREE.MeshBasicMaterial({ color: 0x050b12, transparent: true, opacity: 0.72, depthTest: false, depthWrite: false }), TOI_DA, 20);
  const mauDay = them(thanhGeo, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), TOI_DA, 21);

  // Khien luc giac cua trum
  const khien = new THREE.Group(), khienGeo = buildBossHexShieldGeometry();
  khien.add(new THREE.Mesh(khienGeo, materials.bossShieldPanelEdge), new THREE.Mesh(khienGeo, materials.bossShieldPanelAdd)); khien.visible = false; scene.add(khien);
  let khienQuay = 0, coKhien = false;

  const chung = [canh, lua, quang, vongNap, mauNen, mauDay], nhinThay = new THREE.Frustum();
  let cam = null;
  function beginFrame(camera) {
    cam = camera; nhinThay.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); coKhien = false;
    for (const ten in khoi) khoi[ten].meshThan.count = khoi[ten].meshSang.count = 0;
    for (const x of chung) x.count = 0;
  }
  function dat(mesh, max, m, mau) { const i = mesh.count; if (i >= max) return; mesh.count = i + 1; mesh.setMatrixAt(i, m); mesh.setColorAt(i, mau); }

  /** Xep mot chiec vao cac khoi ve chung. M: vi tri than; nap 0..1: dang tu dien; chop 0..1: vua trung dan */
  function xep(e, M, tiLe, dt, time, nap, chop) {
    const L = LOAI[e.type], k = khoi[e.type], i = k.meshThan.count; if (i >= TOI_DA) return;
    k.meshThan.count = i + 1; k.meshThan.setMatrixAt(i, M); k.chop.setX(i, chop);
    const nhip = 0.92 + 0.08 * Math.sin(time * 7.5 + e.pha), nong = nhip + nap * 1.6 + e.xungNap * 0.8;
    k.meshSang.count = i + 1; k.meshSang.setMatrixAt(i, M); k.meshSang.setColorAt(i, _c.setRGB(nong, nong, nong));

    _c.set(L.luaMau); const daiLua = 0.92 + 0.11 * Math.sin(time * 24 + e.pha);
    for (let j = 0; j < k.nozzles.length; j++) { const n = k.nozzles[j]; _p.set(n[0], n[1], n[2]); _s.set(L.lua[0], L.lua[1] * daiLua, L.lua[0]); dat(lua, TOI_DA_CANH, _m2.multiplyMatrices(M, _m.compose(_p, _q.identity(), _s)), _c); }
    _c.setRGB(1, 1, 1); e.goc += dt * L.canh * (1 + nap * 0.5);
    for (let j = 0; j < k.rotors.length; j++) { const r = k.rotors[j]; _p.set(r.x, r.y, r.z); _q.setFromAxisAngle(_up, e.goc * r.dir + j).multiply(_nam); _s.setScalar(r.r); dat(canh, TOI_DA_CANH, _m2.multiplyMatrices(M, _m.compose(_p, _q, _s)), _c); }

    // Quang sang mat va vong tu dien luon quay ve phia nguoi choi
    _p.fromArray(k.quang).applyMatrix4(M); _c.set(L.mau); const to = tiLe * (1 + nap * 0.9 + e.xungNap * 0.35);
    _s.set(L.quang[0] * to, L.quang[1] * to, 1); dat(quang, TOI_DA, _m.compose(_p, cam.quaternion, _s), _c.multiplyScalar(0.82 + 0.16 * Math.sin(time * 7.5 + e.pha) + nap * 0.8));
    if (nap > 0.04) { _s.setScalar(L.quang[0] * tiLe * (3.1 - 2.2 * nap)); dat(vongNap, TOI_DA, _m.compose(_p, cam.quaternion, _s), _c.set(L.mau).lerp(_mauTrang, nap * 0.5)); }
  }
  const _mauTrang = new THREE.Color(0xffffff);

  function updateEntry(e, d, dt, time) {
    const L = LOAI[e.type], tiLe = (d.radius > 0.05 ? d.radius : L.r) / L.r, r = L.r * tiLe;
    _toi.set(-d.x, -d.y, -d.z); const xa = _toi.length() || 1; _toi.multiplyScalar(1 / xa);
    _phai.crossVectors(_up, _toi); if (_phai.lengthSq() > 1e-4) _phai.normalize();
    _v.set(d.vx || 0, d.vy || 0, d.vz || 0); const em = 1 - Math.exp(-9 * dt);
    e.lan += (kep(-_v.dot(_phai) * L.nga, -0.45, 0.45) - e.lan) * em; e.chui += (kep(_v.dot(_toi) * L.nga, -0.32, 0.32) - e.chui) * em;
    e.hitJolt *= Math.exp(-13 * dt); e.xungNap *= Math.exp(-5.5 * dt); if (e.chargePulse) { e.xungNap = 1; e.chargePulse = 0; }

    _p.set(d.x + Math.cos(time * L.tan * 0.72 + e.pha) * 0.05 * r, d.y + Math.sin(time * L.tan + e.pha) * L.lac * r, d.z);
    _cau.center.copy(_p); _cau.radius = r * 2.1; if (!nhinThay.intersectsSphere(_cau)) return;
    _q.setFromRotationMatrix(_look.lookAt(_goc, _p, _up)); // lookAt(mat, dich): +Z cua drone huong ve nguoi choi
    _than.compose(_p, _q, _s.setScalar(tiLe));
    _e.set(e.chui + 0.10 - e.hitJolt * 0.25 + Math.sin(time * 1.9 + e.pha) * 0.04, Math.cos(time * 1.3 + e.pha) * 0.10, e.lan + Math.sin(time * L.tan * 0.8 + e.pha) * 0.05 + e.hitJolt * 0.16);
    _p.set(0, 0, -e.hitJolt * 0.2); _than.multiply(_m.compose(_p, _q2.setFromEuler(_e), _s.setScalar(1)));

    const nap = kep(d.charging || 0, 0, 1), chop = kep(d.flash || 0, 0, 1);
    xep(e, _than, tiLe, dt, time, nap, chop * 0.2);

    if (e.type === 'boss' && !coKhien) {
      coKhien = true; khienQuay += dt * 0.28; _e.set(0, khienQuay, Math.sin(time * 0.65) * 0.07);
      _p.set(d.x, d.y, d.z); khien.position.copy(_p); khien.quaternion.setFromEuler(_e); khien.scale.setScalar(tiLe * (1 + chop * 0.04));
      materials.bossShieldPanelAdd.opacity = 0.72 + 0.12 * Math.sin(time * 3.8) + chop * 0.3; materials.bossShieldPanelEdge.opacity = 0.34 + chop * 0.4;
    }
    // Thanh mau: trum luon hien, loai khac hien khi da dinh dan
    const hp = kep((d.hp ?? 1) / (d.maxHp || 1), 0, 1);
    if (e.type === 'boss' || hp < 0.995) {
      const rong = Math.max(r * 1.7, xa * 0.085), cao = Math.max(0.035, xa * 0.0085); _v.set(1, 0, 0).applyQuaternion(cam.quaternion);
      _p.set(d.x, d.y + khoi[e.type].hpY * tiLe + cao * 2, d.z).addScaledVector(_v, -rong * 0.5);
      dat(mauNen, TOI_DA, _m.compose(_p, cam.quaternion, _s.set(rong, cao, 1)), _c.set(0xffffff));
      dat(mauDay, TOI_DA, _m.compose(_p, cam.quaternion, _s.set(rong * Math.max(0.01, hp), cao * 0.62, 1)), _c.set(hp < 0.35 ? '#ff3b40' : '#ffa53c'));
    }
  }

  function commit() {
    for (const ten in khoi) { const k = khoi[ten]; for (const x of [k.meshThan, k.meshSang]) { x.visible = x.count > 0; if (x.count) { x.instanceMatrix.needsUpdate = true; x.instanceColor.needsUpdate = true; } } if (k.meshThan.count) k.chop.needsUpdate = true; }
    for (const x of chung) { x.visible = x.count > 0; if (x.count) { x.instanceMatrix.needsUpdate = true; x.instanceColor.needsUpdate = true; } }
    khien.visible = coKhien;
  }

  const acquire = (loai) => ({ type: LOAI[loai] ? loai : 'scout', pha: Math.random() * Math.PI * 2, goc: Math.random() * 6, lan: 0, chui: 0, hitJolt: 0, chargePulse: 0, xungNap: 0, syncStamp: 0 });
  const trungBay = acquire('gunner');
  /** Drone trung bay o man bat dau, toa do tinh theo camera */
  function showcase(pos, euler, tiLe, dt, time) {
    _than.compose(pos, _q.setFromEuler(euler), _s.setScalar(tiLe)).premultiply(cam.matrixWorld); xep(trungBay, _than, tiLe, dt, time, 0, 0);
  }
  return { beginFrame, updateEntry, commit, acquire, showcase };
}
