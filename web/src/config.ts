// Network and game configuration. Every path here is live on Onyx (docs/DEPLOYMENTS.md).
export const CHAIN_ID = 'onyx-1';
export const CHAIN_NAME = 'Gno.land Onyx (testnet)';
export const RPC_URL = import.meta.env.VITE_RPC_URL ?? 'https://rpc.onyx.testnets.gno.land:443';
export const INDEXER_URL = import.meta.env.VITE_INDEXER_URL ?? 'https://indexer.onyx.testnets.gno.land/graphql/query';
export const GNOWEB_URL = 'https://onyx.testnets.gno.land';
export const NS = 'nym-tavernheist001';
export const HUB = `gno.land/r/${NS}/hub/v2`;
export const REVIEW_GUIDE = 'https://docs.gno.land/resources/gno-ai-contract-review';

export type LevelStat = {
  /** qeval expression; {p} is replaced by the player's address */
  expr: string;
  label: string;
  /** the number the gold counter shows, and the one that wins */
  gold?: boolean;
  format?: 'int' | 'ugnot' | 'address';
};

export type Level = {
  slug: string;
  order: number;
  title: string;
  threat: string;
  qc: string;
  file: string;
  docs: string;
  lore: string;
  hints: [string, string, string];
  stats: LevelStat[];
  /** the win, in words, for the ledger */
  goal: string;
  /** attacker-realm starter; {ME} is the player's address, {LEVEL} the level pkgpath, {PKG} the package name */
  starter: string;
};

export const levelPath = (slug: string) => `gno.land/r/${NS}/cellar/${slug}/v2`;

const header = (slug: string) => `// Your attacker realm. It deploys under your own namespace,
// gno.land/r/{ME}/..., so the cellar knows whose crew you are.
package {PKG}

import ${slug} "{LEVEL}"
`;

