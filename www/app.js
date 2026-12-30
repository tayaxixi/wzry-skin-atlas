(function () {
  "use strict";

  var CATALOG = window.WZRY_CATALOG || { heroes: [], roles: [], generated: "", skinCount: 0 };
  var STORAGE_KEY = "wzry_skin_marks_v1";
  var HEROES = [];
  var HERO_BY_NAME = {};
  var SKIN_BY_ID = {};
  function rebuildIndex() {
    HEROES = CATALOG.heroes || [];
    HERO_BY_NAME = {};
    SKIN_BY_ID = {};
    HEROES.forEach(function (h) {
      HERO_BY_NAME[h.name] = h;
      h.skins.forEach(function (s) {
        s.heroName = h.name;
        SKIN_BY_ID[s.id] = s;
      });
    });
  }
  rebuildIndex();
  var syncState = { mode: "builtin" };

  var marks = loadMarks();
  migrateOriginal();
  var ui = {
    page: "catalog",
    role: "全部",
    status: "all",
    query: "",
    showStatusFilter: false,
    mineTab: "owned",
    currentHero: null,
    currentSkinId: null
  };

  function loadMarks() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        owned: raw.owned || {}, wanted: raw.wanted || {}, loved: raw.loved || {},
        lovedHeroes: raw.lovedHeroes || {}, display: raw.display || {},
        migratedOriginal: !!raw.migratedOriginal
      };
    } catch (e) {
      return { owned: {}, wanted: {}, loved: {}, lovedHeroes: {}, display: {}, migratedOriginal: false };
    }
  }
  function saveMarks() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(marks)); } catch (e) {}
  }
  /* 原皮是英雄自带皮肤：首次升级时默认标为「已拥有」，让主页原皮显示彩色；
     之后尊重用户手动取消，不再重复补回。 */
  function migrateOriginal() {
    if (marks.migratedOriginal) return;
    (CATALOG.heroes || []).forEach(function (h) {
      (h.skins || []).forEach(function (s) {
        if (s.isOriginal) marks.owned[s.id] = 1;
      });
    });
    marks.migratedOriginal = true;
    saveMarks();
  }
  function isOwned(id) { return !!marks.owned[id]; }
  function isWanted(id) { return !!marks.wanted[id]; }
  function isLoved(id) { return !!marks.loved[id]; }
  function isHeroLoved(name) { return !!marks.lovedHeroes[name]; }
  /* 主页展示的皮肤：用户自选优先，默认展示「原皮」 */
  function getDisplaySkin(hero) {
    if (!hero || !hero.skins || !hero.skins.length) return null;
    var chosen = marks.display[hero.name];
    if (chosen) {
      for (var i = 0; i < hero.skins.length; i++) {
        if (hero.skins[i].id === chosen) return hero.skins[i];
      }
    }
    for (var j = 0; j < hero.skins.length; j++) {
      if (hero.skins[j].isOriginal) return hero.skins[j];
    }
    return hero.skins[0];
  }
  function isDisplaySkin(s) {
    var hero = HERO_BY_NAME[s.heroName];
    return !!hero && getDisplaySkin(hero) === s;
  }
  /* 置顶的英雄排在图鉴列表最前，组内保持官方原顺序 */
  function getSortedHeroes() {
    return HEROES.map(function (h, i) { return { h: h, i: i }; })
      .sort(function (a, b) {
        return (isHeroLoved(a.h.name) ? 0 : 1) - (isHeroLoved(b.h.name) ? 0 : 1) || a.i - b.i;
      })
      .map(function (x) { return x.h; });
  }
  /* 置顶的皮肤排在英雄皮肤列表最前，组内保持官方原顺序 */
  function getSortedSkins(hero) {
    return hero.skins.map(function (s, i) { return { s: s, i: i }; })
      .sort(function (a, b) {
        return (isLoved(a.s.id) ? 0 : 1) - (isLoved(b.s.id) ? 0 : 1) || a.i - b.i;
      })
      .map(function (x) { return x.s; });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(id) { return document.getElementById(id); }
  function toast(text) {
    var el = $("toast");
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove("show"); }, 1500);
  }
  function formatDate(d) {
    return d && d.length === 8 ? d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6, 8) : "";
  }
  function countHero(hero) {
    var owned = 0, wanted = 0, loved = 0;
    hero.skins.forEach(function (s) {
      if (isOwned(s.id)) owned++;
      if (isWanted(s.id)) wanted++;
      if (isLoved(s.id)) loved++;
    });
    return { owned: owned, wanted: wanted, loved: loved, total: hero.skins.length };
  }
  function totalMarks() {
    return {
      owned: Object.keys(marks.owned).length,
      wanted: Object.keys(marks.wanted).length,
      loved: Object.keys(marks.loved).length
    };
  }

  /* ---------- 导航 ---------- */
  var pageStack = ["catalog"];
  function showPage(name, push) {
    if (push !== false && pageStack[pageStack.length - 1] !== name) {
      var from = pageStack[pageStack.length - 1];
      pageStack.push(name);
      history.pushState({ page: name, from: from }, "", "#" + name);
    }
    ["catalog", "mine", "hero", "skin"].forEach(function (p) {
      $("page-" + p).classList.toggle("active", p === name);
    });
    if (name !== "skin") {
      $("page-skin").classList.remove("preview-color");
      $("preview-color").classList.remove("active");
    }
    var isMain = name === "catalog" || name === "mine";
    $("tabbar").classList.toggle("hidden", !isMain);
    if (isMain) {
      pageStack = [name];
      document.querySelectorAll(".tab").forEach(function (t) {
        t.classList.toggle("active", t.dataset.nav === name);
      });
      window.scrollTo(0, 0);
    }
    ui.page = name;
  }
  function goBack() {
    if (pageStack.length > 1) history.back();
    else showPage("catalog", false);
  }
  document.addEventListener("click", function (e) {
    var backBtn = e.target.closest("[data-back]");
    if (backBtn) goBack();
  });
  window.addEventListener("popstate", function (e) {
    var target = (e.state && e.state.page) || "catalog";
    var from = (e.state && e.state.from) || "catalog";
    pageStack = from === target ? [target] : [from, target];
    showPage(target, false);
  });
  /* Android 系统返回手势 / 返回键：由原生层调用，交由页面栈逐级返回 */
  var exitConfirmUntil = 0;
  window.wzryAndroidBack = function () {
    if (ui.page === "hero" || ui.page === "skin") {
      goBack();
      return "handled";
    }
    var now = Date.now();
    if (now < exitConfirmUntil) return "exit";
    exitConfirmUntil = now + 2200;
    toast("再滑一次退出应用");
    return "handled";
  };

  /* ---------- 主页 ---------- */
  function renderRoles() {
    var roles = ["全部"].concat(CATALOG.roles || ["战士", "法师", "坦克", "刺客", "射手", "辅助"]);
    $("role-chips").innerHTML = roles.map(function (r) {
      return '<button class="chip' + (ui.role === r ? " active" : "") + '" data-role="' + esc(r) + '">' + esc(r) + "</button>";
    }).join("");
  }
  function renderHeroes() {
    var q = ui.query.trim().toLowerCase();
    var list = getSortedHeroes().filter(function (h) {
      if (ui.role !== "全部" && h.role !== ui.role) return false;
      if (ui.status === "heroLoved" && !isHeroLoved(h.name)) return false;
      var c = countHero(h);
      if (ui.status === "owned" && c.owned === 0) return false;
      if (ui.status === "wanted" && c.wanted === 0) return false;
      if (ui.status === "loved" && c.loved === 0) return false;
      if (ui.status === "unowned" && c.owned === c.total) return false;
      if (q) {
        var hay = (h.name + " " + h.pinyin + " " + h.title + " " + h.skins.map(function (s) { return s.name; }).join(" ")).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    $("hero-count").textContent = "英雄列表 · " + list.length + " 位";
    $("empty-hero").classList.toggle("hidden", list.length > 0);
    $("hero-grid").innerHTML = list.map(function (h) {
      var c = countHero(h);
      var complete = c.total > 0 && c.owned >= c.total;
      var disp = getDisplaySkin(h);
      var dispOwned = disp ? isOwned(disp.id) : false;
      var img = (disp && (disp.thumb || disp.image)) || h.thumb || "";
      return '<button class="hero-card' + (c.owned ? " has-owned" : "") + (complete ? " is-complete" : "") + '" data-hero="' + esc(h.name) + '" title="' + esc(h.title) + '">' +
        '<div class="hero-thumb' + (disp ? (dispOwned ? " is-owned" : " is-unowned") : "") + '">' +
          (img ? '<img src="' + esc(img) + '" alt="' + esc(h.name) + '" loading="lazy" referrerpolicy="no-referrer" />' : "") +
          '<div class="hero-badges"><span class="hero-role">' + esc(h.role) + "</span>" +
            (isHeroLoved(h.name) ? '<span class="hero-loved-badge">♥</span>' : "") + "</div>" +
          (complete
            ? '<span class="hero-card-badge is-complete">✦ 全皮肤</span>'
            : (c.owned ? '<span class="hero-card-badge">' + c.owned + "/" + c.total + "</span>" : "")) +
        "</div>" +
        '<div class="hero-card-body"><div class="hero-card-name"><strong>' + esc(h.name) + "</strong>" +
          '<span class="hero-card-status">' +
            (c.loved ? '<span class="loved-heart">♥ ' + c.loved + "</span>" : "") +
            (c.wanted ? '<span class="wanted-star">⭐ ' + c.wanted + "</span>" : "") +
          "</span></div>" +
        '<div class="hero-card-sub"><span class="hero-display-name">' +
          (disp ? "展示 · " + esc(disp.name) : esc(h.title || c.total + " 款皮肤")) + "</span>" +
          '<span class="' + (c.owned ? "owned-count" : "") + '">' + c.owned + "/" + c.total + "</span></div></div></button>";
    }).join("");
  }
  function renderTopProgress() {
    var m = totalMarks();
    $("top-progress").textContent = m.owned + " / " + CATALOG.skinCount;
  }

  /* ---------- 英雄详情 ---------- */
  function openHero(name) {
    var h = HERO_BY_NAME[name];
    if (!h) return;
    ui.currentHero = h;
    var disp = getDisplaySkin(h);
    var cover = (disp && (disp.image || disp.thumb)) || h.image || h.thumb;
    $("hero-banner-img").src = cover || "";
    $("hero-banner").classList.toggle("is-unowned", !!disp && !isOwned(disp.id));
    var hc = countHero(h);
    var heroComplete = hc.total > 0 && hc.owned >= hc.total;
    $("hero-banner").classList.toggle("is-complete", heroComplete);
    $("hero-detail-title").textContent = h.name;
    $("hero-detail-name").textContent = h.name;
    $("hero-detail-sub").textContent = h.title || "";
    $("hero-tags").innerHTML = "<span>" + esc(h.role) + "</span>" +
      (heroComplete ? '<span class="complete-tag">✦ 全皮肤</span>' : "");
    $("hero-love-btn").classList.toggle("active", isHeroLoved(h.name));
    renderHeroDetail();
    showPage("hero");
    $("page-hero").scrollTop = 0;
  }
  function toggleHeroLove(name) {
    if (!HERO_BY_NAME[name]) return;
    if (isHeroLoved(name)) { delete marks.lovedHeroes[name]; toast("已取消英雄置顶"); }
    else { marks.lovedHeroes[name] = 1; toast("♥ 已置顶「" + name + "」到图鉴最上方"); }
    saveMarks();
    $("hero-love-btn").classList.toggle("active", isHeroLoved(name));
    renderHeroes();
  }
  function renderHeroDetail() {
    var h = ui.currentHero;
    if (!h) return;
    var c = countHero(h);
    var skins = getSortedSkins(h);
    $("hero-detail-progress").textContent = "✓ " + c.owned + " / " + c.total;
    $("skin-count-text").textContent = "全部皮肤 · " + c.total + " 款" + (c.loved ? " · ♥ 置顶 " + c.loved : "");
    var disp = getDisplaySkin(h);
    $("hero-display-name").textContent = disp ? disp.name : "暂无皮肤（显示原皮）";
    $("empty-skin").classList.toggle("hidden", skins.length > 0);
    $("skin-grid").innerHTML = skins.map(function (s) {
      var owned = isOwned(s.id), wanted = isWanted(s.id), loved = isLoved(s.id), isDisp = isDisplaySkin(s);
      return '<button class="skin-card' + (owned ? " is-owned" : "") + (wanted ? " is-wanted" : "") + (loved ? " is-loved" : "") + (isDisp ? " is-display" : "") + '" data-skin="' + esc(s.id) + '">' +
        '<div class="skin-thumb">' +
          (s.thumb ? '<img src="' + esc(s.thumb) + '" alt="' + esc(s.name) + '" loading="lazy" referrerpolicy="no-referrer" />' : "") +
          '<div class="status-flags">' +
            "<div>" + (owned ? '<span class="flag-owned">✓ 已拥有</span>' : "") + "</div>" +
            '<div class="flags-right">' +
              (loved ? '<span class="flag-loved">♥</span>' : "") +
              (wanted ? '<span class="flag-wanted">★</span>' : "") +
            "</div>" +
          "</div>" +
          '<span class="display-set-btn' + (isDisp ? " active" : "") + '" data-set-display="' + esc(s.id) + '" title="' + (isDisp ? "当前主页展示皮肤" : "设为主页展示") + '">' +
            (isDisp ? "展示中" : "展示") + "</span>" +
        "</div>" +
        '<div class="skin-card-body"><div class="skin-card-name">' + esc(s.name) + "</div>" +
        '<div class="skin-card-meta">' + (s.quality ? '<span class="quality-tag">' + esc(s.quality) + "</span>" : "<span></span>") +
          '<span class="hint">' + formatDate(s.date) + "</span></div></div></button>";
    }).join("");
  }

  /* ---------- 皮肤大图 ---------- */
  function openSkin(id) {
    var s = SKIN_BY_ID[id];
    if (!s) return;
    ui.currentSkinId = id;
    renderSkinViewer();
    showPage("skin");
    $("page-skin").scrollTop = 0;
  }
  function renderSkinViewer() {
    var s = SKIN_BY_ID[ui.currentSkinId];
    if (!s) return;
    var h = HERO_BY_NAME[s.heroName];
    var skins = getSortedSkins(h);
    var idx = skins.indexOf(s);
    $("viewer-img").src = s.image || s.thumb || "";
    $("viewer-counter").textContent = (idx + 1) + " / " + skins.length;
    $("viewer-hero").textContent = h.name + " · " + h.title;
    $("viewer-name").textContent = s.name;
    $("viewer-quality").textContent = s.quality || "";
    $("viewer-quality").classList.toggle("hidden", !s.quality);
    $("viewer-quote").textContent = s.quote ? "「" + s.quote + "」" : "";
    var meta = [];
    if (formatDate(s.date)) meta.push("上线 " + formatDate(s.date));
    if (s.acquire) meta.push(s.acquire);
    $("viewer-meta").textContent = meta.join(" · ");
    $("page-skin").classList.toggle("is-owned", isOwned(s.id));
    $("page-skin").classList.remove("preview-color");
    $("preview-color").classList.remove("active");
    $("mark-owned").classList.toggle("active", isOwned(s.id));
    $("mark-wanted").classList.toggle("active", isWanted(s.id));
    $("mark-loved").classList.toggle("active", isLoved(s.id));
    $("mark-display").classList.toggle("active", isDisplaySkin(s));
    $("prev-skin").classList.toggle("hidden", idx <= 0);
    $("next-skin").classList.toggle("hidden", idx >= skins.length - 1);
  }
  function switchSkin(delta) {
    var s = SKIN_BY_ID[ui.currentSkinId];
    if (!s) return;
    var skins = getSortedSkins(HERO_BY_NAME[s.heroName]);
    var idx = skins.indexOf(s) + delta;
    if (idx < 0 || idx >= skins.length) return;
    ui.currentSkinId = skins[idx].id;
    renderSkinViewer();
  }
  function toggleMark(kind) {
    var id = ui.currentSkinId;
    if (!id) return;
    if (kind === "owned") {
      if (isOwned(id)) { delete marks.owned[id]; toast("已取消拥有标记"); }
      else { marks.owned[id] = 1; delete marks.wanted[id]; toast("已标记为「已拥有」· 显示彩色"); }
    } else if (kind === "wanted") {
      if (isWanted(id)) { delete marks.wanted[id]; toast("已取消想要标记"); }
      else { marks.wanted[id] = 1; delete marks.owned[id]; toast("已标记 ⭐ 想要"); }
    } else if (kind === "loved") {
      if (isLoved(id)) { delete marks.loved[id]; toast("已取消置顶"); }
      else { marks.loved[id] = 1; toast("♥ 已置顶到该英雄皮肤首位"); }
    }
    saveMarks();
    if (ui.currentHero) {
      var disp = getDisplaySkin(ui.currentHero);
      $("hero-banner").classList.toggle("is-unowned", !!disp && !isOwned(disp.id));
      var hc = countHero(ui.currentHero);
      var heroComplete = hc.total > 0 && hc.owned >= hc.total;
      $("hero-banner").classList.toggle("is-complete", heroComplete);
      var tag = $("hero-tags").querySelector(".complete-tag");
      if (heroComplete && !tag) {
        var el = document.createElement("span");
        el.className = "complete-tag";
        el.textContent = "✦ 全皮肤";
        $("hero-tags").appendChild(el);
      } else if (!heroComplete && tag) {
        tag.remove();
      }
      if (heroComplete) toast("✦ 恭喜解锁「" + ui.currentHero.name + "」全皮肤金光！");
    }
    renderSkinViewer();
    renderHeroDetail();
    renderHeroes();
    renderTopProgress();
    renderMine();
  }
  function setDisplaySkin(id, allowReset) {
    var s = SKIN_BY_ID[id];
    if (!s) return;
    var hero = HERO_BY_NAME[s.heroName];
    if (!hero) return;
    if (allowReset && marks.display[hero.name] === id) {
      delete marks.display[hero.name];
      toast("已恢复默认主页展示");
    } else {
      marks.display[hero.name] = id;
      toast("已设为主页展示：" + s.name);
    }
    saveMarks();
    if (ui.page === "hero") {
      var disp = getDisplaySkin(hero);
      var cover = (disp && (disp.image || disp.thumb)) || hero.image || hero.thumb;
      $("hero-banner-img").src = cover || "";
      $("hero-banner").classList.toggle("is-unowned", !!disp && !isOwned(disp.id));
      renderHeroDetail();
    }
    if (ui.page === "skin") renderSkinViewer();
    renderHeroes();
  }

  /* ---------- 我的收集 ---------- */
  function renderMine() {
    var m = totalMarks();
    var pct = CATALOG.skinCount ? Math.round(m.owned / CATALOG.skinCount * 100) : 0;
    $("summary-percent").textContent = pct + "%";
    $("summary-fill").style.width = pct + "%";
    $("stat-owned").textContent = m.owned;
    $("stat-wanted").textContent = m.wanted;
    $("stat-loved").textContent = m.loved;
    $("stat-total").textContent = CATALOG.skinCount;
    var source = ui.mineTab === "owned" ? marks.owned : ui.mineTab === "wanted" ? marks.wanted : marks.loved;
    var ids = Object.keys(source).filter(function (id) { return !!SKIN_BY_ID[id]; });
    ids.sort(function (a, b) {
      var sa = SKIN_BY_ID[a], sb = SKIN_BY_ID[b];
      return (sa.date || "").localeCompare(sb.date || "") || sa.name.localeCompare(sb.name, "zh");
    });
    $("empty-mine").classList.toggle("hidden", ids.length > 0);
    $("empty-mine-text").textContent = ui.mineTab === "owned" ? "还没有标记「已拥有」的皮肤"
      : ui.mineTab === "wanted" ? "还没有标记 ⭐「想要」的皮肤" : "还没有标记 ♥「置顶」的皮肤";
    $("mine-grid").innerHTML = ids.map(function (id) {
      var s = SKIN_BY_ID[id];
      var owned = isOwned(s.id), wanted = isWanted(s.id), loved = isLoved(s.id);
      return '<button class="skin-card' + (owned ? " is-owned" : "") + (wanted ? " is-wanted" : "") + (loved ? " is-loved" : "") + '" data-skin="' + esc(s.id) + '">' +
        '<div class="skin-thumb">' +
          (s.thumb ? '<img src="' + esc(s.thumb) + '" alt="' + esc(s.name) + '" loading="lazy" referrerpolicy="no-referrer" />' : "") +
          '<div class="status-flags"><div>' + (owned ? '<span class="flag-owned">✓ 已拥有</span>' : "") + '</div>' +
          '<div class="flags-right">' +
            (loved ? '<span class="flag-loved">♥</span>' : "") +
            (wanted ? '<span class="flag-wanted">★</span>' : "") +
          "</div></div>" +
        "</div>" +
        '<div class="skin-card-body"><div class="skin-card-name">' + esc(s.name) + "</div>" +
        '<div class="skin-card-meta"><span class="hint">' + esc(s.heroName) + "</span>" +
          (s.quality ? '<span class="quality-tag">' + esc(s.quality) + "</span>" : "") + "</div></div></button>";
    }).join("");
  }

  /* ---------- 事件绑定 ---------- */
  $("role-chips").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-role]");
    if (!btn) return;
    ui.role = btn.dataset.role;
    renderRoles();
    renderHeroes();
  });
  $("status-chips").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-status]");
    if (!btn) return;
    ui.status = btn.dataset.status;
    $("status-chips").querySelectorAll(".chip").forEach(function (c) {
      c.classList.toggle("active", c === btn);
    });
    renderHeroes();
  });
  $("data-meta").addEventListener("click", function () { syncNow(true); });
  $("filter-toggle").addEventListener("click", function () {
    ui.showStatusFilter = !ui.showStatusFilter;
    $("status-chips").classList.toggle("hidden", !ui.showStatusFilter);
    $("filter-toggle").classList.toggle("active", ui.showStatusFilter);
    $("filter-badge").classList.toggle("hidden", ui.status === "all");
  });
  $("search-input").addEventListener("input", function (e) {
    ui.query = e.target.value;
    renderHeroes();
  });
  $("hero-grid").addEventListener("click", function (e) {
    var card = e.target.closest("[data-hero]");
    if (card) openHero(card.dataset.hero);
  });
  $("skin-grid").addEventListener("click", function (e) {
    var setBtn = e.target.closest("[data-set-display]");
    if (setBtn) {
      e.stopPropagation();
      setDisplaySkin(setBtn.dataset.setDisplay, false);
      return;
    }
    var card = e.target.closest("[data-skin]");
    if (card) openSkin(card.dataset.skin);
  });
  $("mine-grid").addEventListener("click", function (e) {
    var card = e.target.closest("[data-skin]");
    if (card) openSkin(card.dataset.skin);
  });
  $("mark-owned").addEventListener("click", function () { toggleMark("owned"); });
  $("mark-wanted").addEventListener("click", function () { toggleMark("wanted"); });
  $("mark-loved").addEventListener("click", function () { toggleMark("loved"); });
  $("mark-display").addEventListener("click", function () { setDisplaySkin(ui.currentSkinId, true); });
  $("hero-love-btn").addEventListener("click", function () {
    if (ui.currentHero) toggleHeroLove(ui.currentHero.name);
  });
  $("preview-color").addEventListener("click", function () {
    var viewer = $("page-skin");
    var on = !viewer.classList.contains("preview-color");
    viewer.classList.toggle("preview-color", on);
    $("preview-color").classList.toggle("active", on);
    toast(on ? "临时彩色预览 · 返回后恢复黑白" : "已恢复黑白");
  });
  $("prev-skin").addEventListener("click", function () { switchSkin(-1); });
  $("next-skin").addEventListener("click", function () { switchSkin(1); });
  $("tabbar").addEventListener("click", function (e) {
    var tab = e.target.closest("[data-nav]");
    if (!tab) return;
    showPage(tab.dataset.nav);
    if (tab.dataset.nav === "mine") renderMine();
  });
  $("mine-tabs").addEventListener("click", function (e) {
    var seg = e.target.closest("[data-tab]");
    if (!seg) return;
    ui.mineTab = seg.dataset.tab;
    $("mine-tabs").querySelectorAll(".seg").forEach(function (s) { s.classList.toggle("active", s === seg); });
    renderMine();
  });
  $("export-btn").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify(marks, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "wzry-skin-marks.json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast("标记数据已导出");
  });
  $("import-btn").addEventListener("click", function () { $("import-file").click(); });
  $("import-file").addEventListener("change", function (e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        marks = {
          owned: data.owned || {}, wanted: data.wanted || {},
          loved: data.loved || {}, lovedHeroes: data.lovedHeroes || {},
          display: data.display || {}, migratedOriginal: !!data.migratedOriginal
        };
        migrateOriginal();
        saveMarks();
        renderAll();
        toast("标记数据已导入");
      } catch (err) { toast("文件格式不正确"); }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  /* 触摸左右切换皮肤 */
  var touchX = null;
  $("viewer-stage").addEventListener("touchstart", function (e) { touchX = e.touches[0].clientX; }, { passive: true });
  $("viewer-stage").addEventListener("touchend", function (e) {
    if (touchX == null) return;
    var dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 45) switchSkin(dx < 0 ? 1 : -1);
  }, { passive: true });

  /* ---------- 官方数据自动同步 ---------- */
  function applyCatalog(catalog, mode) {
    if (!catalog || !Array.isArray(catalog.heroes) || catalog.heroes.length < 50) return false;
    CATALOG = catalog;
    rebuildIndex();
    syncState = { mode: mode };
    if (ui.currentHero) {
      ui.currentHero = HERO_BY_NAME[ui.currentHero.name] || null;
      if (!ui.currentHero) { ui.currentSkinId = null; showPage("catalog", false); }
    }
    if (ui.currentSkinId && !SKIN_BY_ID[ui.currentSkinId]) {
      ui.currentSkinId = null;
      showPage("catalog", false);
    }
    renderAll();
    if (ui.page === "hero") renderHeroDetail();
    if (ui.page === "skin") renderSkinViewer();
    return true;
  }

  function syncNow(manual) {
    if (!window.WZRY_SYNC) return Promise.resolve();
    if (!window.WZRY_SYNC.isNative()) {
      if (manual) toast("网页预览用内置快照，App 内会自动同步");
      return Promise.resolve();
    }
    if (syncState.mode === "syncing") return Promise.resolve();
    var prev = syncState.mode;
    syncState = { mode: "syncing" };
    renderMeta();
    return window.WZRY_SYNC.fetchLatest().then(function (catalog) {
      applyCatalog(catalog, "live");
      if (manual) toast("已同步官方最新数据 · " + catalog.heroCount + " 英雄 / " + catalog.skinCount + " 皮肤");
    }).catch(function () {
      syncState = { mode: prev };
      renderMeta();
      if (manual) toast("同步失败，已保留当前数据");
    });
  }

  function renderMeta() {
    var prefix = { live: "已同步", syncing: "正在同步…", cache: "缓存数据", builtin: "内置快照" }[syncState.mode] || "官方数据";
    var tail = window.WZRY_SYNC && !window.WZRY_SYNC.isNative() ? " · App 内自动更新" : " · 点击刷新";
    $("data-meta").textContent = "v1.6 · " + prefix + " · " + CATALOG.heroCount + " 英雄 / " + CATALOG.skinCount + " 皮肤 · " + (CATALOG.generated || "") + tail;
  }

  function renderAll() {
    renderMeta();
    renderRoles();
    renderHeroes();
    renderTopProgress();
    renderMine();
  }
  renderAll();

  /* 启动即自动同步：先显示内置快照，再依次应用本地缓存与线上最新清单 */
  var cached = window.WZRY_SYNC && window.WZRY_SYNC.readCache();
  if (cached && String(cached.generated || "") >= String(CATALOG.generated || "")) {
    applyCatalog(cached, "cache");
  }
  syncNow(false);
})();
