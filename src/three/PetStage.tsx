import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useState } from 'react'
import * as THREE from 'three'
import { BRAND } from '../lib/defaults'
import type { CatalogItem, CollarDesign } from '../lib/types'
import { PetModel, type PetKind, type PetMood } from './PetModel'

export interface PetStageProps {
  kind: PetKind
  design?: CollarDesign | null
  byId?: Record<string, CatalogItem>
  mood?: PetMood | PetMood[]
  stroll?: boolean
  /** 'full' shows the whole animal, 'portrait' frames head and collar (avatars) */
  framing?: 'full' | 'portrait'
  interactive?: boolean
  className?: string
}

/** points the camera at the pet's face for portraits */
function PortraitCam({ head }: { head: THREE.Vector3 | null }) {
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    if (!head) return
    camera.position.set(head.x + 1.7, head.y + 0.15, head.z + 2.1)
    camera.lookAt(head.x - 0.1, head.y - 0.35, head.z)
  }, [head, camera])
  return null
}

export default function PetStage({ kind, design, byId, mood = ['idle', 'walk', 'happy', 'idle', 'eat'], stroll = false, framing = 'full', interactive = true, className }: PetStageProps) {
  const portrait = framing === 'portrait'
  const [head, setHead] = useState<THREE.Vector3 | null>(null)
  const onHead = useCallback((p: THREE.Vector3) => setHead(p.clone()), [])
  return (
    <div className={className}>
      <Canvas shadows dpr={[1, 2]} camera={portrait ? { position: [1.6, 1.9, 2.4], fov: 30 } : { position: [3.2, 2.2, 5.2], fov: 34 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 6, 4]} intensity={1.8} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} />
        <directionalLight position={[-4, 2, -2]} intensity={0.6} color={BRAND.pink} />
        <Suspense fallback={null}>
          <Environment resolution={128}>
            <Lightformer intensity={2} position={[0, 4, 3]} scale={[8, 2, 1]} />
            <Lightformer intensity={1.2} position={[-5, 1, 2]} scale={[2, 6, 1]} color={BRAND.pink} />
            <Lightformer intensity={1.2} position={[5, 1, 1]} scale={[2, 6, 1]} color={BRAND.teal} />
          </Environment>
          <PetModel kind={kind} design={design} byId={byId} mood={mood} stroll={stroll} height={kind === 'cat' ? 1.5 : 2} onHead={portrait ? onHead : undefined} />
        </Suspense>
        <ContactShadows position={[0, 0.001, 0]} opacity={0.35} scale={10} blur={2.2} far={3} color="#5a2350" />
        {portrait ? (
          <PortraitCam head={head} />
        ) : (
          <OrbitControls enabled={interactive} enableZoom={false} enablePan={false} target={[0, 0.9, 0]} minPolarAngle={0.6} maxPolarAngle={1.45} autoRotate={!interactive} autoRotateSpeed={0.6} />
        )}
      </Canvas>
    </div>
  )
}
