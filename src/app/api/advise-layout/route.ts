import { NextRequest, NextResponse } from 'next/server';
import { extractJsonFromText, GEMINI_MODEL, getGeminiClient } from '@/lib/gemini';
import { analyzeSpatialLayout, clampItemToRoom, mountItemOnWall, snapItemToNearestWall } from '@/lib/spatial';
import { FurnitureCategory, LayoutUpdate, NewItemSpec, RoomState, WallSide } from '@/types/room';

interface AdvisorApiResponse {
  advice: string;
  suggestionTitle: string;
  updates: LayoutUpdate[];
  addItems?: NewItemSpec[];
}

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

function buildFallbackAdvice(question: string, room: RoomState): AdvisorApiResponse {
  const lower = question.toLowerCase();
  const spatial = analyzeSpatialLayout(room);
  const windowWall = room.openings.find((o) => o.type === 'window')?.wall;
  const tv = room.items.find((i) => i.type === 'tv');
  const sofa = room.items.find((i) => i.type === 'sofa');
  const desk = room.items.find((i) => i.type === 'desk');
  const updates: LayoutUpdate[] = [];

  // Best wall for TV: avoid direct window wall & opposite glare if possible
  const wallOrder: WallSide[] = ['east', 'north', 'west', 'south'];
  const nonWindowWalls = wallOrder.filter(
    (w) => !room.openings.some((o) => o.wall === w && o.type === 'door') && w !== windowWall
  );
  const bestTvWall: WallSide = nonWindowWalls[0] || 'north';

  if (/\b(add|put|place|spawn|create|get)\b/.test(lower)) {
    const halfW = room.widthFt / 2;
    const halfL = room.lengthFt / 2;
    if (lower.includes('lamp')) {
      const addItems: NewItemSpec[] = [
        {
          type: 'lamp',
          label: 'Modern Floor Lamp',
          x: halfW - 1.5,
          z: -halfL + 1.5,
          widthFt: 1.5,
          depthFt: 1.5,
          heightFt: 5.5,
          priceUsd: 169,
          mountMode: 'floor',
        },
      ];
      return {
        advice: `Added a **Modern Floor Lamp** in the corner to cast warm ambient light without blocking any walkways.`,
        suggestionTitle: 'Added Floor Lamp',
        updates: [],
        addItems,
      };
    }
    if (lower.includes('tv')) {
      const addItems: NewItemSpec[] = [
        {
          type: 'tv',
          label: '65" 4K OLED TV',
          x: 0,
          z: -halfL + 0.3,
          widthFt: 4.8,
          depthFt: 0.4,
          heightFt: 2.8,
          priceUsd: 1499,
          mountMode: 'wall',
          wallSide: bestTvWall,
        },
      ];
      return {
        advice: `Added and wall-mounted a **65" 4K OLED TV** on the **${bestTvWall} wall** at eye level to minimize window glare.`,
        suggestionTitle: `Mounted TV on ${bestTvWall} wall`,
        updates: [],
        addItems,
      };
    }
    if (lower.includes('plant')) {
      const addItems: NewItemSpec[] = [
        {
          type: 'plant',
          label: 'Indoor Olive Tree',
          x: -halfW + 1.5,
          z: -halfL + 1.5,
          widthFt: 1.8,
          depthFt: 1.8,
          heightFt: 5.0,
          priceUsd: 119,
          mountMode: 'floor',
        },
      ];
      return {
        advice: `Added an **Indoor Olive Tree** in the corner to soften the room geometry.`,
        suggestionTitle: 'Added Indoor Plant',
        updates: [],
        addItems,
      };
    }
  }

  if (lower.includes('tv') || lower.includes('glare') || lower.includes('screen')) {
    if (tv) {
      const mountedTv = mountItemOnWall({ ...tv, x: 0, z: 0 }, room, bestTvWall);
      updates.push({
        itemId: tv.id,
        label: tv.label,
        x: mountedTv.x,
        z: mountedTv.z,
        rotation: mountedTv.rotation,
        mountMode: 'wall',
        wallSide: bestTvWall,
      });

      if (sofa) {
        const viewDist = Math.min(room.lengthFt / 2 - 2.2, 7.5);
        let sx = sofa.x;
        let sz = sofa.z;
        let srot = sofa.rotation;
        if (bestTvWall === 'east') {
          sx = Math.max(-room.widthFt / 2 + 2.2, mountedTv.x - viewDist);
          sz = mountedTv.z;
          srot = -Math.PI / 2;
        } else if (bestTvWall === 'west') {
          sx = Math.min(room.widthFt / 2 - 2.2, mountedTv.x + viewDist);
          sz = mountedTv.z;
          srot = Math.PI / 2;
        } else if (bestTvWall === 'north') {
          sx = mountedTv.x;
          sz = Math.min(room.lengthFt / 2 - 2.2, mountedTv.z + viewDist);
          srot = Math.PI;
        } else {
          sx = mountedTv.x;
          sz = Math.max(-room.lengthFt / 2 + 2.2, mountedTv.z - viewDist);
          srot = 0;
        }
        const clampedSofa = clampItemToRoom({ ...sofa, x: sx, z: sz, rotation: srot }, room);
        updates.push({
          itemId: sofa.id,
          label: sofa.label,
          x: clampedSofa.x,
          z: clampedSofa.z,
          rotation: clampedSofa.rotation,
          mountMode: 'floor',
        });
      }

      return {
        advice: `To cut window glare${windowWall ? ` from your ${windowWall} window` : ''} and free floor space, wall-mount the **${tv.label}** on the **${bestTvWall} wall** at eye level${sofa ? ` and face the **${sofa.label}** ~7–8 ft away` : ''}.`,
        suggestionTitle: `Wall-mount TV on ${bestTvWall} wall`,
        updates,
      };
    }
  }

  if (lower.includes('desk') || lower.includes('work') || lower.includes('setup')) {
    if (desk) {
      const targetWall: WallSide = windowWall || 'north';
      const placedDesk = mountItemOnWall({ ...desk, x: 0, z: 0 }, room, targetWall);
      const floorDesk = clampItemToRoom(
        {
          ...desk,
          mountMode: 'floor',
          x: placedDesk.x,
          z: placedDesk.z,
          rotation: placedDesk.rotation,
        },
        room
      );
      updates.push({
        itemId: desk.id,
        label: desk.label,
        x: floorDesk.x,
        z: floorDesk.z,
        rotation: floorDesk.rotation,
        mountMode: 'floor',
      });
      return {
        advice: `Positioning **${desk.label}** near the **${targetWall} wall** maximizes natural daylight without harsh backlight and keeps the room center open.`,
        suggestionTitle: `Align desk along ${targetWall} wall`,
        updates,
      };
    }
  }

  // General spatial cleanup: fix issues or push major items neatly to perimeter
  if (spatial.issues.length > 0) {
    const firstIssue = spatial.issues[0];
    const targetId = firstIssue.itemIds[0];
    const item = room.items.find((i) => i.id === targetId);
    if (item) {
      const snapped = snapItemToNearestWall(
        { ...item, x: item.x >= 0 ? -room.widthFt / 3 : room.widthFt / 3, z: -room.lengthFt / 4 },
        room
      );
      updates.push({
        itemId: item.id,
        label: item.label,
        x: snapped.x,
        z: snapped.z,
        rotation: snapped.rotation,
      });
      return {
        advice: `I spotted a layout issue (${firstIssue.message}). Moving **${item.label}** toward the perimeter clears the blockage and restores a 24"+ walkway.`,
        suggestionTitle: `Clear ${item.label} blockage`,
        updates,
      };
    }
  }

  // Fallback general perimeter optimization
  const movable = room.items.filter((i) => i.type !== 'rug' && i.mountMode !== 'wall').slice(0, 2);
  for (const item of movable) {
    const snapped = snapItemToNearestWall(item, room);
    updates.push({
      itemId: item.id,
      label: item.label,
      x: snapped.x,
      z: snapped.z,
      rotation: snapped.rotation,
    });
  }

  return {
    advice: `Your ${room.widthFt}' × ${room.lengthFt}' room is using **${spatial.floorUsagePct}%** of floor area. Aligning key pieces cleanly along the walls opens up a continuous 30"+ central walkway.`,
    suggestionTitle: 'Optimize wall alignment & flow',
    updates,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      question?: string;
      room?: RoomState;
    };

    if (!body.question || !body.room) {
      return NextResponse.json(
        { error: 'Question and room state are required.' },
        { status: 400 }
      );
    }

    const { question, room } = body;
    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json({
        ...buildFallbackAdvice(question, room),
        usedFallback: true,
      });
    }

    const spatial = analyzeSpatialLayout(room);
    const prompt = `You are an expert interior architect & ergonomic space planner.
Room dimensions: ${room.widthFt}ft wide (X from -${room.widthFt / 2} to +${room.widthFt / 2}) × ${room.lengthFt}ft long (Z from -${room.lengthFt / 2} to +${room.lengthFt / 2}), ${room.heightFt}ft ceiling.
Openings: ${JSON.stringify(room.openings)}
Current items: ${JSON.stringify(
      room.items.map((i) => ({
        id: i.id,
        type: i.type,
        label: i.label,
        x: i.x,
        z: i.z,
        widthFt: i.widthFt,
        depthFt: i.depthFt,
        rotation: i.rotation,
        mountMode: i.mountMode,
        wallSide: i.wallSide,
      }))
    )}
Current spatial warnings: ${JSON.stringify(spatial.issues.map((s) => s.message))}

User question: "${question}"

Return ONLY valid JSON (no markdown) matching:
{
  "advice": "If adding an item (addItems non-empty), respond in STRICTLY ONE short sentence (under 18 words) confirming where you placed it. Otherwise, 1-2 concise sentences referencing exact items, glare/windows, door clearance, or viewing distance.",
  "suggestionTitle": "Short 3-6 word button label for the layout fix",
  "updates": [
    {
      "itemId": "existing item id from Current items",
      "label": "item label",
      "x": number (inside room bounds),
      "z": number (inside room bounds),
      "rotation": number (radians: 0 facing +z, 3.14 facing -z, 1.57 facing +x, -1.57 facing -x),
      "mountMode": "floor" | "wall",
      "wallSide": "north" | "south" | "east" | "west" (required if mountMode is wall)
    }
  ],
  "addItems": [
    {
      "type": "tv" | "sofa" | "desk" | "bed" | "bookshelf" | "plant" | "rug" | "lamp" | "chair" | "table" | "shelf" | "custom",
      "label": "Short product name",
      "x": number (inside room bounds),
      "z": number (inside room bounds),
      "widthFt": number,
      "depthFt": number,
      "heightFt": number,
      "rotation": number,
      "color": "#hex6",
      "mountMode": "floor" | "wall",
      "wallSide": "north" | "south" | "east" | "west" (only if mountMode is wall),
      "priceUsd": number
    }
  ]
}
If the user asks to add/place/spawn a new item (e.g., "add a lamp", "add a TV", "put a plant"), include it in "addItems" at an ideal non-overlapping spot! Otherwise leave "addItems" as []. Only include existing items in "updates" that should move or rotate. Keep all items inside room bounds and clear of doors.`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const parsed = extractJsonFromText<AdvisorApiResponse>(response.text || '');
    if (!parsed || !parsed.advice) {
      return NextResponse.json({
        ...buildFallbackAdvice(question, room),
        usedFallback: true,
      });
    }

    const validIds = new Set(room.items.map((i) => i.id));
    const updates = Array.isArray(parsed.updates)
      ? parsed.updates.filter((u) => validIds.has(u.itemId))
      : [];

    const addItems: NewItemSpec[] = Array.isArray(parsed.addItems)
      ? parsed.addItems.slice(0, 4).map((item) => ({
          type: VALID_CATEGORIES.has(item.type) ? item.type : 'custom',
          label: String(item.label || item.type || 'New Item').slice(0, 44),
          x: Number(item.x) || 0,
          z: Number(item.z) || 0,
          widthFt: Number(item.widthFt) || 2,
          depthFt: Number(item.depthFt) || 2,
          heightFt: Number(item.heightFt) || 3,
          rotation: Number(item.rotation) || 0,
          color: typeof item.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.color)
            ? item.color
            : undefined,
          mountMode: item.mountMode === 'wall' ? 'wall' : 'floor',
          wallSide: item.wallSide,
          priceUsd: Number(item.priceUsd) || undefined,
        }))
      : [];

    return NextResponse.json({
      advice: parsed.advice,
      suggestionTitle: parsed.suggestionTitle || 'Apply AI Layout',
      updates,
      addItems,
      usedFallback: false,
    });
  } catch (err) {
    console.error('advise-layout error:', err);
    return NextResponse.json(
      { error: 'Advisor failed to generate layout feedback.' },
      { status: 500 }
    );
  }
}
