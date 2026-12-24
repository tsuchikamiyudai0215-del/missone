// 請求と、請求の知らせの受付
import { Router } from 'express';
import {
  createPaymentRequest, getPaymentRequest, getPaymentRequests, getPreviousRequests, getRequestNotices,
  markNoticeSeen, payPaymentRequest, PaymentRequestError, reissuePaymentRequest,
} from './data.js';

export const requestsRouter = Router();

requestsRouter.get('/payment-requests', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ paymentRequests: getPaymentRequests(req.accountNumber) });
});

requestsRouter.get('/payment-requests/:paymentRequestId', (req, res) => {
  const paymentRequest = getPaymentRequest(req.params.paymentRequestId);
  if (!paymentRequest) return res.status(404).json({ error: '請求が見つかりません。' });
  // 再発行する前の請求は、請求した本人にだけ見せる
  if (paymentRequest.requesterAccountNumber === req.accountNumber) {
    paymentRequest.previousRequests = getPreviousRequests(paymentRequest.paymentRequestId);
  }
  res.set('Cache-Control', 'no-store').json({ paymentRequest });
});

requestsRouter.post('/payment-requests/:paymentRequestId/pay', (req, res) => {
  try {
    const paymentRequest = payPaymentRequest({
      paymentRequestId: req.params.paymentRequestId,
      payerAccountNumber: req.accountNumber,
    });
    res.set('Cache-Control', 'no-store').json({ paymentRequest });
  } catch (error) {
    if (error instanceof PaymentRequestError) return res.status(error.status ?? 400).json({ error: error.message });
    throw error;
  }
});

function handleCreatePaymentRequest(req, res, responseKey) {
  const { amount, message = '' } = req.body ?? {};
  try {
    const request = createPaymentRequest({ amount, message, requesterAccountNumber: req.accountNumber });
    res.status(201).json({ [responseKey]: request });
  } catch (error) {
    if (error instanceof PaymentRequestError) return res.status(400).json({ error: error.message });
    throw error;
  }
}

requestsRouter.post('/payment-requests', (req, res) => handleCreatePaymentRequest(req, res, 'paymentRequest'));
requestsRouter.post('/requests', (req, res) => handleCreatePaymentRequest(req, res, 'request'));

requestsRouter.get('/requests/:paymentRequestId', (req, res) => {
  const { paymentRequestId } = req.params;
  if (paymentRequestId.length > 100) {
    return res.status(400).json({ error: '請求IDが正しくありません。' });
  }
  const request = getPaymentRequest(paymentRequestId);
  if (!request) return res.status(404).json({ error: '請求情報が見つかりません。' });
  res.set('Cache-Control', 'no-store').json({ request });
});

function sendPaymentRequestError(res, error) {
  if (!(error instanceof PaymentRequestError)) throw error;
  res.status(error.status ?? 400).json({ error: error.message });
}

// 期限切れの請求を再発行する { requesterAccountNumber } → 新しい請求を返す
requestsRouter.post('/payment-requests/:paymentRequestId/reissue', (req, res) => {
  try {
    const paymentRequest = reissuePaymentRequest({
      paymentRequestId: req.params.paymentRequestId,
      requesterAccountNumber: req.accountNumber,
    });
    res.status(201).set('Cache-Control', 'no-store').json({ paymentRequest });
  } catch (error) {
    sendPaymentRequestError(res, error);
  }
});

// 請求した人への通知。includeSeen=1 で確認済みのバナーも取得する。
requestsRouter.get('/request-notices', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ notices: getRequestNotices(req.accountNumber, { includeSeen: req.query.includeSeen === '1' }) });
});

// 通知を見たことを記録する。hide=true なら同じ種類のバナーも非表示にする。
requestsRouter.post('/request-notices/:paymentRequestId/seen', (req, res) => {
  try {
    markNoticeSeen({
      paymentRequestId: req.params.paymentRequestId,
      requesterAccountNumber: req.accountNumber,
      kind: req.body?.kind,
      hide: req.body?.hide === true,
    });
    res.json({ ok: true });
  } catch (error) {
    sendPaymentRequestError(res, error);
  }
});
