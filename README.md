# marksites

Markdownを、GitHub風のスタンドアロンHTMLへ変換します。生成HTMLはCSSとJavaScriptを内包し、`file://`でも閲覧できます。

## 主な機能

- GitHub風スタイル、見出しアンカー、目次
- ファイルツリー、パンくず、更新順一覧
- 左右サイドバーのドラッグによる幅変更（境界のダブルクリックで既定幅に戻す。幅はURLで次のページへ引き継ぐ）
- Markdown原文、最新版、過去版との差分表示
- コードのハイライト、コピー、折り返し
- 表のコピー、列幅変更、ソート、固定見出し
- ライト／ダークテーマ、日本語／英語UI

## 差分表示

最新版と保持中の過去版を左右で比較します。比較元は「前バージョン」横の一覧から選択できます。

- 削除: 赤
- 追加: 青
- 狭い画面: 横スクロール
- 既定の履歴: 過去10世代

## インストール

Node.js 22.12 以上が必要です（Mermaid 12 の要件に合わせています）。

```sh
npm install
npm run build
```

## ライブラリとして使う

```ts
import { markdownToHtml } from "marksites";

const html = markdownToHtml("# Hello", { title: "My page" });
```

主なオプション:

| オプション | 説明 |
| --- | --- |
| `title` | ページタイトル |
| `modifiedAt` | ISO 8601形式の更新日時 |
| `highlight` | コードハイライトの有効・無効 |
| `tableOfContents` | 目次の有効・無効、タイトル、見出し範囲（既定はレベル1〜6） |
| `documentDiff` | 差分表示の有効・無効（既定は有効） |

```ts
const html = markdownToHtml(markdown, {
  modifiedAt: "2026-07-17T03:00:00.000Z",
  highlight: true,
  tableOfContents: { title: "目次", minDepth: 2, maxDepth: 4 },
});
```

## CLIとして使う

### コマンド

| 操作 | コマンド |
| --- | --- |
| 変換 | `npx marksites [input] [output] [options]` |

入力を省略すると`.`、出力を省略すると`./marksites/`を使用します。

### オプション

| オプション | 説明 | 既定値・制約 |
| --- | --- | --- |
| `--history-limit <count>` | 保持する過去世代数 | `10`、1以上 |
| `--no-diff` | 差分表示を無効化 | 無効 |
| `--no-files` | ディレクトリ変換時のファイルエリアを非表示 | 表示 |
| `--watch` | 変更を監視して再変換 | ディレクトリ入力のみ |
| `--verbose` | 文書ごとの処理結果を表示 | 無効 |

### 実行例

```sh
npx marksites README.md README.html
npx marksites docs public --history-limit 10
npx marksites docs public --watch --verbose
```

ディレクトリ変換では、相対構造と文書間リンクを維持します。`.gitignore`、標準除外ディレクトリ、既存の生成先も探索から除外します。

## Webアプリで公開する

静的ファイル用ディレクトリへ出力します。

```sh
npx marksites docs public/docs
```

```json
{
  "scripts": {
    "build:docs": "marksites docs public/docs",
    "build": "npm run build:docs && next build"
  }
}
```

## 開発

依存パッケージは、未確認の新バージョンを自動取得しないよう`latest`を使用せず、検証済みバージョンを`package.json`と`package-lock.json`へ記録します。更新時はバージョンを明示的に変更し、テストを実行します。

```sh
npm test
```

Markdownの解析には [marked](https://marked.js.org/)、表示スタイルには [github-markdown-css](https://github.com/sindresorhus/github-markdown-css)、コードのシンタックスハイライトには [highlight.js](https://highlightjs.org/) を使用しています。

## Mermaid

言語を `mermaid` としたコードブロックには「図を表示」が追加されます。
初期表示は図で、矢印アイコン付きの「コードを表示」「図を表示」ボタンで切り替えます。
コピーは図の表示中も元のコードを対象とします。テーマ切り替えにも追従します。
構文エラー時はコードと赤字のエラーメッセージを表示します。

`markdownToHtml(markdown, { mermaid: false })` で無効にできます（既定は有効）。
`highlight`とは独立した設定です。Markdown原文・差分ではコードを維持します。
Mermaid 12（`mermaid/dist/mermaid.min.js`）を使い、Mermaidを含むページだけに約5.9 MBの実行コードを内包し、CDNなしで動作します。Mermaid 12の実行にはSafari 17.4以降などES2024対応ブラウザが必要です。
strict設定を使用し、Mermaid 11までの見た目を保つためdagreレイアウトとclassicの描画スタイルを既定にします（図ごとのフロントマター指定が優先されます）。図のクリック操作は無効です。外部画像・追加アイコンパックなどを指定する図はオフライン保証の対象外です。

Mermaidの描画エラーはコードブロックのヘッダー内で右寄せにし、「図を表示」ボタンのすぐ左に赤字で「無効なMermaid構文です」と表示する。英語UIでは「Invalid Mermaid syntax.」と表示し、本文は元のコードに戻す。
