"use strict";

// Bare brackets are common in Markdown. Require a recognizable TeX construct.
// Explicit \[ ... \] delimiters also support e.g. x=1 and E=mc^2.
function looksMathematical(tex, explicit) {
    if (!tex || /(?:\[\[|\]\]|!\[|\]\s*[\[(]|<\!--|%%|\x60)/.test(tex)) return false;
    if (/\\[a-zA-Z]+\s*\{|[A-Za-z0-9][_^{]\{|\\(?:alpha|beta|gamma|delta|theta|lambda|mu|rho|sigma|omega|pi|nabla|partial|sum|int|infty|quad|leq|geq|times|cdot)\b/i.test(tex)) return true;
    return explicit && /(?:[a-zA-Z0-9]\s*[=+^_*/-]|^\\[a-zA-Z]+$|^[a-zA-Z0-9]$)/.test(tex);
}

function balancedBrackets(tex) {
    let depth = 0;
    for (let i = 0; i < tex.length; i++) {
        if (tex[i] === "\\") i++;
        else if (tex[i] === "[") depth++;
        else if (tex[i] === "]" && --depth < 0) return false;
    }
    return depth === 0;
}

// Mark lines occupied by Markdown constructs whose contents must remain literal.
function protectedLines(lines) {
    const excluded = new Set();
    let yaml = false, fence = null, commentEnd = "", htmlEnd = "", math = false, ticks = "";
    for (let n = 0; n < lines.length; n++) {
        const line = lines[n];
        const trim = line.trim();
        if (n === 0 && trim === "---") yaml = true;
        if (yaml) {
            excluded.add(n);
            if (n > 0 && /^(?:---|\.\.\.)$/.test(trim)) yaml = false;
            continue;
        }
        if (fence) {
            excluded.add(n);
            if (trim.startsWith(fence) && [...trim].every(c => c === fence[0])) fence = null;
            continue;
        }
        if (htmlEnd) {
            excluded.add(n);
            if (line.toLowerCase().includes(htmlEnd)) htmlEnd = "";
            continue;
        }
        if (!trim) ticks = "";
        if (!commentEnd && !math && !ticks) {
            const opening = /^ {0,3}(\x60{3,}|~{3,})/.exec(line);
            if (opening) {
                fence = opening[1];
                excluded.add(n);
                continue;
            }
            const html = /^ {0,3}<(pre|code|script|style|textarea)(?:\s|>)/i.exec(line);
            if (html) {
                const closing = "</" + html[1].toLowerCase() + ">";
                if (!line.toLowerCase().includes(closing)) htmlEnd = closing;
                excluded.add(n);
                continue;
            }
            // Indented code cannot establish a fence/comment/math context.
            if (/^(?: {4}|\t)/.test(line)) continue;
        }
        if (commentEnd || math || ticks) excluded.add(n);
        const tokens = /<!--|-->|%%|\$\$|\x60+/g;
        for (const token of line.matchAll(tokens)) {
            let p = token.index;
            while (p > 0 && line[p - 1] === "\\") p--;
            if ((token.index - p) % 2 && !ticks && !commentEnd) continue;
            const marker = token[0];
            if (commentEnd) {
                if (marker === commentEnd) commentEnd = "";
            } else if (ticks) {
                if (marker === ticks) ticks = "";
            } else if (math) {
                if (marker === "$$") math = false;
            } else if (marker === "<!--" || marker === "%%") {
                commentEnd = marker === "%%" ? "%%" : "-->";
            } else if (marker === "$$") math = true;
            else if (marker.startsWith("\x60")) ticks = marker;
            excluded.add(n);
        }
    }
    return excluded;
}

function findBracketMath(text) {
    const lines = text.split(/\r?\n/);
    const excluded = protectedLines(lines);
    // Declared Markdown shortcut/reference links take priority over bare brackets.
    const labels = new Set();
    for (let n = 0; n < lines.length; n++) {
        if (excluded.has(n)) continue;
        const label = /^ {0,3}\[([^\]]+)\]:/.exec(lines[n]);
        if (label) labels.add(label[1].trim().toLowerCase());
    }
    const spans = [];
    let offset = 0, pending = null;
    for (let n = 0; n < lines.length; n++) {
        const line = lines[n];
        const start = offset;
        offset += line.length + (text[offset + line.length] === "\r" ? 2 : 1);
        if (!line.trim() || excluded.has(n)) {
            pending = null;
            continue;
        }
        const open = /^( {0,3})(\\?\[)(?!\[)/.exec(line);
        if (open) {
            const from = start + open[1].length;
            pending = { from, body: from + open[2].length, explicit: open[2].length === 2 };
        }
        if (!pending) continue;
        const close = (pending.explicit ? /\\\][ \t]*$/ : /(?<!\\)\][ \t]*$/).exec(line);
        if (!close) continue;
        const end = start + close.index;
        const tex = text.slice(pending.body, end).trim();
        if (looksMathematical(tex, pending.explicit) && (pending.explicit || (balancedBrackets(tex) && !labels.has(tex.toLowerCase())))) {
            spans.push({from: pending.from, to: end + (pending.explicit ? 2 : 1), tex});
        }
        pending = null;
    }
    return spans;
}

