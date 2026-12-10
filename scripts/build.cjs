"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const sources = ["bracket-math.js", "reading-view.js", "editor.js"];
const bundled = sources.map(name => {
  return fs.readFileSync(path.join(root, "src", name), "utf8").replace(/\r\n/g, "\n");
}).join("\n");

fs.writeFileSync(path.join(root, "main.js"), bundled);
