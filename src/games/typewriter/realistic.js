import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { box, cylinder, material, mesh, rod } from './parts.js';
import { makeDesk } from './desk.js';

function decal(parent, texture, w, h, x, y, z, slope = 0) {
  const face = mesh(parent, new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }), x, y, z);
  face.rotation.x = slope - Math.PI / 2;
  face.castShadow = false;
  return face;
}

function lightStudio(scene, renderer) {
  // Soft reflected windows keep the chrome legible even on the unlit side.
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, .015).texture;
  scene.environmentIntensity = .3;
  room.dispose();
  pmrem.dispose();

  const windowLight = new THREE.DirectionalLight(0xffead1, 3.12);
  windowLight.position.set(-12, 10, -3);
  windowLight.castShadow = true;
  windowLight.shadow.mapSize.set(2048, 2048);
  Object.assign(windowLight.shadow.camera, { left: -10, right: 10, top: 9, bottom: -9, near: .5, far: 34 });
  windowLight.shadow.camera.updateProjectionMatrix();
  windowLight.shadow.radius = 4;
  windowLight.shadow.normalBias = .009;
  windowLight.shadow.bias = -.00012;
  const bounce = new THREE.DirectionalLight(0xffdfc0, .48);
  bounce.position.set(-3, 3, 8);
  const edge = new THREE.DirectionalLight(0xc0e2ff, .56);
  edge.position.set(6, 2, -6);
  scene.add(windowLight, bounce, edge);
}

function makeStock(surface, width, height) {
  const { canvas, context: ctx } = surface(width, height);
  const wash = ctx.createLinearGradient(0, 0, width, height * .3);
  wash.addColorStop(0, '#ffefd1');
  wash.addColorStop(.21, '#fff4dd');
  wash.addColorStop(.78, '#f1e6cf');
  wash.addColorStop(1, '#dbceb8');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  const curl = ctx.createLinearGradient(0, height * .81, 0, height);
  curl.addColorStop(0, '#482e1700');
  curl.addColorStop(.59, '#482e171c');
  curl.addColorStop(.77, '#fff9eb35');
  curl.addColorStop(1, '#29190ead');
  ctx.fillStyle = curl;
  ctx.fillRect(0, 0, width, height);
  const stock = ctx.getImageData(0, 0, width, height);
  for (let i = 0; i < stock.data.length; i += 4) {
    const grain = (Math.random() - .5) * 19;
    for (let c = 0; c < 3; c++) stock.data[i + c] += grain;
  }
  ctx.putImageData(stock, 0, 0);
  return canvas;
}

