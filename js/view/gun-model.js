import * as THREE from 'three';
import {
  bakePart,
  mergeGeometries,
  extrudePolygon,
  beveledBox,
} from './geom.js';

/**
 * Helper to create a rounded-rectangle Path/Shape centered at (0,0).
 */
function makeRoundedRectShape(w, h, r) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const rad = Math.min(r, hw * 0.9, hh * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

function makeRoundedRectHole(w, h, r) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const rad = Math.min(r, hw * 0.9, hh * 0.9);
  const p = new THREE.Path();
  p.moveTo(-hw + rad, -hh);
  p.lineTo(hw - rad, -hh);
  p.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  p.lineTo(hw, hh - rad);
  p.quadraticCurveTo(hw, hh, hw - rad, hh);
  p.lineTo(-hw + rad, hh);
  p.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  p.lineTo(-hw, -hh + rad);
  p.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return p;
}

/**
 * Extrude a side-view polygon (sx = forward along -Z, sy = up along +Y)
 * into world X thickness and position at xOffset.
 */
function sidePlate(points, thickness, xOffset, bevel = {}, uvScale = 2.6) {
  const g = extrudePolygon(points, thickness, {
    size: bevel.size ?? 0.006,
    thickness: bevel.thickness ?? 0.006,
    segments: bevel.segments ?? 2,
  });
  return bakePart(g, {
    pos: [xOffset, 0, 0],
    rot: [0, Math.PI * 0.5, 0],
    uvScale,
  });
}

/**
 * Build the first-person sci-fi Railgun / Pulse Rifle.
 * Local axes: -Z forward (muzzle), +Z rear (stock), +Y up (sight), -X left (camera-facing side).
 */
