// Locate a source formula after Markdown has removed escapes or emphasis marks.
// Only the original source is sent to MathJax.
function readingSignature(text) {
    return text.replace(/[\s\\_*~]/g, "");
}

function indexReadingParagraph(paragraph) {
    const points = [];
    const characters = [];
    function visit(node) {
        if (node.nodeType === 3) {
            for (let i = 0; i < node.length; i++) {
                const ch = node.data[i];
                if (readingSignature(ch)) {
                    characters.push(ch);
                    points.push({ node, offset: i });
                }
            }
        } else if (node.nodeType === 1) {
            if (node.matches("a, code, pre, img, svg, mjx-container, .math, .bracket-math-reading, .internal-embed")) {
                characters.push("\u0000");
                points.push(null);
                return;
            }
            for (const child of node.childNodes) visit(child);
        }
    }
    visit(paragraph);
    return { signature: characters.join(""), points };
}

function registerReadingView(plugin) {
    let cachedText;
    let lineOffsets;
    let formulas;

    function formulasFor(section) {
        if (cachedText !== section.text) {
            cachedText = section.text;
            lineOffsets = [0];
            for (const match of cachedText.matchAll(/\r\n|[\r\n]/g)) {
                lineOffsets.push(match.index + match[0].length);
            }
            formulas = findBracketMath(cachedText);
        }
        const start = lineOffsets[section.lineStart] ?? 0;
        const end = lineOffsets[section.lineEnd + 1] ?? cachedText.length;
        return formulas.filter(formula => formula.from >= start && formula.to <= end);
    }

    plugin.registerMarkdownPostProcessor((element, context) => {
        const paragraphs = element.matches("p") ? [element] : element.querySelectorAll("p");
        let changed = false;
        for (const p of paragraphs) {
            if (!p.textContent.includes("[") || p.closest("pre, code, .math")) continue;
            const section = context.getSectionInfo(p);
            if (!section) continue;
            const candidates = formulasFor(section);
            if (!candidates.length) continue;
            const { signature, points } = indexReadingParagraph(p);
            const edits = [];
            let cursor = 0;
            for (const formula of candidates) {
                const needle = "[" + readingSignature(formula.tex) + "]";
                const index = signature.indexOf(needle, cursor);
                if (index < 0) continue;
                const first = points[index];
                const last = points[index + needle.length - 1];
                const range = p.ownerDocument.createRange();
                const start = first.node.data[first.offset - 1] === "\\" ? first.offset - 1 : first.offset;
                range.setStart(first.node, start);
                range.setEnd(last.node, last.offset + 1);
                edits.push({ range, tex: formula.tex });
                cursor = index + needle.length;
            }
            for (const { range, tex } of edits.reverse()) {
                const math = renderMath(tex, true);
                math.classList.add("bracket-math-reading");
                range.deleteContents();
                range.insertNode(math);
                changed = true;
            }
        }
        if (changed) finishRenderMath();
    });
}
