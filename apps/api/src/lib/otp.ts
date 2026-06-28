import bcrypt from 'bcryptjs';
import { query } from './db';

export function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function saveOtp(identifier: string, otp: string): Promise<void> {
  const hash = await bcrypt.hash(otp, 10);
  // Invalidate any existing OTPs for this identifier
  await query(`UPDATE auth_otps SET used = TRUE WHERE identifier = $1 AND used = FALSE`, [identifier]);
  await query(
    `INSERT INTO auth_otps (identifier, otp_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '10 minutes')`,
    [identifier, hash]
  );
}

export async function verifyOtp(identifier: string, otp: string): Promise<boolean> {
  const { rows } = await query(
    `SELECT id, otp_hash FROM auth_otps
     WHERE identifier = $1 AND used = FALSE AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [identifier]
  );
  if (!rows.length) return false;
  const valid = await bcrypt.compare(otp, rows[0].otp_hash);
  if (valid) {
    await query(`UPDATE auth_otps SET used = TRUE WHERE id = $1`, [rows[0].id]);
  }
  return valid;
}
