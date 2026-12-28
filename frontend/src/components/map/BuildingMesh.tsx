import React, { useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Lock } from 'lucide-react';
import * as THREE from 'three';
import type { VillageBuilding } from '../../types/game';
import { CollectBubble } from './CollectBubble';

interface BuildingMeshProps {
  building: VillageBuilding;
  isSelected: boolean;
  onSelect: (buildingId: string) => void;
  onCollectBubble: (buildingId: string) => void;
}

const HALF_GRID = 12;

export const BuildingMesh: React.FC<BuildingMeshProps> = ({
  building,
  isSelected,
  onSelect,
  onCollectBubble,
}) => {
  const [hovered, setHovered] = useState(false);
  const floatRef = useRef<THREE.Group | null>(null);
  const ringRef = useRef<THREE.Mesh | null>(null);
  const fogRef = useRef<THREE.Group | null>(null);

  const size = building.coord.size;
  const worldX = building.coord.x - HALF_GRID + size / 2;
  const worldZ = building.coord.z - HALF_GRID + size / 2;

  const isDueForCollect = useMemo(() => {
    if (building.level <= 0 || building.pendingCollectAmount <= 0) return false;
    return new Date(building.nextReviewAt).getTime() <= Date.now();
  }, [building.level, building.nextReviewAt, building.pendingCollectAmount]);

  // Material palette evolves cleanly across levels 0 (Ruins), 1 (Wood), 2 (Stone), 3 (Max Citadel)
  const palette = useMemo(() => {
    if (building.level === 0) {
      return { base: '#52525b', wall: '#71717a', roof: '#3f3f46', trim: '#a1a1aa' };
    }
    if (building.level === 1) {
      return { base: '#78350f', wall: '#b45309', roof: building.accentHex, trim: '#fde68a' };
    }
    if (building.level === 2) {
      return { base: '#334155', wall: '#64748b', roof: building.accentHex, trim: '#e2e8f0' };
    }
    return { base: '#1e1b4b', wall: '#312e81', roof: building.accentHex, trim: '#fbbf24' };
  }, [building.accentHex, building.level]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (floatRef.current) {
      floatRef.current.rotation.y = t * 0.9;
      floatRef.current.position.y = Math.sin(t * 2.2) * 0.08;
    }
    if (ringRef.current && isSelected) {
      const s = 1 + Math.sin(t * 4) * 0.04;
      ringRef.current.scale.set(s, s, 1);
    }
    if (fogRef.current && building.level === 0) {
      fogRef.current.position.y = 1.15 + Math.sin(t * 1.4) * 0.12;
      fogRef.current.rotation.y = t * 0.25;
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onSelect(building.id);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHovered(false);
    document.body.style.cursor = 'default';
  };

  const padWidth = size * 0.92;
  const bubbleHeight = building.type === 'TOWN_HALL' ? 3.5 : building.level >= 3 ? 3.2 : 2.7;

  return (
    <group
      position={[worldX, 0.04, worldZ]}
      onPointerDown={handlePointerDown}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Stone Building Pad */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[padWidth, 0.16, padWidth]} />
        <meshStandardMaterial color={building.level === 0 ? '#3f3f46' : '#a8a29e'} roughness={0.85} />
      </mesh>

      {/* Selection / Hover Ring */}
      {(isSelected || hovered) && (
        <mesh ref={ringRef} position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[size * 0.48, size * 0.58, 32]} />
          <meshBasicMaterial
            color={isSelected ? '#22c55e' : '#facc15'}
            transparent
            opacity={isSelected ? 0.95 : 0.72}
          />
        </mesh>
      )}

      {/* Level 0: Fog of War Ruins */}
      {building.level === 0 && (
        <>
          <mesh position={[-0.35, 0.35, 0.25]} castShadow>
            <boxGeometry args={[0.55, 0.55, 0.55]} />
            <meshStandardMaterial color={palette.wall} roughness={0.9} />
          </mesh>
          <mesh position={[0.35, 0.28, -0.25]} castShadow>
            <boxGeometry args={[0.6, 0.4, 0.5]} />
            <meshStandardMaterial color={palette.base} roughness={0.9} />
          </mesh>
          <group ref={fogRef} position={[0, 1.15, 0]}>
            <mesh position={[-0.35, 0, 0]}>
              <sphereGeometry args={[0.55, 10, 10]} />
              <meshStandardMaterial color="#f4f4f5" transparent opacity={0.78} roughness={1} />
            </mesh>
            <mesh position={[0.35, 0.1, 0.15]}>
              <sphereGeometry args={[0.48, 10, 10]} />
              <meshStandardMaterial color="#e4e4e7" transparent opacity={0.82} roughness={1} />
            </mesh>
            <mesh position={[0, 0.2, -0.25]}>
              <sphereGeometry args={[0.52, 10, 10]} />
              <meshStandardMaterial color="#fafafa" transparent opacity={0.76} roughness={1} />
            </mesh>
          </group>
          <Html position={[0, 1.85, 0]} center zIndexRange={[8, 0]}>
            <div className="pointer-events-none flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-900/90 px-2 py-0.5 text-[10px] font-extrabold text-zinc-200 shadow">
              <Lock className="h-2.5 w-2.5 text-amber-400" />
              Ch {building.chapterIndex} Fog
            </div>
          </Html>
        </>
      )}

      {/* Level >= 1: Clash of Clans Iconic Procedural Structures */}
      {building.level > 0 && (
        <>
          {building.landmarkStyle === 'TOWN_HALL' && (
            <group>
              {/* Stone Rampart & Timber Walls */}
              <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.35, 0.65, 2.15]} />
                <meshStandardMaterial color="#78716c" roughness={0.75} />
              </mesh>
              <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.0, 0.72, 1.82]} />
                <meshStandardMaterial color={palette.wall} roughness={0.58} />
              </mesh>
              {/* Iconic CoC Crimson Roof + Gold Crest Ridge */}
              <mesh position={[0, 1.82, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[1.68, 1.05, 4]} />
                <meshStandardMaterial color="#dc2626" roughness={0.42} />
              </mesh>
              <mesh position={[0, 2.35, 0]} castShadow>
                <boxGeometry args={[0.38, 0.28, 0.38]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.5} roughness={0.25} />
              </mesh>
              {/* Corner Turret */}
              <mesh position={[0.78, 1.2 + building.level * 0.22, -0.75]} castShadow>
                <cylinderGeometry args={[0.34, 0.4, 1.5 + building.level * 0.3, 8]} />
                <meshStandardMaterial color={palette.trim} metalness={0.35} roughness={0.35} />
              </mesh>
              {/* Studded Arched Doorway & Torches */}
              <mesh position={[0, 0.48, 1.09]}>
                <boxGeometry args={[0.58, 0.75, 0.08]} />
                <meshStandardMaterial color="#451a03" roughness={0.8} />
              </mesh>
              <mesh position={[-0.55, 0.72, 1.08]}>
                <sphereGeometry args={[0.1, 8, 8]} />
                <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={1} />
              </mesh>
              <mesh position={[0.55, 0.72, 1.08]}>
                <sphereGeometry args={[0.1, 8, 8]} />
                <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={1} />
              </mesh>
            </group>
          )}

          {building.landmarkStyle === 'CODE_SPIRE' && building.type !== 'BOSS_CITADEL' && (
            <group>
              {/* Gold/Emerald Mine & Code Vault */}
              <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
                <boxGeometry args={[size * 0.68, 0.9, size * 0.68]} />
                <meshStandardMaterial color={palette.base} roughness={0.5} />
              </mesh>
              <mesh position={[0, 1.3 + building.level * 0.2, 0]} castShadow>
                <boxGeometry args={[size * 0.46, 0.85 + building.level * 0.3, size * 0.46]} />
                <meshStandardMaterial color="#0f172a" roughness={0.35} />
              </mesh>
              {/* Glowing Terminal Screen & Gold Pile */}
              <mesh position={[0, 1.28, size * 0.24]}>
                <boxGeometry args={[size * 0.3, 0.52, 0.06]} />
                <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.85} />
              </mesh>
              <mesh position={[0.55, 0.35, 0.62]} castShadow>
                <coneGeometry args={[0.35, 0.42, 6]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.5} roughness={0.25} />
              </mesh>
              <group ref={floatRef} position={[0, 2.2 + building.level * 0.25, 0]}>
                <mesh>
                  <octahedronGeometry args={[0.32, 0]} />
                  <meshStandardMaterial color={palette.trim} emissive="#10b981" emissiveIntensity={0.55} />
                </mesh>
              </group>
            </group>
          )}

          {building.landmarkStyle === 'HABIT_FORGE' && (
            <group>
              {/* CoC Elixir Storage / Collector Dome */}
              <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.85, 0.94, 0.5, 10]} />
                <meshStandardMaterial color="#78716c" roughness={0.7} />
              </mesh>
              {/* Glowing Magenta Elixir Tank */}
              <mesh position={[0, 1.05, 0]} castShadow>
                <sphereGeometry args={[0.68, 16, 16]} />
                <meshStandardMaterial
                  color="#e879f9"
                  emissive="#c026d3"
                  emissiveIntensity={0.45}
                  transparent
                  opacity={0.92}
                  roughness={0.18}
                />
              </mesh>
              {/* Brass Top Cap & Ribs */}
              <mesh position={[0, 1.65, 0]} castShadow>
                <cylinderGeometry args={[0.25, 0.35, 0.25, 10]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.55} roughness={0.28} />
              </mesh>
              <group ref={floatRef} position={[0, 2.05 + building.level * 0.12, 0]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.36, 0.07, 8, 16]} />
                  <meshStandardMaterial color="#fbbf24" metalness={0.5} roughness={0.3} />
                </mesh>
              </group>
            </group>
          )}

          {building.landmarkStyle === 'OBSERVATORY' && (
            <group>
              <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.76, 0.9, 0.95, 12]} />
                <meshStandardMaterial color={palette.wall} roughness={0.55} />
              </mesh>
              <mesh position={[0, 1.08, 0]} castShadow>
                <sphereGeometry args={[0.74, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#2563eb" metalness={0.3} roughness={0.32} />
              </mesh>
              <mesh position={[0.34, 1.48, 0.34]} rotation={[0.6, 0.4, -0.5]} castShadow>
                <cylinderGeometry args={[0.11, 0.15, 0.92, 10]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.6} roughness={0.25} />
              </mesh>
              <group ref={floatRef} position={[0, 2.05 + building.level * 0.2, 0]}>
                <mesh position={[0.5, 0, 0]}>
                  <sphereGeometry args={[0.16, 10, 10]} />
                  <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.85} />
                </mesh>
              </group>
            </group>
          )}

          {(building.landmarkStyle === 'PHILOSOPHY_TEMPLE' || building.landmarkStyle === 'ARCHIVE_KEEP') &&
            building.type !== 'BOSS_CITADEL' && (
              <group>
                <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
                  <boxGeometry args={[size * 0.65, 0.9, size * 0.65]} />
                  <meshStandardMaterial color={palette.wall} roughness={0.6} />
                </mesh>
                <mesh position={[0, 1.38 + building.level * 0.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                  <coneGeometry args={[size * 0.54, 0.9, 4]} />
                  <meshStandardMaterial color={palette.roof} roughness={0.4} />
                </mesh>
                <group ref={floatRef} position={[0, 2.0 + building.level * 0.2, 0]}>
                  <mesh>
                    <boxGeometry args={[0.36, 0.48, 0.12]} />
                    <meshStandardMaterial color={palette.trim} emissive={building.accentHex} emissiveIntensity={0.4} />
                  </mesh>
                </group>
              </group>
            )}

          {/* Demon Boss Citadel */}
          {building.type === 'BOSS_CITADEL' && (
            <group>
              <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.1, 1.05, 2.1]} />
                <meshStandardMaterial color="#18181b" roughness={0.5} />
              </mesh>
              {/* Crimson Lava Ring */}
              <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1.15, 1.35, 24]} />
                <meshBasicMaterial color="#dc2626" transparent opacity={0.8} />
              </mesh>
              {/* Twin Demon Horns */}
              <mesh position={[-0.65, 1.6, 0]} rotation={[0, 0, 0.25]} castShadow>
                <coneGeometry args={[0.28, 1.15, 6]} />
                <meshStandardMaterial color="#b91c1c" emissive="#991b1b" emissiveIntensity={0.45} />
              </mesh>
              <mesh position={[0.65, 1.6, 0]} rotation={[0, 0, -0.25]} castShadow>
                <coneGeometry args={[0.28, 1.15, 6]} />
                <meshStandardMaterial color="#b91c1c" emissive="#991b1b" emissiveIntensity={0.45} />
              </mesh>
              {/* Glowing Demon Eyes */}
              <mesh position={[-0.36, 0.78, 1.06]}>
                <sphereGeometry args={[0.13, 8, 8]} />
                <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1} />
              </mesh>
              <mesh position={[0.36, 0.78, 1.06]}>
                <sphereGeometry args={[0.13, 8, 8]} />
                <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1} />
              </mesh>
              <group ref={floatRef} position={[0, 2.45, 0]}>
                <mesh>
                  <octahedronGeometry args={[0.38, 0]} />
                  <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.85} />
                </mesh>
              </group>
            </group>
          )}

          {/* Compact Name & Level Pill on Hover or Selection */}
          {(isSelected || hovered) && (
            <Html position={[0, bubbleHeight + (isDueForCollect ? 1.15 : 0.65), 0]} center zIndexRange={[9, 0]}>
              <div className="pointer-events-none whitespace-nowrap rounded-xl border-2 border-black bg-white/95 px-2.5 py-1 text-center shadow-[0_3px_0_#000000]">
                <p className="text-[10px] font-black text-black leading-tight">{building.name}</p>
                <p className="text-[9px] font-extrabold text-orange-600">
                  Lv {building.level} · {'★'.repeat(building.starsEarned)}
                  {'☆'.repeat(3 - building.starsEarned)}
                </p>
              </div>
            </Html>
          )}

          {/* Floating Spaced-Repetition Collect Bubble */}
          {isDueForCollect && (
            <CollectBubble
              buildingId={building.id}
              amount={building.pendingCollectAmount}
              heightOffset={bubbleHeight}
              variant={building.type === 'FLASHCARD_COLLECTOR' ? 'ELIXIR' : 'GOLD'}
              onCollect={onCollectBubble}
            />
          )}
        </>
      )}
    </group>
  );
};
