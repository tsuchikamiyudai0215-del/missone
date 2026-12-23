// npm run db:reset で実行する。残高と送金履歴をダミーデータの状態に戻す。
import { resetData } from './db.js';
import { resetCredentials } from './auth.js';

resetData();
resetCredentials();
console.log('ダミーデータに戻しました');
