"""Merge official Honor of Kings data into a compact catalog for the app.

Inputs (download from official endpoints):
  data/heroskinlist.json  -> https://pvp.qq.com/zlkdatasys/heroskinlist.json
  data/herolist.json      -> https://pvp.qq.com/web201605/js/herolist.json

Outputs:
  www/data/catalog.json
  www/data/catalog.js      (same payload assigned to window.WZRY_CATALOG, works over file://)
"""
import json
import os
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
OUT = os.path.join(ROOT, "www", "data")

ROLE_NAMES = {"1": "战士", "2": "法师", "3": "坦克", "4": "刺客", "5": "射手", "6": "辅助"}


def clean_title(value):
    return (value or "").split("&")[0].strip()


def main():
    with open(os.path.join(DATA, "heroskinlist.json"), encoding="utf-8") as f:
        src = json.load(f)
    with open(os.path.join(DATA, "herolist.json"), encoding="utf-8") as f:
        legacy = json.load(f)

    role_by_name = {h["cname"]: ROLE_NAMES.get(str(h.get("hero_type")), "其他") for h in legacy}
    title_by_name = {h["cname"]: h.get("title", "") for h in legacy}

    raw_heroes = src["yxlb20_2489"]
    raw_skins = src["pflb20_3469"]
    hero_names = {h["yxmclb_9965"] for h in raw_heroes}

    skins_by_hero = {}
    unmatched = []
    seen_ids = {}
    for s in raw_skins:
        hero_name = s.get("yxmclb_9965", "")
        skin_name = s.get("pfmclb_7523", "")
        # A couple of official entries swap the hero-name and skin-name fields.
        if hero_name not in hero_names and skin_name in hero_names:
            hero_name, skin_name = skin_name, hero_name
        if hero_name not in hero_names:
            unmatched.append({"hero": hero_name, "skin": skin_name})
            continue
        # Drop exact duplicates (same hero + same skin name), keeping the richer entry.
        existing = [x for x in skins_by_hero.get(hero_name, []) if x["name"] == skin_name]
        if existing:
            prev = existing[0]
            if len(json.dumps(s, ensure_ascii=False)) <= len(prev["_raw"]):
                continue
            skins_by_hero[hero_name].remove(prev)
        try:
            order = int(s.get("pfbqlb_1811") or 0)
        except ValueError:
            order = 0
        sid = s.get("pfidlb_3934", "")
        # Guarantee globally unique IDs so collection marks never collide.
        base_id = sid
        n = 2
        while sid in seen_ids:
            sid = f"{base_id}__{n}"
            n += 1
        seen_ids[sid] = True
        skins_by_hero.setdefault(hero_name, []).append({
            "id": sid,
            "name": skin_name,
            "order": order,
            "quality": s.get("pfpzlb_3289", ""),
            "date": s.get("sxsjlb_1516", ""),
            "acquire": s.get("hqfs_8609", ""),
            "quote": s.get("yjhjsl_5003", ""),
            "thumb": s.get("yxtxlb_8443", ""),       # 600x600
            "image": s.get("fmlb_4536", ""),         # 3750x2112
            "banner": s.get("fmb1lb_5300", ""),      # 3750x978
            "_raw": json.dumps(s, ensure_ascii=False),
        })

    heroes = []
    for h in raw_heroes:
        name = h["yxmclb_9965"]
        skins = sorted(skins_by_hero.get(name, []), key=lambda x: (x["order"], x["date"]))
        heroes.append({
            "id": h.get("yxid_a7", ""),
            "name": name,
            "pinyin": h.get("yxpymc_4614", ""),
            "title": clean_title(h.get("pfmclb_5571")) or title_by_name.get(name, ""),
            "role": role_by_name.get(name, "其他"),
            "thumb": h.get("yxtxlb_8443", ""),       # 600x600
            "image": h.get("fmlb_4536", ""),         # 3750x2112
            "banner": h.get("fmb1lb_5300", ""),
            "skins": [{k: v for k, v in s.items() if k != "_raw"} for s in skins],
        })

    heroes.sort(key=lambda x: (list(ROLE_NAMES.values()).index(x["role"]) if x["role"] in ROLE_NAMES.values() else 99, x["pinyin"]))
    catalog = {
        "generated": date.today().isoformat(),
        "source": "https://pvp.qq.com/zlkdatasys/heroskinlist.json",
        "heroCount": len(heroes),
        "skinCount": sum(len(h["skins"]) for h in heroes),
        "roles": list(ROLE_NAMES.values()),
        "heroes": heroes,
    }

    os.makedirs(OUT, exist_ok=True)
    payload = json.dumps(catalog, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, "catalog.json"), "w", encoding="utf-8") as f:
        f.write(payload)
    with open(os.path.join(OUT, "catalog.js"), "w", encoding="utf-8") as f:
        f.write("window.WZRY_CATALOG=" + payload + ";\n")

    print(f" heroes: {catalog['heroCount']}, skins: {catalog['skinCount']}, unmatched: {unmatched}")
    print(f" roles: { {r: sum(1 for h in heroes if h['role'] == r) for r in ROLE_NAMES.values()} }")


if __name__ == "__main__":
    main()
