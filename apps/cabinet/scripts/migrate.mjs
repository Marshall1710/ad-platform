import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const demoBanners = [
  ['demo-coffee', 'demo-coffee.png'],
  ['demo-headphones', 'demo-headphones.png'],
  ['demo-delivery', 'demo-delivery.png'],
];

const { Pool } = pg;
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const pool = new Pool({ connectionString: url });
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(587142901)');
  await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  for (const version of ['001_auth', '002_campaigns', '003_cabinet_interface']) {
    const applied = await client.query('SELECT 1 FROM schema_migrations WHERE version = $1', [version]);
    if (!applied.rowCount) {
      const sql = readFileSync(fileURLToPath(new URL(`../migrations/${version}.sql`, import.meta.url)), 'utf8');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', [version]);
      console.log(`Applied migration ${version}`);
    } else {
      console.log(`Migration ${version} already applied`);
    }
  }
  await seedDemoBanners(client);
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
  await pool.end();
}

async function seedDemoBanners(db) {
  const directory = new URL('../assets/demo-banners/', import.meta.url);
  for (const [key, file] of demoBanners) {
    const image = readFileSync(new URL(file, directory));
    assertBanner(key, image);
    await db.query(
      `insert into demo_banner (banner_key, image, content_type)
       values ($1, $2, 'image/png')
       on conflict (banner_key) do nothing`,
      [key, image],
    );
  }
  const stored = await db.query('select count(*)::int as count from demo_banner');
  if (stored.rows[0].count !== demoBanners.length) {
    throw new Error('Demo banner catalog must contain the three prepared images');
  }
}

function assertBanner(key, image) {
  const png = image.length > 24 && image[0] === 0x89 && image.toString('ascii', 1, 4) === 'PNG';
  const width = png ? image.readUInt32BE(16) : 0;
  const height = png ? image.readUInt32BE(20) : 0;
  if (!png || width !== 300 || height !== 250 || image.length > 1_048_576) {
    throw new Error(`Demo banner ${key} must be a PNG 300x250 up to 1 MiB`);
  }
}