export function buildGun(kit) {
  const { materials, makeGlowSprite } = kit;

  const group = new THREE.Group();
  group.name = 'SciFiRailgun';

  // Recoil sub-root so recoil kick & recovery animate smoothly without fighting base placement
  const recoilRoot = new THREE.Group();
  group.add(recoilRoot);

  // Geometry buckets merged by material for minimal draw calls
  const B = {
    titan: [],
    gunmetal: [],
    darkMetal: [],
    chrome: [],
    bronze: [],
    carbon: [],
    rubber: [],
    glowCyan: [],
  };

  // =========================================================================
  // 1. TITANIUM SILVER OUTER ARMOR SHROUDS (multi-tiered beveled plates)
  // =========================================================================
  for (const side of [-1, 1]) {
    // 1A. Upper-forward sleek chamfered barrel shroud (arches cleanly over plasma bay)
    const upperFrontPts = [
      [0.655, 0.032],
      [0.640, 0.072],
      [0.605, 0.095],
      [0.240, 0.095],
      [0.205, 0.078],
      [0.205, 0.036],
      [0.265, 0.036],
      [0.285, 0.044],
      [0.575, 0.044],
      [0.595, 0.030],
    ];
    B.titan.push(sidePlate(upperFrontPts, 0.022, side * 0.043, { size: 0.006, thickness: 0.006 }, 2.6));

    // 1B. Secondary raised chamfered top-flank armor brow along forward rail
    const browPts = [
      [0.615, 0.074],
      [0.592, 0.096],
      [0.300, 0.096],
      [0.280, 0.074],
    ];
    B.titan.push(sidePlate(browPts, 0.014, side * 0.049, { size: 0.004, thickness: 0.004 }, 2.8));

    // 1C. Lower forward rail skirt beneath the glowing cyan plasma chamber
    const lowerFrontPts = [
      [0.635, -0.026],
      [0.595, -0.016],
      [0.265, -0.016],
      [0.215, -0.028],
      [0.215, -0.056],
      [0.580, -0.056],
      [0.628, -0.042],
    ];
    B.titan.push(sidePlate(lowerFrontPts, 0.020, side * 0.041, { size: 0.005, thickness: 0.005 }, 2.6));

    // 1D. Sculpted diagonal mid-receiver titanium armor bridge (arches ABOVE secondary cyan vent!)
    const midBridgePts = [
      [0.235, 0.088],
      [0.145, 0.088],
      [0.095, 0.058],
      [-0.145, 0.058],
      [-0.220, 0.090],
      [-0.310, 0.086],
      [-0.335, 0.042],
      [-0.335, -0.046],
      [-0.215, -0.054],
      [-0.115, -0.054],
      [-0.095, 0.005],
      [0.095, 0.005],
      [0.125, -0.048],
      [0.235, -0.048],
      [0.235, 0.015],
      [0.165, 0.022],
      [0.145, 0.046],
      [0.235, 0.054],
    ];
    B.titan.push(sidePlate(midBridgePts, 0.024, side * 0.045, { size: 0.006, thickness: 0.006 }, 2.4));

    // 1D2. Lower framing lip beneath secondary cyan vent slot
    const midLowerLipPts = [
      [0.125, -0.032],
      [-0.115, -0.032],
      [-0.125, -0.056],
      [0.135, -0.056],
    ];
    B.titan.push(sidePlate(midLowerLipPts, 0.022, side * 0.044, { size: 0.004, thickness: 0.004 }, 2.6));

    // 1E. Outer high-relief bevel cheek plate over upper-rear receiver (signature highlight from mau-chinh-sung)
    const rearCheekPts = [
      [0.105, 0.056],
      [-0.110, 0.056],
      [-0.195, 0.088],
      [-0.295, 0.084],
      [-0.315, 0.036],
      [-0.225, 0.004],
      [-0.060, 0.004],
      [0.085, 0.024],
    ];
    B.titan.push(sidePlate(rearCheekPts, 0.014, side * 0.054, { size: 0.005, thickness: 0.005 }, 2.4));

    // 1F. Forward angled cooling gill ribs (4 crisp angled titanium slats near nose)
    for (let i = 0; i < 4; i++) {
      const zPos = -0.605 + i * 0.022;
      B.titan.push(
        bakePart(beveledBox(0.012, 0.032, 0.010, 0.002, 1), {
          pos: [side * 0.055, 0.066, zPos],
          rot: [0.42, 0, 0],
          uvScale: 3.5,
        })
      );
    }

    // 1G. Small armored rail collar flange at muzzle mouth
    B.titan.push(
      bakePart(beveledBox(0.018, 0.072, 0.026, 0.004, 2), {
        pos: [side * 0.042, 0.018, -0.648],
        uvScale: 3.0,
      })
    );
  }

  // Top front bridge cap uniting left/right titanium shrouds
  B.titan.push(
    bakePart(beveledBox(0.098, 0.022, 0.065, 0.005, 2), {
      pos: [0, 0.084, -0.630],
      uvScale: 2.8,
    })
  );
  // Top rear titanium receiver hood transitioning into carbon stock
  B.titan.push(
    bakePart(beveledBox(0.096, 0.032, 0.145, 0.006, 2), {
      pos: [0, 0.074, 0.245],
      uvScale: 2.6,
    })
  );

  // =========================================================================
  // 2. GUNMETAL CORE RECEIVER, PICATINNY RAILS, HOLO SIGHT & TWIN BARRELS
  // =========================================================================
  // 2A. Main internal solid receiver spine (prevents any see-through cracks)
  B.gunmetal.push(
    bakePart(beveledBox(0.076, 0.142, 0.940, 0.006, 2), {
      pos: [0, 0.018, -0.170],
      uvScale: 2.2,
    })
  );

  // 2B. Top Picatinny Rail Base Spine
  B.gunmetal.push(
    bakePart(beveledBox(0.054, 0.016, 0.890, 0.003, 1), {
      pos: [0, 0.096, -0.195],
      uvScale: 3.2,
    })
  );

  // 2C. Song lung gon: 4 tam vat xep lop, khe sang cyan chay giua
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) {
      B.titan.push(bakePart(beveledBox(0.024, 0.016, 0.092, 0.004, 2), { pos: [side * 0.021, 0.108, -0.575 + i * 0.112], rot: [-0.06, 0, side * -0.22], uvScale: 3.0 }));
    }
  }
  B.glowCyan.push(bakePart(new THREE.BoxGeometry(0.007, 0.008, 0.43), { pos: [0, 0.107, -0.405], uvScale: 3.0 }));

  // 2D. Rear Picatinny Rail Cross-Teeth behind Holographic Sight (7 teeth)
  for (let i = 0; i < 7; i++) {
    const zPos = 0.042 + i * 0.022;
    B.gunmetal.push(
      bakePart(beveledBox(0.058, 0.015, 0.013, 0.002, 1), {
        pos: [0, 0.109, zPos],
        uvScale: 4.0,
      })
    );
  }

  // 2E. Rear chamfered tactical rail cap (with recessed cyan indicator pit)
  const rearCapPts = [
    [-0.195, 0.092],
    [-0.295, 0.092],
    [-0.320, 0.104],
    [-0.275, 0.122],
    [-0.205, 0.122],
    [-0.195, 0.106],
  ];
  B.gunmetal.push(
    bakePart(extrudePolygon(rearCapPts, 0.062, { size: 0.004, thickness: 0.004, segments: 2 }), {
      pos: [0, 0, 0],
      rot: [0, Math.PI * 0.5, 0],
      uvScale: 3.2,
    })
  );

  // 2G. Holographic Sight Assembly (centered around z = -0.075, high visibility!)
  // Heavy beveled Picatinny clamp riser block
  B.gunmetal.push(
    bakePart(beveledBox(0.078, 0.034, 0.168, 0.005, 2), {
      pos: [0, 0.124, -0.072],
      uvScale: 3.0,
    })
  );
  // Stepped upper sight deck behind the glass hood (with tactile adjustment pads)
  B.gunmetal.push(
    bakePart(beveledBox(0.072, 0.016, 0.076, 0.004, 2), {
      pos: [0, 0.145, -0.012],
      uvScale: 3.2,
    })
  );
  for (const bx of [-0.016, 0.016]) {
    B.darkMetal.push(
      bakePart(beveledBox(0.018, 0.008, 0.024, 0.002, 1), {
        pos: [bx, 0.155, -0.010],
        uvScale: 4.0,
      })
    );
  }
  // Hai cang manh om tam ngam noi, ho phia tren, khong con hop kinh
  for (const side of [-1, 1]) {
    B.gunmetal.push(bakePart(beveledBox(0.009, 0.058, 0.030, 0.003, 2), { pos: [side * 0.047, 0.164, -0.092], rot: [0.28, 0, side * -0.24], uvScale: 3.4 }));
    B.titan.push(bakePart(beveledBox(0.007, 0.030, 0.018, 0.002, 1), { pos: [side * 0.0555, 0.198, -0.101], rot: [0.28, 0, side * 0.30], uvScale: 3.4 }));
  }

  // 2H. Nong ray tach doi: hai thanh titan tren/duoi, ho khe plasma o giua
  const rayTren = [[0.600, 0.036], [0.862, 0.034], [0.892, 0.046], [0.846, 0.080], [0.600, 0.092]];
  const rayDuoi = [[0.600, 0.000], [0.850, 0.002], [0.876, -0.010], [0.828, -0.038], [0.600, -0.050]];
  B.titan.push(sidePlate(rayTren, 0.040, 0, { size: 0.005, thickness: 0.006 }, 2.8));
  B.titan.push(sidePlate(rayDuoi, 0.040, 0, { size: 0.005, thickness: 0.006 }, 2.8));
  for (const z of [-0.690, -0.752, -0.814]) {
    for (const side of [-1, 1]) B.gunmetal.push(bakePart(beveledBox(0.010, 0.128 - (-z - 0.69) * 0.22, 0.020, 0.003, 1), { pos: [side * 0.032, 0.020, z], uvScale: 4.0 }));
    B.bronze.push(bakePart(beveledBox(0.070, 0.008, 0.012, 0.002, 1), { pos: [0, 0.088 - (-z - 0.69) * 0.06, z], uvScale: 4.0 }));
  }

  // 2I. 5 Magnetic Coil Retaining Rib Clamps wrapping the forward cyan plasma chamber
  for (let i = 0; i < 5; i++) {
    const zPos = -0.548 + i * 0.062;
    for (const side of [-1, 1]) {
      B.gunmetal.push(
        bakePart(beveledBox(0.018, 0.062, 0.015, 0.0025, 1), {
          pos: [side * 0.048, 0.014, zPos],
          uvScale: 4.0,
        })
      );
    }
  }

  // 2K. Lower Receiver Magwell, Trigger Guard & Box Magazine
  B.gunmetal.push(
    bakePart(beveledBox(0.082, 0.115, 0.195, 0.006, 2), {
      pos: [0, -0.098, -0.015],
      uvScale: 2.5,
    })
  );
  // Flared magwell lip
  B.gunmetal.push(
    bakePart(beveledBox(0.088, 0.022, 0.145, 0.004, 1), {
      pos: [0, -0.152, -0.032],
      uvScale: 3.0,
    })
  );
  // Trigger guard loop
  B.gunmetal.push(
    bakePart(beveledBox(0.024, 0.012, 0.105, 0.002, 1), {
      pos: [0, -0.168, 0.095],
      uvScale: 3.5,
    })
  );
  // =========================================================================
  // 3. DARK RECESSED CAVITIES & COOLING VENTS (depth & contrast)
  // =========================================================================
  // Recessed dark chamber backing behind forward plasma core
  B.darkMetal.push(
    bakePart(new THREE.BoxGeometry(0.070, 0.064, 0.345), {
      pos: [0, 0.014, -0.422],
      uvScale: 3.0,
    })
  );
  // Recessed dark slot behind secondary mid cyan vent
  B.darkMetal.push(
    bakePart(new THREE.BoxGeometry(0.086, 0.038, 0.175), {
      pos: [0, -0.016, -0.012],
      uvScale: 3.0,
    })
  );
  // Dark under-rail structural cradle
  B.darkMetal.push(
    bakePart(beveledBox(0.062, 0.028, 0.420, 0.004, 1), {
      pos: [0, -0.060, -0.415],
      uvScale: 2.8,
    })
  );
  // Dark cooling recess behind front diagonal gills
  for (const side of [-1, 1]) {
    B.darkMetal.push(
      bakePart(new THREE.BoxGeometry(0.010, 0.034, 0.098), {
        pos: [side * 0.050, 0.066, -0.572],
        uvScale: 3.5,
      })
    );
  }

  // =========================================================================
  // 4. BRONZE ACCENT RINGS & CHROME FASTENER BOLTS
  // =========================================================================
  // Machined hexagonal fastener bolts along armor seams & sight mount
  const boltCoords = [
    [0.058, 0.082, -0.460],
    [0.058, 0.082, -0.260],
    [0.058, 0.038, -0.065],
    [0.062, 0.042, 0.140],
    [0.060, 0.018, 0.255],
    [0.052, -0.038, -0.350],
    [0.044, 0.124, -0.125],
    [0.044, 0.124, -0.025],
    [0.046, -0.095, -0.075],
    [0.046, -0.095, 0.045],
  ];
  for (const side of [-1, 1]) {
    for (const [bx, by, bz] of boltCoords) {
      B.chrome.push(
        bakePart(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 6), {
          pos: [side * bx, by, bz],
          rot: [0, 0, Math.PI * 0.5],
          uvScale: 6.0,
        })
      );
    }
  }

  // =========================================================================
  // 5. CARBON FIBER BUTTSTOCK & RIBBED RUBBER FOREGRIP / PISTOL GRIP
  // =========================================================================
  // Sculpted diagonal carbon-fiber buttstock extending cleanly toward bottom-right
  const stockPts = [
    [-0.275, 0.062],
    [-0.560, 0.050],
    [-0.575, -0.145],
    [-0.365, -0.115],
    [-0.255, -0.058],
  ];
  B.carbon.push(
    bakePart(extrudePolygon(stockPts, 0.076, { size: 0.009, thickness: 0.009, segments: 2 }), {
      pos: [0, 0, 0],
      rot: [0, Math.PI * 0.5, 0],
      uvScale: 4.8,
    })
  );
  // Raised carbon cheekrest saddle
  B.carbon.push(
    bakePart(beveledBox(0.084, 0.034, 0.230, 0.007, 2), {
      pos: [0, 0.064, 0.425],
      uvScale: 5.0,
    })
  );

  // Ribbed tactical rubber underbarrel handguard sleeve (matching mau-chinh-sung!)
  B.rubber.push(
    bakePart(beveledBox(0.066, 0.044, 0.305, 0.006, 2), {
      pos: [0, -0.080, -0.408],
      uvScale: 3.4,
    })
  );
  // 10 crisp tactile grip ridges underneath foregrip
  for (let r = 0; r < 10; r++) {
    const zPos = -0.538 + r * 0.028;
    B.rubber.push(
      bakePart(beveledBox(0.070, 0.010, 0.014, 0.002, 1), {
        pos: [0, -0.102, zPos],
        uvScale: 4.0,
      })
    );
  }
  // Ergonomic angled pistol grip
  B.rubber.push(
    bakePart(beveledBox(0.052, 0.180, 0.074, 0.007, 2), {
      pos: [0, -0.165, 0.175],
      rot: [-0.30, 0, 0],
      uvScale: 3.8,
    })
  );

  // =========================================================================
  // 6. GLOWING CYAN (#00F0FF) PLASMA ENERGY CORES & MICRO-LEDS
  // =========================================================================
  for (const side of [-1, 1]) {
    // 6B. Secondary Mid-Receiver Plasma Energy Slot (right behind charging handle!)
    B.glowCyan.push(
      bakePart(beveledBox(0.018, 0.022, 0.168, 0.002, 1), {
        pos: [side * 0.045, -0.014, 0.0],
        uvScale: 3.5,
      })
    );
  }
  // 6C. Rear rail cap cyan micro-LED indicator
  B.glowCyan.push(
    bakePart(beveledBox(0.026, 0.008, 0.022, 0.0015, 1), {
      pos: [0, 0.125, 0.255],
      uvScale: 4.0,
    })
  );
  // 6D. Two tiny cyan calibration LEDs on back face of holo sight riser
  for (const lx of [-0.022, 0.022]) {
    B.glowCyan.push(
      bakePart(new THREE.BoxGeometry(0.007, 0.005, 0.004), {
        pos: [lx, 0.144, 0.028],
        uvScale: 4.0,
      })
    );
  }

  // =========================================================================
  // MERGE STATIC BUCKETS INTO LOW-DRAW-CALL MESHES (8 draw calls for full rifle!)
  // =========================================================================
  const addMerged = (key, mat) => {
    if (!B[key].length) return null;
    const mesh = new THREE.Mesh(mergeGeometries(B[key]), mat);
    mesh.name = `gun_${key}`;
    recoilRoot.add(mesh);
    return mesh;
  };

  // Titan xam hon drone mot bac, them net cam nhan o suon
  const titanSung = materials.titan.clone(); titanSung.color.multiplyScalar(0.62); titanSung.color.lerp(new THREE.Color(0x6f8aa3), 0.18); titanSung.envMapIntensity = 0.85;
  addMerged('titan', titanSung);
  const vachCam = [];
  for (const side of [-1, 1]) { vachCam.push(bakePart(beveledBox(0.004, 0.007, 0.120, 0.001, 1), { pos: [side * 0.0665, 0.052, 0.150], uvScale: 4 })); for (let i = 0; i < 3; i++) vachCam.push(bakePart(beveledBox(0.004, 0.022, 0.008, 0.001, 1), { pos: [side * 0.0665, 0.030, 0.196 + i * 0.018], rot: [0.5, 0, 0], uvScale: 4 })); }
  recoilRoot.add(new THREE.Mesh(mergeGeometries(vachCam), new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false })));
  addMerged('gunmetal', materials.gunmetal);
  addMerged('darkMetal', materials.darkMetal);
  addMerged('chrome', materials.chrome);
  addMerged('bronze', materials.bronze);
  addMerged('carbon', materials.carbon);
  addMerged('rubber', materials.rubber);
  const cyanMesh = addMerged('glowCyan', materials.glowCyan);

  // =========================================================================
  // 7. HOLOGRAPHIC SIGHT TRANSPARENT LENS & GLOWING RETICLE PLANES
  // =========================================================================
  const holoUnder = new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.082), materials.holoReticleUnder);
  holoUnder.position.set(0, 0.196, -0.100);
  recoilRoot.add(holoUnder);
  const holoReticle = new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.082), materials.holoReticle);
  holoReticle.position.set(0, 0.196, -0.098);
  recoilRoot.add(holoReticle);

  // =========================================================================
  // 8. ADDITIVE CYAN GLOW SPRITES OVER SIDE PLASMA CHAMBERS
  // =========================================================================
  const coreGlows = [];
  const glowPositions = [
    { pos: [-0.064, 0.015, -0.490], sx: 0.16, sy: 0.09, op: 0.62 },
    { pos: [-0.064, 0.015, -0.355], sx: 0.16, sy: 0.09, op: 0.62 },
    { pos: [-0.068, -0.013, -0.012], sx: 0.15, sy: 0.075, op: 0.56 },
  ];
  for (const gp of glowPositions) {
    const sp = makeGlowSprite('glowCyan', gp.sx, gp.sy, gp.op);
    sp.position.set(gp.pos[0], gp.pos[1], gp.pos[2]);
    sp.userData.baseOpacity = gp.op;
    recoilRoot.add(sp);
    coreGlows.push(sp);
  }

  // =========================================================================
  // 9. MUZZLE ANCHOR POINT (exact world-space source for plasma beam & flash)
  // =========================================================================
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.name = 'MuzzlePoint';
  muzzlePoint.position.set(0, 0.019, -0.905);
  recoilRoot.add(muzzlePoint);

  // =========================================================================
  // 10. PHAN CU DONG: pin nang luong, can len dan, khoang loi 6 nac, hieu ung cam pin
  // =========================================================================
  const MUC = 6;
  const LOI_SANG = new THREE.Color(0x19f0ff), LOI_TOI = new THREE.Color(0x0b2a33), LOI_CAM = new THREE.Color(0xff7a1e), LOI_TRANG = new THREE.Color(0xe8ffff);
  const loiGeo = mergeGeometries([-1, 1].map((side) => bakePart(new THREE.CylinderGeometry(0.0175, 0.0175, 0.046, 12), { pos: [side * 0.038, 0.014, 0], rot: [Math.PI * 0.5, 0, 0], uvScale: 3.0 })));
  const loi = new THREE.InstancedMesh(loiGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), MUC);
  const mt = new THREE.Matrix4(), mau = new THREE.Color();
  for (let i = 0; i < MUC; i++) { loi.setMatrixAt(i, mt.makeTranslation(0, 0, -0.268 - i * 0.0615)); loi.setColorAt(i, LOI_SANG); }
  loi.frustumCulled = false; recoilRoot.add(loi);
  const khe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.015, 0.250), new THREE.MeshBasicMaterial({ color: 0x19f0ff, toneMapped: false }));
  khe.position.set(0, 0.018, -0.735); recoilRoot.add(khe);

  // Can len dan ben trai
  const can = new THREE.Group();
  can.add(new THREE.Mesh(mergeGeometries([
    bakePart(new THREE.CylinderGeometry(0.008, 0.008, 0.042, 12), { pos: [-0.062, 0, 0], rot: [0, 0, Math.PI * 0.5], uvScale: 4 }),
    bakePart(new THREE.CylinderGeometry(0.016, 0.014, 0.038, 16), { pos: [-0.088, 0, 0], rot: [0, 0, Math.PI * 0.5], uvScale: 4.5 }),
  ]), materials.gunmetal));
  can.position.set(0, 0.030, -0.175); recoilRoot.add(can);

  // Pin nang luong: khung kim loai + hai cua so sang, thao lap duoc
  const pinGeo = mergeGeometries([
    ...[-1, 1].map((k) => bakePart(beveledBox(0.066, 0.200, 0.020, 0.004, 2), { pos: [0, -0.100, k * 0.047], uvScale: 3 })),
    bakePart(beveledBox(0.074, 0.030, 0.124, 0.005, 2), { pos: [0, -0.205, 0], uvScale: 3 }),
    bakePart(beveledBox(0.066, 0.026, 0.110, 0.004, 1), { pos: [0, -0.012, 0], uvScale: 3 }),
    ...[-0.066, -0.110, -0.154].map((y) => bakePart(beveledBox(0.068, 0.009, 0.090, 0.002, 1), { pos: [0, y, 0], uvScale: 3 })),
  ]);
  const pinSangGeo = new THREE.BoxGeometry(0.054, 0.165, 0.074); pinSangGeo.translate(0, -0.105, 0);
  function taoPin() {
    const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: 0x19f0ff, toneMapped: false });
    g.add(new THREE.Mesh(pinGeo, materials.gunmetal), new THREE.Mesh(pinSangGeo, m));
    const q = makeGlowSprite('glowCyan', 0.34, 0.40, 0.55); q.position.set(-0.05, -0.105, 0); g.add(q); g.userData = { m, q };
    recoilRoot.add(g); return g;
  }
  const O_PIN = new THREE.Vector3(0, -0.130, -0.048), pinCu = taoPin(), pinMoi = taoPin();
  pinMoi.visible = false;
  function datPin(g, x, y, z, rx, ry, rz, sang) {
    g.position.set(O_PIN.x + x, O_PIN.y + y, O_PIN.z + z); g.rotation.set(0.16 + rx, ry, rz);
    g.userData.m.color.copy(LOI_TOI).lerp(LOI_SANG, sang); g.userData.q.material.opacity = 0.55 * sang;
  }

  // Chop, vong va tia lua luc cam pin
  const vat = (map, blending) => { const x = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending, toneMapped: false })); x.position.set(-0.03, -0.140, -0.02); x.visible = false; recoilRoot.add(x); return x; };
  const vong = vat(kit.textures.shockwaveRing, THREE.AdditiveBlending), chop = vat(kit.textures.sparkBurst, THREE.AdditiveBlending), khoi = vat(kit.textures.glowCyan, THREE.NormalBlending);
  vong.material.color.set(0x7df6ff); chop.material.color.set(0xd8fdff);
  const SO_TIA = 18, tia = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0045, 0.0045, 0.050), new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, depthWrite: false, toneMapped: false }), SO_TIA);
  tia.frustumCulled = false; tia.visible = false; recoilRoot.add(tia);
  const huong = Array.from({ length: SO_TIA }, (_, i) => new THREE.Vector3(-0.35 - ((i * 7) % 5) * 0.16, Math.sin(i * 2.4) * 0.75, Math.cos(i * 2.4) * 0.75).normalize());
  const Z1 = new THREE.Vector3(0, 0, 1), qt = new THREE.Quaternion(), vt = new THREE.Vector3(), st = new THREE.Vector3();

  const kep = (x) => Math.min(1, Math.max(0, x)), doan = (t, a, b) => kep((t - a) / (b - a)), em = (x) => x * x * (3 - 2 * x), raNhanh = (x) => 1 - (1 - x) ** 3;
  let recoilKick = 0, nay = 0, hatLen = 0, tuSlam = 9, truoc = null;
  function triggerRecoil(amount = 1.0) { recoilKick = Math.min(1.4, recoilKick + amount); }

  // Tu the nap: 0 = cam ban, 1 = dua len giua, nghieng ra cho thay than sung
  function reloadPose(t) { return t == null ? 0 : em(doan(t, 0, 0.17)) * (1 - em(doan(t, 0.87, 1))); }

  /** opts: { firing, ads, dan: 0..1, nap: null | 0..1, su(ten) } ; su bao 'thao' | 'rutra' | 'cam' | 'sac' | 'len' | 'xong' de phat tieng */
  function update(dt, time, opts = {}) {
    const firing = Boolean(opts.firing), amp = opts.ads ? 0.35 : 1, t = opts.nap ?? null, dan = opts.dan ?? 1;
    const qua = (m) => t != null && truoc != null && truoc < m && t >= m, bao = (m, ten) => { if (qua(m)) { opts.su?.(ten); return true; } return false; };
    recoilKick *= Math.exp(-dt * 13); nay *= Math.exp(-dt * 9); tuSlam += dt;

    if (t == null) {
      datPin(pinCu, 0, 0, 0, 0, 0, 0, 0.25 + 0.75 * dan); pinCu.visible = true; pinMoi.visible = false; can.position.z = -0.175;
    } else {
      if (truoc == null) opts.su?.('thao');
      bao(0.19, 'rutra'); if (bao(0.64, 'cam')) { tuSlam = 0; nay = 1; } bao(0.69, 'sac'); if (bao(0.80, 'len')) nay = 0.45; 
      // Pin cu: tay trai giat xuong, hat di, roi va xoay, tat dan
      const a = em(doan(t, 0.17, 0.28)), b = doan(t, 0.28, 0.54); pinCu.visible = t < 0.54;
      datPin(pinCu, -0.05 * a - 0.42 * b, -0.25 * a - 0.42 * b - 0.85 * b * b, 0.02 * a + 0.12 * b, 0.10 * a + 1.8 * b, 0.6 * b, -0.10 * a - 2.6 * b, 0.10 * (1 - b));
      // Pin moi: tay trai dua len tu tui duoi man hinh, dung mot nhip roi dap manh
      const c = raNhanh(doan(t, 0.36, 0.57)), d = doan(t, 0.585, 0.64) ** 2; pinMoi.visible = t >= 0.35;
      datPin(pinMoi, -0.24 * (1 - c), -0.92 * (1 - c) - 0.135 * (1 - d), 0.22 * (1 - c), 0.45 * (1 - c), -0.3 * (1 - c), -0.55 * (1 - c), 1);
      can.position.z = -0.175 + 0.105 * ((1 - (1 - doan(t, 0.725, 0.785)) ** 2) - doan(t, 0.79, 0.808) ** 2);
    }
    truoc = t;

    // Khoang loi: hien so dan con lai; luc nap thi tat, roi sang chay tu sau ra truoc
    const sac = t == null ? 1 : t < 0.18 ? 1 - doan(t, 0.02, 0.16) : doan(t, 0.67, 0.84), muc = t == null || t < 0.18 ? dan * MUC * sac : sac * (MUC + 1);
    for (let i = 0; i < MUC; i++) {
      const k = kep(muc - i), dau = t != null && t > 0.6 ? Math.max(0, 1 - Math.abs(muc - i - 0.6) * 1.1) : 0;
      mau.copy(LOI_TOI).lerp(dan <= 0.25 && t == null ? LOI_CAM : LOI_SANG, k * (0.86 + 0.14 * Math.sin(time * 8 - i))).lerp(LOI_TRANG, Math.min(1, dau + (firing ? 0.35 : 0) * k)); loi.setColorAt(i, mau);
    }
    loi.instanceColor.needsUpdate = true;
    const sk = kep(t == null ? (dan > 0 ? 0.8 : 0) : t < 0.18 ? 0 : doan(t, 0.80, 0.86));
    khe.material.color.copy(LOI_TOI).lerp(LOI_SANG, sk).lerp(LOI_TRANG, firing ? 0.8 : 0);
    khe.scale.set(0.7 + 0.5 * sk + (firing ? 0.5 : 0), 0.6 + 0.4 * sk + 0.18 * Math.sin(time * 31), 1);
    materials.glowCyan.emissiveIntensity = 2.6 * (0.35 + 0.65 * sac) * (0.9 + 0.1 * Math.sin(time * 6.5) + (firing ? 0.25 : 0));
    for (let i = 0; i < coreGlows.length; i++) coreGlows[i].material.opacity = coreGlows[i].userData.baseOpacity * kep((t == null ? 0.3 + 0.7 * dan : sac) + (firing ? 0.2 : 0));

    // Hieu ung cam pin
    const u = tuSlam / 0.42, con = u < 1; vong.visible = chop.visible = tia.visible = con; khoi.visible = u < 1.6;
    if (con) {
      vong.scale.setScalar(0.12 + raNhanh(u) * 0.62); vong.material.opacity = (1 - u) ** 1.5;
      chop.scale.setScalar(0.62 * (1 - u * 0.6)); chop.material.opacity = (1 - u) ** 2; chop.material.rotation = u * 0.8;
      tia.material.opacity = 1 - u;
      for (let i = 0; i < SO_TIA; i++) { vt.copy(huong[i]).multiplyScalar(0.05 + raNhanh(u) * (0.22 + (i % 4) * 0.07)); vt.y -= u * u * 0.22 + 0.140; vt.z -= 0.02; qt.setFromUnitVectors(Z1, huong[i]); st.set(1, 1, 1.5 * (1 - u) + 0.1); tia.setMatrixAt(i, mt.compose(vt, qt, st)); }
      tia.instanceMatrix.needsUpdate = true;
    }
    if (khoi.visible) { khoi.scale.setScalar(0.3 + u * 0.35); khoi.material.opacity = 0.42 * kep(1 - u / 1.6); }

    recoilRoot.position.set(Math.sin(time * 1.45) * 0.0038 * amp, Math.cos(time * 2.1) * 0.003 * amp + nay * 0.045, recoilKick * 0.060);
    recoilRoot.rotation.set(recoilKick * 0.050 + nay * 0.10, Math.sin(time * 1.1) * 0.004 * amp, nay * -0.06);
  }

  return {
    group,
    recoilRoot,
    muzzlePoint,
    holoReticle,
    coreGlows,
    reloadPose,
    pinCu,
    pinMoi,
    triggerRecoil,
    update,
  };
}
