// 送金リンクの受付
import { Router } from 'express';
import {
  cancelTransferLink, createTransferLink, getTransferLink, getTransferLinks,
  receiveTransferLink, TransferLinkError,
} from './data.js';

export const transferLinksRouter = Router();
transferLinksRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

transferLinksRouter.get('/', (req, res) => {
  res.json({ transferLinks: getTransferLinks(req.accountNumber) });
});

transferLinksRouter.post('/', (req, res) => {
  const { creationId, amount, message } = req.body ?? {};
  const transferLink = createTransferLink({ creationId, amount, message, fromAccountNumber: req.accountNumber });
  res.status(201).json({ transferLink });
});

transferLinksRouter.get('/:transferLinkId', (req, res) => {
  const { transferLinkId } = req.params;
  res.json({ transferLink: getTransferLink({ transferLinkId, accountNumber: req.accountNumber, ownerOnly: true }) });
});

transferLinksRouter.get('/:transferLinkId/receive', (req, res) => {
  const { transferLinkId } = req.params;
  res.json({ transferLink: getTransferLink({ transferLinkId, accountNumber: req.accountNumber }) });
});

transferLinksRouter.post('/:transferLinkId/receive', (req, res) => {
  const { transferLinkId } = req.params;
  res.json({ transferLink: receiveTransferLink({ transferLinkId, accountNumber: req.accountNumber }) });
});

transferLinksRouter.post('/:transferLinkId/cancel', (req, res) => {
  const { transferLinkId } = req.params;
  res.json({ transferLink: cancelTransferLink({ transferLinkId, accountNumber: req.accountNumber }) });
});

transferLinksRouter.use((error, req, res, next) => {
  if (!(error instanceof TransferLinkError)) return next(error);
  res.status(error.status).json({ error: error.message });
});
