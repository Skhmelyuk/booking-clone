import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const camera = new T.PerspectiveCamera(65, 16 / 9, 0.02, 50);
function sceneFor(i, bed) {
  const s = new T.Scene();
  const dark = 0x28353b,
    white = 0xfff7e8,
    wood = 0xb5784d;
  const [wall, accent, throwColor] = [
    [0xb6cabe, 0x236364, 0xffac53],
    [0xe1cbb0, 0xbe6640, 0x374e59],
    [0xb1c7dc, 0x324d72, 0xe7b58a],
    [0x557574, 0xd5bfa2, 0xaf5327],
    [0xb87761, 0x433345, 0xeabe75],
    [0xe6dcc5, 0x82754c, 0xb64c33],
  ][i];
  function mesh(geom, x, y, z, c) {
    const o = new T.Mesh(geom, new T.MeshStandardMaterial({ color: c, roughness: 0.82 }));
    o.position.set(x, y, z);
    o.receiveShadow = true;
    o.castShadow = true;
    s.add(o);
    return o;
  }
  function box(x, y, z, w, h, d, c, r = 0) {
    return mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), x, y, z, c);
  }
  function cyl(x, y, z, r, h, c, r2 = r) {
    return mesh(new T.CylinderGeometry(r, r2, h, 48), x, y, z, c);
  }
  function ball(x, y, z, w, h, d, c) {
    const b = mesh(new T.SphereGeometry(1, 24, 12), x, y, z, c);
    b.scale.set(w, h, d);
    return b;
  }
  s.add(new T.HemisphereLight(0xfffaff, 0xffe1c6, 1.7));
  const sun = new T.DirectionalLight(0xffeed2, 3.1);
  sun.position.set(-4, 4.8, 3);
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.012;
  sun.castShadow = true;
  s.add(sun);
  box(0, 3.35, 0, 8, 0.1, 7, white).castShadow = false;
  for (let j = -15; j <= 15; j++)
    box(j * 0.25, -0.05, 0, 0.248, 0.1, 7, [0xd5aa80, 0xd2a67c, 0xdfb58e][Math.abs(j % 3)]);
  for (let k of [-1, 1]) {
    box(0, 1.65, 3.35 * k, 7.5, 3.4, 0.1, k < 0 ? wall : white).castShadow = false;
    box(k * 3.75, 1.65, 0, 0.1, 3.4, 7, white).castShadow = false;
    box(0, 0.07, 3.27 * k, 7.5, 0.14, 0.07, white);
    box(3.65, 1.2, 1.55, 0.1, 2.4, 1.25, wood);
  }
  for (let j = 0; j < 20; j++) box(1.72 + j * 0.098, 1.7, -3.23, 0.06, 3.4, 0.12, wood);
  const windowPane = box(-3.66, 1.7, 0, 0.05, 2.85, 4.8, 0xffffff);
  windowPane.material = new T.MeshBasicMaterial({ color: 0xd7efff });
  windowPane.castShadow = false;
  for (let j = -2; j <= 2; j++) box(-3.6, 1.7, j * 1.2, 0.06, 2.9, 0.045, dark);
  for (let j = 0; j < 12; j++)
    cyl(
      -3.4 + 0.07 * Math.sin(j * 2),
      1.64,
      (j < 6 ? -1 : 1) * (1.96 + 0.1 * (j % 6)),
      0.095,
      3.18,
      white,
      0.12,
    );
  box(0, 0.025, -0.7, 4.7, 0.05, 3.65, 0xf0dfc9);
  for (let j = -4; j <= 4; j++) box(j * 0.52, 0.052, -0.7, 0.025, 0.006, 3.45, 0xb89070);
  for (let k of [-1, 1]) {
    box(k * 0.63, 2.1, -3.18, 1.09, 1.36, 0.055, dark);
    box(k * 0.63, 2.1, -3.14, 1.02, 1.29, 0.04, white);
    ball(k * 0.63, 2.23, -3.1, 0.36, 0.36, 0.025, k === 1 ? throwColor : accent);
    box(k * 0.63, 1.87, -3.06, 0.81, 0.26, 0.02, k === 1 ? accent : throwColor);
    box(k * 1.97, 0.3, -2.63, 0.68, 0.56, 0.65, wood, 0.035);
    cyl(k * 1.97, 0.81, -2.63, 0.035, 0.45, dark);
    cyl(k * 1.97, 1.08, -2.63, 0.17, 0.32, 0xffdfaf, 0.3);
  }
  box(0, 0.73, -2.91, 3, 1.06, 0.42, accent, 0.12);
  box(0, 0.3, -2.1, 3, 0.43, bed ? 2.35 : 1.28, accent, 0.12);
  if (bed) {
    box(0, 0.61, -2.03, 2.97, 0.32, 2.37, white, 0.15);
    box(0, 0.76, -1.31, 3, 0.15, 0.84, throwColor, 0.065);
  } else {
    for (let j = -1; j <= 1; j++) box(j * 0.91, 0.56, -2.1, 0.91, 0.24, 1.09, accent, 0.09);
    for (const k of [-1, 1]) box(k * 1.42, 0.65, -2.15, 0.27, 0.6, 1.31, accent, 0.08);
    cyl(0, 0.24, -0.52, 0.41, 0.39, dark);
    cyl(0, 0.48, -0.52, 0.83, 0.09, wood);
    for (let j = 0; j < 3; j++)
      box(0.18, 0.55 + 0.05 * j, -0.54, 0.39, 0.05, 0.27, [white, accent, dark][j]).rotation.y =
        0.22 * j;
    cyl(-0.32, 0.71, -0.58, 0.08, 0.36, white, 0.15);
  }
  for (const k of [-1, 1]) {
    box(k * 0.62, bed ? 0.93 : 0.96, -2.54, 1.05, 0.6, 0.3, bed ? white : accent, 0.14).rotation.x =
      -0.27;
    box(k * 0.86, 0.9, -2.27, 0.52, 0.52, 0.23, k === 1 ? throwColor : white, 0.08).rotation.z =
      k * 0.26;
  }
  box(0, 0.47, 3.02, 3.4, 0.76, 0.55, wood, 0.035);
  box(0, 1.77, 3.18, 2.21, 1.27, 0.1, dark);
  for (let i = 0; i < 4; i++) box(3.52, 0.47 + i * 0.62, -1.35, 0.42, 0.05, 2.6, wood);
  for (let j = 0; j < 12; j++)
    box(3.55, 0.68, -2.42 + j * 0.095, 0.24, 0.35, 0.08, [white, dark, accent, throwColor][j % 4]);
  for (const [x, z] of [
    [2.84, -1.7],
    [-2.8, 1.65],
  ]) {
    cyl(x, 0.37, z, 0.36, 0.74, 0xe7c69f, 0.26);
    for (let j = 0; j < 14; j++) {
      const a = j * 2.4;
      const leaf = ball(
        x + 0.28 * Math.sin(a),
        1.12 + j * 0.049,
        z + 0.28 * Math.cos(a),
        0.14,
        0.64,
        0.1,
        [0x417747, 0x669052, 0x2d6a54][j % 3],
      );
      leaf.rotation.z = -Math.sin(a) * 0.7;
      leaf.rotation.x = 0.7 * Math.cos(a);
    }
  }
  cyl(-1.5, 2.97, -0.52, 0.018, 0.7, dark);
  cyl(-1.5, 2.54, -0.52, 0.18, 0.33, wood, 0.47);
  return s;
}
window.draw = (theme, bed, side, pano) => {
  const s = sceneFor(theme, bed);
  if (pano) {
    const cube = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType });
    const cam = new T.CubeCamera(0.01, 50, cube);
    cam.position.set(0, 1.48, 0.42);
    cam.update(renderer, s);
    const scene = new T.Scene();
    scene.add(
      new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.ShaderMaterial({
          uniforms: { tex: { value: cube.texture } },
          vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position,1.);}',
          fragmentShader: `uniform samplerCube tex;varying vec2 v;
 void main(){float a=(v.x-.5)*6.2831853;float b=(v.y-.5)*3.14159265;
 gl_FragColor=textureCube(tex,vec3(sin(a)*cos(b),sin(b),-cos(a)*cos(b)));
 #include <colorspace_fragment>
 }`,
        }),
      ),
    );
    renderer.setSize(2048, 1024);
    renderer.render(scene, camera);
    cube.dispose();
  } else {
    renderer.setSize(1280, 720);
    camera.position.set(side ? 2.76 : -1.7, 1.49, side ? 1.38 : 1.98);
    camera.lookAt(0, 1.26, -1.8);
    renderer.render(s, camera);
  }
  s.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return renderer.domElement.toDataURL('image/webp', 0.9).split(',')[1];
};
