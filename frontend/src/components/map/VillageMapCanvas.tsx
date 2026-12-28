import React, { Component, useEffect, useRef, useState } from 'react';
import { MapControls, OrthographicCamera } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Compass, ZoomIn, ZoomOut } from 'lucide-react';
import * as THREE from 'three';
import type { MapControls as MapControlsImpl } from 'three-stdlib';
import { useVillageStore } from '../../store/useVillageStore';
import { BuildingMesh } from './BuildingMesh';
import { IslandGrid } from './IslandGrid';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class CanvasErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'WebGL 3D Canvas failed to initialize.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-sky-500 p-6">
          <div className="max-w-md rounded-3xl border-[4px] border-black bg-white p-6 text-center shadow-[0_8px_0_#000000] space-y-3">
            <h2 className="text-lg font-black text-black">3D Village View Fallback</h2>
            <p className="text-xs font-bold text-red-700">{this.state.message}</p>
            <p className="text-xs font-semibold text-zinc-600">
              All HUD buttons (ATTACK! Demon Interview, SHOP/BOOKS, Code Console) remain fully active.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const CameraRig: React.FC<{
  controlsRef: React.RefObject<MapControlsImpl | null>;
  targetZoom: number;
  resetSignal: number;
}> = ({ controlsRef, targetZoom, resetSignal }) => {
  const { camera } = useThree();

  useEffect(() => {
    camera.position.set(28, 22.86, 28);
    camera.lookAt(0, 0, 0);
    if (camera instanceof THREE.OrthographicCamera) {
      camera.zoom = targetZoom;
      camera.updateProjectionMatrix();
    }
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [camera, controlsRef, resetSignal, targetZoom]);

  useFrame(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    ctrl.target.x = Math.max(-10, Math.min(10, ctrl.target.x));
    ctrl.target.z = Math.max(-10, Math.min(10, ctrl.target.z));
    ctrl.target.y = 0;
  });

  return null;
};

export const VillageMapCanvas: React.FC = () => {
  const controlsRef = useRef<MapControlsImpl | null>(null);
  const [zoom, setZoom] = useState<number>(36);
  const [resetSignal, setResetSignal] = useState<number>(0);

  const buildings = useVillageStore((s) => s.buildings);
  const selectedBuildingId = useVillageStore((s) => s.selectedBuildingId);
  const selectBuilding = useVillageStore((s) => s.selectBuilding);
  const openModal = useVillageStore((s) => s.openModal);

  const handleCollectBubble = (buildingId: string) => {
    selectBuilding(buildingId);
    openModal('COLLECT');
  };

  return (
    <div
      className="relative overflow-hidden bg-sky-400"
      style={{ width: '100vw', height: '100vh' }}
    >
      <CanvasErrorBoundary>
        <Canvas
          shadows
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: false }}
          style={{ width: '100%', height: '100%', display: 'block' }}
        >
          <color attach="background" args={['#38bdf8']} />
          <fog attach="fog" args={['#7dd3fc', 62, 130]} />

          <OrthographicCamera
            makeDefault
            position={[28, 22.86, 28]}
            zoom={zoom}
            near={0.1}
            far={220}
          />

          <MapControls
            ref={controlsRef}
            enableRotate={false}
            enablePan={true}
            enableZoom={true}
            minZoom={24}
            maxZoom={68}
            screenSpacePanning={true}
            dampingFactor={0.08}
          />
          <CameraRig controlsRef={controlsRef} targetZoom={zoom} resetSignal={resetSignal} />

          {/* Sunlit CoC Daylight */}
          <ambientLight intensity={0.45} />
          <hemisphereLight args={['#ffffff', '#84cc16', 0.85]} />
          <directionalLight
            position={[22, 34, 14]}
            intensity={1.35}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-near={5}
            shadow-camera-far={95}
            shadow-camera-left={-18}
            shadow-camera-right={18}
            shadow-camera-top={18}
            shadow-camera-bottom={-18}
          />

          <IslandGrid onClearSelection={() => selectBuilding(null)} />

          {buildings.map((building) => (
            <BuildingMesh
              key={building.id}
              building={building}
              isSelected={building.id === selectedBuildingId}
              onSelect={selectBuilding}
              onCollectBubble={handleCollectBubble}
            />
          ))}
        </Canvas>
      </CanvasErrorBoundary>

      {/* Camera Zoom & Recenter Controls */}
      <div className="pointer-events-auto fixed right-4 bottom-28 z-30 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(64, z + 6))}
          className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-black bg-white/95 text-black shadow-[0_3px_0_#000000] hover:bg-amber-100"
          title="Zoom In"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(26, z - 6))}
          className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-black bg-white/95 text-black shadow-[0_3px_0_#000000] hover:bg-amber-100"
          title="Zoom Out"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(36);
            setResetSignal((n) => n + 1);
          }}
          className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-black bg-amber-400 text-black shadow-[0_3px_0_#000000] hover:bg-amber-300"
          title="Recenter Village"
        >
          <Compass className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
