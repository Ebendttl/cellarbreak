// The Barkeep's lines. A line is never repeated within a session until every
// line in its pool has been said.
const POOLS = {
  welcome: [
    "Mind the third step. Everyone does, eventually.",
    "Eight casks, eight locks, and I trust every one of them. Mostly.",
    "Looking for work? I don't hire thieves. I do watch them.",
    "The cellar's open. The casks are not. Yet.",
  ],
  idle: [
    "That rack on the left creaks when it's lying.",
    "If you're going to rob me, do it before last orders.",
    "Fennimore owes me a song. Fennimore owes everyone a song.",
    "Pell swears his dice are fair. Pell swears a lot of things.",
    "The ledger's on the bar. Bring it back the same weight, mind.",
  ],
  tapped: [
    "Another one dry. I'll put it on your tab.",
    "Neat work. Don't let it go to your head; it goes straight to mine.",
    "You found the flaw. I'll find the carpenter.",
  ],
  panic: [
    "The lock holds.",
    "Not that way, friend.",
    "The cask didn't care for that.",
  ],
} as const;

const used: Record<string, Set<number>> = {};
export function bark(pool: keyof typeof POOLS): string {
  const lines = POOLS[pool];
  const u = (used[pool] ??= new Set());
  if (u.size >= lines.length) u.clear();
  let i: number;
  do { i = Math.floor(Math.random() * lines.length); } while (u.has(i));
  u.add(i);
  return lines[i];
}
