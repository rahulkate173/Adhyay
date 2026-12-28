import React, { useMemo, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { GRID_SIZE } from '../../store/useVillageStore';

interface IslandGridProps {
  onClearSelection: () => void;
}

const HALF = GRID_SIZE / 2;

const BORDER_TREES: Array<[number, number, number]> = [
  [-11.2, -11.2, 1.1],
  [-11.2, -5.5, 0.9],
  [-11.2, 4.5, 1.05],
  [-11.2, 10.8, 0.95],
  [11.2, -11.0, 1.0],
  [11.2, -3.5, 1.15],
  [11.2, 6.5, 0.9],
  [11.2, 11.1, 1.05],
  [-4.5, -11.3, 0.95],
  [4.8, -11.3, 1.05],
  [-5.2, 11.3, 1.0],
  [5.2, 11.3, 0.92],
];

export const IslandGrid: React.FC<IslandGridProps> = ({ onClearSelection }) => {
  const [hoverTile, setHoverTile] = useState<[number, number] | null>(null);

  const checkerboardTiles = useMemo(() => {
    const list: Array<{ x: number; z: number; light: boolean }> = [];
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        list.push({
          x: gx - HALF + 0.5,
          z: gz - HALF + 0.5,
          light: (gx + gz) % 2 === 0,
        });
      }
    }
    return list;
  }, []);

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
      {/* Surrounding Stylized Ocean Water */}
      <mesh position={[0, -1.55, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#0284c7" roughness={0.25} metalness={0.1} />
      </mesh>

      {/* Cliff Skirt Base */}
      <mesh position={[0, -0.9, 0]} receiveShadow>
        <boxGeometry args={[GRID_SIZE + 1.4, 1.6, GRID_SIZE + 1.4]} />
        <meshStandardMaterial color="#78716c" roughness={0.92} />
      </mesh>

      {/* Grassy Rim Frame */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <boxGeometry args={[GRID_SIZE + 0.6, 0.25, GRID_SIZE + 0.6]} />
        <meshStandardMaterial color="#4d7c0f" roughness={0.85} />
      </mesh>

      {/* Interactive 24x24 Tile Grid */}
      <group
        onPointerMove={handlePointerMove}
        onPointerOut={() => setHoverTile(null)}
        onPointerDown={() => onClearSelection()}
      >
        {checkerboardTiles.map((tile) => (
          <mesh
            key={`${tile.x}:${tile.z}`}
            position={[tile.x, 0.01, tile.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[0.97, 0.97]} />
            <meshStandardMaterial
              color={tile.light ? '#84cc16' : '#65a30d'}
              roughness={0.9}
            />
          </mesh>
        ))}
      </group>

      {/* Subtle Village Center Paving Stones */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[7.2, 7.2]} />
        <meshStandardMaterial color="#d6d3d1" roughness={0.85} />
      </mesh>

      {/* Hover Tile Highlight */}
      {hoverTile && (
        <mesh position={[hoverTile[0], 0.03, hoverTile[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.96, 0.96]} />
          <meshBasicMaterial color="#fef08a" transparent opacity={0.48} />
        </mesh>
      )}

      {/* Perimeter Stylized Pine Trees */}
      {BORDER_TREES.map(([tx, tz, scale], idx) => (
        <group key={idx} position={[tx, 0, tz]} scale={scale}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.2, 0.7, 6]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.05, 0]} castShadow>
            <coneGeometry args={[0.62, 1.25, 6]} />
            <meshStandardMaterial color="#15803d" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.65, 0]} castShadow>
            <coneGeometry args={[0.45, 0.95, 6]} />
            <meshStandardMaterial color="#16a34a" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
