import React, { Component, useEffect, useRef, useState } from 'react';
import { MapControls, OrthographicCamera } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Compass, ZoomIn, ZoomOut } from 'lucide-react';
import * as THREE from 'three';
import type { MapControls as MapControlsImpl } from 'three-stdlib';
import { useVillageStore } from '../../store/useVillageStore';
import { playSfx } from '../../utils/audio';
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
        <div className="flex h-full w-full items-center justify-center bg-lime-700 p-6">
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
    camera.position.set(26, 21.2, 26);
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

  // Strict bounds so user never pans off into empty void beyond the forest
  useFrame(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    ctrl.target.x = Math.max(-7.5, Math.min(7.5, ctrl.target.x));
    ctrl.target.z = Math.max(-7.5, Math.min(7.5, ctrl.target.z));
    ctrl.target.y = 0;
  });

  return null;
};

export const VillageMapCanvas: React.FC = () => {
  const controlsRef = useRef<MapControlsImpl | null>(null);
  const [zoom, setZoom] = useState<number>(31);
  const [resetSignal, setResetSignal] = useState<number>(0);

  const buildings = useVillageStore((s) => s.buildings);
  const selectedBuildingId = useVillageStore((s) => s.selectedBuildingId);
  const selectBuilding = useVillageStore((s) => s.selectBuilding);
  const openModal = useVillageStore((s) => s.openModal);

  const handleSelectBuilding = (buildingId: string) => {
    playSfx('select');
    selectBuilding(buildingId);
  };

  const handleCollectBubble = (buildingId: string) => {
    playSfx('collect');
    selectBuilding(buildingId);
    openModal('COLLECT');
  };

  return (
    <div
      className="relative overflow-hidden bg-lime-700"
      style={{ width: '100vw', height: '100vh' }}
    >
      <CanvasErrorBoundary>
        <Canvas
          shadows="soft"
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: false }}
          style={{ width: '100%', height: '100%', display: 'block' }}
        >
          {/* Bright forest-edge backdrop so panning edges blend seamlessly */}
          <color attach="background" args={['#589e26']} />
          <fog attach="fog" args={['#6cb82e', 58, 125]} />

          <OrthographicCamera
            makeDefault
            position={[26, 21.2, 26]}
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
            maxZoom={64}
            screenSpacePanning={true}
            dampingFactor={0.08}
          />
          <CameraRig controlsRef={controlsRef} targetZoom={zoom} resetSignal={resetSignal} />

          {/* Warm Sunlit Daylight + Soft Grounded Shadows */}
          <ambientLight intensity={0.68} color="#fffbeb" />
          <hemisphereLight args={['#fef9c3', '#4d7c0f', 0.92]} />
          <directionalLight
            position={[22, 34, 18]}
            intensity={1.6}
            color="#fff7ed"
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.0004}
            shadow-camera-near={5}
            shadow-camera-far={95}
            shadow-camera-left={-22}
            shadow-camera-right={22}
            shadow-camera-top={22}
            shadow-camera-bottom={-22}
          />

          <IslandGrid onClearSelection={() => selectBuilding(null)} />

          {buildings.map((building) => (
            <BuildingMesh
              key={building.id}
              building={building}
              isSelected={building.id === selectedBuildingId}
              onSelect={handleSelectBuilding}
              onCollectBubble={handleCollectBubble}
            />
          ))}
        </Canvas>
      </CanvasErrorBoundary>

      {/* Camera Zoom & Recenter Controls */}
      <div className="pointer-events-auto fixed right-4 bottom-36 z-30 flex flex-col gap-1.5">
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
          onClick={() => setZoom((z) => Math.max(24, z - 6))}
          className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-black bg-white/95 text-black shadow-[0_3px_0_#000000] hover:bg-amber-100"
          title="Zoom Out"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(31);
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
