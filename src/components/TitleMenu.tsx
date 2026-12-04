import React from 'react';
import {
  MapId,
  MAPS,
  GameMode,
  MODES,
  PlayerProgress,
} from '../game/types';
import { getRankForXp, getRankProgressRatio } from '../game/rules';

interface TitleMenuProps {
  selectedMap: MapId;
  selectedMode: GameMode;
  progress: PlayerProgress;
  muted: boolean;
  compactLandscape?: boolean;
  onSelectMap: (map: MapId) => void;
  onSelectMode: (mode: GameMode) => void;
  onStart: () => void;
  onOpenSettings: () => void;
  onOpenControls: () => void;
  onToggleMute: () => void;
  onHoverSfx: () => void;
}

const MAP_IDS: MapId[] = ['city', 'desert', 'village'];
const MODE_IDS: GameMode[] = ['survival', 'boss_rush', 'time_attack'];

export const TitleMenu: React.FC<TitleMenuProps> = ({
  selectedMap,
  selectedMode,
  progress,
  muted,
  compactLandscape = false,
  onSelectMap,
  onSelectMode,
  onStart,
  onOpenSettings,
  onOpenControls,
  onToggleMute,
  onHoverSfx,
}) => {
  const rank = getRankForXp(progress.totalXp);
  const rankRatio = getRankProgressRatio(progress.totalXp);

  return (
    <div
      dir="rtl"
      className={`fixed inset-0 z-20 pointer-events-none flex flex-col justify-between ${
        compactLandscape ? 'p-3' : 'p-5 md:p-8'
      }`}
      style={{
        background:
          'linear-gradient(270deg, rgba(8,12,20,0.88) 0%, rgba(8,12,20,0.52) 38%, rgba(8,12,20,0.06) 72%, rgba(8,12,20,0.18) 100%)',
      }}
    >
      {/* Top Row: Left Utility Buttons (RTL end) & Right Persistent Rank Strip */}
      <div className="flex items-start justify-between gap-3">
        {/* Right-aligned Command Column (RTL start) */}
        <aside
          className={`pointer-events-auto w-full flex flex-col animate-ivanda-in ${
            compactLandscape ? 'max-w-[390px] gap-2' : 'max-w-[430px] gap-4'
          }`}
        >
          {/* Bespoke Metallic Arabic Crest + Wordmark Lockup for "ايفاندا" */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <svg
                viewBox="0 0 68 76"
                className={`shrink-0 drop-shadow-[0_6px_16px_rgba(0,0,0,0.85)] ${
                  compactLandscape ? 'w-10 h-11' : 'w-14 h-16'
                }`}
                role="img"
                aria-label="شعار ايفاندا"
              >
                <defs>
                  <linearGradient id="ivandaGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fde68a" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                  <linearGradient id="ivandaCrimson" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ef4444" />
                    <stop offset="100%" stopColor="#991b1b" />
                  </linearGradient>
                </defs>
                <path
                  d="M34 4 L64 15 L60 54 L34 72 L8 54 L4 15 Z"
                  fill="#0f172a"
                  stroke="url(#ivandaGold)"
                  strokeWidth="3.2"
                />
                <path
                  d="M34 14 L52 21 L49 48 L34 61 L19 48 L16 21 Z"
                  fill="url(#ivandaCrimson)"
                />
                <circle
                  cx="34"
                  cy="37"
                  r="8"
                  fill="none"
                  stroke="#fef3c7"
                  strokeWidth="2.4"
                />
                <path
                  d="M34 24 L34 31 M34 43 L34 50 M21 37 L28 37 M40 37 L47 37"
                  stroke="#fef3c7"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
              <div className="min-w-0">
                <h1
                  className={`font-black leading-none tracking-tight text-amber-400 ${
                    compactLandscape ? 'text-2xl' : 'text-4xl md:text-5xl'
                  }`}
                  style={{
                    textShadow:
                      '0 3px 0 #78350f, 0 6px 18px rgba(0, 0, 0, 0.9)',
                  }}
                >
                  ايفاندا
                </h1>
                <div
                  className={`h-0.5 bg-red-600 ${
                    compactLandscape ? 'w-24 my-1' : 'w-36 mt-1.5 mb-1'
                  }`}
                />
                <p
                  className={`font-bold text-slate-300 whitespace-nowrap ${
                    compactLandscape ? 'text-[10px]' : 'text-xs'
                  }`}
                >
                  البقاء ضد وباء الزومبي
                </p>
              </div>
            </div>

            {/* Persistent Player Rank Crest */}
            <div
              className={`flex flex-col items-end rounded-lg border shrink-0 ${
                compactLandscape ? 'px-2.5 py-1' : 'px-3 py-2'
              }`}
              style={{
                backgroundColor: 'rgba(13, 19, 30, 0.9)',
                borderColor: rank.borderColor,
              }}
            >
              <span
                className={`font-semibold text-slate-400 ${
                  compactLandscape ? 'text-[9px]' : 'text-[11px]'
                }`}
              >
                رتبة الناجي
              </span>
              <span
                className={`font-black leading-tight ${
                  compactLandscape ? 'text-sm' : 'text-lg'
                }`}
                style={{ color: rank.primaryColor }}
              >
                {rank.name}
              </span>
              <div className="w-16 h-1 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${Math.round(rankRatio * 100)}%`,
                    backgroundColor: rank.primaryColor,
                  }}
                />
              </div>
              <span
                className={`text-slate-300 tabular-nums mt-0.5 ${
                  compactLandscape ? 'text-[9px]' : 'text-[11px]'
                }`}
              >
                أفضل نتيجة: {progress.bestScore}
              </span>
            </div>
          </div>

          {/* Map Selector */}
          <section
            aria-label="اختيار الخريطة"
            className={`rounded-lg border border-slate-700/70 ${
              compactLandscape ? 'p-2' : 'p-3.5'
            }`}
            style={{ backgroundColor: 'rgba(12, 18, 28, 0.88)' }}
          >
            <div
              className={`flex items-center justify-between ${
                compactLandscape ? 'mb-1.5' : 'mb-2.5'
              }`}
            >
              <h2
                className={`font-extrabold text-amber-400 ${
                  compactLandscape ? 'text-xs' : 'text-sm'
                }`}
              >
                اختر الخريطة
              </h2>
              <span
                className={`text-slate-400 truncate mr-2 ${
                  compactLandscape ? 'text-[10px]' : 'text-xs'
                }`}
              >
                {MAPS[selectedMap].subtitle}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {MAP_IDS.map((mId) => {
                const m = MAPS[mId];
                const active = selectedMap === mId;
                return (
                  <button
                    key={mId}
                    type="button"
                    onMouseEnter={onHoverSfx}
                    onClick={() => onSelectMap(mId)}
                    className={`tactical-btn rounded-md text-center border font-bold whitespace-nowrap cursor-pointer ${
                      compactLandscape ? 'px-1.5 py-1.5 text-[11px]' : 'px-2.5 py-2.5 text-xs'
                    } ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.28)]'
                        : 'bg-slate-900/85 border-slate-700/80 text-slate-300 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Game Mode Selector */}
          <section
            aria-label="اختيار طور اللعب"
            className={`rounded-lg border border-slate-700/70 ${
              compactLandscape ? 'p-2' : 'p-3.5'
            }`}
            style={{ backgroundColor: 'rgba(12, 18, 28, 0.88)' }}
          >
            <div
              className={`flex items-center justify-between ${
                compactLandscape ? 'mb-1.5' : 'mb-2.5'
              }`}
            >
              <h2
                className={`font-extrabold text-amber-400 ${
                  compactLandscape ? 'text-xs' : 'text-sm'
                }`}
              >
                طور اللعب
              </h2>
              <span
                className={`text-slate-400 ${
                  compactLandscape ? 'text-[10px]' : 'text-xs'
                }`}
              >
                {compactLandscape ? MODES[selectedMode].subtitle : '٣ أطوار قتالية'}
              </span>
            </div>
            <div
              className={
                compactLandscape ? 'grid grid-cols-3 gap-1.5' : 'flex flex-col gap-2'
              }
            >
              {MODE_IDS.map((mId) => {
                const mode = MODES[mId];
                const active = selectedMode === mId;
                return compactLandscape ? (
                  <button
                    key={mId}
                    type="button"
                    onMouseEnter={onHoverSfx}
                    onClick={() => onSelectMode(mId)}
                    className={`tactical-btn rounded-md px-1.5 py-1.5 text-center border text-[11px] font-extrabold whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-red-950/60 border-amber-400 text-white shadow-[0_0_14px_rgba(239,68,68,0.28)]'
                        : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {mode.name}
                  </button>
                ) : (
                  <button
                    key={mId}
                    type="button"
                    onMouseEnter={onHoverSfx}
                    onClick={() => onSelectMode(mId)}
                    className={`tactical-btn rounded-md px-3.5 py-2.5 text-right border cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-red-950/55 border-amber-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.26)]'
                        : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold leading-snug">
                        {mode.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {mode.subtitle}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold shrink-0 ${
                        active ? 'text-amber-400' : 'text-slate-500'
                      }`}
                    >
                      {active ? 'مُحدد' : 'اختيار'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Primary Start CTA + Utility Actions */}
          <div className={`flex flex-col ${compactLandscape ? 'gap-1.5' : 'gap-2.5'}`}>
            <button
              type="button"
              data-start="true"
              onMouseEnter={onHoverSfx}
              onClick={onStart}
              className={`tactical-btn w-full rounded-lg font-black text-slate-950 bg-amber-500 hover:bg-amber-400 border-2 border-amber-300 shadow-[0_8px_28px_rgba(245,158,11,0.45)] cursor-pointer tracking-wide ${
                compactLandscape ? 'py-2 px-4 text-base' : 'py-3.5 px-6 text-xl'
              }`}
            >
              العب الآن
            </button>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onMouseEnter={onHoverSfx}
                onClick={onOpenSettings}
                className={`tactical-btn rounded-md font-bold text-slate-200 bg-slate-900/90 border border-slate-700 hover:border-amber-400 hover:text-white cursor-pointer whitespace-nowrap ${
                  compactLandscape ? 'py-1.5 px-2 text-[11px]' : 'py-2.5 px-3 text-xs'
                }`}
              >
                الإعدادات
              </button>
              <button
                type="button"
                onMouseEnter={onHoverSfx}
                onClick={onOpenControls}
                className={`tactical-btn rounded-md font-bold text-slate-200 bg-slate-900/90 border border-slate-700 hover:border-amber-400 hover:text-white cursor-pointer whitespace-nowrap ${
                  compactLandscape ? 'py-1.5 px-2 text-[11px]' : 'py-2.5 px-3 text-xs'
                }`}
              >
                دليل التحكم
              </button>
              <button
                type="button"
                onMouseEnter={onHoverSfx}
                onClick={onToggleMute}
                className={`tactical-btn rounded-md font-bold border cursor-pointer whitespace-nowrap ${
                  compactLandscape ? 'py-1.5 px-2 text-[11px]' : 'py-2.5 px-3 text-xs'
                } ${
                  muted
                    ? 'bg-red-950/80 border-red-500/70 text-red-200'
                    : 'bg-slate-900/90 border-slate-700 text-slate-200 hover:border-amber-400'
                }`}
              >
                {muted ? 'تفعيل الصوت' : 'كتم الصوت'}
              </button>
            </div>
          </div>
        </aside>

        {/* Left-top subtle survivor title callout in open 3D vista */}
        <div
          className={`${
            compactLandscape ? 'flex' : 'hidden lg:flex'
          } flex-col items-start text-left select-none`}
        >
          <span
            className={`font-bold text-amber-400 hud-text-shadow ${
              compactLandscape ? 'text-[11px]' : 'text-xs'
            }`}
          >
            الناجي ايفاندا · مركبة مدرعة جاهزة
          </span>
          <span
            className={`text-slate-300 hud-text-shadow mt-0.5 ${
              compactLandscape ? 'text-[10px]' : 'text-xs'
            }`}
          >
            {MAPS[selectedMap].name}
          </span>
        </div>
      </div>

      {/* Single Flat Control-Hint Line in Bottom Safe Margin */}
      <div className="flex items-center justify-center">
        <p
          className={`font-semibold text-slate-200/90 hud-text-shadow text-center ${
            compactLandscape ? 'text-[10px]' : 'text-xs md:text-sm'
          }`}
        >
          {compactLandscape
            ? 'عصا التحكم اليسرى للحركة · اسحب يميناً للتصويب · أزرار اللمس الصغيرة للقتال والقيادة'
            : 'الحركة Z/Q/S/D أو W/A/S/D · التصويب والإطلاق بالفأرة · القيادة [F] · الدحرجة [C] · المتجر [B] · الإيقاف [P]'}
        </p>
      </div>
    </div>
  );
};
