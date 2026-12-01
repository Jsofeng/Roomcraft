'use client';

import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  ExternalLink,
  Layers,
  Loader2,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
} from 'lucide-react';
import { QUICK_ADD_CATALOG, SAMPLE_ROOMS } from '@/lib/presets';
import { feetToInches, formatFeetInches } from '@/lib/spatial';
import { FloorStyle, RoomItem, RoomState } from '@/types/room';

interface LeftStudioPanelProps {
  room: RoomState;
  selectedId: string | null;
  analyzingPhoto: boolean;
  scanStatus: string | null;
  onUploadPhoto: (file: File) => void;
  onSelectPreset: (presetId: string) => void;
  onUpdateRoomMeta: (patch: Partial<RoomState>) => void;
  onQuickAddItem: (template: (typeof QUICK_ADD_CATALOG)[number]) => void;
  onSelectItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
}

const FLOOR_OPTIONS: { id: FloorStyle; label: string; swatch: string }[] = [
  { id: 'oak', label: 'Oak', swatch: '#d8bc96' },
  { id: 'walnut', label: 'Walnut', swatch: '#9a714f' },
  { id: 'concrete', label: 'Concrete', swatch: '#cfd4dc' },
  { id: 'light-tile', label: 'Tile', swatch: '#eae8e2' },
];

