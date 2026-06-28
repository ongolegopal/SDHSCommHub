import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { generateOtp, saveOtp, verifyOtp } from '../lib/otp';
import { signToken } from '../lib/jwt';
import { query } from '../lib/db';

const router = Router();

const SendOtpSchema = z.object({
  identifier: z.string().min(5),   // phone e.g. +15551234567 or email
  orgId: z.string().uuid(),
});

const VerifyOtpSchema = z.object({
  identifier: z.string().min(5),
  otp: z.string().length(6),
  orgId: z.string().uuid(),
  name: z.string().optional(),
  pushToken: z.string().optional(),
});

// POST /auth/send-otp
router.post('/send-otp', async (req: Request, res: Response) => {
  const parsed = SendOtpSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const { identifier, orgId } = parsed.data;
  const otp = generateOtp();
  await saveOtp(identifier, otp);

  // In production: send via Twilio (SMS) or Resend (email)
  // For local dev, return OTP in response (remove before production)
  console.log(`[OTP] ${identifier} → ${otp}`);

  res.json({ message: 'OTP sent', ...(process.env.NODE_ENV === 'development' && { otp }) });
});

// POST /auth/verify-otp
router.post('/verify-otp', async (req: Request, res: Response) => {
  const parsed = VerifyOtpSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const { identifier, otp, orgId, name, pushToken } = parsed.data;
  const valid = await verifyOtp(identifier, otp);
  if (!valid) { res.status(401).json({ error: 'Invalid or expired OTP' }); return; }

  const isPhone = identifier.startsWith('+');
  const field = isPhone ? 'phone' : 'email';

  // Upsert user
  const { rows } = await query<{ id: string; org_role: string; org_id: string; name: string }>(
    `INSERT INTO users (org_id, name, ${field}, push_token)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (${field}) DO UPDATE SET
       push_token = COALESCE(EXCLUDED.push_token, users.push_token),
       name = COALESCE(NULLIF(EXCLUDED.name, ''), users.name)
     RETURNING id, org_role, org_id, name`,
    [orgId, name ?? identifier, identifier, pushToken ?? null]
  );

  const user = rows[0];
  const token = signToken({ userId: user.id, orgId: user.org_id, orgRole: user.org_role });
  res.json({ token, user: { id: user.id, name: user.name, orgRole: user.org_role } });
});

export default router;