// Stack rounded rectangular sections to form a tapered skirt, rolled lip and dished top.
function keycap(width) {
  const vertices = [], indices = [], colors = [];
  const sections = [[.94,-.155], [1,-.125], [.91,.056], [.88,.084], [.82,.099], [.7,.1], [.48,.081], [.13,.074]];
  const count = 32;
  const rounded = n => Math.sign(n) * Math.abs(n) ** .55;
  for (const [row, [scale, height]] of sections.entries()) {
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count;
      const x = rounded(Math.cos(angle)) * (width - .46 + .46 * scale) / 2;
      const z = rounded(Math.sin(angle)) * .25 * scale;
      vertices.push(x, height, z);
      // Occlusion deepens toward the stem, between closely packed keys.
      const ao = [.075, .34, .76, .92, 1, .97, .89, .88][row];
      colors.push(ao, ao, ao);
      const a = row * count + i, b = row * count + (i + 1) % count;
      if (row) indices.push(a - count, a, b, b, b - count, a - count);
      if (row === sections.length - 1) indices.push(a, sections.length * count, b);
    }
  }
  vertices.push(0, .074, 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute([...colors, .88, .88, .88], 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeKeys(scene, keyboard, surface, hitObjects, finishes) {
  const { dark, red, ivory, rubber } = finishes;
  function keyFinish(finish) {
    const cap = finish.clone();
    cap.vertexColors = true;
    return cap;
  }
  const blackCap = keyFinish(dark);
  const redCap = keyFinish(red);
  const creamCap = keyFinish(ivory);
  const keys = new Map();
  const caps = new Map();
  const stem = new THREE.BoxGeometry(.16, .38, .19);
  const pitch = .522;
  for (const [index, row] of keyboard.entries()) {
    let x = -row.reduce((sum, [, , , units = 1]) => sum + units * pitch, 0) / 2;
    const z = .39 + index * .586;
    const y = 1.61 - index * .175;
    for (const [label, upper, code, units = 1] of row) {
      const group = new THREE.Group();
      scene.add(group);
      group.position.set(x + units * pitch / 2, y, z);
      group.rotation.x = .095;
      x += units * pitch;
      mesh(group, stem, rubber, 0, -.29, 0);
      const special = units > 1.25;
      const finish = code === 'Backspace' ? redCap : special ? blackCap : creamCap;
      if (!caps.has(units)) caps.set(units, keycap(units * pitch - .036));
      const cap = mesh(group, caps.get(units), finish, 0, 0, 0);
      cap.userData = { code, label, upper };
      keys.set(code, { label, upper, group, y, pressed: -Infinity });
      hitObjects.push(cap);
      if (!label) continue;
      const { context: ctx, canvas, texture } = surface(special ? 256 : 128, 128);
      ctx.fillStyle = special ? '#f4e8c9' : '#241e17';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold ' + (special ? 39 : upper ? 58 : 68) + 'px Arial, sans-serif';
      ctx.fillText(label.toUpperCase(), canvas.width / 2, upper ? 90 : 68);
      if (upper) {
        ctx.font = 'bold 44px Arial, sans-serif';
        ctx.fillText(upper, canvas.width / 2, 33);
      }
      texture.anisotropy = 4;
      decal(group, texture, special ? .66 : .33, .36, 0, .091, 0);
    }
  }
  return keys;
}

function housing(scene, surface, finishes) {
  const { enamel, dark, rubber, chrome, steel, red, ivory } = finishes;
  for (const x of [-3.65, 3.65]) {
    for (const z of [-1.9, 2.83]) cylinder(scene, rubber, .33, .25, x, .127, z);
  }
  box(scene, rubber, 8.35, .34, 5.81, 0, .31, .45, .16);
  box(scene, chrome, 8.51, .072, 5.9, 0, .45, .45, .035);
  box(scene, enamel, 8.56, .24, 5.93, 0, .578, .45, .11);
  // Recess the keyboard and slope the side castings towards the space bar.
  const rails = box(scene, enamel, 8.58, 1.33, 5.97, 0, 0, .45, .23);
  const position = rails.geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i);
    const y = position.getY(i);
    position.setY(i, .52 + (y + .665) * (.565 - .153 * z));
  }
  rails.geometry.computeVertexNormals();
  // Black felt and a rolled steel edge around the key opening.
  for (const [w, d, y, finish] of [[7.98, 3.15, 1.009, steel], [7.91, 3.08, 1.026, rubber]]) {
    box(scene, finish, w, .12, d, 0, y, 1.55, .06).rotation.x = .201;
  }
  const links = new THREE.InstancedMesh(new THREE.BoxGeometry(.045, .039, 2.91), material(0x38352e, .4, .6), 42);
  const link = new THREE.Object3D();
  for (let i = 0; i < links.count; i++) {
    link.position.set((i - 20.5) * .174, 1.107, 1.55);
    link.rotation.x = .201;
    link.updateMatrix();
    links.setMatrixAt(i, link.matrix);
  }
  links.receiveShadow = true;
  scene.add(links);
  for (const z of [.65, 1.26, 1.86, 2.46]) {
    rod(scene, dark, .046, 7.49, 0, 1.46 - .204 * z, z);
  }
  box(scene, enamel, 8.48, 1.28, 2.59, 0, 1.226, -1.12, .28);
  box(scene, dark, 8.46, .043, 2.42, 0, 1.657, -1.10);
  box(scene, enamel, 8.54, .51, 2.42, 0, 1.667, -1.1, .23);
  box(scene, rubber, 7.66, .08, .66, 0, 1.918, -1.69);

  // The typebasket fans out around the central ribbon guide.
  const well = cylinder(scene, rubber, 1.82, .045, 0, 1.927, -1.27);
  well.scale.z = .65;
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(.032, .041, 1), steel, 45);
  const bar = new THREE.Object3D();
  for (let i = 0; i < bars.count; i++) {
    const angle = (i - 22) * .056;
    const x = 1.74 * Math.sin(angle), z = 1.01 * Math.cos(angle);
    bar.position.set(x * .55, 1.969, -1.22 + z * .55);
    bar.rotation.y = Math.atan2(x, z);
    bar.scale.z = Math.hypot(x, z) * .9;
    bar.updateMatrix();
    bars.setMatrixAt(i, bar.matrix);
  }
  scene.add(bars);
  box(scene, rubber, 3.81, .115, .135, 0, 2.026, -1.19);
  box(scene, red, 3.79, .043, .139, 0, 2.003, -1.19);
  const striker = new THREE.Group();
  scene.add(striker);
  striker.position.set(0, 2.005, -.29);
  box(striker, steel, .05, .043, .84, 0, 0, -.42, .008);
  box(striker, chrome, .104, .12, .18, 0, 0, -.85);
  for (const sign of [-1, 1]) {
    box(scene, chrome, .06, .33, .13, sign * .135, 2.135, -1.25).rotation.z = -sign * .32;
    for (let i = 0; i < 5; i++) {
      box(scene, dark, .046, .01, .69, sign * (3.55 + i * .095), 1.924, -.73, .005);
    }
    for (const z of [.54, 2.92]) {
      const y = 1.28 - (z - .45) * .203;
      cylinder(scene, chrome, .062, .028, sign * 4.09, y, z);
      box(scene, rubber, .095, .01, .018, sign * 4.09, y + .016, z, 0).rotation.y = sign * .67;
    }
  }
  const badge = surface(512, 128);
  const ctx = badge.context;
  ctx.font = 'bold italic 86px Georgia, serif';
  ctx.fillStyle = '#f8e6b9';
  ctx.shadowColor = '#0e1c17';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 6;
  ctx.fillText('TypeWriter', 12, 88, 480);
  decal(scene, badge.texture, 1.53, .51, -2.59, 1.932, -.63);
  box(scene, rubber, .18, .035, .6, 2.83, 1.929, -.73);
  for (const [index, color] of [rubber, ivory, red].entries()) {
    cylinder(scene, color, .052, .013, 3.09, 1.925, -.94 + .21 * index);
  }
  box(scene, chrome, .23, .075, .12, 2.83, 1.99, -.93);
  return striker;
}

