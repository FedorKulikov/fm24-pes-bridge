import collections
import json
import sys

if len(sys.argv) < 3:
    print("usage: python team_summary.py <fm_export_raw.json> <club_name> [team_slot] [club_id]")
    sys.exit(2)

data = json.load(open(sys.argv[1], encoding="utf-8"))
club_name = sys.argv[2]
team_slot = int(sys.argv[3]) if len(sys.argv) > 3 else None
club_id = int(sys.argv[4]) if len(sys.argv) > 4 else None

team = []
for player in data.get("players", []):
    club = player.get("club") or {}
    if club.get("name") != club_name:
        continue
    if team_slot is not None and club.get("team_slot") != team_slot:
        continue
    if club_id is not None and player.get("club_id") != club_id:
        continue
    team.append(player)

print("club", club_name, "players", len(team))
for player in sorted(team, key=lambda x: x.get("current_ability", 0), reverse=True):
    print(
        player.get("uid"), player.get("name"), player.get("best_position"),
        player.get("current_ability"), player.get("potential_ability"),
        player.get("date_of_birth"), player.get("preferred_foot"),
        player.get("height_cm"), player.get("weight_kg"),
    )
print("positions", collections.Counter(p.get("best_position") for p in team))
