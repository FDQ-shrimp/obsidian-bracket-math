const {Plugin, editorLivePreviewField, renderMath, finishRenderMath, loadMathJax} = require("obsidian");
const {StateField} = require("@codemirror/state");
const {Decoration, EditorView, WidgetType} = require("@codemirror/view");

class FormulaWidget extends WidgetType {
  constructor(tex) {
    super();
    this.tex = tex;
  }

  eq(other) {
    return this.tex === other.tex;
  }

  toDOM(view) {
    const box = view.dom.ownerDocument.createElement("div");
    box.className = "bracket-math-editor";
    box.appendChild(renderMath(this.tex, true));
    void finishRenderMath();
    box.addEventListener("mousedown", event => {
      if (event.button !== 0) return;
      event.preventDefault();
      const pos = view.posAtDOM(box);
      view.dispatch({selection: {anchor: pos}});
      view.focus();
    });
    return box;
  }
}

function makeFormulaState(state, spans) {
  const ranges = [];
  if (state.field(editorLivePreviewField, false)) {
    for (const {from, to, tex} of spans) {
      const editing = state.selection.ranges.some(range => range.from <= to && range.to >= from);
      if (!editing) {
        ranges.push(Decoration.replace({
          widget: new FormulaWidget(tex),
          block: true,
          inclusive: false
        }).range(from, to));
      }
    }
  }
  return {spans, decorations: Decoration.set(ranges)};
}

const formulaField = StateField.define({
  create(state) {
    return makeFormulaState(state, findBracketMath(state.doc.toString()));
  },
  update(previous, tr) {
    const live = tr.state.field(editorLivePreviewField, false);
    if (!tr.docChanged && !tr.selection && live === tr.startState.field(editorLivePreviewField, false)) {
      return previous;
    }
    const spans = tr.docChanged ? findBracketMath(tr.state.doc.toString()) : previous.spans;
    return makeFormulaState(tr.state, spans);
  },
  provide: field => EditorView.decorations.from(field, value => value.decorations)
});

module.exports = class BracketMathPlugin extends Plugin {
  async onload() {
    await loadMathJax();
    registerReadingView(this);
    this.registerEditorExtension(formulaField);
  }
};
