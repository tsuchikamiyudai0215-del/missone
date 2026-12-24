# 開発ルール

4日間でチーム開発を進めるためのルールです。全員がこのルールで作業します。
変えたいときは、チームで相談してから変えます。

## 0. 必ず守ること(レギュレーション)

このリポジトリは **Public(誰でも見られる)** です。

- **運営との関わりが分かる情報を書かない**
  - 会社名・インターン名・メンターの名前などを、コード・コミットメッセージ・PR・README に書かない
- **運営から提供された画像・アイコンはコミットしない**
  - 提供画像はローカルで使うのは OK だが、**再配布は禁止**。Public リポジトリに入れると再配布になる
  - 提供画像は `public/provided/` フォルダに置く(このフォルダは `.gitignore` で Git に上がらない設定済み)
  - 提供された URL を直接参照するのも OK
  - そのため、各自のパソコンで `public/provided/` に画像を置く必要がある
- **その他の画像は、提供元の利用規約を確認してから使う**(自作の画像は OK)
- **パスワード・API キー・トークンはコミットしない**
  - 秘密の値は `.env` に書く(`.env` は Git に上がらない設定済み)
  - 新しい設定項目を足したら、`.env.example` に**名前だけ**追記する
  - 間違えてコミットしたら、すぐにチームに報告して、そのキーを無効にする

## 1. 作業の流れ

ブランチは「main → ステップ → 個人」の3段にする。

```
main          … 完成したステップだけが入る(常に動く状態)
 └─ step1     … そのステップの全員分をまとめる
     ├─ 個人ブランチ(例: yudai)
     ├─ 個人ブランチ
     └─ ...
```

1. **作業を始める前に最新にする**:自分のブランチに、今のステップのブランチ(例: `step1`)を取り込む
   - VS Code:ソース管理の「…」→「ブランチ」→「ブランチをマージ」→ `origin/step1`
2. **自分の担当の部品を作り、コミットして push する**
3. **ステップのブランチに向けて PR を作る**
   - PR の画面で **base を `step1` にする**(初期値は `main` なので注意)
   - 確実なのは URL から作る方法:`https://github.com/<リポジトリ>/compare/step1...自分のブランチ`
4. **マージする**:レビューは任意。急ぎでなければ、誰かに一言見てもらう
5. **マージしたらチームに知らせる**。他の人は `step1` を自分のブランチに取り込む
6. **全員分がそろったら**:`step1` → `main` の PR を作ってマージする
7. **次のステップ**:`main` から `step2` を作り、個人ブランチに `step2` を取り込んで始める

`main` は保護されていて、直接 push できません。必ず PR 経由でマージします。

## 2. ブランチ

- `main` は**常に動く状態**に保つ。`main` に向けて個人ブランチの PR を出さない
- ステップのブランチ名は `step1`, `step2`, ...
- 個人ブランチの名前は自分の名前(英語)
- ステップと関係ない作業(ドキュメントの修正など)は、`docs/readme` のように内容が分かる名前にする

## 3. コミットメッセージ

`種類: 内容` の形で、内容は日本語で OK。

| 種類 | 使うとき | 例 |
|---|---|---|
| `feat` | 機能を追加した | `feat: 送金画面を追加` |
| `fix` | バグを直した | `fix: 残高がマイナスになるバグを修正` |
| `docs` | ドキュメントだけ変えた | `docs: README に担当を追記` |
| `style` | 見た目・整形だけ変えた | `style: インデントを修正` |
| `refactor` | 動きは変えずにコードを整理した | `refactor: 送金処理を関数に分割` |
| `chore` | 設定やライブラリの更新 | `chore: tailwind を追加` |

## 4. Pull Request

- 1 つの PR では 1 つのことだけをする(大きくしすぎない)
- 本文に「何をしたか」を書く。画面を変えたときはスクリーンショットを貼る

## 5. ぶつからないために(部品ごとに分担する)

- **1人1部品を担当し、自分の部品ファイルだけを触る**。担当は README の表に書く
- 部品は `src/components/部品名.jsx` に作る。名前は大文字で始める(例: `AmountInput.jsx`)
- 部品の見た目は、同じ名前の CSS ファイル(例: `AmountInput.css`)に書き、部品の中で import する
  - クラス名は部品名で始める(例: `.amount-input`, `.amount-input-label`)。他の部品とぶつからないようにするため
