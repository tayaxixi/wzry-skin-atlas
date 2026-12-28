/* Official catalog live sync.
 * In the Capacitor Android shell, native HTTP (CapacitorHttp) bypasses browser CORS
 * restrictions on https://pvp.qq.com/zlkdatasys/heroskinlist.json.
 * In a plain browser preview, CORS blocks it and we gracefully fall back to the
 * bundled catalog snapshot.
 */
(function () {
  "use strict";

  var URL_SKIN = "https://pvp.qq.com/zlkdatasys/heroskinlist.json";
  var URL_ROLE = "https://pvp.qq.com/web201605/js/herolist.json";
  var CACHE_KEY = "wzry_catalog_cache_v1";
  var ROLE_MAP = { "1": "战士", "2": "法师", "3": "坦克", "4": "刺客", "5": "射手", "6": "辅助" };
  var ROLES = ["战士", "法师", "坦克", "刺客", "射手", "辅助"];

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function isNative() {
    var c = window.Capacitor;
    return !!(c && typeof c.isNativePlatform === "function" && c.isNativePlatform());
  }

  function httpGet(url) {
    if (isNative()) {
      var core = window.capacitorExports;
      var http = core && core.CapacitorHttp;
      if (http && typeof http.get === "function") {
        return http.get({ url: url, headers: { "Cache-Control": "no-cache" } }).then(function (res) {
          if (res.status < 200 || res.status >= 300) throw new Error("HTTP " + res.status);
          return typeof res.data === "string" ? res.data : JSON.stringify(res.data);
        });
      }
    }
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    });
  }

  function parseJson(text) {
    var data = JSON.parse(text);
    if (typeof data === "string") data = JSON.parse(data); // some CapacitorHttp versions stringify twice
    return data;
  }

  function cleanTitle(value) {
    return String(value || "").split("&")[0].trim();
  }

  /* Mirrors scripts/build_catalog.py exactly so live data matches the bundled snapshot. */
  function buildCatalog(src, legacy) {
    if (!src || !Array.isArray(src.yxlb20_2489) || !Array.isArray(src.pflb20_3469) || src.yxlb20_2489.length < 50) {
      throw new Error("官方清单结构异常");
    }
    var roleByName = {}, titleByName = {};
    (legacy || []).forEach(function (h) {
      roleByName[h.cname] = ROLE_MAP[String(h.hero_type)] || "其他";
      titleByName[h.cname] = h.title || "";
    });

    var rawHeroes = src.yxlb20_2489, rawSkins = src.pflb20_3469;
    var heroNames = {};
    rawHeroes.forEach(function (h) { heroNames[h.yxmclb_9965] = true; });

    var skinsByHero = {}, seenIds = {};
    rawSkins.forEach(function (s) {
      var heroName = s.yxmclb_9965 || "";
      var skinName = s.pfmclb_7523 || "";
      if (!heroNames[heroName] && heroNames[skinName]) {
        var tmp = heroName; heroName = skinName; skinName = tmp;
      }
      if (!heroNames[heroName]) return;
      var list = skinsByHero[heroName] || (skinsByHero[heroName] = []);
      var rawLen = JSON.stringify(s).length;
      var existing = list.filter(function (x) { return x.name === skinName; })[0];
      if (existing) {
        if (rawLen <= existing._rawLen) return;
        list.splice(list.indexOf(existing), 1);
      }
      var order = parseInt(s.pfbqlb_1811 || 0, 10) || 0;
      var sid = s.pfidlb_3934 || "";
      var baseId = sid, n = 2;
      while (seenIds[sid]) { sid = baseId + "__" + n; n++; }
      seenIds[sid] = true;
      list.push({
        id: sid,
        name: skinName,
        order: order,
        quality: s.pfpzlb_3289 || "",
        date: s.sxsjlb_1516 || "",
        acquire: s.hqfs_8609 || "",
        quote: s.yjhjsl_5003 || "",
        thumb: s.yxtxlb_8443 || "",
        image: s.fmlb_4536 || "",
        banner: s.fmb1lb_5300 || "",
        _rawLen: rawLen
      });
    });

    var heroes = rawHeroes.map(function (h) {
      var name = h.yxmclb_9965;
      var skins = (skinsByHero[name] || []).sort(function (a, b) {
        return (a.order - b.order) || String(a.date).localeCompare(String(b.date));
      }).map(function (s) {
        delete s._rawLen;
        return s;
      });
      return {
        id: h.yxid_a7 || "",
        name: name,
        pinyin: h.yxpymc_4614 || "",
        title: cleanTitle(h.pfmclb_5571) || titleByName[name] || "",
        role: roleByName[name] || "其他",
        thumb: h.yxtxlb_8443 || "",
        image: h.fmlb_4536 || "",
        banner: h.fmb1lb_5300 || "",
        skins: skins
      };
    });
    heroes.sort(function (a, b) {
      var ra = ROLES.indexOf(a.role), rb = ROLES.indexOf(b.role);
      return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb) || a.pinyin.localeCompare(b.pinyin);
    });

    return {
      generated: today(),
      syncedAt: new Date().toISOString(),
      source: URL_SKIN,
      heroCount: heroes.length,
      skinCount: heroes.reduce(function (n, h) { return n + h.skins.length; }, 0),
      roles: ROLES,
      heroes: heroes
    };
  }

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      return obj && Array.isArray(obj.heroes) && obj.heroes.length > 50 ? obj : null;
    } catch (e) { return null; }
  }

  function writeCache(catalog) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(catalog)); } catch (e) {}
  }

  function fetchLatest() {
    return Promise.all([httpGet(URL_SKIN), httpGet(URL_ROLE)]).then(function (parts) {
      var catalog = buildCatalog(parseJson(parts[0]), parseJson(parts[1]));
      writeCache(catalog);
      return catalog;
    });
  }

  window.WZRY_SYNC = {
    fetchLatest: fetchLatest,
    readCache: readCache,
    isNative: isNative,
    cacheKey: CACHE_KEY
  };
})();
