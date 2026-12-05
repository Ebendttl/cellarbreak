// The modifier key as this platform names it: ⌘ on Apple devices, Ctrl elsewhere.
const platform = typeof navigator === 'undefined' ? '' :
  ((navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? navigator.userAgent);
export const isMac = /mac|iphone|ipad|ipod/i.test(platform);
export const MOD = isMac ? '⌘' : 'Ctrl';
