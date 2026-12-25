import React from 'react';
import { Card, CardColor, COLOR_ACCESSIBILITY_META } from '@uunoo/shared-types';

interface CardFrontProps {
  card: Card;
  skin?: 'liquid-prism' | 'obsidian-gold' | 'cyber-aurora' | 'emerald-glass';
  colorblindMode?: boolean;
  compact?: boolean;
}

const COLOR_GRADIENTS: Record<
  CardColor,
  { bgStart: string; bgEnd: string; ring: string; accent: string }
> = {
  crimson: {
    bgStart: '#4C0519',
    bgEnd: '#BE185D',
    ring: '#FB7185',
    accent: '#EC4899',
  },
  azure: {
    bgStart: '#0C4A6E',
    bgEnd: '#1D4ED8',
    ring: '#67E8F9',
    accent: '#22D3EE',
  },
  emerald: {
    bgStart: '#064E3B',
    bgEnd: '#047857',
    ring: '#6EE7B7',
    accent: '#10B981',
  },
  amber: {
    bgStart: '#78350F',
    bgEnd: '#D97706',
    ring: '#FDE047',
    accent: '#FACC15',
  },
  wild: {
    bgStart: '#1E1B4B',
    bgEnd: '#3B0764',
    ring: '#22D3EE',
    accent: '#EC4899',
  },
};

export const ColorblindGlyph: React.FC<{ color: CardColor; size?: number }> = ({
  color,
  size = 14,
}) => {
  switch (color) {
    case 'crimson':
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
          <polygon points="10,2 18,17 2,17" stroke="#F8FAFC" strokeWidth="2.2" fill="rgba(255,255,255,0.2)" />
        </svg>
      );
    case 'azure':
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
          <polygon points="10,2 18,10 10,18 2,10" stroke="#F8FAFC" strokeWidth="2.2" fill="rgba(255,255,255,0.2)" />
        </svg>
      );
    case 'emerald':
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
          <polygon points="10,2 17,6 17,14 10,18 3,14 3,6" stroke="#F8FAFC" strokeWidth="2.2" fill="rgba(255,255,255,0.2)" />
        </svg>
      );
    case 'amber':
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="7" stroke="#F8FAFC" strokeWidth="2.2" fill="rgba(255,255,255,0.2)" />
          <circle cx="10" cy="10" r="2.5" fill="#F8FAFC" />
        </svg>
      );
    case 'wild':
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
          <path d="M10 1L12.5 7.5L19 10L12.5 12.5L10 19L7.5 12.5L1 10L7.5 7.5Z" fill="#F8FAFC" />
        </svg>
      );
  }
};

function getCornerLabel(card: Card): string {
  switch (card.kind) {
    case 'number':
      return String(card.value ?? 0);
    case 'skip':
      return 'SKP';
    case 'reverse':
      return 'REV';
    case 'draw2':
      return '+2';
    case 'color_drawer':
      return 'DRW';
    case 'wild':
      return 'WLD';
    case 'wild4':
      return '+4';
    case 'mirror_shield':
      return 'SHD';
    case 'color_storm':
      return 'STM';
    case 'hand_swap':
      return 'SWP';
    case 'time_freeze':
      return 'FRZ';
    case 'double_trouble':
      return 'DBL';
  }
}

