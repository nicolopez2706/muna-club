/**
 * Renders a still picture of each piece with the same 3D geometry and materials as the collar,
 * so the pickers show the real bead (glass, pearl, metal…) instead of a flat dot.
 * One small offscreen renderer, one piece at a time, cached as data URLs.
 */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { CatalogItem } from '../lib/types'
import { beadMaterial, metalCore, moraGeo, motifGeo, paseGeo, sphereGeo } from './materials'

const SIZE = 192
let ctx: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; holder: THREE.Group } | null = null

function setup() {
  if (ctx) return ctx
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(SIZE, SIZE, false)
  renderer.setPixelRatio(1)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.9
  const key = new THREE.DirectionalLight('#ffffff', 2.2)
  key.position.set(-2, 3, 4)
  const rim = new THREE.DirectionalLight('#ffd9ef', 1.2)
  rim.position.set(3, -1, -2)
  scene.add(key, rim, new THREE.AmbientLight('#ffffff', 0.35))
  // a soft card behind the piece so glass beads have something to refract
  const card = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48), new THREE.MeshBasicMaterial({ color: '#fffaf6' }))
  card.position.z = -1.2
  card.name = 'card'
  scene.add(card)
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20)
  camera.position.set(0, 0, 3.4)
  const holder = new THREE.Group()
  scene.add(holder)
  ctx = { renderer, scene, camera, holder }
  return ctx
}

function build(item: CatalogItem): THREE.Object3D {
  const g = new THREE.Group()
  if (item.category === 'pasante') {
    const m = new THREE.Mesh(motifGeo(item.shape), beadMaterial('acrilico', item.color))
    m.scale.setScalar(1.75)
    m.rotation.set(-0.25, 0.35, 0)
    g.add(m)
    if (item.color2 && item.shape === 'flor') {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), beadMaterial('acrilico', item.color2))
      c.scale.set(1, 1, 0.55)
      c.position.z = 0.17
      m.add(c)
    }
    return g
  }
  if (item.category === 'pase') {
    const m = new THREE.Mesh(paseGeo(item.color2, item.color), beadMaterial(item.finish ?? 'plastica', item.color, !!item.color2))
    m.scale.setScalar(1.7)
    m.rotation.set(0.55, 0.45, 0)
    g.add(m)
    return g
  }
  const s = 1.55
  if (item.finish === 'mora') {
    g.add(new THREE.Mesh(moraGeo(), beadMaterial('mora', item.color)))
    g.scale.setScalar(s * 1.05)
  } else if (item.finish === 'metalizada') {
    const core = new THREE.Mesh(sphereGeo(), metalCore(item.color))
    core.scale.setScalar(0.62)
    g.add(core, new THREE.Mesh(sphereGeo(), beadMaterial('metalizada', item.color)))
    g.scale.setScalar(s)
  } else {
    g.add(new THREE.Mesh(sphereGeo(item.color2, item.color), beadMaterial(item.finish ?? 'plastica', item.color, !!item.color2)))
    g.scale.setScalar(s)
  }
  // a hint of the hole, like a real bead seen slightly from the side
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), new THREE.MeshBasicMaterial({ color: '#2b1838', transparent: true, opacity: 0.55 }))
  hole.position.set(0.5, 0, 0)
  hole.rotation.y = Math.PI / 2
  const tilt = new THREE.Group()
  tilt.add(...g.children, hole)
  tilt.rotation.set(0.15, -0.6, 0)
  g.add(tilt)
  return g
}

const cache = new Map<string, string>()
const keyOf = (i: CatalogItem) => [i.category, i.finish, i.color, i.color2, i.shape].join('|')

export function pieceImage(item: CatalogItem): string {
  const key = keyOf(item)
  const hit = cache.get(key)
  if (hit) return hit
  const { renderer, scene, camera, holder } = setup()
  holder.clear()
  // only glass needs something behind it to refract; everything else stays transparent
  scene.getObjectByName('card')!.visible = item.finish === 'translucida' || item.finish === 'metalizada'
  holder.add(build(item))
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL('image/png')
  cache.set(key, url)
  return url
}

export const cachedPieceImage = (item: CatalogItem) => cache.get(keyOf(item))
