import {
  handleLogout,
  handleMe,
  handleSendOtp,
  handleVerifyOtp,
  sendJson,
} from '../../lib/backend/handlers.js';

export default async function handler(req, res) {
  const rawAction = req.query?.action;
  const action = Array.isArray(rawAction) ? rawAction[0] : rawAction;

  if (action === 'send-otp') return handleSendOtp(req, res);
  if (action === 'verify-otp') return handleVerifyOtp(req, res);
  if (action === 'me') return handleMe(req, res);
  if (action === 'logout') return handleLogout(req, res);

  return sendJson(res, 404, { error: 'Unknown auth action' });
}
