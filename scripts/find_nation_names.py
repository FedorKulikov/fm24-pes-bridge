import glob
import os
import sys

if len(sys.argv) < 2:
    print("usage: python find_nation_names.py <fm_database_directory>")
    sys.exit(2)

root = sys.argv[1]
for path in glob.glob(os.path.join(root, "*.dat")):
    data = open(path, "rb").read()
    hits = []
    for needle in [b"Russia", b"England", b"France", b"Croatia", b"Serbia", b"Iran"]:
        i = data.find(needle)
        if i >= 0:
            hits.append((needle.decode(), i))
    if hits:
        print(os.path.basename(path), len(data), hits)
        for name, i in hits[:2]:
            print(" ", name, data[max(0, i - 40):i + 80])
