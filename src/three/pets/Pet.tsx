import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { CatalogItem, CollarDesign } from '../../lib/types'
import { Collar, RING_R } from '../Collar'
import { buildPet, type BuiltPet } from './build'
import { makeFurMaterial, makeSkinMaterial } from './fur'
import { SPECS, type PetSpec } from './specs'

const cache = new Map<string, BuiltPet>()
function getPet(slug: string, spec: PetSpec, quality: number) {
  const key = `${slug}@${quality}`
  let b = cache.get(key)
  if (!b) {
    const t0 = performance.now()
    b = buildPet(spec, quality)
    console.info(`[pet] ${slug} built in ${Math.round(performance.now() - t0)} ms`)
    cache.set(key, b)
  }
  return b
}

function Furred({ geo, skin, fur, shells }: { geo: THREE.BufferGeometry; skin: THREE.Material; fur: THREE.Material; shells: number }) {
  const inst = useMemo(() => {
    const m = new THREE.InstancedMesh(geo, fur, shells)
    m.frustumCulled = false
    return m
  }, [geo, fur, shells])
  useEffect(() => () => inst.dispose(), [inst])
  return (
    <>
      <mesh geometry={geo} material={skin} castShadow receiveShadow />
      {shells > 0 && <primitive object={inst} />}
    </>
  )
}

const eyeMat = (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.4 })

export interface PetProps {
  slug: string
  design?: CollarDesign | null
  byId?: Record<string, CatalogItem>
  /** final height of the animal in scene units */
  height?: number
  quality?: number
  shells?: number
  /** how lively: 0 calm … 1 very happy */
  mood?: number
  /** tells the stage where the head is, in scene units */
  onHead?: (p: [number, number, number]) => void
  phone?: string | null
}

