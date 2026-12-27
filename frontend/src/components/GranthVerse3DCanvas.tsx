import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ChapterIsland } from '../types';

interface GranthVerse3DCanvasProps {
  chapters: ChapterIsland[];
  activeChapterIndex: number;
  onActiveChapterChange: (index: number) => void;
  onCollectShard: (chapterId: number, shardIndex: number) => void;
  onApproachTaskGate: (chapterId: number) => void;
  onApproachBoss: (chapterId: number, near: boolean) => void;
  bossExplosionNonce: number;
  translations: Record<string, string>;
}

const ISLAND_SPACING = 56;
const ISLAND_HALF_W = 19.5;
const ISLAND_HALF_D = 18.0;

function getShardOffsets(layoutVariant?: string, idx = 0): Array<[number, number]> {
  const variant =
    layoutVariant || (['arena_ring', 'zigzag_path', 'twin_platforms', 'citadel_steps'][idx % 4] as string);
  if (variant === 'zigzag_path') {
    return [
      [-12.5, 9.0],
      [12.0, 2.0],
      [-10.5, -5.0],
    ];
  }
  if (variant === 'twin_platforms') {
    return [
      [-14.0, 1.0],
      [14.0, 1.0],
      [0, 10.5],
    ];
  }
  if (variant === 'citadel_steps') {
    return [
      [-9.5, 10.0],
      [10.5, 3.5],
      [-5.5, -4.0],
    ];
  }
  return [
    [-12.0, -2.5],
    [12.0, -2.5],
    [0, 9.5],
  ];
}
const GATE_OFFSET_Z = -8.8;
const BOSS_OFFSET_Z = -14.0;

