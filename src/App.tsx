import { useCallback, useEffect, useRef, useState } from 'react';
import {
  IvandaGameEngine,
  loadSavedProgress,
  loadSavedSettings,
  ShopAction,
} from './game/engine';
import {
  GameMode,
  GameSettings,
  HudSnapshot,
  MapId,
  PlayerProgress,
  WeaponId,
} from './game/types';
import { TitleMenu } from './components/TitleMenu';
import { GameHud } from './components/GameHud';
import {
  ControlsModal,
  GameOverModal,
  PauseModal,
  SettingsModal,
  ShopModal,
} from './components/Modals';
import { MobileControls, RotatePhoneOverlay } from './components/MobileControls';

const INITIAL_HUD: HudSnapshot = {
  state: 'title',
  mode: 'survival',
  map: 'city',
  hp: 100,
  maxHp: 100,
  shield: 50,
  maxShield: 100,
  coins: 120,
  score: 0,
  kills: 0,
  headshots: 0,
  streak: 0,
  wave: 1,
  zombiesRemaining: 0,
  timeRemainingSec: null,
  activeWeapon: 'rifle',
  weapons: {
    pistol: { id: 'pistol', unlocked: true, ammo: 15, reserve: 90 },
    rifle: { id: 'rifle', unlocked: true, ammo: 30, reserve: 150 },
    shotgun: { id: 'shotgun', unlocked: false, ammo: 8, reserve: 24 },
    sniper: { id: 'sniper', unlocked: false, ammo: 5, reserve: 15 },
  },
  isReloading: false,
  reloadProgress: 0,
  isAds: false,
  grenades: 3,
  medkits: 2,
  inVehicle: false,
  nearVehicle: false,
  vehicleSpeedKmh: 0,
  vehicleHp: 400,
  vehicleMaxHp: 400,
  nearAirdrop: false,
  activeBuff: null,
  bossBar: null,
  hitMarker: 'none',
  damageFlash: 0,
  dodgeCooldownRatio: 1,
  upgrades: { damage: 0, maxHp: 0, speed: 0 },
  shopOpen: false,
  pointerLocked: false,
  radar: [],
  playerYaw: 0,
  popups: [],
  banner: null,
  summary: null,
};

