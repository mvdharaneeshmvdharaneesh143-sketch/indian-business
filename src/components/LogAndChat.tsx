import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, ScrollText, Send } from 'lucide-react';
import { GameState } from '../shared/types';

interface LogAndChatProps {
  state: GameState;
  onSendChat?: (text: string) => void;
}

const LOG_COLOR: Record<string, string> = {
  roll: 'text-sky-300',
  buy: 'text-emerald-300',
  rent: 'text-amber-300',
  card: 'text-purple-300',
  build: 'text-lime-300',
  trade: 'text-cyan-300',
  auction: 'text-orange-300',
  jail: 'text-rose-300',
  bankrupt: 'text-red-400 font-bold',
  win: 'text-yellow-300 font-bold',
  system: 'text-stone-400 italic',
  info: 'text-stone-200',
};

export const LogAndChat: React.FC<LogAndChatProps> = ({ state, onSendChat }) => {
  const [tab, setTab] = useState<'log' | 'chat'>('log');
  const [msg, setMsg] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.logs.length, state.chat.length, tab]);

  const submitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msg.trim() || !onSendChat) return;
    onSendChat(msg.trim());
    setMsg('');
  };

  return (
    <div className="flex flex-col h-64 lg:h-[420px] rounded-xl bg-black/35 border border-white/10 overflow-hidden">
      <div className="flex border-b border-white/10 bg-black/25">
        <button
          onClick={() => setTab('log')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
            tab === 'log'
              ? 'text-amber-300 border-b-2 border-amber-400 bg-white/5'
              : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          <ScrollText className="w-3.5 h-3.5" />
          Activity Log
        </button>
        {state.mode === 'multiplayer' && (
          <button
            onClick={() => setTab('chat')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
              tab === 'chat'
                ? 'text-amber-300 border-b-2 border-amber-400 bg-white/5'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Chat ({state.chat.length})
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5 text-xs">
        {tab === 'log' ? (
          state.logs.slice(-80).map((entry) => (
            <div key={entry.id} className={`leading-relaxed ${LOG_COLOR[entry.type] || 'text-stone-200'}`}>
              {entry.message}
            </div>
          ))
        ) : state.chat.length === 0 ? (
          <div className="text-stone-500 italic text-center py-8">No messages yet. Say hi!</div>
        ) : (
          state.chat.map((c) => (
            <div key={c.id} className="leading-relaxed">
              <span className="font-bold mr-1.5" style={{ color: c.tokenColor }}>
                {c.playerName}:
              </span>
              <span className="text-stone-100">{c.text}</span>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {tab === 'chat' && state.mode === 'multiplayer' && onSendChat && (
        <form onSubmit={submitChat} className="flex gap-1.5 p-2 border-t border-white/10 bg-black/30">
          <input
            type="text"
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            placeholder="Message room..."
            className="flex-1 rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={!msg.trim()}
            className="p-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      )}
    </div>
  );
};
