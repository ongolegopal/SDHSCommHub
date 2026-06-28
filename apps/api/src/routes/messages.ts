import { Router, Response } from 'express';
import { query } from '../lib/db';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

// GET /programs/:programId/messages?before=<cursor>&limit=50
router.get('/:programId/messages', async (req: AuthRequest, res: Response) => {
  const { before, limit = '50' } = req.query;
  const params: unknown[] = [req.params.programId, req.user!.userId, parseInt(limit as string, 10)];
  let cursor = '';
  if (before) {
    cursor = 'AND m.created_at < $4';
    params.push(before);
  }

  const { rows } = await query(
    `SELECT m.*, u.name as sender_name, u.avatar_url as sender_avatar
     FROM messages m
     JOIN program_memberships pm ON pm.program_id = m.program_id AND pm.user_id = $2
     LEFT JOIN users u ON u.id = m.user_id
     WHERE m.program_id = $1 ${cursor}
     ORDER BY m.created_at DESC
     LIMIT $3`,
    params
  );
  res.json(rows.reverse());
});

// POST /programs/:programId/messages/pin/:messageId
router.post('/:programId/messages/pin/:messageId', async (req: AuthRequest, res: Response) => {
  await query(
    `UPDATE messages SET pinned = TRUE WHERE id = $1 AND program_id = $2`,
    [req.params.messageId, req.params.programId]
  );
  res.json({ ok: true });
});

// GET /teams/:teamId/messages
router.get('/team/:teamId/messages', async (req: AuthRequest, res: Response) => {
  const { before, limit = '50' } = req.query;
  const params: unknown[] = [req.params.teamId, req.user!.userId, parseInt(limit as string, 10)];
  let cursor = '';
  if (before) { cursor = 'AND tm.created_at < $4'; params.push(before); }

  const { rows } = await query(
    `SELECT tm.*, u.name as sender_name, u.avatar_url as sender_avatar
     FROM team_messages tm
     JOIN teams t ON t.id = tm.team_id
     JOIN program_memberships pm ON pm.program_id = t.program_id AND pm.user_id = $2
       AND (pm.team_id = tm.team_id OR pm.role IN ('coordinator'))
     LEFT JOIN users u ON u.id = tm.user_id
     WHERE tm.team_id = $1 ${cursor}
     ORDER BY tm.created_at DESC
     LIMIT $3`,
    params
  );
  res.json(rows.reverse());
});

export default router;
