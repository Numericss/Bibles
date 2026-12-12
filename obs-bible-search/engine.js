// Bible search engine. No DOM access, so the dock and the Node tests share it.
"use strict";

(function (global) {
  // Canonical 66 books: English name | Spanish name | extra aliases.
  const BOOK_TABLE = `
Genesis|Génesis|gen gn ge
Exodus|Éxodo|exo ex exod
Leviticus|Levítico|lev lv le
Numbers|Números|num nm nu
Deuteronomy|Deuteronomio|deut deu dt
Joshua|Josué|josh jos
Judges|Jueces|judg jdg jue jc
Ruth|Rut|rth ru rt
1 Samuel|1 Samuel|1sam 1sa 1sm 1s
2 Samuel|2 Samuel|2sam 2sa 2sm 2s
1 Kings|1 Reyes|1kgs 1ki 1re 1r
2 Kings|2 Reyes|2kgs 2ki 2re 2r
1 Chronicles|1 Crónicas|1chr 1ch 1cro 1cr
2 Chronicles|2 Crónicas|2chr 2ch 2cro 2cr
Ezra|Esdras|ezr esd
Nehemiah|Nehemías|neh ne
Esther|Ester|esth est
Job|Job|jb
Psalms|Salmos|psalm salmo ps psa sal sl
Proverbs|Proverbios|prov pro prv pr
Ecclesiastes|Eclesiastés|eccl ecc ecl qoh
Song of Songs|Cantares|song sos songofsolomon cantar cnt ct
Isaiah|Isaías|isa is
Jeremiah|Jeremías|jer jr
Lamentations|Lamentaciones|lam lm
Ezekiel|Ezequiel|ezek eze ez
Daniel|Daniel|dan dn da
Hosea|Oseas|hos os
Joel|Joel|jl
Amos|Amós|am
Obadiah|Abdías|obad oba ob abd
Jonah|Jonás|jon
Micah|Miqueas|mic mi miq
Nahum|Nahúm|nah na
Habakkuk|Habacuc|hab hb
Zephaniah|Sofonías|zeph zep sof
Haggai|Hageo|hag hg
Zechariah|Zacarías|zech zec zac
Malachi|Malaquías|mal ml
Matthew|Mateo|matt mat mt
Mark|Marcos|mrk mk mc mar
Luke|Lucas|luk lk lc luc
John|Juan|jhn jn joh
Acts|Hechos|act ac hch hech
Romans|Romanos|rom ro rm
1 Corinthians|1 Corintios|1cor 1co
2 Corinthians|2 Corintios|2cor 2co
Galatians|Gálatas|gal ga
Ephesians|Efesios|eph ef
Philippians|Filipenses|phil php flp fil
Colossians|Colosenses|col
1 Thessalonians|1 Tesalonicenses|1thess 1th 1tes 1ts
2 Thessalonians|2 Tesalonicenses|2thess 2th 2tes 2ts
1 Timothy|1 Timoteo|1tim 1ti 1tm
2 Timothy|2 Timoteo|2tim 2ti 2tm
Titus|Tito|tit
Philemon|Filemón|phm phlm flm filem
Hebrews|Hebreos|heb he
James|Santiago|jas jam jm stg sant
1 Peter|1 Pedro|1pet 1pe 1pt 1p
2 Peter|2 Pedro|2pet 2pe 2pt 2p
1 John|1 Juan|1jn 1jhn 1joh
2 John|2 Juan|2jn 2jhn 2joh
3 John|3 Juan|3jn 3jhn 3joh
Jude|Judas|jud jd
Revelation|Apocalipsis|rev re rv apoc apo ap revelations`;

  // Accent and case folding that keeps the string length, so match positions
  // in the folded text are also positions in the original.
  const foldCache = new Map();
  function foldChar(ch) {
    let out = foldCache.get(ch);
    if (out === undefined) {
      const base = ch.normalize("NFD")[0].toLowerCase();
      out = base.length === 1 ? base : ch;
      foldCache.set(ch, out);
    }
    return out;
  }
  function fold(text) {
    return text.replace(/[^\x00-\x40\x5b-\x7f]/g, foldChar);
  }

  const BOOKS = BOOK_TABLE.trim().split("\n").map((line, index) => {
    const [en, es, extra] = line.split("|");
    const squash = (name) => fold(name).replace(/\s+/g, "");
    const names = [squash(en), squash(es)];
    return { index, en, es, names, aliases: new Set([...names, ...extra.split(" ")]) };
  });

  function editDistance(a, b) {
    let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
    let beforePrevious = [];
    for (let i = 1; i <= a.length; i++) {
      const current = [i];
      for (let j = 1; j <= b.length; j++) {
        current[j] = Math.min(previous[j] + 1, current[j - 1] + 1,
                              previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          current[j] = Math.min(current[j], beforePrevious[j - 2] + 1);
        }
      }
      beforePrevious = previous;
      previous = current;
    }
    return previous[b.length];
  }

  // Returns matching books, best first: exact alias, then prefix, then typo.
  function matchBooks(input) {
    const key = fold(input).replace(/[\s.]+/g, "");
    if (!key) return [];
    const exact = BOOKS.filter((b) => b.aliases.has(key));
    if (exact.length) return exact;
    const prefix = BOOKS.filter((b) => b.names.some((n) => n.startsWith(key)));
    if (prefix.length) return prefix;
    if (key.length < 4) return [];
    const limit = key.length >= 7 ? 2 : 1;
    const scored = BOOKS
      .map((book) => ({
        book,
        // The book number must be right; only the name may contain typos.
        distance: Math.min(...book.names.map((n) =>
          (/^\d/.test(n) || /^\d/.test(key)) && n[0] !== key[0] ? 99 : editDistance(key, n))),
      }))
      .filter((s) => s.distance <= limit)
      .sort((a, b) => a.distance - b.distance || a.book.index - b.book.index);
    return scored.map((s) => s.book);
  }

  const ORDINALS = [
    [/^(?:1st|first|primera|primero|i(?=\s))\s*/, "1"],
    [/^(?:2nd|second|segunda|segundo|ii(?=\s))\s*/, "2"],
    [/^(?:3rd|third|tercera|tercero|iii(?=\s))\s*/, "3"],
  ];

  // "jn 3:16", "1 cor 13 4-7", "salmos 23". Returns null if it is not a reference.
  function parseReference(query) {
    let text = fold(query).trim();
    for (const [pattern, digit] of ORDINALS) text = text.replace(pattern, digit);
    const match = text.match(
      /^([123]?\s*[^\d:,;\-–]+?)\.?\s*(?:(\d{1,3})(?:(?:\s*[:.,]\s*|\s+)(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?)?$/);
    if (!match) return null;
    const books = matchBooks(match[1]);
    if (!books.length) return null;

    let chapter = match[2] ? Number(match[2]) : null;
    let from = match[3] ? Number(match[3]) : null;
    let to = match[4] ? Number(match[4]) : from;
    // "Jude 5" means verse 5: these books have a single chapter.
    const singleChapter = [30, 56, 62, 63, 64].includes(books[0].index);
    if (singleChapter && chapter > 1 && from === null) {
      from = to = chapter;
      chapter = 1;
    }
    if (to !== null && to < from) to = from;
    return { book: books[0].index, chapter, from, to, alternatives: books.slice(1).map((b) => b.index) };
  }

  function cleanVerse(text) {
    return String(text).normalize("NFC").replace(/\[\d+\]/g, "").replace(/\s+/g, " ").trim();
  }

  // Turns a plugin Bible payload into searchable verses in canonical book order.
  function loadBible(payload) {
    let books = [...payload.books].sort((a, b) => a.id - b.id);
    // The KJV file lists the apocryphal "Esdras" between Ezra and Nehemiah.
    if (books.some((b) => b.name === "Ezra")) books = books.filter((b) => b.name !== "Esdras");
    books = books.slice(0, 66);
    const indexById = new Map(books.map((b, i) => [b.id, i]));

    const byKey = new Map();
    for (const row of payload.scriptures) {
      const book = indexById.get(row.bookId);
      const text = cleanVerse(row.text);
      if (book === undefined || !text) continue;
      const key = book * 1e6 + row.chapter * 1e3 + row.verse;
      const existing = byKey.get(key);
      if (!existing) byKey.set(key, { key, book, chapter: row.chapter, verse: row.verse, text });
      else if (!existing.text.includes(text)) existing.text += " " + text;
    }

    const verses = [...byKey.values()].sort((a, b) => a.key - b.key);
    for (const verse of verses) verse.folded = fold(verse.text);
    return {
      name: payload.name,
      abbreviation: payload.abbreviation,
      bookNames: books.map((b) => b.name),
      verses,
    };
  }

  function lookup(bible, ref) {
    const inBook = bible.verses.filter((v) => v.book === ref.book);
    const chapter = ref.chapter ?? inBook[0]?.chapter;
    return inBook.filter((v) =>
      v.chapter === chapter && (ref.from === null || (v.verse >= ref.from && v.verse <= ref.to)));
  }

  function formatReference(bible, first, last = first) {
    const end = last.key === first.key ? "" : `-${last.verse}`;
    return `${bible.bookNames[first.book]} ${first.chapter}:${first.verse}${end}`;
  }

  const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const WORD_START = "(?<![\\p{L}\\p{N}])";
  const WORD_END = "(?![\\p{L}\\p{N}])";

  // Words match from their start ("lov" finds "loved"); "quoted text" and words
  // of one or two letters match exactly ("so" does not find "Son").
  function parseTerms(query) {
    const terms = [];
    const folded = fold(query.normalize("NFC")).replace(/["“”«»]([^"“”«»]*)["“”«»]?/g, (_, phrase) => {
      const words = phrase.match(/[\p{L}\p{N}']+/gu);
      if (words) terms.push({ words, exact: true });
      return " ";
    });
    for (const word of folded.match(/[\p{L}\p{N}']+/gu) || []) terms.push({ words: [word], exact: word.length < 3 });
    return terms;
  }

  const joinWords = (words) => words.map(escapeRegExp).join("[^\\p{L}\\p{N}]+");

  function search(bible, query, { books = null, limit = 100 } = {}) {
    const terms = parseTerms(query);
    if (!terms.length) return { total: 0, results: [] };
    const patterns = terms.map((t) => ({
      find: new RegExp(WORD_START + joinWords(t.words) + (t.exact ? WORD_END : ""), "u"),
      whole: new RegExp(WORD_START + joinWords(t.words) + WORD_END, "u"),
    }));
    const allWords = terms.flatMap((t) => t.words);
    const phrase = allWords.length > 1 ? new RegExp(WORD_START + joinWords(allWords), "u") : null;

    const hits = [];
    for (const verse of bible.verses) {
      if (books && !books.has(verse.book)) continue;
      if (!patterns.every((p) => p.find.test(verse.folded))) continue;
      let score = phrase && phrase.test(verse.folded) ? 100 : 0;
      for (const p of patterns) if (p.whole.test(verse.folded)) score += 10;
      hits.push({ verse, score });
    }
    hits.sort((a, b) => b.score - a.score || a.verse.key - b.verse.key);
    return { total: hits.length, results: hits.slice(0, limit).map((h) => h.verse) };
  }

  // [start, end) positions of the query terms in a verse, merged and sorted.
  function highlightRanges(verse, query) {
    const ranges = [];
    for (const term of parseTerms(query)) {
      const pattern = new RegExp(WORD_START + joinWords(term.words) + (term.exact ? WORD_END : ""), "gu");
      for (const match of verse.folded.matchAll(pattern)) ranges.push([match.index, match.index + match[0].length]);
    }
    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const range of ranges) {
      const last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
      else merged.push(range);
    }
    return merged;
  }

  const api = { BOOKS, fold, matchBooks, parseReference, loadBible, lookup, formatReference, search, highlightRanges };
  if (typeof module !== "undefined") module.exports = api;
  else global.BibleEngine = api;
})(this);
