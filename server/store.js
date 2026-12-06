import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs from 'sql.js';
import { SAMPLE_CATALOGUE_TARGET, sampleCatalogue } from './sample-catalogue.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = process.env.DATABASE_PATH ? path.resolve(process.env.DATABASE_PATH) : path.join(dataDir, 'bahati.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const SQL = await initSqlJs({
  locateFile: (file) => path.resolve(dirname, '..', 'node_modules', 'sql.js', 'dist', file),
});
const database = fs.existsSync(dbPath) ? new SQL.Database(fs.readFileSync(dbPath)) : new SQL.Database();
let transactionDepth = 0;
function persist() {
  if (!transactionDepth) fs.writeFileSync(dbPath, Buffer.from(database.export()));
}
const db = {
  exec(sql) {
    database.exec(sql);
    persist();
  },
  transaction(callback) {
    database.run('BEGIN IMMEDIATE');
    transactionDepth += 1;
    let result;
    try {
      result = callback();
      database.run('COMMIT');
    } catch (error) {
      database.run('ROLLBACK');
      throw error;
    } finally {
      transactionDepth -= 1;
    }
    persist();
    return result;
  },
  prepare(sql) {
    return {
      get(...params) {
        const statement = database.prepare(sql);
        try {
          statement.bind(params);
          return statement.step() ? statement.getAsObject() : undefined;
        } finally {
          statement.free();
        }
      },
      all(...params) {
        const statement = database.prepare(sql);
        const rows = [];
        try {
          statement.bind(params);
          while (statement.step()) rows.push(statement.getAsObject());
          return rows;
        } finally {
          statement.free();
        }
      },
      run(...params) {
        database.run(sql, params);
        const changes = database.getRowsModified();
        const lastInsertRowid = database.exec('SELECT last_insert_rowid() AS id')[0]?.values[0]?.[0] ?? 0;
        persist();
        return { changes, lastInsertRowid };
      },
    };
  },
};
db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    price REAL NOT NULL,
    image TEXT NOT NULL DEFAULT '',
    sizes TEXT NOT NULL DEFAULT '[]',
    colours TEXT NOT NULL DEFAULT '[]',
    colour_images TEXT NOT NULL DEFAULT '{}',
    stock_quantity INTEGER CHECK (stock_quantity IS NULL OR stock_quantity >= 0),
    is_sample INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL DEFAULT '',
    customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    customer_email TEXT NOT NULL DEFAULT '',
    county TEXT NOT NULL DEFAULT '',
    town TEXT NOT NULL DEFAULT '',
    delivery_address TEXT NOT NULL DEFAULT '',
    delivery_instructions TEXT NOT NULL DEFAULT '',
    delivery_fee REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'whatsapp',
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    items TEXT NOT NULL,
    total REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    rating INTEGER NOT NULL,
    comment TEXT NOT NULL,
    approved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS wishlists (
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (customer_id, product_id)
  );
  CREATE TABLE IF NOT EXISTS business_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS newsletter_subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    consent INTEGER NOT NULL CHECK (consent = 1),
    created_at TEXT NOT NULL
  );
