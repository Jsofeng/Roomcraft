'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { FurnitureMesh } from '@/components/FurnitureMesh';
import {
  clampItemToRoom,
  formatFeetInches,
  getNearestWall,
  mountItemOnWall,
  snapHalfFoot,
} from '@/lib/spatial';
import {
  CameraMode,
  FloorStyle,
  LightingPreset,
  RoomItem,
  RoomState,
  SpatialIssue,
  WallOpening,
  WallSide,
} from '@/types/room';

interface RoomViewport3DProps {
  room: RoomState;
  selectedId: string | null;
  issues: SpatialIssue[];
  lighting: LightingPreset;
  cameraMode: CameraMode;
  onSelectItem: (id: string | null) => void;
  onUpdateItem: (item: RoomItem) => void;
}

const FLOOR_COLORS: Record<FloorStyle, string> = {
  oak: '#d8bc96',
  walnut: '#9a714f',
  concrete: '#cfd4dc',
  'light-tile': '#eae8e2',
};

function WallOpeningMesh({
  opening,
  room,
  lighting,
}: {
  opening: WallOpening;
  room: RoomState;
  lighting: LightingPreset;
}) {
  const halfW = room.widthFt / 2;
  const halfL = room.lengthFt / 2;

  const transform = useMemo(() => {
    const pos: [number, number, number] = [0, 0, 0];
    const rot: [number, number, number] = [0, 0, 0];
    const y =
      opening.type === 'door'
        ? opening.heightFt / 2
        : (opening.sillFt ?? 2.2) + opening.heightFt / 2;

    if (opening.wall === 'north') {
      pos[0] = -halfW + opening.offsetRatio * room.widthFt;
      pos[1] = y;
      pos[2] = -halfL + 0.04;
      rot[1] = 0;
    } else if (opening.wall === 'south') {
      pos[0] = -halfW + opening.offsetRatio * room.widthFt;
      pos[1] = y;
      pos[2] = halfL - 0.04;
      rot[1] = Math.PI;
    } else if (opening.wall === 'west') {
      pos[0] = -halfW + 0.04;
      pos[1] = y;
      pos[2] = -halfL + opening.offsetRatio * room.lengthFt;
      rot[1] = Math.PI / 2;
    } else {
      pos[0] = halfW - 0.04;
      pos[1] = y;
      pos[2] = -halfL + opening.offsetRatio * room.lengthFt;
      rot[1] = -Math.PI / 2;
    }
    return { pos, rot };
  }, [opening, room.widthFt, room.lengthFt, halfW, halfL]);

  if (opening.type === 'door') {
    return (
      <group position={transform.pos} rotation={transform.rot}>
        {/* Door Frame */}
        <mesh>
          <boxGeometry args={[opening.widthFt, opening.heightFt, 0.08]} />
          <meshStandardMaterial color="#d6c7b2" roughness={0.7} />
        </mesh>
        {/* Door Handle */}
        <mesh position={[opening.widthFt * 0.34, -0.2, 0.07]}>
          <sphereGeometry args={[0.08, 12, 12]} />
          <meshStandardMaterial color="#78716c" metalness={0.8} roughness={0.3} />
        </mesh>
        {/* Floor Swing Clearance Zone (30" arc indicator) */}
        <mesh
          position={[0, -opening.heightFt / 2 + 0.02, 1.3]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[opening.widthFt, 2.5]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.14} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  const glassColor =
    lighting === 'night' ? '#1e293b' : lighting === 'golden' ? '#fde68a' : '#bae6fd';
  const glassEmissive =
    lighting === 'night' ? '#0f172a' : lighting === 'golden' ? '#fbbf24' : '#e0f2fe';

  return (
    <group position={transform.pos} rotation={transform.rot}>
      {/* Outer Frame */}
      <mesh>
        <boxGeometry args={[opening.widthFt + 0.2, opening.heightFt + 0.2, 0.08]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
      </mesh>
      {/* Window Pane */}
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[opening.widthFt - 0.15, opening.heightFt - 0.15]} />
        <meshStandardMaterial
          color={glassColor}
          emissive={glassEmissive}
          emissiveIntensity={lighting === 'night' ? 0.15 : 0.65}
          roughness={0.1}
        />
      </mesh>
    </group>
  );
}

function CameraController({
  cameraMode,
  room,
  controlsRef,
}: {
  cameraMode: CameraMode;
  room: RoomState;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera } = useThree();

  useEffect(() => {
    const controls = controlsRef.current;
    if (cameraMode === 'eye-level') {
      camera.position.set(0, 5.2, room.lengthFt * 0.36);
      if (controls) {
        controls.target.set(0, 3.6, -room.lengthFt * 0.25);
        controls.update();
      }
    } else {
      const dist = Math.max(room.widthFt, room.lengthFt) * 1.15;
      camera.position.set(dist * 0.85, dist * 0.8, dist * 0.95);
      if (controls) {
        controls.target.set(0, 1.5, 0);
        controls.update();
      }
    }
  }, [cameraMode, room.widthFt, room.lengthFt, camera, controlsRef]);

  return null;
}

function RoomSceneContent({
  room,
  selectedId,
  issues,
  lighting,
  cameraMode,
  onSelectItem,
  onUpdateItem,
  onHoverItem,
}: RoomViewport3DProps & { onHoverItem: (item: RoomItem | null) => void }) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const errorIds = useMemo(() => {
    const set = new Set<string>();
    issues.filter((i) => i.severity === 'error').forEach((i) => i.itemIds.forEach((id) => set.add(id)));
    return set;
  }, [issues]);

  const warningIds = useMemo(() => {
    const set = new Set<string>();
    issues.filter((i) => i.severity === 'warning').forEach((i) => i.itemIds.forEach((id) => set.add(id)));
    return set;
  }, [issues]);

  useEffect(() => {
    const stopDrag = () => {
      setDraggingId(null);
      document.body.style.cursor = 'auto';
    };
    window.addEventListener('pointerup', stopDrag);
    return () => window.removeEventListener('pointerup', stopDrag);
  }, []);

  const handleStartDrag = (id: string) => {
    onSelectItem(id);
    setDraggingId(id);
    document.body.style.cursor = 'grabbing';
  };

  const handleDragMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingId) return;
    e.stopPropagation();
    const item = room.items.find((i) => i.id === draggingId);
    if (!item) return;

    const targetX = snapHalfFoot(e.point.x);
    const targetZ = snapHalfFoot(e.point.z);

    if (item.mountMode === 'wall') {
      const nearestWall: WallSide = getNearestWall({ x: targetX, z: targetZ }, room);
      const updated = mountItemOnWall({ ...item, x: targetX, z: targetZ }, room, nearestWall);
      onUpdateItem(updated);
    } else {
      const updated = clampItemToRoom({ ...item, x: targetX, z: targetZ }, room);
      onUpdateItem(updated);
    }
  };

  const halfW = room.widthFt / 2;
  const halfL = room.lengthFt / 2;
  const floorColor = FLOOR_COLORS[room.floorStyle] || FLOOR_COLORS.oak;

  const lightConfig = useMemo(() => {
    if (lighting === 'night') {
      return {
        bg: '#141923',
        ambient: 0.45,
        sunColor: '#93c5fd',
        sunIntensity: 0.55,
        sunPos: [-12, 16, -10] as [number, number, number],
      };
    }
    if (lighting === 'golden') {
      return {
        bg: '#f5ece1',
        ambient: 0.65,
        sunColor: '#fdba74',
        sunIntensity: 1.55,
        sunPos: [-16, 9, 8] as [number, number, number],
      };
    }
    return {
      bg: '#f1f4f8',
      ambient: 0.78,
      sunColor: '#fffbeb',
      sunIntensity: 1.45,
      sunPos: [12, 18, 10] as [number, number, number],
    };
  }, [lighting]);

  return (
    <>
      <color attach="background" args={[lightConfig.bg]} />
      <ambientLight intensity={lightConfig.ambient} />
      <directionalLight
        position={lightConfig.sunPos}
        intensity={lightConfig.sunIntensity}
        color={lightConfig.sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />

      <CameraController cameraMode={cameraMode} room={room} controlsRef={controlsRef} />
      <OrbitControls
        ref={controlsRef}
        enabled={!draggingId}
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={Math.PI / 2 - 0.04}
        minDistance={3}
        maxDistance={42}
      />

      {/* Floor Slab */}
      <mesh
        position={[0, -0.1, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelectItem(null);
        }}
      >
        <boxGeometry args={[room.widthFt + 0.4, 0.2, room.lengthFt + 0.4]} />
        <meshStandardMaterial color={floorColor} roughness={0.82} />
      </mesh>

      {/* Subtle 1ft Studio Grid Overlay on Floor */}
      <gridHelper
        args={[
          Math.max(room.widthFt, room.lengthFt),
          Math.max(room.widthFt, room.lengthFt),
          '#94a3b8',
          '#cbd5e1',
        ]}
        position={[0, 0.005, 0]}
      />

      {/* Invisible Drag Capture Plane */}
      {draggingId && (
        <mesh
          position={[0, 0.02, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          onPointerMove={handleDragMove}
          onPointerUp={() => {
            setDraggingId(null);
            document.body.style.cursor = 'auto';
          }}
        >
          <planeGeometry args={[100, 100]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}

      {/* Single-Sided Inward Walls (Auto-cutaway from outside, solid from inside!) */}
      {/* North Wall (z = -halfL, faces +z) */}
      <mesh position={[0, room.heightFt / 2, -halfL]} receiveShadow>
        <planeGeometry args={[room.widthFt, room.heightFt]} />
        <meshStandardMaterial color={room.wallColor} roughness={0.9} side={THREE.FrontSide} />
      </mesh>
      {/* South Wall (z = +halfL, faces -z) */}
      <mesh position={[0, room.heightFt / 2, halfL]} rotation={[0, Math.PI, 0]} receiveShadow>
        <planeGeometry args={[room.widthFt, room.heightFt]} />
        <meshStandardMaterial color={room.wallColor} roughness={0.9} side={THREE.FrontSide} />
      </mesh>
      {/* West Wall (x = -halfW, faces +x) */}
      <mesh position={[-halfW, room.heightFt / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[room.lengthFt, room.heightFt]} />
        <meshStandardMaterial color={room.wallColor} roughness={0.9} side={THREE.FrontSide} />
      </mesh>
      {/* East Wall (x = +halfW, faces -x) */}
      <mesh position={[halfW, room.heightFt / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[room.lengthFt, room.heightFt]} />
        <meshStandardMaterial color={room.wallColor} roughness={0.9} side={THREE.FrontSide} />
      </mesh>

      {/* Low Architectural Baseboard Outline so Footprint is Always Crisp */}
      <mesh position={[0, 0.12, -halfL - 0.08]}>
        <boxGeometry args={[room.widthFt + 0.32, 0.24, 0.16]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.12, halfL + 0.08]}>
        <boxGeometry args={[room.widthFt + 0.32, 0.24, 0.16]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </mesh>
      <mesh position={[-halfW - 0.08, 0.12, 0]}>
        <boxGeometry args={[0.16, 0.24, room.lengthFt + 0.32]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </mesh>
      <mesh position={[halfW + 0.08, 0.12, 0]}>
        <boxGeometry args={[0.16, 0.24, room.lengthFt + 0.32]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </mesh>

      {/* Windows & Doors */}
      {room.openings.map((opening) => (
        <WallOpeningMesh key={opening.id} opening={opening} room={room} lighting={lighting} />
      ))}

      {/* Furniture Items */}
      {room.items.map((item) => (
        <FurnitureMesh
          key={item.id}
          item={item}
          isSelected={item.id === selectedId}
          hasError={errorIds.has(item.id)}
          hasWarning={warningIds.has(item.id)}
          lighting={lighting}
          onHoverItem={onHoverItem}
          onStartDrag={handleStartDrag}
        />
      ))}
    </>
  );
}

export function RoomViewport3D(props: RoomViewport3DProps) {
  const [hoveredItem, setHoveredItem] = useState<RoomItem | null>(null);

  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        dpr={[1, 2]}
        camera={{ position: [14, 13, 15], fov: 45, near: 0.1, far: 150 }}
        onPointerMissed={() => props.onSelectItem(null)}
      >
        <RoomSceneContent {...props} onHoverItem={setHoveredItem} />
      </Canvas>

      {hoveredItem && (
        <div className="pointer-events-none absolute left-1/2 top-24 z-30 -translate-x-1/2 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-1.5 text-center shadow-lg backdrop-blur">
          <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-900">
            {hoveredItem.source === 'new-purchase' && (
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-700">
                New
              </span>
            )}
            <span>{hoveredItem.label}</span>
          </div>
          <div className="text-[10px] text-slate-500">
            {formatFeetInches(hoveredItem.widthFt)} × {formatFeetInches(hoveredItem.depthFt)} ×{' '}
            {formatFeetInches(hoveredItem.heightFt)}
            {hoveredItem.mountMode === 'wall' ? ' • Wall-Mounted' : ''}
          </div>
        </div>
      )}
    </div>
  );
}
