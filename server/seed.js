// ダミーデータ(サーバーを最初に起動したときに DB へ入れる)
//
// 人を増やす・残高を変えるときはここを直して、npm run db:reset を実行する。
// ⚠️ リポジトリは公開されているので、本物の名前・口座番号・銀行コードは書かない。
//
// - 口座番号・銀行コード・支店番号は、先頭の 0 が消えないように文字列で書く
// - balance(残高)は整数(円)で持つ
// - icon は画像のパス(例: '/provided/ファイル名.png')。空なら名前の1文字目を表示する

// 銀行コードと銀行名(どちらも架空)。ここを直すと、サーバーの再起動で DB に反映される
export const seedBanks = [
  { bankCode: '9999', name: 'サンプル銀行' },
  { bankCode: '9998', name: 'テスト銀行' },
];

const BANK_CODE = '9999'; // サンプル銀行
const OTHER_BANK_CODE = '9998'; // テスト銀行

export const seedUsers = [
  {
    accountNumber: '1234567',
    name: '山田 太郎',
    kana: 'ヤマダ タロウ',
    balance: 50000,
    bankCode: BANK_CODE,
    branchName: '本店',
    branchCode: '001',
    depositType: '普通',
    icon: '',
  },
  {
    accountNumber: '2345678',
    name: '佐藤 花子',
    kana: 'サトウ ハナコ',
    balance: 30000,
    bankCode: OTHER_BANK_CODE,
    branchName: '駅前支店',
    branchCode: '002',
    depositType: '普通',
    icon: '',
  },
  {
    accountNumber: '3456789',
    name: '鈴木 一郎',
    kana: 'スズキ イチロウ',
    balance: 12000,
    bankCode: BANK_CODE,
    branchName: '中央支店',
    branchCode: '003',
    depositType: '普通',
    icon: '',
  },
  {
    accountNumber: '4567890',
    name: '高橋 美咲',
    kana: 'タカハシ ミサキ',
    balance: 80000,
    bankCode: OTHER_BANK_CODE,
    branchName: '本店',
    branchCode: '001',
    depositType: '当座',
    icon: '',
  },
];

// フレンドのつながり。1行が「左の人 → 右の人を登録している」を表す。
// 片方だけの登録もできる。お互いに登録しているときは、向きを逆にした行も書く
export const seedFriends = [
  ['1234567', '2345678'], // 山田 太郎 → 佐藤 花子(山田だけが登録)
  ['1234567', '3456789'], // 山田 太郎 → 鈴木 一郎
  ['3456789', '1234567'], // 鈴木 一郎 → 山田 太郎(上の行と合わせて、お互いに登録)
  ['2345678', '3456789'], // 佐藤 花子 → 鈴木 一郎(佐藤だけが登録)
];

// ログインのパスワード(口座番号ごと、数字4桁)。動作確認用のダミーなので、本物で使っている番号は書かない。
// 直したら npm run db:reset を実行する
export const seedPasswords = {
  1234567: '6840', // 山田 太郎
  2345678: '9990', // 佐藤 花子
  3456789: '8754', // 鈴木 一郎
  4567890: '8336', // 高橋 美咲
};
