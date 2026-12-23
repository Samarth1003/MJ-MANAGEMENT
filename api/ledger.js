import { handleLedger } from '../lib/backend/handlers.js';

export default async function handler(req, res) {
  return handleLedger(req, res);
}
