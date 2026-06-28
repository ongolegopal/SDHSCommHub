import { Router, Response } from 'express';
import { z } from 'zod';
import { query, transaction } from '../lib/db';
import { requireAuth, requireOrgRole, AuthRequest } from '../middleware/auth';
import { sendPushToMany } from '../lib/push';

const router = Router();
router.use(requireAuth);

const CreateProgramSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  type: z.enum(['virtual', 'in_person', 'hybrid']),
  location: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

// GET /programs — list programs for the current user
router.get('/', async (req: AuthRequest, res: Response) => {
  const { rows } = await query(
    `SELECT p.*, pm.role as my_role,
       (SELECT COUNT(*) FROM program_memberships WHERE program_id = p.id) as member_count,
       (SELECT MIN(starts_at) FROM events WHERE program_id = p.id AND starts_at > NOW()) as next_event_at
     FROM programs p
     JOIN program_memberships pm ON pm.program_id = p.id AND pm.user_id = $1
     WHERE p.org_id = $2
     ORDER BY p.created_at DESC`,
    [req.user!.userId, req.user!.orgId]
  );
  res.json(rows);
});

// GET /programs/all — org head / admin: all programs
router.get('/all', requireOrgRole('org_head', 'org_admin'), async (req: AuthRequest, res: Response) => {
  const { rows } = await query(
    `SELECT p.*,
       u.name as coordinator_name,
       (SELECT COUNT(*) FROM program_memberships WHERE program_id = p.id) as member_count,
       (SELECT MIN(starts_at) FROM events WHERE program_id = p.id AND starts_at > NOW()) as next_event_at
     FROM programs p
     LEFT JOIN program_memberships pm ON pm.program_id = p.id AND pm.role = 'coordinator'
     LEFT JOIN users u ON u.id = pm.user_id
     WHERE p.org_id = $1
     ORDER BY p.status, p.created_at DESC`,
    [req.user!.orgId]
  );
  res.json(rows);
});

// POST /programs — create program (org_admin or org_head)
router.post('/', requireOrgRole('org_head', 'org_admin'), async (req: AuthRequest, res: Response) => {
  const parsed = CreateProgramSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const { name, description, type, location, latitude, longitude } = parsed.data;
  const program = await transaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO programs (org_id, name, description, type, location, latitude, longitude, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [req.user!.orgId, name, description ?? null, type, location ?? null, latitude ?? null, longitude ?? null, req.user!.userId]
    );
    const p = rows[0];

    // Auto-add org heads as members
    await client.query(
      `INSERT INTO program_memberships (program_id, user_id, role)
       SELECT $1, id, 'coordinator'
       FROM users WHERE org_id = $2 AND org_role = 'org_head'
       ON CONFLICT DO NOTHING`,
      [p.id, req.user!.orgId]
    );
    return p;
  });

  res.status(201).json(program);
});

// GET /programs/:id
router.get('/:id', async (req: AuthRequest, res: Response) => {
  const { rows } = await query(
    `SELECT p.*, pm.role as my_role
     FROM programs p
     JOIN program_memberships pm ON pm.program_id = p.id AND pm.user_id = $1
     WHERE p.id = $2`,
    [req.user!.userId, req.params.id]
  );
  if (!rows.length) { res.status(404).json({ error: 'Program not found' }); return; }
  res.json(rows[0]);
});

// PATCH /programs/:id/status
router.patch('/:id/status', async (req: AuthRequest, res: Response) => {
  const { status } = req.body;
  const validStatuses = ['draft', 'active', 'completed', 'archived'];
  if (!validStatuses.includes(status)) { res.status(400).json({ error: 'Invalid status' }); return; }

  const { rows } = await query(
    `UPDATE programs SET status = $1 WHERE id = $2 AND org_id = $3 RETURNING *`,
    [status, req.params.id, req.user!.orgId]
  );
  if (!rows.length) { res.status(404).json({ error: 'Program not found' }); return; }
  res.json(rows[0]);
});

// GET /programs/:id/members
router.get('/:id/members', async (req: AuthRequest, res: Response) => {
  const { rows } = await query(
    `SELECT u.id, u.name, u.phone, u.email, u.avatar_url, pm.role, pm.team_id, pm.joined_at,
       t.name as team_name
     FROM program_memberships pm
     JOIN users u ON u.id = pm.user_id
     LEFT JOIN teams t ON t.id = pm.team_id
     WHERE pm.program_id = $1
     ORDER BY pm.role, u.name`,
    [req.params.id]
  );
  res.json(rows);
});

// POST /programs/:id/invite
router.post('/:id/invite', async (req: AuthRequest, res: Response) => {
  const { identifier, role = 'volunteer' } = req.body;
  if (!identifier) { res.status(400).json({ error: 'identifier required' }); return; }

  const { rows } = await query(
    `INSERT INTO invites (program_id, invited_by, identifier, role)
     VALUES ($1,$2,$3,$4) RETURNING token`,
    [req.params.id, req.user!.userId, identifier, role]
  );
  const deepLink = `volunteerhub://invite/${rows[0].token}`;
  res.json({ token: rows[0].token, deepLink });
});

// POST /programs/join/:token — accept invite
router.post('/join/:token', async (req: AuthRequest, res: Response) => {
  const { rows: invites } = await query(
    `SELECT * FROM invites WHERE token = $1 AND accepted = FALSE AND expires_at > NOW()`,
    [req.params.token]
  );
  if (!invites.length) { res.status(404).json({ error: 'Invite not found or expired' }); return; }
  const invite = invites[0];

  await transaction(async (client) => {
    await client.query(
      `INSERT INTO program_memberships (program_id, user_id, role) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
      [invite.program_id, req.user!.userId, invite.role]
    );
    await client.query(`UPDATE invites SET accepted = TRUE WHERE id = $1`, [invite.id]);
  });

  res.json({ message: 'Joined program', programId: invite.program_id });
});

export default router;
