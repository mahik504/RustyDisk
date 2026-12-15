import * as React from 'react';
import { Component, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, MeshTransmissionMaterial } from '@react-three/drei';
import type * as THREE from 'three';

interface ApertureProps {
  scanning?: boolean;
  utilizationRatio?: number;
  size?: number;
}

class WebglBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Graceful downgrade to monochrome still SVG fallback
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function LiquidGlassSculpture({
  scanning,
  utilizationRatio,
}: {
  scanning: boolean;
  utilizationRatio: number;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const arcRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const spinSpeed = scanning ? 1.35 : 0.28;
    if (rootRef.current) {
      const targetX = -state.pointer.y * 0.22 + Math.sin(state.clock.elapsedTime * 0.42) * 0.08;
      const targetY = state.pointer.x * 0.28 + state.clock.elapsedTime * spinSpeed * 0.35;
      rootRef.current.rotation.x += (targetX - rootRef.current.rotation.x) * Math.min(1, dt * 4.5);
      rootRef.current.rotation.y += (targetY - rootRef.current.rotation.y) * Math.min(1, dt * 3.5);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z -= dt * spinSpeed * 0.45;
    }
    if (arcRef.current) {
      arcRef.current.rotation.z += dt * spinSpeed * 0.65;
    }
  });

  const safeRatio = Number.isFinite(utilizationRatio) ? utilizationRatio : 0.76;
  const arcAngle = Math.max(0.55, Math.min(0.95, safeRatio)) * Math.PI * 1.68;

  return (
    <group ref={rootRef}>
      {/* Apple Liquid Glass Refractive Platter */}
      <mesh rotation={[0.42, 0.18, 0]}>
        <torusGeometry args={[1.08, 0.31, 48, 128]} />
        <MeshTransmissionMaterial
          backside
          samples={6}
          thickness={1.25}
          chromaticAberration={0.045}
          anisotropy={0.18}
          distortion={0.12}
          distortionScale={0.22}
          temporalDistortion={0.05}
          transmission={0.96}
          roughness={0.04}
          ior={1.52}
          clearcoat={1}
          clearcoatRoughness={0.04}
          color="#f4f4f5"
          attenuationColor="#d4d4d8"
          attenuationDistance={2.4}
        />
      </mesh>

      {/* Brushed Titanium Readout Track */}
      <mesh ref={arcRef} rotation={[0.42, 0.18, -Math.PI * 0.35]}>
        <torusGeometry args={[1.5, 0.032, 24, 96, arcAngle]} />
        <meshStandardMaterial
          color={scanning ? '#fafafa' : '#a1a1aa'}
          metalness={0.92}
          roughness={0.16}
        />
      </mesh>

      {/* Precision Inner Reticle Ring */}
      <mesh ref={ringRef} rotation={[-0.48, 0.3, 0]}>
        <torusGeometry args={[0.62, 0.022, 20, 84]} />
        <meshStandardMaterial color="#e4e4e7" metalness={0.95} roughness={0.12} />
      </mesh>

      {/* Suspended Optical Core Sphere */}
      <mesh>
        <sphereGeometry args={[0.42, 48, 48]} />
        <meshPhysicalMaterial
          color="#111114"
          metalness={0.86}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.04}
          reflectivity={1}
        />
      </mesh>

      {/* Studio Lightformers for crisp liquid-glass specular caustics (no external HDRI network fetch) */}
      <Environment resolution={128}>
        <Lightformer
          form="rect"
          intensity={3.4}
          color="#ffffff"
          position={[0, 4.5, 2.5]}
          scale={[8, 2.2, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#e4e4e7"
          position={[-4.5, -1, 2]}
          scale={[3.5, 5, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.5}
          color="#38bdf8"
          position={[4.2, 1.5, -2.5]}
          scale={2.5}
          target={[0, 0, 0]}
        />
      </Environment>
    </group>
  );
}

function StaticLogoFallback({ size }: { size: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="flex items-center justify-center select-none"
      aria-hidden="true"
    >
      <img
        src="/rustydisk-logo.svg"
        alt=""
        className="h-full w-full object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]"
        draggable={false}
      />
    </div>
  );
}

function detectWebglAndMotion(): { webglSupported: boolean; reducedMotion: boolean } {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { webglSupported: false, reducedMotion: true };
  }
  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let webglSupported = false;
  try {
    const canvas = document.createElement('canvas');
    webglSupported = Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    webglSupported = false;
  }
  return { webglSupported, reducedMotion };
}

export function LiquidApertureCanvas({
  scanning = false,
  utilizationRatio = 0.76,
  size = 196,
}: ApertureProps) {
  const [{ webglSupported, reducedMotion }] = useState(detectWebglAndMotion);
  const [contextLost, setContextLost] = useState(false);
  const [paused, setPaused] = useState(
    typeof document !== 'undefined' ? document.hidden : false,
  );
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  if (!webglSupported || reducedMotion || contextLost) {
    return <StaticLogoFallback size={size} />;
  }

  return (
    <div style={{ width: size, height: size }} className="relative select-none">
      <WebglBoundary fallback={<StaticLogoFallback size={size} />}>
        <Suspense fallback={<StaticLogoFallback size={size} />}>
          <Canvas
            dpr={[1, 2]}
            frameloop={paused ? 'demand' : 'always'}
            camera={{ position: [0, 0, 4.1], fov: 34 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              const canvas = gl.domElement;
              canvasElRef.current = canvas;
              canvas.addEventListener(
                'webglcontextlost',
                (ev) => {
                  ev.preventDefault();
                  setContextLost(true);
                },
                { once: true },
              );
            }}
          >
            <ambientLight intensity={0.45} />
            <directionalLight position={[4, 5, 5]} intensity={1.7} color="#ffffff" />
            <directionalLight position={[-4, -3, 2]} intensity={0.75} color="#d4d4d8" />
            <LiquidGlassSculpture scanning={scanning} utilizationRatio={utilizationRatio} />
          </Canvas>
        </Suspense>
      </WebglBoundary>
    </div>
  );
}

export default LiquidApertureCanvas;
