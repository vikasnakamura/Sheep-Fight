import type { SheepKind, Team } from '../game/types';

interface SheepPreviewProps {
  kind: SheepKind;
  team: Team;
  size?: number;
}

export function SheepPreview({ kind, team, size = 44 }: SheepPreviewProps) {
  const isKing = kind === 'king';
  const isBomber = kind === 'bomber';
  const isKnight = kind === 'knight';
  const isMedic = kind === 'medic';
  const isGlacier = kind === 'glacier';
  const woolFill = isKing
    ? '#fde047'
    : isMedic
      ? '#a7f3d0'
      : isGlacier
        ? '#bae6fd'
        : team === 'P1'
          ? '#ffffff'
          : '#4a3d38';
  const woolShadow = isKing
    ? '#eab308'
    : isMedic
      ? '#34d399'
      : isGlacier
        ? '#38bdf8'
        : team === 'P1'
          ? '#e2e8f0'
          : '#322925';
  const woolStroke = isKing
    ? '#854d0e'
    : isMedic
      ? '#065f46'
      : isGlacier
        ? '#0369a1'
        : '#1e293b';
  const faceFill = team === 'P1' ? '#fde68a' : '#786258';
  const earInner = team === 'P1' ? '#fda4af' : '#a88479';
  const scarfFill = team === 'P1' ? '#2563eb' : '#dc2626';
  const hasHorns = kind === 'ram' || kind === 'giant' || kind === 'king' || kind === 'glacier';
  const scaleFactor =
    kind === 'lamb'
      ? 0.8
      : kind === 'standard' || kind === 'bomber' || kind === 'medic'
        ? 0.94
        : kind === 'ram' || kind === 'glacier'
          ? 1.02
          : kind === 'knight'
            ? 1.05
            : kind === 'giant'
              ? 1.12
              : 1.06;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <g transform={`translate(32 34) scale(${scaleFactor}) translate(-32 -34)`}>
        {/* 4 Little Legs & Hooves */}
        <rect x="20" y="43" width="5" height="9" rx="2" fill={faceFill} stroke={woolStroke} strokeWidth="1.6" />
        <rect x="39" y="43" width="5" height="9" rx="2" fill={faceFill} stroke={woolStroke} strokeWidth="1.6" />
        <rect x="19.5" y="49" width="6" height="4" rx="1.5" fill="#111827" />
        <rect x="38.5" y="49" width="6" height="4" rx="1.5" fill="#111827" />

        {/* Wool Bomber Sparking Bomb Pack behind shoulder */}
        {isBomber && (
          <g>
            <circle cx="48" cy="18" r="7.5" fill="#1e293b" stroke="#0f172a" strokeWidth="1.8" />
            <rect x="46" y="9" width="4" height="4" rx="1" fill="#94a3b8" />
            <path d="M48 9 Q51 4 54 6" fill="none" stroke="#d97706" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="54.5" cy="6" r="2.8" fill="#f97316" />
            <circle cx="54.5" cy="6" r="1.3" fill="#fef08a" />
          </g>
        )}

        {/* Fluffy Wool Cloud Body */}
        <circle cx="20" cy="27" r="10.5" fill={woolFill} stroke={woolStroke} strokeWidth="2.2" />
        <circle cx="44" cy="27" r="10.5" fill={woolFill} stroke={woolStroke} strokeWidth="2.2" />
        <circle cx="19" cy="38" r="10.5" fill={woolFill} stroke={woolStroke} strokeWidth="2.2" />
        <circle cx="45" cy="38" r="10.5" fill={woolFill} stroke={woolStroke} strokeWidth="2.2" />
        <circle cx="32" cy="20" r="11" fill={woolFill} stroke={woolStroke} strokeWidth="2.2" />
        <circle cx="32" cy="43" r="10.5" fill={woolFill} stroke={woolStroke} strokeWidth="2.2" />
        <ellipse cx="32" cy="32" rx="17" ry="15" fill={woolFill} />
        <path d="M18 39 Q32 46 46 39" fill="none" stroke={woolShadow} strokeWidth="3" strokeLinecap="round" />

        {/* Scarf Collar */}
        <rect x="21" y="38" width="22" height="5.5" rx="2.5" fill={scarfFill} stroke="#0f172a" strokeWidth="1.6" />

        {/* Floppy Ears */}
        <g transform="translate(18 28) rotate(-20)">
          <ellipse cx="0" cy="0" rx="6.5" ry="3.3" fill={faceFill} stroke={woolStroke} strokeWidth="1.8" />
          <ellipse cx="0" cy="0" rx="3.8" ry="1.6" fill={earInner} />
        </g>
        <g transform="translate(46 28) rotate(20)">
          <ellipse cx="0" cy="0" rx="6.5" ry="3.3" fill={faceFill} stroke={woolStroke} strokeWidth="1.8" />
          <ellipse cx="0" cy="0" rx="3.8" ry="1.6" fill={earInner} />
        </g>

        {/* Curled Horns */}
        {hasHorns && (
          <>
            <path
              d="M23 21 C14 16, 13 28, 20 29 C22 26, 18 24, 23 24 Z"
              fill={isGlacier ? '#38bdf8' : kind === 'giant' ? '#f59e0b' : '#fbbf24'}
              stroke={isGlacier ? '#0c4a6e' : '#451a03'}
              strokeWidth="1.8"
            />
            <path
              d="M41 21 C50 16, 51 28, 44 29 C42 26, 46 24, 41 24 Z"
              fill={isGlacier ? '#38bdf8' : kind === 'giant' ? '#f59e0b' : '#fbbf24'}
              stroke={isGlacier ? '#0c4a6e' : '#451a03'}
              strokeWidth="1.8"
            />
          </>
        )}

        {/* Face */}
        <ellipse cx="32" cy="30" rx="11" ry="9.5" fill={faceFill} stroke={woolStroke} strokeWidth="2" />

        {/* Shield Knight Steel Helmet OR Clover Medic Nurse Cap */}
        {isKnight ? (
          <g>
            <path
              d="M20 27 C20 15, 44 15, 44 27 L41 25 L23 25 Z"
              fill="#cbd5e1"
              stroke="#334155"
              strokeWidth="1.8"
            />
            <rect x="29.5" y="10" width="5" height="8" rx="2" fill={scarfFill} stroke="#0f172a" strokeWidth="1.2" />
            <circle cx="16" cy="36" r="6" fill="#94a3b8" stroke="#334155" strokeWidth="1.6" />
            <circle cx="16" cy="36" r="2.5" fill={scarfFill} />
          </g>
        ) : isMedic ? (
          <g>
            <path
              d="M21 25 C21 15, 43 15, 43 25 L41 24 L23 24 Z"
              fill="#ffffff"
              stroke="#065f46"
              strokeWidth="1.8"
            />
            <rect x="30.2" y="16.2" width="3.6" height="8.6" rx="0.8" fill="#10b981" />
            <rect x="27.7" y="18.7" width="8.6" height="3.6" rx="0.8" fill="#10b981" />
          </g>
        ) : (
          <>
            <circle cx="28" cy="21.5" r="4.5" fill={woolFill} stroke={woolStroke} strokeWidth="1.5" />
            <circle cx="36" cy="21.5" r="4.5" fill={woolFill} stroke={woolStroke} strokeWidth="1.5" />
            <circle cx="32" cy="20" r="5" fill={woolFill} stroke={woolStroke} strokeWidth="1.5" />
          </>
        )}

        {/* Eyes with Sparkle */}
        <circle cx="27.5" cy="29" r="3" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
        <circle cx="36.5" cy="29" r="3" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
        <circle cx="27.5" cy="29.4" r="1.8" fill="#0f172a" />
        <circle cx="36.5" cy="29.4" r="1.8" fill="#0f172a" />
        <circle cx="26.7" cy="28.3" r="0.8" fill="#ffffff" />
        <circle cx="35.7" cy="28.3" r="0.8" fill="#ffffff" />

        {/* Nostrils & Cute 'w' Mouth */}
        <circle cx="30" cy="33.5" r="0.9" fill="#451a03" />
        <circle cx="34" cy="33.5" r="0.9" fill="#451a03" />
        <path
          d="M29 35.2 Q30.5 37 32 35.2 Q33.5 37 35 35.2"
          fill="none"
          stroke="#451a03"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Golden King Crown */}
        {isKing && (
          <path
            d="M24 17 L25.5 9 L29.5 14 L32 7 L34.5 14 L38.5 9 L40 17 Z"
            fill="#f59e0b"
            stroke="#78350f"
            strokeWidth="1.6"
          />
        )}
      </g>
    </svg>
  );
}
