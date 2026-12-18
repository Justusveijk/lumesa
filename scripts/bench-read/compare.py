"""Compares what two ways of reading wrote for the same menus, dish by dish.

    python3 scripts/bench-read/compare.py results/dishes think nothink

Matches dishes by name, then reports per menu how often the two agree on section, drink kind,
features, contains and mayContain, how often "about"/"note" is there, and how long it is.
A and B are the labels in the file names written by bench.ts --dishes (think, nothink, ...),
read the fast way; add ":onego" to a label to use the one-go files instead.
"""
import glob, json, os, re, sys, unicodedata
from statistics import mean

d, a, b = sys.argv[1], sys.argv[2], sys.argv[3]

def key(name):
    n = unicodedata.normalize("NFD", name.lower())
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in n if unicodedata.category(c) != "Mn"))

def load(menu, label):
    way = "onego" if label.endswith(":onego") else "fast"
    label = label.split(":")[0]
    files = sorted(glob.glob(f"{d}/{menu}.{way}.{label}.run*.json"))
    return json.load(open(files[0]))["dishes"] if files else None

def jac(x, y):
    x, y = set(x or []), set(y or [])
    return 1.0 if not x and not y else len(x & y) / len(x | y)

menus = sorted({os.path.basename(f).split(".")[0] for f in glob.glob(f"{d}/*.json")})
rows, examples = [], []
for m in menus:
    A, B = load(m, a), load(m, b)
    if A is None or B is None:
        continue
    bmap = {key(x["name"]): x for x in B}
    pairs = [(x, bmap[key(x["name"])]) for x in A if key(x["name"]) in bmap]
    food = [(x, y) for x, y in pairs if x["section"] != "drink" and y["section"] != "drink"]
    drinks = [(x, y) for x, y in pairs if x["section"] == "drink" and y["section"] == "drink"]
    def share(ds, f):
        return sum(1 for d_ in ds if f(d_)) / len(ds) if ds else float("nan")
    rows.append({
        "menu": m, "A": len(A), "B": len(B), "matched": len(pairs),
        "section": share(pairs, lambda p: p[0]["section"] == p[1]["section"]),
        "features": mean(jac(x["features"], y["features"]) for x, y in food) if food else float("nan"),
        "contains": share(food, lambda p: set(p[0]["contains"]) == set(p[1]["contains"])),
        "contains_j": mean(jac(x["contains"], y["contains"]) for x, y in food) if food else float("nan"),
        "may": mean(jac(x["mayContain"], y["mayContain"]) for x, y in food) if food else float("nan"),
        "about_A": share([x for x in A if x["section"] != "drink"], lambda x: bool(x.get("about"))),
        "about_B": share([x for x in B if x["section"] != "drink"], lambda x: bool(x.get("about"))),
        "aboutlen_A": mean(len(x.get("about") or "") for x in A if x["section"] != "drink") if A else 0,
        "aboutlen_B": mean(len(x.get("about") or "") for x in B if x["section"] != "drink") if B else 0,
        "nfeat_A": mean(len(x["features"]) for x in A if x["section"] != "drink") if A else 0,
        "nfeat_B": mean(len(x["features"]) for x in B if x["section"] != "drink") if B else 0,
        "kind": share(drinks, lambda p: p[0].get("drinkKind") == p[1].get("drinkKind")),
        "style": share(drinks, lambda p: p[0].get("drinkStyle") == p[1].get("drinkStyle")),
        "note_A": share([x for x in A if x["section"] == "drink"], lambda x: bool(x.get("note"))),
        "note_B": share([x for x in B if x["section"] == "drink"], lambda x: bool(x.get("note"))),
        "rec_A": sum(1 for x in A if x.get("recommended")), "rec_B": sum(1 for x in B if x.get("recommended")),
    })
    for x, y in food:
        if set(x["contains"]) != set(y["contains"]):
            examples.append((m, x["name"], sorted(x["contains"]), sorted(y["contains"])))

pct = lambda v: "-" if v != v else f"{v * 100:.0f}%"
print(f"A = {a}, B = {b}\n")
print("| Menu | Dishes A / B | Same section | Features overlap | Contains identical | Contains overlap | May-contain overlap | About A / B | About length A / B | Features per dish A / B | Drink kind same | Drink style same | Drink note A / B | Recommended A / B |")
print("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|")
for r in rows:
    print(f"| {r['menu']} | {r['A']} / {r['B']} | {pct(r['section'])} | {pct(r['features'])} | {pct(r['contains'])} | {pct(r['contains_j'])} | {pct(r['may'])} | {pct(r['about_A'])} / {pct(r['about_B'])} | {r['aboutlen_A']:.0f} / {r['aboutlen_B']:.0f} | {r['nfeat_A']:.1f} / {r['nfeat_B']:.1f} | {pct(r['kind'])} | {pct(r['style'])} | {pct(r['note_A'])} / {pct(r['note_B'])} | {r['rec_A']} / {r['rec_B']} |")
print(f"\nDishes where 'contains' differs: {len(examples)}")
for e in examples[:25]:
    print(f"- {e[0]}: {e[1]}: A {e[2]} / B {e[3]}")
