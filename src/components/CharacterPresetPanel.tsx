import React, { useRef } from 'react';
import { Upload } from 'lucide-react';
import { CharacterPresetMode, CustomTeamTarget } from '../game/types';

interface CharacterPresetPanelProps {
  mode: CharacterPresetMode;
  teamTarget: CustomTeamTarget;
  statusMsg: string;
  loading: boolean;
  onModeChange: (mode: CharacterPresetMode) => void;
  onTeamTargetChange: (team: CustomTeamTarget) => void;
  onFileSelected: (file: File) => void;
}

export const CharacterPresetPanel: React.FC<CharacterPresetPanelProps> = ({
  mode,
  teamTarget,
  statusMsg,
  loading,
  onModeChange,
  onTeamTargetChange,
  onFileSelected,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  const modeButtons: Array<{ id: CharacterPresetMode; label: string }> = [
    { id: 'priestess', label: 'Priestess' },
    { id: 'soldier', label: 'Soldier' },
    { id: 'custom', label: 'Custom File' },
  ];

  const subtitle =
    mode === 'priestess'
      ? 'Miko battle outfit · Animated ponytail'
      : mode === 'soldier'
        ? 'Tactical armor rig · Visor helmet'
        : 'Client-side .GLB / .GLTF / .ZIP loader';

  return (
    <div className="hud-surface rounded-xl p-4 w-full text-left">
      <div className="flex items-center justify-between gap-3 mb-3">
        <span className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
          Character Preset
        </span>
        <span className="text-xs text-slate-300 truncate max-w-[170px]" data-testid="character-status">
          {statusMsg}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 mb-3" role="group" aria-label="Character preset">
        {modeButtons.map((btn) => {
          const active = mode === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => onModeChange(btn.id)}
              aria-pressed={active}
              className={`px-2 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                active
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-800/80 text-slate-200 border-white/12 hover:bg-slate-700/80'
              }`}
            >
              {btn.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          ref={inputRef}
          type="file"
          accept=".glb,.gltf,.zip"
          className="hidden"
          onChange={handleFileChange}
          aria-label="Upload custom 3D model file"
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => inputRef.current?.click()}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 active:scale-[0.98] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{loading ? 'Loading...' : 'Load .GLB / .ZIP'}</span>
        </button>

        <select
          aria-label="Apply custom model to team"
          value={teamTarget}
          onChange={(e) => onTeamTargetChange(e.target.value as CustomTeamTarget)}
          className="bg-slate-900 border border-white/18 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-100 outline-none focus:border-amber-400"
        >
          <option value="both">Both Teams</option>
          <option value="blue">Blue Team</option>
          <option value="red">Red Team</option>
        </select>
      </div>

      <div className="mt-2.5 text-[11px] text-slate-300/90 flex items-center justify-between gap-2">
        <span>{subtitle}</span>
      </div>
    </div>
  );
};
