# Testing

## Current status

The automated tests use synthetic fixtures from `tests/fixtures/synthetic-data.js`.
They do not read real FM24 saves, `data/EDIT.base.bin`, `data/fm_export_raw.json`,
`fm_export.json`, `match_packages/`, `data/pes_id_map*.json` or
`data/pes_team_map.json`.

`npm test` is safe to run from a clean clone after fetching the pinned
`fm-to-pes2013` dependency. No local game data is required.

No CI is enabled in this stage.

## Test files

| File | What it covers | Data source | Side effects |
|---|---|---|---|
| `tests/conversion.test.js` | Synthetic FM export parsing, normalization, FM -> PES conversion, PSD output, CA calibration | Synthetic raw export in `tests/fixtures/` | None; uses no temporary files |
| `tests/match_package.test.js` | Fixture parsing, role/duty/position decoding, MatchPackage generation, harness fixture parsing | Synthetic FM export and fixture | Writes only into a temporary directory created with `fs.mkdtempSync` and removed afterwards |
| `tests/pes_adapter.test.js` | EDIT.bin encryption/CRC, ID validation, player record building, squad/name writing, template initialization | Synthetic MatchPackage and ID map; in-memory synthetic EDIT.bin | Uses OS temporary directories only |
| `tests/pool_mapping.test.js` | 46-player pool, pool IDs free in a synthetic base EDIT.bin, matchday size limit | Synthetic MatchPackage, pool and in-memory synthetic EDIT.bin | None |
| `tests/record_initialization.test.js` | Template requirement, appearance/nationality preservation, mandatory fields, encrypted round-trip | Synthetic MatchPackage and ID map; in-memory synthetic EDIT.bin | Uses OS temporary directories only |

The synthetic data contains fictional clubs (`FC Alpha`, `FC Beta`), fictional
player names and synthetic UIDs. It contains no real FM24 career data.

## Command

```powershell
npm test
```

Result on the reference environment: 35 tests, 35 passed, 0 failed.

The conversion tests require the pinned `fm-to-pes2013` dependency under
`sources/fm-to-pes2013`. Fetch it according to `docs/dependencies.md`; `sources/`
is intentionally excluded from Git.

## What tests do not prove

- Passing tests do not prove that PES 2013 accepts an `EDIT.bin`.
- Valid CRC does not prove that the game displays players correctly.
- A generated MatchPackage does not prove that it came from a live FM24
  fixture.
- The PES Adapter v2 has not been loaded in PES 2013.
- No match result write-back to FM24 is implemented or tested.

## Local integration checks

`scripts/verify_v05_fix.js` and `scripts/verify_working_edit.js` inspect local
working files and write local verification reports. They are kept locally and
excluded from Git. They are not part of `npm test`.

The real `data/pes_team_map.json` and real ID maps are local-only files and are
excluded from Git.