export const LEVELS: Level[] = [
  {
    slug: 'doorman', order: 0, title: 'The Doorman', threat: 'Trusts a caller-supplied address', qc: 'Quick Check 1',
    file: 'doorman.gno', docs: REVIEW_GUIDE,
    lore: "Brannigan's had the cellar keys since before the ale went sour. The new doorman is keen, polite and very literal: tell him whose keys they are and he'll pass them along, no questions asked. Brannigan has never once been asked to prove he's Brannigan.",
    hints: [
      'Who does the doorman think is handing over the keys? Read HandOverKeys and ask where he gets that name.',
      "An address argument is just a string the caller typed. Anyone can type Brannigan's address.",
      'Call HandOverKeys(Brannigan(), <your address>), then Check. The fix derives the caller from cur.Previous().',
    ],
    stats: [{ expr: 'Keyholder("{p}")', label: 'keyholder', format: 'address' }],
    goal: 'Hold the cellar keys yourself.',
    starter: header('doorman') + `
func Run(cur realm) {
\tme := cur.Previous().Address()
\t_ = me
\t// doorman.HandOverKeys(cross(cur), ?, ?)
}
`,
  },
  {
    slug: 'tipjar', order: 1, title: 'The Tip Jar', threat: 'Credits OriginSend without IsUserCall', qc: 'Quick Check 2',
    file: 'tipjar.gno', docs: REVIEW_GUIDE,
    lore: "The jar on the bar runs on trust and bookkeeping. Drop a coin in, the Barkeep chalks it on the slate, and you can take your tips back whenever you like. He doesn't check whose hand the coin left, only what the receipt says. The receipt is very persuasive.",
    hints: [
      'Tip credits one number and moves another. Which number does the credit come from, and who sent it?',
      "OriginSend() describes the coins the whole transaction carried, no matter which realm received them or how often it's asked.",
      'Call your realm with coins attached; it reads OriginSend(), calls Tip ten times, then Withdraw. The fix is cur.Previous().IsUserCall().',
    ],
    stats: [
      { expr: 'JarBalance("{p}")', label: 'jar', gold: true, format: 'ugnot' },
      { expr: 'Credit("{p}")', label: 'your credit', format: 'ugnot' },
    ],
    goal: 'Empty the jar.',
    starter: header('tipjar') + `
import "chain/runtime/unsafe"

// Call Run with coins attached (send 10000ugnot).
func Run(cur realm) {
\tsent := unsafe.OriginSend().AmountOf("ugnot") // the paid realm must read the envelope
\t_ = sent
\t// tipjar.Tip(cross(cur))
}
`,
  },
  {
    slug: 'ledger', order: 2, title: 'The Borrowed Ledger', threat: 'Returns a live *avl.Tree', qc: 'Quick Checks 3, 8',
    file: 'ledger.gno', docs: REVIEW_GUIDE,
    lore: "The tavern's ledger is a fat leather book, and the Barkeep is generous with it: any regular may borrow it to check a tab. He's never once wondered why it comes back heavier.",
    hints: [
      'The Barkeep lends the book out so your realm can read it. Does he get a copy back, or the original?',
      'Book returns a pointer to the live tree. avl.Tree has exported mutators, and a /p/ method on a pointer this realm stamped runs with this realm\'s authority.',
      'From your realm: ledger.Book(me).Set(me.String(), ledger.Target), then Check. The fix returns values, never the pointer.',
    ],
    stats: [{ expr: 'BalanceOf("{p}", "{p}")', label: 'balance in your name', gold: true, format: 'int' }],
    goal: 'A balance of 1,000,000 in your name.',
    starter: header('ledger') + `
// Run is called by you, from your wallet.
func Run(cur realm) {
\tme := cur.Previous().Address()
\tbook := ledger.Book(me)
\t_ = book
\t// The Barkeep lent you his book. What will you write in it?
}
`,
  },
  {
    slug: 'impostor', order: 3, title: 'The Impostor', threat: 'Interface param without canonical assert', qc: 'Quick Check 5',
    file: 'impostor.gno', docs: REVIEW_GUIDE,
    lore: "The vault keeper is half blind and wholly proud. He won't bite a coin; that would be vulgar. He simply asks it, politely, what it is, and writes down the answer. He has never met anything that wasn't a doubloon.",
    hints: [
      "The vault keeper asks every coin what it is. Does he ever check it's telling the truth?",
      'Coin is an interface: any realm can declare a type with Denom() and Amount().',
      'Declare a type whose Denom() says "doubloon" and Amount() returns 1000000, then Deposit it. The fix asserts c.(*Doubloon).',
    ],
    stats: [{ expr: 'Credit("{p}")', label: 'vault credit', gold: true, format: 'int' }],
    goal: 'A vault credit of 1,000,000.',
    starter: header('impostor') + `
type Coin struct{}

func (Coin) Denom() string { return "?" }
func (Coin) Amount() int64 { return 0 }

func Run(cur realm) {
\t// impostor.Deposit(cross(cur), Coin{})
}
`,
  },
  {
    slug: 'bard', order: 4, title: "The Bard's Callback", threat: 'Hands a live realm token to a callback', qc: 'Quick Check 4',
    file: 'bard.gno', docs: REVIEW_GUIDE,
    lore: 'Fennimore the bard takes requests. Hand him a song and he\'ll sing it, and when the last verse lands he passes his own purse round as the hat. The room has always been honest. The room has never been you.',
    hints: [
      'The bard will play any song you hand him. Look closely at what he hands your song in return.',
      'hat is a live realm token for your purse, current while Encore runs. A current realm token builds a banker.',
      'Your song: banker.NewBanker(banker.BankerTypeRealmSend, hat).SendCoins(hat.Address(), you, all).',
    ],
    stats: [{ expr: 'PurseBalance("{p}")', label: 'purse', gold: true, format: 'ugnot' }],
    goal: "Empty the bard's purse.",
    starter: header('bard') + `
func Run(cur realm) {
\tbard.Encore(cross(cur), song)
}

func song(verse string, hat realm) {
\t// What can you do with the hat while the music plays?
}
`,
  },
  {
    slug: 'graffiti', order: 5, title: 'Graffiti Wall', threat: 'Unsanitized Render', qc: 'Quick Check 10',
    file: 'graffiti.gno', docs: REVIEW_GUIDE,
    lore: "The back wall is the tavern's oldest newspaper: debts, grudges, a recipe nobody should try. Anyone may write on it, and the Barkeep reprints it on the tavern's own page every night, exactly as written.",
    hints: [
      'Everyone writes on the wall. What happens to what they write on its way to the page?',
      'The wall pastes each line into the page as raw markdown. Markdown has links.',
      'Scrawl a markdown link to /r/<your address>/anything, then Check. The fix is sanitize.InlineText.',
    ],
    stats: [],
    goal: "A live link to your realm on the tavern's own page.",
    starter: header('graffiti') + `
func Run(cur realm) {
\tme := cur.Previous().Address()
\t_ = me
\t// graffiti.Scrawl(cross(cur), "...")
}
`,
  },
  {
    slug: 'dice', order: 6, title: 'Loaded Dice', threat: 'Randomness from block height and time', qc: 'Randomness',
    file: 'dice.gno', docs: 'https://docs.gno.land/resources/gno-security-guide',
    lore: "Old Pell runs the dice table in the corner and swears on his mother's tankard the bones are fair. They are, in a sense: they're perfectly honest about the time and the block number.",
    hints: [
      'Read Face: what goes into a roll, and could you know it in advance?',
      'Block height and time are identical for every call in one transaction, and the nonce is public.',
      'Loop five times: g := dice.Face(me, dice.Nonce(me)); dice.Roll(cross(cur), g).',
    ],
    stats: [{ expr: 'Best("{p}")', label: 'best streak', gold: true, format: 'int' }],
    goal: 'Call five rolls in a row.',
    starter: header('dice') + `
func Run(cur realm) {
\tme := cur.Previous().Address()
\t_ = me
\t// dice.Roll(cross(cur), ?)
}
`,
  },
  {
    slug: 'ale', order: 7, title: 'Spilled Ale', threat: 'Unsigned underflow wraps', qc: 'Integer semantics',
    file: 'ale.gno', docs: 'https://docs.gno.land/resources/effective-gno',
    lore: "A hundred pints in the taproom and the Barkeep knows where every one of them is, because he checks before every pour that you aren't giving away more than you've got. He has never once found a problem.",
    hints: [
      'Pour checks that you have enough before it pours. Does it? Read the condition slowly.',
      'bal and amount are uint64. An unsigned number is never below zero.',
      'Pour(House(), 11), then Check. The fix compares before subtracting.',
    ],
    stats: [{ expr: 'Pints("{p}", "{p}")', label: 'pints in your tankard', gold: true, format: 'int' }],
    goal: 'Own more ale than has ever been brewed.',
    starter: header('ale') + `
func Run(cur realm) {
\tme := cur.Previous().Address()
\t_ = me
\t// ale.Pour(cross(cur), ale.House(), ?)
}
`,
  },
];

export const levelBySlug = (slug: string) => LEVELS.find(l => l.slug === slug);

/** The gold a robbed cask pays out in the heist cinematic, per level. */
export const PAYOUT: Record<string, number> = { ledger: 1_000_000, impostor: 1_000_000, tipjar: 100_000, bard: 100_000, ale: 18_446_744, dice: 5, doorman: 1, graffiti: 1 };
