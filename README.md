# 方括号公式

把 ChatGPT 等网页里的 LaTeX 公式粘贴到 Obsidian 后，如果看见原样显示的 `\boxed`、`\frac` 或下划线，可以用这个插件在实时预览和阅读视图中排版公式。插件使用 Obsidian 自带的 MathJax，笔记里保留原来的方括号。

## 用法

把下面任意一段粘贴到笔记中。在实时预览中把光标移出公式，即可看到排版效果；点击公式可继续编辑。

```markdown
[ \boxed{ x = \frac{a}{b} } ]

\[
E = mc^2
\]
```

公式需独占一行，或在同一段中跨多行。裸方括号 `[ ... ]` 需要包含可识别的 LaTeX 写法，例如 `\frac{1}{2}`。只有普通字符的等式可使用显式定界符，如 `\[ x=1 \]`。行内公式沿用 Obsidian 的 `$...$`。插件会跳过代码块、常见 Markdown 链接和已有的 `$$` 公式。

## 安装

1. 下载本仓库根目录的 `main.js`、`manifest.json` 和 `styles.css`。也可以使用 GitHub 的 **Code → Download ZIP**，解压后取出这三个文件。
2. 在需要使用插件的笔记库中，新建 `.obsidian/plugins/local-bracket-math/`，将三个文件直接放入该目录。
3. 打开 **设置 → 第三方插件**，刷新已安装插件列表并启用 **方括号公式**。

插件按笔记库启用。需要停用时，关闭同一处的开关即可。

## 开发

从仓库根目录运行以下命令。构建和测试只需要 Node.js 18 或更高版本。

```sh
node scripts/build.cjs
node --test test/bracket-math.test.cjs
```

`src/bracket-math.js` 负责定位公式，`src/reading-view.js` 和 `src/editor.js` 分别负责阅读视图和实时预览。构建脚本将三段源码按顺序写入根目录的 `main.js`，Obsidian 在加载插件时提供 MathJax 和 CodeMirror。
