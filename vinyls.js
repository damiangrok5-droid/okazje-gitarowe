/* Okazje gitarowe – zakładka „Winyle”. Osobny moduł z własnym kluczem oznaczeń (okazje-gitarowe-vinyl-marks-v1).
   Nie dotyka oznaczeń gitar (okazje-gitarowe-marks-v1 / okg_marks / OKG1) ani koncertów (okazje-gitarowe-concert-marks-v1). */
(function () {
  "use strict";
  var MKEY = "okazje-gitarowe-vinyl-marks-v1", FKEY = "okazje-gitarowe-vinyl-filters-v1";
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function plural(n, a, b, c) { var m10 = n % 10, m100 = n % 100; return n + " " + (n === 1 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v && typeof v === "object" ? v : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function fold(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l"); }
  function zl(n) { return Number(n).toLocaleString("pl-PL", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " zł"; }
  function pct(n) { return (n > 0 ? "−" : "+") + Math.abs(n).toLocaleString("pl-PL", { maximumFractionDigits: 0 }) + "%"; }
  function dt(s) { return s ? String(s).slice(0, 10).split("-").reverse().join(".") : "–"; }
  function icon(id) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; }
  var marks = load(MKEY, {}), F = load(FKEY, {}), D = null, loaded = false, FIRST = "";
  F = { view: F.view || "aktywne", sort: F.sort || "new", verdict: F.verdict || "", src: F.src || "", q: "" };
  var VIEWS = [["aktywne", "Aktywne"], ["fav", "Ulubione"], ["bought", "Kupione"], ["arch", "Archiwum"], ["all", "Wszystkie"]];
  var SORTS = [["new", "Najnowsze"], ["deal", "Najwyższy % okazji"], ["total", "Najniższa cena"]];
  var VERDICTS = ["polecam", "do rozważenia", "nie polecam"];
  var SCORES = [["cena", "Cena vs wartość"], ["stan", "Stan i wydanie"], ["sprzedawca", "Wiarygodność sprzedawcy"], ["kolekcja", "Płynność / wartość kolekcjonerska"]];
  var MK = [["fav", "Ulubione", "heart"], ["bought", "Kupione", "bag"], ["arch", "Archiwum", "archive"]];

  function mk(id) { var m = marks[id]; return m && typeof m === "object" ? m : {}; }
  function setMark(id, k) { var m = Object.assign({}, mk(id)); if (m[k]) delete m[k]; else m[k] = true; if (Object.keys(m).length) marks[id] = m; else delete marks[id]; save(MKEY, marks); render(); }
  function isEnded(o) { return o.status === "zakończona"; }
  function pool() { return D.offers.map(function (o) { return o; }).concat((D.ended || []).map(function (o) { return o; })); }
  function inView(o, view) {
    var m = mk(o.id);
    if (view === "all") return true;
    if (view === "arch") return !!m.arch || isEnded(o);
    if (view === "fav") return !!m.fav;
    if (view === "bought") return !!m.bought;
    return !m.arch && !isEnded(o);
  }
  function pass(o) {
    if (F.verdict && o.verdict !== F.verdict) return false;
    if (F.src && (o.source + (o.country ? " · " + o.country : "")) !== F.src) return false;
    if (F.q) { var h = fold([o.title, o.artist, o.album, o.edition, o.condition, o.source, o.location, o.description, o.verdict].join(" ")); if (!fold(F.q).split(/\s+/).filter(Boolean).every(function (w) { return h.indexOf(w) >= 0; })) return false; }
    return true;
  }
  function sorter(a, b) {
    if (F.sort === "deal") return (b.dealPct || 0) - (a.dealPct || 0);
    if (F.sort === "total") return a.price.razem - b.price.razem;
    var fa = a.firstSeen || "", fb = b.firstSeen || "";
    if (fa !== fb) return fa < fb ? 1 : -1;
    return (b.dealPct || 0) - (a.dealPct || 0);
  }
  function seg(el, items, cur, onpick, counts) {
    el.innerHTML = items.map(function (x) { return '<button type="button" role="radio" data-v="' + x[0] + '" aria-checked="' + (x[0] === cur) + '">' + esc(x[1]) + (counts ? " <small>" + (counts[x[0]] || 0) + "</small>" : "") + "</button>"; }).join("");
    [].forEach.call(el.querySelectorAll("button"), function (b) { b.onclick = function () { onpick(b.dataset.v); }; });
  }
  function card(o) {
    var m = mk(o.id), p = o.price, ended = isEnded(o);
    var tone = o.verdict === "polecam" ? "ok" : o.verdict === "nie polecam" ? "bad" : "warn";
    var isNew = o.firstSeen && o.firstSeen.slice(0, 10) > FIRST && (Date.now() - new Date(o.firstSeen).getTime()) < 36e5 * 48;
    var flags = (ended ? '<span class="flag end">Zakończona</span>' : isNew ? '<span class="flag new">Nowa</span>' : "") + (m.arch ? '<span class="flag">W archiwum</span>' : "") + (m.bought ? '<span class="flag">Kupione</span>' : "");
    var diff = o.marketValue - p.razem;
    var rows = [["Stan", o.condition], ["Wydanie", o.edition], ["Cena płyty", zl(p.cena)], ["Wysyłka do PL", zl(p.wysylka) + " – " + o.shippingNote], ["Razem", zl(p.razem)],
      ["Wartość rynkowa", "≈ " + zl(o.marketValue)], ["Wycena", o.valueMethod], ["Sprzedawca", o.sellerType || "–"], ["Ogłoszenie ważne do", dt(o.validTo)], ["Pierwszy raz w zestawieniu", dt(o.firstSeen)]];
    if (ended) rows.push(["Zakończona", dt(o.endedAt) + (o.endReason ? " · " + o.endReason : "")]);
    var srcs = (o.valueSources || []).map(function (s) { return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + icon("ext") + "<span>" + esc(s.label) + "</span></a></li>"; }).join("");
    return '<article class="card vc' + (m.arch ? " arch" : "") + (ended ? " ended" : "") + '" data-id="' + esc(o.id) + '" aria-labelledby="vt-' + esc(o.id) + '">' +
      '<a class="ph vph" href="' + esc(o.url) + '" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">' +
        (o.photo ? '<img loading="lazy" decoding="async" width="800" height="800" referrerpolicy="no-referrer" src="' + esc(o.photo) + '" alt="" onerror="this.parentNode.classList.add(\'err\')">' : "") +
        '<span class="fb">' + icon("photo") + 'Zdjęcie w ogłoszeniu</span>' + (flags ? '<span class="ph-tags">' + flags + "</span>" : "") + "</a>" +
      '<div class="body">' +
        '<div class="kicker"><b>' + esc(o.artist) + "</b><span>" + esc(o.source) + "</span><span>" + esc(o.location || "") + "</span></div>" +
        '<a class="title" id="vt-' + esc(o.id) + '" href="' + esc(o.url) + '" target="_blank" rel="noopener noreferrer">' + esc(o.title) + "</a>" +
        '<div class="loc">' + esc(o.edition || "") + "</div>" +
        '<div class="vcond"><span>Stan</span> ' + esc(o.condition || "–") + "</div>" +
        '<div class="prices"><div class="pc main"><span class="sr-only">Razem z wysyłką: </span><b>' + zl(p.razem) + "</b></div>" +
          '<div class="pc dl' + (o.dealPct > 0 ? "" : " neg") + '"><b>' + pct(o.dealPct) + "</b><span>" + (o.dealPct > 0 ? "pod rynkiem" : "nad rynkiem") + "</span></div></div>" +
        '<div class="pline">z wysyłką do PL · rynek ≈ ' + zl(o.marketValue) + " · różnica " + (diff > 0 ? "+" : "") + zl(Math.round(diff)) + "</div>" +
        '<div class="verdict ' + tone + '"><span class="vtext"><span class="dot" aria-hidden="true"></span>' + esc(o.verdict) + '</span><span class="meter" aria-hidden="true"><i style="width:' + Math.round(o.overall * 10) + '%"></i></span><span class="score">' + Number(o.overall).toFixed(1).replace(".", ",") + "<small>/10</small></span></div>" +
        '<p class="reason">' + esc(o.reasoning) + "</p>" +
        (o.description ? '<p class="vdesc">' + esc(o.description) + "</p>" : "") +
        '<div class="marks" role="group" aria-label="Oznacz płytę">' + MK.map(function (x) { return '<button type="button" class="mk" data-k="' + x[0] + '" aria-pressed="' + (!!m[x[0]]) + '">' + icon(x[2]) + x[1] + "</button>"; }).join("") + "</div>" +
        '<details class="vdet"><summary>Cena, oceny i źródła wyceny ' + icon("chev") + '</summary><div class="vdet-b">' +
          '<table class="props"><tbody>' + rows.map(function (r, i) { return '<tr' + (r[0] === "Razem" ? ' class="sum"' : "") + '><th scope="row">' + esc(r[0]) + "</th><td>" + esc(r[1] == null ? "–" : r[1]) + "</td></tr>"; }).join("") + "</tbody></table>" +
          '<div class="scores">' + SCORES.map(function (s) { var v = (o.scores || {})[s[0]]; return '<div class="sb"><span>' + esc(s[1]) + '</span><span class="tr" aria-hidden="true"><i style="width:' + ((v || 0) * 10) + '%"></i></span><b>' + (v == null ? "–" : v) + "</b></div>"; }).join("") +
            '<div class="sb sum"><span>Ocena ogólna</span><span class="tr" aria-hidden="true"><i style="width:' + Math.round(o.overall * 10) + '%"></i></span><b>' + Number(o.overall).toFixed(1).replace(".", ",") + "</b></div></div>" +
          (srcs ? '<p class="vsrc-h">Źródła wyceny</p><ul class="links">' + srcs + "</ul>" : "") +
          '<ul class="links"><li><a href="' + esc(o.url) + '" target="_blank" rel="noopener noreferrer">' + icon("ext") + "<span>Ogłoszenie na " + esc(o.source) + "</span></a></li></ul>" +
        "</div></details>" +
      "</div></article>";
  }
  function render() {
    if (!D) return;
    save(FKEY, { view: F.view, sort: F.sort, verdict: F.verdict, src: F.src });
    var all = pool(), counts = {};
    VIEWS.forEach(function (v) { counts[v[0]] = all.filter(function (o) { return inView(o, v[0]); }).length; });
    seg($("vviews"), VIEWS, F.view, function (v) { F.view = v; render(); }, counts);
    var list = all.filter(function (o) { return inView(o, F.view) && pass(o); }).sort(sorter);
    $("vgrid").innerHTML = list.map(card).join("") || '<div class="empty">' + icon("search") + "<b>" + (F.view === "aktywne" || F.view === "all" ? "Brak wyników" : "Pusto") + "</b><p>" + (F.view === "fav" || F.view === "bought" || F.view === "arch" ? "Nic tu jeszcze nie ma – oznacz płytę na liście „Aktywne” albo zmień filtry." : "Żadna płyta nie pasuje do filtrów.") + "</p></div>";
    $("vgrid").setAttribute("aria-busy", "false");
    var nf = !!F.verdict + !!F.src + !!F.q;
    $("vcount").textContent = list.length ? plural(list.length, "płyta", "płyty", "płyt") + (nf ? " po filtrach" : "") : "Brak wyników";
    $("vclear").hidden = !nf;
    [].forEach.call($("vgrid").querySelectorAll(".marks .mk"), function (b) { b.onclick = function () { setMark(b.closest(".vc").dataset.id, b.dataset.k); }; });
  }
  function clearF() { F.verdict = ""; F.src = ""; F.q = ""; $("vq").value = ""; $("vverdict").value = ""; $("vsrc").value = ""; render(); }
  function opts(sel, items, cur, first) { sel.innerHTML = '<option value="">' + first + "</option>" + items.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === cur ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join(""); }
  function init() {
    if (loaded) return; loaded = true;
    fetch("data/vinyls.json?v=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      D = d; var all = pool();
      FIRST = all.reduce(function (m, o) { var f = (o.firstSeen || "").slice(0, 10); return f && (!m || f < m) ? f : m; }, "");
      var srcs = {}; all.forEach(function (o) { var k = o.source + (o.country ? " · " + o.country : ""); srcs[k] = (srcs[k] || 0) + 1; });
      if (F.src && !srcs[F.src]) F.src = "";
      opts($("vverdict"), VERDICTS.map(function (v) { return [v, v.charAt(0).toUpperCase() + v.slice(1)]; }), F.verdict, "Każdy werdykt");
      opts($("vsrc"), Object.keys(srcs).sort().map(function (k) { return [k, k + " (" + srcs[k] + ")"]; }), F.src, "Wszystkie źródła");
      $("vsort").innerHTML = SORTS.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === F.sort ? " selected" : "") + ">" + s[1] + "</option>"; }).join("");
      var act = d.offers, rec = act.filter(function (o) { return o.verdict === "polecam"; }).length;
      var best = act.reduce(function (m, o) { return !m || o.dealPct > m.dealPct ? o : m; }, null);
      var up = new Date(d.meta.updated);
      $("vsummary").textContent = "Tylko oferty z UE · cena z wysyłką do Polski · aktualizacja " + (isNaN(up) ? d.meta.updated.replace("T", ", ") : up.toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" }));
      $("vmetrics").innerHTML = [[act.length, "aktywne okazje"], [rec, "polecam"], [act.length - rec, "do rozważenia lub słabiej"], [best ? pct(best.dealPct) : "–", "największa okazja"], [(D.ended || []).length, "zakończone"]].map(function (x) { return '<div class="stat"><dt>' + esc(x[1]) + "</dt><dd>" + esc(x[0]) + "</dd></div>"; }).join("");
      $("vmethod").innerHTML = (d.meta.method || []).map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("");
      $("vsources").innerHTML = (d.meta.sources || []).map(function (s) { return "<li><b>" + esc(s.name) + "</b> – " + (s.status === "ok" ? "działa" : "pominięte") + (s.note ? ": " + esc(s.note) : "") + "</li>"; }).join("");
      render();
    }).catch(function (e) { loaded = false; $("vgrid").setAttribute("aria-busy", "false"); $("vgrid").innerHTML = '<div class="empty"><p>Nie udało się wczytać winyli (' + esc(e.message) + "). Odśwież stronę za chwilę.</p></div>"; $("vcount").textContent = "Błąd wczytywania"; });
  }
  var t;
  $("vq").addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { F.q = $("vq").value.trim(); render(); }, 120); });
  $("vsearch").addEventListener("submit", function (e) { e.preventDefault(); F.q = $("vq").value.trim(); render(); $("vq").blur(); });
  $("vverdict").onchange = function () { F.verdict = this.value; render(); };
  $("vsrc").onchange = function () { F.src = this.value; render(); };
  $("vsort").onchange = function () { F.sort = this.value; render(); };
  $("vclear").onclick = clearF;
  document.addEventListener("okg-tab", function (e) { if (e.detail === "winyle") init(); });
  if (document.body.dataset.tab === "winyle") init();
})();