function makeCarriage(scene, surface, finishes) {
  const { rubber, dark, chrome, steel, enamel, ivory, red } = finishes;
  const carriage = new THREE.Group();
  scene.add(carriage);
  box(carriage, dark, 8.02, .38, .76, 0, 2.063, -1.96, .115);
  rod(carriage, rubber, .302, 7.44, 0, 2.37, -1.92);
  rod(carriage, chrome, .034, 7.19, 0, 2.56, -1.497);
  rod(carriage, steel, .055, 7.65, 0, 2.15, -1.38);
  for (const sign of [-1, 1]) {
    box(carriage, enamel, .45, .64, .86, sign * 3.79, 2.31, -1.936, .12);
    rod(carriage, chrome, .115, .39, sign * 4.14, 2.38, -1.92);
    rod(carriage, rubber, .333, .312, sign * 4.37, 2.38, -1.92);
    for (let i = -3; i <= 3; i++) rod(carriage, dark, .346, .023, sign * 4.37 + i * .046, 2.38, -1.92);
    rod(carriage, chrome, .27, .022, sign * 4.54, 2.38, -1.92);
    for (const x of [2.24, 3.36]) {
      rod(carriage, chrome, .111, .238, sign * x, 2.56, -1.497);
      rod(carriage, rubber, .124, .147, sign * x, 2.56, -1.497);
    }
    box(carriage, steel, .042, .35, .48, sign * 3.54, 2.416, -1.64).rotation.x = -.4;
    box(carriage, ivory, .22, .08, .25, sign * 3.79, 2.64, -1.95);
  }
  const ruler = surface(2048, 80);
  const ctx = ruler.context;
  ctx.fillStyle = '#191c1a';
  ctx.fillRect(0, 0, 2048, 80);
  ctx.font = 'bold 38px monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 100; i++) {
    ctx.fillStyle = i % 10 ? '#ebdfc7' : '#ff8b68';
    ctx.fillRect(24 + i * 20, 0, 3, i % 5 ? 17 : 32);
    if (i % 10 === 0) ctx.fillText(i, 24 + i * 20, 70);
  }
  box(carriage, chrome, 6.97, .23, .087, 0, 2.307, -1.52);
  decal(carriage, ruler.texture, 6.89, .187, 0, 2.307, -1.47, Math.PI / 2);
  box(scene, red, .04, .16, .043, 0, 2.307, -1.384);
  const lever = new THREE.Group();
  lever.position.set(-3.56, 2.55, -2.09);
  carriage.add(lever);
  box(lever, chrome, 1.27, .092, .19, -.48, .265, .04, .045).rotation.z = -.48;
  box(lever, chrome, .65, .12, .29, -1.311, .553, .04, .058);
  box(lever, dark, .52, .031, .204, -1.323, .616, .04);
  return { carriage, lever };
}