- 画面(`src/screens/`)は部品を並べるだけにする。部品を置く 1 行だけを追加する
- 書き方は `BalanceCard.jsx` / `BalanceCard.css` をお手本にする
- サーバーも**機能ごとのフォルダー**(`server/requests/` など)に分けてある。`api.js` に受付、`data.js` に DB の読み書き(SQL)を書く
- 残高を変えるのは `server/transfers/data.js` の `recordTransfer` だけ。請求や割り勘の支払いも、これを呼ぶ
- 全員で使うもの(⚠️ 共通と書いてあるファイル、ユーザーデータの形)を変えるときは、先にチームに伝える
- コンフリクトが起きたら、一人で悩まずにチームで相談する

## 6. 見た目のルール(HTML・CSS)

4人がバラバラに作っても、1つのアプリに見えるようにするためのルール。

### 色・余白・角の丸みは共通の変数を使う

`src/style.css` の `:root` に用意した変数を使う。色のコード(`#1971c2` など)を部品の CSS に直接書かない。

```css
.balance-card {
  padding: var(--space);
  border-radius: var(--radius);
  background: var(--color-bg-card);
}
```

| 変数 | 用途 |
|---|---|
| `--color-main` | ボタンなど、押せるもの・目立たせたいもの |
| `--color-text` / `--color-sub-text` | 普通の文字 / 補足の文字(ラベルなど) |
| `--color-bg` / `--color-bg-card` | 画面の背景 / カードの背景 |
| `--color-border` | 枠線 |
| `--color-error` | エラーメッセージ |
| `--space-s` / `--space` / `--space-l` | 余白(小 8px・中 16px・大 24px) |
| `--radius` | 角の丸み |
| `--font-s` / `--font-m` / `--font-l` / `--font-xl` | 文字の大きさ(12・14・16・28px) |

足りない色や値が欲しくなったら、チームに伝えてから `:root` に追加する。

### 使うタグ

| 用途 | 使うタグ | 使わないもの |
|---|---|---|
| 押せるもの(画面の移動、送金など) | `<button type="button">` | `<div onClick>` |
| 部品のまとまり | `<section>` | なんでも `<div>` |
| 見出し | 画面のタイトルは `<h1>`、部品の見出しは `<h2>` | 文字を大きくしただけの `<p>` |
| 金額の入力 | `<label>` と `<input type="number" min="0">` | ラベルのない入力欄 |
| 画像 | `<img src="..." alt="山田 太郎のアイコン">` | `alt` のない画像 |

### 書き方

- `style={{ ... }}` で直接スタイルを書かない。部品の CSS ファイルに書く
- 部品の一番外側は 1 つのタグで囲み、クラス名は部品名にする(例: `<section className="balance-card">`)
- 画面に出す文字は日本語、ファイル名・クラス名・変数名は英語
- PR を出す前に、Chrome のスマホ表示(幅 375px くらい)ではみ出していないか確認する

## 7. 部品をつなぐルール(データと操作の受け渡し)

### データは「画面が持って、部品に渡す」

```
画面(screens/)    … データを取ってくる・状態(state)を持つ
    │ props で渡す ↓        ↑ onXxx で知らせる
部品(components/) … 受け取って表示するだけ。押されたら画面に知らせる
```

- `useUsers()` でデータを取るのは**画面だけ**。部品は props で受け取る
- 部品どうしは直接やり取りしない。必ず画面を経由する
- 例外:画面の移動だけをするボタンは、部品の中で `useNavigate()` を使ってよい

```jsx
// 画面(Transfer.jsx)
const [amount, setAmount] = useState('');

<TransferLimit balance={currentUser.balance} />
<AmountInput value={amount} onChange={setAmount} error={error} />
<TransferButton disabled={!canTransfer} onClick={handleTransfer} />
```

```jsx
// 部品(AmountInput.jsx)… 受け取ったものを表示し、入力されたら onChange を呼ぶだけ
export default function AmountInput({ value, onChange, error }) {
  return (
    <section className="amount-input">
      <label>
        送金金額
        <input type="number" min="0" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
      {error && <p className="amount-input-error">{error}</p>}
    </section>
  );
}
```

### props の名前

| 種類 | 名前の付け方 | 例 |
|---|---|---|
| 表示するデータ | 名詞 | `user`, `amount`, `balance` |
| 何かが起きたときに呼ぶ関数 | `on` + 動詞 | `onChange`, `onClick`, `onSelect` |
| 押せない状態 | `disabled` | `disabled={true}` |
| エラーの文字 | `error` | `error="残高が足りません"` |

