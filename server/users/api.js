// 人・残高・フレンド・銀行の受付
import { Router } from 'express';
import { findRecipientByAccount, getBanks, getFriends, getUsers, updateIcon } from './data.js';

export const usersRouter = Router();

const toPublicUser = ({ accountNumber, name, icon }) => ({ accountNumber, name, icon });

/** 自分は全部の項目、他の人は名前・アイコン・口座番号だけを返す */
export function sendUsers(req, res, status = 200) {
  const users = getUsers().map((user) => (user.accountNumber === req.accountNumber ? user : toPublicUser(user)));
  res.status(status).set('Cache-Control', 'no-store').json({ users, currentAccountNumber: req.accountNumber });
}

usersRouter.get('/users', (req, res) => sendUsers(req, res));

// 選べるアイコン(src/components/IconDialog.jsx と合わせる)。空は「名前の1文字目」
const ICON_PATTERN = /^(\/icons\/(cat|dog|rabbit|bear|penguin|fox)\.svg)?$/;

usersRouter.post('/users/icon', (req, res) => {
  const { icon } = req.body ?? {};
  // 決まった画像だけを受け付ける(外部の画像の URL などを、他の人の画面に出させないため)
  if (typeof icon !== 'string' || !ICON_PATTERN.test(icon)) {
    return res.status(400).json({ error: 'このアイコンは選べません。' });
  }
  updateIcon(req.accountNumber, icon);
  sendUsers(req, res);
});

usersRouter.get('/friends', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ friends: getFriends(req.accountNumber) });
});

usersRouter.get('/banks', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ banks: getBanks() });
});

usersRouter.get('/recipients/search', (req, res) => {
  const bankCode = typeof req.query.bankCode === 'string' ? req.query.bankCode.trim() : '';
  const accountNumber = typeof req.query.accountNumber === 'string' ? req.query.accountNumber.trim() : '';
  if (!bankCode) {
    return res.status(400).json({ error: '銀行を選択してください。' });
  }
  if (!/^\d{7}$/.test(accountNumber)) {
    return res.status(400).json({ error: '口座番号は7桁の数字で入力してください。' });
  }
  const recipient = findRecipientByAccount({ bankCode, accountNumber });
  if (recipient && recipient.accountNumber === req.accountNumber) {
    return res.status(400).json({ error: '自分の口座には送金できません。' });
  }
  res.set('Cache-Control', 'no-store').json({ recipient });
});
