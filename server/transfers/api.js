// 送金の受付
import { Router } from 'express';
import { sendUsers } from '../users/api.js';
import { transfer, TransferError } from './data.js';

export const transfersRouter = Router();

transfersRouter.post('/transfers', (req, res) => {
  const { requestId, toAccountNumber, amount, message = '' } = req.body ?? {};
  if (
    typeof requestId !== 'string' ||
    requestId === '' ||
    requestId.length > 100 ||
    typeof toAccountNumber !== 'string' ||
    typeof amount !== 'number' ||
    typeof message !== 'string'
  ) {
    return res.status(400).json({ error: '送金の内容が正しくありません。' });
  }
  const trimmedMessage = message.trim();
  if (trimmedMessage.length > 100) {
    return res.status(400).json({ error: 'メッセージは100文字以内で入力してください。' });
  }
  try {
    transfer({ requestId, fromAccountNumber: req.accountNumber, toAccountNumber, amount, message: trimmedMessage });
  } catch (error) {
    if (error instanceof TransferError) return res.status(400).json({ error: error.message });
    throw error;
  }
  sendUsers(req, res, 201);
});
