import React, { useRef } from 'react';
import { MapControls, OrthographicCamera } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import type { MapControls as MapControlsImpl } from 'three-stdlib';
import { useVillageStore } from '../../store/useVillageStore';
import { BuildingMesh } from './BuildingMesh';
import { IslandGrid } from './IslandGrid';

// Clamps pan target so user stays over the 24x24 island
const PanBoundsGuard: React.FC<{ controlsRef: React.RefObject<MapControlsImpl | null> }> = ({ controlsRef }) => {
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
  const buildings = useVillageStore((s) => s.buildings);
  const selectedBuildingId = useVillageStore((s) => s.selectedBuildingId);
  const selectBuilding = useVillageStore((s) => s.selectBuilding);
  const openModal = useVillageStore((s) => s.openModal);

  const handleCollectBubble = (buildingId: string) => {
    selectBuilding(buildingId);
    openModal('COLLECT');
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-sky-500">
      <Canvas shadows dpr={[1, 2]}>
        <color attach="background" args={['#38bdf8']} />
        <fog attach="fog" args={['#38bdf8', 58, 125]} />

        {/* Locked true isometric angle (~35.264 deg pitch, 45 deg yaw) */}
        <OrthographicCamera
          makeDefault
          position={[28, 22.86, 28]}
          zoom={36}
          near={0.1}
          far={200}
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
        <PanBoundsGuard controlsRef={controlsRef} />

        {/* Warm daylight + soft grass bounce */}
        <hemisphereLight args={['#ffffff', '#84cc16', 0.95]} />
        <directionalLight
          position={[22, 34, 14]}
          intensity={1.35}
          castShadow
          shadow-mapSize={[2048, 2048]}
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
    </div>
  );
};
