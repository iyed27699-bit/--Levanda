import React, { useRef, useState } from 'react';
import { HudSnapshot } from '../game/types';
import { resolveJoystickVector } from '../game/rules';

interface MobileControlsProps {
  hud: HudSnapshot;
  onMove: (forward: number, right: number, sprinting: boolean) => void;
  onLook: (dx: number, dy: number) => void;
  onFire: (firing: boolean) => void;
  onToggleAds: () => void;
  onJump: () => void;
  onDodge: () => void;
  onReload: () => void;
  onGrenade: () => void;
  onMedkit: () => void;
  onVehicleToggle: () => void;
  onHandbrake: (active: boolean) => void;
}

const JOYSTICK_RADIUS = 38;

function safeCapturePointer(e: React.PointerEvent<HTMLElement>): void {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    // Ignore when pointer is synthetic or already released on mobile WebKit
  }
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  onMove,
  onLook,
  onFire,
  onToggleAds,
  onJump,
  onDodge,
  onReload,
  onGrenade,
  onMedkit,
  onVehicleToggle,
  onHandbrake,
}) => {
  // Left Virtual Thumbstick State
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [joyOffset, setJoyOffset] = useState<{ x: number; y: number; sprinting: boolean }>({
    x: 0,
    y: 0,
    sprinting: false,
  });

  // Right-side Touch-Look Pad State
  const lookPointerId = useRef<number | null>(null);
  const lookLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Primary Fire Drag-to-Aim State (Free Fire style drag headshot!)
  const firePointerId = useRef<number | null>(null);
  const fireLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isFiringUi, setIsFiringUi] = useState(false);

  // Vehicle pedal states
  const [gasHeld, setGasHeld] = useState(false);
  const [revHeld, setRevHeld] = useState(false);
  const [brakeHeld, setBrakeHeld] = useState(false);
  const steerRef = useRef<number>(0);

  const emitVehicleMove = (fwd: number, right: number) => {
    onMove(fwd, right, false);
  };

  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const res = resolveJoystickVector(clientX - cx, clientY - cy, JOYSTICK_RADIUS, 0.12);
    setJoyOffset({ x: res.clampedX, y: res.clampedY, sprinting: res.sprinting });
    steerRef.current = res.right;
    if (hud.inVehicle) {
      const pedalFwd = (gasHeld ? 1 : 0) - (revHeld ? 1 : 0);
      emitVehicleMove(pedalFwd !== 0 ? pedalFwd : res.forward, res.right);
    } else {
      onMove(res.forward, res.right, res.sprinting);
    }
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    safeCapturePointer(e);
    updateJoystickFromEvent(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystickFromEvent(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    steerRef.current = 0;
    setJoyOffset({ x: 0, y: 0, sprinting: false });
    if (hud.inVehicle) {
      const pedalFwd = (gasHeld ? 1 : 0) - (revHeld ? 1 : 0);
      emitVehicleMove(pedalFwd, 0);
    } else {
      onMove(0, 0, false);
    }
  };

  // Look pad handlers (right open area)
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookLastPos.current = { x: e.clientX, y: e.clientY };
    safeCapturePointer(e);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLastPos.current.x;
    const dy = e.clientY - lookLastPos.current.y;
    lookLastPos.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  // Primary Fire Button (supports hold-to-fire + simultaneous thumb-drag aiming)
  const handlePrimaryFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (firePointerId.current !== null) return;
    firePointerId.current = e.pointerId;
    fireLastPos.current = { x: e.clientX, y: e.clientY };
    safeCapturePointer(e);
    setIsFiringUi(true);
    onFire(true);
  };

  const handlePrimaryFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - fireLastPos.current.x;
    const dy = e.clientY - fireLastPos.current.y;
    fireLastPos.current = { x: e.clientX, y: e.clientY };
    onLook(dx * 0.85, dy * 0.85);
  };

  const handlePrimaryFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    firePointerId.current = null;
    setIsFiringUi(false);
    onFire(false);
  };

  return (
    <>
      {/* Right-Side Open Drag-to-Aim Touch Zone (z-10: above WebGL canvas, below HUD buttons) */}
      <div
        aria-label="منطقة توجيه الكاميرا باللمس"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="pointer-events-auto fixed z-10 left-[30%] right-0 top-0 bottom-0 touch-none"
      />

      <div
        dir="ltr"
        data-testid="mobile-touch-controls"
        className="fixed inset-0 z-[25] pointer-events-none select-none overflow-hidden"
      >
        {/* LEFT THUMB ZONE: Small Secondary Fire + Compact Analog Joystick */}
        <div className="fixed left-3 bottom-2.5 flex flex-col items-center gap-2">
          {/* Classic Free Fire Left Thumb Secondary Fire Icon (small & crisp) */}
          {!hud.inVehicle && (
            <button
              type="button"
              aria-label="إطلاق نار سريع باليد اليسرى"
              onPointerDown={(e) => {
                e.stopPropagation();
                safeCapturePointer(e);
                setIsFiringUi(true);
                onFire(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setIsFiringUi(false);
                onFire(false);
              }}
              onPointerCancel={() => {
                setIsFiringUi(false);
                onFire(false);
              }}
              className="pointer-events-auto w-9 h-9 rounded-full border border-amber-400/80 flex items-center justify-center text-amber-300 active:scale-90 transition-transform cursor-pointer shadow-md"
              style={{ backgroundColor: 'rgba(127, 29, 29, 0.72)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current">
                <circle cx="12" cy="12" r="3" />
                <path
                  d="M12 2v5M12 17v5M2 12h5M17 12h5"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}

          {/* Compact Analog Virtual Joystick (88px outer, 32px nub) */}
          <div
            ref={joyRef}
            data-testid="virtual-joystick"
            aria-label="عصا الحركة"
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            className={`pointer-events-auto relative w-[88px] h-[88px] rounded-full border-2 flex items-center justify-center touch-none ${
              joyOffset.sprinting
                ? 'border-amber-400'
                : 'border-slate-300/45'
            }`}
            style={{ backgroundColor: 'rgba(10, 15, 24, 0.52)' }}
          >
            {/* Auto-sprint chevron indicator at top */}
            <svg
              viewBox="0 0 16 10"
              className={`absolute top-1.5 w-3 h-2 transition-opacity ${
                joyOffset.sprinting ? 'text-amber-400 opacity-100' : 'text-slate-400 opacity-45'
              }`}
            >
              <path
                d="M2 8L8 2L14 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {/* Directional ticks */}
            <span className="absolute bottom-2 w-1 h-1 rounded-full bg-slate-400/50" />
            <span className="absolute left-2 w-1 h-1 rounded-full bg-slate-400/50" />
            <span className="absolute right-2 w-1 h-1 rounded-full bg-slate-400/50" />

            {/* Moving Thumb Nub */}
            <div
              className={`w-[32px] h-[32px] rounded-full border-2 shadow-lg transition-colors ${
                joyOffset.sprinting
                  ? 'bg-amber-400 border-amber-200'
                  : 'bg-slate-200/85 border-amber-400/80'
              }`}
              style={{
                transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)`,
              }}
            />
          </div>
        </div>

        {/* RIGHT THUMB ZONE: Compact Free Fire / PUBG Small Icon Cluster */}
        {!hud.inVehicle ? (
          <div className="fixed right-3 bottom-2.5 w-[166px] h-[156px]">
            {/* Contextual Enter Jeep Button above arc */}
            {hud.nearVehicle && (
              <button
                type="button"
                dir="rtl"
                aria-label="قيادة المدرعة"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onVehicleToggle();
                }}
                className="pointer-events-auto absolute -top-10 right-1 h-8 px-2.5 rounded-full border-2 border-amber-400 text-amber-200 font-extrabold text-[11px] flex items-center gap-1 active:scale-95 shadow-lg cursor-pointer"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.9)' }}
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="8" />
                  <circle cx="12" cy="12" r="2" />
                  <path d="M12 10V4M10.2 13l-5 3M13.8 13l5 3" />
                </svg>
                <span>قيادة</span>
              </button>
            )}

            {/* ADS Scope Button (top-right of arc, 34px) */}
            <button
              type="button"
              data-testid="mobile-ads-btn"
              aria-label="تقريب التصويب"
              onPointerDown={(e) => {
                e.stopPropagation();
                onToggleAds();
              }}
              className={`pointer-events-auto absolute top-0 right-1 w-[34px] h-[34px] rounded-full border flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                hud.isAds
                  ? 'border-amber-300 text-slate-950 bg-amber-400'
                  : 'border-slate-300/55 text-slate-100'
              }`}
              style={hud.isAds ? undefined : { backgroundColor: 'rgba(10, 15, 24, 0.72)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.2">
                <circle cx="12" cy="12" r="7" />
                <path d="M12 2v4M12 18v4M2 12h4M18 12h4" strokeLinecap="round" />
              </svg>
            </button>

            {/* Jump Button (top-middle of arc, 34px) */}
            <button
              type="button"
              data-testid="mobile-jump-btn"
              aria-label="قفز"
              onPointerDown={(e) => {
                e.stopPropagation();
                onJump();
              }}
              className="pointer-events-auto absolute top-2 right-[48px] w-[34px] h-[34px] rounded-full border border-slate-300/55 text-slate-100 flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 15, 24, 0.72)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V6" />
                <path d="M6 11l6-6 6 6" />
              </svg>
            </button>

            {/* Grenade Button (upper-left small 34px + tiny count) */}
            <button
              type="button"
              aria-label="رمي قنبلة"
              onPointerDown={(e) => {
                e.stopPropagation();
                onGrenade();
              }}
              className={`pointer-events-auto absolute top-6 right-[96px] w-[34px] h-[34px] rounded-full border flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                hud.grenades > 0
                  ? 'border-orange-400/75 text-orange-300'
                  : 'border-slate-700 text-slate-500 opacity-55'
              }`}
              style={{ backgroundColor: 'rgba(10, 15, 24, 0.74)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2">
                <circle cx="12" cy="14" r="6" />
                <path d="M10 8V5h4v3M14 5l3-1" strokeLinecap="round" />
              </svg>
              <span className="absolute -bottom-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-orange-600 text-white text-[9px] font-black flex items-center justify-center tabular-nums">
                {hud.grenades}
              </span>
            </button>

            {/* Medkit Button (mid-left small 34px + tiny count) */}
            <button
              type="button"
              aria-label="حقيبة إسعاف"
              onPointerDown={(e) => {
                e.stopPropagation();
                onMedkit();
              }}
              className={`pointer-events-auto absolute top-[68px] right-[118px] w-[34px] h-[34px] rounded-full border flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                hud.medkits > 0
                  ? 'border-emerald-400/75 text-emerald-300'
                  : 'border-slate-700 text-slate-500 opacity-55'
              }`}
              style={{ backgroundColor: 'rgba(10, 15, 24, 0.74)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current">
                <path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6V4z" />
              </svg>
              <span className="absolute -bottom-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black flex items-center justify-center tabular-nums">
                {hud.medkits}
              </span>
            </button>

            {/* Dodge Roll Button (left of fire, 34px) */}
            <button
              type="button"
              aria-label="دحرجة تكتيكية"
              onPointerDown={(e) => {
                e.stopPropagation();
                onDodge();
              }}
              className={`pointer-events-auto absolute bottom-[48px] right-[68px] w-[34px] h-[34px] rounded-full border flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                hud.dodgeCooldownRatio >= 0.99
                  ? 'border-sky-400/80 text-sky-300'
                  : 'border-slate-700 text-slate-500 opacity-55'
              }`}
              style={{ backgroundColor: 'rgba(10, 15, 24, 0.74)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 15a8 8 0 1 1 13.5 4.2" />
                <path d="M14 19h4v-4" />
              </svg>
            </button>

            {/* Reload Button (bottom-left of fire, 34px) */}
            <button
              type="button"
              aria-label="إعادة التلقيم"
              onPointerDown={(e) => {
                e.stopPropagation();
                onReload();
              }}
              className={`pointer-events-auto absolute bottom-1 right-[68px] w-[34px] h-[34px] rounded-full border flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                hud.isReloading
                  ? 'border-amber-400 text-amber-300'
                  : 'border-slate-300/55 text-slate-100'
              }`}
              style={{ backgroundColor: 'rgba(10, 15, 24, 0.74)' }}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <path d="M21 3v6h-6" />
              </svg>
            </button>

            {/* PRIMARY FIRE BUTTON (50px ergonomic thumb trigger + drag aim) */}
            <button
              type="button"
              data-testid="mobile-fire-btn"
              aria-label="إطلاق النار"
              onPointerDown={handlePrimaryFireDown}
              onPointerMove={handlePrimaryFireMove}
              onPointerUp={handlePrimaryFireUp}
              onPointerCancel={handlePrimaryFireUp}
              className={`pointer-events-auto absolute bottom-2 right-1.5 w-[50px] h-[50px] rounded-full border-2 flex items-center justify-center shadow-xl transition-transform touch-none cursor-pointer ${
                isFiringUi
                  ? 'scale-90 border-amber-200 bg-red-600 text-white'
                  : 'border-amber-400 text-amber-200'
              }`}
              style={isFiringUi ? undefined : { backgroundColor: 'rgba(185, 28, 28, 0.82)' }}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
                <path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2z" />
              </svg>
            </button>
          </div>
        ) : (
          /* VEHICLE DRIVING COMPACT PEDAL CLUSTER */
          <div className="fixed right-3 bottom-2.5 flex flex-col items-end gap-2">
            <button
              type="button"
              dir="rtl"
              aria-label="النزول من المدرعة"
              onPointerDown={(e) => {
                e.stopPropagation();
                onVehicleToggle();
              }}
              className="pointer-events-auto h-8 px-3 rounded-full border border-red-400/80 text-red-200 font-extrabold text-[11px] flex items-center gap-1.5 active:scale-95 cursor-pointer"
              style={{ backgroundColor: 'rgba(69, 10, 10, 0.85)' }}
            >
              <span>نزول</span>
            </button>

          <div className="flex items-end gap-2">
            {/* Handbrake / Drift */}
            <button
              type="button"
              aria-label="فرامل الانزلاق"
              onPointerDown={(e) => {
                e.stopPropagation();
                safeCapturePointer(e);
                setBrakeHeld(true);
                onHandbrake(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setBrakeHeld(false);
                onHandbrake(false);
              }}
              onPointerCancel={() => {
                setBrakeHeld(false);
                onHandbrake(false);
              }}
              className={`pointer-events-auto w-10 h-10 rounded-full border flex items-center justify-center text-[10px] font-black cursor-pointer ${
                brakeHeld
                  ? 'border-amber-300 bg-amber-500 text-slate-950'
                  : 'border-amber-400/70 text-amber-200'
              }`}
              style={brakeHeld ? undefined : { backgroundColor: 'rgba(10, 15, 24, 0.78)' }}
            >
              فرامل
            </button>

            {/* Reverse */}
            <button
              type="button"
              aria-label="رجوع للخلف"
              onPointerDown={(e) => {
                e.stopPropagation();
                safeCapturePointer(e);
                setRevHeld(true);
                emitVehicleMove(-1, steerRef.current);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setRevHeld(false);
                emitVehicleMove(gasHeld ? 1 : 0, steerRef.current);
              }}
              onPointerCancel={() => {
                setRevHeld(false);
                emitVehicleMove(0, steerRef.current);
              }}
              className={`pointer-events-auto w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer ${
                revHeld
                  ? 'border-red-300 bg-red-600 text-white'
                  : 'border-slate-300/60 text-slate-100'
              }`}
              style={revHeld ? undefined : { backgroundColor: 'rgba(10, 15, 24, 0.78)' }}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M6 13l6 6 6-6" />
              </svg>
            </button>

            {/* Gas / Accelerate */}
            <button
              type="button"
              aria-label="تسارع للأمام"
              onPointerDown={(e) => {
                e.stopPropagation();
                safeCapturePointer(e);
                setGasHeld(true);
                emitVehicleMove(1, steerRef.current);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setGasHeld(false);
                emitVehicleMove(revHeld ? -1 : 0, steerRef.current);
              }}
              onPointerCancel={() => {
                setGasHeld(false);
                emitVehicleMove(0, steerRef.current);
              }}
              className={`pointer-events-auto w-12 h-14 rounded-xl border-2 flex items-center justify-center cursor-pointer ${
                gasHeld
                  ? 'border-emerald-200 bg-emerald-500 text-slate-950'
                  : 'border-emerald-400/80 text-emerald-300'
              }`}
              style={gasHeld ? undefined : { backgroundColor: 'rgba(6, 40, 28, 0.82)' }}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M6 11l6-6 6 6" />
              </svg>
            </button>
          </div>
        </div>
      )}
      </div>
    </>
  );
};

interface RotatePhoneOverlayProps {
  onDismiss: () => void;
}

export const RotatePhoneOverlay: React.FC<RotatePhoneOverlayProps> = ({
  onDismiss,
}) => {
  return (
    <div
      dir="rtl"
      data-testid="rotate-phone-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center"
      style={{ backgroundColor: 'rgba(7, 10, 17, 0.96)' }}
    >
      <div className="w-20 h-20 mb-5 flex items-center justify-center text-amber-400">
        <svg viewBox="0 0 64 64" className="w-20 h-20 fill-none stroke-current" strokeWidth="2.8">
          <rect x="20" y="8" width="24" height="44" rx="4" opacity="0.4" />
          <rect x="10" y="22" width="44" height="24" rx="4" stroke="#f59e0b" />
          <circle cx="48" cy="34" r="2" fill="#f59e0b" />
          <path d="M48 12a16 16 0 0 1 8 10" stroke="#ef4444" strokeLinecap="round" />
          <path d="M53 20l3 3 2-4" stroke="#ef4444" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h2 className="text-2xl font-black text-amber-400 mb-2">
        أدِر هاتفك بالوضع الأفقي
      </h2>
      <p className="text-sm text-slate-300 max-w-xs leading-relaxed mb-6">
        لأفضل تجربة تحكم ولمس مريحة مثل ألعاب الباتل رويال، يرجى تدوير الشاشة بالعرض.
      </p>
      <button
        type="button"
        onClick={onDismiss}
        className="tactical-btn px-5 py-2.5 rounded-lg border border-slate-700 bg-slate-900 text-xs font-bold text-slate-300 hover:border-amber-400 hover:text-white cursor-pointer"
      >
        المتابعة بالوضع الحالي
      </button>
    </div>
  );
};
