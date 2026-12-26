import { Component, Suspense, memo } from 'react'
import { Environment, Lightformer } from '@react-three/drei'

const STUDIO_HDRI_URL = `${import.meta.env.BASE_URL}hdri/studio_small_03_1k.hdr`
const DEFAULT_LIGHT_Z = [10, 8]
const LIGHTFORMERS = [
  [5.6, '#ffffff', [0, 7.5, 4.5], [Math.PI * 0.36, 0, 0], [26, 9.5, 1]],
  [6.2, '#ffffff', [0, 2.4, 9.5], [0.16, Math.PI, 0], [24, 6.2, 1]],
  [3.6, '#f2f7ff', [0, -5.8, 7.5], [-0.45, Math.PI, 0], [24, 4.8, 1]],
  [5.4, '#ffffff', [-11.5, 1.4, 4.2], [0, Math.PI * 0.42, 0], [7.5, 14, 1]],
  [5.4, '#ffffff', [11.5, 1.4, 4.2], [0, -Math.PI * 0.42, 0], [7.5, 14, 1]],
  [4.2, '#ffffff', [0, 9, -6], [Math.PI * 0.65, 0, 0], [22, 6, 1]],
  [1, '#000000', [0, -0.55, 8.2], [0, Math.PI, -0.05], [26, 0.95, 1]],
  [1, '#000000', [-6.2, 4.8, 7.6], [0.25, Math.PI + 0.18, 0.34], [11, 0.82, 1]],
  [1, '#000000', [6.4, -3.2, 7.6], [-0.22, Math.PI - 0.18, -0.28], [11, 0.88, 1]],
  [1, '#000000', [-8.8, 0.5, 6.2], [0, Math.PI * 0.72, 0], [1.4, 14, 1]],
  [1, '#000000', [8.8, 0.5, 6.2], [0, -Math.PI * 0.72, 0], [1.4, 14, 1]],
]

class CanvasErrorBoundary extends Component {
  state = { hasError: false }
  static getDerivedStateFromError() { return { hasError: true } }
  render() { return this.state.hasError ? (this.props.fallback ?? null) : this.props.children }
}

const StudioChromeEnvironment = memo(function StudioChromeEnvironment({
  boundary = false,
  fallback = null,
  resolution = 512,
  frames = 4,
  lightZ = DEFAULT_LIGHT_Z,
  children,
}) {
  if (boundary) return <CanvasErrorBoundary fallback={fallback}>{children}</CanvasErrorBoundary>
  return (
    <>
      <directionalLight position={[4, 7, lightZ[0]]} intensity={1.6} color="#ffffff" />
      <directionalLight position={[-6, -2, lightZ[1]]} intensity={0.85} color="#e8f3ff" />
      <Suspense fallback={null}>
        <Environment resolution={resolution} frames={frames} files={STUDIO_HDRI_URL}>
          {LIGHTFORMERS.map(([intensity, color, position, rotation, scale], i) => (
            <Lightformer key={i} form="rect" intensity={intensity} color={color} position={position} rotation={rotation} scale={scale} />
          ))}
        </Environment>
        {children}
      </Suspense>
    </>
  )
})

export default StudioChromeEnvironment
