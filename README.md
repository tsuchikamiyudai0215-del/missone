# missone

手軽に送金できるスマホ向け送金アプリ(JavaScript)

> 扱う「お金」はアプリ内の仮のポイントです。実際のお金は扱いません。

## できること

| 画面 | URL | 内容 |
|---|---|---|
| ホーム | `/` | アイコン・名前・支店名・口座番号・利用可能残高(受け取り待ちの送金リンクの分を引いた金額)を表示する |
| 送金宛先一覧 | `/recipients` | 自分以外のユーザを表示し、送金相手を選ぶ |
| 送金 | `/transfer/u2` など | 利用可能残高を確認し、金額とメッセージ(任意・100文字まで)を入力して送金する |
| 送金完了 | `/complete` | 送金が終わったことを表示する |
| 請求作成 | `/request` | 金額・メッセージを登録する |
| 請求リンク | `/request/:requestId` | 登録した請求の共有リンクを表示・コピーする |
| 支払い | `/pay/:requestId` | 請求IDから内容を取得し、支払う |
| 支払い完了 | `/pay/:requestId/complete` | DBの支払い結果を確認する |
| 請求履歴・支払い状況 | `/request-history`、`/request-status/:requestId` | 自分の請求一覧・詳細を表示する |
| 割り勘作成 | `/split` | 名前・合計金額・人数から1人分を計算し、リンクを1つ作る |
| 割り勘リンク | `/split/:splitId` | 作った人にはリンクを、他の人には1人分の支払い画面を表示する |
| 割り勘の状況 | `/split/:splitId/status` | 誰が払ったかと、あと何人かを表示する(作った人だけ) |
| 設定 | `/settings` | ホーム右上の歯車から開く。アイコン・顔と指紋・パスワード・ログアウト(パスワードの変更と、アイコンに写真を追加するボタンは、今は画面だけ) |
| かざして送金 | `/tap` | 「送金」の中で選ぶ。金額を決めて、相手の窓に近づけて送る |

### 金額の上限

- 送金・URLで送金・かざして送金・請求は、1回1,000,000円まで。割り勘は合計で1,000,000円まで(`src/utils.js` の `MAX_AMOUNT`)

### かざして送金のルール

- 送る人は「送金する」→「かざして送る」で金額を決め、相手の窓に横から近づける
- 受け取る人は、ログインしてアプリを開いているだけでよい(どの画面でもよいが、隠れている窓では受け取れない)
- お金が動くのは、相手が「受け取る」を押したときだけ。「受け取らない」は閉じるだけで、何も起きない
- タブではなく**別々のウィンドウ**で、別の人としてログインして使う
- 本物の NFC ではなく、同じパソコンの窓の位置で近さを見るデモ。スマホ2台のときは「相手の画面に知らせる」を使う

### 割り勘のルール

- 1つのリンクに「人数 − 1」人分の枠がある(作った人の分は除く)。全員が払うと、自動で締め切る
- 1人分は端数を切り捨て、余りは作った人が持つ
- 同じ人は1回だけ払える。作った人は払えない
- 72時間を過ぎると、残りの枠は払えなくなる
- 誰が払うかは決めないので、まだ払っていない人の名前は分からない(「あと1人」と表示する)

### 送金のルール

- 金額は 1 円以上の整数で、残高以下
- 自分には送金できない
- 金額が空のとき・正しくないときは、送金ボタンを押せない
- 同じ送金の依頼が 2 回届いても、1 回だけ処理する(受付番号で見分ける)
- 請求は1件につき1回だけ支払える。自分の請求には支払えない。

### 受け取りの知らせ

- 送金・請求の支払い・割り勘の支払いが届くと、どの画面でも上に知らせが出る。押すと取引履歴を開く
- アプリを閉じている間に届いた分は、次にログインしたときにまとめて知らせる(どこまで知らせたかは、ブラウザが覚えている)
- 送金リンクとかざして送金は、自分で「受け取る」を押すので知らせない

### これから作るもの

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
2. 配布された画像があれば `public/provided/` に置く(Git には上がりません)。設定で選ぶアイコンは `public/icons/` に入っているので、置かなくても使える
3. `.env.example` をコピーして `.env` を作る(今は不要。必要になったら)
4. 依存ライブラリを入れる(最初の 1 回と、`package.json` が変わったとき)

