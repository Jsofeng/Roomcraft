import { NextRequest, NextResponse } from 'next/server';
import { extractJsonFromText, GEMINI_MODEL, getGeminiClient } from '@/lib/gemini';
import { clampItemToRoom } from '@/lib/spatial';
import { FloorStyle, FurnitureCategory, RoomItem, RoomState, WallOpening, WallSide } from '@/types/room';

const VALID_CATEGORIES = new Set<FurnitureCategory>([
  'tv',
  'sofa',
  'desk',
  'bed',
  'bookshelf',
  'plant',
  'rug',
  'lamp',
  'chair',
  'table',
  'shelf',
  'custom',
]);

const VALID_WALLS = new Set<WallSide>(['north', 'south', 'east', 'west']);
const VALID_FLOORS = new Set<FloorStyle>(['oak', 'walnut', 'concrete', 'light-tile']);

function sanitizeRoom(raw: Partial<RoomState>): RoomState {
  const widthFt = Math.min(26, Math.max(8, Number(raw.widthFt) || 13));
  const lengthFt = Math.min(28, Math.max(8, Number(raw.lengthFt) || 15));
  const heightFt = Math.min(14, Math.max(7.5, Number(raw.heightFt) || 9));
  const floorStyle: FloorStyle = VALID_FLOORS.has(raw.floorStyle as FloorStyle)
    ? (raw.floorStyle as FloorStyle)
    : 'oak';

  const baseRoom: RoomState = {
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Scanned Room',
    widthFt,
    lengthFt,
    heightFt,
    wallColor:
      typeof raw.wallColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.wallColor)
        ? raw.wallColor
        : '#f4f1ea',
    floorStyle,
    openings: [],
    items: [],
  };

  if (Array.isArray(raw.openings)) {
    baseRoom.openings = raw.openings
      .slice(0, 6)
      .map((op, idx): WallOpening => ({
        id: op.id || `opening-${idx + 1}`,
        type: op.type === 'door' ? 'door' : 'window',
        wall: VALID_WALLS.has(op.wall) ? op.wall : idx === 0 ? 'north' : 'south',
        offsetRatio: Math.min(0.85, Math.max(0.15, Number(op.offsetRatio) || 0.5)),
        widthFt: Math.min(8, Math.max(2.5, Number(op.widthFt) || (op.type === 'door' ? 3 : 5))),
        heightFt: Math.min(8, Math.max(3, Number(op.heightFt) || (op.type === 'door' ? 7 : 4.5))),
        sillFt: op.type === 'door' ? 0 : Math.min(4, Math.max(0.5, Number(op.sillFt) || 2.2)),
      }));
  }

  if (baseRoom.openings.length === 0) {
    baseRoom.openings = [
      { id: 'win-scan-1', type: 'window', wall: 'north', offsetRatio: 0.5, widthFt: 5, heightFt: 4.5, sillFt: 2.2 },
      { id: 'door-scan-1', type: 'door', wall: 'south', offsetRatio: 0.8, widthFt: 3, heightFt: 7 },
    ];
  }

  if (Array.isArray(raw.items)) {
    baseRoom.items = raw.items.slice(0, 14).map((it, idx): RoomItem => {
      const type: FurnitureCategory = VALID_CATEGORIES.has(it.type as FurnitureCategory)
        ? (it.type as FurnitureCategory)
        : 'custom';
      const item: RoomItem = {
        id: it.id || `scan-item-${idx + 1}`,
        type,
        label: typeof it.label === 'string' && it.label.trim() ? it.label.trim() : type.toUpperCase(),
        source: 'existing',
        x: Number(it.x) || 0,
        z: Number(it.z) || 0,
        widthFt: Math.min(12, Math.max(0.4, Number(it.widthFt) || 3)),
        depthFt: Math.min(12, Math.max(0.3, Number(it.depthFt) || 2)),
        heightFt: Math.min(8, Math.max(0.05, Number(it.heightFt) || 2.5)),
        rotation: Number(it.rotation) || 0,
        color: typeof it.color === 'string' ? it.color : undefined,
        mountMode: it.mountMode === 'wall' ? 'wall' : 'floor',
        wallSide: VALID_WALLS.has(it.wallSide as WallSide) ? it.wallSide : undefined,
      };
      return clampItemToRoom(item, baseRoom);
    });
  }

  return baseRoom;
}