export const GranthVerse3DCanvas: React.FC<GranthVerse3DCanvasProps> = ({
  chapters,
  activeChapterIndex,
  onActiveChapterChange,
  onCollectShard,
  onApproachTaskGate,
  onApproachBoss,
  bossExplosionNonce,
  translations,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bossHudRef = useRef<HTMLDivElement | null>(null);
  const [joyVec, setJoyVec] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Latest state refs so the 60fps Three.js loop never needs scene recreation on progress updates
  const chaptersRef = useRef<ChapterIsland[]>(chapters);
  const activeIdxRef = useRef<number>(activeChapterIndex);
  const joyRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const callbacksRef = useRef({
    onActiveChapterChange,
    onCollectShard,
    onApproachTaskGate,
    onApproachBoss,
  });

  chaptersRef.current = chapters;
  callbacksRef.current = {
    onActiveChapterChange,
    onCollectShard,
    onApproachTaskGate,
    onApproachBoss,
  };

  // Trigger player teleport when user clicks a chapter pill in the HUD
  const teleportTargetRef = useRef<number | null>(null);
  useEffect(() => {
    if (activeIdxRef.current !== activeChapterIndex) {
      activeIdxRef.current = activeChapterIndex;
      teleportTargetRef.current = activeChapterIndex;
    }
  }, [activeChapterIndex]);

  // Trigger 3D particle explosion at active island's Boss
  const explosionQueueRef = useRef<number>(0);
  useEffect(() => {
    if (bossExplosionNonce > 0) {
      explosionQueueRef.current += 1;
    }
  }, [bossExplosionNonce]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keysRef.current[e.key.toLowerCase()] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Build and run Three.js scene per world / chapter topology
  const worldSignature = chapters
    .map((c) => `${c.id}:${c.world_theme.prop_style}:${c.world_theme.layout_variant || ''}:${c.world_theme.domain_mode || ''}`)
    .join('|');

  useEffect(() => {
    const container = containerRef.current;
    if (!container || chapters.length === 0) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const initSky = new THREE.Color(chapters[0]?.world_theme.sky_hex || '#EEF2FF');
    scene.background = initSky.clone();
    scene.fog = new THREE.FogExp2(initSky.getHex(), 0.011);

    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 300);
    camera.position.set(0, 13, 18);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd4d4d8, 1.05);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
    dirLight.position.set(22, 38, 24);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    scene.add(dirLight);

    // Ambient floating dust stars
    const starGeo = new THREE.BufferGeometry();
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 90;
      starPos[i * 3 + 1] = Math.random() * 26 - 4;
      starPos[i * 3 + 2] = -Math.random() * (chapters.length * ISLAND_SPACING + 20) + 20;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0x71717a, size: 0.22, transparent: true, opacity: 0.55 });
    scene.add(new THREE.Points(starGeo, starMat));

    // Per-island dynamic object handles
    interface IslandHandles {
      zCenter: number;
      shardMeshes: THREE.Group[];
      gateBeam: THREE.Mesh;
      bossGroup: THREE.Group;
      bossRing1: THREE.Mesh;
      bossRing2: THREE.Mesh;
      bossShield: THREE.Mesh;
      bridgeMesh: THREE.Mesh | null;
      bridgeMat: THREE.MeshStandardMaterial | null;
    }

    const islandHandles: IslandHandles[] = [];

    const buildProp = (style: string, domainMode: string | undefined, accent: THREE.Color, x: number, z: number) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      const slateMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65 });
      const accMat = new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.35,
        roughness: 0.35,
      });

      if (domainMode === 'python_coding') {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, 0.9), slateMat);
        rack.position.y = 1.8;
        rack.castShadow = true;
        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.3, 0.12), accMat);
        screen.position.set(0, 2.35, 0.46);
        const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 20), accMat);
        topRing.rotation.x = Math.PI / 2;
        topRing.position.y = 3.85;
        grp.add(rack, screen, topRing);
      } else if (domainMode === 'machine_learning') {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.8, 8), darkMat);
        rod.position.y = 1.9;
        const n1 = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 12), accMat);
        n1.position.y = 0.9;
        const n2 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), slateMat);
        n2.position.y = 2.1;
        const n3 = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 12), accMat);
        n3.position.y = 3.35;
        grp.add(rod, n1, n2, n3);
      } else if (domainMode === 'ai_systems') {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.65, 3.5, 6), slateMat);
        spire.position.y = 1.75;
        spire.castShadow = true;
        const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), accMat);
        crown.position.y = 4.05;
        grp.add(spire, crown);
      } else if (style === 'zen_pillars') {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 3.6, 8), darkMat);
        col.position.y = 1.8;
        col.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 1.5), accMat);
        cap.position.y = 3.75;
        grp.add(col, cap);
      } else if (style === 'cyber_nodes') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 1.1), darkMat);
        base.position.y = 0.9;
        base.castShadow = true;
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), accMat);
        core.position.y = 2.6;
        grp.add(base, core);
      } else if (style === 'ancient_ruins') {
        const block1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.8, 1.1), darkMat);
        block1.position.y = 1.4;
        block1.castShadow = true;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.4, 1.4), accMat);
        slab.position.y = 2.95;
        grp.add(block1, slab);
      } else {
        // crystal_spires
        const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.6, 6), accMat);
        crystal.position.y = 1.8;
        crystal.castShadow = true;
        const sub = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.1, 6), darkMat);
        sub.position.set(0.65, 1.0, 0.35);
        sub.rotation.z = -0.25;
        grp.add(crystal, sub);
      }
      scene.add(grp);
    };

    chapters.forEach((ch, idx) => {
      const zCenter = -idx * ISLAND_SPACING;
      const accent = new THREE.Color(ch.world_theme.accent_hex || '#EA580C');
      const groundCol = new THREE.Color(ch.world_theme.ground_hex || '#F8FAFC');

      // Island platform slab
      const slabGeo = new THREE.BoxGeometry(ISLAND_HALF_W * 2, 1.6, ISLAND_HALF_D * 2);
      const slabMat = new THREE.MeshStandardMaterial({ color: groundCol, roughness: 0.75 });
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.position.set(0, -0.8, zCenter);
      slab.receiveShadow = true;
      scene.add(slab);

      // Subtle dark outline border slab
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(ISLAND_HALF_W * 2 + 0.35, 0.35, ISLAND_HALF_D * 2 + 0.35),
        new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.2 }),
      );
      rim.position.set(0, -0.15, zCenter);
      scene.add(rim);

      // Floating island inverted underside rock cone
      const underCone = new THREE.Mesh(
        new THREE.ConeGeometry(21, 13.5, 7),
        new THREE.MeshStandardMaterial({ color: 0x27272a, flatShading: true, roughness: 0.9 }),
      );
      underCone.rotation.x = Math.PI;
      underCone.position.set(0, -8.3, zCenter);
      scene.add(underCone);

      // Subtle floor grid helper on island
      const grid = new THREE.GridHelper(36, 18, 0xd4d4d8, 0xe4e4e7);
      grid.position.set(0, 0.02, zCenter);
      scene.add(grid);

      // Architectural Props along spacious island perimeter
      const propCoords: Array<[number, number]> = [
        [-16.2, -13.5],
        [16.2, -13.5],
        [-16.2, 12.0],
        [16.2, 12.0],
        [-16.6, -1.0],
        [16.6, -1.0],
      ];
      propCoords.forEach(([px, pz]) =>
        buildProp(ch.world_theme.prop_style, ch.world_theme.domain_mode, accent, px, zCenter + pz),
      );

      // 3 Rotating Knowledge Shards positioned by unique layout_variant
      const shardOffsets = getShardOffsets(ch.world_theme.layout_variant, idx);
      const shardMeshes: THREE.Group[] = shardOffsets.map(([ox, oz]) => {
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(1.7, 1.9, 0.16, 16),
          new THREE.MeshStandardMaterial({
            color: accent,
            emissive: accent,
            emissiveIntensity: 0.15,
            roughness: 0.4,
          }),
        );
        pad.position.set(ox, 0.08, zCenter + oz);
        scene.add(pad);

        const sg = new THREE.Group();
        sg.position.set(ox, 1.5, zCenter + oz);

        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.85, 0),
          new THREE.MeshStandardMaterial({
            color: accent,
            emissive: accent,
            emissiveIntensity: 0.65,
            roughness: 0.2,
          }),
        );
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(1.25, 0.08, 8, 28),
          new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: accent, emissiveIntensity: 0.3 }),
        );
        halo.rotation.x = Math.PI / 2;
        sg.add(gem, halo);
        scene.add(sg);
        return sg;
      });

      // Chapter Task Gate Archway
      const gateGroup = new THREE.Group();
      gateGroup.position.set(0, 0, zCenter + GATE_OFFSET_Z);
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });
      const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.2, 0.8), pillarMat);
      leftPillar.position.set(-3.2, 2.1, 0);
      const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.2, 0.8), pillarMat);
      rightPillar.position.set(3.2, 2.1, 0);
      const gateBeam = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 2.8, 0.25),
        new THREE.MeshStandardMaterial({
          color: accent,
          emissive: accent,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.5,
        }),
      );
      gateBeam.position.set(0, 1.6, 0);
      gateGroup.add(leftPillar, rightPillar, gateBeam);
      scene.add(gateGroup);

      // Hovering 3D Chapter Boss
      const bossGroup = new THREE.Group();
      bossGroup.position.set(0, 2.6, zCenter + BOSS_OFFSET_Z);

      const bossCore = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.5, 0),
        new THREE.MeshStandardMaterial({
          color: accent,
          emissive: accent,
          emissiveIntensity: 0.35,
          flatShading: true,
        }),
      );
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), eyeMat);
      eyeL.position.set(-0.55, 0.3, 1.28);
      const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), eyeMat);
      eyeR.position.set(0.55, 0.3, 1.28);

      const bossRing1 = new THREE.Mesh(
        new THREE.TorusGeometry(2.3, 0.12, 8, 32),
        new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.4, roughness: 0.3 }),
      );
      const bossRing2 = new THREE.Mesh(
        new THREE.TorusGeometry(2.75, 0.09, 8, 32),
        new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.5 }),
      );
      bossRing2.rotation.x = Math.PI / 3;

      const bossShield = new THREE.Mesh(
        new THREE.SphereGeometry(3.15, 20, 16),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.3,
          transparent: true,
          opacity: 0.25,
          wireframe: true,
        }),
      );

      bossGroup.add(bossCore, eyeL, eyeR, bossRing1, bossRing2, bossShield);
      scene.add(bossGroup);

      // Glowing Bridge connecting to next island
      let bridgeMesh: THREE.Mesh | null = null;
      let bridgeMat: THREE.MeshStandardMaterial | null = null;
      if (idx < chapters.length - 1) {
        const bridgeLength = ISLAND_SPACING - ISLAND_HALF_D * 2;
        bridgeMat = new THREE.MeshStandardMaterial({
          color: 0xa1a1aa,
          emissive: accent,
          emissiveIntensity: 0.05,
          transparent: true,
          opacity: 0.35,
        });
        bridgeMesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.45, bridgeLength), bridgeMat);
        bridgeMesh.position.set(0, -0.2, zCenter - ISLAND_HALF_D - bridgeLength / 2);
        scene.add(bridgeMesh);
      }

      islandHandles.push({
        zCenter,
        shardMeshes,
        gateBeam,
        bossGroup,
        bossRing1,
        bossRing2,
        bossShield,
        bridgeMesh,
        bridgeMat,
      });
    });

    // Stylized 3D Player Avatar
    const playerGroup = new THREE.Group();
    playerGroup.position.set(0, 0, 12.0);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.72, 1.35, 10),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 }),
    );
    body.position.y = 0.75;
    body.castShadow = true;

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
    );
    head.position.y = 1.75;
    head.castShadow = true;

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.22, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xea580c, emissive: 0xea580c, emissiveIntensity: 0.7 }),
    );
    visor.position.set(0, 1.78, -0.38);

    playerGroup.add(body, head, visor);
    scene.add(playerGroup);

    // 3D Particle System for Shard Pickup & Boss Explosion
    interface ParticleBurst {
      points: THREE.Points;
      velocities: Float32Array;
      life: number;
    }
    const bursts: ParticleBurst[] = [];

    const spawnBurst = (origin: THREE.Vector3, colorHex: string, count = 48, speed = 0.22) => {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(count * 3);
      const vel = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = origin.x;
        pos[i * 3 + 1] = origin.y;
        pos[i * 3 + 2] = origin.z;
        vel[i * 3] = (Math.random() - 0.5) * speed * 2;
        vel[i * 3 + 1] = Math.random() * speed * 1.8 + 0.04;
        vel[i * 3 + 2] = (Math.random() - 0.5) * speed * 2;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ color: colorHex, size: 0.42, transparent: true, opacity: 1 });
      const pts = new THREE.Points(geo, mat);
      scene.add(pts);
      bursts.push({ points: pts, velocities: vel, life: 1.0 });
    };

    // Resize listener
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Track proximity triggers so modals only fire on entry
    let lastZoneTriggered = '';
    let lastBossNear = false;
    const projVec = new THREE.Vector3();
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const liveChapters = chaptersRef.current;

      // Teleport if user clicked an island pill
      if (teleportTargetRef.current !== null) {
        const idx = teleportTargetRef.current;
        teleportTargetRef.current = null;
        if (idx >= 0 && idx < liveChapters.length) {
          playerGroup.position.set(0, 0, -idx * ISLAND_SPACING + 12.0);
          lastZoneTriggered = '';
        }
      }

      // 1. Movement input (WASD / Arrows / Joystick)
      const k = keysRef.current;
      let moveX = joyRef.current.x;
      let moveZ = joyRef.current.y;
      if (k['arrowleft'] || k['a']) moveX -= 1;
      if (k['arrowright'] || k['d']) moveX += 1;
      if (k['arrowup'] || k['w']) moveZ -= 1;
      if (k['arrowdown'] || k['s']) moveZ += 1;

      const mag = Math.hypot(moveX, moveZ);
      if (mag > 0.05) {
        const nx = moveX / Math.max(1, mag);
        const nz = moveZ / Math.max(1, mag);
        const speed = 11.5 * dt;
        const candX = playerGroup.position.x + nx * speed;
        const candZ = playerGroup.position.z + nz * speed;

        // Validate player stays on an unlocked island OR an unlocked bridge
        const isPositionWalkable = (px: number, pz: number): boolean => {
          for (let i = 0; i < liveChapters.length; i++) {
            const ch = liveChapters[i];
            if (ch.status === 'locked') continue;
            const zc = -i * ISLAND_SPACING;
            if (Math.abs(px) <= ISLAND_HALF_W - 0.8 && Math.abs(pz - zc) <= ISLAND_HALF_D - 0.8) {
              return true;
            }
            // Bridge to next island if current chapter is completed
            if (ch.status === 'completed' && i < liveChapters.length - 1) {
              const bridgeNorth = -(i + 1) * ISLAND_SPACING + ISLAND_HALF_D - 1.2;
              const bridgeSouth = zc - ISLAND_HALF_D + 1.2;
              if (Math.abs(px) <= 1.8 && pz >= bridgeNorth && pz <= bridgeSouth) {
                return true;
              }
            }
          }
          return false;
        };

        if (isPositionWalkable(candX, playerGroup.position.z)) playerGroup.position.x = candX;
        if (isPositionWalkable(playerGroup.position.x, candZ)) playerGroup.position.z = candZ;

        // Face movement direction
        const targetAngle = Math.atan2(-nx, -nz);
        playerGroup.rotation.y = targetAngle;
        playerGroup.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.18;
      } else {
        playerGroup.position.y = THREE.MathUtils.lerp(playerGroup.position.y, 0, 0.2);
      }

      // 2. Determine closest active island
      let nearestIdx = 0;
      let bestDist = Infinity;
      liveChapters.forEach((_, idx) => {
        const d = Math.abs(playerGroup.position.z - -idx * ISLAND_SPACING);
        if (d < bestDist) {
          bestDist = d;
          nearestIdx = idx;
        }
      });

      if (nearestIdx !== activeIdxRef.current && liveChapters[nearestIdx]?.status !== 'locked') {
        activeIdxRef.current = nearestIdx;
        callbacksRef.current.onActiveChapterChange(nearestIdx);
      }

      const activeCh = liveChapters[activeIdxRef.current];
      const activeHandles = islandHandles[activeIdxRef.current];

      // Smoothly transition sky & fog color to current island theme
      if (activeCh) {
        const targetSky = new THREE.Color(activeCh.world_theme.sky_hex || '#EEF2FF');
        (scene.background as THREE.Color).lerp(targetSky, 0.06);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.lerp(targetSky, 0.06);
        }
      }

      // 3. Process Boss Particle Explosions
      if (explosionQueueRef.current > 0 && activeHandles && activeCh) {
        explosionQueueRef.current = 0;
        spawnBurst(activeHandles.bossGroup.position, activeCh.world_theme.accent_hex || '#EA580C', 75, 0.35);
      }

      // 4. Animate Islands, Shards, Gates, Bosses & Check Collisions
      islandHandles.forEach((h, idx) => {
        const ch = liveChapters[idx];
        if (!ch) return;

        // Shards rotation & collection check
        h.shardMeshes.forEach((sg, sIdx) => {
          const collected = ch.shards_collected.includes(sIdx);
          sg.rotation.y += dt * (collected ? 0.6 : 2.2);
          sg.position.y = (collected ? 0.9 : 1.5) + Math.sin(elapsed * 2.5 + sIdx) * 0.22;
          sg.scale.setScalar(collected ? 0.45 : 1);

          if (idx === activeIdxRef.current) {
            const dist = Math.hypot(
              playerGroup.position.x - sg.position.x,
              playerGroup.position.z - sg.position.z,
            );
            const zoneKey = `shard:${ch.id}:${sIdx}`;
            if (dist < 2.1 && lastZoneTriggered !== zoneKey) {
              lastZoneTriggered = zoneKey;
              if (!collected) {
                spawnBurst(sg.position, ch.world_theme.accent_hex || '#EA580C', 28, 0.16);
              }
              callbacksRef.current.onCollectShard(ch.id, sIdx);
            } else if (dist > 2.8 && lastZoneTriggered === zoneKey) {
              lastZoneTriggered = '';
            }
          }
        });

        // Task Gate beam state
        h.gateBeam.visible = !ch.task_completed;
        if (idx === activeIdxRef.current && !ch.task_completed) {
          const distGate = Math.hypot(
            playerGroup.position.x,
            playerGroup.position.z - (h.zCenter + GATE_OFFSET_Z),
          );
          const gateKey = `gate:${ch.id}`;
          if (distGate < 2.8 && lastZoneTriggered !== gateKey) {
            lastZoneTriggered = gateKey;
            callbacksRef.current.onApproachTaskGate(ch.id);
          } else if (distGate > 3.5 && lastZoneTriggered === gateKey) {
            lastZoneTriggered = '';
          }
        }

        // Boss animations & shield
        const defeated = ch.boss_hp <= 0 || ch.status === 'completed';
        h.bossGroup.visible = !defeated;
        if (!defeated) {
          h.bossGroup.position.y = 2.6 + Math.sin(elapsed * 2.1) * 0.35;
          h.bossRing1.rotation.y += dt * 1.4;
          h.bossRing1.rotation.x += dt * 0.5;
          h.bossRing2.rotation.z -= dt * 1.7;
          h.bossShield.visible = !ch.task_completed;
        }

        // Bridge unlock glow
        if (h.bridgeMat) {
          const unlocked = ch.status === 'completed';
          h.bridgeMat.opacity = unlocked ? 0.95 : 0.25;
          h.bridgeMat.emissiveIntensity = unlocked ? 0.65 : 0.04;
        }
      });

      // Check proximity to active island's Boss
      if (activeCh && activeHandles) {
        const distBoss = Math.hypot(
          playerGroup.position.x - activeHandles.bossGroup.position.x,
          playerGroup.position.z - activeHandles.bossGroup.position.z,
        );
        const nearBoss = distBoss < 6.2;
        if (nearBoss !== lastBossNear) {
          lastBossNear = nearBoss;
          callbacksRef.current.onApproachBoss(activeCh.id, nearBoss);
        }
      }

      // 5. Update Particle Bursts
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life -= dt * 1.3;
        if (b.life <= 0) {
          scene.remove(b.points);
          b.points.geometry.dispose();
          bursts.splice(i, 1);
          continue;
        }
        const posAttr = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let j = 0; j < posAttr.count; j++) {
          posAttr.setXYZ(
            j,
            posAttr.getX(j) + b.velocities[j * 3],
            posAttr.getY(j) + b.velocities[j * 3 + 1],
            posAttr.getZ(j) + b.velocities[j * 3 + 2],
          );
          b.velocities[j * 3 + 1] -= 0.008; // gravity
        }
        posAttr.needsUpdate = true;
        (b.points.material as THREE.PointsMaterial).opacity = Math.max(0, b.life);
      }

      // 6. Smooth 3rd-Person Camera Follow
      const desiredCamX = playerGroup.position.x * 0.65;
      const desiredCamY = 12.5;
      const desiredCamZ = playerGroup.position.z + 15.5;
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, 0.08);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, 0.08);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, 0.08);
      camera.lookAt(playerGroup.position.x * 0.5, 1.4, playerGroup.position.z - 4.5);

      // 7. Project Overhead Boss HP Bar into 2D screen coordinates
      if (bossHudRef.current && activeHandles && activeCh && activeCh.boss_hp > 0 && activeCh.status !== 'completed') {
        projVec.copy(activeHandles.bossGroup.position);
        projVec.y += 3.5;
        projVec.project(camera);
        if (projVec.z < 1) {
          const sx = (projVec.x * 0.5 + 0.5) * (container.clientWidth || window.innerWidth);
          const sy = (-projVec.y * 0.5 + 0.5) * (container.clientHeight || window.innerHeight);
          bossHudRef.current.style.opacity = '1';
          bossHudRef.current.style.transform = `translate(-50%, -100%) translate(${sx}px, ${sy}px)`;
        } else {
          bossHudRef.current.style.opacity = '0';
        }
      } else if (bossHudRef.current) {
        bossHudRef.current.style.opacity = '0';
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [worldSignature]);

  // Tactile On-Screen Virtual Joystick handlers
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const handleJoyMove = (clientX: number, clientY: number) => {
    if (!joyOriginRef.current) return;
    const dx = clientX - joyOriginRef.current.x;
    const dy = clientY - joyOriginRef.current.y;
    const maxR = 36;
    const dist = Math.hypot(dx, dy);
    const clampedX = dist > maxR ? (dx / dist) * maxR : dx;
    const clampedY = dist > maxR ? (dy / dist) * maxR : dy;
    const nx = clampedX / maxR;
    const ny = clampedY / maxR;
    joyRef.current = { x: nx, y: ny };
    setJoyVec({ x: clampedX, y: clampedY });
  };

  const resetJoy = () => {
    joyOriginRef.current = null;
    joyRef.current = { x: 0, y: 0 };
    setJoyVec({ x: 0, y: 0 });
  };

  const activeChapter = chapters[activeChapterIndex];
  const t = (text: string) => translations[text] || text;

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <div ref={containerRef} className="h-full w-full" />

      {/* Projected 3D Overhead Boss HP Bar */}
      {activeChapter && (
        <div
          ref={bossHudRef}
          className="pointer-events-none absolute top-0 left-0 z-10 rounded-xl border-2 border-black bg-white/90 px-3 py-1.5 shadow-lg backdrop-blur transition-opacity duration-150"
          style={{ opacity: 0 }}
        >
          <div className="flex items-center justify-between gap-3 text-[11px] font-black text-black">
            <span>{t(activeChapter.boss.name)}</span>
            <span className="text-red-600">{activeChapter.boss_hp}%</span>
          </div>
          <div className="mt-1 h-2 w-36 rounded-full border border-black bg-zinc-200 overflow-hidden">
            <div
              className="h-full bg-red-600 transition-all duration-300"
              style={{ width: `${activeChapter.boss_hp}%` }}
            />
          </div>
        </div>
      )}

      {/* Bottom-Left Tactile Virtual Joystick */}
      <div className="absolute bottom-5 left-5 z-20 flex flex-col items-center gap-1.5">
        <div
          onPointerDown={(e) => {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            const rect = e.currentTarget.getBoundingClientRect();
            joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
            handleJoyMove(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => handleJoyMove(e.clientX, e.clientY)}
          onPointerUp={resetJoy}
          onPointerCancel={resetJoy}
          className="relative flex h-24 w-24 touch-none items-center justify-center rounded-full border-2 border-black bg-white/80 shadow-md backdrop-blur cursor-grab active:cursor-grabbing"
          title="Drag to move in 3D"
        >
          <div
            className="h-10 w-10 rounded-full border-2 border-black bg-orange-600 shadow"
            style={{ transform: `translate(${joyVec.x}px, ${joyVec.y}px)` }}
          />
        </div>
        <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-extrabold text-zinc-700 border border-zinc-300">
          WASD / Arrows / Drag
        </span>
      </div>
    </div>
  );
};
