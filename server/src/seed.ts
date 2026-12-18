import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { Product } from './models/Product';
import { Category } from './models/Category';
import { Page } from './models/Page';
import { Setting } from './models/Setting';
import { User } from './models/User';
import { DEFAULT_SETTINGS } from './data/defaults';

// server/src/data/seed — resolves the same from src/ (dev) and dist/ (production build),
// because tsc does not copy the JSON files into dist.
const SEED_DIR = path.resolve(__dirname, '..', 'src', 'data', 'seed');

const readSeed = <T>(file: string, fallback: T): T => {
  try {
    return JSON.parse(fs.readFileSync(path.join(SEED_DIR, file), 'utf-8')) as T;
  } catch {
    return fallback;
  }
};

/** Creates or refreshes the admin account from ADMIN_EMAIL / ADMIN_PASSWORD. */
const ensureAdmin = async () => {
  let email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  let password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    if (process.env.NODE_ENV === 'production') {
      console.warn('⚠️  ADMIN_EMAIL / ADMIN_PASSWORD not set — no admin account was created.');
      return;
    }
    email = 'admin@callforcake.com';
    password = 'Admin@1234';
  }
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
    }
    return;
  }
  await User.create({ email, password: await bcrypt.hash(password, 10), firstName: 'Admin', displayName: 'Admin', role: 'admin' });
  console.log(`👤 Admin account created: ${email}${process.env.ADMIN_PASSWORD ? '' : ' / Admin@1234 (development default)'}`);
};

/**
 * Loads the migrated WooCommerce data into an empty database.
 * With `force`, catalogue, pages and settings are replaced (orders and users are kept).
 */
export const seedInitialData = async (force = false): Promise<void> => {
  const hasProducts = await Product.estimatedDocumentCount();
  if (hasProducts && !force) {
    await ensureAdmin();
    return;
  }
  console.log('🌱 Seeding catalogue from src/data/seed …');

  const categories = readSeed<Record<string, unknown>[]>('categories.json', []);
  const products = readSeed<Record<string, unknown>[]>('products.json', []);
  const pages = readSeed<Record<string, unknown>[]>('pages.json', []);
  const slides = readSeed<Record<string, unknown>[]>('slides.json', []);

  if (force) {
    await Promise.all([Product.deleteMany({}), Category.deleteMany({}), Page.deleteMany({}), Setting.deleteMany({})]);
  }
  await Category.insertMany(categories);
  // create() (not insertMany) so the price-range hook runs for each product.
  await Product.create(products);
  await Page.insertMany(pages);
  await Setting.create({ key: 'site', ...DEFAULT_SETTINGS, ...(slides.length ? { slides } : {}) });
  console.log(`   ${products.length} products, ${categories.length} categories, ${pages.length} pages`);
  await ensureAdmin();
};

// CLI: `npm run seed` (tsx src/seed.ts --force)
if (require.main === module) {
  (async () => {
    const { connectDB, disconnectDB } = await import('./config/db');
    await connectDB();
    await seedInitialData(process.argv.includes('--force'));
    await disconnectDB();
    console.log('✅ Seed complete');
    process.exit(0);
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
