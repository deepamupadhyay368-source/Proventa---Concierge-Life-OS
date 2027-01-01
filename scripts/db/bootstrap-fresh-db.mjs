/**
 * PROVENTA — Fresh Empty Database Bootstrap Script (Stage B.1)
 *
 * Purpose:
 *   Safely bootstraps a genuinely EMPTY PostgreSQL database to match the current
 *   prisma/schema.prisma without modifying historical applied migrations (which
 *   predate 38 legacy tables such as "Locality" and "PropertyTransaction").
 *
 * Existing Populated Databases (staging neondb / Production):
 *   DO NOT run this script on populated databases! Existing databases MUST be
 *   upgraded solely via `prisma migrate deploy` (which applies only new additive
 *   migrations such as 20261229_stageb_reconcile_historical_drift).
 *
 * Fail-Closed Safety Guards:
 *   1. Refuses forbidden production host patterns (ep-gentle-butterfly-b3rhjylc, neon-aqua-coin).
 *   2. Queries information_schema.tables and ABORTS if any base table already exists.
 *   3. Applies baseline DDL generated from prisma/schema.prisma (zero --accept-data-loss).
 *   4. Applies non-Prisma Stage 2D index and runs Stage B additive migration idempotently.
 *   5. Records all committed migrations in _prisma_migrations via `prisma migrate resolve --applied`
 *      so subsequent `prisma migrate status` reports "Database schema is up to date!".
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const FORBIDDEN_PROD_PATTERNS = ['ep-gentle-butterfly-b3rhjylc', 'neon-aqua-coin'];

async function main() {
  const targetUrl = (process.env.DIRECT_URL || process.env.DATABASE_URL || '').trim();
  if (!targetUrl) {
    throw new Error('FAIL-CLOSED: Set DIRECT_URL (or DATABASE_URL) pointing to a genuinely EMPTY target database.');
  }
  if (FORBIDDEN_PROD_PATTERNS.some((p) => targetUrl.toLowerCase().includes(p))) {
    throw new Error('FAIL-CLOSED ABORT: Target database URL matches a forbidden Production identifier.');
  }

  const repoRoot = process.cwd();
  const require = createRequire(path.join(repoRoot, 'package.json'));
  const { PrismaClient } = require('@prisma/client');
  const prismaCli = path.join(repoRoot, 'node_modules/prisma/build/index.js');

  const prisma = new PrismaClient({ datasources: { db: { url: targetUrl } } });
  let tmpSqlPath = null;
  try {
    const existingTables = await prisma.$queryRawUnsafe(
      "SELECT count(*)::int AS cnt FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
    );
    const count = existingTables[0]?.cnt ?? 0;
    if (count > 0) {
      throw new Error(
        `FAIL-CLOSED ABORT: Target database is NOT empty (${count} base tables found). Use \`prisma migrate deploy\` for existing databases.`
      );
    }

    console.log('[1/5] Target verified EMPTY (0 base tables). Generating baseline DDL from prisma/schema.prisma...');
    const baselineSql = execFileSync(
      process.execPath,
      [prismaCli, 'migrate', 'diff', '--from-empty', '--to-schema-datamodel', 'prisma/schema.prisma', '--script'],
      { cwd: repoRoot, env: { ...process.env, DATABASE_URL: targetUrl, DIRECT_URL: targetUrl }, encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 }
    );
    tmpSqlPath = path.join(os.tmpdir(), `proventa-fresh-bootstrap-${Date.now()}.sql`);
    fs.writeFileSync(tmpSqlPath, baselineSql, 'utf8');

    console.log('[2/5] Applying baseline DDL via prisma db execute...');
    execFileSync(
      process.execPath,
      [prismaCli, 'db', 'execute', '--file', tmpSqlPath, '--url', targetUrl],
      { cwd: repoRoot, env: { ...process.env, DATABASE_URL: targetUrl, DIRECT_URL: targetUrl }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );

    console.log('[3/5] Applying non-Prisma partial/custom indexes and verifying Stage B migration idempotency...');
    // From 20261128001000_phase86_hardening_and_reports (partial UNIQUE index not expressible in Prisma schema)
    await prisma.$executeRawUnsafe(
      'CREATE UNIQUE INDEX IF NOT EXISTS "registry_properties_active_normalizedAddressKey_uq" ON "registry_properties"("normalizedAddressKey") WHERE "deletedAt" IS NULL'
    );
    // From 20261225_stage2d_distributed_rate_limit (custom coverage query index)
    await prisma.$executeRawUnsafe(
      'CREATE INDEX IF NOT EXISTS "idx_property_tx_avm_eligibility" ON "PropertyTransaction" ("localityId", "verificationStatus", "identityResolutionStatus", "isLatestVersion")'
    );
    const stageBMig = path.join(repoRoot, 'prisma/migrations/20261229_stageb_reconcile_historical_drift/migration.sql');
    if (fs.existsSync(stageBMig)) {
      execFileSync(
        process.execPath,
        [prismaCli, 'db', 'execute', '--file', stageBMig, '--url', targetUrl],
        { cwd: repoRoot, env: { ...process.env, DATABASE_URL: targetUrl, DIRECT_URL: targetUrl }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
      );
    }

    console.log('[4/5] Recording committed migration history via prisma migrate resolve --applied...');
    const migrationsDir = path.join(repoRoot, 'prisma/migrations');
    const migrationNames = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    for (const migName of migrationNames) {
      execFileSync(
        process.execPath,
        [prismaCli, 'migrate', 'resolve', '--applied', migName],
        { cwd: repoRoot, env: { ...process.env, DATABASE_URL: targetUrl, DIRECT_URL: targetUrl }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
      );
    }

    console.log(`[5/5] Recorded ${migrationNames.length} migrations. Verifying prisma migrate status...`);
    const statusOut = execFileSync(
      process.execPath,
      [prismaCli, 'migrate', 'status'],
      { cwd: repoRoot, env: { ...process.env, DATABASE_URL: targetUrl, DIRECT_URL: targetUrl }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );
    console.log(statusOut.trim());
  } finally {
    if (tmpSqlPath && fs.existsSync(tmpSqlPath)) {
      fs.unlinkSync(tmpSqlPath);
    }
    await prisma.$disconnect().catch(() => {});
  }
}

main().catch((err) => {
  console.error('BOOTSTRAP_ERROR:', err.message || err);
  process.exit(1);
});
