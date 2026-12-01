'use client';

import React from 'react';
import {
  AlignCenter,
  Monitor,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  feetToInches,
  formatFeetInches,
  supportsWallMount,
} from '@/lib/spatial';
import { RoomItem, WallSide } from '@/types/room';

interface SelectedItemBarProps {
  item: RoomItem;
  onRotate90: () => void;
  onSnapToWall: () => void;
  onToggleWallMount: (wall?: WallSide) => void;
  onDelete: () => void;
  onClose: () => void;
}

const WALLS: WallSide[] = ['north', 'east', 'south', 'west'];

export function SelectedItemBar({
  item,
  onRotate90,
  onSnapToWall,
  onToggleWallMount,
  onDelete,
  onClose,
}: SelectedItemBarProps) {
  const canWallMount = supportsWallMount(item.type);
  const isWallMounted = item.mountMode === 'wall';

  return (
    <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 shadow-xl shadow-slate-900/10 backdrop-blur-xl">
      <div className="pr-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-slate-900">{item.label}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              item.source === 'new-purchase'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {item.source === 'new-purchase' ? 'New Buy' : 'Existing'}
          </span>
        </div>
        <div className="text-[11px] text-slate-500">
          {formatFeetInches(item.widthFt)} × {formatFeetInches(item.depthFt)} ×{' '}
          {formatFeetInches(item.heightFt)} ({feetToInches(item.widthFt)}&quot; W)
        </div>
      </div>

      <div className="h-7 w-px bg-slate-200" />

      <button
        onClick={onRotate90}
        className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
      >
        <RotateCw className="h-3.5 w-3.5" />
        Rotate 90°
      </button>

      <button
        onClick={onSnapToWall}
        className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
      >
        <AlignCenter className="h-3.5 w-3.5" />
        Snap to Wall
      </button>

      {canWallMount && (
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            onClick={() => onToggleWallMount()}
            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
              isWallMounted
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <Monitor className="h-3 w-3" />
            {isWallMounted ? 'Wall-Mounted' : 'On Stand'}
          </button>
          {isWallMounted && (
            <div className="flex items-center gap-0.5 pl-1">
              {WALLS.map((w) => (
                <button
                  key={w}
                  onClick={() => onToggleWallMount(w)}
                  title={`Mount on ${w} wall`}
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase transition ${
                    item.wallSide === w
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  {w[0]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        onClick={onDelete}
        title="Delete item"
        className="flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-100"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>

      <button
        onClick={onClose}
        title="Deselect"
        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
