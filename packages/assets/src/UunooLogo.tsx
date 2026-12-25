import React from 'react';

interface UunooLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

/**
 * Full 3D-extruded glossy AAA game logo for UUNOO.
 * Features a tilted 3D prism card badge, golden 3D beveled frame,
 * and bold, unmistakable 3D extruded "UUNOO" lettering with specular gloss.
 */
export const UunooLogo: React.FC<UunooLogoProps> = ({ size = 'md', showTagline = false }) => {
  const scale = size === 'sm' ? 0.68 : size === 'lg' ? 1.2 : 0.94;
  const width = Math.round(186 * scale);
  const height = Math.round(58 * scale);

  return (
    <div className="inline-flex flex-col select-none shrink-0">
      <svg
        width={width}
        height={height}
        viewBox="0 0 220 68"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="UUNOO"
        style={{ filter: 'drop-shadow(0 6px 12px rgba(79, 70, 229, 0.24))' }}
      >
        <defs>
          {/* Outer 3D Gold Bevel Frame */}
          <linearGradient id="logoGoldRim" x1="0" y1="0" x2="220" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="48%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>

          {/* 3D Extruded Deep Royal Base */}
          <linearGradient id="logoBase3D" x1="10" y1="14" x2="210" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#312E81" />
            <stop offset="50%" stopColor="#581C87" />
            <stop offset="100%" stopColor="#9D174D" />
          </linearGradient>

          {/* Glossy Vivid Top Face */}
          <linearGradient id="logoFaceGrad" x1="12" y1="6" x2="208" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0EA5E9" />
            <stop offset="35%" stopColor="#6366F1" />
            <stop offset="70%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#F43F5E" />
          </linearGradient>

          {/* Specular Glass Highlight */}
          <linearGradient id="logoGloss" x1="110" y1="7" x2="110" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(255,255,255,0.68)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.0)" />
          </linearGradient>

          {/* 3D Letter Fill */}
          <linearGradient id="logoLetterGrad" x1="110" y1="16" x2="110" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="72%" stopColor="#FEF9C3" />
            <stop offset="100%" stopColor="#FDE047" />
          </linearGradient>
        </defs>

        {/* Ground Shadow */}
        <ellipse cx="110" cy="63" rx="92" ry="4.5" fill="rgba(15, 23, 42, 0.14)" />

        {/* Back Decorative Fan Mini-Card Left */}
        <rect
          x="10"
          y="10"
          width="32"
          height="42"
          rx="8"
          transform="rotate(-14 10 10)"
          fill="#EF4444"
          stroke="#FFFFFF"
          strokeWidth="2"
        />

        {/* Back Decorative Fan Mini-Card Right */}
        <rect
          x="178"
          y="4"
          width="32"
          height="42"
          rx="8"
          transform="rotate(14 178 4)"
          fill="#10B981"
          stroke="#FFFFFF"
          strokeWidth="2"
        />

        {/* 3D Extruded Bottom Wall of Main Plaque */}
        <rect
          x="16"
          y="14"
          width="188"
          height="48"
          rx="20"
          fill="url(#logoBase3D)"
        />

        {/* 3D Metallic Gold Outer Bevel */}
        <rect
          x="16"
          y="7"
          width="188"
          height="48"
          rx="20"
          fill="url(#logoGoldRim)"
        />

        {/* Main Glossy Prism Shield Face */}
        <rect
          x="20"
          y="10"
          width="180"
          height="42"
          rx="17"
          fill="url(#logoFaceGrad)"
        />

        {/* Dynamic Inner Orbital Oval */}
        <ellipse
          cx="110"
          cy="31"
          rx="76"
          ry="16"
          transform="rotate(-4 110 31)"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="2.5"
          fill="none"
        />

        {/* Specular Top Gloss */}
        <rect
          x="26"
          y="12"
          width="168"
          height="16"
          rx="8"
          fill="url(#logoGloss)"
        />

        {/* 3D Extruded Drop Shadow Text for UUNOO */}
        <text
          x="110"
          y="44"
          textAnchor="middle"
          fill="#1E1B4B"
          fontFamily="'Space Grotesk', 'Outfit', sans-serif"
          fontWeight="900"
          fontSize="31"
          letterSpacing="3"
        >
          UUNOO
        </text>
        <text
          x="110"
          y="42"
          textAnchor="middle"
          fill="#7C2D12"
          fontFamily="'Space Grotesk', 'Outfit', sans-serif"
          fontWeight="900"
          fontSize="31"
          letterSpacing="3"
        >
          UUNOO
        </text>

        {/* Main Crisp 3D Highlighted UUNOO Wordmark */}
        <text
          x="110"
          y="40.5"
          textAnchor="middle"
          fill="url(#logoLetterGrad)"
          stroke="#4C1D95"
          strokeWidth="1.1"
          paintOrder="stroke"
          fontFamily="'Space Grotesk', 'Outfit', sans-serif"
          fontWeight="900"
          fontSize="31"
          letterSpacing="3"
        >
          UUNOO
        </text>

        {/* Corner Sparkle Star */}
        <path
          d="M192 14L194 19L199 21L194 23L192 28L190 23L185 21L190 19L192 14Z"
          fill="#FEF08A"
        />
      </svg>

      {showTagline && (
        <span
          style={{
            fontSize: `${Math.round(10 * scale)}px`,
            letterSpacing: '0.22em',
            color: '#475569',
            textTransform: 'uppercase',
            marginTop: '-2px',
            paddingLeft: '8px',
            fontWeight: 700,
          }}
        >
          Play Together. Rule the Deck.
        </span>
      )}
    </div>
  );
};
