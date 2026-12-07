/**
 * Shell-texture fur: the same mesh is drawn N times (instancing), each copy pushed a bit further
 * out along the normal; a 3D strand pattern discards everything that isn't hair. Cheap and soft.
 */
import * as THREE from 'three'

export interface FurOpts {
  len: number
  density: number
  droop: number
  curl: number
  shells: number
}

const HASH = /* glsl */ `
float furHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
`

export function makeFurMaterial(o: FurOpts, time: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLen = { value: o.len }
    sh.uniforms.uDroop = { value: o.droop }
    sh.uniforms.uShells = { value: o.shells }
    sh.uniforms.uDensity = { value: o.density }
    sh.uniforms.uCurl = { value: o.curl }
    sh.uniforms.uTime = time
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aFur;
uniform float uLen; uniform float uDroop; uniform float uShells; uniform float uTime; uniform float uCurl;
varying vec3 vBase; varying float vSh; varying float vFur;`,
      )
      .replace(
        '#include <begin_vertex>',
        `float sh = (float(gl_InstanceID) + 1.0) / uShells;
vSh = sh; vBase = position; vFur = aFur;
float L = uLen * aFur;
vec3 transformed = position + normalize(objectNormal) * sh * L;
transformed.y -= sh * sh * uDroop * L * 1.2;
transformed.xz += vec2(sin(uTime * 1.7 + position.y * 20.0), cos(uTime * 1.3 + position.x * 20.0)) * sh * sh * L * 0.12;
transformed += vec3(sin(position.y * 90.0), cos(position.z * 90.0), sin(position.x * 90.0)) * sh * L * uCurl * 0.5;`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uDensity;
varying vec3 vBase; varying float vSh; varying float vFur;
${HASH}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (vFur < 0.03) discard;
vec3 g = vBase * uDensity;
vec3 cell = floor(g);
vec3 f = fract(g) - 0.5;
float r = furHash(cell);
vec3 off = (vec3(furHash(cell + 1.7), furHash(cell + 3.1), furHash(cell + 5.3)) - 0.5) * 0.5;
float len = 0.5 + 0.5 * r;
if (vSh > len) discard;
float rad = 0.55 * (1.0 - vSh / len);
if (length(f - off) > rad) discard;
diffuseColor.rgb *= mix(0.55, 1.1, vSh) * (0.88 + 0.24 * r);`,
      )
  }
  m.customProgramCacheKey = () => 'muna-fur-' + JSON.stringify(o)
  return m
}

/** the solid layer under the fur: a darker undercoat so gaps between hairs read as depth */
export function makeSkinMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, color: new THREE.Color(0.62, 0.62, 0.62) })
}