function detectTouchCapable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  );
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<IvandaGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());
  const [progress, setProgress] = useState<PlayerProgress>(() => loadSavedProgress());
  const [selectedMap, setSelectedMap] = useState<MapId>('city');
  const [selectedMode, setSelectedMode] = useState<GameMode>('survival');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);

  // Viewport & Mobile Orientation State
  const [viewport, setViewport] = useState<{ w: number; h: number; touch: boolean }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
    touch: detectTouchCapable(),
  }));
  const [rotateDismissed, setRotateDismissed] = useState(false);

  useEffect(() => {
    const updateViewport = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewport({ w, h, touch: detectTouchCapable() });
      if (w > h) {
        setRotateDismissed(false);
      }
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  const isPortraitPhone = viewport.w < 768 && viewport.h > viewport.w;
  const isCompactLandscape =
    viewport.h <= 520 && viewport.w > viewport.h && viewport.w <= 1024;
  const showTouchControls =
    settings.touchControls === 'on' ||
    (settings.touchControls === 'auto' && (viewport.touch || isCompactLandscape));
  const useCompactHud = showTouchControls || isCompactLandscape;

  // Mount WebGLRenderer once in isolated container so React UI never tears down the 3D scene
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new IvandaGameEngine(
      mount,
      loadSavedSettings(),
      loadSavedProgress(),
      (snap) => setHud(snap),
      (nextProg) => setProgress(nextProg),
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const mParam = params.get('mode') as GameMode | null;
      const mapParam = params.get('map') as MapId | null;
      if (mapParam === 'city' || mapParam === 'desert' || mapParam === 'village') {
        setSelectedMap(mapParam);
      }
      if (
        mParam === 'survival' ||
        mParam === 'boss_rush' ||
        mParam === 'time_attack'
      ) {
        setSelectedMode(mParam);
      }
      engine.startGame(
        mParam === 'survival' || mParam === 'boss_rush' || mParam === 'time_attack'
          ? mParam
          : 'survival',
        mapParam === 'city' || mapParam === 'desert' || mapParam === 'village'
          ? mapParam
          : 'city',
      );
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const unlockAndMenuAudio = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.audio.unlock();
    if (hud.state === 'title') {
      eng.audio.startMenuMusic();
    }
  }, [hud.state]);

  const handleSelectMap = useCallback(
    (map: MapId) => {
      unlockAndMenuAudio();
      engineRef.current?.audio.playUiClick();
      setSelectedMap(map);
      engineRef.current?.loadMap(map);
    },
    [unlockAndMenuAudio],
  );

  const handleSelectMode = useCallback(
    (mode: GameMode) => {
      unlockAndMenuAudio();
      engineRef.current?.audio.playUiClick();
      setSelectedMode(mode);
      engineRef.current?.selectMode(mode);
    },
    [unlockAndMenuAudio],
  );

  const handleStart = useCallback(() => {
    setSettingsOpen(false);
    setControlsOpen(false);
    // Attempt landscape lock gracefully on phones/touch devices
    if (viewport.touch || isCompactLandscape) {
      const orient = screen.orientation as unknown as {
        lock?: (o: string) => Promise<void>;
      };
      orient?.lock?.('landscape').catch(() => {});
    }
    engineRef.current?.startGame(selectedMode, selectedMap);
  }, [selectedMode, selectedMap, viewport.touch, isCompactLandscape]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    unlockAndMenuAudio();
    setSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, [unlockAndMenuAudio]);

  const handleHoverSfx = useCallback(() => {
    engineRef.current?.audio.playUiHover();
  }, []);

  const handleBuy = useCallback((action: ShopAction) => {
    engineRef.current?.buyShopItem(action);
  }, []);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.equipWeapon(id, true);
  }, []);

  return (
    <div
      dir="rtl"
      className="relative w-screen h-screen overflow-hidden bg-[#090d14]"
      onPointerDown={() => {
        if (hud.state === 'title') {
          engineRef.current?.audio.unlock();
          engineRef.current?.audio.startMenuMusic();
        }
      }}
    >
      {/* Isolated Full-Bleed 3D WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full"
        aria-label="ساحة لعبة ايفاندا ثلاثية الأبعاد"
      />

      {/* Title Screen */}
      {hud.state === 'title' && (
        <TitleMenu
          selectedMap={selectedMap}
          selectedMode={selectedMode}
          progress={progress}
          muted={settings.muted}
          compactLandscape={isCompactLandscape}
          onSelectMap={handleSelectMap}
          onSelectMode={handleSelectMode}
          onStart={handleStart}
          onOpenSettings={() => {
            engineRef.current?.audio.playUiClick();
            setSettingsOpen(true);
          }}
          onOpenControls={() => {
            engineRef.current?.audio.playUiClick();
            setControlsOpen(true);
          }}
          onToggleMute={handleToggleMute}
          onHoverSfx={handleHoverSfx}
        />
      )}

      {/* Active Playing HUD */}
      {hud.state === 'playing' && (
        <GameHud
          hud={hud}
          muted={settings.muted}
          compactMobile={useCompactHud}
          hidePointerHint={showTouchControls}
          onPause={() => engineRef.current?.pauseGame()}
          onToggleShop={() => engineRef.current?.toggleShop()}
          onToggleMute={handleToggleMute}
          onSelectWeapon={handleSelectWeapon}
          onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {/* Free Fire / PUBG Mobile Landscape Multi-Touch Controls */}
      {hud.state === 'playing' && !hud.shopOpen && showTouchControls && (
        <MobileControls
          hud={hud}
          onMove={(fwd, right, sprint) =>
            engineRef.current?.setTouchMove(fwd, right, sprint)
          }
          onLook={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
          onFire={(firing) => engineRef.current?.setTouchFire(firing)}
          onToggleAds={() => engineRef.current?.toggleTouchAds()}
          onJump={() => engineRef.current?.triggerJump()}
          onDodge={() => engineRef.current?.triggerDodge()}
          onReload={() => engineRef.current?.triggerReload()}
          onGrenade={() => engineRef.current?.triggerGrenade()}
          onMedkit={() => engineRef.current?.triggerMedkit()}
          onVehicleToggle={() => engineRef.current?.triggerVehicleToggle()}
          onHandbrake={(active) => engineRef.current?.setTouchHandbrake(active)}
        />
      )}

      {/* Tactical Shop Overlay */}
      {hud.state === 'playing' && hud.shopOpen && (
        <ShopModal
          hud={hud}
          onBuy={handleBuy}
          onClose={() => engineRef.current?.toggleShop(false)}
        />
      )}

      {/* Pause Modal */}
      {hud.state === 'paused' && !settingsOpen && (
        <PauseModal
          onResume={() => {
            engineRef.current?.audio.playUiClick();
            engineRef.current?.resumeGame();
          }}
          onRestart={() => engineRef.current?.startGame(selectedMode, selectedMap)}
          onOpenSettings={() => {
            engineRef.current?.audio.playUiClick();
            setSettingsOpen(true);
          }}
          onReturnTitle={() => {
            engineRef.current?.audio.playUiClick();
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {/* Game Over / Victory Summary Modal */}
      {hud.state === 'gameover' && (
        <GameOverModal
          hud={hud}
          totalXp={progress.totalXp}
          onReplay={() => engineRef.current?.startGame(selectedMode, selectedMap)}
          onReturnTitle={() => {
            engineRef.current?.audio.playUiClick();
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => {
            engineRef.current?.audio.playUiClick();
            setSettingsOpen(false);
          }}
        />
      )}

      {/* Controls Guide Modal */}
      {controlsOpen && (
        <ControlsModal
          onClose={() => {
            engineRef.current?.audio.playUiClick();
            setControlsOpen(false);
          }}
        />
      )}

      {/* Portrait Phone Rotate-to-Landscape Prompt */}
      {isPortraitPhone && !rotateDismissed && (
        <RotatePhoneOverlay onDismiss={() => setRotateDismissed(true)} />
      )}
    </div>
  );
}
