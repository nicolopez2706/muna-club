import { useGLTF } from '@react-three/drei'
import { createPortal, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Breed } from '../lib/breeds'
import type { CatalogItem, CollarDesign } from '../lib/types'
import { Collar, RING_R } from './Collar'

export type PetMood = 'idle' | 'walk' | 'happy' | 'sit'
const CLIP_PATTERNS: Record<PetMood, RegExp[]> = {
  idle: [/idle|breath|stand/i],
  walk: [/walk|trot/i],
  happy: [/tail|wag|happy|bark|idle_?2/i, /idle/i],
  sit: [/sit/i, /idle/i],
}

function pickClip(clips: THREE.AnimationClip[], mood: PetMood) {
  for (const re of CLIP_PATTERNS[mood]) {
    const c = clips.find((c) => re.test(c.name))
    if (c) return c
  }
  return clips[0]
}

/** Finds the bone the collar goes on: the middle "neck" bone, else the head. */
function findNeck(root: THREE.Object3D, name?: string) {
  if (name) return root.getObjectByName(name) ?? null
  const necks: THREE.Object3D[] = []
  let head: THREE.Object3D | null = null
  root.traverse((o) => {
    if (!(o as THREE.Bone).isBone) return
    if (/neck/i.test(o.name)) necks.push(o)
    else if (!head && /head/i.test(o.name)) head = o
  })
  return necks[Math.floor(necks.length / 2)] ?? head
}

export function BreedModel({ breed, design, byId, mood = ['idle', 'happy', 'walk', 'idle'], height = 2 }: { breed: Breed; design?: CollarDesign | null; byId?: Record<string, CatalogItem>; mood?: PetMood[]; height?: number }) {
  const url = `${import.meta.env.BASE_URL}models/breeds/${breed.model}`
  const { scene, animations } = useGLTF(url)
  const model = useMemo(() => {
    const c = cloneSkinned(scene)
    c.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
        m.frustumCulled = false
      }
    })
    return c
  }, [scene])

  const { scale, offset } = useMemo(() => {
    model.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(model, true)
    const size = box.getSize(new THREE.Vector3())
    const s = height / Math.max(size.y, 1e-3)
    const c = box.getCenter(new THREE.Vector3())
    return { scale: s, offset: new THREE.Vector3(-c.x * s, -box.min.y * s, -c.z * s) }
  }, [model, height])

  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model])
  const [i, setI] = useState(0)
  const current = mood[i % mood.length]
  const action = useRef<THREE.AnimationAction | null>(null)
  useEffect(() => {
    if (!animations.length) return
    const next = mixer.clipAction(pickClip(animations, current))
    next.reset().fadeIn(0.5).play()
    if (action.current !== next) action.current?.fadeOut(0.5)
    action.current = next
    if (mood.length > 1) {
      const t = setTimeout(() => setI((x) => x + 1), current === 'walk' ? 5000 : 4000)
      return () => clearTimeout(t)
    }
  }, [current, animations, mixer, mood.length])
  useEffect(() => () => void mixer.stopAllAction(), [mixer])
  useFrame((_, dt) => mixer.update(Math.min(dt, 0.05)))

  const rig = breed.rig ?? {}
  const bone = useMemo(() => findNeck(model, rig.bone), [model, rig.bone])
  const collarScale = useMemo(() => {
    if (!bone) return 1
    model.updateMatrixWorld(true)
    const ws = bone.getWorldScale(new THREE.Vector3())
    return ((rig.radius ?? 0.12) * height) / RING_R / (ws.x * scale)
  }, [bone, model, rig.radius, height, scale])

  return (
    <group>
      <group position={offset} scale={scale}>
        <primitive object={model} />
      </group>
      {bone &&
        design &&
        byId &&
        createPortal(
          <group position={rig.pos ?? [0, 0, 0]} rotation={rig.rot ?? [Math.PI / 2, 0, 0]} scale={collarScale}>
            <Collar design={design} byId={byId} animate={false} />
          </group>,
          bone,
        )}
    </group>
  )
}
