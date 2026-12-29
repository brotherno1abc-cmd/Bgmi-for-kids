import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Menu,
  Maximize2,
  Minimize2,
  Gamepad2,
  Crosshair,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { formatMatchTimer } from '../game/rules';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  isFullscreen: boolean;
  showControls: boolean;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  labelsContainerRef: React.RefObject<HTMLDivElement | null>;
  onOpenMenu: () => void;
  onOpenArmory: () => void;
  onPrevWeapon: () => void;
  onNextWeapon: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleControls: () => void;
  onReload: () => void;
  onToggleAds: () => void;
  onToggleCrouch: () => void;
  onJump: () => void;
  onTouchMove: (nx: number, ny: number) => void;
  onTouchLookDelta: (dx: number, dy: number) => void;
  onTouchFire: (active: boolean) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  isFullscreen,
  showControls,
  minimapRef,
  labelsContainerRef,
  onOpenMenu,
  onOpenArmory,
  onPrevWeapon,
  onNextWeapon,
  onToggleMute,
  onToggleFullscreen,
  onToggleControls,
  onReload,
  onToggleAds,
  onToggleCrouch,
  onJump,
  onTouchMove,
  onTouchLookDelta,
  onTouchFire,
}) => {
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const sync = () => setIsCoarsePointer(mq.matches || window.innerWidth < 768);
    sync();
    mq.addEventListener?.('change', sync);
    window.addEventListener('resize', sync);
    return () => {
      mq.removeEventListener?.('change', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyTouchId = useRef<number | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const lookLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const fireTouchId = useRef<number | null>(null);
  const fireLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (hud.ghostHp / hud.maxHp) * 100));
  const hpColor = hpPct > 55 ? '#22c55e' : hpPct > 28 ? '#f59e0b' : '#ef4444';

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyTouchId.current !== null) return;
    joyTouchId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyTouchId.current !== e.pointerId) return;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyTouchId.current !== e.pointerId) return;
    joyTouchId.current = null;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate(0px, 0px)';
    }
    onTouchMove(0, 0);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    if (!joyBaseRef.current) return;
    const rect = joyBaseRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    onTouchMove(dx / maxR, -dy / maxR);
  };

  const handleLookStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) return;
    lookTouchId.current = e.pointerId;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== e.pointerId) return;
    const dx = e.clientX - lookLastRef.current.x;
    const dy = e.clientY - lookLastRef.current.y;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    onTouchLookDelta(dx, dy);
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== e.pointerId) return;
    lookTouchId.current = null;
  };

  const handleFireStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    fireTouchId.current = e.pointerId;
    fireLastRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    onTouchFire(true);
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (fireTouchId.current !== e.pointerId) return;
    const dx = e.clientX - fireLastRef.current.x;
    const dy = e.clientY - fireLastRef.current.y;
    fireLastRef.current = { x: e.clientX, y: e.clientY };
    onTouchLookDelta(dx, dy);
  };

  const handleFireEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (fireTouchId.current !== e.pointerId) return;
    fireTouchId.current = null;
    onTouchFire(false);
  };

  const hmColor =
    hud.hitmarkerKind === 'headshot' || hud.hitmarkerKind === 'kill' ? '#fbbf24' : '#ef4444';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none">
      {/* Floating 2D world labels (updated directly via ref for zero React re-renders) */}
      <div
        ref={labelsContainerRef}
        className="fixed inset-0 overflow-hidden pointer-events-none"
        aria-hidden="true"
      />

      {/* Red damage peripheral vignette */}
      <div
        className="fixed inset-0 damage-vignette pointer-events-none transition-opacity duration-75"
        style={{ opacity: Math.min(0.85, hud.damageFlash) }}
      />

      {/* Top Center Scoreboard */}
      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 hud-surface rounded-xl px-3 sm:px-4 py-1 sm:py-1.5 flex items-center gap-3 sm:gap-4">
        <div className="flex items-baseline gap-1.5 sm:gap-2">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-sky-300 uppercase">Blue</span>
          <span
            data-testid="blue-score"
            className="font-display text-2xl sm:text-3xl font-bold text-sky-300 leading-none tabular-nums"
          >
            {hud.blueScore}
          </span>
        </div>

        <div className="flex flex-col items-center px-2.5 sm:px-3 border-x border-white/15 whitespace-nowrap">
          <span className="text-[9px] sm:text-[10px] font-semibold tracking-[0.16em] text-amber-300 leading-none uppercase">
            First to {hud.targetKills}
          </span>
          <span
            data-testid="match-timer"
            className="font-display text-base sm:text-lg font-semibold text-white leading-tight tabular-nums"
          >
            {formatMatchTimer(hud.timeRemainingSec)}
          </span>
        </div>

        <div className="flex items-baseline gap-1.5 sm:gap-2">
          <span
            data-testid="red-score"
            className="font-display text-2xl sm:text-3xl font-bold text-rose-400 leading-none tabular-nums"
          >
            {hud.redScore}
          </span>
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-rose-400 uppercase">Red</span>
        </div>
      </div>

      {/* Top Left Minimap & K/D (drops cleanly below scoreboard on mobile) */}
      <div className="absolute top-16 md:top-3 left-2.5 md:left-3 flex flex-col gap-1.5">
        <canvas
          ref={minimapRef}
          width={126}
          height={102}
          className="w-[96px] h-[78px] md:w-[126px] md:h-[102px] rounded-lg border border-white/20 shadow-lg"
          aria-label="Arena minimap"
        />
        <div className="hud-surface rounded-lg px-2 py-0.5 md:px-2.5 md:py-1 text-[11px] md:text-xs font-semibold flex items-center gap-2 tabular-nums text-slate-200 w-fit">
          <span>
            K <b className="text-amber-300">{hud.kills}</b>
          </span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>
            D <b className="text-rose-400">{hud.deaths}</b>
          </span>
          {hud.ads && (
            <>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="text-sky-300 font-bold">ADS</span>
            </>
          )}
        </div>
      </div>

      {/* Top Right Utility Controls & Kill Feed (drops cleanly below scoreboard on mobile) */}
      <div className="absolute top-16 md:top-3 right-2.5 md:right-3 flex flex-col items-end gap-2 max-w-[240px] md:max-w-[280px]">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            data-testid="open-armory-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenArmory();
            }}
            aria-label="Open armory"
            title="Weapons (B)"
            className="hud-surface w-9 h-9 rounded-lg flex items-center justify-center text-amber-300 hover:border-amber-400/60 transition cursor-pointer"
          >
            <Crosshair className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleControls();
            }}
            aria-label={showControls ? 'Hide on-screen controls' : 'Show on-screen controls'}
            aria-pressed={showControls}
            title={showControls ? 'Hide controls' : 'Show controls'}
            className={`hud-surface w-9 h-9 rounded-lg flex items-center justify-center transition cursor-pointer ${
              showControls
                ? 'text-amber-300 border-amber-400/60'
                : 'text-slate-200 hover:text-amber-300 hover:border-amber-400/50'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFullscreen();
            }}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
            className="hud-surface w-9 h-9 rounded-lg flex items-center justify-center text-slate-200 hover:text-amber-300 hover:border-amber-400/50 transition cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            className="hud-surface w-9 h-9 rounded-lg flex items-center justify-center text-slate-200 hover:text-amber-300 hover:border-amber-400/50 transition cursor-pointer"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMenu();
            }}
            aria-label="Open menu"
            className="hud-surface h-9 px-2.5 sm:px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold tracking-wider text-amber-300 hover:border-amber-400/60 transition cursor-pointer whitespace-nowrap"
          >
            <Menu className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>

        <div className="flex flex-col items-end gap-1 w-full" aria-live="polite">
          {hud.killFeed.map((item) => (
            <div
              key={item.id}
              className="kill-feed-enter hud-surface rounded-md px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <span className={item.killerTeam === 'blue' ? 'text-sky-300' : 'text-rose-400'}>
                {item.killer}
              </span>
              <span className="text-slate-400">{item.headshot ? 'HS' : '→'}</span>
              <span className={item.victimTeam === 'blue' ? 'text-sky-300' : 'text-rose-400'}>
                {item.victim}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Sniper Scope ADS Vignette & Reticle (sits behind HUD bars & scoreboard) */}
      {hud.alive && hud.ads && hud.weaponCategory === 'Sniper' && (
        <div
          className="fixed inset-0 -z-10 pointer-events-none flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle, transparent 32vmin, rgba(2,6,23,0.94) 36vmin, rgba(2,6,23,0.99) 100%)',
          }}
          aria-hidden="true"
        >
          <div className="relative w-[68vmin] h-[68vmin] rounded-full border-2 border-slate-700/80 shadow-[inset_0_0_24px_rgba(0,0,0,0.65)] flex items-center justify-center">
            <div className="absolute inset-x-0 h-[1px] bg-black/85" />
            <div className="absolute inset-y-0 w-[1px] bg-black/85" />
            <div className="w-1.5 h-1.5 rounded-full bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.95)]" />
          </div>
        </div>
      )}

      {/* Center Dynamic Crosshair & Hitmarker */}
      {hud.alive && !(hud.ads && hud.weaponCategory === 'Sniper') && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          {/* Center dot */}
          <div className="absolute w-1 h-1 rounded-full bg-amber-300 -translate-x-1/2 -translate-y-1/2 shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
          {/* 4 expanding crosshair ticks */}
          <div
            className="absolute w-[2px] h-2.5 bg-white/95 -translate-x-1/2 shadow-[0_0_3px_rgba(0,0,0,0.85)]"
            style={{ top: `-${hud.spreadPx + 10}px`, left: 0 }}
          />
          <div
            className="absolute w-[2px] h-2.5 bg-white/95 -translate-x-1/2 shadow-[0_0_3px_rgba(0,0,0,0.85)]"
            style={{ top: `${hud.spreadPx}px`, left: 0 }}
          />
          <div
            className="absolute h-[2px] w-2.5 bg-white/95 -translate-y-1/2 shadow-[0_0_3px_rgba(0,0,0,0.85)]"
            style={{ left: `-${hud.spreadPx + 10}px`, top: 0 }}
          />
          <div
            className="absolute h-[2px] w-2.5 bg-white/95 -translate-y-1/2 shadow-[0_0_3px_rgba(0,0,0,0.85)]"
            style={{ left: `${hud.spreadPx}px`, top: 0 }}
          />

          {/* Hitmarker X flash */}
          {hud.hitmarkerKind !== 'none' && (
            <svg
              viewBox="0 0 32 32"
              className="absolute -left-4 -top-4 w-8 h-8"
            >
              <line x1="6" y1="6" x2="12" y2="12" stroke={hmColor} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="26" y1="6" x2="20" y2="12" stroke={hmColor} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="6" y1="26" x2="12" y2="20" stroke={hmColor} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="26" y1="26" x2="20" y2="20" stroke={hmColor} strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          )}
        </div>
      )}

      {/* Bottom Center Health Bar & Active Weapon Ammo */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 w-[240px] sm:w-[292px]">
        {hud.reloading && (
          <div className="hud-surface px-3 py-0.5 rounded text-[11px] font-semibold tracking-widest text-amber-300 uppercase">
            Reloading {Math.round(hud.reloadProgress * 100)}%
          </div>
        )}

        <div className="w-full h-3 rounded-full bg-slate-950/85 border border-white/20 overflow-hidden relative shadow-md">
          {/* Delayed trailing damage ghost bar */}
          <div
            className="absolute inset-y-0 left-0 bg-amber-300/65 transition-all duration-150"
            style={{ width: `${ghostPct}%` }}
          />
          {/* Live HP fill */}
          <div
            className="relative h-full transition-all duration-75"
            style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
          />
        </div>

        <div className="hud-surface rounded-lg px-2 py-1.5 w-full flex items-center justify-between gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="prev-weapon-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onPrevWeapon();
              }}
              aria-label="Previous weapon"
              title="Previous weapon (Q)"
              className="w-6 h-7 rounded flex items-center justify-center text-slate-300 hover:text-amber-300 hover:bg-white/10 transition cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenArmory();
              }}
              title="Open Armory (B)"
              className="flex flex-col items-start min-w-0 text-left hover:opacity-90 transition cursor-pointer"
            >
              <span
                data-testid="weapon-name"
                className="font-display text-base sm:text-lg font-bold tracking-wider text-amber-300 leading-none truncate max-w-[104px] sm:max-w-[130px]"
              >
                {hud.weaponName}
              </span>
              <span className="text-[10px] text-slate-400 leading-tight uppercase tracking-wider">
                {hud.weaponCategory} ·{' '}
                <span className="text-slate-300 tabular-nums" data-testid="hp-value">
                  HP {hud.hp}
                </span>
              </span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="next-weapon-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onNextWeapon();
              }}
              aria-label="Next weapon"
              title="Next weapon (E)"
              className="w-6 h-7 rounded flex items-center justify-center text-slate-300 hover:text-amber-300 hover:bg-white/10 transition cursor-pointer shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="tabular-nums font-display font-bold leading-none shrink-0 pr-1.5">
            <span data-testid="ammo-mag" className="text-xl sm:text-2xl text-white">
              {hud.ammoMag}
            </span>
            <span className="text-xs sm:text-sm text-slate-400"> / {hud.ammoReserve}</span>
          </div>
        </div>
      </div>

      {/* Respawn Overlay when eliminated */}
      {!hud.alive && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center pointer-events-none">
          <div className="hud-surface rounded-2xl px-8 py-6 text-center border-rose-500/45">
            <div className="font-display text-4xl font-bold tracking-wider text-rose-400 uppercase">
              Eliminated
            </div>
            <div className="text-sm text-slate-200 mt-1">by {hud.killerName || 'Enemy'}</div>
            <div className="text-base font-semibold text-amber-300 mt-3 tabular-nums">
              Respawning in {hud.respawnTimer}s
            </div>
          </div>
        </div>
      )}

      {/* On-Screen Controls (available on mobile, touch devices, fullscreen mode, or when toggled on) */}
      {showControls && (
        <div data-testid="onscreen-controls">
          {/* Left Virtual Joystick Zone (sized neatly around joystick so desktop center stays clear) */}
          <div
            className="fixed bottom-18 left-0 w-[160px] h-[160px] md:bottom-4 md:left-4 md:w-[152px] md:h-[152px] pointer-events-auto touch-surface flex items-center justify-center"
            onPointerDown={handleJoyStart}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
          >
            <div
              ref={joyBaseRef}
              className="w-24 h-24 md:w-28 md:h-28 rounded-full border-2 border-white/28 bg-slate-950/50 flex items-center justify-center shadow-lg"
            >
              <div
                ref={joyKnobRef}
                className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/65 border border-white/90 shadow-lg"
              />
            </div>
          </div>

          {/* Right Look Drag Zone (touch screens only so desktop canvas aim/fire stays unblocked) */}
          {isCoarsePointer && (
            <div
              className="fixed top-28 right-0 w-[56vw] bottom-20 pointer-events-auto touch-surface"
              onPointerDown={handleLookStart}
              onPointerMove={handleLookMove}
              onPointerUp={handleLookEnd}
              onPointerCancel={handleLookEnd}
            />
          )}

          {/* Right Action Buttons */}
          <div className="fixed bottom-24 right-3 md:bottom-6 md:right-5 flex flex-col items-end gap-2.5 pointer-events-none">
            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={onReload}
                className="touch-control-btn w-11 h-11 md:w-12 md:h-12 rounded-full text-[10px] md:text-[11px] font-bold cursor-pointer"
                aria-label="Reload"
              >
                RLD
              </button>
              <button
                type="button"
                data-active={hud.ads}
                onClick={onToggleAds}
                className="touch-control-btn w-12 h-12 md:w-14 md:h-14 rounded-full text-[10px] md:text-[11px] font-bold cursor-pointer"
                aria-label="Toggle aim down sights"
              >
                ADS
              </button>
            </div>
            <div className="flex items-end gap-2 pointer-events-auto">
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onJump}
                  className="touch-control-btn w-11 h-11 md:w-12 md:h-12 rounded-full text-[10px] font-bold cursor-pointer"
                  aria-label="Jump"
                >
                  JUMP
                </button>
                <button
                  type="button"
                  data-active={hud.crouching}
                  onClick={onToggleCrouch}
                  className="touch-control-btn w-11 h-11 md:w-12 md:h-12 rounded-full text-[10px] font-bold cursor-pointer"
                  aria-label="Toggle crouch"
                >
                  CRCH
                </button>
              </div>
              <button
                type="button"
                onPointerDown={handleFireStart}
                onPointerMove={handleFireMove}
                onPointerUp={handleFireEnd}
                onPointerCancel={handleFireEnd}
                className="fire-control-btn touch-surface w-20 h-20 md:w-24 md:h-24 rounded-full flex flex-col items-center justify-center text-white font-bold cursor-pointer"
                aria-label="Fire and drag to aim"
              >
                <svg className="w-6 h-6 md:w-7 md:h-7 mb-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="7" />
                  <line x1="12" y1="2" x2="12" y2="6" />
                  <line x1="12" y1="18" x2="12" y2="22" />
                  <line x1="2" y1="12" x2="6" y2="12" />
                  <line x1="18" y1="12" x2="22" y2="12" />
                </svg>
                <span className="text-[10px] tracking-wider">FIRE</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle desktop keybind strip (hidden when on-screen controls sit in bottom corners) */}
      {!showControls && (
        <div className="hidden md:block fixed bottom-3 right-3 px-2.5 py-1 rounded-md bg-slate-950/60 border border-white/10 text-[10px] font-semibold tracking-wide text-slate-200/90">
          WASD · Q/E Switch · B Armory · R Reload · Space · C · F
        </div>
      )}
    </div>
  );
};
