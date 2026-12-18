# Security and data policy

## Principle

Game saves, game binaries, real career exports, backups, crash dumps, personal
paths and secrets must never be committed to this repository. The `.gitignore`
is a safety net, not a substitute for reviewing the staged file list.

## Data classification

### Never commit

- FM24 saves: `*.fm`, including any copy of the user's career save.
- PES 2013 game data and working copies: `data/EDIT.base.bin`,
  `work/EDIT*.bin`, `backup/**/EDIT.bin`, `diagnostics/**/*.bin`,
  `artifacts/pes_adapter_test/*.bin`.
- PES game settings and databases: `OPTION.bin`, `settings.dat`,
  `settings.dat.*`, `*.sav`, `*.dat`.
- Crash dumps and derived crash analyses: `*.dmp`,
  `minidump_analysis.json`.
- Real FM24 career exports: `data/fm_export_raw.json`, `fm_export.json`,
  `players_normalized.json`, `converted_players.json`, `team_roster.csv`.
- Real player maps and match state: `data/pes_id_map.json`,
  `data/pes_id_map.real.json`, `match_packages/**`,
  `match_packages/ledger.jsonl`.
- The local team map with real clubs: `data/pes_team_map.json`.
- The current local fixture with real player names and UIDs; keep it under
  `fixtures/local/` and out of Git.
- Raw reports containing personal paths, game paths, manager names, process
  IDs or dump paths under `reports/`.
- Game screenshots and generated PSD files for real players under
  `artifacts/`.
- Backups under `backup/`.
- Diagnostics and audits containing real player data under `diagnostics/`.
- Local verification scripts tied to the current working data:
  `scripts/verify_v05_fix.js`, `scripts/verify_working_edit.js`.
- `sources/` trees, which are external Git repositories and are managed by
  `dependencies.lock.json`.
- Secrets, tokens, credentials and local configuration: `.env*`, `*.pem`,
  `*.key`, `*.p12`, `*.pfx`, `credentials*`, `secrets*`, `*.token`,
  `.npmrc`, `.pypirc`.

### May be committed

- Bridge source code under `scripts/`, excluding the local verification scripts
  above.
- Tests under `tests/` and their synthetic fixtures under `tests/fixtures/`.
- Safe configuration files such as `data/pes_pool.json` and the fictional
  example `data/pes_team_map.example.json`.
- Documentation under `docs/`, `README.md`, `ROADMAP.md`, `CHANGELOG.md`.
- `package.json`, `dependencies.lock.json`, `.gitignore`, `.gitattributes`.
- Only reviewed, sanitized reports. Raw reports remain local.

## Current local-only data

The following remain in the working tree but are excluded from Git:

- `work/` (save copy, working `EDIT.bin`, reports)
- `backup/` (game backups and old adapter)
- `artifacts/` (generated PSDs, screenshots, test binaries)
- `diagnostics/` (diagnostic variants and audits)
- `match_packages/` (current MatchPackage and ledger)
- `sources/` (third-party source trees)
- the current local fixture with real player names/UIDs
- raw reports under `reports/`
- `data/EDIT.base.bin`, `data/fm_export_raw.json`,
  `data/pes_id_map.json`, `data/pes_id_map.real.json`,
  `data/pes_team_map.json`, `data/nation_names.template.csv`
- top-level `fm_export.json`, `players_normalized.json`,
  `converted_players.json`, `team_roster.csv`
- `scripts/verify_v05_fix.js`, `scripts/verify_working_edit.js`

Do not delete or move these files as part of Git maintenance. They are the
local working data and the only copies of some results.

## Tests and local data

The automated tests use synthetic data from `tests/fixtures/synthetic-data.js`:

- no real save or export is read;
- no real `EDIT.bin` is read;
- no real club, player or UID is hardcoded;
- generated files are written only to OS temporary directories and removed
  afterwards;
- `data/`, `match_packages/`, `work/` and game files are not modified.

`npm test` requires the pinned `fm-to-pes2013` dependency under
`sources/fm-to-pes2013`, but does not require local game data. See
`docs/testing.md`.

## Rules for future commits

1. Run `git status --short` and review the full staged file list.
2. Check that no ignored game data is present.
3. Check for local paths such as `C:\path\to\fm24-pes-bridge`, user names,
   game-installation paths and crash-dump paths.
4. Check for secrets and tokens.
5. Check file sizes; large binaries and game files are not allowed.
6. Never commit a real `.fm` save, `EDIT.bin`, `OPTION.bin` or `settings.dat`.
7. Never push to GitHub without a separate explicit permission.
8. The GitHub repository, when created later, must be private by default.
9. Do not add broad allow rules for binary files or whole report categories;
   allow only specific reviewed files.

## Backups

Local backups are stored outside the project directory and are not tracked.
Do not place backups inside the repository or in cloud-synced folders unless
the user explicitly decides otherwise.
