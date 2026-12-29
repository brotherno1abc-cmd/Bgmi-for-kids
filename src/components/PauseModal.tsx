import React from 'react';
import { Volume2, VolumeX, Maximize2, Minimize2, Gamepad2, Crosshair } from 'lucide-react';
import { CharacterPresetMode, CustomTeamTarget } from '../game/types';
import { CharacterPresetPanel } from './CharacterPresetPanel';

interface PauseModalProps {
  muted: boolean;
  isFullscreen: boolean;
  showControls: boolean;
  activeWeaponName: string;
  characterMode: CharacterPresetMode;
  teamTarget: CustomTeamTarget;
  statusMsg: string;
  loading: boolean;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onOpenArmory: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleControls: () => void;
  onModeChange: (mode: CharacterPresetMode) => void;
  onTeamTargetChange: (team: CustomTeamTarget) => void;
  onFileSelected: (file: File) => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  muted,
  isFullscreen,
  showControls,
  activeWeaponName,
  characterMode,
  teamTarget,
  statusMsg,
  loading,
  onResume,
  onRestart,
  onTitle,
  onOpenArmory,
  onToggleMute,
  onToggleFullscreen,
  onToggleControls,
  onModeChange,
  onTeamTargetChange,
  onFileSelected,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Match menu"
    >
      <div className="hud-surface rounded-2xl p-6 max-w-sm w-full flex flex-col gap-4 border-white/20">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-3xl font-bold tracking-wider text-amber-400 uppercase whitespace-nowrap">
            Match Paused
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{muted ? 'Muted' : 'Audio On'}</span>
            </button>
          </div>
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

        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900/75 border border-white/10">
          <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
            <Crosshair className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            Loadout: <span className="text-amber-300">{activeWeaponName}</span>
          </span>
          <button
            type="button"
            onClick={onOpenArmory}
            className="px-3 py-1 rounded-md text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/40 hover:bg-amber-500/30 transition cursor-pointer"
          >
            Armory
          </button>
        </div>

        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900/75 border border-white/10">
          <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
            <Gamepad2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            On-Screen Controls
          </span>
          <button
            type="button"
            onClick={onToggleControls}
            aria-pressed={showControls}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
              showControls
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {showControls ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold tracking-widest uppercase transition cursor-pointer"
          >
            Resume
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold tracking-wider uppercase transition cursor-pointer"
            >
              Restart Match
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold tracking-wider uppercase transition cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
