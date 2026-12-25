import * as THREE from 'three';

const VERTEX = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', LEVELS = 5;

/** The last step of each frame: glow around real lights, film tone, vignette, grain and the creeping dark. */
export function createFinish(renderer, noise) {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const target = (samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
  let main = target(4), grain = true;
  const steps = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  const pass = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
  const down = pass('varying vec2 u; uniform sampler2D T; uniform vec2 px; uniform float cut; vec3 s(vec2 o){ vec3 c = min(max(texture2D(T, u + o * px).rgb, 0.), 30.); float l = max(c.r, max(c.g, c.b)); return c * max(l - cut, 0.) / max(l, 1e-4) / (1. + (cut > 0. ? l * .06 : 0.)); } void main(){ gl_FragColor = vec4((s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .25, 1.); }', { T: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } });
  const up = pass('varying vec2 u; uniform sampler2D T; uniform vec2 px; void main(){ vec3 c = texture2D(T, u).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 a = i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.); vec2 b = i == 0 ? vec2(1., 1.) : i == 1 ? vec2(-1., 1.) : i == 2 ? vec2(1., -1.) : vec2(-1., -1.); c += texture2D(T, u + a * px).rgb * 2. + texture2D(T, u + b * px).rgb; } gl_FragColor = vec4(c / 16., 1.); }', { T: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
  const look = pass(`varying vec2 u; uniform sampler2D T, G, N; uniform float bloom, exposure, vig, cool, dark, t, grain, aspect;
    vec3 film(vec3 c){ c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }
    void main(){ vec3 c = min(max(texture2D(T, u).rgb, 0.), 30.) + min(texture2D(G, u).rgb, 30.) * bloom;
      c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(.62, .82, 1.3), cool * .6 * (1. - smoothstep(.15, .6, (c.r - c.b) / max(c.r, .001)))); c = film(c * exposure / .6);
      c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
      vec2 d = u - .5; c *= 1. - vig * smoothstep(.1, .62, dot(d, d) * 1.7);
      float n = texture2D(N, vec2(u.x * aspect, u.y) * .7 + vec2(0., -t * .05)).r + texture2D(N, vec2(u.x * aspect, u.y) * 1.9 - vec2(t * .04, t * .09)).g * .5;
      float e = max(abs(d.x) * 1.7, 1. - u.y * 1.25) + (n - .75) * .9, k = smoothstep(1.15 - dark * 1.15, 1.6 - dark * 1.15, e);
      c = mix(c, vec3(.012, .012, .024), k) + vec3(.4, .3, .8) * k * (1. - k) * min(dark, 1.) * .7;
      c += (fract(sin(dot(gl_FragCoord.xy + fract(t) * 91., vec2(12.9898, 78.233))) * 43758.5453) - .5) * grain; gl_FragColor = vec4(c, 1.); }`,
  { T: { value: null }, G: { value: null }, N: { value: noise }, ...Object.fromEntries(Object.entries({ bloom: 0.5, exposure: 1.3, vig: 0.5, cool: 0, dark: 0, t: 0, grain: 0.022, aspect: 1 }).map(([k, value]) => [k, { value }])) });
  const run = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(scene, camera); };

  return {
    look: look.uniforms,
    resize(w, h, samples) {
      if (main.samples !== samples) { main.dispose(); main = target(samples); }
      main.setSize(w, h);
      steps.forEach((s, i) => s.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      look.uniforms.aspect.value = w / h;
    },
    /** Draws the scene, then its glow, then the finished picture. */
    render(world, eye) {
      renderer.setRenderTarget(main);
      renderer.render(world, eye);
      let from = main;
      steps.forEach((s, i) => { down.uniforms.T.value = from.texture; down.uniforms.px.value.set(0.5 / s.width, 0.5 / s.height); down.uniforms.cut.value = i ? 0 : 1; run(down, s); from = s; });
      renderer.autoClear = false;
      for (let i = LEVELS - 1; i > 0; i--) { up.uniforms.T.value = steps[i].texture; up.uniforms.px.value.set(1 / steps[i].width, 1 / steps[i].height); run(up, steps[i - 1]); }
      renderer.autoClear = true;
      look.uniforms.T.value = main.texture; look.uniforms.G.value = steps[0].texture;
      run(look, null);
    },
  };
}
