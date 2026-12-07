import { useGLTF } from '@react-three/drei'
import { createPortal, useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { CatalogItem, CollarDesign, PetSize, Species } from '../lib/types'
import { Collar, RING_R } from './Collar'

/** Rigged, animated CC0 animals by Quaternius (see public/models/CREDITS.txt). */
const M = `${import.meta.env.BASE_URL}models/`
const FILES = { shiba: `${M}shiba.glb`, husky: `${M}husky.glb`, cat: `${M}cat.glb` } as const
export type PetKind = keyof typeof FILES

export function petKind(species?: Species | null, size?: PetSize | null): PetKind {
  if (species === 'gato') return 'cat'
  return size === 'grande' || size === 'gigante' ? 'husky' : 'shiba'
}

/** where the collar sits on each skeleton, tuned by eye */
const RIG: Record<PetKind, { bone: string; radius: number; pos: [number, number, number]; rot: [number, number, number] }> = {
  shiba: { bone: 'Neck2', radius: 0.13, pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0] },
  husky: { bone: 'Neck2', radius: 0.13, pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0] },
  cat: { bone: 'Head', radius: 0.12, pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0] },
}

export type PetMood = 'idle' | 'walk' | 'happy' | 'eat' | 'run'
const CLIPS: Record<PetKind, Record<PetMood, string[]>> = {
  shiba: { idle: ['Idle'], walk: ['Walk'], happy: ['Idle_2', 'Idle'], eat: ['Eating'], run: ['Gallop'] },
  husky: { idle: ['Idle'], walk: ['Walk'], happy: ['Idle_2', 'Idle'], eat: ['Eating'], run: ['Gallop'] },
  cat: { idle: ['Idle'], walk: ['Walk'], happy: ['Idle_Eating', 'Idle'], eat: ['Idle_Eating'], run: ['Run'] },
}

function findClip(clips: THREE.AnimationClip[], names: string[]) {
  for (const n of names) {
    const c = clips.find((c) => c.name === n) ?? clips.find((c) => c.name.endsWith(`|${n}`))
    if (c) return c
  }
  return clips[0]
}

export interface PetModelProps {
  kind: PetKind
  design?: CollarDesign | null
  byId?: Record<string, CatalogItem>
  /** a single mood, or a list to loop through */
  mood?: PetMood | PetMood[]
  /** height of the animal in scene units */
  height?: number
  /** walk back and forth instead of standing in place */
  stroll?: boolean
  /** called once with the head position in world space (used to frame portraits) */
  onHead?: (p: THREE.Vector3) => void
}

export function PetModel({ kind, design, byId, mood = 'idle', height = 2, stroll = false, onHead }: PetModelProps) {
  const { scene, animations } = useGLTF(FILES[kind])
  const model = useMemo(() => {
    const c = cloneSkinned(scene)
    c.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
        m.frustumCulled = false
        const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]
        mats.forEach((mat) => {
          if ('roughness' in mat) {
            mat.roughness = 0.72
            mat.metalness = 0
          }
        })
      }
    })
    return c
  }, [scene])

  // normalise size and put the paws on y = 0
  const { scale, offset } = useMemo(() => {
    model.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(model, true)
    const size = box.getSize(new THREE.Vector3())
    const s = height / Math.max(size.y, 1e-3)
    const c = box.getCenter(new THREE.Vector3())
    return { scale: s, offset: new THREE.Vector3(-c.x * s, -box.min.y * s, -c.z * s) }
  }, [model, height])

  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model])
  const moods = Array.isArray(mood) ? mood : [mood]
  const [i, setI] = useState(0)
  const current = moods[i % moods.length]
  const actionRef = useRef<THREE.AnimationAction | null>(null)

  useEffect(() => {
    const clip = findClip(animations, CLIPS[kind][current])
    if (!clip) return
    const next = mixer.clipAction(clip)
    next.reset().setEffectiveWeight(1).fadeIn(0.45).play()
    actionRef.current?.fadeOut(0.45)
    actionRef.current = next
    if (moods.length > 1) {
      const t = setTimeout(() => setI((x) => x + 1), current === 'walk' || current === 'run' ? 5200 : 3800)
      return () => clearTimeout(t)
    }
  }, [current, animations, kind, mixer, moods.length])

  useEffect(() => () => void mixer.stopAllAction(), [mixer])

  const root = useRef<THREE.Group>(null)
  const strollT = useRef(0)
  useFrame((_, dt) => {
    mixer.update(Math.min(dt, 0.05))
    const g = root.current
    if (!g) return
    if (stroll) {
      const moving = current === 'walk' || current === 'run'
      if (moving) strollT.current += dt * (current === 'run' ? 0.9 : 0.35)
      // gentle figure-eight path
      const t = strollT.current
      const x = Math.sin(t) * 1.4
      const z = Math.sin(t * 2) * 0.45
      const dx = Math.cos(t) * 1.4
      const dz = Math.cos(t * 2) * 0.9
      g.position.x = THREE.MathUtils.lerp(g.position.x, x, 0.2)
      g.position.z = THREE.MathUtils.lerp(g.position.z, z, 0.2)
      const heading = moving ? Math.atan2(dx, dz) : 0.5
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, heading, Math.min(1, dt * 3))
    }
  })

  // attach the designed collar to the neck bone so it moves with the animal
  const rig = RIG[kind]
  const bone = useMemo(() => model.getObjectByName(rig.bone) ?? null, [model, rig.bone])
  const collarScale = useMemo(() => {
    if (!bone) return 1
    model.updateMatrixWorld(true)
    const ws = bone.getWorldScale(new THREE.Vector3())
    // world radius we want = rig.radius * height ; the bone world scale is in model units before our normalising scale
    return (rig.radius * height) / RING_R / (ws.x * scale)
  }, [bone, model, rig.radius, height, scale])

  useLayoutEffect(() => {
    if (!onHead || !root.current) return
    root.current.updateWorldMatrix(true, true)
    const head = model.getObjectByName('Head') ?? bone
    if (head) onHead(head.getWorldPosition(new THREE.Vector3()))
  }, [model, bone, onHead, scale])

  return (
    <group ref={root}>
      <group position={offset} scale={scale}>
        <primitive object={model} />
      </group>
      {bone &&
        design &&
        byId &&
        createPortal(
          <group position={rig.pos} rotation={rig.rot} scale={collarScale}>
            <Collar design={design} byId={byId} animate={false} />
          </group>,
          bone,
        )}
    </group>
  )
}

Object.values(FILES).forEach((f) => useGLTF.preload(f))
