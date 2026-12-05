import { useEffect, type JSX } from "react";
import { FEATURES } from "../features";
import { useStore } from "../state/store";
// The Barkeep: a 2D gnome portrait in three moods. Only the brows, eyes and
// mouth change between moods, so a switch can tween instead of cutting.
export type Mood = 'neutral' | 'amused' | 'alarmed';

const BROWS: Record<Mood, string> = {
  neutral: 'M52 71 q9 -4 18 0 M90 71 q9 -4 18 0',
  amused: 'M52 68 q9 -8 18 -2 M90 66 q9 -6 18 2',
  alarmed: 'M52 64 q9 -9 18 -6 M90 58 q9 -3 18 6',
};
const EYES: Record<Mood, JSX.Element> = {
  neutral: (<><ellipse cx="61" cy="80" rx="4" ry="4.5" /><ellipse cx="99" cy="80" rx="4" ry="4.5" /></>),
  amused: (<><path d="M55 81 q6 -6 12 0" fill="none" strokeWidth="3" /><path d="M93 81 q6 -6 12 0" fill="none" strokeWidth="3" /></>),
  alarmed: (<><circle cx="61" cy="79" r="6" fill="#efe3c8" /><circle cx="61" cy="79" r="2.6" /><circle cx="99" cy="79" r="6" fill="#efe3c8" /><circle cx="99" cy="79" r="2.6" /></>),
};
const MOUTH: Record<Mood, string> = {
  neutral: 'M70 111 q10 3 20 0',
  amused: 'M66 108 q14 12 28 0',
  alarmed: 'M73 110 q7 -5 14 0 q-7 9 -14 0',
};

export function Barkeep({ mood = 'neutral', size = 96, title = 'The Barkeep' }: { mood?: Mood; size?: number; title?: string }) {
  // The score dips when the Barkeep's face changes, as if he is about to speak.
  useEffect(() => { if (FEATURES.score && useStore.getState().sound) import('../audio/score').then(s => s.duck()); }, [mood]);
  return (
    <svg viewBox="0 0 160 160" width={size} height={size} role="img" aria-label={`${title}, ${mood}`} className="barkeep">
      <defs>
        <radialGradient id="bk-bg" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#4a3220" />
          <stop offset="1" stopColor="#1f1610" />
        </radialGradient>
        <radialGradient id="bk-skin" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#f0c49a" />
          <stop offset="1" stopColor="#c98f63" />
        </radialGradient>
        <clipPath id="bk-frame"><circle cx="80" cy="80" r="74" /></clipPath>
      </defs>
      <circle cx="80" cy="80" r="78" fill="#c9a45a" />
      <circle cx="80" cy="80" r="74" fill="url(#bk-bg)" />
      <g clipPath="url(#bk-frame)">
        {/* shoulders, shirt, apron strap */}
        <path d="M14 160 q8 -38 66 -40 q58 2 66 40z" fill="#d9ccb0" />
        <path d="M58 122 l-10 38 h14 l8 -36z M102 122 l10 38 h-14 l-8 -36z" fill="#6b4a2f" />
        {/* face */}
        <ellipse cx="80" cy="86" rx="36" ry="38" fill="url(#bk-skin)" />
        <ellipse cx="44" cy="88" rx="7" ry="10" fill="#d99f72" />
        <ellipse cx="116" cy="88" rx="7" ry="10" fill="#d99f72" />
        {/* beard and braid */}
        <path d="M44 96 q4 40 36 46 q32 -6 36 -46 q-10 14 -36 14 q-26 0 -36 -14z" fill="#cfc6b6" />
        <path d="M74 138 q6 6 12 0 l-2 14 q-4 3 -8 0z" fill="#b8ad9a" />
        <path d="M76 142 h8 M77 147 h6" stroke="#8e846f" strokeWidth="1.5" />
        {/* moustache */}
        <path d="M58 104 q10 -8 22 -2 q12 -6 22 2 q-10 7 -22 3 q-12 4 -22 -3z" fill="#e2dccf" />
        {/* the nose */}
        <ellipse cx="80" cy="94" rx="11" ry="10" fill="#e0956a" />
        <ellipse cx="76" cy="90" rx="3.5" ry="2.5" fill="#f6c3a0" opacity="0.8" />
        {/* knitted cap */}
        <path d="M36 70 q4 -46 44 -54 q30 -2 46 40 q-6 6 -10 14 q-36 -14 -80 0z" fill="#8e2420" />
        <path d="M36 70 q44 -16 80 0 l-2 9 q-38 -14 -76 0z" fill="#6e1b18" />
        <circle cx="122" cy="52" r="9" fill="#efe3c8" />
        {/* expression */}
        <g stroke="#2a1f16" strokeWidth="3.4" strokeLinecap="round" fill="none"><path d={BROWS[mood]} /></g>
        <g fill="#2a1f16" stroke="#2a1f16">{EYES[mood]}</g>
        <path d={MOUTH[mood]} fill={mood === 'alarmed' ? '#5a1612' : 'none'} stroke="#5a1612" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}
