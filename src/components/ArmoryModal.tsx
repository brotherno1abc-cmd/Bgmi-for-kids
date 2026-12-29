import React, { useMemo, useState } from 'react';
import { X, Check } from 'lucide-react';
import {
  getWeaponRatings,
  WEAPON_CATEGORIES,
  WeaponCategory,
  WeaponDef,
  WEAPONS,
} from '../game/weapons';

interface ArmoryModalProps {
  activeWeaponId: string;
  onSelectWeapon: (weaponId: string) => void;
  onClose: () => void;
}

const STAT_ROWS: Array<{ key: 'damage' | 'fireRate' | 'range' | 'control'; label: string; color: string }> = [
  { key: 'damage', label: 'DMG', color: '#f59e0b' },
  { key: 'fireRate', label: 'ROF', color: '#38bdf8' },
  { key: 'range', label: 'RNG', color: '#22c55e' },
  { key: 'control', label: 'CTL', color: '#a78bfa' },
];

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  activeWeaponId,
  onSelectWeapon,
  onClose,
}) => {
  const [filter, setFilter] = useState<'All' | WeaponCategory>('All');

  const filteredWeapons = useMemo<readonly WeaponDef[]>(() => {
    if (filter === 'All') return WEAPONS;
    return WEAPONS.filter((w) => w.category === filter);
  }, [filter]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Armory weapon selector"
      onClick={onClose}
    >
      <div
        className="hud-surface rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col border border-white/20 p-3.5 sm:p-4 gap-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wider text-amber-400 uppercase">
              Armory
            </h2>
            <span className="text-xs font-semibold text-slate-400 tabular-nums">
              {filteredWeapons.length} / {WEAPONS.length} Guns
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close armory"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category filter tabs */}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Weapon categories">
          {(['All', ...WEAPON_CATEGORIES] as const).map((cat) => {
            const active = filter === cat;
            const count = cat === 'All' ? WEAPONS.length : WEAPONS.filter((w) => w.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wider uppercase transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900/80 text-slate-300 border border-white/10 hover:border-amber-400/50 hover:text-white'
                }`}
              >
                {cat} <span className={active ? 'text-slate-900/75' : 'text-slate-500'}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Weapon grid */}
        <div
          data-testid="armory-grid"
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 overflow-y-auto pr-1"
        >
          {filteredWeapons.map((weapon) => {
            const active = weapon.id === activeWeaponId;
            const ratings = getWeaponRatings(weapon);
            return (
              <button
                key={weapon.id}
                type="button"
                data-testid={`weapon-card-${weapon.id}`}
                aria-pressed={active}
                onClick={() => {
                  onSelectWeapon(weapon.id);
                  onClose();
                }}
                className={`text-left rounded-xl p-2.5 transition cursor-pointer border flex flex-col gap-1.5 ${
                  active
                    ? 'bg-amber-500/18 border-amber-400 shadow-[0_0_0_1px_rgba(251,191,36,0.4)]'
                    : 'bg-slate-900/85 border-white/10 hover:border-amber-400/55 hover:bg-slate-800/90'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <div className="min-w-0">
                    <div className="font-display text-lg font-bold leading-tight text-white truncate">
                      {weapon.name}
                    </div>
                    <div className="text-[10px] font-semibold tracking-wider uppercase text-slate-400">
                      {weapon.category}
                      {weapon.pellets > 1 ? ` · ${weapon.pellets}x` : ''}
                    </div>
                  </div>
                  {active && (
                    <span className="shrink-0 w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>

                <div className="text-[11px] font-semibold text-amber-300/90 tabular-nums">
                  {weapon.magSize} / {weapon.reserveStart}
                  <span className="text-slate-500 font-normal ml-1.5">
                    {weapon.pellets > 1 ? `${weapon.baseDamage}×${weapon.pellets}` : `${weapon.baseDamage} dmg`}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  {STAT_ROWS.map((row) => (
                    <div key={row.key} className="flex items-center gap-1.5">
                      <span className="text-[9px] font-bold tracking-wider text-slate-400 w-6 shrink-0">
                        {row.label}
                      </span>
                      <div className="flex-1 h-1.5 rounded-full bg-slate-950/90 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${ratings[row.key]}%`, backgroundColor: row.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-white/10">
          <span>Switch in-game with Q / E or mouse wheel</span>
          <span className="hidden sm:inline">Press B or Esc to close</span>
        </div>
      </div>
    </div>
  );
};