/** A breed modelled from numbers: coat, fur, breathing, blinking, looking around and wagging, wearing the collar. */
export function Pet({ slug, design, byId, height = 2, quality = 1, shells = 16, mood = 0.6, onHead, phone }: PetProps) {
  const spec = SPECS[slug] ?? SPECS.mestizo
  const pet = useMemo(() => getPet(slug in SPECS ? slug : 'mestizo', spec, quality), [slug, spec, quality])
  const time = useMemo(() => ({ value: 0 }), [])
  const mats = useMemo(() => {
    const f = spec.fur
    const opts = { len: f.len, density: f.density, droop: f.droop, curl: f.curl, shells }
    return {
      skin: makeSkinMaterial(),
      fur: makeFurMaterial(opts, time),
      eye: eyeMat(spec.coat.eye),
      pupil: new THREE.MeshPhysicalMaterial({ color: '#050302', roughness: 0.05, clearcoat: 1 }),
      nose: new THREE.MeshPhysicalMaterial({ color: spec.coat.nose, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
      nostril: new THREE.MeshStandardMaterial({ color: '#0b0807', roughness: 0.9 }),
      whisker: new THREE.LineBasicMaterial({ color: '#f4efe8', transparent: true, opacity: 0.75 }),
    }
  }, [spec, shells, time])
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])

  const isCat = spec.species === 'gato'
  const s = height / Math.max(pet.height, pet.length * 0.62)
  const head = useRef<THREE.Group>(null)
  const tail = useRef<THREE.Group>(null)
  const chest = useRef<THREE.Group>(null)
  const ears = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)]
  const lids = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)]
  const state = useRef({ blink: 3, twitch: 2, twitchSide: 0, wag: 0, wagUntil: 0 })

  const whiskers = useMemo(() => {
    if (!isCat) return null
    const pts: number[] = []
    const n = pet.nose.pos
    for (const sx of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const y = n[1] - spec.snoutW * (0.25 + i * 0.12)
        const a: V = [sx * spec.snoutW * 0.45, y, n[2] - spec.snoutW * 0.35]
        const len = spec.head * (1.1 - i * 0.08)
        pts.push(...a, a[0] + sx * len, y + (0.4 - i * 0.28) * len * 0.35, a[2] + len * 0.05)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g
  }, [isCat, pet, spec])

  useFrame((st, dt) => {
    const t = st.clock.elapsedTime
    time.value = t
    const S = state.current
    // breathing
    if (chest.current) {
      const b = Math.sin(t * (isCat ? 1.6 : 2.2 + mood))
      chest.current.scale.set(1 + b * 0.006, 1 + b * 0.01, 1)
    }
    // the head looks around and follows the pointer a little
    if (head.current) {
      const px = st.pointer.x
      const py = st.pointer.y
      const yaw = 0.32 * Math.sin(t * 0.37) + 0.14 * Math.sin(t * 0.93 + 1) + px * 0.35
      const pitch = 0.07 * Math.sin(t * 0.51) - py * 0.15 - 0.04
      const roll = 0.16 * Math.pow(Math.sin(t * 0.21), 7) + (isCat ? 0 : 0.05 * Math.sin(t * 0.4))
      head.current.rotation.set(THREE.MathUtils.damp(head.current.rotation.x, pitch, 4, dt), THREE.MathUtils.damp(head.current.rotation.y, yaw, 4, dt), THREE.MathUtils.damp(head.current.rotation.z, roll, 4, dt), 'YXZ')
    }
    // blink
    S.blink -= dt
    const lid = S.blink < 0.12 && S.blink > 0 ? 0.08 : 1
    if (S.blink <= 0) S.blink = 2.5 + Math.random() * 3.5
    lids.forEach((r) => r.current?.scale.set(1, THREE.MathUtils.damp(r.current.scale.y, lid, 40, dt), 1))
    // ear twitch
    S.twitch -= dt
    if (S.twitch <= 0) {
      S.twitch = 1.5 + Math.random() * 4
      S.twitchSide = Math.random() < 0.5 ? 0 : 1
    }
    ears.forEach((r, i) => {
      if (!r.current) return
      const kick = i === S.twitchSide && S.twitch > 1.2 ? Math.sin((S.twitch - 1.2) * 40) * 0.18 * Math.max(0, S.twitch - 1.2) * 3 : 0
      r.current.rotation.z = THREE.MathUtils.damp(r.current.rotation.z, (i ? -1 : 1) * (0.03 * Math.sin(t * 0.8 + i)) + kick, 10, dt)
    })
    // tail: dogs wag in happy bursts, cats sway slowly
    if (tail.current) {
      if (t > S.wagUntil && Math.random() < dt * 0.25) S.wagUntil = t + 2 + Math.random() * 3
      const happy = t < S.wagUntil ? 1 : 0.25
      S.wag = THREE.MathUtils.damp(S.wag, happy * mood, 3, dt)
      const stiff = spec.tail.type === 'curl' || spec.tail.type === 'stub' ? 0.5 : 1
      tail.current.rotation.y = isCat ? 0.35 * Math.sin(t * 1.1) + 0.12 * Math.sin(t * 2.7) : Math.sin(t * 13) * 0.55 * S.wag * stiff
      tail.current.rotation.x = isCat ? 0.08 * Math.sin(t * 0.7) : -0.1 * S.wag
    }
  })

  const box = pet.center
  useEffect(() => {
    const hp = pet.head.pos
    onHead?.([(hp[0] - box[0]) * s, hp[1] * s + spec.head * 0.3 * s, (hp[2] - box[2]) * s + spec.head * 0.5 * s])
  }, [pet, s, box, spec, onHead])
  return (
    <group scale={s} position={[-box[0] * s, 0, -box[2] * s]}>
      <group ref={chest}>
        <Furred geo={pet.body.geo} skin={mats.skin} fur={mats.fur} shells={shells} />
      </group>
      {design && byId && (
        <group position={pet.collar.pos} quaternion={pet.collar.quat} scale={pet.collar.r / RING_R}>
          <Collar design={design} byId={byId} animate={false} dijeSwing={-1.15} phone={phone} />
        </group>
      )}
      <group ref={tail} position={pet.tail.pos}>
        <Furred geo={pet.tail.geo} skin={mats.skin} fur={mats.fur} shells={shells} />
      </group>
      <group ref={head} position={pet.head.pos} rotation-order="YXZ">
        <Furred geo={pet.head.geo} skin={mats.skin} fur={mats.fur} shells={shells} />
        {pet.ears.map((e, i) => (
          <group key={i} ref={ears[i]} position={e.pos}>
            <Furred geo={e.geo} skin={mats.skin} fur={mats.fur} shells={shells} />
          </group>
        ))}
        {pet.eyes.map((e, i) => (
          <group key={i} ref={lids[i]} position={e.pos}>
            <mesh material={mats.eye}>
              <sphereGeometry args={[e.r, 32, 24]} />
            </mesh>
            {(isCat || spec.coat.eye !== '#3a2210') && (
              <mesh material={mats.pupil} position={[e.n[0] * e.r * 0.62, e.n[1] * e.r * 0.62, e.n[2] * e.r * 0.62]} scale={isCat ? [0.22, 0.75, 0.35] : [0.5, 0.5, 0.35]}>
                <sphereGeometry args={[e.r * 0.62, 24, 16]} />
              </mesh>
            )}
          </group>
        ))}
        <group position={pet.nose.pos}>
          <mesh material={mats.nose} scale={isCat ? [1.1, 0.7, 0.7] : [1.25, 0.85, 0.85]}>
            <sphereGeometry args={[pet.nose.r, 32, 24]} />
          </mesh>
          {!isCat &&
            [-1, 1].map((sx) => (
              <mesh key={sx} material={mats.nostril} position={[sx * pet.nose.r * 0.45, -pet.nose.r * 0.12, pet.nose.r * 0.66]} scale={[1, 0.6, 0.6]}>
                <sphereGeometry args={[pet.nose.r * 0.22, 12, 8]} />
              </mesh>
            ))}
        </group>
        {whiskers && <lineSegments geometry={whiskers} material={mats.whisker} />}
      </group>
    </group>
  )
}

type V = [number, number, number]
