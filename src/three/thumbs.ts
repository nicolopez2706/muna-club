/**
 * Renders a still picture of each piece with the same 3D geometry and materials as the collar,
 * so the pickers show the real bead (glass, pearl, metal…) instead of a flat dot.
 * One small offscreen renderer, one piece at a time, cached as data URLs.
 */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { CatalogItem } from '../lib/types'
import { pieceModel } from './pieces'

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
  const model = pieceModel(item)
  const g = new THREE.Group()
  for (const p of model.parts) g.add(new THREE.Mesh(p.geo, p.mat))
  // seen a little from the side, like the shop photos, so the hole and the shape both read
  g.scale.setScalar(1.75 / model.size)
  g.rotation.set(0.35, item.category === 'pasante' && item.shape !== 'flor' && item.shape !== 'variado' ? -0.35 : -0.85, 0)
  return g
}

const cache = new Map<string, string>()
const keyOf = (i: CatalogItem) => [i.category, i.finish, i.color, i.color2, i.shape, i.size_mm].join('|')

export function pieceImage(item: CatalogItem): string {
  const key = keyOf(item)
  const hit = cache.get(key)
  if (hit) return hit
  const { renderer, scene, camera, holder } = setup()
  holder.clear()
  // only glass needs something behind it to refract; everything else stays transparent
  scene.getObjectByName('card')!.visible = item.finish === 'translucida' || item.finish === 'metalizada' || item.finish === 'tornasolada'
  holder.add(build(item))
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL('image/png')
  cache.set(key, url)
  return url
}

export const cachedPieceImage = (item: CatalogItem) => cache.get(keyOf(item))
