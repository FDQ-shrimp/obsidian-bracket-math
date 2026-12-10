"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

// The parser is a standalone source fragment in the Obsidian plugin bundle.
const parser = fs.readFileSync(path.join(__dirname, "../src/bracket-math.js"), "utf8");
const findBracketMath = vm.runInNewContext(parser + "\nfindBracketMath");
const formula = String.raw`\boxed{x=\frac{a}{b}}`;

test("finds both bracket styles on one or several lines with exact source offsets", () => {
  for (const [open, close] of [["[", "]"], ["\\[", "\\]"]]) {
    for (const separator of [" ", "\n", "\r\n"]) {
      const input = open + separator + formula + separator + close;
      const source = "前文\r\n\r\n  " + input + "  \r\n\r\n后文";
      const spans = findBracketMath(source);
      assert.equal(spans.length, 1);
      const [span] = spans;
      assert.equal(span.tex, formula);
      assert.equal(source.slice(span.from, span.to), input);
    }
  }
});

test("recognizes consecutive formulas in document order", () => {
  const source = String.raw`\[ x=1 \]

[ \sqrt{2} ]`;
  const spans = findBracketMath(source);
  assert.deepEqual(Array.from(spans, span => span.tex), ["x=1", "\\sqrt{2}"]);
});

test("skips Markdown text, links, comments, code, properties and native math", () => {
  const block = "[ " + formula + " ]";
  for (const source of [
    "[ordinary label]", "[x=1]", "[[note]]", "![[image]]", "- [ ] task",
    "[\\frac{1}{2}](url)", "[\\frac{1}{2}][ref]", "in prose " + block,
    block + "\n\n[" + formula + "]: url",
    "    " + block, "\t" + block,
    "~~~latex\n" + block + "\n~~~", "```\n" + block + "\n```",
    "---\ntitle: >\n" + block + "\n---", "$$\n" + block + "\n$$",
    "%%\n" + block + "\n%%", "<!--\n" + block + "\n-->",
    "<pre>\n" + block + "\n</pre>"
  ]) {
    assert.equal(findBracketMath(source).length, 0, source);
  }
});