export const UunooCardFace: React.FC<CardFrontProps> = ({
  card,
  skin = 'liquid-prism',
  colorblindMode = true,
}) => {
  const palette = COLOR_GRADIENTS[card.color];
  const label = getCornerLabel(card);
  const meta = COLOR_ACCESSIBILITY_META[card.color];
  const gradId = `card_grad_${card.id}_${skin}`;

  return (
    <svg
      viewBox="0 0 160 232"
      className="w-full h-full block select-none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${meta.label} ${label}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="160" y2="232" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.bgStart} />
          <stop offset="100%" stopColor={palette.bgEnd} />
        </linearGradient>
        <linearGradient id={`${gradId}_glass`} x1="0" y1="0" x2="160" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(255,255,255,0.34)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.02)" />
        </linearGradient>
        <linearGradient id={`${gradId}_wild`} x1="0" y1="0" x2="160" y2="232" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EC4899" />
          <stop offset="33%" stopColor="#22D3EE" />
          <stop offset="66%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#FACC15" />
        </linearGradient>
      </defs>

      {/* Outer Frosted Card Chassis */}
      <rect
        x="2"
        y="2"
        width="156"
        height="228"
        rx="18"
        fill={`url(#${gradId})`}
        stroke={skin === 'obsidian-gold' ? '#FACC15' : 'rgba(255,255,255,0.45)'}
        strokeWidth="3"
      />

      {/* Inner Specular Glass Border */}
      <rect
        x="9"
        y="9"
        width="142"
        height="214"
        rx="13"
        fill="none"
        stroke={card.color === 'wild' ? `url(#${gradId}_wild)` : palette.ring}
        strokeWidth="1.6"
        strokeOpacity="0.75"
      />

      {/* Diagonal Liquid Glass Sheen */}
      <path
        d="M12 18C12 13.5 15.5 10 20 10H140C144.5 10 148 13.5 148 18V86C106 108 54 78 12 104V18Z"
        fill={`url(#${gradId}_glass)`}
      />

      {/* Center Orbital Ring */}
      <ellipse
        cx="80"
        cy="116"
        rx="54"
        ry="74"
        transform="rotate(-22 80 116)"
        fill="rgba(7, 11, 24, 0.42)"
        stroke={card.color === 'wild' ? `url(#${gradId}_wild)` : palette.ring}
        strokeWidth="3"
      />

      {/* Top-Left Index & Accessibility Glyph */}
      <text
        x="18"
        y="36"
        fill="#F8FAFC"
        fontFamily="'Space Grotesk', sans-serif"
        fontWeight="800"
        fontSize={label.length > 2 ? '18' : '24'}
      >
        {label}
      </text>
      {colorblindMode && (
        <g transform="translate(18, 42)">
          <ColorblindGlyph color={card.color} size={16} />
        </g>
      )}

      {/* Bottom-Right Inverted Index */}
      <g transform="rotate(180 80 116)">
        <text
          x="18"
          y="36"
          fill="#F8FAFC"
          fontFamily="'Space Grotesk', sans-serif"
          fontWeight="800"
          fontSize={label.length > 2 ? '18' : '24'}
        >
          {label}
        </text>
        {colorblindMode && (
          <g transform="translate(18, 42)">
            <ColorblindGlyph color={card.color} size={16} />
          </g>
        )}
      </g>

      {/* Center Custom Artwork */}
      {card.kind === 'number' && (
        <text
          x="80"
          y="138"
          textAnchor="middle"
          fill="#F8FAFC"
          fontFamily="'Space Grotesk', sans-serif"
          fontWeight="800"
          fontSize="68"
        >
          {card.value}
        </text>
      )}

      {card.kind === 'skip' && (
        <g stroke="#F8FAFC" strokeWidth="6" strokeLinecap="round">
          <circle cx="80" cy="116" r="28" fill="none" />
          <line x1="60" y1="96" x2="100" y2="136" />
        </g>
      )}

      {card.kind === 'reverse' && (
        <g stroke="#F8FAFC" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M56 102H102L90 90" />
          <path d="M104 130H58L70 142" />
        </g>
      )}

      {card.kind === 'draw2' && (
        <g>
          <rect x="54" y="92" width="32" height="44" rx="6" fill="rgba(255,255,255,0.22)" stroke="#F8FAFC" strokeWidth="3" />
          <rect x="72" y="100" width="32" height="44" rx="6" fill={palette.accent} stroke="#F8FAFC" strokeWidth="3" />
          <text x="88" y="129" textAnchor="middle" fill="#F8FAFC" fontFamily="'Space Grotesk', sans-serif" fontWeight="800" fontSize="20">
            +2
          </text>
        </g>
      )}

      {card.kind === 'color_drawer' && (
        <g>
          {/* Fanned 3-card magic flush burst */}
          <rect x="44" y="92" width="32" height="44" rx="6" transform="rotate(-16 60 114)" fill="rgba(255,255,255,0.28)" stroke="#F8FAFC" strokeWidth="2.5" />
          <rect x="64" y="88" width="32" height="44" rx="6" fill={palette.accent} stroke="#FDE047" strokeWidth="2.8" />
          <rect x="84" y="92" width="32" height="44" rx="6" transform="rotate(16 100 114)" fill="rgba(255,255,255,0.35)" stroke="#F8FAFC" strokeWidth="2.5" />
          {/* Magic Sparkle Burst */}
          <path d="M80 72 L83 80 L91 83 L83 86 L80 94 L77 86 L69 83 L77 80 Z" fill="#FEF08A" />
          {/* Bold DRAWER Ribbon */}
          <rect x="42" y="132" width="76" height="22" rx="11" fill="#0F172A" stroke="#FDE047" strokeWidth="2" />
          <text
            x="80"
            y="147"
            textAnchor="middle"
            fill="#FEF08A"
            fontFamily="'Space Grotesk', sans-serif"
            fontWeight="900"
            fontSize="12"
            letterSpacing="1"
          >
            DRAWER
          </text>
        </g>
      )}

      {card.kind === 'wild' && (
        <g>
          <path d="M80 82A34 34 0 0 1 114 116H80V82Z" fill="#EC4899" />
          <path d="M114 116A34 34 0 0 1 80 150V116H114Z" fill="#22D3EE" />
          <path d="M80 150A34 34 0 0 1 46 116H80V150Z" fill="#10B981" />
          <path d="M46 116A34 34 0 0 1 80 82V116H46Z" fill="#FACC15" />
          <circle cx="80" cy="116" r="12" fill="#070B18" stroke="#F8FAFC" strokeWidth="2.5" />
        </g>
      )}

      {card.kind === 'wild4' && (
        <g>
          <rect x="48" y="88" width="26" height="36" rx="5" fill="#EC4899" stroke="#F8FAFC" strokeWidth="2.2" />
          <rect x="64" y="94" width="26" height="36" rx="5" fill="#22D3EE" stroke="#F8FAFC" strokeWidth="2.2" />
          <rect x="80" y="100" width="26" height="36" rx="5" fill="#10B981" stroke="#F8FAFC" strokeWidth="2.2" />
          <rect x="68" y="110" width="34" height="40" rx="6" fill="#070B18" stroke="#FACC15" strokeWidth="2.5" />
          <text x="85" y="137" textAnchor="middle" fill="#F8FAFC" fontFamily="'Space Grotesk', sans-serif" fontWeight="800" fontSize="20">
            +4
          </text>
        </g>
      )}

      {(card.kind === 'mirror_shield' ||
        card.kind === 'color_storm' ||
        card.kind === 'hand_swap' ||
        card.kind === 'time_freeze' ||
        card.kind === 'double_trouble') && (
        <g>
          <polygon
            points="80,82 110,116 80,150 50,116"
            fill="rgba(34,211,238,0.28)"
            stroke="#22D3EE"
            strokeWidth="3"
          />
          <text
            x="80"
            y="122"
            textAnchor="middle"
            fill="#F8FAFC"
            fontFamily="'Space Grotesk', sans-serif"
            fontWeight="800"
            fontSize="16"
          >
            {label}
          </text>
        </g>
      )}

      {/* Subtle Bottom Color Label for Small-Screen Clarity */}
      <text
        x="80"
        y="214"
        textAnchor="middle"
        fill="rgba(248,250,252,0.72)"
        fontFamily="'Inter', sans-serif"
        fontWeight="700"
        fontSize="10"
        letterSpacing="2"
      >
        {meta.shortCode}
      </text>
    </svg>
  );
};

