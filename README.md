# missone

手軽に送金できるスマホ向け送金アプリ(JavaScript)

> 扱う「お金」はアプリ内の仮のポイントです。実際のお金は扱いません。

## 主な機能(予定)

- ホーム画面にユーザ情報(アイコン・口座番号・名前・残高)を表示
- 送金(宛先を選んで金額を入力し、メッセージも添付できる)
- 請求リンクの作成と、請求に対する支払い
- 請求状況の確認

## 必要なもの

- [Node.js](https://nodejs.org/) v24(`.nvmrc` に書いてあるバージョン)
- [VS Code](https://code.visualstudio.com/)
- [GitHub Desktop](https://desktop.github.com/) または Git

バージョンの確認:

```
node -v
```

## はじめかた

1. このリポジトリを Clone する
2. 配布された画像があれば `public/provided/` に置く(Git には上がりません)
3. `.env.example` をコピーして `.env` を作る(必要になったら)
4. 依存ライブラリを入れる(最初の 1 回と、`package.json` が変わったとき)

```
npm install
```

5. 画面とサーバーを起動して(1つのコマンドで両方動く)、表示された URL(http://localhost:5173)をブラウザで開く

```
npm run dev
```

保存するたびに画面が自動で更新されます。止めるときはターミナルで `Ctrl + C`。
スマホ表示で確認するときは、Chrome のデベロッパーツールでスマホ表示に切り替えます。

## 技術・構成

| 役割 | 技術 |
|---|---|
| 画面(フロント) | JavaScript + [React](https://react.dev/) + [React Router](https://reactrouter.com/) + [Vite](https://vite.dev/) |
| サーバー(バック) | Node.js + [Express](https://expressjs.com/)(`server/`) |
| DB | SQLite(Node.js に付属。`server/data.db` に保存、Git には上がらない) |

```
missone/
├── index.html                … 土台の HTML(基本触らない)
├── vite.config.js            … Vite の設定(基本触らない)
├── public/provided/          … 提供画像の置き場(Git に上がらない)
├── server/                   … サーバー(バック)               ⚠️ 共通
│   ├── index.js              … API の入り口(/api/users、/api/transfers)
│   ├── db.js                 … データベースの読み書き
│   ├── seed.js               … ダミーデータ
│   └── reset.js              … ダミーデータに戻す
└── src/
    ├── main.jsx              … 入り口(基本触らない)
    ├── App.jsx               … 画面の切り替え(URL と画面の対応)⚠️ 共通
    ├── store/UsersContext.jsx … データの置き場(useUsers)       ⚠️ 共通
    ├── data/users.js         … ユーザの初期データ               ⚠️ 共通
    ├── utils.js              … 便利な関数                       ⚠️ 共通
    ├── style.css             … 全体の見た目                     ⚠️ 共通
    ├── screens/              … 画面。部品を並べるだけ
    │   ├── Home.jsx              ホーム(ステップ1・2)
    │   ├── Recipients.jsx        送金宛先一覧(ステップ3・4)
    │   ├── Transfer.jsx          送金(ステップ4・5・6)
    │   └── Complete.jsx          送金完了(ステップ5)
    └── components/           … 部品。1人1部品を担当する
        ├── UserIcon.jsx          ① ユーザアイコン
        ├── AccountNumber.jsx     ② 口座番号
        ├── UserName.jsx          ③ ユーザ名
        ├── BalanceCard.jsx       ④ 預金残高(お手本)
        ├── BalanceCard.css          ④ の見た目
        └── Todo.jsx              未実装の目印(点線の枠)
```

- **1人1部品を担当し、自分の部品ファイルだけを触る。** やることは各ファイルの `TODO(ステップN)` に書いてある
- 書き方は `BalanceCard.jsx` / `BalanceCard.css` をお手本にする
- **⚠️ 共通のファイルを変えるときは、先にチームに伝える**
- 画面の移動は `useNavigate()`、データの取得は `useUsers()` を使う
- **画面はまだサーバーにつながっていない**(ステップ5でつなぐ)。それまでは、再読み込みすると画面の残高は初期値に戻る
- サーバーのデータは http://localhost:5173/api/users で見られる。最初の状態に戻すときは `npm run db:reset`
- サーバーのデータは各自のパソコンの中にあり、メンバー同士では共有されない

## 開発ルール

チームで開発するときのルールは [CONTRIBUTING.md](CONTRIBUTING.md) にまとめています。**作業を始める前に必ず読んでください。**

## メンバーと担当

| 名前 | 担当 |
|---|---|
| (記入) | (記入) |
