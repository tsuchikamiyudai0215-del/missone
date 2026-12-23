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

  // ここから下の46人は、パスワードがないのでログインできない(送金相手・フレンドとして出る)
  { accountNumber: '5100001', name: '田中 葵', kana: 'タナカ アオイ', balance: 1000, bankCode: BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100002', name: '伊藤 蓮', kana: 'イトウ レン', balance: 14000, bankCode: OTHER_BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100003', name: '渡辺 結衣', kana: 'ワタナベ ユイ', balance: 27000, bankCode: BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '普通', icon: '' },
  { accountNumber: '5100004', name: '中村 大輔', kana: 'ナカムラ ダイスケ', balance: 40000, bankCode: OTHER_BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100005', name: '小林 さくら', kana: 'コバヤシ サクラ', balance: 53000, bankCode: BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100006', name: '加藤 健太', kana: 'カトウ ケンタ', balance: 66000, bankCode: OTHER_BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '当座', icon: '' },
  { accountNumber: '5100007', name: '吉田 陽菜', kana: 'ヨシダ ヒナ', balance: 79000, bankCode: BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100008', name: '松本 葵', kana: 'マツモト アオイ', balance: 2000, bankCode: OTHER_BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100009', name: '井上 蓮', kana: 'イノウエ レン', balance: 15000, bankCode: BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '普通', icon: '' },
  { accountNumber: '5100010', name: '木村 結衣', kana: 'キムラ ユイ', balance: 28000, bankCode: OTHER_BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100011', name: '田中 大輔', kana: 'タナカ ダイスケ', balance: 41000, bankCode: BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100012', name: '伊藤 さくら', kana: 'イトウ サクラ', balance: 54000, bankCode: OTHER_BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '当座', icon: '' },
  { accountNumber: '5100013', name: '渡辺 健太', kana: 'ワタナベ ケンタ', balance: 67000, bankCode: BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100014', name: '中村 陽菜', kana: 'ナカムラ ヒナ', balance: 80000, bankCode: OTHER_BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100015', name: '小林 葵', kana: 'コバヤシ アオイ', balance: 3000, bankCode: BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '普通', icon: '' },
  { accountNumber: '5100016', name: '加藤 蓮', kana: 'カトウ レン', balance: 16000, bankCode: OTHER_BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100017', name: '吉田 結衣', kana: 'ヨシダ ユイ', balance: 29000, bankCode: BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100018', name: '松本 大輔', kana: 'マツモト ダイスケ', balance: 42000, bankCode: OTHER_BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '当座', icon: '' },
  { accountNumber: '5100019', name: '井上 さくら', kana: 'イノウエ サクラ', balance: 55000, bankCode: BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100020', name: '木村 健太', kana: 'キムラ ケンタ', balance: 68000, bankCode: OTHER_BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100021', name: '田中 陽菜', kana: 'タナカ ヒナ', balance: 81000, bankCode: BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '普通', icon: '' },
  { accountNumber: '5100022', name: '伊藤 葵', kana: 'イトウ アオイ', balance: 4000, bankCode: OTHER_BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100023', name: '渡辺 蓮', kana: 'ワタナベ レン', balance: 17000, bankCode: BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100024', name: '中村 結衣', kana: 'ナカムラ ユイ', balance: 30000, bankCode: OTHER_BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '当座', icon: '' },
  { accountNumber: '5100025', name: '小林 大輔', kana: 'コバヤシ ダイスケ', balance: 43000, bankCode: BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100026', name: '加藤 さくら', kana: 'カトウ サクラ', balance: 56000, bankCode: OTHER_BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100027', name: '吉田 健太', kana: 'ヨシダ ケンタ', balance: 69000, bankCode: BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '普通', icon: '' },
  { accountNumber: '5100028', name: '松本 陽菜', kana: 'マツモト ヒナ', balance: 82000, bankCode: OTHER_BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100029', name: '井上 葵', kana: 'イノウエ アオイ', balance: 5000, bankCode: BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100030', name: '木村 蓮', kana: 'キムラ レン', balance: 18000, bankCode: OTHER_BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '当座', icon: '' },
  { accountNumber: '5100031', name: '田中 結衣', kana: 'タナカ ユイ', balance: 31000, bankCode: BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100032', name: '伊藤 大輔', kana: 'イトウ ダイスケ', balance: 44000, bankCode: OTHER_BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100033', name: '渡辺 さくら', kana: 'ワタナベ サクラ', balance: 57000, bankCode: BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '普通', icon: '' },
  { accountNumber: '5100034', name: '中村 健太', kana: 'ナカムラ ケンタ', balance: 70000, bankCode: OTHER_BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100035', name: '小林 陽菜', kana: 'コバヤシ ヒナ', balance: 83000, bankCode: BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100036', name: '加藤 葵', kana: 'カトウ アオイ', balance: 6000, bankCode: OTHER_BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '当座', icon: '' },
  { accountNumber: '5100037', name: '吉田 蓮', kana: 'ヨシダ レン', balance: 19000, bankCode: BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100038', name: '松本 結衣', kana: 'マツモト ユイ', balance: 32000, bankCode: OTHER_BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100039', name: '井上 大輔', kana: 'イノウエ ダイスケ', balance: 45000, bankCode: BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '普通', icon: '' },
  { accountNumber: '5100040', name: '木村 さくら', kana: 'キムラ サクラ', balance: 58000, bankCode: OTHER_BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100041', name: '田中 健太', kana: 'タナカ ケンタ', balance: 71000, bankCode: BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100042', name: '伊藤 陽菜', kana: 'イトウ ヒナ', balance: 84000, bankCode: OTHER_BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '当座', icon: '' },
  { accountNumber: '5100043', name: '渡辺 葵', kana: 'ワタナベ アオイ', balance: 7000, bankCode: BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
  { accountNumber: '5100044', name: '中村 蓮', kana: 'ナカムラ レン', balance: 20000, bankCode: OTHER_BANK_CODE, branchName: '駅前支店', branchCode: '002', depositType: '普通', icon: '' },
  { accountNumber: '5100045', name: '小林 結衣', kana: 'コバヤシ ユイ', balance: 33000, bankCode: BANK_CODE, branchName: '中央支店', branchCode: '003', depositType: '普通', icon: '' },
  { accountNumber: '5100046', name: '加藤 大輔', kana: 'カトウ ダイスケ', balance: 46000, bankCode: OTHER_BANK_CODE, branchName: '本店', branchCode: '001', depositType: '普通', icon: '' },
];

