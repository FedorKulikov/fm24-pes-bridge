import collections
import json
import sys

if len(sys.argv) < 2:
    print("usage: python squad_sizes.py <fm_export_raw.json> [club ...]")
    sys.exit(2)

data = json.load(open(sys.argv[1], encoding="utf-8"))
wanted = set(sys.argv[2:])

clubs = collections.defaultdict(list)
for player in data.get("players", []):
    club = player.get("club") or {}
    name = club.get("name")
    if name and (not wanted or name in wanted):
        clubs[name].append(player)

for club_name in sorted(clubs):
    players = clubs[club_name]
    first_team = [p for p in players if (p.get("club") or {}).get("team_slot") == 0]
    print(club_name, "first_team", len(first_team), "total", len(players))
    print("  club ids", collections.Counter((p.get("club_id"), (p.get("club") or {}).get("uid")) for p in first_team))
    for player in sorted(first_team, key=lambda x: x.get("current_ability", 0), reverse=True)[:5]:
        print(" ", player.get("uid"), player.get("name"), player.get("best_position"), player.get("current_ability"))
