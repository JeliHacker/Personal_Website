import * as THREE from 'three';
import { cylinder, material, mesh, rod } from './parts.js';
import walnut from './walnut.webp?url';

// A separate, tightly cropped canvas keeps the idle animation off the 3D render loop.
function makeSmoke(host, camera, tip) {
  const smoke = document.createElement('canvas');
  smoke.className = 'smoke';
  smoke.width = 240;
  smoke.height = 400;
  host.append(smoke);
  const ctx = smoke.getContext('2d');
  const fade = ctx.createLinearGradient(0, 400, 0, 0);
  fade.addColorStop(0, '#ffffef08');
  fade.addColorStop(.18, '#dceaff09');
  fade.addColorStop(.6, '#dceaff04');
  fade.addColorStop(1, '#dceaff00');
  const point = new THREE.Vector3();
  let lastTime = -Infinity;
  let visible;

  function placeSmoke() {
    tip.getWorldPosition(point).applyMatrix4(camera.matrixWorldInverse);
    const height = 2 * camera.projectionMatrix.elements[5] * host.clientHeight / -point.z;
    point.applyMatrix4(camera.projectionMatrix);
    visible = Math.abs(point.x) < 1.1 && point.y < 1 && point.y > -2;
    smoke.style.left = (point.x + 1) * 50 + '%';
    smoke.style.top = (1 - point.y) * 50 + '%';
    smoke.style.height = height + 'px';
    smoke.style.width = height * .6 + 'px';
  }

  function animateSmoke(now, reduced) {
    if (!visible || (reduced && lastTime !== -Infinity) || now - lastTime < 42) return;
    lastTime = now;
    const t = reduced ? 0 : now / 1000;
    ctx.clearRect(0, 0, 240, 400);
    ctx.strokeStyle = fade;
    ctx.lineWidth = 3.8;
    for (let i = 0; i < 28; i++) {
      const offset = i / 27 - .5;
      ctx.beginPath();
      for (let j = 0; j <= 64; j++) {
        const h = j / 64;
        const drift = Math.sin(11 * h - 1.5 * t + offset * h) * 32 + Math.sin(6 * h - .87 * t) * 34;
        const curl = Math.sin(21 * h - 2 * t + offset * 4) * 17;
        ctx.lineTo(120 + offset * 5 + h * (drift + curl + offset * 61), 400 * (1 - h));
      }
      ctx.stroke();
    }
    const glow = ctx.createRadialGradient(120, 396, 0, 120, 396, 22 + 3 * Math.sin(t * 3));
    glow.addColorStop(0, '#ff9345c0');
    glow.addColorStop(1, '#ff350000');
    ctx.fillStyle = glow;
    ctx.fillRect(90, 364, 60, 36);
  }
  return { smoke, placeSmoke, animateSmoke };
}

function ashtray({ scene, surface, finishes }) {
  const tray = new THREE.Group();
  scene.add(tray);
  const glaze = material(0x86380e, .18, .26);
  const gilt = material(0xe8b865, .23, .86);
  const profile = [[0, .03], [.95, .03], [1.04, .06], [1.26, .41], [1.28, .5],
    [1.265, .55], [1.22, .58], [1.08, .58], [1.025, .54], [.94, .32], [.82, .21], [.73, .17], [0, .17]];
  const bowl = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 192);
  const pos = bowl.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const groove = Math.min(Math.abs(x), Math.abs(z));
    const flute = y < .5 && Math.hypot(x, z) > 1 ? 1 + .014 * Math.sin(Math.atan2(x, z) * 48) : 1;
    const notch = Math.sqrt(Math.max(0, .115 ** 2 - groove ** 2));
    pos.setXYZ(i, x * flute, y - notch * Math.max(0, (y - .3) / .28), z * flute);
  }
  bowl.computeVertexNormals();
  mesh(tray, bowl, glaze, 0, 0, 0);
  cylinder(tray, gilt, 1.074, .037, 0, .107, 0);
  cylinder(tray, material(0x431e0b, .32), .732, .015, 0, .171, 0);
  const lip = mesh(tray, new THREE.TorusGeometry(.733, .012, 8, 96), gilt, 0, .184, 0);
  lip.rotation.x = Math.PI / 2;

  const ashes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1), material(0xffffff, .95), 145);
  const flake = new THREE.Object3D();
  for (let i = 0; i < ashes.count; i++) {
    const r = .63 * Math.random() ** 2;
    const size = .01 + .043 * Math.random();
    flake.position.set(r * Math.cos(i), .19 + (.63 - r) * Math.random() * .08, r * Math.sin(i));
    flake.scale.set(size, size * .4, size * .8);
    flake.rotation.set(Math.random(), i, Math.random());
    flake.updateMatrix();
    ashes.setMatrixAt(i, flake.matrix);
    ashes.setColorAt(i, new THREE.Color().setScalar(.035 + Math.random() ** 3 * .48));
  }
  tray.add(ashes);

  const { texture, context: ctx } = surface(256, 256);
  ctx.fillStyle = '#d18a42';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2800; i++) {
    ctx.fillStyle = i % 3 ? '#fff0ba98' : '#4a301c70';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 5, 1 + Math.random() * 3);
  }
  const cigarette = new THREE.Group();
  tray.add(cigarette);
  cigarette.position.set(.19, .47, 0);
  cigarette.rotation.z = .092;
  rod(cigarette, material(0xfff6df, .91), .091, 1.27, .746, 0, 0);
  rod(cigarette, material(0xffffff, .78, 0, { map: texture }), .092, .55, 1.655, 0, 0);
  rod(cigarette, gilt, .093, .028, 1.34, 0, 0);
  const tip = rod(cigarette, material(0x912900, .84, 0, { emissive: 0xff4908, emissiveIntensity: 1.4 }), .096, .072, .085, 0, 0);
  rod(cigarette, finishes.rubber, .095, .029, .13, 0, 0);
  const ash = material(0x9d958b, .96);
  const char = material(0x4f4b4b, .96);
  for (let i = 0; i < 8; i++) {
    rod(cigarette, i % 3 ? ash : char, .081 + .009 * Math.cos(i * 4), .026, .044 - i * .022, 0, 0);
  }
  return { tray, tip };
}

