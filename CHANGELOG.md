# Changelog

All notable changes to this project are documented here. No public release has
been published yet.

## [Unreleased]

### Added

- Local Git repository initialized with branch `main`.
- `.gitignore` and `.gitattributes` with protection for game saves, `EDIT.bin`,
  backups, generated artifacts, real career exports, raw reports and secrets.
- `dependencies.lock.json` with pinned commits for `fm-to-pes2013`,
  `fm-open-scout` and `PES-13-EDITOR`; FM24 Match Harness documented as an
  external tool.
- Documentation: `README.md`, `ROADMAP.md`, `docs/architecture.md`,
  `docs/dependencies.md`, `docs/security.md`, `docs/testing.md`.

### Changed

- Automated tests now use fictional clubs, players, UIDs and attributes from
  `tests/fixtures/synthetic-data.js`; they no longer read real career data.
- `build_match_package.js` accepts temporary match/id-map/ledger paths for
  tests, so `npm test` does not modify project data.
- `build_bridge.js` accepts raw export and save paths as parameters.
- `create_mock_fixture.js` generates fictional data only.
- `find_nation_names.py`, `squad_sizes.py` and `team_summary.py` accept paths
  and filters as arguments.
- The local team map is excluded from Git; a fictional
  `data/pes_team_map.example.json` is provided.
- `.gitignore` now also covers `.dat`, `.db`, `.sqlite`, images, CSV exports,
  `minidump_analysis.json` and the local verification scripts; broad allow
  rules for binary fixtures and report directories were removed.
- The initial commit was amended after sanitization (no GitHub remote or push).

### Current limitations recorded

- The working MatchPackage is built from a synthetic fixture with real player
  names/UIDs; that fixture remains local and is excluded from Git.
- PES Adapter v2 is verified automatically but not in PES 2013.
- No confirmed result write-back to FM24.
- Conflicting PES ID mapping schemes.
- Tests use synthetic data but require the pinned `fm-to-pes2013` dependency.
- No public `LICENSE` file yet.
