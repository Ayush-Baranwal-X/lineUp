import { AVATARS, AVATAR_BG_COLORS, type AvatarId } from '@scribble/shared';

interface AvatarProps {
  avatarId: AvatarId;
  bgColor?: string;
  size?: number;
  className?: string;
}

function renderCharacterSvg(id: AvatarId) {
  switch (id) {
    case 'fox':
      return (
        <g>
          <polygon points="18,16 28,36 14,38" fill="#EA580C" stroke="#1A1B26" strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="46,16 36,36 50,38" fill="#EA580C" stroke="#1A1B26" strokeWidth="2.4" strokeLinejoin="round" />
          <ellipse cx="32" cy="36" rx="17" ry="14" fill="#F97316" stroke="#1A1B26" strokeWidth="2.4" />
          <path d="M18,38 Q32,50 46,38 Q39,34 32,39 Q25,34 18,38 Z" fill="#FFFDF8" />
          <circle cx="25" cy="33" r="2.5" fill="#1A1B26" />
          <circle cx="39" cy="33" r="2.5" fill="#1A1B26" />
          <circle cx="32" cy="40" r="3" fill="#1A1B26" />
        </g>
      );
    case 'cat':
      return (
        <g>
          <polygon points="17,15 27,28 15,32" fill="#3B82F6" stroke="#1A1B26" strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="47,15 37,28 49,32" fill="#3B82F6" stroke="#1A1B26" strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="32" cy="36" r="16" fill="#60A5FA" stroke="#1A1B26" strokeWidth="2.4" />
          <circle cx="25.5" cy="34" r="2.6" fill="#1A1B26" />
          <circle cx="38.5" cy="34" r="2.6" fill="#1A1B26" />
          <polygon points="30,38 34,38 32,41" fill="#F472B6" />
          <path d="M27,43 Q32,46 37,43" fill="none" stroke="#1A1B26" strokeWidth="2" strokeLinecap="round" />
          <line x1="12" y1="36" x2="20" y2="37" stroke="#1A1B26" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="44" y1="37" x2="52" y2="36" stroke="#1A1B26" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    case 'frog':
      return (
        <g>
          <circle cx="22" cy="24" r="7" fill="#4ADE80" stroke="#1A1B26" strokeWidth="2.4" />
          <circle cx="42" cy="24" r="7" fill="#4ADE80" stroke="#1A1B26" strokeWidth="2.4" />
          <ellipse cx="32" cy="38" rx="18" ry="13" fill="#4ADE80" stroke="#1A1B26" strokeWidth="2.4" />
          <circle cx="22" cy="24" r="3" fill="#FFFDF8" />
          <circle cx="42" cy="24" r="3" fill="#FFFDF8" />
          <circle cx="22" cy="24" r="1.6" fill="#1A1B26" />
          <circle cx="42" cy="24" r="1.6" fill="#1A1B26" />
          <circle cx="22" cy="38" r="2.5" fill="#FCA5A5" />
          <circle cx="42" cy="38" r="2.5" fill="#FCA5A5" />
          <path d="M24,40 Q32,46 40,40" fill="none" stroke="#1A1B26" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    case 'bot':
      return (
        <g>
          <line x1="32" y1="12" x2="32" y2="20" stroke="#1A1B26" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="11" r="3.5" fill="#FBBF24" stroke="#1A1B26" strokeWidth="2" />
          <rect x="15" y="20" width="34" height="28" rx="7" fill="#A78BFA" stroke="#1A1B26" strokeWidth="2.4" />
          <rect x="20" y="26" width="24" height="10" rx="4" fill="#1A1B26" />
          <circle cx="26.5" cy="31" r="2.5" fill="#34D399" />
          <circle cx="37.5" cy="31" r="2.5" fill="#34D399" />
          <line x1="24" y1="42" x2="40" y2="42" stroke="#1A1B26" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    case 'dino':
      return (
        <g>
          <polygon points="24,13 28,21 20,21" fill="#F43F5E" stroke="#1A1B26" strokeWidth="2" />
          <polygon points="34,11 38,20 30,20" fill="#F43F5E" stroke="#1A1B26" strokeWidth="2" />
          <path d="M16,42 Q16,20 33,20 Q49,20 49,35 Q49,48 32,48 Q16,48 16,42 Z" fill="#FB7185" stroke="#1A1B26" strokeWidth="2.4" />
          <circle cx="28" cy="30" r="2.6" fill="#1A1B26" />
          <circle cx="40" cy="30" r="2.6" fill="#1A1B26" />
          <path d="M27,39 Q35,44 43,38" fill="none" stroke="#1A1B26" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="31,40 34,40 32.5,43" fill="#FFFDF8" />
        </g>
      );
    case 'duck':
      return (
        <g>
          <path d="M29,14 Q32,10 36,16" fill="none" stroke="#1A1B26" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="34" r="16" fill="#FACC15" stroke="#1A1B26" strokeWidth="2.4" />
          <circle cx="25" cy="31" r="2.5" fill="#1A1B26" />
          <circle cx="39" cy="31" r="2.5" fill="#1A1B26" />
          <ellipse cx="32" cy="39" rx="8" ry="4.5" fill="#F97316" stroke="#1A1B26" strokeWidth="2.2" />
        </g>
      );
    case 'owl':
      return (
        <g>
          <polygon points="17,16 25,24 16,28" fill="#6366F1" stroke="#1A1B26" strokeWidth="2.2" />
          <polygon points="47,16 39,24 48,28" fill="#6366F1" stroke="#1A1B26" strokeWidth="2.2" />
          <ellipse cx="32" cy="36" rx="16" ry="15" fill="#818CF8" stroke="#1A1B26" strokeWidth="2.4" />
          <circle cx="25" cy="33" r="6" fill="#FFFDF8" stroke="#1A1B26" strokeWidth="2" />
          <circle cx="39" cy="33" r="6" fill="#FFFDF8" stroke="#1A1B26" strokeWidth="2" />
          <circle cx="25" cy="33" r="2.4" fill="#1A1B26" />
          <circle cx="39" cy="33" r="2.4" fill="#1A1B26" />
          <polygon points="29,38 35,38 32,43" fill="#FBBF24" stroke="#1A1B26" strokeWidth="1.8" />
        </g>
      );
    case 'ghost':
      return (
        <g>
          <path
            d="M17,48 L17,31 A15,15 0 0,1 47,31 L47,48 L41,44 L36,48 L32,44 L28,48 L23,44 Z"
            fill="#FFFDF8"
            stroke="#1A1B26"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="26" cy="30" r="2.8" fill="#1A1B26" />
          <circle cx="38" cy="30" r="2.8" fill="#1A1B26" />
          <ellipse cx="32" cy="37" rx="3.2" ry="4" fill="#1A1B26" />
        </g>
      );
    case 'capy':
      return (
        <g>
          <circle cx="20" cy="23" r="4.5" fill="#B45309" stroke="#1A1B26" strokeWidth="2.2" />
          <circle cx="44" cy="23" r="4.5" fill="#B45309" stroke="#1A1B26" strokeWidth="2.2" />
          <rect x="14" y="22" width="36" height="26" rx="13" fill="#D97706" stroke="#1A1B26" strokeWidth="2.4" />
          <ellipse cx="32" cy="40" rx="11" ry="7" fill="#F59E0B" stroke="#1A1B26" strokeWidth="2" />
          <line x1="22" y1="30" x2="27" y2="30" stroke="#1A1B26" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="37" y1="30" x2="42" y2="30" stroke="#1A1B26" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="28" cy="39" r="1.5" fill="#1A1B26" />
          <circle cx="36" cy="39" r="1.5" fill="#1A1B26" />
          <circle cx="32" cy="17" r="4.2" fill="#F97316" stroke="#1A1B26" strokeWidth="1.8" />
        </g>
      );
    case 'taco':
      return (
        <g>
          <path d="M13,43 A19,19 0 0,1 51,43 Z" fill="#FBBF24" stroke="#1A1B26" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M18,37 Q23,31 28,36 Q33,30 38,36 Q43,31 46,37" fill="none" stroke="#22C55E" strokeWidth="3" strokeLinecap="round" />
          <circle cx="26" cy="35" r="2.2" fill="#1A1B26" />
          <circle cx="38" cy="35" r="2.2" fill="#1A1B26" />
          <path d="M29,39 Q32,42 35,39" fill="none" stroke="#1A1B26" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'octo':
      return (
        <g>
          <circle cx="32" cy="30" r="15" fill="#E879F9" stroke="#1A1B26" strokeWidth="2.4" />
          <path d="M19,40 Q17,49 23,48" fill="none" stroke="#1A1B26" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M27,43 Q27,50 31,49" fill="none" stroke="#1A1B26" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M37,43 Q37,50 33,49" fill="none" stroke="#1A1B26" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M45,40 Q47,49 41,48" fill="none" stroke="#1A1B26" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="26.5" cy="29" r="2.6" fill="#1A1B26" />
          <circle cx="37.5" cy="29" r="2.6" fill="#1A1B26" />
          <path d="M28,35 Q32,38 36,35" fill="none" stroke="#1A1B26" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'cactus':
      return (
        <g>
          <rect x="24" y="15" width="16" height="33" rx="8" fill="#10B981" stroke="#1A1B26" strokeWidth="2.4" />
          <path d="M24,33 L18,33 A4,4 0 0,1 14,29 L14,24" fill="none" stroke="#10B981" strokeWidth="6" strokeLinecap="round" />
          <path d="M24,33 L18,33 A4,4 0 0,1 14,29 L14,24" fill="none" stroke="#1A1B26" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M40,29 L46,29 A4,4 0 0,0 50,25 L50,21" fill="none" stroke="#10B981" strokeWidth="6" strokeLinecap="round" />
          <path d="M40,29 L46,29 A4,4 0 0,0 50,25 L50,21" fill="none" stroke="#1A1B26" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="29" cy="26" r="2.1" fill="#1A1B26" />
          <circle cx="35" cy="26" r="2.1" fill="#1A1B26" />
          <path d="M29.5,31 Q32,33.5 34.5,31" fill="none" stroke="#1A1B26" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="32" cy="14" r="3.5" fill="#FB7185" stroke="#1A1B26" strokeWidth="1.8" />
        </g>
      );
  }
}

export function Avatar({ avatarId, bgColor, size = 48, className = '' }: AvatarProps) {
  const meta = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];
  const bg = bgColor || meta.defaultBg;

  return (
    <div
      style={{ width: size, height: size, backgroundColor: bg }}
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl border-2 border-ink overflow-hidden select-none ${className}`}
      title={meta.label}
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="block">
        {renderCharacterSvg(avatarId)}
      </svg>
    </div>
  );
}

interface AvatarPickerProps {
  avatarId: AvatarId;
  avatarBg: string;
  onChangeAvatar: (id: AvatarId, defaultBg: string) => void;
  onChangeBg: (bg: string) => void;
}

export function AvatarPicker({
  avatarId,
  avatarBg,
  onChangeAvatar,
  onChangeBg,
}: AvatarPickerProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
        {AVATARS.map((item) => {
          const selected = item.id === avatarId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeAvatar(item.id, item.defaultBg)}
              className={`group flex flex-col items-center p-1.5 rounded-xl border-2 transition cursor-pointer ${
                selected
                  ? 'border-ink bg-marigold/30 shadow-[2px_2px_0_#1A1B26] -translate-y-0.5'
                  : 'border-ink/20 bg-white/70 hover:border-ink/60'
              }`}
              title={item.label}
            >
              <Avatar
                avatarId={item.id}
                bgColor={selected ? avatarBg : item.defaultBg}
                size={42}
              />
              <span className="mt-1 text-[10px] font-bold tracking-tight text-ink/80 truncate w-full text-center">
                {item.label.split(' ')[1] ?? item.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-bold uppercase tracking-wider text-ink/60 mr-1">
          Backdrop:
        </span>
        {AVATAR_BG_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onChangeBg(color)}
            style={{ backgroundColor: color }}
            className={`w-6 h-6 rounded-full border-2 cursor-pointer transition ${
              avatarBg === color
                ? 'border-ink scale-115 shadow-[2px_2px_0_#1A1B26]'
                : 'border-ink/30 hover:scale-105'
            }`}
            aria-label={`Select backdrop color ${color}`}
          />
        ))}
      </div>
    </div>
  );
}
