"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const E = require("../obs-bible-search/engine.js");

const DIR = path.join(__dirname, "..", "obs-bible-plugin-dock", "bibles");
const read = (name) => {
  const source = fs.readFileSync(path.join(DIR, `${name}.js`), "utf8");
  return E.loadBible(JSON.parse(source.slice(source.indexOf("{"), source.lastIndexOf("}") + 1)));
};
const kjv = read("KJV");
const rv = read("Reina-Valera 1960");

const ref = (query) => {
  const r = E.parseReference(query);
  return r && [E.BOOKS[r.book].en, r.chapter, r.from, r.to];
};

test("parses references in English and Spanish", () => {
  assert.deepEqual(ref("John 3:16"), ["John", 3, 16, 16]);
  assert.deepEqual(ref("jn 3 16"), ["John", 3, 16, 16]);
  assert.deepEqual(ref("juan 3.16-18"), ["John", 3, 16, 18]);
  assert.deepEqual(ref("1co13:4-7"), ["1 Corinthians", 13, 4, 7]);
  assert.deepEqual(ref("II Timoteo 2:15"), ["2 Timothy", 2, 15, 15]);
  assert.deepEqual(ref("salmos 23"), ["Psalms", 23, null, null]);
  assert.deepEqual(ref("génesis 1:1"), ["Genesis", 1, 1, 1]);
  assert.deepEqual(ref("isa 53"), ["Isaiah", 53, null, null]);
  assert.deepEqual(ref("jude 5"), ["Jude", 1, 5, 5]);
});

test("tolerates typos but not a wrong book number", () => {
  assert.deepEqual(ref("jhon 3:16"), ["John", 3, 16, 16]);
  assert.deepEqual(ref("revelaton 22:1"), ["Revelation", 22, 1, 1]);
  assert.deepEqual(ref("1 corinthans 13"), ["1 Corinthians", 13, null, null]);
});

test("leaves ordinary words to text search", () => {
  assert.equal(E.parseReference("for God so loved"), null);
  assert.equal(E.parseReference("fe esperanza"), null);
});

test("maps the 78-book KJV to canonical numbering", () => {
  assert.equal(kjv.bookNames.length, 66);
  assert.equal(kjv.bookNames[15], "Nehemiah");
  assert.equal(kjv.bookNames[42], "John");
  const [verse] = E.lookup(kjv, E.parseReference("john 3:16"));
  assert.match(verse.text, /^For God so loved the world/);
});

test("looks up ranges in a Spanish Bible", () => {
  const verses = E.lookup(rv, E.parseReference("sal 23:1-3"));
  assert.equal(verses.length, 3);
  assert.equal(E.formatReference(rv, verses[0], verses[2]), "Salmos 23:1-3");
});

test("finds words, phrases and ignores accents", () => {
  const loved = E.search(kjv, "god so loved world");
  assert.equal(E.formatReference(kjv, loved.results[0]), "John 3:16");
  assert.ok(E.search(rv, "jesus lloro").total >= 1);
  const exact = E.search(kjv, '"love one another"');
  assert.ok(exact.total > 5);
  assert.ok(exact.results.every((v) => /love one another/i.test(v.text)));
});

test("short words match whole words only", () => {
  const [verse] = E.lookup(kjv, E.parseReference("john 3:16"));
  const marked = E.highlightRanges(verse, "so").map(([a, b]) => verse.text.slice(a, b));
  assert.deepEqual(marked, ["so"]);
});

test("limits a search to chosen books", () => {
  const { results } = E.search(kjv, "love", { books: new Set([42]) });
  assert.ok(results.length > 0 && results.every((v) => v.book === 42));
});

test("highlight positions line up with accented text", () => {
  const [verse] = E.lookup(rv, E.parseReference("juan 11:35"));
  const [[start, end]] = E.highlightRanges(verse, "lloro");
  assert.equal(verse.text.slice(start, end), "lloró");
});

test("treats punctuation in a query as plain text", () => {
  assert.equal(E.search(kjv, "(.*[").total, 0);
});

test("every bundled Bible loads with 66 books and no duplicate verses", () => {
  for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith(".js"))) {
    const bible = read(file.slice(0, -3));
    assert.equal(bible.bookNames.length, 66, file);
    assert.equal(new Set(bible.verses.map((v) => v.key)).size, bible.verses.length, file);
  }
});
