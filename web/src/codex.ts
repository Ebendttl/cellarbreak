// The Codex: one field-manual entry per threat class, unlocked by tapping its cask.
export type Entry = { slug: string; name: string; what: string; gno: string; fix: string; refs: [string, string][] };

const RG = 'https://docs.gno.land/resources/gno-ai-contract-review';
const SG = 'https://docs.gno.land/resources/gno-security-guide';
const IR = 'https://docs.gno.land/resources/gno-interrealm-v2';

export const CODEX: Entry[] = [
  { slug: 'doorman', name: 'Designation forgery',
    what: 'A function takes the caller\'s identity as an argument. Any caller can type any name.',
    gno: 'Identity in Gno comes from the live crossing frame. In a crossing function, cur.Previous() is the realm or user that actually called you, and nobody can fake it.',
    fix: `func HandOverKeys(cur realm, to address) {\n\tif cur.Previous().Address() != keyholder {\n\t\tpanic("only the keyholder")\n\t}\n\tkeyholder = to\n}`,
    refs: [['Quick Check 1', RG], ['The cur capability', IR]] },
  { slug: 'tipjar', name: 'Payment-guard bypass',
    what: 'A realm credits the coins a transaction carried without checking that its own caller sent them.',
    gno: 'OriginSend() describes the whole transaction\'s envelope, however many realms deep you are. An attacker realm receives the coins, then replays the same envelope into your function as often as it likes.',
    fix: `func Tip(cur realm) {\n\tif !cur.Previous().IsUserCall() {\n\t\tpanic("tips come from a user's hand")\n\t}\n\tsent := unsafe.OriginSend().AmountOf("ugnot")\n\t// ...\n}`,
    refs: [['Quick Check 2', RG], ['Payment guards', SG]] },
  { slug: 'ledger', name: 'Leaked mutable pointer',
    what: 'A getter returns a pointer into the realm\'s own state.',
    gno: 'Borrow rule #2: a /p/ method called on an object stamped by your realm runs with your realm\'s authority. Hand out an *avl.Tree and anyone can call Set on it as you.',
    fix: `// Return values, or a read-only view; never the tree.\nfunc BalanceOf(name string) int64 {\n\tv := book.Get(name)\n\tif v == nil {\n\t\treturn 0\n\t}\n\treturn v.(int64)\n}`,
    refs: [['Quick Checks 3 and 8', RG], ['Borrow rules', IR]] },
  { slug: 'impostor', name: 'Implementation substitution',
    what: 'A function accepts an interface and trusts what its methods say.',
    gno: 'Any realm can declare a type that satisfies your interface. Its methods run under its own authority and can return anything. Sealing with unexported methods is bypassable by embedding.',
    fix: `func Deposit(cur realm, c Coin) {\n\td, ok := c.(*Doubloon) // the canonical type, asserted first\n\tif !ok {\n\t\tpanic("that's no doubloon")\n\t}\n\t// ...\n}`,
    refs: [['Quick Check 5', RG], ['Class 3', SG]] },
  { slug: 'bard', name: 'Realm-token disclosure',
    what: 'A realm hands a live realm value (cur, or a cur.Sub token) to code its caller supplied.',
    gno: 'A current realm token is a capability: whoever holds it while your frame is live can build a banker and spend as you. Callback parameters are the usual leak.',
    fix: `// Give callbacks plain data, never a realm token.\ntype Song func(verse string, patron address)\n\nfunc Encore(cur realm, song Song) {\n\tsong(verse, cur.Previous().Address())\n}`,
    refs: [['Quick Check 4', RG], ['Class 1a', SG]] },
  { slug: 'graffiti', name: 'Render injection',
    what: 'User text goes into Render output as markdown.',
    gno: 'gnoweb drops raw HTML, but markdown itself survives: links, images, buttons and headings that look like the realm\'s own. Every reader sees them.',
    fix: `import "gno.land/p/nt/markdown/sanitize/v0"\n\nb.WriteString("- " + sanitize.InlineText(line) + "\\n")`,
    refs: [['Quick Check 10', RG], ['Rendering', 'https://docs.gno.land/resources/gno-security-guide']] },
  { slug: 'dice', name: 'Predictable randomness',
    what: 'Chance is derived from block height, time or other chain state.',
    gno: 'Every call inside one transaction sees the same height and time. A realm can compute the roll and bet on it in the same breath.',
    fix: `// At least: no realm in the middle, one throw per block.\nif !cur.Previous().IsUserCall() { panic("by hand") }\nif last == runtime.ChainHeight() { panic("one per block") }\n// Better: commit-reveal, or an external randomness source.`,
    refs: [['Security guide', SG]] },
  { slug: 'ale', name: 'Unsigned wraparound',
    what: 'An unsigned subtraction is "checked" with a comparison that can never fail.',
    gno: 'Gno integers behave like Go\'s: uint64 never goes below zero, it wraps to 18,446,744,073,709,551,615.',
    fix: `if amount > bal {\n\tpanic("not enough ale")\n}\nbal -= amount`,
    refs: [['Effective Gno', 'https://docs.gno.land/resources/effective-gno']] },
];