export function makeDesk(options) {
  const { scene, camera, host, surface, invalidate } = options;
  const wood = material(0x603824, .49);
  new THREE.TextureLoader().load(walnut, map => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
    map.repeat.set(5, 5);
    map.anisotropy = 8;
    wood.color.set(0xf4e1cb);
    wood.map = wood.bumpMap = map;
    wood.bumpScale = .046;
    wood.needsUpdate = true;
    invalidate();
  });
  const table = mesh(scene, new THREE.PlaneGeometry(96, 96), wood, 0, 0, 0);
  table.rotation.x = -Math.PI / 2;
  table.castShadow = false;

  // Broad bands of afternoon light through blinds, plus contact shadows under the feet and tray.
  function shade(parent, w, d, draw) {
    const { texture, context } = surface(1024, 1024);
    draw(context);
    const shadow = mesh(parent, new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }), 0, .008, 0);
    shadow.rotation.x = -Math.PI / 2;
    shadow.castShadow = false;
    return shadow;
  }
  shade(scene, 96, 96, ctx => {
    ctx.save();
    ctx.fillStyle = '#100908';
    ctx.filter = 'blur(4.5px)';
    ctx.translate(512, 512);
    ctx.rotate(-.43);
    for (let i = -11; i <= 11; i++) {
      ctx.globalAlpha = .23 + Math.min(.36, Math.abs(i) * .05);
      ctx.fillRect(-800, i * 44 + 6, 1600, 19);
    }
    ctx.restore();
    const pool = ctx.createRadialGradient(473, 495, 27, 497, 512, 167);
    pool.addColorStop(0, '#200e0300');
    pool.addColorStop(.6, '#1208026b');
    pool.addColorStop(1, '#100905c2');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, 1024, 1024);
  });
  shade(scene, 11, 8, ctx => {
    ctx.fillStyle = '#100800';
    for (const blur of [54, 22]) {
      ctx.filter = 'blur(' + blur + 'px)';
      ctx.beginPath();
      ctx.roundRect(134, 139, 757, 746, 57);
      ctx.fill();
    }
  }).position.z = .48;
  const { tray, tip } = ashtray(options);
  shade(tray, 3.5, 3.5, ctx => {
    const shadow = ctx.createRadialGradient(512, 512, 218, 512, 512, 470);
    shadow.addColorStop(0, '#150800fa');
    shadow.addColorStop(.4, '#150800b0');
    shadow.addColorStop(1, '#15080000');
    ctx.fillStyle = shadow;
    ctx.fillRect(0, 0, 1024, 1024);
  });

  function arrange(width, height) {
    if (height > 16.8) {
      tray.rotation.y = -.69;
      tray.position.set(2.86, 0, 5.44);
      tray.scale.setScalar(.9);
    } else if (width >= 14.8) {
      tray.rotation.y = width < 16.5 ? -1 : -.69;
      tray.position.set(THREE.MathUtils.clamp(width * .37, 6.13, 6.55), 0, -.52);
      tray.scale.setScalar(Math.min(1, width / 16.5));
    } else {
      // Farther back on a square screen, clear of both the paper and carriage.
      tray.rotation.y = -1.17;
      tray.position.set(width * .50, 0, -8.95);
      tray.scale.setScalar(Math.min(1.15, width / 12));
    }
  }
  return { arrange, ...makeSmoke(host, camera, tip) };
}