export function LeftStudioPanel({
  room,
  selectedId,
  analyzingPhoto,
  scanStatus,
  onUploadPhoto,
  onSelectPreset,
  onUpdateRoomMeta,
  onQuickAddItem,
  onSelectItem,
  onDeleteItem,
}: LeftStudioPanelProps) {
  const [tab, setTab] = useState<'room' | 'catalog' | 'cart'>('room');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const newPurchases = room.items.filter((i) => i.source === 'new-purchase');
  const existingItems = room.items.filter((i) => i.source === 'existing');
  const totalCartUsd = newPurchases.reduce((sum, i) => sum + (i.priceUsd || 0), 0);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadPhoto(file);
      e.target.value = '';
    }
  };

  return (
    <aside className="pointer-events-auto flex max-h-[calc(100vh-11rem)] w-80 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/92 shadow-xl shadow-slate-900/5 backdrop-blur-xl">
      {/* Tabs */}
      <div className="grid grid-cols-3 border-b border-slate-100 bg-slate-50/70 p-1">
        <button
          onClick={() => setTab('room')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            tab === 'room'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          Room
        </button>
        <button
          onClick={() => setTab('catalog')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            tab === 'catalog'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Catalog
        </button>
        <button
          onClick={() => setTab('cart')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            tab === 'cart'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          Cart
          {newPurchases.length > 0 && (
            <span className="rounded-full bg-emerald-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
              {newPurchases.length}
            </span>
          )}
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
        {tab === 'room' && (
          <>
            {/* Photo -> 3D Scanner */}
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Photo → 3D Room
                </span>
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                  Gemini Vision
                </span>
              </div>
              <p className="mb-2.5 text-[11px] leading-relaxed text-slate-500">
                Upload a photo of your room to auto-model dimensions, windows, doors & existing furniture.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={analyzingPhoto}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {analyzingPhoto ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Scanning Room...
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5" />
                    Upload Room Photo
                  </>
                )}
              </button>
              {scanStatus && (
                <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-slate-600 shadow-xs">
                  {scanStatus}
                </p>
              )}
            </div>

            {/* 1-Click Sample Presets */}
            <div>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Sample Rooms
              </h3>
              <div className="space-y-1.5">
                {SAMPLE_ROOMS.map((preset) => {
                  const active = room.name === preset.room.name;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => onSelectPreset(preset.id)}
                      className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-sky-500 bg-sky-50/70'
                          : 'border-slate-200/80 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate text-xs font-semibold text-slate-800">
                          {preset.title}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          {preset.subtitle}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                        {preset.dimensionsLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Room Dimensions & Floor */}
            <div className="space-y-2.5 border-t border-slate-100 pt-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Room Dimensions & Floor
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <label className="rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 py-1.5">
                  <span className="block text-[10px] font-medium text-slate-500">
                    Width (ft)
                  </span>
                  <input
                    type="number"
                    min={8}
                    max={28}
                    step={0.5}
                    value={room.widthFt}
                    onChange={(e) =>
                      onUpdateRoomMeta({
                        widthFt: Math.min(28, Math.max(8, Number(e.target.value) || 12)),
                      })
                    }
                    className="w-full bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
                  />
                </label>
                <label className="rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 py-1.5">
                  <span className="block text-[10px] font-medium text-slate-500">
                    Length (ft)
                  </span>
                  <input
                    type="number"
                    min={8}
                    max={30}
                    step={0.5}
                    value={room.lengthFt}
                    onChange={(e) =>
                      onUpdateRoomMeta({
                        lengthFt: Math.min(30, Math.max(8, Number(e.target.value) || 14)),
                      })
                    }
                    className="w-full bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
                  />
                </label>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {FLOOR_OPTIONS.map((fl) => (
                  <button
                    key={fl.id}
                    onClick={() => onUpdateRoomMeta({ floorStyle: fl.id })}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 text-[10px] font-medium transition ${
                      room.floorStyle === fl.id
                        ? 'border-sky-500 bg-sky-50 text-sky-800'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-black/10"
                      style={{ backgroundColor: fl.swatch }}
                    />
                    {fl.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'catalog' && (
          <div className="space-y-2">
            <p className="text-[11px] text-slate-500">
              Click any item below to drop a scaled 3D model into your room as a new purchase:
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {QUICK_ADD_CATALOG.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => onQuickAddItem(item)}
                  className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-left transition hover:border-sky-400 hover:bg-sky-50/40"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-800">{item.label}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatFeetInches(item.widthFt)} × {formatFeetInches(item.depthFt)} ×{' '}
                      {formatFeetInches(item.heightFt)}
                      {item.mountMode === 'wall' ? ' • Wall-mountable' : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.priceUsd && (
                      <span className="text-xs font-semibold text-slate-700">
                        ${item.priceUsd}
                      </span>
                    )}
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'cart' && (
          <div className="space-y-4">
            {/* New Purchases */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  New Purchases ({newPurchases.length})
                </h3>
                <span className="text-xs font-bold text-slate-900">
                  ${totalCartUsd.toLocaleString()}
                </span>
              </div>

              {newPurchases.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3 text-center text-[11px] text-slate-500">
                  Paste a product URL above or add items from the Catalog to build your shopping plan.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {newPurchases.map((item) => (
                    <ItemCartRow
                      key={item.id}
                      item={item}
                      selected={item.id === selectedId}
                      onSelect={() => onSelectItem(item.id)}
                      onDelete={() => onDeleteItem(item.id)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Existing Room Items */}
            <div>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Existing Room Items ({existingItems.length})
              </h3>
              <div className="space-y-1.5">
                {existingItems.map((item) => (
                  <ItemCartRow
                    key={item.id}
                    item={item}
                    selected={item.id === selectedId}
                    onSelect={() => onSelectItem(item.id)}
                    onDelete={() => onDeleteItem(item.id)}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

function ItemCartRow({
  item,
  selected,
  onSelect,
  onDelete,
}: {
  item: RoomItem;
  selected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      onClick={onSelect}
      className={`flex cursor-pointer items-center justify-between rounded-xl border p-2.5 transition ${
        selected
          ? 'border-sky-500 bg-sky-50/70'
          : 'border-slate-200/80 bg-white hover:border-slate-300'
      }`}
    >
      <div className="min-w-0 flex-1 pr-2">
        <div className="flex items-center gap-1.5">
          {selected && <Check className="h-3 w-3 shrink-0 text-sky-600" />}
          <span className="truncate text-xs font-semibold text-slate-800">{item.label}</span>
        </div>
        <div className="text-[10px] text-slate-500">
          {feetToInches(item.widthFt)}&quot; × {feetToInches(item.depthFt)}&quot; ×{' '}
          {feetToInches(item.heightFt)}&quot;
          {item.priceUsd ? ` • $${item.priceUsd}` : ''}
        </div>
      </div>

      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        {item.productUrl && (
          <a
            href={item.productUrl}
            target="_blank"
            rel="noreferrer"
            title="Open product page"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
        <button
          onClick={onDelete}
          title="Remove item"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
