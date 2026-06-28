require('dotenv').config({ path: '../../.env' });
const { Client } = require('pg');
const crypto = require('crypto');

async function seed() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  console.log('Seeding VolunteerHub...\n');

  // ── Organization ────────────────────────────────────────────────────────────
  const orgRes = await client.query(`
    INSERT INTO organizations (name)
    VALUES ('My Volunteering Org')
    ON CONFLICT DO NOTHING
    RETURNING id, name
  `);

  let orgId;
  if (orgRes.rows.length) {
    orgId = orgRes.rows[0].id;
    console.log(`✓ Organization created: "${orgRes.rows[0].name}"`);
  } else {
    const existing = await client.query(`SELECT id, name FROM organizations LIMIT 1`);
    orgId = existing.rows[0].id;
    console.log(`  Organization already exists: "${existing.rows[0].name}"`);
  }
  console.log(`  org_id = ${orgId}\n`);

  // ── Org Head user ────────────────────────────────────────────────────────────
  const email = 'ongolegopal@gmail.com';
  const userRes = await client.query(`
    INSERT INTO users (org_id, name, email, org_role)
    VALUES ($1, 'Gopal Ongole', $2, 'org_head')
    ON CONFLICT (email) DO UPDATE SET org_role = 'org_head', org_id = EXCLUDED.org_id
    RETURNING id, name, email, org_role
  `, [orgId, email]);

  const user = userRes.rows[0];
  console.log(`✓ Org Head user upserted:`);
  console.log(`  name     = ${user.name}`);
  console.log(`  email    = ${user.email}`);
  console.log(`  org_role = ${user.org_role}`);
  console.log(`  user_id  = ${user.id}\n`);

  // ── Sample Org Admin ─────────────────────────────────────────────────────────
  const adminRes = await client.query(`
    INSERT INTO users (org_id, name, email, org_role)
    VALUES ($1, 'Admin User', 'admin@volunteerhub.dev', 'org_admin')
    ON CONFLICT (email) DO NOTHING
    RETURNING id, name, email
  `, [orgId]);
  if (adminRes.rows.length) {
    console.log(`✓ Sample Org Admin: ${adminRes.rows[0].name} (${adminRes.rows[0].email})`);
  }

  // ── Sample Program ───────────────────────────────────────────────────────────
  const progRes = await client.query(`
    INSERT INTO programs (org_id, name, description, type, status, location, created_by)
    VALUES ($1, 'Community Food Drive 2026', 'Annual food collection and distribution drive across the city.', 'in_person', 'active', 'City Community Hall, 123 Main St', $2)
    ON CONFLICT DO NOTHING
    RETURNING id, name
  `, [orgId, user.id]);

  let programId;
  if (progRes.rows.length) {
    programId = progRes.rows[0].id;
    console.log(`\n✓ Sample Program: "${progRes.rows[0].name}"`);
    console.log(`  program_id = ${programId}`);

    // Add org head as coordinator of the sample program
    await client.query(`
      INSERT INTO program_memberships (program_id, user_id, role)
      VALUES ($1, $2, 'coordinator')
      ON CONFLICT DO NOTHING
    `, [programId, user.id]);
    console.log(`  → Org Head added as coordinator`);
  } else {
    const ep = await client.query(`SELECT id FROM programs WHERE org_id = $1 LIMIT 1`, [orgId]);
    programId = ep.rows[0]?.id;
    console.log(`\n  Sample program already exists`);
  }

  // ── Summary ──────────────────────────────────────────────────────────────────
  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 Seed complete. Copy these values into your .env:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

 EXPO_PUBLIC_ORG_ID=${orgId}

 To sign in, send an OTP to: ${email}

 curl -s -X POST http://localhost:3000/auth/send-otp \\
   -H "Content-Type: application/json" \\
   -d '{"identifier":"${email}","orgId":"${orgId}"}'
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);

  await client.end();
}

seed().catch(err => { console.error(err); process.exit(1); });
