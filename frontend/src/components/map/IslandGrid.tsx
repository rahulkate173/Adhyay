import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { GRID_SIZE } from '../../store/useVillageStore';

interface IslandGridProps {
  onClearSelection: () => void;
}

const HALF = GRID_SIZE / 2;

interface WallUnit {
  x: number;
  z: number;
  rotY: number;
  isCorner: boolean;
}

interface TreeSpec {
  x: number;
  z: number;
  scale: number;
  shade: string;
}

function buildDiamondWallGrid(): WallUnit[] {
  const units: WallUnit[] = [];
  const seen = new Set<string>();

  const addUnit = (x: number, z: number, rotY: number, isCorner = false) => {
    const key = `${x.toFixed(1)}:${z.toFixed(1)}`;
    if (seen.has(key)) return;
    seen.add(key);
    units.push({ x, z, rotY, isCorner });
  };

  // Outer perimeter walls (segmented diamond compartments)
  for (let i = -8; i <= 7; i++) {
    addUnit(i + 0.5, -8.5, 0, i === -8 || i === 7);
    addUnit(i + 0.5, 7.5, 0, i === -8 || i === 7);
    addUnit(-8.5, i + 0.5, Math.PI / 2, i === -8 || i === 7);
    addUnit(7.5, i + 0.5, Math.PI / 2, i === -8 || i === 7);
  }

  // Inner compartment dividers
  for (let i = -8; i <= 7; i++) {
    if (i !== -1 && i !== 4) {
      addUnit(-3.0, i + 0.5, Math.PI / 2, i === -4 || i === 2);
      addUnit(2.0, i + 0.5, Math.PI / 2, i === -4 || i === 2);
    }
    if (i !== -6 && i !== 4) {
      addUnit(i + 0.5, -3.5, 0, i === -3 || i === 2);
      addUnit(i + 0.5, 2.0, 0, i === -3 || i === 2);
    }
  }

  return units;
}

function buildForestBorder(): TreeSpec[] {
  const trees: TreeSpec[] = [];
  const shades = ['#2e7d32', '#4caf50', '#66bb6a', '#388e3c'];

  const ring = (min: number, max: number, step: number, jitterSeed: number) => {
    let idx = 0;
    const pushIfBorder = (gx: number, gz: number) => {
      const pseudo = Math.abs(Math.sin((gx * 12.9898 + gz * 78.233 + jitterSeed) * 43758.5453));
      const jx = (pseudo - 0.5) * 0.72;
      const jz = ((pseudo * 7) % 1 - 0.5) * 0.72;
      const scale = 0.85 + (pseudo % 0.42);
      trees.push({
        x: gx + jx,
        z: gz + jz,
        scale,
        shade: shades[idx % shades.length],
      });
      idx++;
    };

    for (let x = min; x <= max; x += step) {
      pushIfBorder(x, min);
      pushIfBorder(x, max);
    }
    for (let z = min + step; z <= max - step; z += step) {
      pushIfBorder(min, z);
      pushIfBorder(max, z);
    }
  };

  ring(-13.2, 13.2, 2.25, 1);
  ring(-15.5, 15.5, 2.15, 2);
  ring(-18.0, 18.0, 2.35, 3);
  ring(-20.8, 20.8, 2.55, 4);

  return trees;
}

function createOrganicTurfTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Soft, warm organic sunlit grass base (low-contrast natural turf)
    ctx.fillStyle = '#7ac037';
    ctx.fillRect(0, 0, 1024, 1024);

    const tiles = 36;
    const cell = 1024 / tiles;
    for (let gx = 0; gx < tiles; gx++) {
      for (let gz = 0; gz < tiles; gz++) {
        const isEven = (gx + gz) % 2 === 0;
        ctx.fillStyle = isEven ? 'rgba(138, 208, 68, 0.35)' : 'rgba(104, 174, 42, 0.25)';
        ctx.fillRect(gx * cell, gz * cell, cell + 0.5, cell + 0.5);

        const hash = Math.abs(Math.sin(gx * 17.3 + gz * 31.7));
        if (hash > 0.78) {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.12)';
          ctx.beginPath();
          ctx.arc(gx * cell + 12, gz * cell + 12, 4, 0, Math.PI * 2);
          ctx.fill();
        } else if (hash < 0.16) {
          ctx.fillStyle = 'rgba(46, 125, 50, 0.15)';
          ctx.beginPath();
          ctx.arc(gx * cell + 16, gz * cell + 14, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Very subtle grid lines inside 24x24 build zone
    const padOffset = (tiles - GRID_SIZE) / 2;
    ctx.strokeStyle = 'rgba(25, 70, 15, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      const p = (padOffset + i) * cell;
      ctx.beginPath();
      ctx.moveTo(p, padOffset * cell);
      ctx.lineTo(p, (padOffset + GRID_SIZE) * cell);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(padOffset * cell, p);
      ctx.lineTo((padOffset + GRID_SIZE) * cell, p);
      ctx.stroke();
    }

    // Soft dirt perimeter path
    ctx.strokeStyle = 'rgba(176, 146, 98, 0.36)';
    ctx.lineWidth = cell * 0.85;
    ctx.strokeRect((padOffset + 1.5) * cell, (padOffset + 1.5) * cell, 21 * cell, 21 * cell);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const DECOR_ROCKS: Array<[number, number, number]> = [
  [-11.2, -9.8, 0.55],
  [-10.4, -10.8, 0.42],
  [10.8, -10.2, 0.6],
  [10.5, 10.6, 0.52],
  [-10.8, 10.4, 0.48],
  [11.4, -1.5, 0.44],
];

const CAMPFIRES: Array<[number, number]> = [
  [-0.5, -10.5],
  [-0.5, 10.2],
];

const BUILDER_HUTS: Array<[number, number]> = [
  [-10.3, -2.5],
  [9.8, 4.5],
  [-10.2, 7.8],
];

const DEFENSE_CANNONS: Array<[number, number, number]> = [
  [-9.5, -6.5, Math.PI / 4],
  [9.2, -6.2, -Math.PI / 4],
  [-9.5, 2.0, Math.PI / 3],
  [9.2, -1.2, -Math.PI / 3],
];

export const IslandGrid: React.FC<IslandGridProps> = ({ onClearSelection }) => {
  const [hoverTile, setHoverTile] = useState<[number, number] | null>(null);
  const fireGroupRef1 = useRef<THREE.Group | null>(null);
  const fireGroupRef2 = useRef<THREE.Group | null>(null);
  const fireLight1Ref = useRef<THREE.PointLight | null>(null);
  const fireLight2Ref = useRef<THREE.PointLight | null>(null);
  const goldCrystalRef = useRef<THREE.Mesh | null>(null);
  const villager1Ref = useRef<THREE.Group | null>(null);
  const villager2Ref = useRef<THREE.Group | null>(null);
  const forestGroupRef = useRef<THREE.Group | null>(null);

  const wallBaseRef = useRef<THREE.InstancedMesh | null>(null);
  const wallCapRef = useRef<THREE.InstancedMesh | null>(null);
  const wallCyanRef = useRef<THREE.InstancedMesh | null>(null);
  const wallPillarRef = useRef<THREE.InstancedMesh | null>(null);

  const treeTrunkRef = useRef<THREE.InstancedMesh | null>(null);
  const treeCluster1Ref = useRef<THREE.InstancedMesh | null>(null);
  const treeCluster2Ref = useRef<THREE.InstancedMesh | null>(null);
  const treeCluster3Ref = useRef<THREE.InstancedMesh | null>(null);

  const grassTexture = useMemo(() => createOrganicTurfTexture(), []);
  const wallUnits = useMemo(() => buildDiamondWallGrid(), []);
  const forestTrees = useMemo(() => buildForestBorder(), []);

  useEffect(() => {
    return () => {
      grassTexture.dispose();
    };
  }, [grassTexture]);

  // Populate segmented TH13 wall InstancedMeshes
  useEffect(() => {
    const dummy = new THREE.Object3D();

    wallUnits.forEach((w, idx) => {
      // Main segmented stone wall block (slate-blue #2c3e50)
      dummy.position.set(w.x, 0.34, w.z);
      dummy.rotation.set(0, w.rotY, 0);
      dummy.scale.set(0.92, 1, 1);
      dummy.updateMatrix();
      wallBaseRef.current?.setMatrixAt(idx, dummy.matrix);

      // Beveled stone top cap (#64748b)
      dummy.position.set(w.x, 0.68, w.z);
      dummy.scale.set(0.9, 1, 0.88);
      dummy.updateMatrix();
      wallCapRef.current?.setMatrixAt(idx, dummy.matrix);

      // Subtle cyan inlay strip (#38bdf8)
      dummy.position.set(w.x, 0.74, w.z);
      dummy.scale.set(0.76, 1, 0.55);
      dummy.updateMatrix();
      wallCyanRef.current?.setMatrixAt(idx, dummy.matrix);

      // Taller reinforced corner pillars
      dummy.position.set(w.x, 0.48, w.z);
      dummy.scale.set(w.isCorner ? 1 : 0.001, w.isCorner ? 1 : 0.001, w.isCorner ? 1 : 0.001);
      dummy.updateMatrix();
      wallPillarRef.current?.setMatrixAt(idx, dummy.matrix);
    });

    [wallBaseRef.current, wallCapRef.current, wallCyanRef.current, wallPillarRef.current].forEach((m) => {
      if (m) m.instanceMatrix.needsUpdate = true;
    });
  }, [wallUnits]);

  // Populate multi-cluster rounded foliage trees (3 overlapping foliage spheres on tapered trunks)
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    forestTrees.forEach((tr, idx) => {
      dummy.position.set(tr.x, 0.45 * tr.scale, tr.z);
      dummy.rotation.set(0, (idx * 1.1) % Math.PI, 0);
      dummy.scale.setScalar(tr.scale);
      dummy.updateMatrix();
      treeTrunkRef.current?.setMatrixAt(idx, dummy.matrix);

      // Cluster 1 (Lower left canopy)
      dummy.position.set(tr.x - 0.25 * tr.scale, 1.18 * tr.scale, tr.z + 0.15 * tr.scale);
      dummy.scale.set(tr.scale * 0.9, tr.scale * 0.85, tr.scale * 0.9);
      dummy.updateMatrix();
      treeCluster1Ref.current?.setMatrixAt(idx, dummy.matrix);
      color.set(tr.shade);
      treeCluster1Ref.current?.setColorAt(idx, color);

      // Cluster 2 (Lower right canopy)
      dummy.position.set(tr.x + 0.28 * tr.scale, 1.24 * tr.scale, tr.z - 0.18 * tr.scale);
      dummy.scale.set(tr.scale * 0.85, tr.scale * 0.8, tr.scale * 0.85);
      dummy.updateMatrix();
      treeCluster2Ref.current?.setMatrixAt(idx, dummy.matrix);
      color.set(tr.shade).offsetHSL(0.015, 0.04, 0.05);
      treeCluster2Ref.current?.setColorAt(idx, color);

      // Cluster 3 (Sunlit Crown)
      dummy.position.set(tr.x + 0.04 * tr.scale, 1.62 * tr.scale, tr.z + 0.02 * tr.scale);
      dummy.scale.set(tr.scale * 0.78, tr.scale * 0.72, tr.scale * 0.78);
      dummy.updateMatrix();
      treeCluster3Ref.current?.setMatrixAt(idx, dummy.matrix);
      color.set(tr.shade).offsetHSL(0.02, 0.06, 0.1);
      treeCluster3Ref.current?.setColorAt(idx, color);
    });

    if (treeTrunkRef.current) treeTrunkRef.current.instanceMatrix.needsUpdate = true;
    [treeCluster1Ref.current, treeCluster2Ref.current, treeCluster3Ref.current].forEach((mesh) => {
      if (!mesh) return;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      (mesh.material as THREE.Material).needsUpdate = true;
    });
  }, [forestTrees]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (fireGroupRef1.current) {
      const s = 0.94 + Math.sin(t * 11) * 0.12;
      fireGroupRef1.current.scale.set(s, 1 + Math.cos(t * 9) * 0.18, s);
      fireGroupRef1.current.rotation.y = t * 1.4;
    }
    if (fireGroupRef2.current) {
      const s = 0.94 + Math.cos(t * 10) * 0.12;
      fireGroupRef2.current.scale.set(s, 1 + Math.sin(t * 8) * 0.18, s);
      fireGroupRef2.current.rotation.y = -t * 1.3;
    }
    if (fireLight1Ref.current) {
      fireLight1Ref.current.intensity = 1.4 + Math.sin(t * 12) * 0.45;
    }
    if (fireLight2Ref.current) {
      fireLight2Ref.current.intensity = 1.4 + Math.cos(t * 11) * 0.45;
    }
    if (goldCrystalRef.current) {
      goldCrystalRef.current.rotation.y = t * 1.1;
    }
    if (forestGroupRef.current) {
      forestGroupRef.current.rotation.z = Math.sin(t * 0.65) * 0.003;
    }
    if (villager1Ref.current) {
      villager1Ref.current.position.x = Math.sin(t * 0.6) * 2.4;
      villager1Ref.current.position.z = 1.6;
      villager1Ref.current.position.y = Math.abs(Math.sin(t * 6)) * 0.06;
    }
    if (villager2Ref.current) {
      villager2Ref.current.position.x = -2.2;
      villager2Ref.current.position.z = Math.cos(t * 0.55) * 2.6;
      villager2Ref.current.position.y = Math.abs(Math.cos(t * 5.5)) * 0.06;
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
      {/* Organic Sunlit Turf Clearing */}
      <mesh
        position={[0, 0, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerMove={handlePointerMove}
        onPointerOut={() => setHoverTile(null)}
        onPointerDown={() => onClearSelection()}
      >
        <planeGeometry args={[48, 48]} />
        <meshStandardMaterial map={grassTexture} roughness={0.92} />
      </mesh>

      {/* Subtle Hover Tile Highlight */}
      {hoverTile && (
        <mesh position={[hoverTile[0], 0.03, hoverTile[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.96, 0.96]} />
          <meshBasicMaterial color="#fef08a" transparent opacity={0.42} />
        </mesh>
      )}

      {/* Segmented Slate-Blue Stone Walls & Beveled Cyan-Inlaid Caps */}
      <instancedMesh ref={wallBaseRef} args={[undefined, undefined, wallUnits.length]} castShadow receiveShadow>
        <boxGeometry args={[0.96, 0.66, 0.42]} />
        <meshStandardMaterial color="#2c3e50" roughness={0.62} />
      </instancedMesh>
      <instancedMesh ref={wallCapRef} args={[undefined, undefined, wallUnits.length]} castShadow receiveShadow>
        <boxGeometry args={[0.96, 0.14, 0.46]} />
        <meshStandardMaterial color="#64748b" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={wallCyanRef} args={[undefined, undefined, wallUnits.length]}>
        <boxGeometry args={[0.96, 0.07, 0.46]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.22} roughness={0.3} />
      </instancedMesh>
      <instancedMesh ref={wallPillarRef} args={[undefined, undefined, wallUnits.length]} castShadow receiveShadow>
        <boxGeometry args={[0.62, 0.95, 0.62]} />
        <meshStandardMaterial color="#334155" roughness={0.52} />
      </instancedMesh>

      {/* Multi-Cluster Rounded Forest Border with Gentle Ambient Sway */}
      <group ref={forestGroupRef}>
        <instancedMesh ref={treeTrunkRef} args={[undefined, undefined, forestTrees.length]} castShadow receiveShadow>
          <cylinderGeometry args={[0.14, 0.25, 0.9, 6]} />
          <meshStandardMaterial color="#7c4a21" roughness={0.9} />
        </instancedMesh>
        <instancedMesh ref={treeCluster1Ref} args={[undefined, undefined, forestTrees.length]} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.72, 1]} />
          <meshStandardMaterial roughness={0.85} />
        </instancedMesh>
        <instancedMesh ref={treeCluster2Ref} args={[undefined, undefined, forestTrees.length]} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.68, 1]} />
          <meshStandardMaterial roughness={0.85} />
        </instancedMesh>
        <instancedMesh ref={treeCluster3Ref} args={[undefined, undefined, forestTrees.length]} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.64, 1]} />
          <meshStandardMaterial roughness={0.82} />
        </instancedMesh>
      </group>

      {/* Northwest Wooden Perimeter Fence */}
      {[-9.8, -7.8, -5.8, -3.8].map((fx, idx) => (
        <group key={`fence-${idx}`} position={[fx, 0, -11.4]}>
          <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.18, 0.56, 0.18]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </mesh>
          <mesh position={[0.9, 0.32, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.9, 0.12, 0.08]} />
            <meshStandardMaterial color="#92400e" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Decorative Compartment Landmarks (Warm Slate + Gold + Stone) */}
      {/* North-West: Overflowing Gold Storage */}
      <group position={[-5.8, 0, -6.0]}>
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <boxGeometry args={[2.25, 0.1, 2.25]} />
          <meshStandardMaterial color="#857456" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[1.95, 0.14, 1.95]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.5, 0.72, 1.5]} />
          <meshStandardMaterial color="#2c3e50" roughness={0.52} />
        </mesh>
        <mesh position={[0, 0.96, 0]} castShadow>
          <dodecahedronGeometry args={[0.62, 0]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.5} roughness={0.25} />
        </mesh>
      </group>

      {/* North-East: Clan Castle with Red/White Shield Emblem */}
      <group position={[4.8, 0, -6.0]}>
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <boxGeometry args={[2.45, 0.1, 2.45]} />
          <meshStandardMaterial color="#857456" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[2.15, 0.14, 2.15]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.75, 1.0, 1.75]} />
          <meshStandardMaterial color="#3b4d63" roughness={0.55} />
        </mesh>
        <mesh position={[0, 1.3, 0]} castShadow>
          <boxGeometry args={[1.38, 0.34, 1.38]} />
          <meshStandardMaterial color="#2c3e50" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.85, 0.9]}>
          <boxGeometry args={[0.56, 0.62, 0.08]} />
          <meshStandardMaterial color="#ef4444" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.85, 0.94]}>
          <boxGeometry args={[0.26, 0.34, 0.06]} />
          <meshStandardMaterial color="#ffffff" roughness={0.3} />
        </mesh>
      </group>

      {/* South-East: Glowing Cyan X-Bow / Wizard Shrine */}
      <group position={[4.8, 0, 4.8]}>
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <boxGeometry args={[2.2, 0.1, 2.2]} />
          <meshStandardMaterial color="#857456" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[1.9, 0.14, 1.9]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.58, 0.72, 0.88, 8]} />
          <meshStandardMaterial color="#2c3e50" roughness={0.5} />
        </mesh>
        <mesh ref={goldCrystalRef} position={[0, 1.25, 0]} castShadow>
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.55} />
        </mesh>
      </group>

      {/* Outer Army Campfires: Crossed Wooden Logs + Stone Ring + Multi-Layered Flame + Warm PointLight */}
      {CAMPFIRES.map(([cx, cz], idx) => (
        <group key={`camp-${idx}`} position={[cx, 0, cz]}>
          <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[1.35, 16]} />
            <meshStandardMaterial color="#857456" roughness={0.94} />
          </mesh>
          {/* Ring of individual rounded cobble stones */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((si) => {
            const ang = (si / 8) * Math.PI * 2;
            return (
              <mesh key={si} position={[Math.cos(ang) * 0.75, 0.16, Math.sin(ang) * 0.75]} castShadow receiveShadow>
                <dodecahedronGeometry args={[0.22, 0]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.85} />
              </mesh>
            );
          })}
          {/* Crossed wooden logs */}
          <mesh position={[0, 0.18, 0]} rotation={[0.1, 0.6, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.1, 0.11, 1.15, 6]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.22, 0]} rotation={[-0.1, -0.6, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.1, 0.11, 1.15, 6]} />
            <meshStandardMaterial color="#92400e" roughness={0.9} />
          </mesh>
          {/* Multi-layered flickering flame */}
          <group ref={idx === 0 ? fireGroupRef1 : fireGroupRef2} position={[0, 0.35, 0]}>
            <mesh position={[0, 0.22, 0]}>
              <coneGeometry args={[0.42, 0.72, 6]} />
              <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={1.1} />
            </mesh>
            <mesh position={[0.08, 0.32, 0.06]}>
              <coneGeometry args={[0.25, 0.56, 6]} />
              <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.3} />
            </mesh>
          </group>
          <pointLight
            ref={idx === 0 ? fireLight1Ref : fireLight2Ref}
            position={[0, 0.9, 0]}
            color="#fb923c"
            distance={6}
            intensity={1.5}
          />
        </group>
      ))}

      {/* Wooden Builder Huts Along Perimeter */}
      {BUILDER_HUTS.map(([hx, hz], idx) => (
        <group key={`hut-${idx}`} position={[hx, 0, hz]}>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[1.3, 0.08, 1.3]} />
            <meshStandardMaterial color="#857456" roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.05, 0.7, 1.05]} />
            <meshStandardMaterial color="#92400e" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.94, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.92, 0.6, 4]} />
            <meshStandardMaterial color="#d97706" roughness={0.65} />
          </mesh>
        </group>
      ))}

      {/* Perimeter Cannons */}
      {DEFENSE_CANNONS.map(([dx, dz, rotY], idx) => (
        <group key={`cannon-${idx}`} position={[dx, 0, dz]} rotation={[0, rotY, 0]}>
          <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.95, 0.32, 0.95]} />
            <meshStandardMaterial color="#475569" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.45, 0.12]} rotation={[Math.PI / 2 - 0.18, 0, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.25, 0.85, 10]} />
            <meshStandardMaterial color="#2c3e50" metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.45, -0.1]} rotation={[Math.PI / 2 - 0.18, 0, 0]}>
            <cylinderGeometry args={[0.27, 0.27, 0.14, 10]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.55} roughness={0.28} />
          </mesh>
        </group>
      ))}

      {/* Mossy Rocks */}
      {DECOR_ROCKS.map(([rx, rz, rs], idx) => (
        <mesh key={`rock-${idx}`} position={[rx, rs * 0.38, rz]} scale={rs} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.85, 0]} />
          <meshStandardMaterial color="#64748b" roughness={0.9} />
        </mesh>
      ))}

      {/* Patrolling Villagers */}
      <group ref={villager1Ref} position={[0, 0, 1.6]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.18, 0.45, 8]} />
          <meshStandardMaterial color="#2563eb" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.62, 0]} castShadow>
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color="#fde68a" roughness={0.5} />
        </mesh>
      </group>
      <group ref={villager2Ref} position={[-2.2, 0, 0]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.18, 0.45, 8]} />
          <meshStandardMaterial color="#dc2626" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.62, 0]} castShadow>
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color="#fde68a" roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
};
