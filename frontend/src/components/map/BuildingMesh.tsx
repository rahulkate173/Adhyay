import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Hammer, Lock } from 'lucide-react';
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

function getShortLabel(b: VillageBuilding): string {
  if (b.type === 'TOWN_HALL') return 'Town Hall';
  if (b.type === 'BOSS_CITADEL') return 'Demon Interview';
  if (b.type === 'FLASHCARD_COLLECTOR') return 'Elixir Recall';
  if (b.bookTitle === 'Think Python') return 'Think Python';
  return b.bookTitle;
}

export const BuildingMesh: React.FC<BuildingMeshProps> = ({
  building,
  isSelected,
  onSelect,
  onCollectBubble,
}) => {
  const [hovered, setHovered] = useState(false);
  const rootGroupRef = useRef<THREE.Group | null>(null);
  const floatRef = useRef<THREE.Group | null>(null);
  const ringRef = useRef<THREE.Mesh | null>(null);
  const cueRingRef = useRef<THREE.Mesh | null>(null);
  const fogRef = useRef<THREE.Group | null>(null);
  const infernoOrbRef = useRef<THREE.Mesh | null>(null);
  const scaffoldRef = useRef<THREE.Group | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const isConstructing = Boolean(building.constructingUntil && building.constructingUntil > nowMs);

  useEffect(() => {
    if (!building.constructingUntil || building.constructingUntil <= Date.now()) return;
    setNowMs(Date.now());
    const rem = Math.max(50, building.constructingUntil - Date.now() + 60);
    const id = window.setTimeout(() => setNowMs(Date.now()), rem);
    return () => window.clearTimeout(id);
  }, [building.constructingUntil]);

  const size = building.coord.size;
  const worldX = building.coord.x - HALF_GRID + size / 2;
  const worldZ = building.coord.z - HALF_GRID + size / 2;

  const isDueForCollect = useMemo(() => {
    if (building.level <= 0 || building.pendingCollectAmount <= 0) return false;
    return new Date(building.nextReviewAt).getTime() <= Date.now();
  }, [building.level, building.nextReviewAt, building.pendingCollectAmount]);

  const isFirstActionCue = !isSelected && building.id === 'tp-ch1-fort';

  // Rich non-black slate-blue, warm stone, metallic gold & icy cyan palette
  const palette = useMemo(() => {
    if (building.level === 0) {
      return { base: '#475569', wall: '#64748b', roof: '#334155', trim: '#94a3b8' };
    }
    if (building.level === 1) {
      return { base: '#2c3e50', wall: '#3b4d63', roof: '#06b6d4', trim: '#f59e0b' };
    }
    if (building.level === 2) {
      return { base: '#1e293b', wall: '#334155', roof: '#22d3ee', trim: '#fbbf24' };
    }
    return { base: '#1e293b', wall: '#2c3e50', roof: '#38bdf8', trim: '#fbbf24' };
  }, [building.level]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (rootGroupRef.current) {
      const targetScale = hovered || isSelected ? 1.04 : 1.0;
      const cur = rootGroupRef.current.scale.x;
      const next = THREE.MathUtils.lerp(cur, targetScale, 0.16);
      rootGroupRef.current.scale.setScalar(next);
    }
    if (floatRef.current) {
      floatRef.current.rotation.y = t * 0.95;
      floatRef.current.position.y = Math.sin(t * 2.2) * 0.08;
    }
    if (ringRef.current && isSelected) {
      const s = 1 + Math.sin(t * 4) * 0.04;
      ringRef.current.scale.set(s, s, 1);
    }
    if (cueRingRef.current && isFirstActionCue) {
      const s = 1 + Math.sin(t * 2.8) * 0.08;
      cueRingRef.current.scale.set(s, s, 1);
    }
    if (fogRef.current && building.level === 0) {
      fogRef.current.position.y = 1.2 + Math.sin(t * 1.4) * 0.1;
      fogRef.current.rotation.y = t * 0.35;
    }
    if (infernoOrbRef.current) {
      const pulse = 1 + Math.sin(t * 5) * 0.12;
      infernoOrbRef.current.scale.setScalar(pulse);
    }
    if (scaffoldRef.current && isConstructing) {
      scaffoldRef.current.position.y = Math.abs(Math.sin(t * 14)) * 0.25;
      scaffoldRef.current.rotation.y = t * 2.5;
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

  const padWidth = size * 0.9;
  const bubbleHeight = building.type === 'TOWN_HALL' ? 3.55 : building.level >= 3 ? 3.25 : 2.75;

  return (
    <group
      ref={rootGroupRef}
      position={[worldX, 0.02, worldZ]}
      onPointerDown={handlePointerDown}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Natural Dirt Sub-Base + Chamfered Stone Foundation Pad */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[padWidth + 0.3, 0.06, padWidth + 0.3]} />
        <meshStandardMaterial color="#857456" roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.1, 0]} receiveShadow castShadow>
        <boxGeometry args={[padWidth, 0.14, padWidth]} />
        <meshStandardMaterial color={building.level === 0 ? '#64748b' : '#94a3b8'} roughness={0.82} />
      </mesh>

      {/* Selection / Hover Glow Ring */}
      {(isSelected || hovered) && (
        <mesh ref={ringRef} position={[0, 0.19, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[size * 0.49, size * 0.59, 32]} />
          <meshBasicMaterial
            color={isSelected ? '#22c55e' : '#fde047'}
            transparent
            opacity={isSelected ? 0.95 : 0.78}
          />
        </mesh>
      )}

      {/* Subtle First-Action Cue Ring on Primary Book Spire */}
      {isFirstActionCue && !hovered && (
        <mesh ref={cueRingRef} position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[size * 0.46, size * 0.53, 32]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.62} />
        </mesh>
      )}

      {/* Level 0: Stylized Swirling Mist Cluster & Glossy Lock Badge */}
      {building.level === 0 && (
        <>
          <mesh position={[-0.32, 0.36, 0.22]} castShadow receiveShadow>
            <boxGeometry args={[0.56, 0.48, 0.56]} />
            <meshStandardMaterial color={palette.wall} roughness={0.85} />
          </mesh>
          <mesh position={[0.34, 0.3, -0.22]} castShadow receiveShadow>
            <boxGeometry args={[0.62, 0.38, 0.52]} />
            <meshStandardMaterial color={palette.base} roughness={0.85} />
          </mesh>
          <group ref={fogRef} position={[0, 1.2, 0]}>
            <mesh position={[-0.42, 0, 0.1]}>
              <sphereGeometry args={[0.5, 12, 12]} />
              <meshStandardMaterial color="#f8fafc" transparent opacity={0.78} roughness={0.95} />
            </mesh>
            <mesh position={[0.42, 0.08, -0.08]}>
              <sphereGeometry args={[0.46, 12, 12]} />
              <meshStandardMaterial color="#e2e8f0" transparent opacity={0.82} roughness={0.95} />
            </mesh>
            <mesh position={[0, 0.24, 0.28]}>
              <sphereGeometry args={[0.42, 12, 12]} />
              <meshStandardMaterial color="#ffffff" transparent opacity={0.76} roughness={0.95} />
            </mesh>
            <mesh position={[0.05, 0.16, -0.32]}>
              <sphereGeometry args={[0.44, 12, 12]} />
              <meshStandardMaterial color="#f1f5f9" transparent opacity={0.78} roughness={0.95} />
            </mesh>
          </group>
          <Html position={[0, 1.92, 0]} center zIndexRange={[8, 0]}>
            <div className="coc-bevel pointer-events-none flex items-center gap-1 rounded-full bg-gradient-to-b from-slate-700 to-slate-900 px-2.5 py-0.5">
              <Lock className="h-3 w-3 text-amber-300" />
              <span className="coc-text-sm text-[10px]">Ch {building.chapterIndex} Locked</span>
            </div>
          </Html>
        </>
      )}

      {/* Level >= 1: Detailed Slate-Blue, Gold & Cyan Multi-Part Structures */}
      {building.level > 0 && (
        <>
          {/* 1. TOWN HALL */}
          {building.landmarkStyle === 'TOWN_HALL' && (
            <group>
              <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.35, 0.65, 2.25]} />
                <meshStandardMaterial color={palette.base} roughness={0.52} />
              </mesh>
              <mesh position={[0, 1.06, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.95, 0.72, 1.88]} />
                <meshStandardMaterial color={palette.wall} roughness={0.48} />
              </mesh>
              {[
                [-0.95, -0.92],
                [0.95, -0.92],
                [-0.95, 0.92],
                [0.95, 0.92],
              ].map(([px, pz], idx) => (
                <mesh key={idx} position={[px, 0.95, pz]} castShadow receiveShadow>
                  <boxGeometry args={[0.24, 1.45, 0.24]} />
                  <meshStandardMaterial color={palette.trim} metalness={0.5} roughness={0.28} />
                </mesh>
              ))}
              <mesh position={[0, 1.72, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
                <coneGeometry args={[1.65, 0.92, 4]} />
                <meshStandardMaterial
                  color="#0891b2"
                  emissive="#06b6d4"
                  emissiveIntensity={0.28}
                  roughness={0.28}
                />
              </mesh>
              <mesh position={[0, 2.25, 0]} castShadow>
                <boxGeometry args={[0.45, 0.26, 0.45]} />
                <meshStandardMaterial color="#f59e0b" metalness={0.55} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.52, 1.15]} castShadow receiveShadow>
                <boxGeometry args={[0.78, 0.84, 0.14]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.55} />
              </mesh>
              <mesh position={[0, 0.45, 1.22]}>
                <boxGeometry args={[0.46, 0.65, 0.06]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.75} />
              </mesh>
            </group>
          )}

          {/* 2. CODE SPIRE (Eagle Artillery / Code Tower) */}
          {building.landmarkStyle === 'CODE_SPIRE' && building.type !== 'BOSS_CITADEL' && (
            <group>
              <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
                <boxGeometry args={[size * 0.72, 0.56, size * 0.72]} />
                <meshStandardMaterial color={palette.base} roughness={0.52} />
              </mesh>
              <mesh position={[-0.72, 0.94, 0]} rotation={[0, 0, 0.35]} castShadow receiveShadow>
                <boxGeometry args={[0.22, 0.82, 0.72]} />
                <meshStandardMaterial color="#f59e0b" metalness={0.52} roughness={0.28} />
              </mesh>
              <mesh position={[0.72, 0.94, 0]} rotation={[0, 0, -0.35]} castShadow receiveShadow>
                <boxGeometry args={[0.22, 0.82, 0.72]} />
                <meshStandardMaterial color="#f59e0b" metalness={0.52} roughness={0.28} />
              </mesh>
              <mesh position={[0, 1.14, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.45, 0.56, 1.1 + building.level * 0.2, 8]} />
                <meshStandardMaterial color="#3b4d63" roughness={0.42} />
              </mesh>
              <mesh position={[0, 1.06, 0.48]}>
                <boxGeometry args={[0.56, 0.48, 0.08]} />
                <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.75} />
              </mesh>
              <group ref={floatRef} position={[0, 2.08 + building.level * 0.18, 0]}>
                <mesh castShadow>
                  <octahedronGeometry args={[0.32, 0]} />
                  <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.65} />
                </mesh>
              </group>
            </group>
          )}

          {/* 3. ELIXIR STORAGE / HABIT FORGE */}
          {building.landmarkStyle === 'HABIT_FORGE' && (
            <group>
              <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.88, 0.95, 0.38, 12]} />
                <meshStandardMaterial color={palette.base} roughness={0.55} />
              </mesh>
              {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, idx) => (
                <mesh key={idx} position={[Math.cos(ang) * 0.72, 0.94, Math.sin(ang) * 0.72]} castShadow receiveShadow>
                  <boxGeometry args={[0.16, 1.1, 0.16]} />
                  <meshStandardMaterial color="#f59e0b" metalness={0.5} roughness={0.28} />
                </mesh>
              ))}
              <mesh position={[0, 1.04, 0]}>
                <sphereGeometry args={[0.7, 18, 18]} />
                <meshStandardMaterial
                  color="#f0abfc"
                  emissive="#d946ef"
                  emissiveIntensity={0.3}
                  transparent
                  opacity={0.45}
                  roughness={0.14}
                />
              </mesh>
              <mesh position={[0, 0.96, 0]} castShadow>
                <sphereGeometry args={[0.56, 16, 16]} />
                <meshStandardMaterial
                  color="#e879f9"
                  emissive="#c026d3"
                  emissiveIntensity={0.78}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[0, 1.72, 0]} castShadow>
                <cylinderGeometry args={[0.24, 0.34, 0.22, 10]} />
                <meshStandardMaterial color="#3b4d63" roughness={0.45} />
              </mesh>
            </group>
          )}

          {/* 4. OBSERVATORY / WIZARD TOWER */}
          {building.landmarkStyle === 'OBSERVATORY' && (
            <group>
              <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.78, 0.92, 0.85, 10]} />
                <meshStandardMaterial color="#334155" roughness={0.52} />
              </mesh>
              <mesh position={[0, 1.08, 0]} castShadow receiveShadow>
                <sphereGeometry args={[0.72, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#0284c7" metalness={0.3} roughness={0.32} />
              </mesh>
              <mesh position={[0.34, 1.48, 0.34]} rotation={[0.6, 0.4, -0.5]} castShadow>
                <cylinderGeometry args={[0.11, 0.15, 0.92, 10]} />
                <meshStandardMaterial color="#f59e0b" metalness={0.55} roughness={0.28} />
              </mesh>
              <group ref={floatRef} position={[0, 2.05 + building.level * 0.2, 0]}>
                <mesh position={[0.48, 0, 0]} castShadow>
                  <sphereGeometry args={[0.17, 10, 10]} />
                  <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.8} />
                </mesh>
              </group>
            </group>
          )}

          {/* 5. ARCHIVE KEEP / PHILOSOPHY TEMPLE */}
          {(building.landmarkStyle === 'PHILOSOPHY_TEMPLE' || building.landmarkStyle === 'ARCHIVE_KEEP') &&
            building.type !== 'BOSS_CITADEL' && (
              <group>
                <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
                  <boxGeometry args={[size * 0.68, 0.88, size * 0.68]} />
                  <meshStandardMaterial color="#334155" roughness={0.5} />
                </mesh>
                <mesh position={[0, 1.32 + building.level * 0.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                  <coneGeometry args={[size * 0.54, 0.88, 4]} />
                  <meshStandardMaterial color="#0891b2" emissive="#06b6d4" emissiveIntensity={0.3} />
                </mesh>
                <group ref={floatRef} position={[0, 1.98 + building.level * 0.2, 0]}>
                  <mesh castShadow>
                    <boxGeometry args={[0.36, 0.48, 0.12]} />
                    <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.45} />
                  </mesh>
                </group>
              </group>
            )}

          {/* 6. DEMON BOSS CITADEL (Inferno Tower with Slate-Iron Struts + Lava Core) */}
          {building.type === 'BOSS_CITADEL' && (
            <group>
              <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.1, 0.56, 2.1]} />
                <meshStandardMaterial color="#2c3e50" roughness={0.52} />
              </mesh>
              <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1.1, 1.32, 24]} />
                <meshBasicMaterial color="#ea580c" transparent opacity={0.85} />
              </mesh>
              {[
                [-0.55, -0.55],
                [0.55, -0.55],
                [-0.55, 0.55],
                [0.55, 0.55],
              ].map(([px, pz], idx) => (
                <mesh key={idx} position={[px, 1.25, pz]} rotation={[pz * -0.15, 0, px * 0.15]} castShadow>
                  <boxGeometry args={[0.2, 1.75, 0.2]} />
                  <meshStandardMaterial color="#475569" roughness={0.45} />
                </mesh>
              ))}
              <mesh position={[-0.78, 1.55, 0]} rotation={[0, 0, 0.3]} castShadow>
                <coneGeometry args={[0.22, 0.9, 6]} />
                <meshStandardMaterial color="#dc2626" emissive="#b91c1c" emissiveIntensity={0.45} />
              </mesh>
              <mesh position={[0.78, 1.55, 0]} rotation={[0, 0, -0.3]} castShadow>
                <coneGeometry args={[0.22, 0.9, 6]} />
                <meshStandardMaterial color="#dc2626" emissive="#b91c1c" emissiveIntensity={0.45} />
              </mesh>
              <mesh ref={infernoOrbRef} position={[0, 2.1, 0]} castShadow>
                <sphereGeometry args={[0.42, 14, 14]} />
                <meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={1.2} />
              </mesh>
            </group>
          )}

          {/* Always-Visible Compact Identity Tag at Front Base */}
          <Html position={[0, 0.24, size * 0.45]} center zIndexRange={[7, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded-lg border border-black/80 bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-black text-white shadow">
              {getShortLabel(building)}
            </div>
          </Html>

          {/* Visible Level Evolution Accents: Lv 2 adds Golden Battlement Rim; Lv 3 adds Spinning Crown Ring */}
          {building.level >= 2 && (
            <mesh position={[0, 1.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[size * 0.34, 0.06, 8, 24]} />
              <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.35} metalness={0.6} />
            </mesh>
          )}
          {building.level >= 3 && (
            <group ref={floatRef} position={[0, 2.55, 0]}>
              <mesh rotation={[Math.PI / 3, 0, 0]}>
                <torusGeometry args={[0.58, 0.07, 8, 24]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.85} />
              </mesh>
            </group>
          )}

          {/* 2-Second Construction Scaffolding + Sparkle Burst */}
          {isConstructing && (
            <group ref={scaffoldRef}>
              {[
                [-0.85, -0.85],
                [0.85, -0.85],
                [-0.85, 0.85],
                [0.85, 0.85],
              ].map(([sx, sz], idx) => (
                <mesh key={`scaf-${idx}`} position={[sx, 1.0, sz]} castShadow>
                  <boxGeometry args={[0.1, 2.0, 0.1]} />
                  <meshStandardMaterial color="#b45309" roughness={0.8} />
                </mesh>
              ))}
              <Html position={[0, 2.6, 0]} center zIndexRange={[11, 0]}>
                <div className="coc-bevel flex items-center gap-1 rounded-full bg-amber-300 px-2.5 py-0.5">
                  <Hammer className="h-3 w-3 text-amber-950 animate-bounce" />
                  <span className="coc-text-sm text-[10px]">Building...</span>
                </div>
              </Html>
            </group>
          )}

          {/* Rich Nameplate + Star Rating on Hover or Selection */}
          {(isSelected || hovered) && (
            <Html position={[0, bubbleHeight + (isDueForCollect ? 1.2 : 0.7), 0]} center zIndexRange={[9, 0]}>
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