export function makeRealistic({ host, renderer, keyboard, paper, paperGeometry, surface, invalidate }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, 1, .5, 130);
  lightStudio(scene, renderer);
  // Fine stippling breaks up broad reflections on the painted castings.
  const stipple = surface(512, 512);
  const paint = stipple.context.createImageData(512, 512);
  for (let i = 0; i < paint.data.length; i += 4) {
    const value = Math.random();
    paint.data[i] = value * 255;
    paint.data[i + 1] = 132 + value * 123;
    paint.data[i + 2] = 255;
    paint.data[i + 3] = 255;
  }
  stipple.context.putImageData(paint, 0, 0);
  const ctx = stipple.context;
  ctx.strokeStyle = '#eddca24a';
  for (let i = 0; i < 75; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.random() * 22, y + Math.random() * 9 - 4.5);
    ctx.stroke();
  }
  stipple.texture.colorSpace = THREE.NoColorSpace;
  const finishes = {
    enamel: material(0x25685f, .4, .32, {
      bumpMap: stipple.texture, bumpScale: .005, roughnessMap: stipple.texture,
    }),
    rubber: material(0x070807, .94),
    dark: material(0x162a27, .28),
    chrome: material(0xe7e4dc, .19, .94),
    steel: material(0x888780, .22, .9),
    ivory: material(0xdaceb2, .32),
    red: material(0xc03920, .29),
  };
  const desk = makeDesk({ scene, camera, host, surface, invalidate, finishes });
  const striker = housing(scene, surface, finishes);
  const { carriage, lever } = makeCarriage(scene, surface, finishes);
  const sheet = mesh(carriage, paperGeometry, new THREE.MeshBasicMaterial({ map: paper.texture }), 0, 5.06, -2.045);
  sheet.rotation.x = -.24;
  const stock = makeStock(surface, paper.canvas.width, paper.canvas.height);
  const hitObjects = [sheet, ...lever.children];
  const keys = makeKeys(scene, keyboard, surface, hitObjects, finishes);
  let heightAtTarget;

  function resize(width, height) {
    camera.aspect = width / height;
    heightAtTarget = Math.max(11.17, 10.55 / camera.aspect);
    const distance = heightAtTarget / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.position.set(0, 3.35 + distance * .63, distance * .777);
    camera.lookAt(0, 3.35, 0);
    desk.arrange(heightAtTarget * camera.aspect, heightAtTarget);
  }

  function frameCamera(zoom) {
    camera.zoom = zoom;
    // Shift the lens toward the page without tipping the keyboard out of perspective.
    const pageTop = 5.58 + (sheet.scale.y - 1) * 5.13;
    const shift = Math.max(2.84 * (zoom - 1), pageTop * zoom - heightAtTarget / 2);
    camera.setViewOffset(camera.aspect, 1, 0, -shift / heightAtTarget, camera.aspect, 1);
  }

  return {
    scene, camera, keys, sheet, carriage, lever, striker, stock, hitObjects, resize, frameCamera,
    sheetHeightAtRest: sheet.position.y, smoke: desk.smoke, placeSmoke: desk.placeSmoke, animateSmoke: desk.animateSmoke,
  };
}
