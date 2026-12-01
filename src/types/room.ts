export type WallSide = 'north' | 'south' | 'east' | 'west';

export type FloorStyle = 'oak' | 'walnut' | 'concrete' | 'light-tile';

export type LightingPreset = 'morning' | 'golden' | 'night';

export type CameraMode = 'orbit' | 'eye-level';

export type FurnitureCategory =
  | 'tv'
  | 'sofa'
  | 'desk'
  | 'bed'
  | 'bookshelf'
  | 'plant'
  | 'rug'
  | 'lamp'
  | 'chair'
  | 'table'
  | 'shelf'
  | 'custom';

export interface WallOpening {
  id: string;
  type: 'window' | 'door';
  wall: WallSide;
  /** Normalized 0..1 position along the wall from its negative-axis end */
  offsetRatio: number;
  widthFt: number;
  heightFt: number;
  sillFt?: number;
}

export interface RoomItem {
  id: string;
  type: FurnitureCategory;
  label: string;
  source: 'existing' | 'new-purchase';
  productUrl?: string;
  priceUsd?: number;
  /** Center X in feet relative to room center */
  x: number;
  /** Center Z in feet relative to room center */
  z: number;
  widthFt: number;
  depthFt: number;
  heightFt: number;
  /** Rotation around Y axis in radians */
  rotation: number;
  color?: string;
  mountMode?: 'floor' | 'wall';
  wallSide?: WallSide;
  mountHeightFt?: number;
}

export interface RoomState {
  name: string;
  widthFt: number;
  lengthFt: number;
  heightFt: number;
  wallColor: string;
  floorStyle: FloorStyle;
  openings: WallOpening[];
  items: RoomItem[];
}

export interface SpatialIssue {
  id: string;
  severity: 'error' | 'warning';
  itemIds: string[];
  message: string;
}

export interface SpatialStats {
  floorAreaSqFt: number;
  occupiedSqFt: number;
  floorUsagePct: number;
  issues: SpatialIssue[];
}

export interface LayoutUpdate {
  itemId: string;
  label?: string;
  x: number;
  z: number;
  rotation?: number;
  mountMode?: 'floor' | 'wall';
  wallSide?: WallSide;
}

export interface NewItemSpec {
  type: FurnitureCategory;
  label: string;
  x: number;
  z: number;
  widthFt: number;
  depthFt: number;
  heightFt: number;
  rotation?: number;
  color?: string;
  mountMode?: 'floor' | 'wall';
  wallSide?: WallSide;
  priceUsd?: number;
}

export interface AdvisorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  updates?: LayoutUpdate[];
  addItems?: NewItemSpec[];
  suggestionTitle?: string;
  applied?: boolean;
}
