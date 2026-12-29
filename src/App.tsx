import { useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { EndScreen } from './components/EndScreen';
import { HudOverlay } from './components/HudOverlay';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { drawArenaMinimap, WarehouseGameEngine } from './game/engine';
import { MATCH_DURATION_SEC, TARGET_KILLS } from './game/rules';
import { HudSnapshot, WorldLabelData } from './game/types';
import { WEAPONS } from './game/weapons';
import { useFullscreen } from './utils/useFullscreen';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  blueScore: 0,
  redScore: 0,
  targetKills: TARGET_KILLS,
  timeRemainingSec: MATCH_DURATION_SEC,
  kills: 0,
  deaths: 0,
  hp: 100,
  maxHp: 100,
  ghostHp: 100,
  ammoMag: WEAPONS[0].magSize,
  ammoReserve: WEAPONS[0].reserveStart,
  magSize: WEAPONS[0].magSize,
  weaponId: WEAPONS[0].id,
  weaponName: WEAPONS[0].name,
  weaponCategory: WEAPONS[0].category,
  reloading: false,
  reloadProgress: 0,
  ads: false,
  crouching: false,
  alive: true,
  respawnTimer: 0,
  killerName: '',
  spreadPx: 10,
  hitmarkerKind: 'none',
  damageFlash: 0,
  muted: false,
  outcome: 'draw',
  killFeed: [],
  pointerLocked: false,
  characterMode: 'priestess',
  customModelName: null,
  customTeamTarget: 'both',
  characterStatusMsg: 'Ready',
  characterLoading: false,
};

