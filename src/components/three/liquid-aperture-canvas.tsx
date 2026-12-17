import * as React from 'react';
import { Component, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { useAppStore } from '@/store/use-app-store';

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

function SectorPlatterRig({
  scanning,
  utilizationRatio,
  accentHex,
  onReady,
}: {
  scanning: boolean;
  utilizationRatio: number;
  accentHex: string;
  onReady?: () => void;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const sectorRef = useRef<THREE.Mesh>(null);
  const glassRef = useRef<THREE.Mesh>(null);
  const firedReady = useRef(false);

  useFrame((state, delta) => {
    if (!firedReady.current) {
      firedReady.current = true;
      onReady?.();
    }
    const dt = Math.min(delta, 0.05);
    const speed = scanning ? 1.45 : 0.24;
    if (rootRef.current) {
      const targetX = -state.pointer.y * 0.2 + Math.sin(state.clock.elapsedTime * 0.45) * 0.06 + 0.36;
      const targetY = state.pointer.x * 0.28 + state.clock.elapsedTime * speed * 0.25;
      rootRef.current.rotation.x += (targetX - rootRef.current.rotation.x) * Math.min(1, dt * 4.2);
      rootRef.current.rotation.y += (targetY - rootRef.current.rotation.y) * Math.min(1, dt * 3.5);
    }
    if (sectorRef.current) {
      sectorRef.current.rotation.z += dt * speed * 0.55;
    }
    if (glassRef.current) {
      glassRef.current.rotation.z -= dt * speed * 0.32;
    }
  });

  const safeRatio = Number.isFinite(utilizationRatio) ? utilizationRatio : 0.72;
  const arcAngle = Math.max(0.55, Math.min(0.95, safeRatio)) * Math.PI * 1.72;

  return (
    <group ref={rootRef} rotation={[0.36, 0.3, 0]}>
      {/* Upper Smoked Quartz Optical Lens Ring */}
      <mesh ref={glassRef} position={[0, 0.14, 0]} rotation={[Math.PI * 0.5, 0, 0]}>
        <torusGeometry args={[1.05, 0.2, 36, 96]} />
        <meshPhysicalMaterial
          color="#3b485e"
          emissive="#0f172a"
          emissiveIntensity={0.25}
          transparent
          opacity={0.78}
          metalness={0.38}
          roughness={0.09}
          clearcoat={1}
          clearcoatRoughness={0.06}
          iridescence={0.32}
          iridescenceIOR={1.4}
        />
      </mesh>

      {/* Active Allocated Sector Arc (Copper / Cobalt Accent) */}
      <mesh ref={sectorRef} position={[0, -0.05, 0]} rotation={[Math.PI * 0.5, 0, -Math.PI * 0.35]}>
        <torusGeometry args={[1.38, 0.05, 24, 96, arcAngle]} />
        <meshStandardMaterial
          color={accentHex}
          emissive={accentHex}
          emissiveIntensity={0.2}
          metalness={0.82}
          roughness={0.2}
        />
      </mesh>

      {/* Lower Machined Titanium Platter */}
      <mesh position={[0, -0.22, 0]}>
        <cylinderGeometry args={[1.18, 1.24, 0.09, 64]} />
        <meshStandardMaterial color="#1e2633" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* Center Spindle & Reticle */}
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.32, 0.36, 0.42, 36]} />
        <meshPhysicalMaterial
          color="#0b0d11"
          metalness={0.9}
          roughness={0.12}
          clearcoat={1}
        />
      </mesh>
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
        className="h-[88%] w-[88%] object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.4)]"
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
  utilizationRatio = 0.72,
  size = 188,
}: ApertureProps) {
  const [{ webglSupported, reducedMotion }] = useState(detectWebglAndMotion);
  const [contextLost, setContextLost] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [paused, setPaused] = useState(typeof document !== 'undefined' ? document.hidden : false);
  const resolvedMode = useAppStore((s) => s.resolvedMode);
  const accentHex = resolvedMode === 'light' ? '#1d5fd6' : '#e06d3b';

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
      {!canvasReady ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <StaticLogoFallback size={size} />
        </div>
      ) : null}

      <WebglBoundary fallback={<StaticLogoFallback size={size} />}>
        <Suspense fallback={null}>
          <Canvas
            dpr={[1, 2]}
            frameloop={paused ? 'demand' : 'always'}
            camera={{ position: [0, 0.35, 4.15], fov: 35 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener(
                'webglcontextlost',
                (ev) => {
                  ev.preventDefault();
                  setContextLost(true);
                },
                { once: true },
              );
            }}
          >
            <ambientLight intensity={0.65} />
            <hemisphereLight args={['#f8fafc', '#141820', 1.35]} />
            <directionalLight position={[4, 5, 5]} intensity={2.2} color="#ffffff" />
            <directionalLight position={[-4.5, 1, 3]} intensity={1.45} color={accentHex} />
            <directionalLight position={[4, -2, -2]} intensity={1.1} color="#4ea8de" />
            <SectorPlatterRig
              scanning={scanning}
              utilizationRatio={utilizationRatio}
              accentHex={accentHex}
              onReady={() => setCanvasReady(true)}
            />
          </Canvas>
        </Suspense>
      </WebglBoundary>
    </div>
  );
}

export default LiquidApertureCanvas;
