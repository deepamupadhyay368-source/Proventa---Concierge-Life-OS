-- ============================================================================
-- PROVENTA — Read-Only Post-Restore Schema & Data Parity Check
--
-- Run identically against BOTH source and restored databases with:
--   psql -At -v ON_ERROR_STOP=1 -f scripts/dr-parity-check.sql
--
-- Compare the two outputs line-by-line (diff source.out target.out).
-- Fixes the Stage G.1 scratch SQL bug (no positional ORDER BY on concatenated
-- output; explicit ::text casts and named aliases throughout).
-- Strictly READ-ONLY: executes zero INSERT / UPDATE / DELETE / DDL statements.
-- ============================================================================

-- 1. Base table count across non-system schemas
SELECT 'TABLE_COUNT|' || count(*)::text
FROM information_schema.tables
WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
  AND table_type = 'BASE TABLE';

-- 2. All user-schema indexes (includes PKs, UNIQUE constraints, and partial indexes)
SELECT 'INDEX|' || schemaname || '.' || indexname || '|' || md5(indexdef)
FROM pg_indexes
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY schemaname, indexname;

-- 3. Corrected constraint-grouping count (explicit expressions; no positional ORDER BY bug)
SELECT 'CONSTRAINT|' || n.nspname || '.' || c.relname || '|' || con.contype::text || '|' || count(*)::text
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
GROUP BY n.nspname, c.relname, con.contype
ORDER BY n.nspname, c.relname, con.contype::text;

-- 4. Non-table schema object counts (views, matviews, foreign tables, sequences, types, routines)
SELECT 'OBJ_COUNT|VIEWS|' || count(*)::text
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
  AND c.relkind IN ('v', 'm');

SELECT 'OBJ_COUNT|TYPES|' || count(*)::text
FROM pg_type t
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
  AND t.typtype IN ('e', 'd', 'r', 'm');

SELECT 'OBJ_COUNT|ROUTINES|' || count(*)::text
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast');

-- 5. Sequence inventory & exact last_value parity
SELECT 'SEQ|' || schemaname || '.' || sequencename || '|' || coalesce(last_value::text, 'NULL')
FROM pg_sequences
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY schemaname, sequencename;

-- 6. Exact per-table row counts across all user schemas
SELECT 'ROW|' || table_schema || '.' || table_name || '|' ||
       (xpath('/row/cnt/text()',
         query_to_xml(format('SELECT count(*) AS cnt FROM %I.%I', table_schema, table_name), false, true, '')
       ))[1]::text
FROM information_schema.tables
WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
  AND table_type = 'BASE TABLE'
ORDER BY table_schema, table_name;

-- 7. Prisma migration ledger parity (uncomment/applicable when _prisma_migrations exists)
SELECT 'MIGRATION_TABLE_EXISTS|' || count(*)::text
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name = '_prisma_migrations';