function updateWorldLabelDom(container: HTMLDivElement | null, labels: WorldLabelData[]): void {
  if (!container) return;
  const activeIds = new Set<string>();
  for (const l of labels) {
    activeIds.add(l.id);
    let el = container.querySelector<HTMLDivElement>(`[data-label-id="${l.id}"]`);
    if (!l.visible) {
      if (el) el.style.display = 'none';
      continue;
    }
    if (!el) {
      el = document.createElement('div');
      el.setAttribute('data-label-id', l.id);
      el.style.position = 'absolute';
      el.style.transform = 'translate(-50%, -100%)';
      el.style.display = 'flex';
      el.style.flexDirection = 'column';
      el.style.alignItems = 'center';
      el.style.gap = '2px';
      el.style.pointerEvents = 'none';

      const nameEl = document.createElement('span');
      nameEl.style.fontSize = '10px';
      nameEl.style.fontWeight = '700';
      nameEl.style.textShadow = '0 1px 4px rgba(0,0,0,0.9)';
      nameEl.style.whiteSpace = 'nowrap';
      nameEl.textContent = l.name;
      nameEl.style.color = l.team === 'blue' ? '#7dd3fc' : '#fda4af';

      const barWrap = document.createElement('div');
      barWrap.style.width = '36px';
      barWrap.style.height = '4px';
      barWrap.style.background = 'rgba(15,23,42,0.82)';
      barWrap.style.borderRadius = '2px';
      barWrap.style.overflow = 'hidden';

      const barFill = document.createElement('div');
      barFill.setAttribute('data-fill', '1');
      barFill.style.height = '100%';
      barFill.style.background = l.team === 'blue' ? '#38bdf8' : '#f43f5e';
      barWrap.appendChild(barFill);

      el.appendChild(nameEl);
      el.appendChild(barWrap);
      container.appendChild(el);
    }

    el.style.display = 'flex';
    el.style.left = `${l.x}px`;
    el.style.top = `${l.y}px`;
    const fill = el.querySelector<HTMLDivElement>('[data-fill="1"]');
    if (fill) {
      fill.style.width = `${Math.max(0, Math.min(100, Math.round(l.hpRatio * 100)))}%`;
    }
  }

  // Hide any removed labels
  container.querySelectorAll<HTMLDivElement>('[data-label-id]').forEach((node) => {
    const id = node.getAttribute('data-label-id');
    if (!id || !activeIds.has(id)) {
      node.style.display = 'none';
    }
  });
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WarehouseGameEngine | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const labelsContainerRef = useRef<HTMLDivElement | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const [controlsOverride, setControlsOverride] = useState<boolean | null>(null);
  const [isTouchOrSmall, setIsTouchOrSmall] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const sync = () => setIsTouchOrSmall(window.innerWidth < 768 || mq.matches);
    mq.addEventListener?.('change', sync);
    window.addEventListener('resize', sync);
    return () => {
      mq.removeEventListener?.('change', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  const [armoryOpen, setArmoryOpen] = useState(false);
  const armoryReturnPhaseRef = useRef<'playing' | 'paused'>('playing');
  const hudPhaseRef = useRef(hud.phase);
  hudPhaseRef.current = hud.phase;

  const openArmory = (fromPhase?: 'playing' | 'paused') => {
    const phase = fromPhase || (hudPhaseRef.current === 'paused' ? 'paused' : 'playing');
    armoryReturnPhaseRef.current = phase;
    if (phase === 'playing') {
      engineRef.current?.setPaused(true);
    }
    setArmoryOpen(true);
  };

  const closeArmory = () => {
    setArmoryOpen(false);
    if (armoryReturnPhaseRef.current === 'playing') {
      engineRef.current?.setPaused(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'KeyB' && !e.repeat) {
        if (armoryOpen) {
          closeArmory();
        } else if (hudPhaseRef.current === 'playing' || hudPhaseRef.current === 'paused') {
          openArmory(hudPhaseRef.current);
        }
      } else if (e.code === 'Escape' && armoryOpen) {
        e.stopImmediatePropagation();
        closeArmory();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [armoryOpen]);

  // Always show on-screen controls in fullscreen, on touch/mobile, or when manually toggled on
  const showControls = controlsOverride !== null ? controlsOverride : isFullscreen || isTouchOrSmall;
  const toggleControls = () => setControlsOverride(!showControls);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    try {
      const engine = new WarehouseGameEngine(mount, {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onMinimapUpdate: (units) => {
          if (minimapRef.current) {
            drawArenaMinimap(minimapRef.current, engine.getArenaColliders(), units);
          }
        },
        onWorldLabelsUpdate: (labels) => {
          updateWorldLabelDom(labelsContainerRef.current, labels);
        },
      });
      engineRef.current = engine;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to initialize 3D WebGL renderer.');
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e1419]">
      {/* Isolated WebGL canvas container */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {errorMsg && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-rose-900/95 border border-rose-400 text-white px-4 py-2 rounded-lg text-xs shadow-xl"
        >
          {errorMsg}
        </div>
      )}

      {hud.phase === 'title' && (
        <TitleScreen
          characterMode={hud.characterMode}
          teamTarget={hud.customTeamTarget}
          statusMsg={hud.characterStatusMsg}
          loading={hud.characterLoading}
          isFullscreen={isFullscreen}
          onStart={() => engineRef.current?.startMatch()}
          onModeChange={(m) => engineRef.current?.setCharacterMode(m)}
          onTeamTargetChange={(t) => engineRef.current?.setCustomTeamTarget(t)}
          onFileSelected={(f) => engineRef.current?.loadCustomModel(f)}
          onToggleFullscreen={toggleFullscreen}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <HudOverlay
          hud={hud}
          isFullscreen={isFullscreen}
          showControls={showControls}
          minimapRef={minimapRef}
          labelsContainerRef={labelsContainerRef}
          onOpenMenu={() => engineRef.current?.setPaused(true)}
          onOpenArmory={() => openArmory('playing')}
          onPrevWeapon={() => engineRef.current?.cycleWeapon(-1)}
          onNextWeapon={() => engineRef.current?.cycleWeapon(1)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleFullscreen={toggleFullscreen}
          onToggleControls={toggleControls}
          onReload={() => engineRef.current?.triggerReload()}
          onToggleAds={() => engineRef.current?.toggleAds()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onJump={() => engineRef.current?.triggerJump()}
          onTouchMove={(nx, ny) => engineRef.current?.setTouchMove(nx, ny)}
          onTouchLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy, true)}
          onTouchFire={(active) => engineRef.current?.setTouchFire(active)}
        />
      )}

      {hud.phase === 'paused' && !armoryOpen && (
        <PauseModal
          muted={hud.muted}
          isFullscreen={isFullscreen}
          showControls={showControls}
          activeWeaponName={hud.weaponName}
          characterMode={hud.characterMode}
          teamTarget={hud.customTeamTarget}
          statusMsg={hud.characterStatusMsg}
          loading={hud.characterLoading}
          onResume={() => engineRef.current?.setPaused(false)}
          onRestart={() => engineRef.current?.startMatch()}
          onTitle={() => engineRef.current?.returnToTitle()}
          onOpenArmory={() => openArmory('paused')}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleFullscreen={toggleFullscreen}
          onToggleControls={toggleControls}
          onModeChange={(m) => engineRef.current?.setCharacterMode(m)}
          onTeamTargetChange={(t) => engineRef.current?.setCustomTeamTarget(t)}
          onFileSelected={(f) => engineRef.current?.loadCustomModel(f)}
        />
      )}

      {armoryOpen && (
        <ArmoryModal
          activeWeaponId={hud.weaponId}
          onSelectWeapon={(id) => engineRef.current?.setWeapon(id)}
          onClose={closeArmory}
        />
      )}

      {hud.phase === 'gameover' && (
        <EndScreen
          outcome={hud.outcome}
          blueScore={hud.blueScore}
          redScore={hud.redScore}
          targetKills={hud.targetKills}
          kills={hud.kills}
          deaths={hud.deaths}
          onPlayAgain={() => engineRef.current?.startMatch()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </div>
  );
}
