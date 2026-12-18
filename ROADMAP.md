# Roadmap

## Status

| Stage | Description | Status |
|---|---|---|
| 0 | Audit and technical feasibility | Complete |
| 1A | Local Git repository, safe ignore rules, documentation, dependency manifest | Complete (local commit; no GitHub remote/push) |
| 1B | Independent verification of the initial commit | Complete |
| 1C | Sanitize tests, scripts, configs and docs; amend the initial commit | Complete (local; no GitHub remote/push) |
| 2 | Player identification and squad transfer | Partially prototyped; persistent PES ID mapping is unresolved |
| 3 | Attribute conversion | Prototype exists; not validated on FM24 or in PES |
| 4 | Form and physical condition | Not implemented in the adapter |
| 5 | Individual appearance | Template appearance only |
| 6 | Tactics | Not implemented |
| 7 | Match automation | Not implemented |
| 8 | Result write-back to FM24 | Not confirmed; no mechanism found in the studied tools |

## Known blockers

- No confirmed PES -> FM24 result write-back mechanism.
- Conflicting PES ID schemes (`pes_id_map.real.json` vs `pool_mapping.js`).
- Current MatchPackage is based on a synthetic fixture, not a live FM24 fixture.
- PES Adapter v2 has not been loaded in PES 2013.
- The main project still has no GitHub remote; this is deferred until a later
  explicitly approved stage.
- Automated tests require the pinned `fm-to-pes2013` dependency, which is
  fetched separately; local game data is not required for `npm test`.

## Next recommended step

1. Connect the sanitized local repository to a private GitHub repository after
   separate permission.
2. Confirm the ID mapping scheme before using multiple matches.
3. Run a controlled PES 2013 test of `work/EDIT.working.v2.bin` on a backup
   copy, only after separate permission.
4. Validate a real `fm24-match-config/1` fixture from FM24 Match Harness.
5. Decide the write-back strategy: research prototype on an isolated save copy
   or a documented manual-result compromise.