`);

const existingOrderColumns = new Set(database.exec('PRAGMA table_info(orders)')[0].values.map((row) => row[1]));
const existingProductColumns = new Set(database.exec('PRAGMA table_info(products)')[0].values.map((row) => row[1]));
if (!existingProductColumns.has('stock_quantity')) {
  database.exec('ALTER TABLE products ADD COLUMN stock_quantity INTEGER CHECK (stock_quantity IS NULL OR stock_quantity >= 0)');
}
if (!existingProductColumns.has('colour_images')) {
  database.exec("ALTER TABLE products ADD COLUMN colour_images TEXT NOT NULL DEFAULT '{}'");
}
const orderMigrations = [
  ['order_number', "TEXT NOT NULL DEFAULT ''"],
  ['customer_id', 'INTEGER REFERENCES customers(id) ON DELETE SET NULL'],
  ['customer_phone', "TEXT NOT NULL DEFAULT ''"],
  ['customer_email', "TEXT NOT NULL DEFAULT ''"],
  ['county', "TEXT NOT NULL DEFAULT ''"],
  ['town', "TEXT NOT NULL DEFAULT ''"],
  ['delivery_address', "TEXT NOT NULL DEFAULT ''"],
  ['delivery_instructions', "TEXT NOT NULL DEFAULT ''"],
  ['delivery_fee', 'REAL NOT NULL DEFAULT 0'],
  ['payment_method', "TEXT NOT NULL DEFAULT 'whatsapp'"],
  ['payment_status', "TEXT NOT NULL DEFAULT 'unpaid'"],
];
for (const [column, definition] of orderMigrations) {
  if (!existingOrderColumns.has(column)) database.exec(`ALTER TABLE orders ADD COLUMN ${column} ${definition}`);
}
database.exec('PRAGMA foreign_keys = ON');
persist();

const seed = [
  ['The Everyday Linen Shirt', 'Shirts & Tops', 'A relaxed, breathable linen blend for an effortless everyday look.', 3200, 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85', ['S', 'M', 'L', 'XL'], ['Ivory', 'Sand']],
  ['The City Tailored Trouser', 'Trousers & Jeans', 'A clean-cut, versatile trouser with a comfortable tailored fit.', 4500, 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85', ['30', '32', '34', '36'], ['Black', 'Stone']],
  ['The Occasion Midi Dress', 'Dresses', 'A timeless midi silhouette designed for moments worth dressing for.', 6800, 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=85', ['S', 'M', 'L'], ['Black', 'Olive']],
  ['The Modern Classic Blazer', "Men's Wear", 'A refined layer that moves easily from weekday to evening.', 8900, 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85', ['M', 'L', 'XL'], ['Charcoal', 'Navy']],
  ['The Weekend Leather Tote', 'Handbags & Accessories', 'An everyday carryall with a structured shape and considered details.', 5200, 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85', ['One size'], ['Tan', 'Black']],
  ['The City Walk Loafer', 'Shoes', 'A sleek, comfortable finish for workdays and weekends alike.', 6100, 'https://images.unsplash.com/photo-1533867617858-e7b97e060509?auto=format&fit=crop&w=900&q=85', ['38', '39', '40', '41', '42'], ['Black', 'Brown']],
  ['The Little Explorer Set', "Children's Fashion", 'A playful, comfortable outfit for everyday adventures.', 2500, 'https://images.unsplash.com/photo-1503919005314-30d93d07d823?auto=format&fit=crop&w=900&q=85', ['2-3Y', '4-5Y', '6-7Y'], ['Blue', 'Cream']],
  ['The Soft Form Top', "Women's Wear", 'An easy, polished essential with a softly draped fit.', 2900, 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85', ['S', 'M', 'L', 'XL'], ['Cream', 'Rose']],
  ['The New Season Edit', 'Fashion Collections', 'A considered mix of modern staples for a fresh seasonal wardrobe.', 7400, 'https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?auto=format&fit=crop&w=900&q=85', ['S', 'M', 'L'], ['Neutral']],
];
if (db.prepare('SELECT COUNT(*) AS count FROM products').get().count === 0) {
  const insert = db.prepare('INSERT INTO products (name, category, description, price, image, sizes, colours, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, 1)');
  seed.forEach((item) => insert.run(item[0], item[1], item[2], item[3], item[4], JSON.stringify(item[5]), JSON.stringify(item[6])));
} else if (!db.prepare('SELECT id FROM products WHERE name = ?').get('The Little Explorer Set')) {
  const childSample = seed.find((item) => item[0] === 'The Little Explorer Set');
  db.prepare('INSERT INTO products (name, category, description, price, image, sizes, colours, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
    .run(childSample[0], childSample[1], childSample[2], childSample[3], childSample[4], JSON.stringify(childSample[5]), JSON.stringify(childSample[6]));
}

let sampleCount = db.prepare('SELECT COUNT(*) AS count FROM products WHERE is_sample = 1').get().count;
if (sampleCount < SAMPLE_CATALOGUE_TARGET) {
  db.transaction(() => {
    const insert = db.prepare(`INSERT INTO products
      (name, category, description, price, image, sizes, colours, colour_images, stock_quantity, is_sample)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 1)`);
    for (const product of sampleCatalogue) {
      if (sampleCount >= SAMPLE_CATALOGUE_TARGET) break;
      if (db.prepare('SELECT id FROM products WHERE name = ?').get(product.name)) continue;
      insert.run(
        product.name,
        product.category,
        `${product.description} Demonstration listing only; verify this item, image, price, sizes, and colours before publishing.`,
        product.price,
        product.image,
        JSON.stringify(product.sizes),
        JSON.stringify(product.colours),
        JSON.stringify(product.colourImages),
      );
      sampleCount += 1;
    }
  });
}

const unavailableSampleImages = [
  ['photo-1566479179817-c0b5b4b4b1e6', 'photo-1566206091558-7f218b696731'],
  ['photo-1583743814966-8936f37f4678', 'photo-1576566588028-4147f3842f27'],
];
for (const [unavailable, replacement] of unavailableSampleImages) {
  db.prepare('UPDATE products SET image = REPLACE(image, ?, ?) WHERE is_sample = 1 AND image LIKE ?')
    .run(unavailable, replacement, `%${unavailable}%`);
}

export default db;
