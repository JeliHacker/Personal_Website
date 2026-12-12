import * as THREE from 'three';
import { makeRealistic } from './realistic.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { consoleMaterial, letteringLayer, makeConsolePass, stylizedDesk, voxelSheet } from './graphics.js';

const palettes = {
  realistic: { ink: '#201b18' },
  cozy: {
    table: '#ddb087', grain: '#784924', shell: '#82a58a', trim: '#546e5c', base: '#375547',
    well: '#24392f', keys: '#efe0c2', special: '#d49666', metal: '#c2a075', platen: '#363431',
    sun: '#ffe1b4', fill: '#e6eee2', page: '#fff2d8', pageEdge: '#e7ccb0', ink: '#32271e',
  },
  ps1: {
    table: '#424f60', grain: '#16202f', shell: '#637493', trim: '#36435f', base: '#242a3d',
    well: '#182333', keys: '#e3e4d2', special: '#c5ce72', metal: '#9da6b4', platen: '#292c38',
    sun: '#e1f3ff', fill: '#a0a7cb', page: '#e8eadb', pageEdge: '#b4c0ba', ink: '#131b22',
  },
  voxel: {
    table: '#698a9e', grain: '#304f65', shell: '#cd6955', trim: '#a74a3c', base: '#6d3937',
    well: '#512e30', keys: '#ffdea3', special: '#edaa5b', metal: '#ffe1a0', platen: '#493636',
    sun: '#fff0d4', fill: '#ddd9eb', page: '#fff0c9', pageEdge: '#ddd1a4', ink: '#402927',
  },
};

const keyboard = [
  [['`','~','Backquote'], ...'1234567890'.split('').map((digit, i) => [digit, '!@#$%^&*()'[i], 'Digit' + digit]),
    ['-', '_', 'Minus'], ['=', '+', 'Equal'], ['Back', '', 'Backspace', 1.65]],
  [...letters('QWERTYUIOP'), ['[', '{', 'BracketLeft'], [']', '}', 'BracketRight'], ['\\', '|', 'Backslash', 1.25]],
  [...letters('ASDFGHJKL'), [';', ':', 'Semicolon'], ["'", '"', 'Quote'], ['Return', '', 'Enter', 1.85]],
  [['Shift', '', 'ShiftLeft', 1.8], ...letters('ZXCVBNM'), [',', '<', 'Comma'], ['.', '>', 'Period'], ['/', '?', 'Slash'], ['Shift', '', 'ShiftRight', 1.8]],
  [['', '', 'Space', 7.9]],
];

function letters(value) {
  return Array.from(value, letter => [letter, '', 'Key' + letter]);
}

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, context: canvas.getContext('2d'), texture };
}

function deskTexture(surface, palette, style) {
  if (style !== 'cozy') {
    stylizedDesk(surface, palette, style);
    surface.texture.needsUpdate = true;
    return;
  }

  const { context: ctx, canvas, texture } = surface;
  const { width, height } = canvas;
  ctx.fillStyle = palette.table;
  ctx.fillRect(0, 0, width, height);
  let seed = 537;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 3900; i++) {
    const x = random() * width;
    const y = random() * height;
    const span = 20 + random() * 410;
    const curve = (random() - .5) * 7;
    ctx.strokeStyle = i % 4 === 0 ? '#fff1cc' : palette.grain;
    ctx.globalAlpha = .025 + random() * .14;
    ctx.lineWidth = .45 + random() * 1.35;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + span * .33, y + curve, x + span * .7, y - curve, x + span, y + curve * .25);
    ctx.stroke();
  }
  for (const y of [96, 286, 460, 663, 880]) {
    ctx.fillStyle = palette.grain;
    ctx.globalAlpha = .22;
    ctx.fillRect(0, y, width, 1.5);
    ctx.fillStyle = '#fff9e8';
    ctx.globalAlpha = .18;
    ctx.fillRect(0, y + 2, width, 1);
  }
  ctx.globalAlpha = 1;
  texture.needsUpdate = true;
}

