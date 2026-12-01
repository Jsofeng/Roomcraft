'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Eye,
  Link2,
  Loader2,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Sunset,
} from 'lucide-react';
import { LeftStudioPanel } from '@/components/LeftStudioPanel';
import { RightAdvisorPanel } from '@/components/RightAdvisorPanel';
import { SelectedItemBar } from '@/components/SelectedItemBar';
import { QUICK_ADD_CATALOG, QUICK_PRODUCT_LINKS, SAMPLE_ROOMS } from '@/lib/presets';
import {
  analyzeSpatialLayout,
  applyLayoutUpdates,
  clampItemToRoom,
  getNearestWall,
  inchesToFeet,
  mountItemOnWall,
  snapItemToNearestWall,
} from '@/lib/spatial';
import {
  AdvisorMessage,
  CameraMode,
  LayoutUpdate,
  LightingPreset,
  RoomItem,
  RoomState,
  WallSide,
} from '@/types/room';

const RoomViewport3D = dynamic(
  () => import('@/components/RoomViewport3D').then((m) => m.RoomViewport3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs font-medium text-slate-500">
        Loading 3D Studio...
      </div>
    ),
  }
);

const STORAGE_KEY = 'roomcraft3d-state-v1';

export default function HomePage() {
  const [room, setRoom] = useState<RoomState>(() => SAMPLE_ROOMS[0].room);
  const [hydrated, setHydrated] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lighting, setLighting] = useState<LightingPreset>('morning');
  const [cameraMode, setCameraMode] = useState<CameraMode>('orbit');

  const [productInput, setProductInput] = useState('');
  const [parsingProduct, setParsingProduct] = useState(false);
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [advisorMessages, setAdvisorMessages] = useState<AdvisorMessage[]>([]);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const [showIssuesList, setShowIssuesList] = useState(false);

  // Hydrate from localStorage once on mount
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as RoomState;
          if (parsed && Array.isArray(parsed.items) && parsed.widthFt && parsed.lengthFt) {
            setRoom(parsed);
          }
        }
      } catch {
        // Ignore invalid localStorage payload
      } finally {
        setHydrated(true);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Auto-save room state to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(room));
    } catch {
      // Ignore quota errors
    }
  }, [room, hydrated]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const spatial = useMemo(() => analyzeSpatialLayout(room), [room]);
  const selectedItem = useMemo(
    () => room.items.find((i) => i.id === selectedId) || null,
    [room.items, selectedId]
  );

  const handleUpdateItem = useCallback((updated: RoomItem) => {
    setRoom((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === updated.id ? updated : item)),
    }));
  }, []);

  const handleDeleteItem = useCallback(
    (id: string) => {
      setRoom((prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.id !== id),
      }));
      if (selectedId === id) setSelectedId(null);
    },
    [selectedId]
  );

  const handleSelectPreset = useCallback((presetId: string) => {
    const preset = SAMPLE_ROOMS.find((p) => p.id === presetId);
    if (!preset) return;
    setRoom(preset.room);
    setSelectedId(null);
    setScanStatus(null);
    setAdvisorMessages([]);
  }, []);

  const handleUpdateRoomMeta = useCallback((patch: Partial<RoomState>) => {
    setRoom((prev) => {
      const nextRoom: RoomState = { ...prev, ...patch };
      nextRoom.items = nextRoom.items.map((it) => clampItemToRoom(it, nextRoom));
      return nextRoom;
    });
  }, []);

  const handleQuickAddItem = useCallback(
    (template: (typeof QUICK_ADD_CATALOG)[number]) => {
      const id = `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let newItem: RoomItem = {
        ...template,
        id,
        x: 0,
        z: 0,
        rotation: 0,
      };
      if (newItem.mountMode === 'wall') {
        newItem = mountItemOnWall(newItem, room, newItem.wallSide || 'north');
      } else {
        newItem = clampItemToRoom(newItem, room);
      }
      setRoom((prev) => ({ ...prev, items: [...prev.items, newItem] }));
      setSelectedId(id);
      showToast(`Added ${newItem.label} to room & cart`);
    },
    [room, showToast]
  );

  const handleParseProduct = async (rawQuery?: string) => {
    const query = (rawQuery ?? productInput).trim();
    if (!query || parsingProduct) return;

    setParsingProduct(true);
    try {
      const res = await fetch('/api/parse-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: query }),
      });
      const data = await res.json();
      if (!res.ok || !data.product) {
        showToast(data.error || 'Could not parse product.');
        return;
      }

      const p = data.product;
      const id = `buy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let newItem: RoomItem = {
        id,
        type: p.type,
        label: p.label,
        source: 'new-purchase',
        productUrl: data.productUrl,
        priceUsd: p.priceUsd,
        x: 0,
        z: 0,
        widthFt: inchesToFeet(p.widthIn),
        depthFt: inchesToFeet(p.depthIn),
        heightFt: inchesToFeet(p.heightIn),
        rotation: 0,
        color: p.color,
        mountMode: p.suggestedMountMode === 'wall' ? 'wall' : 'floor',
      };

      if (newItem.mountMode === 'wall') {
        const nonDoorWall =
          (['north', 'east', 'west', 'south'] as WallSide[]).find(
            (w) => !room.openings.some((o) => o.wall === w && o.type === 'window')
          ) || 'north';
        newItem = mountItemOnWall(newItem, room, nonDoorWall);
      } else {
        newItem = clampItemToRoom(newItem, room);
      }

      setRoom((prev) => ({ ...prev, items: [...prev.items, newItem] }));
      setSelectedId(id);
      if (!rawQuery) setProductInput('');
      showToast(
        `Spawned ${p.label} (${p.widthIn}" × ${p.depthIn}" × ${p.heightIn}")`
      );
    } catch {
      showToast('Failed to parse product link.');
    } finally {
      setParsingProduct(false);
    }
  };

  const handleUploadPhoto = async (file: File) => {
    setAnalyzingPhoto(true);
    setScanStatus(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const maxDim = 1024;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(String(reader.result));
              return;
            }
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.82));
          };
          img.onerror = () => resolve(String(reader.result));
          img.src = String(reader.result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/analyze-room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/jpeg',
          fileName: file.name,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.room) {
        setScanStatus('Could not analyze photo.');
        return;
      }

      setRoom(data.room);
      setSelectedId(null);
      setAdvisorMessages([]);
      setScanStatus(data.summary || 'Room reconstructed in 3D!');
      showToast('3D room modeled from photo');
    } catch {
      setScanStatus('Error reading room image.');
    } finally {
      setAnalyzingPhoto(false);
    }
  };

  const unlockAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const handleStopSpeaking = useCallback(() => {
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
        audioSourceRef.current.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      audioSourceRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }, []);

  const handleSpeakMessage = useCallback(
    async (messageId: string, text: string) => {
      handleStopSpeaking();
      const ctx = unlockAudioContext();
      setSpeakingMessageId(messageId);
      try {
        const res = await fetch('/api/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });

        if (res.ok && ctx) {
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          const arrayBuffer = await res.arrayBuffer();
          const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
          const source = ctx.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(ctx.destination);
          source.onended = () => {
            if (audioSourceRef.current === source) {
              audioSourceRef.current = null;
              setSpeakingMessageId(null);
            }
          };
          audioSourceRef.current = source;
          source.start(0);
          return;
        }

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          if (!errData?.fallback) {
            showToast(errData?.error || 'ElevenLabs playback failed.');
            setSpeakingMessageId(null);
            return;
          }
        }
      } catch {
        // Fall through to browser speech synthesis only if ElevenLabs is unavailable
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(text.replace(/\*\*/g, ''));
        utterance.onend = () => setSpeakingMessageId(null);
        utterance.onerror = () => setSpeakingMessageId(null);
        window.speechSynthesis.speak(utterance);
      } else {
        setSpeakingMessageId(null);
      }
    },
    [handleStopSpeaking, showToast, unlockAudioContext]
  );

  useEffect(() => {
    return () => {
      handleStopSpeaking();
    };
  }, [handleStopSpeaking]);

  const handleAskAdvisor = async (question: string) => {
    if (voiceEnabled) {
      unlockAudioContext();
    }
    const userMsg: AdvisorMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      text: question,
    };
    setAdvisorMessages((prev) => [...prev, userMsg]);
    setAdvisorLoading(true);

    try {
      const res = await fetch('/api/advise-layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, room }),
      });
      const data = await res.json();
      const aiId = `msg-${Date.now()}-ai`;
      const adviceText =
        data.advice || 'Try aligning larger pieces along the walls for smoother flow.';
      const addItems = Array.isArray(data.addItems) ? data.addItems : [];
      const updates = Array.isArray(data.updates) ? data.updates : [];

      if (addItems.length > 0) {
        setRoom((prev) => applyLayoutUpdates(prev, updates, addItems));
        const names = addItems.map((i: { label: string }) => i.label).join(', ');
        showToast(`Added ${names} to 3D room`);
      }

      const assistantMsg: AdvisorMessage = {
        id: aiId,
        role: 'assistant',
        text: adviceText,
        suggestionTitle: data.suggestionTitle,
        updates: addItems.length > 0 ? [] : updates,
        addItems,
        applied: addItems.length > 0,
      };
      setAdvisorMessages((prev) => [...prev, assistantMsg]);
      if (voiceEnabled) {
        void handleSpeakMessage(aiId, adviceText);
      }
    } catch {
      setAdvisorMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-err`,
          role: 'assistant',
          text: 'Could not reach the layout advisor right now.',
        },
      ]);
    } finally {
      setAdvisorLoading(false);
    }
  };

  const handleApplyUpdates = (messageId: string, updates: LayoutUpdate[]) => {
    setRoom((prev) => applyLayoutUpdates(prev, updates));
    setAdvisorMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, applied: true } : m))
    );
    showToast('Applied AI layout suggestion in 3D');
  };

  const handleRotateSelected = () => {
    if (!selectedItem) return;
    const nextRot = (selectedItem.rotation + Math.PI / 2) % (Math.PI * 2);
    if (selectedItem.mountMode === 'wall') {
      const order: WallSide[] = ['north', 'east', 'south', 'west'];
      const currIdx = order.indexOf(selectedItem.wallSide || 'north');
      const nextWall = order[(currIdx + 1) % order.length];
      handleUpdateItem(mountItemOnWall(selectedItem, room, nextWall));
    } else {
      handleUpdateItem(clampItemToRoom({ ...selectedItem, rotation: nextRot }, room));
    }
  };

  const handleSnapSelected = () => {
    if (!selectedItem) return;
    handleUpdateItem(snapItemToNearestWall(selectedItem, room));
  };

  const handleToggleWallMount = (targetWall?: WallSide) => {
    if (!selectedItem) return;
    if (targetWall) {
      handleUpdateItem(mountItemOnWall(selectedItem, room, targetWall));
      return;
    }
    if (selectedItem.mountMode === 'wall') {
      handleUpdateItem(
        clampItemToRoom(
          { ...selectedItem, mountMode: 'floor', mountHeightFt: undefined },
          room
        )
      );
    } else {
      const wall = getNearestWall(selectedItem, room);
      handleUpdateItem(mountItemOnWall(selectedItem, room, wall));
    }
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-100 select-none">
      {/* Full-bleed 3D Viewport */}
      <RoomViewport3D
        room={room}
        selectedId={selectedId}
        issues={spatial.issues}
        lighting={lighting}
        cameraMode={cameraMode}
        onSelectItem={setSelectedId}
        onUpdateItem={handleUpdateItem}
      />

      {/* Floating Overlay Chrome */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4">
        {/* Top Bar */}
        <header className="flex flex-wrap items-start justify-between gap-3">
          {/* Brand Pill */}
          <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/92 px-3.5 py-2 shadow-lg shadow-slate-900/5 backdrop-blur-xl">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Box className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-slate-900">
                  RoomCraft 3D
                </h1>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  {room.widthFt}&apos; × {room.lengthFt}&apos;
                </span>
              </div>
              <p className="text-[11px] text-slate-500">{room.name}</p>
            </div>
          </div>

          {/* Center Product Link / Name Bar */}
          <div className="pointer-events-auto flex flex-col items-center gap-1.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleParseProduct();
              }}
              className="flex w-[min(32rem,92vw)] items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-xl shadow-slate-900/5 backdrop-blur-xl"
            >
              <div className="flex flex-1 items-center gap-2 pl-2.5">
                <Link2 className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="text"
                  value={productInput}
                  onChange={(e) => setProductInput(e.target.value)}
                  placeholder='Paste product URL or name (e.g. "65-inch LG OLED TV")'
                  className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!productInput.trim() || parsingProduct}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                {parsingProduct ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Parsing...
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    Add 3D Model
                  </>
                )}
              </button>
            </form>

            {/* Quick Product Demo Links */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span className="text-[10px] font-medium text-slate-500">Try:</span>
              {QUICK_PRODUCT_LINKS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  disabled={parsingProduct}
                  onClick={() => handleParseProduct(sample.query)}
                  className="rounded-full border border-slate-200/80 bg-white/85 px-2.5 py-0.5 text-[10px] font-medium text-slate-700 shadow-xs backdrop-blur transition hover:border-sky-400 hover:bg-white"
                >
                  + {sample.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right Studio Lighting & Camera Controls */}
          <div className="pointer-events-auto flex items-center gap-2">
            {/* Lighting Presets */}
            <div className="flex items-center rounded-2xl border border-slate-200/80 bg-white/92 p-1 shadow-lg shadow-slate-900/5 backdrop-blur-xl">
              <button
                onClick={() => setLighting('morning')}
                title="Morning Sun"
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                  lighting === 'morning'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Morning
              </button>
              <button
                onClick={() => setLighting('golden')}
                title="Golden Hour"
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                  lighting === 'golden'
                    ? 'bg-amber-500 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Sunset className="h-3.5 w-3.5" />
                Golden
              </button>
              <button
                onClick={() => setLighting('night')}
                title="Night Cozy"
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                  lighting === 'night'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Night
              </button>
            </div>

            {/* Camera Modes */}
            <div className="flex items-center rounded-2xl border border-slate-200/80 bg-white/92 p-1 shadow-lg shadow-slate-900/5 backdrop-blur-xl">
              <button
                onClick={() => setCameraMode('orbit')}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                  cameraMode === 'orbit'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                Orbit
              </button>
              <button
                onClick={() => setCameraMode('eye-level')}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                  cameraMode === 'eye-level'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Eye-Level
              </button>
            </div>

            <button
              onClick={() => handleSelectPreset('sunny-living')}
              title="Reset to default room"
              className="flex h-9 w-9 items-center justify-center rounded-2xl border border-slate-200/80 bg-white/92 text-slate-600 shadow-lg shadow-slate-900/5 backdrop-blur-xl transition hover:bg-white hover:text-slate-900"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Middle Sidebars */}
        <div className="my-3 flex flex-1 items-start justify-between gap-4 overflow-hidden">
          <LeftStudioPanel
            room={room}
            selectedId={selectedId}
            analyzingPhoto={analyzingPhoto}
            scanStatus={scanStatus}
            onUploadPhoto={handleUploadPhoto}
            onSelectPreset={handleSelectPreset}
            onUpdateRoomMeta={handleUpdateRoomMeta}
            onQuickAddItem={handleQuickAddItem}
            onSelectItem={setSelectedId}
            onDeleteItem={handleDeleteItem}
          />

          <RightAdvisorPanel
            messages={advisorMessages}
            loading={advisorLoading}
            voiceEnabled={voiceEnabled}
            speakingMessageId={speakingMessageId}
            onToggleVoice={() => {
              if (voiceEnabled) handleStopSpeaking();
              setVoiceEnabled((v) => !v);
            }}
            onSpeakMessage={handleSpeakMessage}
            onStopSpeaking={handleStopSpeaking}
            onAskAdvisor={handleAskAdvisor}
            onApplyUpdates={handleApplyUpdates}
          />
        </div>

        {/* Bottom Spatial Bar & Selected Item Bar */}
        <footer className="flex items-end justify-between gap-4">
          {/* Bottom-Left Spatial Intelligence */}
          <div className="pointer-events-auto relative">
            {showIssuesList && spatial.issues.length > 0 && (
              <div className="mb-2 w-80 space-y-1.5 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur-xl">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Spatial Checks
                </div>
                {spatial.issues.map((issue) => (
                  <button
                    key={issue.id}
                    onClick={() => setSelectedId(issue.itemIds[0] || null)}
                    className={`flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                      issue.severity === 'error'
                        ? 'bg-red-50 text-red-700 hover:bg-red-100'
                        : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{issue.message}</span>
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={() =>
                spatial.issues.length > 0 && setShowIssuesList((v) => !v)
              }
              className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/92 px-3.5 py-2 text-xs shadow-lg shadow-slate-900/5 backdrop-blur-xl"
            >
              <span className="font-semibold text-slate-700">
                Floor Used: <span className="text-slate-900">{spatial.floorUsagePct}%</span>{' '}
                <span className="font-normal text-slate-500">
                  ({spatial.occupiedSqFt}/{spatial.floorAreaSqFt} sq ft)
                </span>
              </span>
              <span className="h-4 w-px bg-slate-200" />
              {spatial.issues.length === 0 ? (
                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  All Clear (24&quot;+ walkways)
                </span>
              ) : (
                <span className="flex items-center gap-1 font-semibold text-red-600">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {spatial.issues.length} Spatial{' '}
                  {spatial.issues.length === 1 ? 'Warning' : 'Warnings'}
                </span>
              )}
            </button>
          </div>

          {/* Bottom-Center Selected Item Inspector */}
          {selectedItem ? (
            <SelectedItemBar
              item={selectedItem}
              onRotate90={handleRotateSelected}
              onSnapToWall={handleSnapSelected}
              onToggleWallMount={handleToggleWallMount}
              onDelete={() => handleDeleteItem(selectedItem.id)}
              onClose={() => setSelectedId(null)}
            />
          ) : (
            <div className="pointer-events-none hidden rounded-full border border-slate-200/70 bg-white/80 px-4 py-1.5 text-[11px] font-medium text-slate-500 shadow-sm backdrop-blur md:block">
              Click any 3D item to select • Drag on floor to move (6&quot; snap) • Drag empty space to orbit
            </div>
          )}

          <div className="hidden w-48 lg:block" />
        </footer>
      </div>

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900/90 px-4 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur">
          {toast}
        </div>
      )}
    </div>
  );
}
