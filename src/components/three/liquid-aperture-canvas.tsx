import * as React from 'react';
import { Component, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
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
    // Graceful silent downgrade to SVG fallback when WebGL adapter is absent
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function LiquidCoreMesh({
  scanning,
  utilizationRatio,
}: {
  scanning: boolean;
  utilizationRatio: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const coreMeshRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const speed = scanning ? 1.85 : 0.36;
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * speed * 0.7;
      groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.45) * 0.16;
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z -= dt * speed * 1.1;
    }
    if (coreMeshRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * (scanning ? 4 : 1.5)) * 0.025;
      coreMeshRef.current.scale.setScalar(pulse);
    }
  });

  const safeRatio = Number.isFinite(utilizationRatio) ? utilizationRatio : 0.72;
  const arcLength = Math.max(0.45, Math.min(1, safeRatio)) * Math.PI * 1.65;

  return (
    <group ref={groupRef}>
      <mesh ref={coreMeshRef}>
        <icosahedronGeometry args={[0.76, 4]} />
        <meshPhysicalMaterial
          color="#162133"
          metalness={0.72}
          roughness={0.14}
          clearcoat={1.0}
          clearcoatRoughness={0.08}
          ior={1.55}
          emissive="#0c2838"
          emissiveIntensity={0.35}
        />
      </mesh>
      <mesh ref={outerRingRef} rotation={[0.45, 0.2, 0]}>
        <torusGeometry args={[1.18, 0.075, 24, 96]} />
        <meshStandardMaterial
          color="#ff6b35"
          metalness={0.88}
          roughness={0.22}
          emissive="#9a3412"
          emissiveIntensity={0.28}
        />
      </mesh>
      <mesh rotation={[-0.6, 0.35, 0]}>
        <torusGeometry args={[1.42, 0.036, 18, 96, arcLength]} />
        <meshStandardMaterial
          color="#38bdf8"
          metalness={0.65}
          roughness={0.2}
          emissive="#0284c7"
          emissiveIntensity={0.45}
        />
      </mesh>
    </group>
  );
}

function StaticApertureFallback({ size }: { size: number }) {
  return (
    <img
      src="/rustydisk-logo.svg"
      alt="RustyDisk Liquid Aperture"
      width={size}
      height={size}
      className="h-full w-full select-none object-contain drop-shadow-[0_10px_22px_rgba(255,107,53,0.25)]"
      draggable={false}
    />
  );
}

/**
 * Single scoped `@react-three/fiber` scene in the entire application (`ow-3d-engineering`).
 * Uses declarative JSX R3F materials for StrictMode-safe disposal, automatic WebGL fallback,
 * context-loss recovery, reduced-motion respect, and hidden-tab pause control.
 */
export function LiquidApertureCanvas({
  scanning = false,
  utilizationRatio = 0.72,
  size = 112,
}: ApertureProps) {
  const [hidden, setHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false,
  );
  const [contextLost, setContextLost] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  const [webglReady] = useState(() => {
    if (typeof document === 'undefined') return false;
    try {
      const testCanvas = document.createElement('canvas');
      const ctx =
        testCanvas.getContext('webgl2') ||
        testCanvas.getContext('webgl') ||
        testCanvas.getContext('experimental-webgl');
      if (ctx && 'getExtension' in ctx) {
        (ctx as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
        return true;
      }
      return Boolean(ctx);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const onMotion = () => setReducedMotion(Boolean(mq?.matches));
    mq?.addEventListener('change', onMotion);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      mq?.removeEventListener('change', onMotion);
    };
  }, []);

  const fallback = <StaticApertureFallback size={size} />;

  if (!webglReady || contextLost || reducedMotion) {
    return (
      <div style={{ width: size, height: size }} className="relative shrink-0">
        {fallback}
      </div>
    );
  }

  return (
    <div style={{ width: size, height: size }} className="relative shrink-0">
      <WebglBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <Canvas
            dpr={[1, 2]}
            frameloop={hidden ? 'never' : 'always'}
            camera={{ position: [0, 0, 3.65], fov: 40 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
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
            <ambientLight intensity={0.75} />
            <directionalLight position={[4, 5, 4]} intensity={2.4} color="#fff7ed" />
            <pointLight position={[-4, -3, 3]} intensity={1.8} color="#38bdf8" />
            <LiquidCoreMesh scanning={scanning} utilizationRatio={utilizationRatio} />
          </Canvas>
        </Suspense>
      </WebglBoundary>
    </div>
  );
}
