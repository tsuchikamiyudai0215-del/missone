// 割り勘の受付
import { Router } from 'express';
import { createSplit, getSplit, getSplits, paySplit, SplitError } from './data.js';

export const splitsRouter = Router();

const sendSplit = (res, split, status = 200) => res.status(status).set('Cache-Control', 'no-store').json({ split });

function sendSplitError(res, error) {
  if (!(error instanceof SplitError)) throw error;
  res.status(error.status).json({ error: error.message });
}

splitsRouter.get('/splits', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ splits: getSplits(req.accountNumber) });
});

splitsRouter.post('/splits', (req, res) => {
  const { name, totalAmount, peopleCount } = req.body ?? {};
  try {
    sendSplit(res, createSplit({ name, totalAmount, peopleCount, organizerAccountNumber: req.accountNumber }), 201);
  } catch (error) {
    sendSplitError(res, error);
  }
});

splitsRouter.get('/splits/:splitId', (req, res) => {
  const split = getSplit(req.params.splitId, req.accountNumber);
  if (!split) return res.status(404).json({ error: '割り勘が見つかりません。' });
  sendSplit(res, split);
});

splitsRouter.post('/splits/:splitId/pay', (req, res) => {
  try {
    sendSplit(res, paySplit({ splitId: req.params.splitId, payerAccountNumber: req.accountNumber }));
  } catch (error) {
    sendSplitError(res, error);
  }
});
