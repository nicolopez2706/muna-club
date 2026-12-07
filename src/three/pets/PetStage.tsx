import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { BRAND } from '../../lib/defaults'
import type { CatalogItem, CollarDesign } from '../../lib/types'
import { Pet } from './Pet'

const mobile = () => typeof window !== 'undefined' && (window.innerWidth < 768 || /Mobi|Android/i.test(navigator.userAgent))

/** The pet, modelled for its breed and wearing the collar. Transparent: it sits on the page. */
function HeadCam({ at }: { at: [number, number, number] | null }) {
  const { camera, controls } = useThree()
  useEffect(() => {
    if (!at) return
    camera.position.set(at[0] + 0.75, at[1] + 0.12, at[2] + 0.95)
    const c = controls as unknown as { target: { set: (x: number, y: number, z: number) => void }; update: () => void } | null
    c?.target.set(...at)
    c?.update()
  }, [at, camera, controls])
  return null
}

export default function PetStage({ slug, design, byId, className, closeUp, side, phone }: { phone?: string | null; slug: string; design?: CollarDesign | null; byId?: Record<string, CatalogItem>; className?: string; closeUp?: boolean; side?: boolean }) {
  const [headAt, setHeadAt] = useState<[number, number, number] | null>(null)
  const [lite] = useState(mobile)
  // building a breed takes a moment: let the page paint first
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 30)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className={className}>
      <Canvas shadows dpr={lite ? [1, 1.5] : [1, 2]} camera={{ position: side ? [5.2, 0.75, 0] : [3.4, 1.5, 3.9], fov: 30 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[3, 6, 4]} intensity={2} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} />
        <directionalLight position={[-4, 2, -3]} intensity={0.9} color="#ffd9ef" />
        <Suspense fallback={null}>
          <Environment resolution={256}>
            <Lightformer intensity={2} position={[0, 4, 3]} scale={[8, 2, 1]} />
            <Lightformer intensity={1} position={[-5, 1, 2]} scale={[2, 6, 1]} color={BRAND.blush} />
            <Lightformer intensity={1} position={[5, 1, 1]} scale={[2, 6, 1]} color="#fff4e6" />
          </Environment>
        </Suspense>
        {ready && <Pet key={slug} slug={slug} phone={phone} design={design} byId={byId} height={1.3} quality={lite ? 0.8 : 1} shells={lite ? 10 : 18} onHead={closeUp ? setHeadAt : undefined} />}
        {closeUp && <HeadCam at={headAt} />}
        <ContactShadows position={[0, 0.001, 0]} opacity={0.45} scale={8} blur={2.2} far={2.5} color="#3b1d33" />
        <OrbitControls makeDefault enableZoom={false} enablePan={false} target={[0, 0.62, 0]} minPolarAngle={0.5} maxPolarAngle={1.5} />
      </Canvas>
    </div>
  )
}
