import { Play, Settings } from 'lucide-react';
import { getText } from '../game/i18n';
import { Language } from '../game/types';

interface TitleScreenProps {
  language: Language;
  onPlay: () => void;
  onOpenSettings: () => void;
  onToggleLanguage: () => void;
}

export function TitleScreen({ language, onPlay, onOpenSettings, onToggleLanguage }: TitleScreenProps) {
  const t = getText(language);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between p-6 sm:p-10">
      {/* Subtle top-right language switcher */}
      <div className="pointer-events-auto flex w-full justify-end">
        <button
          onClick={onToggleLanguage}
          className="cursor-pointer rounded-lg border border-white/20 bg-[#0b0e14]/80 px-3.5 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-[#0b0e14]"
        >
          {language === 'si' ? 'English' : 'සිංහල'}
        </button>
      </div>

      {/* Bottom-aligned dramatic title lockup so the live 3D skyline stays visible */}
      <div className="pointer-events-auto flex w-full max-w-xl flex-col items-center gap-4 pb-4 text-center">
        <div>
          <h1
            className="font-display text-5xl font-bold tracking-wider text-white sm:text-7xl"
            style={{ textShadow: '0 6px 28px rgba(0,0,0,0.65)' }}
          >
            SUNSET BAY
          </h1>
          <p
            className="mt-2 text-sm font-medium text-amber-200 sm:text-base"
            style={{ textShadow: '0 2px 12px rgba(0,0,0,0.85)' }}
          >
            {t.tagline}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            onClick={onPlay}
            className="flex cursor-pointer items-center gap-2 rounded-lg bg-amber-500 px-7 py-3 text-sm font-bold text-slate-950 shadow-xl transition-transform hover:scale-[1.03] hover:bg-amber-400 whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{t.play}</span>
          </button>

          <button
            onClick={onOpenSettings}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-[#0b0e14]/85 px-6 py-3 text-sm font-semibold text-white shadow-xl transition-colors hover:bg-[#0b0e14] whitespace-nowrap"
          >
            <Settings className="h-4 w-4" />
            <span>{t.settings}</span>
          </button>
        </div>
      </div>

      {/* Bottom hairline spacer */}
      <div className="h-2" />
    </div>
  );
}