function labelTexture(surface, label, upper, palette, wide, style) {
  const { context: ctx, canvas, texture } = surface;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = palette.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const family = style === 'cozy' ? 'Georgia' : style === 'ps1' ? 'monospace' : '"Space Mono", monospace';
  const size = style === 'ps1' ? (wide ? 39 : 71) : (wide ? 30 : 61);
  ctx.font = `bold ${size}px ${family}`;
  ctx.fillText(label, canvas.width / 2, upper ? 64 : 50);
  if (upper) {
    ctx.font = `28px ${family}`;
    ctx.fillText(upper, canvas.width / 2, 27);
  }
  texture.needsUpdate = true;
}

export function makeMachine(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const camera = new THREE.OrthographicCamera(-8, 8, 5, -5, .1, 130);
  camera.position.set(.1, 12.5, 15.8);
  camera.lookAt(0, 2.25, 0);

  const fill = new THREE.HemisphereLight(0xffffff, 0x80644e, 1.45);
  const sun = new THREE.DirectionalLight(0xffffff, 2.25);
  sun.position.set(-7, 13, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -13;
  sun.shadow.camera.right = 13;
  sun.shadow.camera.top = 11;
  sun.shadow.camera.bottom = -11;
  sun.shadow.radius = 8;
  sun.shadow.intensity = .62;
  sun.shadow.normalBias = .018;
  sun.shadow.bias = -.00015;
  const rim = new THREE.DirectionalLight(0xffe7c7, .47);
  rim.position.set(5, 5, -7);
  scene.add(fill, sun, rim);

  let style = 'cozy';
  const mode = { value: 0 };
  const consolePass = makeConsolePass(renderer);
  const geometryVariants = [];
  const materials = {};
  for (const name of ['shell', 'trim', 'base', 'well', 'keys', 'special', 'metal', 'platen']) {
    materials[name] = new THREE.MeshStandardMaterial({ roughness: name === 'metal' ? .36 : .7 });
  }
  const desk = surface(2048, 1024);
  desk.texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const table = new THREE.Mesh(new THREE.PlaneGeometry(44, 52), new THREE.MeshStandardMaterial({ map: desk.texture, roughness: .94 }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);
  const pixelMaterials = [...Object.values(materials), table.material];
  for (const material of pixelMaterials) consoleMaterial(material, mode, consolePass.pixelGrid);

  function variants(object, ps1, voxel) {
    geometryVariants.push({ object, geometries: { cozy: object.geometry }, ps1, voxel });
    return object;
  }

  function mesh(geometry, material, x, y, z, parent = scene) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  function box(w, h, d, radius, material, x, y, z, parent) {
    return variants(mesh(new RoundedBoxGeometry(w, h, d, 3, radius), material, x, y, z, parent),
      () => new RoundedBoxGeometry(w, h, d, 1, radius),
      () => new THREE.BoxGeometry(w, h, d));
  }

  function crossbar(width, radius, material, x, y, z, parent) {
    const object = mesh(new THREE.CylinderGeometry(radius, radius, width, 40), material, x, y, z, parent);
    object.rotation.z = Math.PI / 2;
    return variants(object,
      () => toCreasedNormals(new THREE.CylinderGeometry(radius, radius, width, 8), .2),
      () => new THREE.BoxGeometry(radius * 2, width, radius * 2));
  }

  function profileGeometry(points, width, bevel, segments) {
    const shape = new THREE.Shape();
    points.forEach(([z, y], i) => i ? shape.lineTo(z, y) : shape.moveTo(z, y));
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: width - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: segments, bevelEnabled: bevel > 0,
    });
    geometry.rotateY(-Math.PI / 2);
    geometry.translate(width / 2 - bevel, 0, 0);
    return segments > 1 ? toCreasedNormals(geometry, Math.PI / 3) : geometry;
  }

  for (const x of [-3.55, 3.55]) {
    for (const z of [-1.2, 2.13]) box(.68, .22, .68, .1, materials.platen, x, .13, z);
  }
  box(8.48, .35, 4.56, .15, materials.base, 0, .34, .52);
  const outline = [[-1.73, .56], [2.69, .56], [2.64, .78], [2.5, .86], [-.56, 1.55], [-1.32, 1.52], [-1.7, 1.22]];
  const steps = [[-1.88, .48], [2.84, .48], [2.84, .83], [2.52, .83], [2.52, 1.04],
    [2, 1.04], [2, 1.16], [1.46, 1.16], [1.46, 1.28], [.92, 1.28],
    [.92, 1.4], [.38, 1.4], [.38, 1.52], [-.16, 1.52], [-.16, 1.67], [-1.88, 1.67]];
  variants(mesh(profileGeometry(outline, 8.4, .15, 5), materials.shell, 0, 0, 0),
    () => profileGeometry(outline, 8.4, .15, 1),
    () => profileGeometry(steps, 8.4, 0, 1));
  const bed = box(7.56, .17, 2.77, .082, materials.trim, 0, 1.29, 1.05);
  bed.rotation.x = .218;
  box(7.94, .07, .29, .034, materials.trim, 0, .78, 2.55);
  box(7.14, .07, .037, .016, materials.metal, 0, .54, 2.79);
  box(8.16, .54, 1.44, .26, materials.shell, 0, 1.53, -1.04);
  box(7.2, .19, .89, .09, materials.trim, 0, 1.8, -1.15);
  box(6.85, .11, .39, .048, materials.well, 0, 1.88, -1.28);

  // The ribbon cover and type guide sit just in front of the platen.
  const cover = box(3.24, .11, .57, .051, materials.shell, 0, 1.73, -.46);
  cover.rotation.x = .16;
  const nameplate = surface(512, 96);
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(2.56, .31), new THREE.MeshBasicMaterial({ map: nameplate.texture, transparent: true, depthWrite: false }));
  badge.rotation.x = -Math.PI / 2 + .16;
  badge.position.set(0, 1.796, -.45);
  scene.add(badge);
  for (const x of [-2.85, 2.85]) {
    const spool = variants(mesh(new THREE.CylinderGeometry(.42, .43, .09, 40), materials.trim, x, 1.799, -.83),
      () => toCreasedNormals(new THREE.CylinderGeometry(.42, .43, .09, 8), .2),
      () => new THREE.BoxGeometry(.79, .09, .79));
    spool.rotation.x = .12;
    variants(mesh(new THREE.CylinderGeometry(.105, .105, .08, 24), materials.metal, x, 1.862, -.83),
      () => new THREE.CylinderGeometry(.105, .105, .08, 6),
      () => new THREE.BoxGeometry(.2, .08, .2));
    for (const offset of [-.19, -.062, .062, .19]) {
      box(.039, .018, .45, .008, materials.base, x + offset + (x < 0 ? -.67 : .67), 1.79, -1.03);
    }
  }

  const carriage = new THREE.Group();
  scene.add(carriage);
  box(7.25, .32, .66, .13, materials.base, 0, 1.99, -1.5, carriage);
  crossbar(7.47, .225, materials.platen, 0, 2.18, -1.35, carriage);
  crossbar(7.31, .033, materials.metal, 0, 2.32, -1.07, carriage);
  for (const x of [-3.89, 3.89]) {
    crossbar(.36, .127, materials.metal, x, 2.18, -1.35, carriage);
    crossbar(.3, .28, materials.platen, x * 1.045, 2.18, -1.35, carriage);
    for (let i = -2; i <= 2; i++) crossbar(.021, .29, materials.trim, x * 1.045 + i * .052, 2.18, -1.35, carriage);
  }
  const lever = new THREE.Group();
  lever.position.set(-3.48, 2.31, -1.66);
  carriage.add(lever);
  const arm = box(1.19, .105, .155, .051, materials.metal, -.47, .29, .04, lever);
  arm.rotation.z = -.51;
  box(.48, .126, .24, .061, materials.metal, -1.09, .55, .04, lever);

  const paper = surface(1100, 1160);
  const ink = surface(1100, 1160);
  paper.texture.anisotropy = ink.texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const sheetWidth = 5.84;
  const sheetHeight = 5.13;
  const paperGeometry = new THREE.PlaneGeometry(sheetWidth, sheetHeight, 24, 36);
  const vertices = paperGeometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i);
    const y = vertices.getY(i);
    const top = (y + sheetHeight / 2) / sheetHeight;
    const edge = (Math.abs(x) / (sheetWidth / 2)) ** 5;
    vertices.setZ(i, .06 * Math.cos(x * .9) + .12 * top ** 3 * edge - .19 * (1 - top) ** 15);
    vertices.setY(i, y + .018 * Math.sin(x * 1.9) * top);
  }
  paperGeometry.computeVertexNormals();
  const sheet = mesh(paperGeometry, new THREE.MeshBasicMaterial({ map: paper.texture, side: THREE.DoubleSide }), 0, 4.75, -1.47, carriage);
  variants(sheet, () => new THREE.PlaneGeometry(sheetWidth, sheetHeight, 4, 3),
    () => voxelSheet(sheetWidth, sheetHeight));
  sheet.rotation.x = -.15;
  const manuscript = new THREE.Mesh(sheet.geometry, new THREE.MeshBasicMaterial({
    map: ink.texture, transparent: true, depthWrite: false,
  }));
  manuscript.layers.set(letteringLayer);
  manuscript.position.z = .002;
  sheet.add(manuscript);
  box(.24, .32, .135, .035, materials.metal, -2.76, 2.27, -1.07, carriage);
  box(.24, .32, .135, .035, materials.metal, 2.76, 2.27, -1.07, carriage);
  box(.31, .15, .23, .054, materials.metal, 0, 2.17, -1.01);
  box(.115, .17, .11, .033, materials.base, 0, 2.25, -.9);

  const keys = new Map();
  const hitObjects = [sheet, ...lever.children];
  for (const [rowIndex, row] of keyboard.entries()) {
    const pitch = .522;
    const width = row.reduce((sum, [, , , units = 1]) => sum + units * pitch, 0);
    let x = -width / 2 + (rowIndex === 1 ? .02 : 0);
    const z = -.02 + rowIndex * .54;
    for (const [label, upper, code, units = 1] of row) {
      const keyWidth = units * pitch;
      const center = x + keyWidth / 2;
      const y = 1.65 - .22 * z;
      const group = new THREE.Group();
      group.position.set(center, y, z);
      scene.add(group);
      box(keyWidth * .77, .2, .33, .055, materials.platen, 0, -.13, 0, group);
      const cap = box(keyWidth - .052, .173, .435, .078, units > 1 && code !== 'Backslash' ? materials.special : materials.keys, 0, 0, 0, group);
      const legend = surface(units > 1 ? 192 : 96, 96);
      const face = new THREE.Mesh(new THREE.PlaneGeometry((keyWidth - .052) * .92, .405),
        new THREE.MeshBasicMaterial({ map: legend.texture, transparent: true, depthWrite: false }));
      face.rotation.x = -Math.PI / 2;
      face.position.y = .088;
      group.add(face);
      keys.set(code, { label, upper, group, y, legend, face, pressed: -Infinity, wide: units > 1 });
      cap.userData = { code, label, upper };
      hitObjects.push(cap);
      x += keyWidth;
    }
  }

  const classic = { scene, camera, keys, lever, carriage, sheet, hitObjects, sheetHeightAtRest: sheet.position.y };
  let active = classic;
  let realistic;
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  function hit(event) {
    const bounds = host.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
    const { camera, hitObjects, sheet, lever } = active;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(hitObjects, false)[0];
    if (hit?.object === sheet && hit.uv) {
      const x = hit.uv.x * paper.canvas.width;
      const y = (1 - hit.uv.y) * paper.canvas.height;
      return {
        paper: true,
        column: Math.round((x - paperLeft) / characterAdvance()),
        row: Math.round((y - firstBaseline) / lineHeight() + .28),
      };
    }
    if (lever.children.includes(hit?.object)) return { code: 'Enter' };
    return hit?.object.userData;
  }

  let palette = palettes.cozy;
  let column = 0;
  let carriagePosition = 0;
  let strikeTime = -Infinity;
  let returnTime = -Infinity;
  let returnStart = 0;
  let sheetRestY = classic.sheetHeightAtRest;
  let editing = false;
  let lastFrame = 0;
  const paperLeft = 86;
  const paperRight = 1014;
  const firstBaseline = 185;
  const lineHeight = () => print.compact ? 85 : 57;
  const characterAdvance = () => (paperRight - paperLeft) / print.columns;
  const paperFocus = new THREE.Vector3();
  let viewWidth = 16;
  let viewHeight = 10;
  let zoom = 1;
  let zoomTarget = 1;
  let print = { lines: [], row: 0, column: 0, columns: 46, blank: true, page: 1, pages: 1 };
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function drawPaperStock() {
    const { canvas, context: ctx, texture } = paper;
    const { width, height } = canvas;
    if (style === 'realistic') {
      ctx.drawImage(realistic.stock, 0, 0);
      texture.needsUpdate = true;
      return;
    }
    const shading = ctx.createLinearGradient(0, 0, width, height);
    shading.addColorStop(0, palette.pageEdge);
    shading.addColorStop(.16, palette.page);
    shading.addColorStop(.78, palette.page);
    shading.addColorStop(1, palette.pageEdge);
    ctx.fillStyle = shading;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = palette.ink;
    ctx.globalAlpha = .05;
    for (let i = 0; i < 10000; i++) ctx.fillRect((i * 631) % width, (i * i * 293 + i * 47) % height, (i % 3) + 1, 1);
    ctx.globalAlpha = .18;
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.ink;
    ctx.beginPath();
    ctx.moveTo(paperLeft, 100);
    ctx.lineTo(paperRight, 100);
    ctx.moveTo(paperLeft, 1030);
    ctx.lineTo(paperRight, 1030);
    ctx.stroke();
    ctx.globalAlpha = 1;
    texture.needsUpdate = true;
  }

  function drawPaper() {
    const retro = style === 'ps1';
    const { canvas, context: ctx, texture } = retro ? ink : paper;
    if (retro) ctx.clearRect(0, 0, canvas.width, canvas.height);
    else drawPaperStock();

    const fontSize = print.compact ? (retro ? 62 : 57) : (retro ? 43 : 35);
    ctx.font = style === 'realistic' ? `bold ${fontSize}px "Courier New", monospace`
      : `${retro ? 'bold ' : ''}${fontSize}px "Space Mono", "Courier New", monospace`;
    ctx.fillStyle = palette.ink;
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;

    const left = paperLeft;
    const top = firstBaseline;
    const leading = lineHeight();
    const advance = characterAdvance();
    if (print.blank) {
      ctx.globalAlpha = .75;
      ctx.fillText('Start typing…', left + 18, top);
    } else {
      print.lines.forEach((line, row) => {
        line.forEach(({ character, selected }, index) => {
          if (selected && editing) {
            ctx.globalAlpha = .17;
            ctx.fillRect(left + index * advance, top + row * leading - (retro ? fontSize * .86 : 34), advance, retro ? fontSize * 1.05 : 42);
          }
          const impression = retro ? 0 : ((index * 3 + row) % 5) * .33;
          ctx.globalAlpha = retro ? 1 : .82 + ((index * 13 + row * 7) % 11) * .016;
          ctx.fillText(character, left + index * advance, top + row * leading + impression, advance);
        });
      });
    }
    if (editing || print.blank) {
      ctx.globalAlpha = .86;
      const x = left + print.column * advance;
      const y = top + print.row * leading;
      ctx.fillRect(x - 3, y - fontSize * .86, 3, fontSize * 1.05);
    }
    if (print.pages > 1) {
      ctx.font = '26px "Space Mono", monospace';
      ctx.globalAlpha = .72;
      ctx.textAlign = 'right';
      ctx.fillText(`${print.page} / ${print.pages}`, paperRight, 1087);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;
    texture.needsUpdate = true;
  }

  function theme(name) {
    style = name;
    palette = palettes[style];
    if (style === 'realistic') {
      realistic ??= makeRealistic({
        host, renderer, keyboard, paper, paperGeometry, surface,
        invalidate: () => { dirty = true; },
      });
      active = realistic;
      realistic.smoke.hidden = false;
      drawPaper();
      resize();
      return;
    }
    if (realistic) realistic.smoke.hidden = true;
    active = classic;
    const retro = style === 'ps1';
    mode.value = retro ? 1 : 0;
    const textLayer = retro ? letteringLayer : 0;
    badge.layers.set(textLayer);
    for (const material of pixelMaterials) material.needsUpdate = true;
    for (const { object, geometries, ...create } of geometryVariants) {
      geometries[style] ??= create[style]();
      object.geometry = geometries[style];
    }
    manuscript.geometry = sheet.geometry;
    for (const [key, material] of Object.entries(materials)) material.color.set(palette[key]);
    fill.color.set(palette.fill);
    sun.color.set(palette.sun);
    fill.intensity = style === 'ps1' ? .92 : 1.47;
    sun.intensity = style === 'ps1' ? 2.1 : 1.82;
    sun.shadow.radius = style === 'cozy' ? 8 : 1;
    cover.position.y = style === 'voxel' ? 1.83 : 1.73;
    badge.position.y = cover.position.y + .066;
    sun.shadow.intensity = style === 'cozy' ? .62 : .8;
    scene.background.set(palette.table);
    desk.texture.magFilter = style === 'cozy' ? THREE.LinearFilter : THREE.NearestFilter;
    camera.position.set(style === 'ps1' ? 3.3 : .1, 12.5, 15.8);
    camera.lookAt(0, 2.25, 0);
    deskTexture(desk, palette, style);
    for (const { legend, label, upper, wide, face } of keys.values()) {
      labelTexture(legend, label, upper, palette, wide, style);
      face.layers.set(textLayer);
    }
    const { context: ctx, canvas, texture } = nameplate;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = palette.well;
    ctx.beginPath();
    ctx.roundRect(5, 9, 502, 78, style === 'cozy' ? 24 : 0);
    ctx.fill();
    ctx.strokeStyle = palette.metal;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = palette.keys;
    ctx.font = style === 'cozy' ? 'italic 43px Georgia' : 'bold 42px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TypeWriter.io', 256, 63);
    texture.needsUpdate = true;
    if (retro) drawPaperStock();
    drawPaper();
    resize();
  }

  let dirty = true;
  function paint(next, focused) {
    print = next;
    column = next.column;
    editing = focused;
    drawPaper();
    dirty = true;
  }

  const resize = () => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = width / height;
    const { sheet } = active;
    const pageScale = width <= 540 && ratio < .9 ? 1.12 : 1;
    sheet.scale.y = pageScale;
    sheetRestY = active.sheetHeightAtRest + (pageScale - 1) * sheetHeight / 2;
    sheet.position.y = sheetRestY;
    if (active === realistic) {
      realistic.resize(width, height);
    } else {
      viewHeight = Math.max(10.15, (style === 'ps1' ? 11.2 : 10.55) / ratio);
      viewWidth = viewHeight * ratio;
      camera.updateMatrixWorld(true);
      paperFocus.set(0, sheetRestY, -1.47).applyMatrix4(camera.matrixWorldInverse);
    }
    frameCamera();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    if (style === 'ps1') consolePass.resize(width, height);
    dirty = true;
  };
  new ResizeObserver(resize).observe(host);

  function frameCamera() {
    if (active === realistic) {
      realistic.frameCamera(zoom);
      return;
    }
    const halfWidth = viewWidth / (2 * zoom);
    const halfHeight = viewHeight / (2 * zoom);
    const x = paperFocus.x * (1 - 1 / zoom);
    const y = paperFocus.y + (1.01 - paperFocus.y) / zoom;
    // Keep the top edge in view as the camera closes in on the paper.
    const paperTop = paperFocus.y + sheetHeight * sheet.scale.y * .44 + .15;
    const centerY = zoom > 1 ? Math.max(y, paperTop - halfHeight) : y;
    camera.left = x - halfWidth;
    camera.right = x + halfWidth;
    camera.top = centerY + halfHeight;
    camera.bottom = centerY - halfHeight;
    camera.updateProjectionMatrix();
  }

  function strike(code, character) {
    const now = performance.now();
    const { keys } = active;
    const symbol = character?.toUpperCase();
    const labeledKey = symbol && Array.from(keys.values()).find(key => key.label === symbol || key.upper === symbol);
    const key = labeledKey || keys.get(code);
    if (key) key.pressed = now;
    if (active === realistic && key?.label.length === 1) strikeTime = now;
  }

  function returnCarriage() {
    returnTime = performance.now();
    returnStart = carriagePosition;
  }

  function frame(now) {
    const { keys, carriage, lever, sheet, scene, camera } = active;
    const oldPosition = carriagePosition;
    const destination = -.55 * column / print.columns + .26;
    const step = Math.min(48, now - (lastFrame || now));
    lastFrame = now;
    const returnAge = Math.max(0, now - returnTime);
    if (!motion.matches && returnAge < 185) {
      const travel = Math.min(1, Math.max(0, returnAge / 150));
      const settle = Math.max(0, (returnAge - 150) / 35);
      carriagePosition = THREE.MathUtils.lerp(returnStart, destination, 1 - (1 - travel) ** 3)
        + .045 * Math.sin(Math.PI * settle);
    } else {
      carriagePosition = motion.matches ? destination : THREE.MathUtils.lerp(carriagePosition, destination, 1 - Math.exp(-step / 42));
    }
    if (Math.abs(destination - carriagePosition) < .001) carriagePosition = destination;
    let moving = oldPosition !== carriagePosition;
    if (zoom !== zoomTarget) {
      zoom = motion.matches ? zoomTarget : THREE.MathUtils.lerp(zoom, zoomTarget, 1 - Math.exp(-step / 58));
      if (Math.abs(zoomTarget - zoom) < .001) zoom = zoomTarget;
      frameCamera();
      moving = true;
    }
    carriage.position.x = carriagePosition;
    const isReturning = !motion.matches && returnAge < 230;
    const angle = isReturning ? -.32 * Math.sin(Math.PI * returnAge / 230) : 0;
    const feed = isReturning ? .08 * Math.sin(Math.PI * returnAge / 230) : 0;
    moving ||= sheet.position.y !== sheetRestY + feed;
    sheet.position.y = sheetRestY + feed;
    moving ||= lever.rotation.y !== angle;
    lever.rotation.y = angle;
    for (const key of keys.values()) {
      const age = Math.max(0, now - key.pressed);
      const depth = !motion.matches && age < 132 ? .115 * (age < 22 ? age / 22 : (1 - (age - 22) / 110) ** 2) : 0;
      const y = key.y - depth;
      moving ||= key.group.position.y !== y;
      key.group.position.y = y;
    }
    if (active === realistic) {
      const age = Math.max(0, now - strikeTime);
      const lift = motion.matches || age >= 115 ? 0 : .42 * Math.sin(Math.PI * age / 115);
      moving ||= realistic.striker.rotation.x !== lift;
      realistic.striker.rotation.x = lift;
    }
    if (dirty || moving) {
      if (style === 'ps1') consolePass.render(scene, camera);
      else renderer.render(scene, camera);
      if (active === realistic) realistic.placeSmoke();
      dirty = false;
    }
    if (active === realistic) realistic.animateSmoke(now, motion.matches);
  }

  theme('cozy');
  renderer.setAnimationLoop(frame);
  return {
    paint, strike, hit, returnCarriage,
    setZoom(value) { zoomTarget = value; },
    theme(name) { theme(name); dirty = true; },
  };
}
