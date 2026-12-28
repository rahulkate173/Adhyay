import React, { useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { GRID_SIZE } from '../../store/useVillageStore';

interface IslandGridProps {
  onClearSelection: () => void;
}

const HALF = GRID_SIZE / 2;

const BORDER_TREES: Array<[number, number, number]> = [
  [-11.3, -11.2, 1.25],
  [-11.4, -7.8, 1.05],
  [-11.2, -3.5, 1.15],
  [-11.3, 1.2, 1.0],
  [-11.2, 5.5, 1.2],
  [-11.3, 10.8, 1.1],
  [11.3, -11.0, 1.15],
  [11.2, -6.5, 1.25],
  [11.4, -2.0, 1.0],
  [11.3, 3.2, 1.2],
  [11.2, 7.5, 1.05],
  [11.3, 11.1, 1.18],
  [-7.5, -11.3, 1.1],
  [-3.2, -11.4, 0.95],
  [3.6, -11.3, 1.15],
  [7.8, -11.2, 1.05],
  [-7.8, 11.3, 1.12],
  [-3.5, 11.4, 0.98],
  [4.0, 11.3, 1.14],
  [8.2, 11.2, 1.02],
];

// Iconic CoC purple-crystal obsidian wall perimeter surrounding the central Town Hall & courtyard
const WALL_SEGMENTS: Array<[number, number, boolean]> = [
  // North wall (with center gap for gate at x = 0)
  [-4, -4, false],
  [-3, -4, false],
  [-2, -4, false],
  [2, -4, false],
  [3, -4, false],
  [4, -4, false],
  // South wall (gap at x = 0)
  [-4, 4, false],
  [-3, 4, false],
  [-2, 4, false],
  [2, 4, false],
  [3, 4, false],
  [4, 4, false],
  // West wall (gap at z = 0)
  [-4, -3, true],
  [-4, -2, true],
  [-4, 2, true],
  [-4, 3, true],
  // East wall (gap at z = 0)
  [4, -3, true],
  [4, -2, true],
  [4, 2, true],
  [4, 3, true],
];

function createGrassVillageTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cell = 1024 / GRID_SIZE;
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        const isEven = (gx + gz) % 2 === 0;
        ctx.fillStyle = isEven ? '#80cb2c' : '#6cb621';
        ctx.fillRect(gx * cell, gz * cell, cell + 0.5, cell + 0.5);

        // Subtle sunlit grass tuft accents
        if ((gx * 7 + gz * 13) % 11 === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.fillRect(gx * cell + 6, gz * cell + 6, 8, 4);
        }
      }
    }

    // Dirt / stone pathways connecting cardinal buildings
    ctx.fillStyle = '#c8b68e';
    ctx.fillRect(11.35 * cell, 3 * cell, 1.3 * cell, 18 * cell);
    ctx.fillRect(3 * cell, 11.35 * cell, 18 * cell, 1.3 * cell);

    // Central Town Hall stone courtyard plaza
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(8 * cell, 8 * cell, 8 * cell, 8 * cell);
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 4;
    ctx.strokeRect(8 * cell, 8 * cell, 8 * cell, 8 * cell);

    // Crisp subtle tile borders
    ctx.strokeStyle = 'rgba(30, 60, 10, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(1024, i * cell);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export const IslandGrid: React.FC<IslandGridProps> = ({ onClearSelection }) => {
  const [hoverTile, setHoverTile] = useState<[number, number] | null>(null);
  const villager1Ref = useRef<THREE.Group | null>(null);
  const villager2Ref = useRef<THREE.Group | null>(null);
  const cloudsRef = useRef<THREE.Group | null>(null);

  const grassTexture = useMemo(() => createGrassVillageTexture(), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (villager1Ref.current) {
      villager1Ref.current.position.x = Math.sin(t * 0.65) * 4.5;
      villager1Ref.current.position.z = 3.2;
      villager1Ref.current.position.y = Math.abs(Math.sin(t * 6)) * 0.08;
    }
    if (villager2Ref.current) {
      villager2Ref.current.position.x = -3.2;
      villager2Ref.current.position.z = Math.cos(t * 0.55) * 4.8;
      villager2Ref.current.position.y = Math.abs(Math.cos(t * 5.5)) * 0.08;
    }
    if (cloudsRef.current) {
      cloudsRef.current.position.x = Math.sin(t * 0.12) * 3.5;
    }
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    const gx = Math.floor(e.point.x + HALF);
    const gz = Math.floor(e.point.z + HALF);
    if (gx >= 0 && gx < GRID_SIZE && gz >= 0 && gz < GRID_SIZE) {
      setHoverTile([gx - HALF + 0.5, gz - HALF + 0.5]);
    } else {
      setHoverTile(null);
    }
  };

  return (
    <group>
      {/* Surrounding Sparkling Ocean Water */}
      <mesh position={[0, -1.65, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[140, 140]} />
        <meshStandardMaterial color="#0284c7" roughness={0.22} metalness={0.12} />
      </mesh>

      {/* Sandy / Rocky Coastal Shelf */}
      <mesh position={[0, -1.25, 0]} receiveShadow>
        <boxGeometry args={[GRID_SIZE + 3.2, 0.7, GRID_SIZE + 3.2]} />
        <meshStandardMaterial color="#d6b88d" roughness={0.9} />
      </mesh>

      {/* Cliff Skirt Base */}
      <mesh position={[0, -0.65, 0]} receiveShadow>
        <boxGeometry args={[GRID_SIZE + 1.4, 1.3, GRID_SIZE + 1.4]} />
        <meshStandardMaterial color="#78716c" roughness={0.92} />
      </mesh>

      {/* Grassy Rim Frame */}
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <boxGeometry args={[GRID_SIZE + 0.6, 0.22, GRID_SIZE + 0.6]} />
        <meshStandardMaterial color="#4d7c0f" roughness={0.85} />
      </mesh>

      {/* Single High-Res Procedural 24x24 Grass Village Plane (Fast 1-Draw-Call Rendering) */}
      <mesh
        position={[0, 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerMove={handlePointerMove}
        onPointerOut={() => setHoverTile(null)}
        onPointerDown={() => onClearSelection()}
      >
        <planeGeometry args={[GRID_SIZE, GRID_SIZE]} />
        <meshStandardMaterial map={grassTexture} roughness={0.88} />
      </mesh>

      {/* Hover Tile Highlight */}
      {hoverTile && (
        <mesh position={[hoverTile[0], 0.06, hoverTile[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.96, 0.96]} />
          <meshBasicMaterial color="#fef08a" transparent opacity={0.5} />
        </mesh>
      )}

      {/* Iconic CoC Purple-Crystal Obsidian Defensive Walls */}
      {WALL_SEGMENTS.map(([wx, wz, rotated], idx) => (
        <group
          key={`wall-${idx}`}
          position={[wx, 0, wz]}
          rotation={[0, rotated ? Math.PI / 2 : 0, 0]}
        >
          <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.95, 0.68, 0.44]} />
            <meshStandardMaterial color="#27272a" roughness={0.65} />
          </mesh>
          <mesh position={[-0.24, 0.78, 0]} castShadow>
            <coneGeometry args={[0.16, 0.32, 4]} />
            <meshStandardMaterial color="#9333ea" emissive="#7e22ce" emissiveIntensity={0.35} />
          </mesh>
          <mesh position={[0.24, 0.78, 0]} castShadow>
            <coneGeometry args={[0.16, 0.32, 4]} />
            <meshStandardMaterial color="#9333ea" emissive="#7e22ce" emissiveIntensity={0.35} />
          </mesh>
        </group>
      ))}

      {/* Corner Builder Huts */}
      {[
        [-9.2, -9.2],
        [9.2, 9.2],
      ].map(([hx, hz], idx) => (
        <group key={`hut-${idx}`} position={[hx, 0, hz]}>
          <mesh position={[0, 0.38, 0]} castShadow>
            <boxGeometry args={[1.05, 0.76, 1.05]} />
            <meshStandardMaterial color="#b45309" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.95, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.9, 0.58, 4]} />
            <meshStandardMaterial color="#d97706" roughness={0.65} />
          </mesh>
        </group>
      ))}

      {/* Perimeter Stylized Pine Forest */}
      {BORDER_TREES.map(([tx, tz, scale], idx) => (
        <group key={idx} position={[tx, 0, tz]} scale={scale}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.2, 0.7, 6]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.05, 0]} castShadow>
            <coneGeometry args={[0.64, 1.25, 6]} />
            <meshStandardMaterial color="#15803d" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.68, 0]} castShadow>
            <coneGeometry args={[0.46, 0.95, 6]} />
            <meshStandardMaterial color="#22c55e" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Animated Village Builders Patrolling Courtyard */}
      <group ref={villager1Ref} position={[0, 0, 3.2]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.18, 0.45, 8]} />
          <meshStandardMaterial color="#2563eb" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.62, 0]} castShadow>
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color="#fde68a" roughness={0.5} />
        </mesh>
      </group>

      <group ref={villager2Ref} position={[-3.2, 0, 0]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.18, 0.45, 8]} />
          <meshStandardMaterial color="#dc2626" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.62, 0]} castShadow>
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color="#fde68a" roughness={0.5} />
        </mesh>
      </group>

      {/* Soft High-Altitude Sunlit Clouds */}
      <group ref={cloudsRef} position={[-6, 9, -8]}>
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[1.4, 10, 10]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.45} roughness={1} />
        </mesh>
        <mesh position={[1.2, -0.2, 0.3]}>
          <sphereGeometry args={[1.1, 10, 10]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.45} roughness={1} />
        </mesh>
      </group>
    </group>
  );
};
