import * as THREE from 'three';

export function stylizedDesk({ context, canvas }, palette, style) {
  const { width, height } = canvas;
  const voxel = style === 'voxel';
  const tileWidth = voxel ? 64 : 256;
  const tileHeight = voxel ? 40 : 128;
  const chip = voxel ? 8 : 5;

  context.fillStyle = palette.table;
  context.fillRect(0, 0, width, height);
  for (let y = 0; y < height; y += tileHeight) {
    for (let x = 0; x < width; x += tileWidth) {
      const tile = (x * 19 + y * 11 + x * y * 5) >>> 0;
      context.fillStyle = (tile % 17) > 8 ? palette.grain : '#fff6df';
      context.globalAlpha = .025 + (tile % 7) * .015;
      context.fillRect(x, y, tileWidth, tileHeight);
      context.fillStyle = palette.grain;
      context.globalAlpha = voxel ? .24 : .28;
      context.fillRect(x, y, tileWidth, voxel ? 2 : 3);
      context.fillRect(x, y, voxel ? 2 : 3, tileHeight);
      context.fillStyle = '#e0ecff';
      context.globalAlpha = voxel ? .16 : .12;
      context.fillRect(x + 3, y + tileHeight - 2, tileWidth - 3, 2);
      for (let fleck = 0; fleck < (voxel ? 7 : 130); fleck++) {
        const noise = Math.imul(tile ^ fleck, 2246822519) >>> 0;
        const dx = Math.floor((noise & 255) / 256 * (tileWidth - chip - 3) / chip) * chip + 3;
        const dy = Math.floor(((noise >>> 13) & 255) / 256 * (tileHeight - chip - 3) / chip) * chip + 3;
        context.fillStyle = fleck % 3 ? palette.grain : '#e0ecff';
        context.globalAlpha = voxel ? .12 : .09;
        context.fillRect(x + dx, y + dy, chip * (fleck % 3 + 1), chip);
      }
    }
  }
  context.globalAlpha = 1;
}

export function voxelSheet(width, height) {
  const x = width / 2;
  const y = height / 2;
  const step = .15;
  const shape = new THREE.Shape([
    new THREE.Vector2(-x, -y), new THREE.Vector2(x, -y),
    new THREE.Vector2(x, y - step * 2), new THREE.Vector2(x - step, y - step * 2),
    new THREE.Vector2(x - step, y - step), new THREE.Vector2(x - step * 2, y - step),
    new THREE.Vector2(x - step * 2, y), new THREE.Vector2(-x + step * 2, y),
    new THREE.Vector2(-x + step * 2, y - step), new THREE.Vector2(-x + step, y - step),
    new THREE.Vector2(-x + step, y - step * 2), new THREE.Vector2(-x, y - step * 2),
  ]);
  const geometry = new THREE.ShapeGeometry(shape);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    geometry.attributes.uv.setXY(i, position.getX(i) / width + .5, position.getY(i) / height + .5);
  }
  return geometry;
}

export function consoleMaterial(material, mode, pixelGrid) {
  material.onBeforeCompile = shader => {
    if (mode.value !== 1) return;
    shader.uniforms.pixelGrid = { value: pixelGrid };
    shader.vertexShader = 'uniform vec2 pixelGrid;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec2 screen = gl_Position.xy / gl_Position.w;
      gl_Position.xy = floor(screen * pixelGrid + 0.5) / pixelGrid * gl_Position.w;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <colorspace_fragment>',
      `vec2 dotPosition = mod(floor(gl_FragCoord.xy), 4.0);
      float order = mod(dotPosition.x, 2.0) * 8.0
        + mod(dotPosition.x + dotPosition.y, 2.0) * 4.0
        + floor(dotPosition.x / 2.0) * 2.0
        + mod(floor(dotPosition.x / 2.0) + floor(dotPosition.y / 2.0), 2.0);
      vec4 displayColor = sRGBTransferOETF(gl_FragColor);
      displayColor.rgb = floor(clamp(displayColor.rgb, 0.0, 1.0) * 31.0 + order / 16.0) / 31.0;
      gl_FragColor = sRGBTransferEOTF(displayColor);
      #include <colorspace_fragment>`,
    );
  };
  material.customProgramCacheKey = () => 'typewriter-' + (mode.value === 1 ? 'console' : 'standard');
}

export const letteringLayer = 1;

export function makeConsolePass(renderer) {
  const screen = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
  });
  const pixelGrid = new THREE.Vector2();
  const backdrop = new THREE.Scene();
  const screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  screenCamera.position.z = 1;
  backdrop.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: screen.texture, depthTest: false, depthWrite: false })));

  return {
    pixelGrid,
    resize(width, height) {
      const scale = Math.max(.58, Math.min(1, 310 / width));
      screen.setSize(Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale)));
      pixelGrid.set(screen.width / 2, screen.height / 2);
    },
    render(scene, camera) {
      renderer.setRenderTarget(screen);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(backdrop, screenCamera);

      // The ink and legends use the same animated meshes and camera at display resolution.
      const background = scene.background;
      scene.background = null;
      camera.layers.set(letteringLayer);
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = true;
      camera.layers.set(0);
      scene.background = background;
    },
  };
}
