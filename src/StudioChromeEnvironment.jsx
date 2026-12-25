import { memo } from 'react'
import { Environment, Lightformer } from '@react-three/drei'

const STUDIO_HDRI_URL = `${import.meta.env.BASE_URL}hdri/studio_small_03_1k.hdr`
const DEFAULT_ENV_BAKE_FRAMES = 4
const DEFAULT_ENV_RESOLUTION = 512

const StudioChromeEnvironment = memo(function StudioChromeEnvironment({
  resolution = DEFAULT_ENV_RESOLUTION,
  frames = DEFAULT_ENV_BAKE_FRAMES,
}) {
  return (
    <Environment resolution={resolution} frames={frames} files={STUDIO_HDRI_URL}>
      {/* Blazing overhead & front-upper softboxes so ~75-80% reads as high-value platinum chrome */}
      <Lightformer
        form="rect"
        intensity={5.6}
        color="#ffffff"
        position={[0, 7.5, 4.5]}
        rotation={[Math.PI * 0.36, 0, 0]}
        scale={[26, 9.5, 1]}
      />
      <Lightformer
        form="rect"
        intensity={6.2}
        color="#ffffff"
        position={[0, 2.4, 9.5]}
        rotation={[0.16, Math.PI, 0]}
        scale={[24, 6.2, 1]}
      />
      <Lightformer
        form="rect"
        intensity={3.6}
        color="#f2f7ff"
        position={[0, -5.8, 7.5]}
        rotation={[-0.45, Math.PI, 0]}
        scale={[24, 4.8, 1]}
      />
      {/* Crisp left & right vertical rim softboxes illuminating Sterion's angled edges */}
      <Lightformer
        form="rect"
        intensity={5.4}
        color="#ffffff"
        position={[-11.5, 1.4, 4.2]}
        rotation={[0, Math.PI * 0.42, 0]}
        scale={[7.5, 14, 1]}
      />
      <Lightformer
        form="rect"
        intensity={5.4}
        color="#ffffff"
        position={[11.5, 1.4, 4.2]}
        rotation={[0, -Math.PI * 0.42, 0]}
        scale={[7.5, 14, 1]}
      />
      <Lightformer
        form="rect"
        intensity={4.2}
        color="#ffffff"
        position={[0, 9, -6]}
        rotation={[Math.PI * 0.65, 0, 0]}
        scale={[22, 6, 1]}
      />

      {/* Stark pure-black negative-fill strips carving razor-crisp dark liquid bevel creases */}
      <Lightformer
        form="rect"
        intensity={1}
        color="#000000"
        position={[0, -0.55, 8.2]}
        rotation={[0, Math.PI, -0.05]}
        scale={[26, 0.95, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1}
        color="#000000"
        position={[-6.2, 4.8, 7.6]}
        rotation={[0.25, Math.PI + 0.18, 0.34]}
        scale={[11, 0.82, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1}
        color="#000000"
        position={[6.4, -3.2, 7.6]}
        rotation={[-0.22, Math.PI - 0.18, -0.28]}
        scale={[11, 0.88, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1}
        color="#000000"
        position={[-8.8, 0.5, 6.2]}
        rotation={[0, Math.PI * 0.72, 0]}
        scale={[1.4, 14, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1}
        color="#000000"
        position={[8.8, 0.5, 6.2]}
        rotation={[0, -Math.PI * 0.72, 0]}
        scale={[1.4, 14, 1]}
      />
    </Environment>
  )
})

export default StudioChromeEnvironment
