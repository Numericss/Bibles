"use strict";

(function () {
  const E = window.BibleEngine;
  const $ = (id) => document.getElementById(id);
  const ui = Object.fromEntries(
    ["bible", "scope", "query", "hint", "recent", "results", "live", "prev", "next", "hide", "size", "position"]
      .map((id) => [id, $(id)]));
  const BIBLES_URL = "../obs-bible-plugin-dock/";
  const SCOPES = {
    all: null,
    ot: new Set([...Array(39).keys()]),
    nt: new Set([...Array(27).keys()].map((i) => i + 39)),
    gospels: new Set([39, 40, 41, 42]),
  };
  const channel = new BroadcastChannel("obs-bible-search");

  const store = {
    get(key, fallback) {
      try { return JSON.parse(localStorage.getItem("bible-search." + key)) ?? fallback; }
      catch { return fallback; }
    },
    set(key, value) { localStorage.setItem("bible-search." + key, JSON.stringify(value)); },
  };

  const loaded = new Map();
  let bible = null;
  let shown = [];       // verses in the result list
  let cursor = 0;       // highlighted result
  let live = null;      // { bible, first, last }

  // Each Bible is fetched only when first chosen.
  function fetchBible(src) {
    if (!loaded.has(src)) {
      const request = fetch(BIBLES_URL + src)
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.text();
        })
        .then((source) => E.loadBible(JSON.parse(source.slice(source.indexOf("{"), source.lastIndexOf("}") + 1))));
      request.catch(() => loaded.delete(src));
      loaded.set(src, request);
    }
    return loaded.get(src);
  }

  async function selectBible() {
    const src = ui.bible.value;
    ui.hint.textContent = "Loading…";
    try {
      const next = await fetchBible(src);
      if (ui.bible.value !== src) return;
      bible = next;
      store.set("bible", src);
      run();
    } catch (error) {
      bible = null;
      shown = [];
      ui.results.replaceChildren();
      ui.hint.textContent = `Could not load this Bible (${error.message}).`;
    }
  }

  function run() {
    if (!bible) return;
    const query = ui.query.value.trim();
    let message = "Type a reference or some words. Enter shows the highlighted verse.";
    shown = [];
    cursor = 0;
    let highlight = "";

    if (query) {
      const ref = E.parseReference(query);
      const found = ref ? E.lookup(bible, ref) : [];
      if (found.length) {
        shown = found;
        const others = ref.alternatives.map((i) => bible.bookNames[i]);
        message = `${bible.bookNames[ref.book]} ${found[0].chapter}` +
          (ref.from === null ? "" : `:${found[0].verse}`) +
          (found.length > 1 && ref.from !== null ? `-${found[found.length - 1].verse}` : "") +
          (others.length ? ` (or ${others.slice(0, 3).join(", ")}: type more letters)` : "");
      } else {
        const { total, results } = E.search(bible, query, { books: SCOPES[ui.scope.value] });
        shown = results;
        highlight = query;
        if (total) {
          message = total > results.length ? `Best ${results.length} of ${total} verses` : `${total} verse${total > 1 ? "s" : ""}`;
        } else {
          message = ref
            ? `${bible.bookNames[ref.book]}: that passage is not in this Bible.`
            : "No matches. Try fewer words or another Bible.";
        }
      }
    }
    ui.hint.textContent = message;
    render(highlight);
  }

  function markedText(verse, query) {
    const fragment = document.createDocumentFragment();
    let end = 0;
    for (const [from, to] of query ? E.highlightRanges(verse, query) : []) {
      const mark = document.createElement("mark");
      mark.textContent = verse.text.slice(from, to);
      fragment.append(verse.text.slice(end, from), mark);
      end = to;
    }
    fragment.append(verse.text.slice(end));
    return fragment;
  }

  function render(query = "") {
    ui.results.replaceChildren(...shown.map((verse, index) => {
      const item = document.createElement("li");
      const reference = document.createElement("b");
      reference.textContent = E.formatReference(bible, verse);
      const text = document.createElement("span");
      text.append(markedText(verse, query));
      item.append(reference, text);
      item.addEventListener("click", (event) => {
        // Shift-click shows everything from the verse on screen to this one.
        const extend = event.shiftKey && live && live.bible === bible &&
          live.first.book === verse.book && live.first.chapter === verse.chapter && live.first.verse < verse.verse;
        cursor = index;
        show(extend ? live.first : verse, verse);
      });
      return item;
    }));
    paint();
    ui.results.scrollTop = 0;
  }

  function paint() {
    [...ui.results.children].forEach((item, index) => {
      const verse = shown[index];
      item.classList.toggle("cursor", index === cursor);
      item.classList.toggle("live", Boolean(live) && live.bible === bible &&
        verse.key >= live.first.key && verse.key <= live.last.key);
    });
    ui.prev.disabled = ui.next.disabled = ui.hide.disabled = !live;
  }

  function message() {
    if (!live) return { type: "hide" };
    const verses = live.bible.verses.filter((v) => v.key >= live.first.key && v.key <= live.last.key);
    return {
      type: "show",
      reference: E.formatReference(live.bible, live.first, live.last),
      abbreviation: live.bible.abbreviation,
      text: verses.length > 1 ? verses.map((v) => `${v.verse} ${v.text}`).join(" ") : verses[0].text,
      size: Number(ui.size.value),
      position: ui.position.value,
    };
  }

  const MAX_RANGE = 6; // more verses than this are too small to read on screen

  function show(first, last = first) {
    const start = bible.verses.indexOf(first);
    const capped = bible.verses.indexOf(last) - start >= MAX_RANGE;
    if (capped) last = bible.verses[start + MAX_RANGE - 1];
    ui.hint.textContent = capped ? `Showing the first ${MAX_RANGE} verses so they stay readable.` : ui.hint.textContent;
    live = { bible, first, last };
    const data = message();
    channel.postMessage(data);
    ui.live.textContent = `On screen: ${data.reference} (${data.abbreviation})`;
    ui.live.classList.add("on");
    const recent = [data.reference, ...store.get("recent", []).filter((r) => r !== data.reference)].slice(0, 6);
    store.set("recent", recent);
    renderRecent();
    paint();
  }

  function hide() {
    live = null;
    channel.postMessage(message());
    ui.live.textContent = "Nothing on screen";
    ui.live.classList.remove("on");
    paint();
  }

  function step(direction) {
    if (!live) return;
    const verses = live.bible.verses;
    const edge = direction > 0 ? live.last : live.first;
    const next = verses[verses.indexOf(edge) + direction];
    if (!next) return;
    if (live.bible !== bible) {
      bible = live.bible;
      ui.bible.value = [...ui.bible.options].find((o) => o.textContent === bible.name)?.value ?? ui.bible.value;
    }
    show(next);
    const index = shown.indexOf(next);
    if (index >= 0) {
      cursor = index;
      paint();
      ui.results.children[index].scrollIntoView({ block: "nearest" });
    }
  }

  function renderRecent() {
    ui.recent.replaceChildren(...store.get("recent", []).map((reference) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = reference;
      button.addEventListener("click", () => {
        ui.query.value = reference;
        run();
        ui.query.focus();
      });
      return button;
    }));
  }

  function moveCursor(direction) {
    if (!shown.length) return;
    cursor = Math.max(0, Math.min(shown.length - 1, cursor + direction));
    paint();
    ui.results.children[cursor].scrollIntoView({ block: "nearest" });
  }

  let timer = null;
  ui.query.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; run(); }, 120);
  });

  document.addEventListener("keydown", (event) => {
    if (event.target.matches("select, input[type=range]")) return;
    const typing = event.target === ui.query && ui.query.value !== "";
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      moveCursor(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter" && event.target === ui.query) {
      event.preventDefault();
      if (timer) { clearTimeout(timer); timer = null; run(); }
      if (shown[cursor]) show(shown[cursor]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      hide();
    } else if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && !typing) {
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    } else if (event.key === "/" && event.target !== ui.query) {
      event.preventDefault();
      ui.query.select();
    }
  });

  ui.bible.addEventListener("change", selectBible);
  ui.scope.addEventListener("change", run);
  ui.prev.addEventListener("click", () => step(-1));
  ui.next.addEventListener("click", () => step(1));
  ui.hide.addEventListener("click", hide);
  for (const control of [ui.size, ui.position]) {
    control.value = store.get(control.id, control.value);
    control.addEventListener("input", () => {
      store.set(control.id, control.value);
      if (live) channel.postMessage(message());
    });
  }
  // An overlay that reloads asks for the current verse.
  channel.addEventListener("message", (event) => {
    if (event.data?.type === "hello") channel.postMessage(message());
  });

  async function start() {
    renderRecent();
    paint();
    // The installed Bibles are the script tags of the original dock.
    const html = await (await fetch(BIBLES_URL + "index.html")).text();
    const scripts = new DOMParser().parseFromString(html, "text/html").querySelectorAll('script[src^="bibles/"]');
    for (const script of scripts) {
      const src = script.getAttribute("src");
      ui.bible.add(new Option(decodeURIComponent(src.slice("bibles/".length, -".js".length)), src));
    }
    const saved = store.get("bible", "bibles/KJV.js");
    if ([...ui.bible.options].some((o) => o.value === saved)) ui.bible.value = saved;
    await selectBible();
  }

  start().catch((error) => { ui.hint.textContent = `Could not list the Bibles (${error.message}).`; });
})();
