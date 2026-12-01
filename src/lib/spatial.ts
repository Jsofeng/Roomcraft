import {
  FurnitureCategory,
  LayoutUpdate,
  NewItemSpec,
  RoomItem,
  RoomState,
  SpatialIssue,
  SpatialStats,
  WallOpening,
  WallSide,
} from '@/types/room';

export function snapHalfFoot(val: number): number {
  return Math.round(val * 2) / 2;
}

export function inchesToFeet(inches: number): number {
  return Number((inches / 12).toFixed(2));
}

export function feetToInches(feet: number): number {
  return Math.round(feet * 12);
}

export function formatFeetInches(feet: number): string {
  const totalIn = Math.round(feet * 12);
  const ft = Math.floor(totalIn / 12);
  const rem = totalIn % 12;
  if (ft === 0) return `${rem}"`;
  if (rem === 0) return `${ft}'`;
  return `${ft}' ${rem}"`;
}

export function getEffectiveFootprint(item: Pick<RoomItem, 'widthFt' | 'depthFt' | 'rotation'>): {
  w: number;
  d: number;
} {
  const normRot = ((item.rotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const isRotated90 =
    Math.abs(normRot - Math.PI / 2) < 0.35 || Math.abs(normRot - (3 * Math.PI) / 2) < 0.35;
  return isRotated90
    ? { w: item.depthFt, d: item.widthFt }
    : { w: item.widthFt, d: item.depthFt };
}

export function clampItemToRoom(item: RoomItem, room: RoomState): RoomItem {
  if (item.mountMode === 'wall') {
    return mountItemOnWall(item, room, item.wallSide ?? getNearestWall(item, room));
  }
  const { w, d } = getEffectiveFootprint(item);
  const halfW = room.widthFt / 2;
  const halfL = room.lengthFt / 2;
  const minX = -halfW + w / 2 + 0.05;
  const maxX = halfW - w / 2 - 0.05;
  const minZ = -halfL + d / 2 + 0.05;
  const maxZ = halfL - d / 2 - 0.05;

  const clampedX = minX > maxX ? 0 : Math.min(maxX, Math.max(minX, snapHalfFoot(item.x)));
  const clampedZ = minZ > maxZ ? 0 : Math.min(maxZ, Math.max(minZ, snapHalfFoot(item.z)));
  return { ...item, x: clampedX, z: clampedZ };
}

export function getNearestWall(item: Pick<RoomItem, 'x' | 'z'>, room: RoomState): WallSide {
  const halfW = room.widthFt / 2;
  const halfL = room.lengthFt / 2;
  const distances: { wall: WallSide; dist: number }[] = [
    { wall: 'north', dist: Math.abs(item.z - -halfL) },
    { wall: 'south', dist: Math.abs(halfL - item.z) },
    { wall: 'west', dist: Math.abs(item.x - -halfW) },
    { wall: 'east', dist: Math.abs(halfW - item.x) },
  ];
  distances.sort((a, b) => a.dist - b.dist);
  return distances[0].wall;
}

export function snapItemToNearestWall(item: RoomItem, room: RoomState): RoomItem {
  const wall = getNearestWall(item, room);
  if (item.mountMode === 'wall') {
    return mountItemOnWall(item, room, wall);
  }

  let rotation = item.rotation;
  if (wall === 'north') rotation = 0;
  else if (wall === 'south') rotation = Math.PI;
  else if (wall === 'west') rotation = Math.PI / 2;
  else if (wall === 'east') rotation = -Math.PI / 2;

  const temp = { ...item, rotation };
  const { w, d } = getEffectiveFootprint(temp);
  const halfW = room.widthFt / 2;
  const halfL = room.lengthFt / 2;

  let x = snapHalfFoot(item.x);
  let z = snapHalfFoot(item.z);

  if (wall === 'north') z = -halfL + d / 2 + 0.1;
  if (wall === 'south') z = halfL - d / 2 - 0.1;
  if (wall === 'west') x = -halfW + w / 2 + 0.1;
  if (wall === 'east') x = halfW - w / 2 - 0.1;

  return clampItemToRoom({ ...temp, x, z }, room);
}

export function mountItemOnWall(
  item: RoomItem,
  room: RoomState,
  wall: WallSide
): RoomItem {
  let rotation = 0;
  if (wall === 'north') rotation = 0;
  else if (wall === 'south') rotation = Math.PI;
  else if (wall === 'west') rotation = Math.PI / 2;
  else if (wall === 'east') rotation = -Math.PI / 2;

  const { w, d } = getEffectiveFootprint({ ...item, rotation });
  const halfW = room.widthFt / 2;
  const halfL = room.lengthFt / 2;

  let x = snapHalfFoot(item.x);
  let z = snapHalfFoot(item.z);

  if (wall === 'north') {
    z = -halfL + d / 2 + 0.08;
    x = Math.min(halfW - w / 2 - 0.25, Math.max(-halfW + w / 2 + 0.25, x));
  } else if (wall === 'south') {
    z = halfL - d / 2 - 0.08;
    x = Math.min(halfW - w / 2 - 0.25, Math.max(-halfW + w / 2 + 0.25, x));
  } else if (wall === 'west') {
    x = -halfW + w / 2 + 0.08;
    z = Math.min(halfL - d / 2 - 0.25, Math.max(-halfL + d / 2 + 0.25, z));
  } else if (wall === 'east') {
    x = halfW - w / 2 - 0.08;
    z = Math.min(halfL - d / 2 - 0.25, Math.max(-halfL + d / 2 + 0.25, z));
  }

  const defaultY = item.type === 'shelf' ? 5.2 : 4.2;
  return {
    ...item,
    mountMode: 'wall',
    wallSide: wall,
    mountHeightFt: item.mountHeightFt ?? defaultY,
    rotation,
    x,
    z,
  };
}

export function supportsWallMount(type: FurnitureCategory): boolean {
  return type === 'tv' || type === 'shelf';
}

function getYBounds(item: RoomItem): { minY: number; maxY: number } {
  if (item.mountMode === 'wall') {
    const centerY = item.mountHeightFt ?? (item.type === 'shelf' ? 5.2 : 4.2);
    return {
      minY: centerY - item.heightFt / 2,
      maxY: centerY + item.heightFt / 2,
    };
  }
  return { minY: 0, maxY: item.heightFt };
}

function getOpeningFloorBox(opening: WallOpening, room: RoomState): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  const halfW = room.widthFt / 2;
  const halfL = room.lengthFt / 2;
  const clearance = opening.type === 'door' ? 2.6 : 0.75;

  if (opening.wall === 'north' || opening.wall === 'south') {
    const cx = -halfW + opening.offsetRatio * room.widthFt;
    const minX = cx - opening.widthFt / 2;
    const maxX = cx + opening.widthFt / 2;
    if (opening.wall === 'north') {
      return { minX, maxX, minZ: -halfL, maxZ: -halfL + clearance };
    }
    return { minX, maxX, minZ: halfL - clearance, maxZ: halfL };
  }

  const cz = -halfL + opening.offsetRatio * room.lengthFt;
  const minZ = cz - opening.widthFt / 2;
  const maxZ = cz + opening.widthFt / 2;
  if (opening.wall === 'west') {
    return { minX: -halfW, maxX: -halfW + clearance, minZ, maxZ };
  }
  return { minX: halfW - clearance, maxX: halfW, minZ, maxZ };
}

function boxesOverlap2D(
  a: { minX: number; maxX: number; minZ: number; maxZ: number },
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  margin = 0.02
): boolean {
  return (
    a.minX < b.maxX - margin &&
    a.maxX > b.minX + margin &&
    a.minZ < b.maxZ - margin &&
    a.maxZ > b.minZ + margin
  );
}

function getItemBox(item: RoomItem) {
  const { w, d } = getEffectiveFootprint(item);
  return {
    minX: item.x - w / 2,
    maxX: item.x + w / 2,
    minZ: item.z - d / 2,
    maxZ: item.z + d / 2,
  };
}

function aabbGap(
  a: { minX: number; maxX: number; minZ: number; maxZ: number },
  b: { minX: number; maxX: number; minZ: number; maxZ: number }
): number {
  const dx = Math.max(0, a.minX - b.maxX, b.minX - a.maxX);
  const dz = Math.max(0, a.minZ - b.maxZ, b.minZ - a.maxZ);
  return Math.hypot(dx, dz);
}

export function analyzeSpatialLayout(room: RoomState): SpatialStats {
  const floorAreaSqFt = Number((room.widthFt * room.lengthFt).toFixed(1));
  const floorItems = room.items.filter(
    (item) => item.type !== 'rug' && item.mountMode !== 'wall'
  );

  const occupiedSqFt = Number(
    floorItems.reduce((sum, item) => sum + item.widthFt * item.depthFt, 0).toFixed(1)
  );
  const floorUsagePct = Math.min(
    100,
    Math.round((occupiedSqFt / Math.max(1, floorAreaSqFt)) * 100)
  );

  const issues: SpatialIssue[] = [];
  const halfW = room.widthFt / 2;
  const halfL = room.lengthFt / 2;

  // 1. Out of bounds checks
  for (const item of room.items) {
    const box = getItemBox(item);
    if (
      box.minX < -halfW - 0.1 ||
      box.maxX > halfW + 0.1 ||
      box.minZ < -halfL - 0.1 ||
      box.maxZ > halfL + 0.1
    ) {
      issues.push({
        id: `bounds-${item.id}`,
        severity: 'error',
        itemIds: [item.id],
        message: `${item.label} extends outside the room walls.`,
      });
    }
  }

  // 2. Pairwise collisions & walkway clearance (< 24" / 2.0 ft)
  const solidItems = room.items.filter((i) => i.type !== 'rug');
  const pairAllowance = new Set(['desk+chair', 'chair+desk', 'sofa+table', 'table+sofa', 'tv+table', 'table+tv']);

  for (let i = 0; i < solidItems.length; i++) {
    for (let j = i + 1; j < solidItems.length; j++) {
      const a = solidItems[i];
      const b = solidItems[j];
      const boxA = getItemBox(a);
      const boxB = getItemBox(b);
      const yA = getYBounds(a);
      const yB = getYBounds(b);
      const yOverlaps = yA.minY < yB.maxY - 0.05 && yA.maxY > yB.minY + 0.05;

      // Allow TV on top of a console/table if mounted above or resting nicely
      const tvOnConsole =
        ((a.type === 'tv' && b.type === 'table') || (b.type === 'tv' && a.type === 'table')) &&
        (a.mountMode === 'wall' || b.mountMode === 'wall');

      if (boxesOverlap2D(boxA, boxB, 0.06) && yOverlaps && !tvOnConsole) {
        issues.push({
          id: `overlap-${a.id}-${b.id}`,
          severity: 'error',
          itemIds: [a.id, b.id],
          message: `${a.label} overlaps with ${b.label}.`,
        });
        continue;
      }

      if (a.mountMode === 'wall' || b.mountMode === 'wall') continue;
      if (pairAllowance.has(`${a.type}+${b.type}`)) continue;

      const gap = aabbGap(boxA, boxB);
      if (gap > 0.25 && gap < 2.0) {
        issues.push({
          id: `walkway-${a.id}-${b.id}`,
          severity: 'warning',
          itemIds: [a.id, b.id],
          message: `Tight walkway (${feetToInches(gap)}") between ${a.label} and ${b.label} — aim for 24"+.`,
        });
      }
    }
  }

  // 3. Door swing clearance checks
  for (const opening of room.openings) {
    if (opening.type !== 'door') continue;
    const doorBox = getOpeningFloorBox(opening, room);
    for (const item of floorItems) {
      const itemBox = getItemBox(item);
      if (boxesOverlap2D(doorBox, itemBox, 0.05)) {
        issues.push({
          id: `door-${opening.id}-${item.id}`,
          severity: 'error',
          itemIds: [item.id],
          message: `${item.label} blocks the door swing clearance (< 24").`,
        });
      }
    }
  }

  return {
    floorAreaSqFt,
    occupiedSqFt,
    floorUsagePct,
    issues,
  };
}

export function applyLayoutUpdates(
  room: RoomState,
  updates: LayoutUpdate[] = [],
  addItems: NewItemSpec[] = []
): RoomState {
  const updateMap = new Map(updates.map((u) => [u.itemId, u]));
  const nextItems = room.items.map((item) => {
    const patch = updateMap.get(item.id);
    if (!patch) return item;
    let next: RoomItem = {
      ...item,
      x: patch.x,
      z: patch.z,
      rotation: patch.rotation ?? item.rotation,
      mountMode: patch.mountMode ?? item.mountMode,
      wallSide: patch.wallSide ?? item.wallSide,
    };
    if (next.mountMode === 'wall') {
      next = mountItemOnWall(next, room, next.wallSide ?? getNearestWall(next, room));
    } else {
      next = clampItemToRoom(next, room);
    }
    return next;
  });

  const spawnedItems: RoomItem[] = addItems.map((spec, idx) => {
    const base: RoomItem = {
      id: `ai-add-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      type: spec.type,
      label: spec.label,
      source: 'new-purchase',
      priceUsd: spec.priceUsd,
      x: spec.x,
      z: spec.z,
      widthFt: Math.min(12, Math.max(0.4, spec.widthFt)),
      depthFt: Math.min(12, Math.max(0.3, spec.depthFt)),
      heightFt: Math.min(8, Math.max(0.1, spec.heightFt)),
      rotation: spec.rotation ?? 0,
      color: spec.color,
      mountMode: spec.mountMode === 'wall' ? 'wall' : 'floor',
      wallSide: spec.wallSide,
    };
    if (base.mountMode === 'wall') {
      return mountItemOnWall(base, room, base.wallSide ?? getNearestWall(base, room));
    }
    return clampItemToRoom(base, room);
  });

  return { ...room, items: [...nextItems, ...spawnedItems] };
}
