// 取引履歴と、お金が届いた知らせの受付
import { Router } from 'express';
import { getReceived, getTransactionHistory } from './data.js';

export const historyRouter = Router();

historyRouter.get('/history', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ items: getTransactionHistory(req.accountNumber) });
});

historyRouter.get('/received', (req, res) => {
  const after = /^\d{1,15}$/.test(req.query.after) ? Number(req.query.after) : null;
  res.set('Cache-Control', 'no-store').json(getReceived(req.accountNumber, after));
});
