import React from 'react';
import {
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  MODES,
  MAPS,
  TouchControlsMode,
  UpgradeLevels,
  WEAPON_ORDER,
  WEAPONS,
} from '../game/types';
import { computeUpgradeCost, getRankProgressRatio } from '../game/rules';
import { ShopAction } from '../game/engine';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

const QUALITY_OPTIONS: Array<{ id: GraphicsQuality; label: string; desc: string }> = [
  { id: 'low', label: 'منخفض', desc: 'أعلى سرعة أداء' },
  { id: 'medium', label: 'متوسط', desc: 'توازن مثالي' },
  { id: 'high', label: 'عالي', desc: 'أقصى جودة وظلال' },
];

const TOUCH_OPTIONS: Array<{ id: TouchControlsMode; label: string; desc: string }> = [
  { id: 'auto', label: 'تلقائي', desc: 'للهواتف واللمس' },
  { id: 'on', label: 'مفعل', desc: 'عرض دائم' },
  { id: 'off', label: 'معطل', desc: 'إخفاء الأزرار' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 13, 0.82)' }}
      role="dialog"
      aria-modal="true"
      aria-label="الإعدادات"
    >
      <div
        className="animate-ivanda-modal w-full max-w-md rounded-xl border border-amber-500/60 p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        style={{ backgroundColor: 'rgba(13, 19, 30, 0.98)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black text-amber-400">الإعدادات</h2>
          <button
            type="button"
            onClick={onClose}
            className="tactical-btn px-3 py-1 rounded-md border border-slate-700 text-xs font-bold text-slate-300 hover:border-amber-400 hover:text-white cursor-pointer"
          >
            إغلاق
          </button>
        </div>

        {/* Graphics Quality Toggle */}
        <div className="mb-4">
          <label className="block text-sm font-extrabold text-slate-200 mb-2">
            جودة الرسوميات
          </label>
          <div className="grid grid-cols-3 gap-2">
            {QUALITY_OPTIONS.map((opt) => {
              const active = settings.quality === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ ...settings, quality: opt.id })}
                  className={`tactical-btn rounded-lg p-2 border text-center cursor-pointer ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-sm font-black">{opt.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Touch Controls Mode */}
        <div className="mb-4">
          <label className="block text-sm font-extrabold text-slate-200 mb-2">
            أزرار التحكم باللمس
          </label>
          <div className="grid grid-cols-3 gap-2">
            {TOUCH_OPTIONS.map((opt) => {
              const active = settings.touchControls === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ ...settings, touchControls: opt.id })}
                  className={`tactical-btn rounded-lg p-2 border text-center cursor-pointer ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-sm font-black">{opt.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mouse Sensitivity */}
        <div className="mb-4">
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <label htmlFor="sens-range" className="text-slate-200">
              حساسية التصويب
            </label>
            <span className="text-amber-300 tabular-nums">
              {Math.round(settings.sensitivity * 100)}%
            </span>
          </div>
          <input
            id="sens-range"
            type="range"
            min="0.5"
            max="2.0"
            step="0.1"
            value={settings.sensitivity}
            onChange={(e) =>
              onChange({ ...settings, sensitivity: parseFloat(e.target.value) })
            }
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>

        {/* Music Volume */}
        <div className="mb-4">
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <label htmlFor="music-range" className="text-slate-200">
              مستوى الموسيقى
            </label>
            <span className="text-amber-300 tabular-nums">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>
          <input
            id="music-range"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={settings.musicVolume}
            onChange={(e) =>
              onChange({ ...settings, musicVolume: parseFloat(e.target.value) })
            }
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>

        {/* SFX Volume */}
        <div className="mb-5">
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <label htmlFor="sfx-range" className="text-slate-200">
              مستوى المؤثرات الصوتية
            </label>
            <span className="text-amber-300 tabular-nums">
              {Math.round(settings.sfxVolume * 100)}%
            </span>
          </div>
          <input
            id="sfx-range"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={settings.sfxVolume}
            onChange={(e) =>
              onChange({ ...settings, sfxVolume: parseFloat(e.target.value) })
            }
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>

        <button
          type="button"
          onClick={onClose}
          className="tactical-btn w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
        >
          حفظ والعودة
        </button>
      </div>
    </div>
  );
};