// フレンドのつながり。左が自分、右がその人の登録している友達(どちらも口座番号)。
// DB には「自分・友達」の組を1行ずつ入れる。片方だけの登録もできる。
// お互いに登録しているときは、友達の側の行にも自分を書く
export const seedFriends = {
  1234567: ['2345678', '3456789', '5100004', '5100013', '5100033', '5100034', '5100040'], // 山田 太郎
  2345678: ['3456789', '5100003', '5100017', '5100018', '5100024', '5100028', '5100037'], // 佐藤 花子
  3456789: ['1234567', '5100002', '5100003', '5100004', '5100007', '5100019', '5100034', '5100035', '5100039', '5100041', '5100043', '5100044'], // 鈴木 一郎
  4567890: ['5100002', '5100007', '5100008', '5100011', '5100013', '5100014', '5100020', '5100021', '5100022', '5100026', '5100032', '5100033', '5100035', '5100040'], // 高橋 美咲
  5100001: ['5100004', '5100006', '5100013', '5100022', '5100023', '5100025', '5100026', '5100027', '5100032', '5100033', '5100034', '5100046'], // 田中 葵
  5100002: ['4567890', '5100007', '5100010', '5100014', '5100016', '5100025', '5100029', '5100036', '5100040', '5100041', '5100046'], // 伊藤 蓮
  5100003: ['2345678', '5100005', '5100008', '5100009', '5100017', '5100018', '5100021', '5100023', '5100029', '5100033'], // 渡辺 結衣
  5100004: ['1234567', '3456789', '4567890', '5100007', '5100017', '5100021', '5100024', '5100033', '5100035', '5100042'], // 中村 大輔
  5100005: ['5100003', '5100004', '5100008', '5100016', '5100018', '5100022', '5100035', '5100040', '5100043'], // 小林 さくら
  5100006: ['5100008', '5100010', '5100021', '5100022', '5100029', '5100032', '5100036', '5100037', '5100038'], // 加藤 健太
  5100007: ['3456789', '4567890', '5100002', '5100004', '5100011', '5100012', '5100013', '5100019', '5100020', '5100028', '5100029', '5100032', '5100039', '5100045'], // 吉田 陽菜
  5100008: ['1234567', '3456789', '4567890', '5100003', '5100005', '5100007', '5100012', '5100015', '5100026', '5100027', '5100041', '5100046'], // 松本 葵
  5100009: ['5100003', '5100006', '5100016', '5100029', '5100032', '5100034', '5100035'], // 井上 蓮
  5100010: ['2345678', '5100022', '5100023', '5100027', '5100029', '5100031', '5100032', '5100035', '5100038'], // 木村 結衣
  5100011: ['4567890', '5100007', '5100015', '5100018', '5100023', '5100025', '5100030', '5100036', '5100041', '5100043', '5100044'], // 田中 大輔
  5100012: ['5100007', '5100016', '5100020', '5100021', '5100027', '5100030'], // 伊藤 さくら
  5100013: ['4567890', '5100001', '5100007', '5100024', '5100031', '5100040', '5100043', '5100046'], // 渡辺 健太
  5100014: ['4567890', '5100002', '5100010', '5100016', '5100018', '5100025', '5100026', '5100039', '5100042', '5100046'], // 中村 陽菜
  5100015: ['5100001', '5100008', '5100024', '5100026', '5100029', '5100031', '5100036', '5100037', '5100044', '5100046'], // 小林 葵
  5100016: ['5100005', '5100009', '5100014', '5100017', '5100024', '5100025', '5100030', '5100035', '5100037'], // 加藤 蓮
  5100017: ['2345678', '5100016', '5100021', '5100027', '5100043', '5100045'], // 吉田 結衣
  5100018: ['2345678', '5100003', '5100005', '5100012', '5100014', '5100021', '5100024', '5100031', '5100033', '5100034', '5100038', '5100040', '5100041', '5100043'], // 松本 大輔
  5100019: ['3456789', '5100013', '5100034', '5100039', '5100042'], // 井上 さくら
  5100020: ['4567890', '5100001', '5100006', '5100007', '5100012', '5100016', '5100021', '5100023', '5100032', '5100037', '5100039', '5100043', '5100044'], // 木村 健太
  5100021: ['4567890', '5100004', '5100006', '5100010', '5100012', '5100017', '5100018', '5100020', '5100023', '5100030', '5100031', '5100041'], // 田中 陽菜
  5100022: ['5100010', '5100024', '5100029', '5100036', '5100039', '5100043', '5100045', '5100046'], // 伊藤 葵
  5100023: ['5100003', '5100010', '5100011', '5100021', '5100025', '5100027', '5100034', '5100036', '5100042', '5100045'], // 渡辺 蓮
  5100024: ['1234567', '2345678', '5100008', '5100013', '5100015', '5100016', '5100022', '5100025', '5100026', '5100029', '5100034', '5100035', '5100036', '5100042', '5100046'], // 中村 結衣
  5100025: ['5100002', '5100011', '5100014', '5100016', '5100023', '5100024', '5100027', '5100039', '5100040', '5100043'], // 小林 大輔
  5100026: ['1234567', '5100012', '5100014', '5100015', '5100016', '5100028', '5100034'], // 加藤 さくら
  5100027: ['4567890', '5100001', '5100004', '5100005', '5100008', '5100015', '5100017', '5100023', '5100029', '5100032', '5100045', '5100046'], // 吉田 健太
  5100028: ['2345678', '5100007', '5100013', '5100026', '5100029', '5100031', '5100036'], // 松本 陽菜
  5100029: ['5100002', '5100003', '5100006', '5100007', '5100010', '5100011', '5100015', '5100022', '5100024', '5100026', '5100027', '5100028', '5100032', '5100034', '5100038', '5100040', '5100042'], // 井上 葵
  5100030: ['5100011', '5100012', '5100016', '5100021', '5100025', '5100033', '5100034', '5100040', '5100041'], // 木村 蓮
  5100031: ['2345678', '4567890', '5100010', '5100013', '5100015', '5100018', '5100025', '5100028', '5100039', '5100043', '5100044', '5100046'], // 田中 結衣
  5100032: ['4567890', '5100005', '5100006', '5100007', '5100009', '5100011', '5100019', '5100020', '5100027', '5100038', '5100039', '5100041', '5100045'], // 伊藤 大輔
  5100033: ['5100001', '5100028', '5100029', '5100040', '5100045'], // 渡辺 さくら
  5100034: ['1234567', '3456789', '5100001', '5100009', '5100014', '5100018', '5100019', '5100024', '5100029', '5100030', '5100040', '5100041', '5100044'], // 中村 健太
  5100035: ['3456789', '4567890', '5100004', '5100009', '5100010', '5100020', '5100024', '5100036', '5100037', '5100039', '5100041', '5100042', '5100043', '5100046'], // 小林 陽菜
  5100036: ['5100006', '5100011', '5100023', '5100035', '5100038', '5100040'], // 加藤 葵
  5100037: ['5100006', '5100013', '5100015', '5100016', '5100017', '5100035', '5100038', '5100046'], // 吉田 蓮
  5100038: ['5100006', '5100018', '5100029', '5100031', '5100032', '5100036', '5100041', '5100046'], // 松本 結衣
  5100039: ['3456789', '5100001', '5100011', '5100014', '5100019', '5100020', '5100021', '5100022', '5100025', '5100031', '5100032', '5100035', '5100041'], // 井上 大輔
  5100040: ['5100002', '5100005', '5100013', '5100021', '5100025', '5100026', '5100029', '5100030', '5100033', '5100034'], // 木村 さくら
  5100041: ['3456789', '5100001', '5100002', '5100007', '5100008', '5100011', '5100013', '5100023', '5100030', '5100032', '5100034', '5100035', '5100038', '5100039'], // 田中 健太
  5100042: ['5100004', '5100012', '5100014', '5100019', '5100024', '5100029', '5100041', '5100045'], // 伊藤 陽菜
  5100043: ['3456789', '5100005', '5100011', '5100013', '5100017', '5100020', '5100022', '5100025', '5100031', '5100035', '5100037'], // 渡辺 葵
  5100044: ['2345678', '3456789', '5100015', '5100020', '5100022', '5100029', '5100038', '5100045'], // 中村 蓮
  5100045: ['5100006', '5100007', '5100015', '5100017', '5100022', '5100023', '5100027', '5100033', '5100038', '5100042', '5100044'], // 小林 結衣
  5100046: ['5100008', '5100015', '5100022', '5100024', '5100031', '5100035', '5100037', '5100041'], // 加藤 大輔
};

// ログインのパスワード(口座番号ごと、数字4桁)。動作確認用のダミーなので、本物で使っている番号は書かない。
// 直したら npm run db:reset を実行する
export const seedPasswords = {
  1234567: '6840', // 山田 太郎
  2345678: '9990', // 佐藤 花子
  3456789: '8754', // 鈴木 一郎
  4567890: '8336', // 高橋 美咲
};
