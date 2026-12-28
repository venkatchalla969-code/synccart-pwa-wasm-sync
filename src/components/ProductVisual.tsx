import React from 'react';
import type { Category, Product } from '../types/shop';

interface ProductVisualProps {
  iconKey: Product['iconKey'];
  category: Category;
  tintHex: string;
}

const BACKDROPS: Record<Category, string> = {
  Electronics: 'bg-gradient-to-br from-[#EFF6FF] via-[#E0E7FF] to-[#DBEAFE]',
  Accessories: 'bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7] to-[#FFEDD5]',
  Essentials: 'bg-gradient-to-br from-[#ECFDF5] via-[#D1FAE5] to-[#CCFBF1]',
};

export const ProductVisual: React.FC<ProductVisualProps> = ({
  iconKey,
  category,
  tintHex,
}) => {
  const idPrefix = `${iconKey}-${tintHex.replace('#', '')}`;

  const renderGraphic = () => {
    switch (iconKey) {
      case 'earbuds':
        return (
          <svg viewBox="0 0 180 130" className="w-40 h-28 drop-shadow-md" fill="none">
            <defs>
              <linearGradient id={`${idPrefix}-body`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={tintHex} />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
              <linearGradient id={`${idPrefix}-gloss`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="112" rx="46" ry="7" fill="#0F172A" opacity="0.14" />
            {/* Left earbud */}
            <rect x="62" y="18" width="16" height="36" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
            <circle cx="70" cy="28" r="10" fill={`url(#${idPrefix}-body)`} />
            <circle cx="67" cy="24" r="3" fill="#FFFFFF" opacity="0.5" />
            {/* Right earbud */}
            <rect x="102" y="18" width="16" height="36" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
            <circle cx="110" cy="28" r="10" fill={`url(#${idPrefix}-body)`} />
            <circle cx="107" cy="24" r="3" fill="#FFFFFF" opacity="0.5" />
            {/* Charging case */}
            <rect x="44" y="48" width="92" height="58" rx="22" fill={`url(#${idPrefix}-body)`} />
            <rect x="48" y="51" width="84" height="20" rx="10" fill={`url(#${idPrefix}-gloss)`} />
            <line x1="44" y1="68" x2="136" y2="68" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.5" />
            <circle cx="90" cy="82" r="3.5" fill="#34D399" />
          </svg>
        );
      case 'keyboard':
        return (
          <svg viewBox="0 0 180 130" className="w-44 h-28 drop-shadow-md" fill="none">
            <defs>
              <linearGradient id={`${idPrefix}-deck`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={tintHex} />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="108" rx="68" ry="8" fill="#0F172A" opacity="0.16" />
            {/* Base bevel */}
            <rect x="18" y="34" width="144" height="68" rx="10" fill="#0F172A" opacity="0.85" />
            {/* Top chassis */}
            <rect x="18" y="28" width="144" height="64" rx="10" fill={`url(#${idPrefix}-deck)`} />
            {/* Backlight glow strip */}
            <rect x="26" y="36" width="128" height="48" rx="5" fill="#0F172A" opacity="0.45" />
            {/* Row 1 keys */}
            {[30, 46, 62, 78, 94, 110, 126, 140].map((x, idx) => (
              <rect
                key={`k1-${x}`}
                x={x}
                y="40"
                width={idx === 7 ? 12 : 12}
                height="11"
                rx="2.5"
                fill={idx === 0 ? '#F97316' : idx === 7 ? '#38BDF8' : '#E2E8F0'}
              />
            ))}
            {/* Row 2 keys */}
            {[30, 49, 65, 81, 97, 113, 129].map((x, idx) => (
              <rect
                key={`k2-${x}`}
                x={x}
                y="55"
                width={idx === 0 ? 15 : idx === 6 ? 22 : 12}
                height="11"
                rx="2.5"
                fill={idx === 6 ? '#6366F1' : '#F1F5F9'}
              />
            ))}
            {/* Row 3 keys */}
            <rect x="30" y="70" width="22" height="10" rx="2.5" fill="#CBD5E1" />
            <rect x="56" y="70" width="60" height="10" rx="2.5" fill="#FFFFFF" />
            <rect x="120" y="70" width="14" height="10" rx="2.5" fill="#CBD5E1" />
            <rect x="138" y="70" width="14" height="10" rx="2.5" fill="#CBD5E1" />
          </svg>
        );
      case 'powerbank':
        return (
          <svg viewBox="0 0 180 130" className="w-40 h-28 drop-shadow-md" fill="none">
            <defs>
              <linearGradient id={`${idPrefix}-pb`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={tintHex} />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="112" rx="34" ry="7" fill="#0F172A" opacity="0.16" />
            {/* Side thickness */}
            <rect x="60" y="16" width="66" height="92" rx="14" fill="#0F172A" />
            {/* Main body */}
            <rect x="54" y="14" width="66" height="92" rx="14" fill={`url(#${idPrefix}-pb)`} />
            {/* Highlight sheen */}
            <rect x="60" y="20" width="20" height="80" rx="8" fill="#FFFFFF" opacity="0.09" />
            {/* LED display bar */}
            <rect x="68" y="28" width="38" height="14" rx="4" fill="#0F172A" opacity="0.85" />
            <text x="87" y="38.5" textAnchor="middle" fill="#38BDF8" fontSize="9" fontFamily="monospace" fontWeight="700">
              100%
            </text>
            {/* Bolt emblem */}
            <path d="M90 54 L78 73 H87 L84 88 L98 67 H89 Z" fill="#FACC15" />
            {/* Port edge hint */}
            <rect x="70" y="100" width="12" height="3" rx="1.5" fill="#94A3B8" />
            <rect x="92" y="100" width="12" height="3" rx="1.5" fill="#94A3B8" />
          </svg>
        );
      case 'backpack':
        return (
          <svg viewBox="0 0 180 130" className="w-40 h-28 drop-shadow-md" fill="none">
            <defs>
              <linearGradient id={`${idPrefix}-bag`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={tintHex} />
                <stop offset="100%" stopColor="#1E293B" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="112" rx="44" ry="7" fill="#0F172A" opacity="0.16" />
            {/* Top handle */}
            <path d="M74 26 C74 11, 106 11, 106 26" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" />
            {/* Side pockets */}
            <rect x="44" y="66" width="14" height="32" rx="5" fill="#0F172A" opacity="0.35" />
            <rect x="122" y="66" width="14" height="32" rx="5" fill="#0F172A" opacity="0.35" />
            {/* Main body */}
            <rect x="52" y="24" width="76" height="84" rx="20" fill={`url(#${idPrefix}-bag)`} />
            {/* Flap zipper accent */}
            <path d="M58 50 Q90 42 122 50" stroke="#FCD34D" strokeWidth="3" strokeLinecap="round" />
            {/* Front pocket */}
            <rect x="64" y="62" width="52" height="36" rx="10" fill="#0F172A" opacity="0.22" />
            <rect x="64" y="62" width="52" height="36" rx="10" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="1.5" />
            <rect x="72" y="72" width="36" height="4" rx="2" fill="#FDE68A" opacity="0.85" />
            {/* Brand patch */}
            <rect x="81" y="34" width="18" height="10" rx="2" fill="#FEF3C7" />
          </svg>
        );
      case 'stand':
        return (
          <svg viewBox="0 0 180 130" className="w-40 h-28 drop-shadow-md" fill="none">
            <defs>
              <linearGradient id={`${idPrefix}-metal`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="50%" stopColor={tintHex} />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="112" rx="46" ry="7" fill="#0F172A" opacity="0.14" />
            {/* Base plate */}
            <rect x="46" y="96" width="88" height="11" rx="5.5" fill={`url(#${idPrefix}-metal)`} />
            {/* Support arm */}
            <path d="M98 98 L82 48 L96 44 L112 98 Z" fill={tintHex} opacity="0.9" />
            {/* Phone resting on stand */}
            <g transform="rotate(-14 78 56)">
              <rect x="52" y="18" width="46" height="74" rx="8" fill="#0F172A" />
              <rect x="56" y="22" width="38" height="66" rx="5" fill="#1E293B" />
              <rect x="56" y="22" width="38" height="66" rx="5" fill="#38BDF8" opacity="0.22" />
              <rect x="66" y="25" width="18" height="3.5" rx="1.75" fill="#0F172A" />
              <rect x="62" y="38" width="26" height="5" rx="2" fill="#FDE68A" />
              <rect x="62" y="48" width="20" height="4" rx="2" fill="#FFFFFF" opacity="0.55" />
              <rect x="62" y="56" width="24" height="4" rx="2" fill="#FFFFFF" opacity="0.35" />
            </g>
            {/* Cradle lip */}
            <rect x="56" y="84" width="26" height="6" rx="3" fill={tintHex} />
          </svg>
        );
      case 'lamp':
        return (
          <svg viewBox="0 0 180 130" className="w-40 h-28 drop-shadow-md" fill="none">
            <defs>
              <linearGradient id={`${idPrefix}-beam`} x1="0.5" y1="0" x2="0.5" y2="1">
                <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#FEF3C7" stopOpacity="0" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="112" rx="46" ry="7" fill="#0F172A" opacity="0.14" />
            {/* Warm light cone */}
            <path d="M98 44 L148 108 H66 Z" fill={`url(#${idPrefix}-beam)`} />
            {/* Weighted base */}
            <rect x="44" y="96" width="58" height="12" rx="6" fill={tintHex} />
            <circle cx="72" cy="102" r="2.5" fill="#FEF3C7" />
            {/* Articulated arm */}
            <path d="M68 96 L52 54 L96 28" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="52" cy="54" r="5" fill={tintHex} />
            {/* Lamp shade */}
            <path d="M84 22 L124 38 L108 52 L74 36 Z" fill={tintHex} />
            <ellipse cx="101" cy="46" rx="14" ry="4" transform="rotate(24 101 46)" fill="#FEF08A" />
          </svg>
        );
      case 'bottle':
        return (
          <svg viewBox="0 0 180 130" className="w-40 h-28 drop-shadow-md" fill="none">
            <defs>
              <linearGradient id={`${idPrefix}-steel`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0F172A" stopOpacity="0.25" />
                <stop offset="32%" stopColor="#FFFFFF" stopOpacity="0.35" />
                <stop offset="65%" stopColor={tintHex} stopOpacity="0" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0.3" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="112" rx="28" ry="6" fill="#0F172A" opacity="0.16" />
            {/* Cap loop */}
            <path d="M78 16 C78 8, 102 8, 102 16" stroke="#1E293B" strokeWidth="3.5" fill="none" />
            <rect x="76" y="14" width="28" height="14" rx="4" fill="#1E293B" />
            {/* Silver neck */}
            <rect x="79" y="27" width="22" height="7" fill="#CBD5E1" />
            {/* Flask body */}
            <path d="M78 34 H102 L110 46 V100 A8 8 0 0 1 102 108 H78 A8 8 0 0 1 70 100 V46 Z" fill={tintHex} />
            {/* Cylindrical shading */}
            <path d="M78 34 H102 L110 46 V100 A8 8 0 0 1 102 108 H78 A8 8 0 0 1 70 100 V46 Z" fill={`url(#${idPrefix}-steel)`} />
            {/* Minimal band */}
            <rect x="70" y="68" width="40" height="14" fill="#FFFFFF" opacity="0.2" />
            <rect x="82" y="73" width="16" height="4" rx="2" fill="#FFFFFF" opacity="0.85" />
          </svg>
        );
      case 'notebook':
        return (
          <svg viewBox="0 0 180 130" className="w-40 h-28 drop-shadow-md" fill="none">
            <ellipse cx="92" cy="112" rx="48" ry="7" fill="#0F172A" opacity="0.15" />
            {/* Back notebook */}
            <g transform="rotate(-10 74 64)">
              <rect x="44" y="22" width="58" height="78" rx="6" fill="#0F766E" />
              <rect x="44" y="22" width="10" height="78" rx="3" fill="#115E59" />
            </g>
            {/* Middle notebook */}
            <g transform="rotate(-2 92 64)">
              <rect x="62" y="20" width="58" height="78" rx="6" fill="#0F172A" />
              <rect x="62" y="20" width="10" height="78" rx="3" fill="#334155" />
            </g>
            {/* Front notebook */}
            <g transform="rotate(6 106 66)">
              <rect x="78" y="20" width="60" height="80" rx="6" fill={tintHex} />
              <rect x="78" y="20" width="10" height="80" rx="3" fill="#0F172A" opacity="0.3" />
              {/* Cream paper edge */}
              <rect x="134" y="24" width="4" height="72" rx="1" fill="#FEF3C7" />
              {/* Title sticker */}
              <rect x="98" y="38" width="28" height="16" rx="3" fill="#FFFFFF" opacity="0.9" />
              <line x1="103" y1="44" x2="121" y2="44" stroke={tintHex} strokeWidth="2" />
              <line x1="103" y1="49" x2="115" y2="49" stroke="#94A3B8" strokeWidth="1.5" />
              {/* Elastic band */}
              <line x1="126" y1="20" x2="126" y2="100" stroke="#0F172A" strokeOpacity="0.45" strokeWidth="3.5" />
            </g>
          </svg>
        );
      case 'hoodie':
      default:
        return (
          <svg viewBox="0 0 180 130" className="w-40 h-28 drop-shadow-md" fill="none">
            <defs>
              <linearGradient id={`${idPrefix}-cloth`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={tintHex} />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="113" rx="44" ry="7" fill="#0F172A" opacity="0.15" />
            {/* Hood */}
            <path d="M68 24 C68 10, 112 10, 112 24 L106 34 H74 Z" fill="#0F172A" opacity="0.35" />
            {/* Torso & sleeves */}
            <path
              d="M62 24 Q90 36 118 24 L144 48 L130 68 L118 56 V106 H62 V56 L50 68 L36 48 Z"
              fill={`url(#${idPrefix}-cloth)`}
              stroke="#0F172A"
              strokeOpacity="0.15"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Collar opening */}
            <path d="M74 26 Q90 42 106 26" fill="#0F172A" opacity="0.45" />
            {/* Drawstrings */}
            <path d="M84 32 V54" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M96 32 V50" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" />
            {/* Kangaroo pocket */}
            <path d="M70 76 H110 L114 96 H66 Z" fill="#0F172A" opacity="0.22" />
            <path d="M70 76 H110 L114 96 H66 Z" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1.5" />
            {/* Ribbed cuffs & hem */}
            <rect x="62" y="100" width="56" height="6" rx="2" fill="#0F172A" opacity="0.35" />
          </svg>
        );
    }
  };

  return (
    <div
      className={`relative flex items-center justify-center h-44 ${BACKDROPS[category]} border-b border-slate-200/70 overflow-hidden select-none`}
    >
      <div className="transition-transform duration-200 group-hover:scale-105">
        {renderGraphic()}
      </div>
    </div>
  );
};
