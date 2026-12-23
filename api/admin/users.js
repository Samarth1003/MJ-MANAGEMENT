import { handleAdminUsers } from '../../lib/backend/handlers.js';

export default async function handler(req, res) {
  return handleAdminUsers(req, res);
}
