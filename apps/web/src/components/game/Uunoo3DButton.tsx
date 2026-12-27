import React from 'react';

interface Uunoo3DButtonProps {
  /** Clickable when player has 1 or 2 cards left and hasn't called yet */
  canCall: boolean;
  alreadyCalled: boolean;
  onClick: () => void;
}

/**
 * Custom ROUND 3D-extruded glossy arcade dome button for calling UUNOO!
 * - Active (1-2 cards left): Glowing 3D Royal Ruby-Crimson & Gold circular dome with pulse halo.
 * - Called: 3D Emerald-Teal circular confirmation dome.
 * - Waiting (3+ cards): Stylish 3D Royal-Indigo / Violet circular dome (never boring gray).
 */
export const Uunoo3DButton: React.FC<Uunoo3DButtonProps> = ({
  canCall,
  alreadyCalled,
  onClick,
}) => {
  const mode = alreadyCalled ? 'called' : canCall ? 'active' : 'disabled';

  const palette =
    mode === 'active'
      ? {
          rimTop: '#FEF08A',
          rimBottom: '#D97706',
          wallDark: '#881337',
          wallMid: '#E11D48',
          capTop: '#FF6B6B',
          capMid: '#F43F5E',
          capBot: '#BE123C',
          text: '#FFFFFF',
          ringInner: 'rgba(254, 240, 138, 0.75)',
          glow: 'rgba(244, 63, 94, 0.52)',
        }
      : mode === 'called'
        ? {
            rimTop: '#A7F3D0',
            rimBottom: '#047857',
            wallDark: '#064E3B',
            wallMid: '#059669',
            capTop: '#34D399',
            capMid: '#10B981',
            capBot: '#047857',
            text: '#FFFFFF',
            ringInner: 'rgba(167, 243, 208, 0.75)',
            glow: 'rgba(16, 185, 129, 0.42)',
          }
        : {
            rimTop: '#E0E7FF',
            rimBottom: '#6366F1',
            wallDark: '#3730A3',
            wallMid: '#4F46E5',
            capTop: '#818CF8',
            capMid: '#6366F1',
            capBot: '#4338CA',
            text: '#EEF2FF',
            ringInner: 'rgba(224, 231, 255, 0.55)',
            glow: 'rgba(99, 102, 241, 0.28)',
          };

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (!canCall) return;
        e.preventDefault();
        onClick();
      }}
      onClick={(e) => {
        if (e.detail === 0 && canCall) onClick();
      }}
      disabled={!canCall}
      aria-label={alreadyCalled ? 'UUNOO Called' : 'Call UUNOO'}
      title={
        alreadyCalled
          ? 'UUNOO Called!'
          : canCall
            ? 'Click NOW to call UUNOO!'
            : 'Available when 1 or 2 cards are left'
      }
      className={`group relative inline-flex items-center justify-center rounded-full focus:outline-none transition-transform duration-150 ${
        canCall
          ? 'cursor-pointer hover:scale-108 active:translate-y-1 active:scale-95'
          : 'cursor-not-allowed opacity-85'
      }`}
      style={{
        filter: `drop-shadow(0 8px 16px ${palette.glow})`,
      }}
    >
      {/* Pulsing golden-crimson aura ring when 1-2 cards are left */}
      {canCall && (
        <span className="pointer-events-none absolute -inset-1.5 rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-pink-500 opacity-60 blur-md animate-pulse" />
      )}

      <svg
        viewBox="0 0 96 96"
        className="relative w-[68px] h-[68px] sm:w-[78px] sm:h-[78px] [@media(max-height:500px)]:w-[64px] [@media(max-height:500px)]:h-[64px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={`roundRim-${mode}`} x1="16" y1="8" x2="80" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={palette.rimTop} />
            <stop offset="100%" stopColor={palette.rimBottom} />
          </linearGradient>
          <linearGradient id={`roundWall-${mode}`} x1="48" y1="24" x2="48" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={palette.wallMid} />
            <stop offset="100%" stopColor={palette.wallDark} />
          </linearGradient>
          <radialGradient id={`roundCap-${mode}`} cx="38%" cy="28%" r="72%">
            <stop offset="0%" stopColor={palette.capTop} />
            <stop offset="55%" stopColor={palette.capMid} />
            <stop offset="100%" stopColor={palette.capBot} />
          </radialGradient>
          <linearGradient id={`roundGloss-${mode}`} x1="48" y1="14" x2="48" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(255,255,255,0.78)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.0)" />
          </linearGradient>
        </defs>

        {/* Ground Contact Shadow */}
        <ellipse cx="48" cy="88" rx="34" ry="5.5" fill="rgba(15, 23, 42, 0.22)" />

        {/* 3D Extruded Cylindrical Pedestal Base */}
        <circle cx="48" cy="52" r="39" fill={`url(#roundWall-${mode})`} />

        {/* Outer Metallic Gold/Indigo Bevel Ring */}
        <circle cx="48" cy="46" r="39" fill={`url(#roundRim-${mode})`} />

        {/* Glossy 3D Domed Cap */}
        <circle
          cx="48"
          cy="45"
          r="34"
          fill={`url(#roundCap-${mode})`}
          stroke={palette.ringInner}
          strokeWidth="2"
        />

        {/* Specular Curved Glass Highlight Crescent */}
        <ellipse cx="48" cy="27" rx="22" ry="11" fill={`url(#roundGloss-${mode})`} />

        {/* Tilted Iconic Emblem Text */}
        <g transform="rotate(-8 48 47)">
          <text
            x="48"
            y="51"
            textAnchor="middle"
            fill="rgba(15,23,42,0.45)"
            fontFamily="'Space Grotesk', 'Outfit', sans-serif"
            fontWeight="900"
            fontSize={alreadyCalled ? '12' : '14.5'}
            letterSpacing="0.8"
          >
            {alreadyCalled ? 'UUNOO ✓' : 'UUNOO!'}
          </text>
          <text
            x="48"
            y="49.5"
            textAnchor="middle"
            fill={palette.text}
            fontFamily="'Space Grotesk', 'Outfit', sans-serif"
            fontWeight="900"
            fontSize={alreadyCalled ? '12' : '14.5'}
            letterSpacing="0.8"
          >
            {alreadyCalled ? 'UUNOO ✓' : 'UUNOO!'}
          </text>
        </g>
      </svg>
    </button>
  );
};
