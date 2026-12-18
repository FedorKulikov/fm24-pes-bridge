# Dependencies

## Strategy

The project uses strategy B: dependency sources are not committed to the main
repository. `dependencies.lock.json` records the repository URL, exact commit,
local path, role and license of each dependency. The `sources/` directory is
ignored by Git.

No fetch script is included in this stage. Fetch dependencies manually when
needed, or add a script in a later stage.

## Locked dependencies

| Name | Role | Repository | Commit | License |
|---|---|---|---|---|
| `fm-to-pes2013` | Runtime: FM -> PES conversion core | https://github.com/codiletser/fm-to-pes2013.git | `f0b5ae18979f076e01704ca5c8635fa6e85c15be` | Apache-2.0 |
| `fm-open-scout` | Export tool: read-only FM save parser | https://github.com/YanivGabay/fm-open-scout.git | `f526f4a4fe839296b7a9a47437ba5632b21b2802` | MIT |
| `PES-13-EDITOR` | Reference: EDIT.bin formats and editor logic | https://github.com/PES-GANG/PES-13-EDITOR.git | `fbb5ad0b838e3237a1d79b55252c7a8b725faa92` | GPL-3.0 |

### How each dependency is used

- **`fm-to-pes2013`** is required at runtime. `scripts/build_bridge.js` loads its
  core through `sources/fm-to-pes2013/test/helpers/load.js`.
- **`fm-open-scout`** is not imported by the bridge scripts. It is the tool that
  produces `data/fm_export_raw.json` from an FM24 `.fm` save.
- **`PES-13-EDITOR`** is a reference source. The bridge has its own JavaScript
  implementation in `scripts/pes_adapter.js`; Java classes are not executed.

## Manual fetch

Run from the project root after deciding to fetch a dependency:

```powershell
git clone https://github.com/codiletser/fm-to-pes2013.git sources/fm-to-pes2013
git -C sources/fm-to-pes2013 checkout f0b5ae18979f076e01704ca5c8635fa6e85c15be
git -C sources/fm-to-pes2013 rev-parse HEAD
```

Repeat with the URL and commit for `fm-open-scout` or `PES-13-EDITOR` when
needed. `PES-13-EDITOR` is optional and is large because it contains resources.

Verify that `git -C sources/<name> rev-parse HEAD` equals the commit in
`dependencies.lock.json`. Do not commit `sources/` to this repository.

`npm test` requires `sources/fm-to-pes2013`; it does not require local game
data. The other dependencies are optional tools/reference sources.

The real `data/pes_team_map.json` and `data/pes_id_map.real.json` are local
files and are not tracked. Copy the fictional example with:

```powershell
Copy-Item data\pes_team_map.example.json data\pes_team_map.json
```

## FM24 Match Harness

FM24 Match Harness is an external tool and is not part of this repository:

- repository: https://github.com/PhilipArmstead/FM-24-Match-Harness.git
- base commit: `fdb79015392cb9ffb3a1e97345628c2538eaf0a7`
- local checkouts used during development are kept outside this repository
  (source checkout and a separate E4 worktree); their local paths are not part
  of the project configuration
- license: GPL-3.0-or-later

The local harness checkouts contain uncommitted changes (for example the
`--safe` flag for `get-next-fixture` and E4 experiments). Preserve those
changes separately in the harness repository or as a patch file. They must not
be added to this repository.

## License notes

The main project does not yet have a `LICENSE` file. The licenses of the
dependencies remain with their upstream projects. If source code from a
dependency is ever copied into this repository, its license and attribution
requirements must be reviewed first.