### データを変えるのは store の関数だけ

- 残高を増減するときは、`src/store/UsersContext.jsx` に用意した関数(例: `transfer(toUserId, amount)`)を使う
- 部品や画面で `user.balance = ...` のように直接書き換えない(画面が更新されなくなる)

### 金額のチェックは共通の関数で

- 金額のチェック(1 円以上・残高以下の整数か)は `src/utils.js` の `validateAmount()` にまとめる
- 入力欄の値は文字列なので、数値への変換もこの関数の中で行う。各自がバラバラに書かない

### 画面の移動とデータの受け渡し

- URL は `App.jsx` に書いてあるものだけを使う
- 次の画面に渡すのは **ID だけ**(例: `/transfer/u2`)。ユーザのデータは、移動先の画面で `getUserById()` を使って取り直す
- 送金結果のような一時的な情報は `navigate('/complete', { state: { ... } })` で渡す

### 作り始める前に「部品の名前と props」を決める

分担する前に、チームで次のような表を作って合意する(Miro や PR の本文に書く)。
決めておけば、他の人の部品が未完成でも、自分の部品だけを先に作れる。

| 部品 | 受け取る props | 担当 |
|---|---|---|
| `RecipientHeader` | `user` | |
| `TransferLimit` | `balance` | |
| `AmountInput` | `value`, `onChange`, `error` | |
| `TransferButton` | `disabled`, `onClick` | |

### データの形を先に決める

新しいデータ(送金履歴・請求など)を増やすときは、項目名を先にチームで決めて `server/db.js` のテーブルに足す。

| データ | 項目の例 |
|---|---|
| ユーザー `users`(DB) | **`accountNumber`(主キー)**, `name`, `kana`, `balance`, `bankCode`, `branchName`, `branchCode`, `depositType`, `icon` |
| 銀行 `banks`(DB) | **`bankCode`(主キー)**, `name`(ユーザの一覧には `bankName` として付く) |
| 取引情報 `transfers`(DB) | **`transferId`(主キー)**, `requestId`(二重送金を防ぐ受付番号), `amount`, `createdAt`, `fromAccountNumber`, `toAccountNumber`, `message` |
| 請求(ステップ7〜9で検討) | `id`, `requesterId`, `amount`, `message`, `createdAt`, `paidUserIds` |

## 8. 役割と進め方

- 課題はステップ1〜12。**全部終わらなくてよい**。楽しめるか・経験を積みたいかを基準に進める
- 一気に複数ステップを進めても、UI だけ先に作って機能を後から足してもよい
- 毎ステップ、**1人がタイムキーパー**を担当する
- **チェックポイント**:ステップ6・8の後に、メンターへ実装を説明する。自分の担当以外の部分も理解できるよう、チーム内で共有する
- 詰まったら模範解答を見てよいが、まずは試行錯誤する

## 9. 最終発表の準備

発表は 5分 + 質疑 3分で、次の5項目を話します。

1. チーム名の由来
2. システム構成
3. アプリのデモ(画面共有)
4. 工夫した点
5. 苦労した点

**1・2・4・5 は、開発しながら Miro にメモしておく。**

## 10. 使ってよいもの

- CSS フレームワーク(Tailwind など)、Redux Toolkit などのライブラリ
- ChatGPT などの AI サービス
- ネイティブアプリでなく、スマホ風の Web アプリで作ってよい
  - Chrome のデベロッパーツールで、スマホ表示に切り替えて確認する

## 11. 送金アプリとして気をつけること

- 扱う「お金」はアプリ内の仮のポイント。実際のお金は扱わない
- 金額は整数(円単位)で扱う。小数(`0.1 + 0.2` など)は使わない
- 送金の前に「残高が足りるか」「金額が 0 より大きいか」を必ずチェックする
- データの保存(DB)は必須ではない。最初は画面側のデータだけで作り、ステップ9で DB を入れるときに、残高の計算をサーバー側に移すか検討する

## 12. 環境を揃える

- Node.js のバージョンは `.nvmrc` に合わせる
- エディタは VS Code 推奨。インデントなどは `.editorconfig` に従う
- ライブラリを追加したら、`package.json` と `package-lock.json` を両方コミットする