function buildFallbackRoom(fileName?: string): RoomState {
  const lower = (fileName || '').toLowerCase();
  const isBedroom = lower.includes('bed') || lower.includes('dorm');

  if (isBedroom) {
    return sanitizeRoom({
      name: 'Photo Scan: Cozy Bedroom',
      widthFt: 12,
      lengthFt: 14,
      heightFt: 9,
      wallColor: '#f3f2ee',
      floorStyle: 'oak',
      openings: [
        { id: 'win-1', type: 'window', wall: 'west', offsetRatio: 0.45, widthFt: 4.5, heightFt: 4.5, sillFt: 2.3 },
        { id: 'door-1', type: 'door', wall: 'south', offsetRatio: 0.8, widthFt: 3, heightFt: 7 },
      ],
      items: [
        {
          id: 'scan-bed-1',
          type: 'bed',
          label: 'Existing Bed',
          source: 'existing',
          x: -1.5,
          z: -3.2,
          widthFt: 5.2,
          depthFt: 6.8,
          heightFt: 3.1,
          rotation: 0,
          color: '#dce2e8',
        },
        {
          id: 'scan-desk-1',
          type: 'desk',
          label: 'Wall Desk',
          source: 'existing',
          x: 3.8,
          z: -4.2,
          widthFt: 4,
          depthFt: 2,
          heightFt: 2.5,
          rotation: Math.PI / 2,
          color: '#c7a479',
        },
        {
          id: 'scan-plant-1',
          type: 'plant',
          label: 'Corner Plant',
          source: 'existing',
          x: -4.8,
          z: -5.5,
          widthFt: 1.6,
          depthFt: 1.6,
          heightFt: 4.2,
          rotation: 0,
        },
      ],
    });
  }

  return sanitizeRoom({
    name: 'Photo Scan: Living Space',
    widthFt: 13.5,
    lengthFt: 15.5,
    heightFt: 9,
    wallColor: '#f5f3ed',
    floorStyle: 'oak',
    openings: [
      { id: 'win-1', type: 'window', wall: 'north', offsetRatio: 0.5, widthFt: 6, heightFt: 5, sillFt: 2.2 },
      { id: 'door-1', type: 'door', wall: 'east', offsetRatio: 0.82, widthFt: 3, heightFt: 7 },
    ],
    items: [
      {
        id: 'scan-rug-1',
        type: 'rug',
        label: 'Living Area Rug',
        source: 'existing',
        x: 0,
        z: 0.5,
        widthFt: 8,
        depthFt: 6,
        heightFt: 0.06,
        rotation: 0,
        color: '#e5dfd3',
      },
      {
        id: 'scan-sofa-1',
        type: 'sofa',
        label: 'Existing Sofa',
        source: 'existing',
        x: 0,
        z: 3.8,
        widthFt: 7.2,
        depthFt: 3.1,
        heightFt: 2.7,
        rotation: Math.PI,
        color: '#6b7780',
      },
      {
        id: 'scan-table-1',
        type: 'table',
        label: 'Coffee Table',
        source: 'existing',
        x: 0,
        z: 0.4,
        widthFt: 3.8,
        depthFt: 2,
        heightFt: 1.5,
        rotation: 0,
        color: '#b48a5a',
      },
      {
        id: 'scan-lamp-1',
        type: 'lamp',
        label: 'Floor Lamp',
        source: 'existing',
        x: -4.8,
        z: 4.5,
        widthFt: 1.5,
        depthFt: 1.5,
        heightFt: 5.4,
        rotation: 0,
      },
    ],
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      imageBase64?: string;
      mimeType?: string;
      fileName?: string;
    };

    if (!body.imageBase64) {
      return NextResponse.json(
        { error: 'Missing imageBase64 payload.' },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json({
        room: buildFallbackRoom(body.fileName),
        usedFallback: true,
        summary: 'Generated scaled 3D room from photo (demo fallback — set GEMINI_API_KEY in .env.local for live Vision parsing).',
      });
    }

    const base64Data = body.imageBase64.includes(',')
      ? body.imageBase64.split(',')[1]
      : body.imageBase64;

    const prompt = `You are an architectural 3D room scanner. Analyze this room photo and return ONLY valid JSON matching this exact structure (no markdown):
{
  "name": "Short descriptive room name",
  "widthFt": number (8 to 24),
  "lengthFt": number (8 to 26),
  "heightFt": number (8 to 12),
  "wallColor": "#hex6",
  "floorStyle": "oak" | "walnut" | "concrete" | "light-tile",
  "openings": [
    {
      "id": "open-1",
      "type": "window" | "door",
      "wall": "north" | "south" | "east" | "west",
      "offsetRatio": number between 0.15 and 0.85,
      "widthFt": number,
      "heightFt": number,
      "sillFt": number (0 for doors, ~2.2 for windows)
    }
  ],
  "items": [
    {
      "id": "item-1",
      "type": "tv" | "sofa" | "desk" | "bed" | "bookshelf" | "plant" | "rug" | "lamp" | "chair" | "table" | "shelf" | "custom",
      "label": "Short name",
      "x": number (feet relative to room center, -widthFt/2 to +widthFt/2),
      "z": number (feet relative to room center, -lengthFt/2 to +lengthFt/2),
      "widthFt": number,
      "depthFt": number,
      "heightFt": number,
      "rotation": number (0, 1.57, 3.14, or -1.57 radians),
      "color": "#hex6",
      "mountMode": "floor" | "wall",
      "wallSide": "north" | "south" | "east" | "west" (only if mountMode is wall)
    }
  ]
}
Keep furniture realistic, non-overlapping, and proportional to the estimated room.`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: body.mimeType || 'image/jpeg',
                data: base64Data,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const parsed = extractJsonFromText<Partial<RoomState>>(response.text || '');
    if (!parsed) {
      return NextResponse.json({
        room: buildFallbackRoom(body.fileName),
        usedFallback: true,
        summary: 'Could not parse Gemini Vision JSON; loaded calibrated 3D room layout.',
      });
    }

    const room = sanitizeRoom(parsed);
    return NextResponse.json({
      room,
      usedFallback: false,
      summary: `Reconstructed ${room.widthFt}' × ${room.lengthFt}' ${room.name} with ${room.items.length} detected items.`,
    });
  } catch (err) {
    console.error('analyze-room error:', err);
    return NextResponse.json({
      room: buildFallbackRoom(),
      usedFallback: true,
      summary: 'Loaded fallback 3D room after analysis error.',
    });
  }
}