export const UunooCardBack: React.FC<{ skin?: string }> = ({ skin = 'liquid-prism' }) => {
  return (
    <svg
      viewBox="0 0 160 232"
      className="w-full h-full block select-none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="UUNOO Card Back"
    >
      <defs>
        <linearGradient id={`backGrad_${skin}`} x1="0" y1="0" x2="160" y2="232" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#070B18" />
          <stop offset="50%" stopColor="#25134D" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={`backRing_${skin}`} x1="16" y1="20" x2="144" y2="212" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="35%" stopColor="#8B5CF6" />
          <stop offset="70%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#FACC15" />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="156"
        height="228"
        rx="18"
        fill={`url(#backGrad_${skin})`}
        stroke={`url(#backRing_${skin})`}
        strokeWidth="3"
      />
      <rect
        x="10"
        y="10"
        width="140"
        height="212"
        rx="12"
        fill="none"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1.4"
      />
      <ellipse
        cx="80"
        cy="116"
        rx="52"
        ry="72"
        transform="rotate(-24 80 116)"
        fill="rgba(139, 92, 246, 0.14)"
        stroke={`url(#backRing_${skin})`}
        strokeWidth="2.8"
      />
      <text
        x="80"
        y="122"
        textAnchor="middle"
        fill="#F8FAFC"
        fontFamily="'Space Grotesk', sans-serif"
        fontWeight="800"
        fontSize="24"
        letterSpacing="2"
      >
        UUNOO
      </text>
    </svg>
  );
};
