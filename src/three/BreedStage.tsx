import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import type { Breed } from '../lib/breeds'
import { BRAND } from '../lib/defaults'
import type { CatalogItem, CollarDesign } from '../lib/types'
import { BreedModel } from './BreedModel'

/** The pet's breed, realistic and animated, wearing the collar being designed. Transparent: it sits on the page. */
export default function BreedStage({ breed, design, byId, className }: { breed: Breed; design: CollarDesign; byId: Record<string, CatalogItem>; className?: string }) {
  return (
    <div className={className}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [2.6, 1.9, 4.4], fov: 34 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 6, 4]} intensity={1.7} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} />
        <Suspense fallback={null}>
          <Environment resolution={256}>
            <Lightformer intensity={2} position={[0, 4, 3]} scale={[8, 2, 1]} />
            <Lightformer intensity={1} position={[-5, 1, 2]} scale={[2, 6, 1]} color={BRAND.blush} />
            <Lightformer intensity={1} position={[5, 1, 1]} scale={[2, 6, 1]} color="#fff4e6" />
          </Environment>
          <BreedModel breed={breed} design={design} byId={byId} />
        </Suspense>
        <ContactShadows position={[0, 0.001, 0]} opacity={0.4} scale={10} blur={2.4} far={3} color="#3b1d33" />
        <OrbitControls enableZoom={false} enablePan={false} target={[0, 1, 0]} minPolarAngle={0.6} maxPolarAngle={1.45} />
      </Canvas>
    </div>
  )
}
