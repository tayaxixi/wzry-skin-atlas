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
ROLE_BY_SUFFIX = {"(战士)": "战士", "(法师)": "法师", "(坦克)": "坦克", "(刺客)": "刺客", "(射手)": "射手", "(辅助)": "辅助",
                  "（战士）": "战士", "（法师）": "法师", "（坦克）": "坦克", "（刺客）": "刺客", "（射手）": "射手", "（辅助）": "辅助"}


def clean_title(value):
    return (value or "").split("&")[0].strip()


def clean_quality(value):
    """Normalize verbose official quality strings such as '史诗（品级可提升：勇者 → 史诗）'."""
    q = (value or "").strip()
    if not q:
        return ""
    for rank in ("荣耀典藏", "珍品无双", "无双限定", "珍品传说", "传说限定", "史诗限定", "勇者限定",
                 "传说", "史诗", "无双", "勇者", "伴生"):
        if rank in q:
            return rank
    return q.split("（")[0].strip()


def clean_classify(value):
    """Shorten verbose wztj labels so they fit on a skin card."""
    label = (value or "").strip()
    if not label:
        return ""
    label = label.split("(")[0].split("（")[0].strip()
    if label.endswith("1") and label[:-1] in ("战令限定", "KPL限定", "五五朋友节"):
        label = label[:-1]
    if label in ("FMVP/gold", "FMVP/blue"):
        return "FMVP"
    return label


def main():
    with open(os.path.join(DATA, "heroskinlist.json"), encoding="utf-8") as f:
        src = json.load(f)
    with open(os.path.join(DATA, "herolist.json"), encoding="utf-8") as f:
        legacy = json.load(f)
    with open(os.path.join(DATA, "skin_classify.json"), encoding="utf-8") as f:
        classify = json.load(f)["data"]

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
        # Official quality field is only populated for newer skins; fall back to
        # the independently curated wztj skin classification (quality / limited tag).
        quality = clean_quality(s.get("pfpzlb_3289", "")) or clean_classify(classify.get(hero_name, {}).get(skin_name, ""))
        skins_by_hero.setdefault(hero_name, []).append({
            "id": sid,
            "name": skin_name,
            "order": order,
            "quality": quality,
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
        hero_id = h.get("yxid_a7", "")
        skins = sorted(skins_by_hero.get(name, []), key=lambda x: (x["order"], x["date"]))
        # The official skin list omits the hero's default skin; the hero record itself
        # carries its original-skin artwork on the same CDN fields. Prepend it so every
        # hero has a real "原皮" entry that can be marked, loved and shown on the home card.
        original = {
            "id": "orig_" + hero_id,
            "name": "原皮",
            "order": -1,
            "quality": "原皮",
            "date": "",
            "acquire": "英雄初始皮肤",
            "quote": h.get("yjhjsl_5003", ""),
            "thumb": h.get("yxtxlb_8443", ""),
            "image": h.get("fmlb_4536", ""),
            "banner": h.get("fmb1lb_5300", ""),
            "isOriginal": True,
        }
        # Guard against a collision with an official skin ID.
        if any(s["id"] == original["id"] for s in skins):
            original["id"] += "_hero"
        skins.insert(0, original)
        # Prefer the primary role from the current official catalog (zzy_2397);
        # the legacy herolist.json has stale roles for several heroes (e.g. 元流之子(刺客)).
        role = ROLE_NAMES.get(str(h.get("zzy_2397") or ""), "")
        if not role:
            role = next((v for suf, v in ROLE_BY_SUFFIX.items() if name.endswith(suf)), "")
        role = role or role_by_name.get(name, "其他")
        heroes.append({
            "id": h.get("yxid_a7", ""),
            "name": name,
            "pinyin": h.get("yxpymc_4614", ""),
            "title": clean_title(h.get("pfmclb_5571")) or title_by_name.get(name, ""),
            "role": role,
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
    with open(os.path.join(OUT, "skin_classify.js"), "w", encoding="utf-8") as f:
        f.write("window.WZRY_SKIN_CLASSIFY=" + json.dumps(classify, ensure_ascii=False, separators=(",", ":")) + ";\n")

    print(f" heroes: {catalog['heroCount']}, skins: {catalog['skinCount']}, unmatched: {unmatched}")
    print(f" roles: { {r: sum(1 for h in heroes if h['role'] == r) for r in ROLE_NAMES.values()} }")
    print(f" quality tagged: {sum(1 for h in heroes for s in h['skins'] if s['quality'])} / {catalog['skinCount']}")


if __name__ == "__main__":
    main()
