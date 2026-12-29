import React from 'react';
import { MatchOutcome } from '../game/types';

interface EndScreenProps {
  outcome: MatchOutcome;
  blueScore: number;
  redScore: number;
  targetKills: number;
  kills: number;
  deaths: number;
  onPlayAgain: () => void;
  onTitle: () => void;
}

export const EndScreen: React.FC<EndScreenProps> = ({
  outcome,
  blueScore,
  redScore,
  targetKills,
  kills,
  deaths,
  onPlayAgain,
  onTitle,
}) => {
  const title =
    outcome === 'victory' ? 'Victory' : outcome === 'defeat' ? 'Defeat' : 'Match Draw';
  const titleClass =
    outcome === 'victory'
      ? 'text-amber-400'
      : outcome === 'defeat'
        ? 'text-rose-400'
        : 'text-sky-300';
  const subtitle =
    outcome === 'victory'
      ? `Blue Team reached ${blueScore >= targetKills ? targetKills : 'the lead'} ahead of Red Team.`
      : outcome === 'defeat'
        ? `Red Team won the showdown ${redScore} to ${blueScore}.`
        : `Both teams finished tied at ${blueScore} eliminations.`;

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Match results"
    >
      <div className="hud-surface rounded-2xl p-7 max-w-sm w-full text-center border-white/20">
        <h2 className={`font-display text-5xl font-bold tracking-wider uppercase ${titleClass}`}>
          {title}
        </h2>
        <p className="text-sm text-slate-300 mt-1.5">{subtitle}</p>

        <div className="grid grid-cols-3 gap-2.5 my-6">
          <div className="bg-slate-900/90 rounded-xl p-3">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Kills</div>
            <div className="font-display text-3xl font-bold text-amber-300 tabular-nums mt-0.5">
              {kills}
            </div>
          </div>
          <div className="bg-slate-900/90 rounded-xl p-3">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Deaths</div>
            <div className="font-display text-3xl font-bold text-rose-400 tabular-nums mt-0.5">
              {deaths}
            </div>
          </div>
          <div className="bg-slate-900/90 rounded-xl p-3">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Score</div>
            <div className="font-display text-2xl font-bold text-sky-300 tabular-nums mt-1">
              {blueScore}-{redScore}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display text-xl font-bold tracking-widest uppercase transition cursor-pointer"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold tracking-wider uppercase transition cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