export const ControlsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const rows: Array<[string, string]> = [
    ['الحركة والقيادة', 'Z/Q/S/D أو W/A/S/D أو الأسهم'],
    ['التصويب والإطلاق', 'حركة الفأرة + زر الفأرة الأيسر'],
    ['تقريب التصويب', 'زر الفأرة الأيمن'],
    ['الركض السريع', 'مفتاح التبديل الجانبي'],
    ['القفز / فرامل الانزلاق', 'مفتاح المسافة'],
    ['الدحرجة التكتيكية', '[C]'],
    ['ركوب / نزول المدرعة', '[F]'],
    ['إعادة التلقيم', '[R]'],
    ['تبديل الأسلحة', '[1] [2] [3] [4]'],
    ['رمي قنبلة يدوية', '[G]'],
    ['استخدام حقيبة الإسعاف', '[H]'],
    ['فتح المتجر التكتيكي', '[B]'],
    ['إيقاف مؤقت', '[P] أو [ESC]'],
    ['التحكم بالهاتف (أفقي)', 'عصا يسار للحركة · سحب يمين للتصويب'],
  ];

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 13, 0.82)' }}
      role="dialog"
      aria-modal="true"
      aria-label="دليل التحكم"
    >
      <div
        className="animate-ivanda-modal w-full max-w-lg rounded-xl border border-amber-500/60 p-4 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
        style={{ backgroundColor: 'rgba(13, 19, 30, 0.98)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black text-amber-400">دليل التحكم</h2>
          <button
            type="button"
            onClick={onClose}
            className="tactical-btn px-3 py-1 rounded-md border border-slate-700 text-xs font-bold text-slate-300 hover:border-amber-400 cursor-pointer"
          >
            إغلاق
          </button>
        </div>

        <div className="divide-y divide-slate-800 max-h-[60vh] overflow-y-auto">
          {rows.map(([label, keys]) => (
            <div key={label} className="flex items-center justify-between py-2 text-xs md:text-sm">
              <span className="font-bold text-slate-200">{label}</span>
              <span className="font-extrabold text-amber-300">{keys}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="tactical-btn mt-5 w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
        >
          حسناً
        </button>
      </div>
    </div>
  );
};

interface ShopModalProps {
  hud: HudSnapshot;
  onBuy: (action: ShopAction) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({ hud, onBuy, onClose }) => {
  const upgradesMeta: Array<{
    key: keyof UpgradeLevels;
    title: string;
    desc: string;
  }> = [
    { key: 'damage', title: 'زيادة الضرر', desc: '+١٦٪ ضرر لجميع الأسلحة' },
    { key: 'maxHp', title: 'الصحة القصوى', desc: '+٢٥ نقطة صحة دائمة' },
    { key: 'speed', title: 'سرعة الحركة', desc: '+٨٪ سرعة جري ومناورة' },
  ];

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 13, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label="المتجر التكتيكي"
    >
      <div
        className="animate-ivanda-modal w-full max-w-2xl rounded-xl border border-amber-500/70 p-6 shadow-2xl max-h-[88vh] overflow-y-auto"
        style={{ backgroundColor: 'rgba(13, 19, 30, 0.98)' }}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-2xl font-black text-amber-400">المتجر التكتيكي</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              اشترِ الأسلحة الثقيلة والذخيرة والترقيات الدائمة خلال المعركة
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-3.5 py-1.5 rounded-md bg-amber-500/15 border border-amber-500/50 text-amber-300 font-black text-base tabular-nums">
              {hud.coins} عملة
            </div>
            <button
              type="button"
              onClick={onClose}
              className="tactical-btn px-3.5 py-2 rounded-md border border-slate-700 text-xs font-bold text-slate-200 hover:border-amber-400 cursor-pointer"
            >
              العودة للقتال [B]
            </button>
          </div>
        </div>

        {/* Weapons & Ammo */}
        <h3 className="text-sm font-extrabold text-slate-300 mb-2.5">
          الأسلحة والذخيرة
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
          {WEAPON_ORDER.map((wId) => {
            const spec = WEAPONS[wId];
            const rt = hud.weapons[wId];
            const canBuyWeapon = !rt.unlocked && hud.coins >= spec.unlockCost;
            const canBuyAmmo =
              rt.unlocked &&
              rt.reserve < spec.maxReserve &&
              hud.coins >= spec.ammoCost;

            return (
              <div
                key={wId}
                className="rounded-lg border border-slate-800 bg-slate-900/90 p-3 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-black text-white">{spec.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {spec.role} · ضرر {spec.damage}
                  </div>
                </div>
                {!rt.unlocked ? (
                  <button
                    type="button"
                    disabled={!canBuyWeapon}
                    onClick={() => onBuy({ type: 'weapon', weaponId: wId })}
                    className={`tactical-btn px-3 py-1.5 rounded-md text-xs font-black whitespace-nowrap ${
                      canBuyWeapon
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    فتح ({spec.unlockCost})
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canBuyAmmo}
                    onClick={() => onBuy({ type: 'ammo', weaponId: wId })}
                    className={`tactical-btn px-3 py-1.5 rounded-md text-xs font-black whitespace-nowrap ${
                      canBuyAmmo
                        ? 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-amber-300 border border-amber-500/50 cursor-pointer'
                        : 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    ذخيرة +{spec.ammoPack} ({spec.ammoCost})
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Supplies */}
        <h3 className="text-sm font-extrabold text-slate-300 mb-2.5">
          الإمدادات القتالية
        </h3>
        <div className="grid grid-cols-3 gap-2.5 mb-5">
          <button
            type="button"
            disabled={hud.coins < 65 || hud.grenades >= 8}
            onClick={() => onBuy({ type: 'grenade' })}
            className={`tactical-btn rounded-lg border p-3 text-right ${
              hud.coins >= 65 && hud.grenades < 8
                ? 'border-orange-500/60 bg-slate-900 hover:border-orange-400 cursor-pointer'
                : 'border-slate-800 bg-slate-900/50 opacity-50 cursor-not-allowed'
            }`}
          >
            <div className="text-sm font-black text-orange-300">قنبلة يدوية</div>
            <div className="text-[11px] text-slate-400">
              معك: {hud.grenades} · السعر 65
            </div>
          </button>

          <button
            type="button"
            disabled={hud.coins < 75 || hud.medkits >= 6}
            onClick={() => onBuy({ type: 'medkit' })}
            className={`tactical-btn rounded-lg border p-3 text-right ${
              hud.coins >= 75 && hud.medkits < 6
                ? 'border-emerald-500/60 bg-slate-900 hover:border-emerald-400 cursor-pointer'
                : 'border-slate-800 bg-slate-900/50 opacity-50 cursor-not-allowed'
            }`}
          >
            <div className="text-sm font-black text-emerald-300">حقيبة إسعاف</div>
            <div className="text-[11px] text-slate-400">
              معك: {hud.medkits} · السعر 75
            </div>
          </button>

          <button
            type="button"
            disabled={hud.coins < 80 || hud.shield >= hud.maxShield}
            onClick={() => onBuy({ type: 'shield' })}
            className={`tactical-btn rounded-lg border p-3 text-right ${
              hud.coins >= 80 && hud.shield < hud.maxShield
                ? 'border-sky-500/60 bg-slate-900 hover:border-sky-400 cursor-pointer'
                : 'border-slate-800 bg-slate-900/50 opacity-50 cursor-not-allowed'
            }`}
          >
            <div className="text-sm font-black text-sky-300">شحن الدرع +50</div>
            <div className="text-[11px] text-slate-400">
              الحالي: {hud.shield} · السعر 80
            </div>
          </button>
        </div>

        {/* Permanent In-Match Upgrades */}
        <h3 className="text-sm font-extrabold text-slate-300 mb-2.5">
          ترقيات الناجي الدائمة
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {upgradesMeta.map((u) => {
            const lvl = hud.upgrades[u.key];
            const cost = computeUpgradeCost(u.key, lvl);
            const maxed = lvl >= 5;
            const canBuy = !maxed && hud.coins >= cost;
            return (
              <button
                key={u.key}
                type="button"
                disabled={!canBuy}
                onClick={() => onBuy({ type: 'upgrade', key: u.key })}
                className={`tactical-btn rounded-lg border p-3 text-right ${
                  canBuy
                    ? 'border-amber-500/60 bg-slate-900 hover:border-amber-400 cursor-pointer'
                    : 'border-slate-800 bg-slate-900/50 opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-amber-300">
                    {u.title}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                    مستوى {lvl}/5
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{u.desc}</div>
                <div className="text-xs font-black text-white mt-2 tabular-nums">
                  {maxed ? 'الحد الأقصى' : `ترقية (${cost} عملة)`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onOpenSettings,
  onReturnTitle,
}) => {
  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 13, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label="إيقاف مؤقت"
    >
      <div
        className="animate-ivanda-modal w-full max-w-sm rounded-xl border border-amber-500/70 p-4 sm:p-6 text-center shadow-2xl max-h-[92vh] overflow-y-auto"
        style={{ backgroundColor: 'rgba(13, 19, 30, 0.98)' }}
      >
        <h2 className="text-2xl font-black text-amber-400 mb-1">إيقاف مؤقت</h2>
        <p className="text-xs text-slate-400 mb-5">
          اضغط [ESC] أو [P] للاستئناف الفوري
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="tactical-btn w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base cursor-pointer"
          >
            استئناف اللعب
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="tactical-btn w-full py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400 text-white font-bold text-sm cursor-pointer"
          >
            إعادة الجولة
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="tactical-btn w-full py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400 text-slate-200 font-bold text-sm cursor-pointer"
          >
            الإعدادات
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="tactical-btn w-full py-2.5 rounded-lg bg-red-950/70 border border-red-700/70 hover:border-red-500 text-red-200 font-bold text-sm cursor-pointer"
          >
            القائمة الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  totalXp: number;
  onReplay: () => void;
  onReturnTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  totalXp,
  onReplay,
  onReturnTitle,
}) => {
  const s = hud.summary;
  if (!s) return null;
  const rankRatio = getRankProgressRatio(totalXp);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 13, 0.88)' }}
      role="dialog"
      aria-modal="true"
      aria-label="ملخص المعركة"
    >
      <div
        className="animate-ivanda-modal w-full max-w-lg rounded-xl border-2 p-4 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
        style={{
          backgroundColor: 'rgba(13, 19, 30, 0.98)',
          borderColor: s.victory ? '#f59e0b' : '#ef4444',
        }}
      >
        <div className="text-center mb-5">
          <div
            className={`text-xs font-extrabold ${
              s.victory ? 'text-amber-400' : 'text-red-400'
            }`}
          >
            {MODES[s.mode].name} · {MAPS[s.map].name}
          </div>
          <h2
            className={`text-3xl font-black mt-1 ${
              s.victory ? 'text-amber-300' : 'text-red-400'
            }`}
          >
            {s.victory ? 'نهاية مظفّرة!' : 'انتهت المهمة'}
          </h2>
          <p className="text-sm text-slate-300 mt-1">{s.reasonTitle}</p>
        </div>

        {/* Summary Stats Grid */}
        <div className="grid grid-cols-3 gap-2.5 mb-5">
          <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 text-center">
            <div className="text-[11px] font-bold text-slate-400">النتيجة</div>
            <div className="text-2xl font-black text-amber-400 tabular-nums mt-0.5">
              {s.score}
            </div>
            <div className="text-[10px] text-slate-500 tabular-nums">
              الأعلى: {s.bestScore}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 text-center">
            <div className="text-[11px] font-bold text-slate-400">القتلى</div>
            <div className="text-2xl font-black text-white tabular-nums mt-0.5">
              {s.kills}
            </div>
            <div className="text-[10px] text-amber-300 tabular-nums">
              إصابات الرأس: {s.headshots}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 text-center">
            <div className="text-[11px] font-bold text-slate-400">الموجة</div>
            <div className="text-2xl font-black text-red-400 tabular-nums mt-0.5">
              {s.waveReached}
            </div>
            <div className="text-[10px] text-emerald-300 tabular-nums">
              +{s.xpEarned} خبرة
            </div>
          </div>
        </div>

        {/* Rank Progress Strip */}
        <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3.5 mb-5">
          <div className="flex items-center justify-between text-xs font-extrabold mb-1.5">
            <span className="text-slate-300">رتبة الناجي الحالية</span>
            <span style={{ color: s.rankAfter.primaryColor }}>
              {s.rankAfter.name}
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden">
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${Math.round(rankRatio * 100)}%`,
                backgroundColor: s.rankAfter.primaryColor,
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onReplay}
            className="tactical-btn py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base cursor-pointer"
          >
            العب مجددًا
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="tactical-btn py-3 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400 text-white font-bold text-base cursor-pointer"
          >
            القائمة الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
};
