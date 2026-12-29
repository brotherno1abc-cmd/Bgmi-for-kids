import React from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { CharacterPresetMode, CustomTeamTarget } from '../game/types';
import { CharacterPresetPanel } from './CharacterPresetPanel';

interface TitleScreenProps {
  characterMode: CharacterPresetMode;
  teamTarget: CustomTeamTarget;
  statusMsg: string;
  loading: boolean;
  isFullscreen: boolean;
  onStart: () => void;
  onModeChange: (mode: CharacterPresetMode) => void;
  onTeamTargetChange: (team: CustomTeamTarget) => void;
  onFileSelected: (file: File) => void;
  onToggleFullscreen: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  characterMode,
  teamTarget,
  statusMsg,
  loading,
  isFullscreen,
  onStart,
  onModeChange,
  onTeamTargetChange,
  onFileSelected,
  onToggleFullscreen,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-10 pointer-events-none">
      {/* Subtle bottom-left / full-frame scrim ensuring crisp contrast over the live flyover */}
      <div
        className="fixed inset-0 -z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(105deg, rgba(12,18,24,0.82) 0%, rgba(12,18,24,0.5) 46%, rgba(12,18,24,0.16) 100%)',
        }}
      />

      {/* Top-right fullscreen toggle */}
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleFullscreen();
        }}
        aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
        className="fixed top-4 right-4 sm:top-6 sm:right-6 pointer-events-auto hud-surface h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-amber-300 hover:border-amber-400/50 transition cursor-pointer whitespace-nowrap"
      >
        {isFullscreen ? (
          <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
      </button>

      {/* Main Title & CTA anchored left so the live warehouse arena breathes on the right */}
      <div className="flex-1 flex items-center">
        <div className="max-w-md w-full pointer-events-auto flex flex-col gap-5">
          <div>
            <div className="text-xs font-semibold tracking-wider text-amber-300/95 mb-2">
              4v4 Team Deathmatch · First to 40 · Natural Perimeter
            </div>

            {/* Bespoke inline SVG title lockup */}
            <svg
              viewBox="0 0 420 108"
              className="w-full max-w-[390px] h-auto"
              role="img"
              aria-label="Warehouse TDM 3D"
            >
              <g fill="#f8fafc">
                <rect x="2" y="12" width="6" height="82" fill="#f59e0b" />
                <text
                  x="20"
                  y="62"
                  fontFamily="'Barlow Condensed', sans-serif"
                  fontWeight="700"
                  fontSize="58"
                  letterSpacing="2"
                >
                  WAREHOUSE
                </text>
                <text
                  x="20"
                  y="96"
                  fontFamily="'Barlow Condensed', sans-serif"
                  fontWeight="700"
                  fontSize="36"
                  letterSpacing="5"
                  fill="#fbbf24"
                >
                  TDM 3D
                </text>
              </g>
              <path
                d="M158 84 L402 84"
                stroke="#f59e0b"
                strokeWidth="2"
                strokeOpacity="0.55"
              />
              <circle cx="408" cy="84" r="3" fill="#fbbf24" />
            </svg>
          </div>

          <CharacterPresetPanel
            mode={characterMode}
            teamTarget={teamTarget}
            statusMsg={statusMsg}
            loading={loading}
            onModeChange={onModeChange}
            onTeamTargetChange={onTeamTargetChange}
            onFileSelected={onFileSelected}
          />

          <div className="flex items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="px-10 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display text-2xl font-bold tracking-widest uppercase shadow-[0_8px_28px_rgba(245,158,11,0.4)] transition cursor-pointer whitespace-nowrap"
            >
              Play Match
            </button>
          </div>
        </div>
      </div>

      {/* Single flat, borderless inline control hint */}
      <div className="text-xs text-slate-200/80 hud-text-shadow flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>WASD Move</span>
        <span aria-hidden="true">·</span>
        <span>Mouse Aim</span>
        <span aria-hidden="true">·</span>
        <span>Click Fire</span>
        <span aria-hidden="true">·</span>
        <span>Right-Click ADS</span>
        <span aria-hidden="true">·</span>
        <span>R Reload</span>
        <span aria-hidden="true">·</span>
        <span>Space Jump</span>
        <span aria-hidden="true">·</span>
        <span>C Crouch</span>
        <span aria-hidden="true">·</span>
        <span>Esc Menu</span>
        <span aria-hidden="true">·</span>
        <span>F Fullscreen</span>
      </div>
    </div>
  );
};
