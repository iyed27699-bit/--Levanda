import React, { useEffect, useRef } from 'react';
import {
  HudSnapshot,
  WEAPON_ORDER,
  WeaponId,
  WEAPONS,
} from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  compactMobile?: boolean;
  hidePointerHint?: boolean;
  onPause: () => void;
  onToggleShop: () => void;
  onToggleMute: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onRequestPointerLock: () => void;
}

const COMPACT_WEAPON_LABELS: Record<WeaponId, string> = {
  pistol: 'مسدس',
  rifle: 'بندقية',
  shotgun: 'شوزن',
  sniper: 'قناصة',
};

function formatArabicTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  compactMobile = false,
  hidePointerHint = false,
  onPause,
  onToggleShop,
  onToggleMute,
  onSelectWeapon,
  onRequestPointerLock,
}) => {
  const ghostHpRef = useRef<number>(hud.hp);
  if (hud.hp > ghostHpRef.current) {
    ghostHpRef.current = hud.hp;
  }
  useEffect(() => {
    const id = window.setTimeout(() => {
      ghostHpRef.current = hud.hp;
    }, 320);
    return () => window.clearTimeout(id);
  }, [hud.hp]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostPct = Math.max(
    hpPct,
    Math.min(100, (ghostHpRef.current / Math.max(1, hud.maxHp)) * 100),
  );
  const shieldPct = Math.max(
    0,
    Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100),
  );
  const activeSpec = WEAPONS[hud.activeWeapon];
  const activeWeaponRt = hud.weapons[hud.activeWeapon];
  const lowHpPulse = hud.hp > 0 && hud.hp <= 28 ? 0.42 : 0;
  const vignetteOpacity = Math.min(0.82, Math.max(hud.damageFlash * 0.72, lowHpPulse));

  return (
    <div dir="rtl" className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Red Damage / Critical HP Vignette */}
      <div
        aria-hidden="true"
        className="fixed inset-0 transition-opacity duration-150"
        style={{
          opacity: vignetteOpacity,
          background:
            'radial-gradient(circle at center, transparent 48%, rgba(185, 28, 28, 0.78) 100%)',
        }}
      />

      {/* Floating 3D-Projected Arabic Damage Popups */}
      {hud.popups.map((p) => (
        <div
          key={p.id}
          className={`fixed animate-ivanda-damage font-black hud-text-shadow tabular-nums whitespace-nowrap ${
            p.isHeal
              ? 'text-emerald-400 text-sm'
              : p.isHeadshot
                ? 'text-amber-300 text-lg'
                : p.isVehicle
                  ? 'text-orange-400 text-base'
                  : 'text-white text-sm'
          }`}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
        >
          {p.text}
        </div>
      ))}

      {/* Top Row: Right Match Stats · Center Boss Bar / Banner · Left Mini-Radar + Utility Buttons */}
      <div
        className={`fixed flex items-start justify-between ${
          compactMobile ? 'top-2 inset-x-2.5 gap-2' : 'top-4 inset-x-4 gap-4'
        }`}
      >
        {/* Top-Right Cluster: Wave / Timer / Coins / Score */}
        <div
          className={`rounded-lg border border-slate-700/80 flex items-center shadow-lg ${
            compactMobile ? 'px-2.5 py-1 gap-2.5' : 'px-4 py-2.5 gap-4'
          }`}
          style={{ backgroundColor: 'rgba(10, 15, 24, 0.86)' }}
        >
          <div>
            <div
              className={`font-bold text-slate-400 ${
                compactMobile ? 'text-[9px]' : 'text-[11px]'
              }`}
            >
              {hud.timeRemainingSec !== null ? 'الوقت' : 'الموجة'}
            </div>
            <div
              className={`font-black text-amber-400 tabular-nums leading-none mt-0.5 ${
                compactMobile ? 'text-sm' : 'text-2xl'
              }`}
            >
              {hud.timeRemainingSec !== null
                ? formatArabicTimer(hud.timeRemainingSec)
                : hud.wave}
            </div>
          </div>
          <div className={`w-px bg-slate-700/70 ${compactMobile ? 'h-5' : 'h-8'}`} />
          <div>
            <div
              className={`font-bold text-slate-400 ${
                compactMobile ? 'text-[9px]' : 'text-[11px]'
              }`}
            >
              الزومبي
            </div>
            <div
              className={`font-black text-red-400 tabular-nums leading-none mt-0.5 ${
                compactMobile ? 'text-sm' : 'text-xl'
              }`}
            >
              {hud.zombiesRemaining}
            </div>
          </div>
          <div className={`w-px bg-slate-700/70 ${compactMobile ? 'h-5' : 'h-8'}`} />
          <div>
            <div
              className={`font-bold text-slate-400 ${
                compactMobile ? 'text-[9px]' : 'text-[11px]'
              }`}
            >
              النقاط
            </div>
            <div
              className={`font-black text-white tabular-nums leading-none mt-0.5 ${
                compactMobile ? 'text-sm' : 'text-xl'
              }`}
            >
              {hud.score}
            </div>
          </div>
          <div className={`w-px bg-slate-700/70 ${compactMobile ? 'h-5' : 'h-8'}`} />
          <div>
            <div
              className={`font-bold text-slate-400 ${
                compactMobile ? 'text-[9px]' : 'text-[11px]'
              }`}
            >
              العملات
            </div>
            <div
              className={`font-black text-amber-300 tabular-nums leading-none mt-0.5 ${
                compactMobile ? 'text-sm' : 'text-xl'
              }`}
            >
              {hud.coins}
            </div>
          </div>
          {hud.streak >= 3 && (
            <>
              <div className={`w-px bg-slate-700/70 ${compactMobile ? 'h-5' : 'h-8'}`} />
              <div>
                <div
                  className={`font-bold text-orange-400 ${
                    compactMobile ? 'text-[9px]' : 'text-[11px]'
                  }`}
                >
                  سلسلة
                </div>
                <div
                  className={`font-black text-orange-300 tabular-nums leading-none mt-0.5 ${
                    compactMobile ? 'text-sm' : 'text-xl'
                  }`}
                >
                  ×{hud.streak}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Top-Left Cluster: Utility Buttons + Live Mini-Radar */}
        <div className={`flex items-start ${compactMobile ? 'gap-1.5' : 'gap-3'}`}>
          {/* Interactive Utility Controls (pointer-events-auto, tabIndex=-1) */}
          <div
            className={`pointer-events-auto flex ${
              compactMobile ? 'flex-row gap-1' : 'flex-col gap-1.5'
            }`}
          >
            <button
              type="button"
              tabIndex={-1}
              aria-label="إيقاف مؤقت"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className={`tactical-btn rounded-md border border-slate-700 flex items-center justify-center text-slate-200 hover:border-amber-400 hover:text-amber-300 cursor-pointer ${
                compactMobile ? 'w-8 h-8' : 'w-10 h-10'
              }`}
              style={{ backgroundColor: 'rgba(10, 15, 24, 0.88)' }}
              title="إيقاف مؤقت [P]"
            >
              <svg
                viewBox="0 0 24 24"
                className={`fill-current ${compactMobile ? 'w-3.5 h-3.5' : 'w-5 h-5'}`}
              >
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="المتجر التكتيكي"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleShop();
              }}
              className={`tactical-btn rounded-md border border-amber-500/70 flex items-center justify-center text-amber-300 hover:bg-amber-500/20 cursor-pointer ${
                compactMobile ? 'w-8 h-8' : 'w-10 h-10'
              }`}
              style={{ backgroundColor: 'rgba(10, 15, 24, 0.88)' }}
              title="المتجر [B]"
            >
              <svg
                viewBox="0 0 24 24"
                className={`fill-none stroke-current ${compactMobile ? 'w-3.5 h-3.5' : 'w-5 h-5'}`}
                strokeWidth="2"
              >
                <path d="M6 8h12l-1 11H7L6 8Z" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'تفعيل الصوت' : 'كتم الصوت'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className={`tactical-btn rounded-md border border-slate-700 flex items-center justify-center text-slate-200 hover:border-amber-400 cursor-pointer ${
                compactMobile ? 'w-8 h-8' : 'w-10 h-10'
              }`}
              style={{ backgroundColor: 'rgba(10, 15, 24, 0.88)' }}
              title={muted ? 'تفعيل الصوت' : 'كتم الصوت'}
            >
              {muted ? (
                <svg
                  viewBox="0 0 24 24"
                  className={`fill-none stroke-red-400 ${compactMobile ? 'w-3.5 h-3.5' : 'w-5 h-5'}`}
                  strokeWidth="2"
                >
                  <path d="M11 5L6 9H2v6h4l5 4V5Z" />
                  <path d="M22 9l-6 6M16 9l6 6" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  className={`fill-none stroke-current ${compactMobile ? 'w-3.5 h-3.5' : 'w-5 h-5'}`}
                  strokeWidth="2"
                >
                  <path d="M11 5L6 9H2v6h4l5 4V5Z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
                </svg>
              )}
            </button>
          </div>

          {/* Live Circular Mini-Radar */}
          <div
            className={`relative rounded-full border-2 border-amber-500/70 overflow-hidden shadow-lg ${
              compactMobile ? 'w-16 h-16' : 'w-28 h-28'
            }`}
            style={{ backgroundColor: 'rgba(10, 16, 24, 0.9)' }}
            aria-label="الرادار المباشر"
          >
            <svg viewBox="-50 -50 100 100" className="w-full h-full">
              <circle cx="0" cy="0" r="46" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
              <circle cx="0" cy="0" r="24" fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="1" />
              <line x1="-48" y1="0" x2="48" y2="0" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
              <line x1="0" y1="-48" x2="0" y2="48" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />

              {/* Entities relative to player facing up (-Z) */}
              {hud.radar.map((e, i) => {
                const cx = Math.max(-44, Math.min(44, e.dx * 44));
                const cy = Math.max(-44, Math.min(44, e.dz * 44));
                if (e.kind === 'vehicle') {
                  return (
                    <rect
                      key={`v-${i}`}
                      x={cx - 3.5}
                      y={cy - 3.5}
                      width="7"
                      height="7"
                      rx="1.5"
                      fill="#38bdf8"
                      stroke="#0c4a6e"
                      strokeWidth="1"
                    />
                  );
                }
                if (e.kind === 'airdrop') {
                  return (
                    <polygon
                      key={`a-${i}`}
                      points={`${cx},${cy - 5} ${cx + 4.5},${cy + 3.5} ${cx - 4.5},${cy + 3.5}`}
                      fill="#34d399"
                    />
                  );
                }
                const fill =
                  e.kind === 'boss'
                    ? '#ef4444'
                    : e.kind === 'runner'
                      ? '#fb923c'
                      : '#f87171';
                const r = e.kind === 'boss' ? 5 : 2.8;
                return <circle key={`z-${i}`} cx={cx} cy={cy} r={r} fill={fill} />;
              })}

              {/* Center Player Direction Arrow */}
              <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#fbbf24" />
            </svg>
            {!compactMobile && (
              <span className="absolute bottom-1 inset-x-0 text-center text-[9px] font-bold text-slate-400">
                الرادار
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Top-Center Giant Boss Health Bar */}
      {hud.bossBar && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 rounded-lg border border-red-500/80 shadow-xl ${
            compactMobile
              ? 'top-2 w-[min(250px,36vw)] px-2.5 py-1'
              : 'top-4 w-[min(420px,56vw)] px-4 py-2'
          }`}
          style={{ backgroundColor: 'rgba(24, 9, 12, 0.92)' }}
        >
          <div
            className={`flex items-center justify-between font-extrabold mb-1 ${
              compactMobile ? 'text-[10px]' : 'text-xs'
            }`}
          >
            <span className="text-red-300">{hud.bossBar.name}</span>
            <span dir="ltr" className="text-amber-300 tabular-nums">
              {hud.bossBar.hp} / {hud.bossBar.maxHp}
            </span>
          </div>
          <div
            className={`w-full bg-slate-900 rounded-sm overflow-hidden border border-red-900 ${
              compactMobile ? 'h-2' : 'h-3'
            }`}
          >
            <div
              className="h-full bg-red-600 transition-all duration-150"
              style={{
                width: `${Math.round(
                  (hud.bossBar.hp / Math.max(1, hud.bossBar.maxHp)) * 100,
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Wave / Airdrop Announcement Banner */}
      {hud.banner && (
        <div
          key={hud.banner.id}
          className={`fixed left-1/2 animate-ivanda-banner rounded-lg border text-center shadow-2xl ${
            compactMobile
              ? hud.bossBar
                ? 'top-14 px-4 py-1.5'
                : 'top-12 px-4 py-1.5'
              : hud.bossBar
                ? 'top-20 px-6 py-2.5'
                : 'top-16 px-6 py-2.5'
          } ${
            hud.banner.tone === 'crimson'
              ? 'border-red-500 text-red-100'
              : hud.banner.tone === 'emerald'
                ? 'border-emerald-400 text-emerald-100'
                : 'border-amber-400 text-amber-100'
          }`}
          style={{
            backgroundColor:
              hud.banner.tone === 'crimson'
                ? 'rgba(35, 10, 14, 0.92)'
                : hud.banner.tone === 'emerald'
                  ? 'rgba(8, 28, 22, 0.92)'
                  : 'rgba(18, 16, 10, 0.92)',
          }}
        >
          <div className={`font-black leading-tight ${compactMobile ? 'text-sm' : 'text-lg'}`}>
            {hud.banner.title}
          </div>
          <div
            className={`font-semibold text-slate-300 mt-0.5 ${
              compactMobile ? 'text-[10px]' : 'text-xs'
            }`}
          >
            {hud.banner.subtitle}
          </div>
        </div>
      )}

      {/* Exact Center Crosshair & Hit-Marker */}
      {!hud.inVehicle && !hud.shopOpen && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative w-12 h-12 flex items-center justify-center">
            {/* Dynamic reticle ticks */}
            <span
              className="absolute w-0.5 h-2.5 bg-white shadow"
              style={{ top: hud.isAds ? '12px' : '6px' }}
            />
            <span
              className="absolute w-0.5 h-2.5 bg-white shadow"
              style={{ bottom: hud.isAds ? '12px' : '6px' }}
            />
            <span
              className="absolute h-0.5 w-2.5 bg-white shadow"
              style={{ left: hud.isAds ? '12px' : '6px' }}
            />
            <span
              className="absolute h-0.5 w-2.5 bg-white shadow"
              style={{ right: hud.isAds ? '12px' : '6px' }}
            />
            <span className="w-1 h-1 rounded-full bg-amber-400" />

            {/* Hit-Marker X */}
            {hud.hitMarker !== 'none' && (
              <svg
                viewBox="0 0 32 32"
                className="absolute inset-0 w-full h-full"
              >
                <g
                  stroke={hud.hitMarker === 'head' ? '#fbbf24' : '#ef4444'}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                >
                  <line x1="7" y1="7" x2="12" y2="12" />
                  <line x1="25" y1="7" x2="20" y2="12" />
                  <line x1="7" y1="25" x2="12" y2="20" />
                  <line x1="25" y1="25" x2="20" y2="20" />
                </g>
              </svg>
            )}
          </div>

          {/* Reloading Indicator near crosshair */}
          {hud.isReloading && (
            <div className="mt-2 flex flex-col items-center">
              <div className="w-16 h-1.5 bg-slate-900/90 rounded-full overflow-hidden border border-slate-700">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-amber-300 hud-text-shadow mt-0.5">
                إعادة التلقيم...
              </span>
            </div>
          )}
        </div>
      )}

      {/* Contextual Vehicle Prompt or Pointer-Lock Hint (Desktop only when touch controls hidden) */}
      {hud.nearVehicle && !hud.inVehicle && !hud.shopOpen && !hidePointerHint && (
        <div
          className="fixed left-1/2 top-[63%] -translate-x-1/2 px-5 py-2 rounded-lg border-2 border-amber-400 text-amber-200 font-black text-base shadow-xl"
          style={{ backgroundColor: 'rgba(12, 18, 28, 0.92)' }}
        >
          اضغط [F] للقيادة
        </div>
      )}

      {!hud.pointerLocked && !hud.shopOpen && !hud.inVehicle && !hidePointerHint && (
        <div className="pointer-events-auto fixed bottom-4 left-1/2 -translate-x-1/2">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRequestPointerLock();
            }}
            className="tactical-btn px-3.5 py-1.5 rounded-md border border-slate-600 text-[11px] font-bold text-slate-200 hover:border-amber-400 cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(10, 15, 24, 0.84)' }}
          >
            انقر داخل الساحة لتثبيت التصويب بالفأرة
          </button>
        </div>
      )}

      {/* BOTTOM HUD: Compact Center Strip on Mobile Landscape vs. Classic Dual-Corner on Desktop */}
      {compactMobile ? (
        <div
          data-testid="mobile-compact-bottom-hud"
          className="fixed bottom-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 w-[min(320px,42vw)]"
        >
          {hud.activeBuff && (
            <div
              className="rounded border border-emerald-400/80 px-2.5 py-0.5 flex items-center gap-2 text-[10px] font-extrabold text-emerald-200"
              style={{ backgroundColor: 'rgba(6, 32, 24, 0.9)' }}
            >
              <span>تعزيز: {hud.activeBuff.label}</span>
              <span className="tabular-nums">{hud.activeBuff.remainingSec} ث</span>
            </div>
          )}

          {hud.inVehicle && (
            <div
              className="rounded border border-sky-400/80 px-2.5 py-0.5 flex items-center gap-2 text-[11px] font-black text-sky-200"
              style={{ backgroundColor: 'rgba(10, 22, 34, 0.9)' }}
            >
              <span>المدرعة</span>
              <span dir="ltr" className="text-amber-300 tabular-nums">
                {hud.vehicleSpeedKmh} كم/س
              </span>
            </div>
          )}

          {/* Compact Vitality Bar (Shield + HP) */}
          <div
            className="w-full rounded-md border border-slate-700/80 px-2.5 py-1 shadow-md"
            style={{ backgroundColor: 'rgba(10, 15, 24, 0.82)' }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[9px] font-bold text-sky-300 shrink-0">درع</span>
              <div className="flex-1 h-1.5 bg-slate-900 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-150"
                  style={{ width: `${shieldPct}%` }}
                />
              </div>
              <span dir="ltr" className="text-[9px] font-bold text-sky-200 tabular-nums shrink-0">
                {hud.shield}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-extrabold text-slate-200 shrink-0">صحة</span>
              <div className="relative flex-1 h-2 bg-slate-900 rounded-sm overflow-hidden">
                <div
                  className="absolute inset-y-0 right-0 bg-amber-400/75 transition-all duration-300"
                  style={{ width: `${ghostPct}%` }}
                />
                <div
                  className={`absolute inset-y-0 right-0 transition-all duration-100 ${
                    hpPct <= 30 ? 'bg-red-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <span dir="ltr" className="text-[10px] font-black text-white tabular-nums shrink-0">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
          </div>

          {/* Compact 4-Slot Weapon Switcher Strip (PUBG / Free Fire bottom-center style) */}
          {!hud.inVehicle && (
            <div className="pointer-events-auto flex items-center justify-center gap-1 w-full">
              {WEAPON_ORDER.map((wId) => {
                const spec = WEAPONS[wId];
                const rt = hud.weapons[wId];
                const selected = hud.activeWeapon === wId;
                return (
                  <button
                    key={wId}
                    type="button"
                    tabIndex={-1}
                    disabled={!rt.unlocked}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectWeapon(wId);
                    }}
                    className={`tactical-btn flex-1 min-w-0 px-1.5 py-1 rounded border text-center transition-colors ${
                      selected
                        ? 'border-amber-400 text-white cursor-pointer'
                        : rt.unlocked
                          ? 'border-slate-700 text-slate-300 cursor-pointer'
                          : 'border-slate-800/70 text-slate-500 opacity-50 cursor-not-allowed'
                    }`}
                    style={{
                      backgroundColor: selected
                        ? 'rgba(180, 83, 9, 0.5)'
                        : 'rgba(10, 15, 24, 0.82)',
                    }}
                  >
                    <div className="text-[10px] font-extrabold whitespace-nowrap leading-tight">
                      {COMPACT_WEAPON_LABELS[wId]}
                    </div>
                    <div
                      dir="ltr"
                      className={`text-[9px] font-bold tabular-nums leading-tight ${
                        selected ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {rt.unlocked ? `${rt.ammo}/${rt.reserve}` : 'مغلق'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* DESKTOP BOTTOM ROW: Right Health/Shield/Vehicle · Left Arsenal & Consumables */
        <div className="fixed bottom-4 inset-x-4 flex items-end justify-between gap-4">
          {/* Bottom-Right: Vitality & Active Buff / Vehicle Telemetry */}
          <div className="flex flex-col gap-2 w-[270px]">
            {hud.activeBuff && (
              <div
                className="rounded-md border border-emerald-400/80 px-3 py-1.5 flex items-center justify-between text-xs font-extrabold text-emerald-200"
                style={{ backgroundColor: 'rgba(6, 32, 24, 0.92)' }}
              >
                <span>تعزيز: {hud.activeBuff.label}</span>
                <span className="tabular-nums">{hud.activeBuff.remainingSec} ث</span>
              </div>
            )}

            {hud.inVehicle && (
              <div
                className="rounded-lg border border-sky-400/80 px-3.5 py-2 flex items-center justify-between"
                style={{ backgroundColor: 'rgba(10, 22, 34, 0.9)' }}
              >
                <div>
                  <div className="text-[11px] font-bold text-sky-300">
                    المدرعة العسكرية · [F] للنزول
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    المسافة: فرامل انزلاق · ادهس الزومبي!
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-2xl font-black text-amber-300 tabular-nums leading-none">
                    {hud.vehicleSpeedKmh}
                  </div>
                  <div className="text-[10px] font-bold text-slate-400">كم/س</div>
                </div>
              </div>
            )}

            <div
              className="rounded-lg border border-slate-700/80 p-3 shadow-lg"
              style={{ backgroundColor: 'rgba(10, 15, 24, 0.88)' }}
            >
              {/* Shield Bar */}
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="text-sky-300">الدرع</span>
                <span dir="ltr" className="text-sky-200 tabular-nums">
                  {hud.shield} / {hud.maxShield}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-900 rounded-sm overflow-hidden mb-2.5">
                <div
                  className="h-full bg-sky-400 transition-all duration-150"
                  style={{ width: `${shieldPct}%` }}
                />
              </div>

              {/* Health Bar with Delayed Damage Ghost */}
              <div className="flex items-center justify-between text-xs font-extrabold mb-1">
                <span className="text-slate-200">الصحة</span>
                <span dir="ltr" className="text-white tabular-nums">
                  {hud.hp} / {hud.maxHp}
                </span>
              </div>
              <div className="relative w-full h-3.5 bg-slate-900 rounded-sm overflow-hidden">
                <div
                  className="absolute inset-y-0 right-0 bg-amber-400/75 transition-all duration-300"
                  style={{ width: `${ghostPct}%` }}
                />
                <div
                  className={`absolute inset-y-0 right-0 transition-all duration-100 ${
                    hpPct <= 30 ? 'bg-red-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>

              {/* Dodge & Tactical Quick Strip */}
              <div className="flex items-center justify-between mt-2.5 text-[11px] font-bold text-slate-300">
                <span>
                  الدحرجة [C]:{' '}
                  <span
                    className={
                      hud.dodgeCooldownRatio >= 0.99
                        ? 'text-amber-300'
                        : 'text-slate-500'
                    }
                  >
                    {hud.dodgeCooldownRatio >= 0.99 ? 'جاهزة' : 'شحن...'}
                  </span>
                </span>
                <span className="tabular-nums text-slate-400">
                  القتلى: {hud.kills}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom-Left: Weapon Slots, Active Ammo, Grenades & Medkits */}
          <div className="flex flex-col items-end gap-2">
            {/* Active Weapon Ammo Readout + Consumables */}
            <div className="flex items-center gap-2">
              <div
                className="rounded-md border border-slate-700/80 px-3 py-1.5 text-xs font-bold flex items-center gap-3"
                style={{ backgroundColor: 'rgba(10, 15, 24, 0.88)' }}
              >
                <span className="text-orange-300 tabular-nums">
                  قنابل [G]: {hud.grenades}
                </span>
                <span className="text-slate-600">|</span>
                <span className="text-emerald-300 tabular-nums">
                  إسعاف [H]: {hud.medkits}
                </span>
              </div>

              <div
                className="rounded-lg border border-amber-500/75 px-4 py-1.5 flex items-baseline gap-2"
                style={{ backgroundColor: 'rgba(14, 18, 28, 0.92)' }}
              >
                <span className="text-xs font-bold text-amber-300 ml-1">
                  {activeSpec.name}
                </span>
                <span dir="ltr" className="inline-flex items-baseline gap-1 tabular-nums">
                  <span className="text-2xl font-black text-white leading-none">
                    {activeWeaponRt.ammo}
                  </span>
                  <span className="text-sm font-bold text-slate-400">
                    / {activeWeaponRt.reserve}
                  </span>
                </span>
              </div>
            </div>

            {/* 4-Slot Weapon Bar */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {WEAPON_ORDER.map((wId) => {
                const spec = WEAPONS[wId];
                const rt = hud.weapons[wId];
                const selected = hud.activeWeapon === wId;
                return (
                  <button
                    key={wId}
                    type="button"
                    tabIndex={-1}
                    disabled={!rt.unlocked}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectWeapon(wId);
                    }}
                    className={`tactical-btn px-3 py-2 rounded-md border text-right transition-colors ${
                      selected
                        ? 'border-amber-400 text-white cursor-pointer'
                        : rt.unlocked
                          ? 'border-slate-700 text-slate-300 hover:border-slate-500 cursor-pointer'
                          : 'border-slate-800/80 text-slate-500 opacity-60 cursor-not-allowed'
                    }`}
                    style={{
                      backgroundColor: selected
                        ? 'rgba(180, 83, 9, 0.42)'
                        : 'rgba(10, 15, 24, 0.88)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                      <span className={selected ? 'text-amber-300' : 'text-slate-400'}>
                        [{spec.slot}]
                      </span>
                      <span dir="ltr" className="tabular-nums">
                        {rt.unlocked ? `${rt.ammo}/${rt.reserve}` : 'مغلق'}
                      </span>
                    </div>
                    <div className="text-xs font-extrabold whitespace-nowrap mt-0.5">
                      {spec.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
