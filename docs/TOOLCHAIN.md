# Toolchain

Verified 2026-12-04 on Linux (WSL2, x86_64). Phase 0 gate.

| Tool | Version | Install |
|---|---|---|
| gno / gnokey / gnodev / gnoweb | v1.8.1 | `misc/install.sh` from gnolang/gno (reviewed, sha256-verified) → `~/.gno/bin` |
| gnomcp | 0.13.1 | `scripts/install.sh` from gnoverse/gno-mcp (reviewed, sha256-verified) → `~/.local/bin`, user-scope MCP + `gnomcp@gnoverse` plugin |
| node / npm | 22.23.5 / 10.9.9 | system |
| git | 2.34.1 | system |
| ffmpeg | 4.4.2 | system |
| @gltf-transform/cli | 4.5.1 | `npm i -g` |
| svgo | 4.1.0 | `npm i -g` |
| meshy-cli | 0.8.9 | `npm i -g meshy-cli@0.8` (needs `meshy auth login` before Phase 4) |
| ImageMagick | — | not installed (needs sudo). Asset scripts use `sharp` from npm instead. |
| Go | 1.27.4 | official tarball, sha256-verified, user-local in `~/.local/go` (no sudo) |
| gno (Onyx-matched) | v1.8.0-rc.1 (`fc79041f4`; prints `develop`) | built from a worktree of the tag: `go build -o ~/.cache/gno-toolchains/v1.8.0-rc.1/gno ./gnovm/cmd/gno` (the `go install @tag` route failed on a DNS timeout). Run with `GNOROOT=<that worktree>`; invoke by full path, never on PATH. 2026-12-04: all 23 packages pass and lint is clean on it. |

Local tests need `GNOROOT` pointing at a gno source tree of the same version, and an
Onyx-specific `GNOHOME` (`~/.cache/gno-toolchains/onyx/gnohome`) so deps come from Onyx, not mainnet.

Add to PATH: `export PATH="$HOME/.gno/bin:$HOME/.local/bin:$PATH"`

## Agent skills and plugins (user scope)
- `taste-skill@taste-skill` 2.5.1 (plugin). Deal for `web/`: page `gaming`, trade `game`, dark →
  palette **warm-black-gold** (bg `#0c0a08`, surface `#181512`, accent `#c9a45a`). The dealt type
  pairings are all sans; Phase 3 re-deals type with `--axis` or overrides them to get the display serif the brief asks for.
- `high-end-visual-design` (taste-skill-classics), `meshy-3d-generation`, `meshy-3d-printing` → `~/.claude/skills/`
- `gnomcp@gnoverse` plugin: gno, gno-audit, gno-build, gno-debug and gno-onboard skills.
- `frontend-design@claude-plugins-official` 1.1.1 (plugin, installed 2026-12-04 with the extension's
  bundled `claude plugin install`; `/plugin` isn't available in the extension). Markdown-only skill.
  It overrides the claude.ai-synced copy of the same name. **It needs a Claude Code restart to load
  (remind the user at Gate 2); Phase 3 UI work must not start until it shows up in the skill list.**
- Audited at install: taste-skill scripts only drive a local headless Chrome on 127.0.0.1;
  the Meshy and classics skills are Markdown only.

## Deliberately not installed
Unity and Unreal plugins. The game must run in a browser next to the Adena extension.
