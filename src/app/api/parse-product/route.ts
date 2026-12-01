import { NextRequest, NextResponse } from 'next/server';
import { extractJsonFromText, GEMINI_MODEL, getGeminiClient } from '@/lib/gemini';
import { FurnitureCategory } from '@/types/room';

interface ParsedProductResponse {
  label: string;
  type: FurnitureCategory;
  widthIn: number;
  depthIn: number;
  heightIn: number;
  priceUsd: number;
  color?: string;
  suggestedMountMode: 'floor' | 'wall';
}

const VALID_TYPES = new Set<FurnitureCategory>([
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

async function tryFetchPageMeta(rawUrl: string): Promise<{
  title?: string;
  description?: string;
  priceHint?: number;
}> {
  try {
    const res = await fetch(rawUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return {};
    const html = (await res.text()).slice(0, 80000);
    const titleMatch =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const descMatch =
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
    const priceMatch =
      html.match(/["']price["']\s*:\s*["']?(\d+(?:\.\d{1,2})?)["']?/i) ||
      html.match(/\$(\d{2,4}(?:\.\d{2})?)/);

    return {
      title: titleMatch?.[1]?.trim(),
      description: descMatch?.[1]?.trim(),
      priceHint: priceMatch ? Math.round(Number(priceMatch[1])) : undefined,
    };
  } catch {
    return {};
  }
}

function cleanSlugText(input: string): string {
  try {
    const url = new URL(input);
    const parts = url.pathname
      .split('/')
      .filter((p) => p && p.length > 2 && !/^(dp|gp|site|p|us|en|product|shop)$/i.test(p));
    const readable = parts
      .join(' ')
      .replace(/[-_]+/g, ' ')
      .replace(/\b[A-Z0-9]{8,}\b/g, '')
      .trim();
    return readable || url.hostname;
  } catch {
    return input.trim();
  }
}

function fallbackParseProduct(input: string, metaTitle?: string, priceHint?: number): ParsedProductResponse {
  const sourceText = `${metaTitle || ''} ${cleanSlugText(input)} ${input}`.toLowerCase();

  // Extract explicit diagonal or width inches if mentioned
  const inchMatch = sourceText.match(/(\d{2,3})\s*(?:-|\s)?(?:in|inch|inches|"|class)/i);
  const explicitInches = inchMatch ? Number(inchMatch[1]) : null;

  if (/\b(tv|oled|qled|television|bravia|roku|frame)\b/.test(sourceText)) {
    const diag = explicitInches && explicitInches >= 32 && explicitInches <= 100 ? explicitInches : 65;
    const widthIn = Math.round(diag * 0.875);
    const heightIn = Math.round(diag * 0.5);
    return {
      label: metaTitle?.slice(0, 48) || `${diag}" 4K Smart TV`,
      type: 'tv',
      widthIn,
      depthIn: 3,
      heightIn,
      priceUsd: priceHint || Math.round(diag * 22),
      suggestedMountMode: 'wall',
    };
  }

  if (/\b(sofa|couch|sectional|loveseat|finnala|kivik)\b/.test(sourceText)) {
    const isSectional = /sectional/.test(sourceText);
    return {
      label: metaTitle?.slice(0, 48) || (isSectional ? 'L-Shaped Sectional Sofa' : '3-Seat Lounge Sofa'),
      type: 'sofa',
      widthIn: isSectional ? 104 : explicitInches || 86,
      depthIn: isSectional ? 62 : 37,
      heightIn: 33,
      priceUsd: priceHint || (isSectional ? 1499 : 949),
      color: '#6b7780',
      suggestedMountMode: 'floor',
    };
  }

  if (/\b(desk|karlby|uplift|workstation|standing)\b/.test(sourceText)) {
    const widthIn = explicitInches && explicitInches >= 36 && explicitInches <= 96 ? explicitInches : 60;
    return {
      label: metaTitle?.slice(0, 48) || `${widthIn}" Studio Desk`,
      type: 'desk',
      widthIn,
      depthIn: 30,
      heightIn: 30,
      priceUsd: priceHint || 549,
      color: '#c29b6c',
      suggestedMountMode: 'floor',
    };
  }

  if (/\b(bed|mattress|malm|king|queen|twin)\b/.test(sourceText)) {
    const isKing = /king/.test(sourceText);
    return {
      label: metaTitle?.slice(0, 48) || (isKing ? 'King Bed Frame' : 'Queen Bed Frame'),
      type: 'bed',
      widthIn: isKing ? 78 : 62,
      depthIn: 82,
      heightIn: 38,
      priceUsd: priceHint || 799,
      color: '#cbd5e1',
      suggestedMountMode: 'floor',
    };
  }

  if (/\b(bookshelf|bookcase|billy|kallax)\b/.test(sourceText)) {
    return {
      label: metaTitle?.slice(0, 48) || 'Tall Bookshelf',
      type: 'bookshelf',
      widthIn: 36,
      depthIn: 14,
      heightIn: 74,
      priceUsd: priceHint || 229,
      color: '#a98467',
      suggestedMountMode: 'floor',
    };
  }

  if (/\b(shelf|floating shelf|wall shelf)\b/.test(sourceText)) {
    return {
      label: metaTitle?.slice(0, 48) || 'Floating Wall Shelf',
      type: 'shelf',
      widthIn: explicitInches || 42,
      depthIn: 10,
      heightIn: 8,
      priceUsd: priceHint || 89,
      color: '#b08968',
      suggestedMountMode: 'wall',
    };
  }

  if (/\b(chair|aeron|ergonomic|armchair|recliner)\b/.test(sourceText)) {
    return {
      label: metaTitle?.slice(0, 48) || 'Accent / Task Chair',
      type: 'chair',
      widthIn: 28,
      depthIn: 28,
      heightIn: 36,
      priceUsd: priceHint || 349,
      color: '#475569',
      suggestedMountMode: 'floor',
    };
  }

  if (/\b(lamp|light|floor lamp)\b/.test(sourceText)) {
    return {
      label: metaTitle?.slice(0, 48) || 'Modern Floor Lamp',
      type: 'lamp',
      widthIn: 16,
      depthIn: 16,
      heightIn: 66,
      priceUsd: priceHint || 149,
      suggestedMountMode: 'floor',
    };
  }

  if (/\b(plant|fig|monstera|olive|tree)\b/.test(sourceText)) {
    return {
      label: metaTitle?.slice(0, 48) || 'Indoor Potted Plant',
      type: 'plant',
      widthIn: 20,
      depthIn: 20,
      heightIn: 58,
      priceUsd: priceHint || 119,
      suggestedMountMode: 'floor',
    };
  }

  if (/\b(rug|carpet)\b/.test(sourceText)) {
    return {
      label: metaTitle?.slice(0, 48) || 'Area Rug (6x9 ft)',
      type: 'rug',
      widthIn: 108,
      depthIn: 72,
      heightIn: 1,
      priceUsd: priceHint || 249,
      color: '#dfd8cc',
      suggestedMountMode: 'floor',
    };
  }

  if (/\b(table|console|stand|nightstand|coffee)\b/.test(sourceText)) {
    return {
      label: metaTitle?.slice(0, 48) || 'Media Console / Table',
      type: 'table',
      widthIn: explicitInches || 58,
      depthIn: 18,
      heightIn: 22,
      priceUsd: priceHint || 329,
      color: '#8c6239',
      suggestedMountMode: 'floor',
    };
  }

  const label = (metaTitle || cleanSlugText(input)).slice(0, 44) || 'Custom Furniture';
  return {
    label,
    type: 'custom',
    widthIn: explicitInches || 42,
    depthIn: 22,
    heightIn: 30,
    priceUsd: priceHint || 299,
    color: '#94a3b8',
    suggestedMountMode: 'floor',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { input?: string };
    const input = body.input?.trim();
    if (!input) {
      return NextResponse.json({ error: 'Please enter a product link or name.' }, { status: 400 });
    }

    const isUrl = /^https?:\/\//i.test(input);
    const meta = isUrl ? await tryFetchPageMeta(input) : {};

    const ai = getGeminiClient();
    if (!ai) {
      const product = fallbackParseProduct(input, meta.title, meta.priceHint);
      return NextResponse.json({
        product,
        productUrl: isUrl ? input : undefined,
        usedFallback: true,
      });
    }

    const prompt = `You parse furniture/electronics links or names into exact real-world 3D bounding dimensions in inches.
User input: "${input}"
Fetched page title: "${meta.title || 'unavailable'}"
Fetched description: "${meta.description || 'unavailable'}"
Price hint: ${meta.priceHint ?? 'unknown'}

Return ONLY valid JSON (no markdown) with this schema:
{
  "label": "Clean concise product name (max 45 chars)",
  "type": "tv" | "sofa" | "desk" | "bed" | "bookshelf" | "plant" | "rug" | "lamp" | "chair" | "table" | "shelf" | "custom",
  "widthIn": number (realistic product width in inches),
  "depthIn": number (realistic product depth in inches),
  "heightIn": number (realistic product height in inches),
  "priceUsd": number (realistic retail price in USD),
  "color": "#hex6" (neutral realistic primary material hex),
  "suggestedMountMode": "wall" | "floor" ("wall" for TVs and wall shelves, "floor" otherwise)
}`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const parsed = extractJsonFromText<Partial<ParsedProductResponse>>(response.text || '');
    if (!parsed || !parsed.label) {
      const product = fallbackParseProduct(input, meta.title, meta.priceHint);
      return NextResponse.json({
        product,
        productUrl: isUrl ? input : undefined,
        usedFallback: true,
      });
    }

    const product: ParsedProductResponse = {
      label: String(parsed.label).slice(0, 48),
      type: VALID_TYPES.has(parsed.type as FurnitureCategory)
        ? (parsed.type as FurnitureCategory)
        : 'custom',
      widthIn: Math.min(144, Math.max(6, Number(parsed.widthIn) || 48)),
      depthIn: Math.min(120, Math.max(2, Number(parsed.depthIn) || 20)),
      heightIn: Math.min(108, Math.max(1, Number(parsed.heightIn) || 30)),
      priceUsd: Math.max(0, Math.round(Number(parsed.priceUsd) || meta.priceHint || 299)),
      color: typeof parsed.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.color)
        ? parsed.color
        : undefined,
      suggestedMountMode: parsed.suggestedMountMode === 'wall' ? 'wall' : 'floor',
    };

    return NextResponse.json({
      product,
      productUrl: isUrl ? input : undefined,
      usedFallback: false,
    });
  } catch (err) {
    console.error('parse-product error:', err);
    return NextResponse.json(
      { error: 'Failed to parse product details.' },
      { status: 500 }
    );
  }
}
