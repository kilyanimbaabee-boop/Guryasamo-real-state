import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
const uploadsDir = path.resolve(dataDir, 'uploads');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

export const UPLOADS_DIR = uploadsDir;
export const db = new Database(path.join(dataDir, 'guryasamo.db'));

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const derived = crypto.scryptSync(password, storedSalt, 64);
  const target = Buffer.from(storedHash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN', 'USER', 'AGENT')),
      full_name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE', 'INACTIVE')),
      must_change_password INTEGER NOT NULL DEFAULT 0,
      token_version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_single_admin ON users(role) WHERE role = 'ADMIN';

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS locations (
      id TEXT PRIMARY KEY,
      city TEXT UNIQUE NOT NULL,
      districts_json TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      full_name TEXT NOT NULL,
      title TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      email TEXT NOT NULL,
      city TEXT NOT NULL,
      bio TEXT NOT NULL,
      photo_url TEXT NOT NULL DEFAULT '',
      license_no TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      property_code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      listing_type TEXT NOT NULL CHECK(listing_type IN ('Sale', 'Rent')),
      price REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      address TEXT NOT NULL DEFAULT '',
      size_sqm REAL NOT NULL DEFAULT 0,
      bedrooms INTEGER NOT NULL DEFAULT 0,
      bathrooms INTEGER NOT NULL DEFAULT 0,
      facilities_json TEXT NOT NULL DEFAULT '[]',
      images_json TEXT NOT NULL DEFAULT '[]',
      owner_name TEXT NOT NULL DEFAULT '',
      owner_phone TEXT NOT NULL DEFAULT '',
      agent_id TEXT,
      listed_by_user_id TEXT,
      status TEXT NOT NULL DEFAULT 'Available' CHECK(status IN ('Available', 'Rented', 'Sold', 'Pending Approval', 'Rejected')),
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL,
      interest_type TEXT NOT NULL DEFAULT 'Buyer',
      budget_usd REAL NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      assigned_agent_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      property_title TEXT NOT NULL,
      user_id TEXT,
      sender_name TEXT NOT NULL,
      sender_email TEXT NOT NULL DEFAULT '',
      sender_phone TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'New' CHECK(status IN ('New', 'Contacted', 'Closed')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_properties (
      user_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, property_id)
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  syncAdminFromEnv();
  seedInitialData();
}

function syncAdminFromEnv() {
  const envPass = process.env.ADMIN_TEMP_PASSWORD?.trim();
  const envUsername = (process.env.ADMIN_USERNAME || 'Guryasamo').trim();
  if (!envPass) return;

  const now = new Date().toISOString();
  const existingAdmin = db
    .prepare("SELECT id, must_change_password FROM users WHERE role = 'ADMIN' LIMIT 1")
    .get() as { id: string; must_change_password: number } | undefined;

  const { hash, salt } = hashPassword(envPass);

  if (!existingAdmin) {
    db.prepare(`
      INSERT INTO users (
        id, username, password_hash, password_salt, role, full_name,
        email, phone, status, must_change_password, token_version, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'ADMIN', ?, ?, ?, 'ACTIVE', 1, 1, ?, ?)
    `).run(
      'admin-primary',
      envUsername,
      hash,
      salt,
      'System Administrator',
      'admin@guryasamo.so',
      '+252 61 500 4420',
      now,
      now
    );
  } else if (existingAdmin.must_change_password === 1) {
    db.prepare(`
      UPDATE users SET username = ?, password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?
    `).run(envUsername, hash, salt, now, existingAdmin.id);
  }
}

function seedInitialData() {
  const now = new Date().toISOString();

  // Settings
  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO system_settings (key, value_json, updated_at) VALUES (?, ?, ?)
  `);

  insertSetting.run(
    'branding',
    JSON.stringify({
      systemName: 'GURYASAMO',
      tagline: 'Find Your Dream Property.',
      primaryColor: '#102A43',
      secondaryColor: '#D4AF37',
      backgroundColor: '#FFFFFF',
      footerText: 'GURYASAMO Real Estate Management System — Connecting property owners, agents, buyers, and investors across Somalia.',
      logoUrl: '',
      faviconUrl: '',
    }),
    now
  );

  insertSetting.run(
    'homepage',
    JSON.stringify({
      headline: 'Find Your Dream Property Across Somalia',
      subtitle: 'Verified residential villas, modern apartments, commercial plazas, and titled land parcels across Mogadishu, Hargeisa, Garowe, Bosaso, and Kismayo.',
      ctaText: 'Explore Properties',
      ctaDestination: '/properties',
      heroImages: [
        {
          id: 'hero-1',
          url: '/src/assets/images/hero_mogadishu_villa_1796713209006.jpg',
          caption: 'Coastal Limestone Villa — Abdiaziz, Mogadishu',
        },
        {
          id: 'hero-2',
          url: '/src/assets/images/hero_hargeisa_estate_1796713208969.jpg',
          caption: 'Jigjiga Yar Executive Estate — Hargeisa',
        },
      ],
      featuredPropertyIds: ['prop-1', 'prop-2', 'prop-3', 'prop-4'],
      sections: {
        showFeatured: true,
        showCategories: true,
        showCities: true,
        showAgents: true,
      },
    }),
    now
  );

  insertSetting.run(
    'general',
    JSON.stringify({
      currency: 'USD',
      defaultLanguage: 'so',
      contactPhone: '+252 61 500 4420',
      whatsappNumber: '252615004420',
      email: 'info@guryasamo.so',
      officeAddress: 'Maka Al-Mukarama Road, Hodan District, Mogadishu, Somalia',
      socialLinks: {
        facebook: 'https://facebook.com/guryasamo',
        instagram: 'https://instagram.com/guryasamo',
        linkedin: 'https://linkedin.com/company/guryasamo',
        x: 'https://x.com/guryasamo',
      },
    }),
    now
  );

  // Categories
  const categoryList = [
    { id: 'cat-houses', name: 'Houses', description: 'Single-family residential homes across Somali neighborhoods.' },
    { id: 'cat-apartments', name: 'Apartments', description: 'Modern furnished and unfurnished city apartments.' },
    { id: 'cat-villas', name: 'Villas', description: 'Gated luxury villas with private courtyards and security.' },
    { id: 'cat-land', name: 'Land', description: 'Surveyed and titled residential, coastal, and commercial land plots.' },
    { id: 'cat-offices', name: 'Offices', description: 'Corporate office suites for NGOs, banks, and enterprises.' },
    { id: 'cat-commercial', name: 'Commercial Buildings', description: 'Multi-story commercial complexes and mixed-use towers.' },
    { id: 'cat-shops', name: 'Shops', description: 'High-footfall retail storefronts in main market corridors.' },
    { id: 'cat-warehouses', name: 'Warehouses', description: 'Logistics depots and port-adjacent storage facilities.' },
  ];
  const insertCat = db.prepare('INSERT OR IGNORE INTO categories (id, name, description, active) VALUES (?, ?, ?, 1)');
  for (const c of categoryList) {
    insertCat.run(c.id, c.name, c.description);
  }

  // Locations
  const locationList = [
    { id: 'loc-mogadishu', city: 'Mogadishu', districts: ['Hodan', 'Abdiaziz', 'Lido Beach', 'KM4 / Bole', 'Wadajir', 'Karan', 'Yaqshid'] },
    { id: 'loc-hargeisa', city: 'Hargeisa', districts: ['Jigjiga Yar', 'Masalaha', 'Shacabka', '26 June', 'Ibrahim Kodbur'] },
    { id: 'loc-garowe', city: 'Garowe', districts: ['Waberi', 'Hodan', '1st August', 'Israac'] },
    { id: 'loc-galkayo', city: 'Galkayo', districts: ['Garsoor', 'Horumar', 'Israac', 'Wadajir'] },
    { id: 'loc-bosaso', city: 'Bosaso', districts: ['New Bosaso', 'Raf iyo Raxo', 'Biyo Kulule', 'Laanta Hawada'] },
    { id: 'loc-kismayo', city: 'Kismayo', districts: ['Calanley', 'Farjano', 'Fanole', 'Gulwade'] },
    { id: 'loc-baidoa', city: 'Baidoa', districts: ['Isha', 'Horseed', 'Berdale', 'Howlwadaag'] },
    { id: 'loc-beledweyne', city: 'Beledweyne', districts: ['Howlwadaag', 'Kooshin', 'Bundaweyn', 'Xaawo Taako'] },
    { id: 'loc-other', city: 'Other Cities', districts: ['Berbera', 'Borama', 'Marka', 'Jowhar', 'Dhusamareb'] },
  ];
  const insertLoc = db.prepare('INSERT OR IGNORE INTO locations (id, city, districts_json, active) VALUES (?, ?, ?, 1)');
  for (const l of locationList) {
    insertLoc.run(l.id, l.city, JSON.stringify(l.districts));
  }

  // Agents
  const agentCount = (db.prepare('SELECT COUNT(*) as cnt FROM agents').get() as { cnt: number }).cnt;
  if (agentCount === 0) {
    const insertAgent = db.prepare(`
      INSERT INTO agents (id, user_id, full_name, title, phone, whatsapp, email, city, bio, photo_url, license_no, active, created_at)
      VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    insertAgent.run(
      'agent-1',
      'Abdirahman Warsame Farah',
      'Managing Director & Senior Property Advisor',
      '+252 61 522 1900',
      '252615221900',
      'abdirahman@guryasamo.so',
      'Mogadishu',
      'Over 14 years advising diaspora investors, diplomatic missions, and commercial developers across Banadir and coastal Somalia.',
      '/src/assets/images/agent_portrait_lead_1796713209261.jpg',
      'GS-LIC-001',
      now
    );
    insertAgent.run(
      'agent-2',
      'Halima Mohamed Hassan',
      'Residential & Diaspora Acquisitions Lead',
      '+252 63 418 7720',
      '252634187720',
      'halima@guryasamo.so',
      'Hargeisa',
      'Specializes in gated villas, residential estates, and verified title due diligence across Hargeisa and Berbera.',
      '',
      'GS-LIC-002',
      now
    );
    insertAgent.run(
      'agent-3',
      'Yusuf Ali Shire',
      'Commercial & Logistics Leasing Specialist',
      '+252 90 774 3310',
      '252907743310',
      'yusuf@guryasamo.so',
      'Bosaso',
      'Focused on commercial plazas, port-corridor warehouses, and multi-unit corporate office leases in Puntland.',
      '',
      'GS-LIC-003',
      now
    );
  }

  // Properties
  const propCount = (db.prepare('SELECT COUNT(*) as cnt FROM properties').get() as { cnt: number }).cnt;
  if (propCount === 0) {
    const insertProp = db.prepare(`
      INSERT INTO properties (
        id, property_code, title, description, category, listing_type, price, currency,
        city, district, address, size_sqm, bedrooms, bathrooms, facilities_json, images_json,
        owner_name, owner_phone, agent_id, listed_by_user_id, status, featured, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)
    `);

    const seedProps = [
      {
        id: 'prop-1',
        code: 'GS-1001',
        title: 'Lido Oceanfront Limestone Villa',
        desc: 'Architect-designed five-bedroom coastal villa steps from Lido Beach. Features reinforced concrete framing, shaded courtyard garden, standby solar-hybrid power system, pressurized borehole water, and perimeter security lodge.',
        cat: 'Villas',
        type: 'Sale',
        price: 420000,
        city: 'Mogadishu',
        district: 'Abdiaziz',
        addr: 'Lido Coastal Promenade, Plot 18',
        size: 650,
        beds: 5,
        baths: 6,
        facilities: ['Solar Power', 'Private Courtyard', '24/7 Security', 'Ocean View', 'Backup Generator', 'Parking (4 Cars)'],
        images: ['/src/assets/images/hero_mogadishu_villa_1796713209006.jpg', '/src/assets/images/property_coastal_apartment_1796713209295.jpg'],
        owner: 'Hodan Coastal Holdings',
        ownerPhone: '+252 61 501 2233',
        agentId: 'agent-1',
        status: 'Available',
        featured: 1,
      },
      {
        id: 'prop-2',
        code: 'GS-1002',
        title: 'Jigjiga Yar Sandstone Executive Residence',
        desc: 'Spacious family villa set on an elevated 800 sqm compound in Jigjiga Yar. Open veranda overlooking landscaped gardens, modern fitted kitchen, guest annex, and paved driveway.',
        cat: 'Houses',
        type: 'Sale',
        price: 285000,
        city: 'Hargeisa',
        district: 'Jigjiga Yar',
        addr: 'Street 14, Jigjiga Yar North',
        size: 800,
        beds: 4,
        baths: 4,
        facilities: ['Landscaped Garden', 'Guest Annex', 'Borehole Water', 'Solar Water Heater', 'Paved Driveway'],
        images: ['/src/assets/images/hero_hargeisa_estate_1796713208969.jpg', '/src/assets/images/property_coastal_apartment_1796713209295.jpg'],
        owner: 'Ibrahim Farah Estate',
        ownerPhone: '+252 63 402 8810',
        agentId: 'agent-2',
        status: 'Available',
        featured: 1,
      },
      {
        id: 'prop-3',
        code: 'GS-1003',
        title: 'KM4 Diplomatic Sea-View Penthouse Apartment',
        desc: 'Bright furnished executive apartment offering panoramic coastal views, travertine flooring, sound-insulated double glazing, fiber internet readiness, and dedicated security reception.',
        cat: 'Apartments',
        type: 'Rent',
        price: 1850,
        city: 'Mogadishu',
        district: 'Hodan',
        addr: 'Maka Al-Mukarama Ave, KM4 Tower Floor 6',
        size: 210,
        beds: 3,
        baths: 3,
        facilities: ['Furnished', 'Fiber Internet', 'Elevator', '24/7 Security', 'Backup Power', 'Balcony'],
        images: ['/src/assets/images/property_coastal_apartment_1796713209295.jpg', '/src/assets/images/hero_mogadishu_villa_1796713209006.jpg'],
        owner: 'Banadir Residences Ltd',
        ownerPhone: '+252 61 540 9901',
        agentId: 'agent-1',
        status: 'Available',
        featured: 1,
      },
      {
        id: 'prop-4',
        code: 'GS-1004',
        title: 'Bakaaro & KM4 Corporate Commercial Plaza',
        desc: 'Grade-A multi-story commercial building suited for banking headquarters, telecom flagships, or international agency offices. Includes ground-floor retail bays and basement parking.',
        cat: 'Commercial Buildings',
        type: 'Rent',
        price: 6500,
        city: 'Mogadishu',
        district: 'KM4 / Bole',
        addr: 'Airport Link Road, Block C',
        size: 1200,
        beds: 0,
        baths: 8,
        facilities: ['Central AC', 'Elevator', 'Underground Parking', 'Standby Generator', 'Fire Safety System'],
        images: ['/src/assets/images/property_commercial_plaza_1796713209259.jpg'],
        owner: 'Somali Commerce Group',
        ownerPhone: '+252 61 590 1122',
        agentId: 'agent-1',
        status: 'Available',
        featured: 1,
      },
      {
        id: 'prop-5',
        code: 'GS-1005',
        title: 'Surveyed Coastal Development Land — Bosaso',
        desc: 'Clean, municipality-registered coastal parcel ready for resort, residential compound, or commercial warehouse development. Direct paved road frontage with utility poles along perimeter.',
        cat: 'Land',
        type: 'Sale',
        price: 145000,
        city: 'Bosaso',
        district: 'New Bosaso',
        addr: 'Coastal Ring Road, Plot 42',
        size: 2400,
        beds: 0,
        baths: 0,
        facilities: ['Deed Verified', 'Paved Access Road', 'Perimeter Surveyed', 'Electricity Nearby'],
        images: ['/src/assets/images/property_land_parcel_1796713209385.jpg'],
        owner: 'Bari Land Trust',
        ownerPhone: '+252 90 711 4500',
        agentId: 'agent-3',
        status: 'Available',
        featured: 0,
      },
      {
        id: 'prop-6',
        code: 'GS-1006',
        title: 'Garowe Ministry Corridor Office Suite',
        desc: 'Turnkey second-floor corporate office suite in central Garowe with reception, boardroom, four private offices, and reliable solar power backup.',
        cat: 'Offices',
        type: 'Rent',
        price: 1400,
        city: 'Garowe',
        district: 'Waberi',
        addr: 'Sodonka Road, Nugaal Plaza',
        size: 280,
        beds: 0,
        baths: 2,
        facilities: ['Conference Room', 'Solar Backup', 'Fiber Ready', 'Parking'],
        images: ['/src/assets/images/property_commercial_plaza_1796713209259.jpg'],
        owner: 'Nugaal Properties',
        ownerPhone: '+252 90 755 8820',
        agentId: 'agent-3',
        status: 'Available',
        featured: 0,
      },
      {
        id: 'prop-7',
        code: 'GS-1007',
        title: 'Kismayo Calanley Retail Shopfront',
        desc: 'High-visibility ground-level shop with reinforced shutter doors and rear storage room along the main commercial avenue in Calanley.',
        cat: 'Shops',
        type: 'Rent',
        price: 650,
        city: 'Kismayo',
        district: 'Calanley',
        addr: 'Calanley Market Street 7',
        size: 95,
        beds: 0,
        baths: 1,
        facilities: ['Main Street Frontage', 'Storage Room', 'Security Shutters'],
        images: ['/src/assets/images/property_commercial_plaza_1796713209259.jpg'],
        owner: 'Jubba Retail Partners',
        ownerPhone: '+252 61 588 3104',
        agentId: 'agent-1',
        status: 'Available',
        featured: 0,
      },
      {
        id: 'prop-8',
        code: 'GS-1008',
        title: 'Galkayo Logistics & Bonded Warehouse',
        desc: 'Clear-span steel warehouse with high truck loading bay, 24-hour guardhouse, and fenced container yard.',
        cat: 'Warehouses',
        type: 'Rent',
        price: 3200,
        city: 'Galkayo',
        district: 'Horumar',
        addr: 'Northern Logistics Highway, Gate 3',
        size: 1500,
        beds: 0,
        baths: 2,
        facilities: ['Loading Bay', 'Container Yard', 'Guardhouse', 'High Ceiling'],
        images: ['/src/assets/images/property_land_parcel_1796713209385.jpg'],
        owner: 'Mudug Freight & Storage',
        ownerPhone: '+252 90 722 9044',
        agentId: 'agent-3',
        status: 'Pending Approval',
        featured: 0,
      },
    ];

    for (const p of seedProps) {
      insertProp.run(
        p.id,
        p.code,
        p.title,
        p.desc,
        p.cat,
        p.type,
        p.price,
        'USD',
        p.city,
        p.district,
        p.addr,
        p.size,
        p.beds,
        p.baths,
        JSON.stringify(p.facilities),
        JSON.stringify(p.images),
        p.owner,
        p.ownerPhone,
        p.agentId,
        p.status,
        p.featured,
        now,
        now
      );
    }
  }

  // Customers
  const custCount = (db.prepare('SELECT COUNT(*) as cnt FROM customers').get() as { cnt: number }).cnt;
  if (custCount === 0) {
    const insertCust = db.prepare(`
      INSERT INTO customers (id, full_name, phone, email, city, interest_type, budget_usd, notes, assigned_agent_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertCust.run('cust-1', 'Fadumo Osman Egal', '+252 61 533 2109', 'fadumo.egal@example.so', 'Mogadishu', 'Buyer', 350000, 'Seeking oceanfront villa in Abdiaziz or Hodan.', 'agent-1', now);
    insertCust.run('cust-2', 'Mohamed Nur Jama', '+252 63 441 9082', 'mnur@example.so', 'Hargeisa', 'Investor', 200000, 'Interested in Jigjiga Yar residential plots.', 'agent-2', now);
    insertCust.run('cust-3', 'East Africa Logistics NGO', '+252 90 788 1102', 'ops@ealogistics.org', 'Garowe', 'Renter', 2500, 'Long-term corporate office lease.', 'agent-3', now);
  }

  // Inquiries
  const inqCount = (db.prepare('SELECT COUNT(*) as cnt FROM inquiries').get() as { cnt: number }).cnt;
  if (inqCount === 0) {
    const insertInq = db.prepare(`
      INSERT INTO inquiries (id, property_id, property_title, user_id, sender_name, sender_email, sender_phone, message, status, created_at)
      VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
    `);
    insertInq.run('inq-1', 'prop-1', 'Lido Oceanfront Limestone Villa', 'Sahra Ahmed Warsame', 'sahra.w@example.so', '+252 61 577 8890', 'Please share deed documentation details and viewing times for this Friday morning.', 'New', now);
    insertInq.run('inq-2', 'prop-3', 'KM4 Diplomatic Sea-View Penthouse Apartment', 'Khadar Hassan Ali', 'khadar@example.so', '+252 61 512 4401', 'Is a 12-month corporate lease with diplomatic security clearance available?', 'Contacted', now);
  }
}