```
npm install
```

5. 画面とサーバーを起動して(1つのコマンドで両方動く)、表示された URL(http://localhost:5173)をブラウザで開く

```
npm run dev
```

保存するたびに画面が自動で更新されます。止めるときはターミナルで `Ctrl + C`。
パソコンで開くと、スマホの枠と時計の帯が付きます(`src/components/PhoneFrame.jsx`)。本物のスマホで開いたときは付きません。

### ログイン

最初にログイン画面が出ます。口座番号(7桁)とパスワード(数字4桁)を入れます。確認用のものは `server/seed.js` の `seedPasswords` にあります。

- ログインは **窓(タブ)ごと**。窓を 2 つ並べて別々の人でログインすると、送金が相手に届く様子を確認できる
- 再読み込みしても残り、窓を閉じるか「ログアウト」を押すと終わる
- ログインせずに請求リンクを開くと、ログインした後に支払い画面へ進む
- 送金や支払いをするのは、サーバーが合鍵から判断した本人。画面から他人の口座番号を送っても断る
- 他の人の残高は、サーバーが返さない
- パスワードを 5 回続けて間違えると、1 分間ログインできない(顔・指紋の設定で入れる分も合わせて数える)

#### 顔・指紋でのログイン(Windows Hello など)

1. 口座番号とパスワードでログインし、ホーム右上の歯車(設定)の「顔・指紋の登録と解除」で「登録する」を押す
2. 次からは、ログイン画面の「顔・指紋でログイン」だけで入れる
3. 登録し直すときは同じ場所の「変更する」、やめるときは「解除する」を押す。Windows に残ったパスキーは、Windows の設定から消せる(残っていてもログインはできない)

- 登録・変更・解除の前に、今のパスワードを入力する(サーバーが確かめる)。登録は1人1つで、変更すると前の登録は使えなくなる
- 登録したパソコンの Chrome で、`http://localhost:5173` を開いたときだけ使える。使えないパソコンでは登録ボタンが出ない
- 顔や指紋のデータは、アプリにもサーバーにも届かない。保存するのは、確認用の公開鍵だけ

サーバーの `/api` を呼ぶときは、`fetch` ではなく `src/store/session.js` の `apiFetch` を使います。

### データを最初に戻す

残高と送金履歴を最初のダミーデータに戻すとき:

```
npm run db:reset
```

### 送金の履歴と請求を大量に増やす

今のデータを消さずに、送金履歴・請求のダミーデータを足すとき(最初に戻すのは `npm run db:reset`):

```
npm run db:demo
```

### お金の決まりを自動で確かめる

送金・請求・送金リンク・割り勘・知らせのテスト23個(`server/db.test.js`)を動かすとき。専用の台帳を使うので、今の残高と履歴は変わらない:

```
npm test
```

## 技術

| 役割 | 技術 |
|---|---|
| 画面(フロント) | JavaScript + [React](https://react.dev/) + [React Router](https://reactrouter.com/) + [Vite](https://vite.dev/) |
| サーバー(バック) | Node.js + [Express](https://expressjs.com/) |
| DB | SQLite(Node.js に付属。別にインストールしなくてよい) |

```
画面(React)  ──/api──▶  サーバー(Express)  ──▶  DB(SQLite)
 5173 番                    3000 番                 server/data.db
```

- 画面を開いたとき・画面を移るたび・2 秒ごとに、サーバーから最新の残高を取る
- データは各自のパソコンの中(`server/data.db`)にあり、メンバー同士では共有されない。Git にも上がらない

### 送金の流れ

1. 画面で金額をチェックする
2. 受付番号を付けて、サーバーに送金を依頼する。返事が来なければ、同じ番号で 2 回まで送り直す
3. サーバーが、受付番号・相手・最新の残高をもう一度チェックする
4. 「自分の残高を減らす」「相手の残高を増やす」「履歴を残す」を 1 セットで行う(途中で失敗したら全部取り消す)
5. 新しい残高を画面に返し、送金完了画面へ移動する

### 請求リンクの期限

| 発行からの時間 | 未払いのとき |
|---|---|
| 48 時間 | 請求した人への通知(`reminder`)が 1 回だけ出る |
| 72 時間 | リンクが無効になり(`/pay/番号/expired` の画面へ移動)、支払いを断る。請求した人への通知(`expired`)が 1 回だけ出る。再発行できる |

- 期限は保存せず、作成日時からそのつど計算する。支払いの直前にもサーバーで確かめる
- 短い時間で確認するときは、`.env` に `REQUEST_HOUR_MS=1000` と書いて起動し直す(48 秒で通知、72 秒で無効)

画面からは `src/store/paymentRequests.js` の関数を使う。

| 関数 | できること |
|---|---|
| `getPaymentRequest(番号)` | 請求 1 件。`isExpired`(期限切れ)、`isReminderDue`(48 時間経過)、`expiresAt`(期限)、`expiresInMs`(残りミリ秒)、`reissuedAs`(再発行先の番号。なければ null)が付く |
| `getRequestNotices(自分の口座番号)` | まだ見ていない通知の一覧。`{ kind, paymentRequestId, amount, message }` |
| `markNoticeSeen(通知, 自分の口座番号)` | 通知を見たことにする。次からは出ない |
| `reissuePaymentRequest(番号, 自分の口座番号)` | 期限切れの請求を作り直し、新しい請求を返す |
| `getShareText(請求)` | コピー用の文(誰から・いくら・期限・リンク) |

### API

| 依頼 | 内容 |
|---|---|
| `POST /api/login` | `accountNumber`, `password` を確かめて `{ token }` を返す。下の依頼には `Authorization: Bearer token` を付ける |
| `POST /api/logout` | 合鍵を使えなくする |
| `GET /api/users` | ユーザの一覧を返す。残高などは自分の分だけ |
| `GET /api/friends` | 自分が登録している友達の一覧を `{ friends }` で返す |
| `POST /api/transfers` | 送金する。`requestId`(受付番号), `fromAccountNumber`, `toAccountNumber`, `amount`, `message`(任意)を送る。成功すると、送金後のユーザの一覧を返す |
| `POST /api/payment-requests` | `amount`, `message`, `requesterAccountNumber` から請求を作り、`{ paymentRequest }` を返す |
| `GET /api/payment-requests/:paymentRequestId` | 請求IDから `{ paymentRequest }` を返す |
| `GET /api/payment-requests` | 自分が作った請求の一覧を `{ paymentRequests }` で返す。再発行済みの古い請求は含めず、`reissueCount` に回数を付ける。古い請求は、詳細の `previousRequests` で見られる |
| `POST /api/payment-requests/:paymentRequestId/pay` | `payerAccountNumber` を受け取り、DB上の金額と残高で検証する。残高・取引・請求状態を一括更新し `{ paymentRequest }` を返す。同一支払者の再送は更新せず既存の結果を返す。72時間を過ぎた請求は 410 で断る |
| `POST /api/payment-requests/:paymentRequestId/reissue` | `requesterAccountNumber` を受け取り、期限切れの請求を作り直して新しい `{ paymentRequest }` を返す |
| `POST /api/tap` ほか | かざして送金。窓の位置を伝えて相手とつながる(DB には残さない。くわしくは `server/tap.js`) |
| `GET /api/splits` | 自分が作った割り勘の一覧を `{ splits }` で返す |
| `POST /api/splits` | `name`, `totalAmount`, `peopleCount`(作る人を含む)から割り勘を作り、`{ split }` を返す |
| `GET /api/splits/:splitId` | `{ split }` を返す。`status` は `open` / `full`(全員支払い済み) / `expired`。払った人の一覧 `payments` は作った人にだけ返す |
| `POST /api/splits/:splitId/pay` | 1人分を払う。同じ人の再送は更新せず既存の結果を返す。満員は 409、期限切れは 410 で断る |
| `GET /api/request-notices?requesterAccountNumber=番号` | 請求した人がまだ見ていない通知を `{ notices }` で返す |
| `POST /api/request-notices/:paymentRequestId/seen` | `requesterAccountNumber` と `kind`(`reminder` / `expired`)を受け取り、通知を見たことにする |

請求の結合テストは、窓を2つ開いて別々の人でログインし、片方で作った請求リンクをもう片方の窓で開いて支払う。最初の窓の請求状況で、支払い済みになったことを確認する。ローカルの開発用DBを使うため、別PCには共有リンクだけではデータが届かない。

### データベース

| 表 | 主キー | その他の項目 |
|---|---|---|
| ユーザー `users` | 口座番号 | 名前・フリガナ・残高・銀行コード・支店名・支店番号・預金方式・アイコン |
| 友達 `friends` | 自分と友達の口座番号の組 | 1行が「自分 → 友達」の登録1つ。片方だけの登録もできる |
| 取引情報 `transfers` | 送金 ID | 受付番号・金額・日時・送金元・送金先・メッセージ |
| 銀行 `banks` | 銀行コード | 銀行名 |
| 請求情報 `paymentRequests` | 請求 ID | 請求金額・メッセージ・請求者の口座番号・請求作成日時・支払者の口座番号・対応する送金取引 ID・支払い日時・再発行先請求 ID |
| 割り勘 `splits` | 割り勘 ID | 名前・合計金額・人数・1人分の金額・作った人の口座番号・作成日時 |
| 割り勘の支払い `splitPayments` | 割り勘 ID と払った人の口座番号の組 | 対応する送金取引 ID・支払い日時。1行が埋まった枠1つ |

人・友達・残高・銀行を変えるときは `server/seed.js` を直す。**名前や番号は、必ず架空のものにする。**

## フォルダの構成

```
missone/
├── index.html                 … 土台の HTML(基本触らない)
├── vite.config.js             … Vite の設定(基本触らない)
├── public/provided/           … 提供画像の置き場(Git に上がらない)
├── public/icons/              … 設定で選べるアイコン(このアプリ用に作ったもの)
├── server/                    … サーバー(バック)                    ⚠️ 共通
│   ├── index.js                   入り口。機能ごとの受付につなぐ
│   ├── db.js                      DB を開く・表を作る
│   ├── users/                     人・残高・フレンド・銀行・アイコン(どのフォルダーも api.js が受付、data.js が DB の読み書き)
│   ├── transfers/                 送金。残高を変えるのはここだけ
│   ├── requests/                  請求と、請求の知らせ
│   ├── transferLinks/             送金リンク
│   ├── splits/                    割り勘
│   ├── history/                   取引履歴と、お金が届いた知らせ
│   ├── tap.js                     かざして送金
│   ├── auth.js、passkeys.js       ログイン、顔・指紋
│   ├── db.test.js                 自動テスト
│   ├── seed.js                    ダミーデータ
│   └── reset.js                   ダミーデータに戻す
└── src/                       … 画面(フロント)
    ├── main.jsx                   入り口(基本触らない)
    ├── App.jsx                    URL と画面の対応                    ⚠️ 共通
    ├── store/UsersContext.jsx     データの置き場・サーバーとの通信    ⚠️ 共通
    ├── utils.js                   金額の表示とチェック(サーバーも使う) ⚠️ 共通
    ├── style.css                  共通の色・余白・文字の大きさ        ⚠️ 共通
    ├── data/users.js              u1 などの ID と口座番号の対応。名前や残高の表示には使わない
    ├── screens/                   画面。部品を並べ、入力中の値を持つ
    └── components/                部品。見た目を担当する
```

| 画面(`screens/`) | 使っている部品(`components/`) |
|---|---|
| `Home.jsx` | `UserIcon` `UserName` `AccountNumber` `BalanceCard` `RecipientNavigationButton` |
| `Recipients.jsx` | `RecipientList` |
| `Transfer.jsx` | `RecipientHeader` `TransferLimit` `AmountInput` `MessageInput` `TransferButton` `TransferErrorDialog` |
| `Complete.jsx` | なし |

- **部品は 1 人 1 つずつ担当する。** 書き方は `BalanceCard.jsx` / `BalanceCard.css` をお手本にする
- **⚠️ 共通のファイルを変えるときは、先にチームに伝える**
- 画面の移動は `useNavigate()`、データの取得と送金は `useUsers()` を使う

## 開発ルール

チームで開発するときのルールは [CONTRIBUTING.md](CONTRIBUTING.md) にまとめています。**作業を始める前に必ず読んでください。**

## メンバーと担当

| 名前 | 担当 |
|---|---|
| (記入) | (記入) |
