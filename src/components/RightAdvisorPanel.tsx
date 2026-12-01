'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Loader2,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { AdvisorMessage, LayoutUpdate } from '@/types/room';

interface RightAdvisorPanelProps {
  messages: AdvisorMessage[];
  loading: boolean;
  voiceEnabled: boolean;
  speakingMessageId: string | null;
  onToggleVoice: () => void;
  onSpeakMessage: (messageId: string, text: string) => void;
  onStopSpeaking: () => void;
  onAskAdvisor: (question: string) => void;
  onApplyUpdates: (messageId: string, updates: LayoutUpdate[]) => void;
}

const SUGGESTED_PROMPTS = [
  'Add a floor lamp in the corner',
  'Add a 65" TV on the best wall',
  'How do I free up walking space?',
];

export function RightAdvisorPanel({
  messages,
  loading,
  voiceEnabled,
  speakingMessageId,
  onToggleVoice,
  onSpeakMessage,
  onStopSpeaking,
  onAskAdvisor,
  onApplyUpdates,
}: RightAdvisorPanelProps) {
  const [open, setOpen] = useState(true);
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput('');
    onAskAdvisor(trimmed);
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-lg backdrop-blur-xl transition hover:bg-white"
      >
        <Sparkles className="h-4 w-4 text-sky-600" />
        AI Layout Advisor
      </button>
    );
  }

  return (
    <aside className="pointer-events-auto flex max-h-[calc(100vh-11rem)] w-80 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/92 shadow-xl shadow-slate-900/5 backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div>
            <h2 className="text-xs font-semibold text-slate-900">AI Layout Advisor</h2>
            <p className="text-[10px] text-slate-500">Reads live 3D coordinates</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onToggleVoice}
            title={voiceEnabled ? 'Mute ElevenLabs voice' : 'Enable ElevenLabs voice'}
            className={`rounded-lg p-1.5 transition ${
              voiceEnabled
                ? 'bg-sky-100 text-sky-700 hover:bg-sky-200/70'
                : 'text-slate-400 hover:bg-slate-200/60 hover:text-slate-700'
            }`}
          >
            {voiceEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            onClick={() => setOpen(false)}
            title="Collapse advisor"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        {messages.length === 0 ? (
          <div className="space-y-2.5">
            <p className="text-xs leading-relaxed text-slate-600">
              Ask me anything about your room—glare, viewing distance, door clearances, or feng shui—and apply layout fixes in one click.
            </p>
            <div className="space-y-1.5">
              {SUGGESTED_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => onAskAdvisor(q)}
                  disabled={loading}
                  className="block w-full rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-left text-[11px] font-medium text-slate-700 transition hover:border-sky-400 hover:bg-sky-50/60"
                >
                  &ldquo;{q}&rdquo;
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl p-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'ml-6 bg-slate-900 text-white'
                  : 'mr-2 border border-slate-200/80 bg-slate-50 text-slate-700'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.text}</p>
              {msg.role === 'assistant' && (
                <div className="mt-2 flex items-center gap-1.5">
                  {speakingMessageId === msg.id ? (
                    <button
                      onClick={onStopSpeaking}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-50"
                    >
                      <Square className="h-2.5 w-2.5 fill-current" />
                      Stop Voice
                    </button>
                  ) : (
                    <button
                      onClick={() => onSpeakMessage(msg.id, msg.text)}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-100"
                    >
                      <Volume2 className="h-3 w-3" />
                      Speak
                    </button>
                  )}
                </div>
              )}
              {msg.role === 'assistant' && msg.updates && msg.updates.length > 0 && (
                <button
                  onClick={() => onApplyUpdates(msg.id, msg.updates!)}
                  disabled={msg.applied}
                  className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    msg.applied
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-sky-600 text-white hover:bg-sky-700'
                  }`}
                >
                  {msg.applied ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Applied to 3D Room
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-3.5 w-3.5" />
                      {msg.suggestionTitle || 'Apply Suggestion'}
                    </>
                  )}
                </button>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
            Analyzing room geometry...
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-1.5 border-t border-slate-100 bg-white p-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='Ask or say "add a lamp", "add a TV"...'
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition hover:bg-slate-800 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
}
