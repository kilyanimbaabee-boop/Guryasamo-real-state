import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  UPLOADS_DIR,
  db,
  hashPassword,
  initializeDatabase,
  verifyPassword,
} from './server/db.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  requirePasswordChanged,
  sanitizeUserRow,
  signSessionToken,
} from './server/auth.ts';
import type { AuthRequest } from './server/auth.ts';

initializeDatabase();

const app = express();
const PORT = process.env.NODE_ENV === 'production' ? Number(process.env.PORT || 3000) : 3000;

app.use(express.json({ limit: '2mb' }));

// Security headers for uploaded static files
app.use('/uploads', (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
}, express.static(UPLOADS_DIR));

// Multer configuration for validated image uploads
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/x-icon': '.ico',
  'image/vnd.microsoft.icon': '.ico',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] || '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Unsupported file type. Upload JPEG, PNG, WebP, SVG, or ICO images only.'));
      return;
    }
    cb(null, true);
  },
});

function formatPropertyRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    propertyCode: String(row.property_code),
    title: String(row.title),
    description: String(row.description),
    category: String(row.category),
    listingType: String(row.listing_type) as 'Sale' | 'Rent',
    price: Number(row.price),
    currency: String(row.currency),
    city: String(row.city),
    district: String(row.district),
    address: String(row.address || ''),
    sizeSqm: Number(row.size_sqm || 0),
    bedrooms: Number(row.bedrooms || 0),
    bathrooms: Number(row.bathrooms || 0),
    facilities: JSON.parse(String(row.facilities_json || '[]')) as string[],
    images: JSON.parse(String(row.images_json || '[]')) as string[],
    ownerName: String(row.owner_name || ''),
    ownerPhone: String(row.owner_phone || ''),
    agentId: row.agent_id ? String(row.agent_id) : null,
    listedByUserId: row.listed_by_user_id ? String(row.listed_by_user_id) : null,
    status: String(row.status),
    featured: Number(row.featured) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

// ==========================================
// PUBLIC SETTINGS & HEALTH
// ==========================================
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/settings/public', (_req, res) => {
  const rows = db.prepare('SELECT key, value_json FROM system_settings').all() as { key: string; value_json: string }[];
  const result: Record<string, unknown> = {};
  for (const row of rows) {
    result[row.key] = JSON.parse(row.value_json);
  }
  res.json(result);
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================
app.get('/api/auth/admin-status', (_req, res) => {
  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1").get();
  res.json({
    needsBootstrap: !adminRow,
    defaultUsername: (process.env.ADMIN_USERNAME || 'Guryasamo').trim(),
  });
});

app.post('/api/auth/bootstrap-admin', (req, res) => {
  const body = req.body as { username?: unknown; password?: unknown; requirePasswordChange?: unknown };
  const username = typeof body.username === 'string' && body.username.trim().length >= 2
    ? body.username.trim()
    : (process.env.ADMIN_USERNAME || 'Guryasamo').trim();
  const password = typeof body.password === 'string' ? body.password : '';
  const mustChange = body.requirePasswordChange === true ? 1 : 0;

  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Administrator password must be between 8 and 128 characters.' });
    return;
  }
  if (!/^[a-zA-Z0-9_.-]{2,40}$/.test(username)) {
    res.status(400).json({ error: 'Username must be 2–40 alphanumeric, dot, dash, or underscore characters.' });
    return;
  }

  const now = new Date().toISOString();
  const { hash, salt } = hashPassword(password);

  try {
    const createAdminTx = db.transaction(() => {
      const existing = db.prepare("SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1").get();
      if (existing) {
        return null;
      }
      const id = 'admin-primary';
      db.prepare(`
        INSERT INTO users (
          id, username, password_hash, password_salt, role, full_name,
          email, phone, status, must_change_password, token_version, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'ADMIN', ?, ?, ?, 'ACTIVE', ?, 1, ?, ?)
      `).run(id, username, hash, salt, 'System Administrator', 'admin@guryasamo.so', '+252 61 500 4420', mustChange, now, now);

      return db.prepare('SELECT id, username, role, full_name, email, phone, avatar_url, status, must_change_password, token_version, created_at FROM users WHERE id = ?').get(id) as Record<string, unknown>;
    });

    const created = createAdminTx();
    if (!created) {
      res.status(409).json({ error: 'Administrator account is already initialized. Please sign in.' });
      return;
    }

    const token = signSessionToken({
      id: String(created.id),
      role: String(created.role),
      token_version: Number(created.token_version),
    });

    res.status(201).json({ token, user: sanitizeUserRow(created) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to initialize administrator.';
    res.status(400).json({ error: message });
  }
});

app.post('/api/auth/login', (req, res) => {
  const body = req.body as { username?: unknown; password?: unknown; expectedRole?: unknown };
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const expectedRole = typeof body.expectedRole === 'string' ? body.expectedRole : '';

  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  const userRow = db
    .prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1')
    .get(username) as Record<string, unknown> | undefined;

  if (!userRow || !verifyPassword(password, String(userRow.password_hash), String(userRow.password_salt))) {
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }

  if (userRow.status !== 'ACTIVE') {
    res.status(403).json({ error: 'This account is deactivated. Contact the administrator.' });
    return;
  }

  if (expectedRole === 'ADMIN' && userRow.role !== 'ADMIN') {
    res.status(403).json({ error: 'Access denied. Administrator credentials are required.' });
    return;
  }

  const token = signSessionToken({
    id: String(userRow.id),
    role: String(userRow.role),
    token_version: Number(userRow.token_version),
  });

  res.json({ token, user: sanitizeUserRow(userRow) });
});

app.post('/api/auth/register', (req, res) => {
  const body = req.body as { username?: unknown; password?: unknown; fullName?: unknown; email?: unknown; phone?: unknown };
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
  const email = typeof body.email === 'string' ? body.email.trim().slice(0, 160) : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';

  if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) {
    res.status(400).json({ error: 'Username must be 3–40 letters, numbers, dots, dashes, or underscores.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)').get(username);
  if (existing) {
    res.status(409).json({ error: 'Username is already taken.' });
    return;
  }

  const now = new Date().toISOString();
  const id = `user-${crypto.randomUUID()}`;
  const { hash, salt } = hashPassword(password);

  // Strictly enforce USER role on public registration
  db.prepare(`
    INSERT INTO users (
      id, username, password_hash, password_salt, role, full_name,
      email, phone, status, must_change_password, token_version, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 'USER', ?, ?, ?, 'ACTIVE', 0, 1, ?, ?)
  `).run(id, username, hash, salt, fullName || username, email, phone, now, now);

  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
  const token = signSessionToken({ id, role: 'USER', token_version: 1 });
  res.status(201).json({ token, user: sanitizeUserRow(created) });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.authUser });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthRequest, res) => {
  const user = req.authUser!;
  const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    return;
  }
  if (currentPassword === newPassword) {
    res.status(400).json({ error: 'New password must be different from your current password.' });
    return;
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>;
  if (!verifyPassword(currentPassword, String(userRow.password_hash), String(userRow.password_salt))) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const { hash, salt } = hashPassword(newPassword);
  const now = new Date().toISOString();
  const nextVersion = Number(userRow.token_version) + 1;

  db.prepare(`
    UPDATE users
    SET password_hash = ?, password_salt = ?, must_change_password = 0, token_version = ?, updated_at = ?
    WHERE id = ?
  `).run(hash, salt, nextVersion, now, user.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>;
  const token = signSessionToken({ id: user.id, role: user.role, token_version: nextVersion });
  res.json({ token, user: sanitizeUserRow(updated) });
});

app.patch('/api/account/profile', requireAuth, requirePasswordChanged, (req: AuthRequest, res) => {
  const user = req.authUser!;
  const body = req.body as { fullName?: unknown; email?: unknown; phone?: unknown };
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : user.fullName;
  const email = typeof body.email === 'string' ? body.email.trim().slice(0, 160) : user.email;
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : user.phone;
  const now = new Date().toISOString();

  db.prepare('UPDATE users SET full_name = ?, email = ?, phone = ?, updated_at = ? WHERE id = ?').run(
    fullName,
    email,
    phone,
    now,
    user.id
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>;
  res.json({ user: sanitizeUserRow(updated) });
});

app.post('/api/auth/logout', requireAuth, (req: AuthRequest, res) => {
  const user = req.authUser!;
  db.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?').run(user.id);
  res.json({ ok: true });
});

// ==========================================
// IMAGE UPLOAD ENDPOINT (AUTHENTICATED)
// ==========================================
app.post('/api/uploads', requireAuth, requirePasswordChanged, (req: AuthRequest, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No image file provided.' });
      return;
    }
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  });
});

app.delete('/api/uploads', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const body = req.body as { url?: unknown };
  const url = typeof body.url === 'string' ? body.url : '';
  if (!url.startsWith('/uploads/')) {
    res.json({ ok: true });
    return;
  }
  const filename = path.basename(url);
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }
  if (fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
  res.json({ ok: true });
});

// ==========================================
// PROPERTIES ROUTES
// ==========================================
app.get('/api/properties', optionalAuth, (req: AuthRequest, res) => {
  const {
    city,
    district,
    category,
    listingType,
    minPrice,
    maxPrice,
    bedrooms,
    bathrooms,
    minSize,
    status,
    search,
    featured,
    mine,
  } = req.query;

  const conditions: string[] = [];
  const params: unknown[] = [];

  const isAdmin = req.authUser?.role === 'ADMIN';
  if (mine === 'true' && req.authUser) {
    conditions.push('listed_by_user_id = ?');
    params.push(req.authUser.id);
  } else if (!isAdmin) {
    conditions.push("status = 'Available'");
  } else if (typeof status === 'string' && status && status !== 'All') {
    conditions.push('status = ?');
    params.push(status);
  }

  if (typeof city === 'string' && city && city !== 'All') {
    conditions.push('city = ?');
    params.push(city);
  }
  if (typeof district === 'string' && district && district !== 'All') {
    conditions.push('district = ?');
    params.push(district);
  }
  if (typeof category === 'string' && category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (typeof listingType === 'string' && listingType && listingType !== 'All') {
    conditions.push('listing_type = ?');
    params.push(listingType);
  }
  if (typeof minPrice === 'string' && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
    conditions.push('price >= ?');
    params.push(Number(minPrice));
  }
  if (typeof maxPrice === 'string' && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
    conditions.push('price <= ?');
    params.push(Number(maxPrice));
  }
  if (typeof bedrooms === 'string' && bedrooms !== '' && !Number.isNaN(Number(bedrooms))) {
    conditions.push('bedrooms >= ?');
    params.push(Number(bedrooms));
  }
  if (typeof bathrooms === 'string' && bathrooms !== '' && !Number.isNaN(Number(bathrooms))) {
    conditions.push('bathrooms >= ?');
    params.push(Number(bathrooms));
  }
  if (typeof minSize === 'string' && minSize !== '' && !Number.isNaN(Number(minSize))) {
    conditions.push('size_sqm >= ?');
    params.push(Number(minSize));
  }
  if (featured === 'true') {
    conditions.push('featured = 1');
  }
  if (typeof search === 'string' && search.trim()) {
    conditions.push('(title LIKE ? OR description LIKE ? OR city LIKE ? OR district LIKE ? OR property_code LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q, q);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM properties ${whereSql} ORDER BY featured DESC, created_at DESC LIMIT 200`).all(...params) as Record<string, unknown>[];

  const agents = db.prepare('SELECT id, full_name, title, phone, whatsapp, email, city, photo_url FROM agents').all() as Record<string, unknown>[];
  const agentMap = new Map(agents.map((a) => [String(a.id), {
    id: String(a.id),
    fullName: String(a.full_name),
    title: String(a.title),
    phone: String(a.phone),
    whatsapp: String(a.whatsapp),
    email: String(a.email),
    city: String(a.city),
    photoUrl: String(a.photo_url || ''),
  }]));

  res.json({
    properties: rows.map((row) => ({
      ...formatPropertyRow(row),
      agent: row.agent_id ? agentMap.get(String(row.agent_id)) || null : null,
    })),
  });
});

app.get('/api/properties/:id', optionalAuth, (req: AuthRequest, res) => {
  const row = db.prepare('SELECT * FROM properties WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }

  const isAdmin = req.authUser?.role === 'ADMIN';
  const isOwner = req.authUser && row.listed_by_user_id === req.authUser.id;
  if (row.status !== 'Available' && !isAdmin && !isOwner) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }

  const agentRow = row.agent_id
    ? (db.prepare('SELECT id, full_name, title, phone, whatsapp, email, city, photo_url FROM agents WHERE id = ?').get(row.agent_id) as Record<string, unknown> | undefined)
    : undefined;

  const similarRows = db
    .prepare("SELECT * FROM properties WHERE id != ? AND status = 'Available' AND (city = ? OR category = ?) ORDER BY featured DESC LIMIT 3")
    .all(row.id, row.city, row.category) as Record<string, unknown>[];

  res.json({
    property: {
      ...formatPropertyRow(row),
      agent: agentRow
        ? {
            id: String(agentRow.id),
            fullName: String(agentRow.full_name),
            title: String(agentRow.title),
            phone: String(agentRow.phone),
            whatsapp: String(agentRow.whatsapp),
            email: String(agentRow.email),
            city: String(agentRow.city),
            photoUrl: String(agentRow.photo_url || ''),
          }
        : null,
    },
    similar: similarRows.map(formatPropertyRow),
  });
});

app.post('/api/properties', requireAuth, requirePasswordChanged, (req: AuthRequest, res) => {
  const user = req.authUser!;
  const body = req.body as Record<string, unknown>;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const listingType = body.listingType === 'Rent' ? 'Rent' : 'Sale';
  const price = Number(body.price);
  const currency = body.currency === 'SOS' ? 'SOS' : 'USD';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  const district = typeof body.district === 'string' ? body.district.trim() : '';
  const address = typeof body.address === 'string' ? body.address.trim().slice(0, 200) : '';
  const sizeSqm = Number(body.sizeSqm || 0);
  const bedrooms = Math.max(0, Math.floor(Number(body.bedrooms || 0)));
  const bathrooms = Math.max(0, Math.floor(Number(body.bathrooms || 0)));
  const facilities = Array.isArray(body.facilities)
    ? body.facilities.filter((f): f is string => typeof f === 'string').slice(0, 20)
    : [];
  const images = Array.isArray(body.images)
    ? body.images.filter((i): i is string => typeof i === 'string').slice(0, 12)
    : [];
  const ownerName = typeof body.ownerName === 'string' ? body.ownerName.trim().slice(0, 120) : user.fullName;
  const ownerPhone = typeof body.ownerPhone === 'string' ? body.ownerPhone.trim().slice(0, 40) : user.phone;
  const agentId = typeof body.agentId === 'string' && body.agentId ? body.agentId : 'agent-1';
  const featured = user.role === 'ADMIN' && body.featured === true ? 1 : 0;

  if (title.length < 3 || description.length < 10 || !category || !city || !district || Number.isNaN(price) || price < 0) {
    res.status(400).json({ error: 'Please complete all required property fields (title, description, category, price, city, district).' });
    return;
  }

  const allowedStatuses = new Set(['Available', 'Rented', 'Sold', 'Pending Approval', 'Rejected']);
  const requestedStatus = typeof body.status === 'string' && allowedStatuses.has(body.status) ? body.status : 'Available';
  // Non-admins always submit into Pending Approval
  const status = user.role === 'ADMIN' ? requestedStatus : 'Pending Approval';

  const id = `prop-${crypto.randomUUID()}`;
  const codeNum = Math.floor(1000 + Math.random() * 9000);
  const propertyCode = `GS-${codeNum}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO properties (
      id, property_code, title, description, category, listing_type, price, currency,
      city, district, address, size_sqm, bedrooms, bathrooms, facilities_json, images_json,
      owner_name, owner_phone, agent_id, listed_by_user_id, status, featured, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    propertyCode,
    title.slice(0, 160),
    description.slice(0, 4000),
    category,
    listingType,
    price,
    currency,
    city,
    district,
    address,
    sizeSqm,
    bedrooms,
    bathrooms,
    JSON.stringify(facilities),
    JSON.stringify(images),
    ownerName,
    ownerPhone,
    agentId,
    user.id,
    status,
    featured,
    now,
    now
  );

  const created = db.prepare('SELECT * FROM properties WHERE id = ?').get(id) as Record<string, unknown>;
  res.status(201).json({ property: formatPropertyRow(created) });
});

app.patch('/api/properties/:id', requireAuth, requirePasswordChanged, (req: AuthRequest, res) => {
  const user = req.authUser!;
  const existing = db.prepare('SELECT * FROM properties WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }

  const isAdmin = user.role === 'ADMIN';
  const isOwner = existing.listed_by_user_id === user.id;
  if (!isAdmin && !isOwner) {
    res.status(403).json({ error: 'You do not have permission to modify this property.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const now = new Date().toISOString();

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : String(existing.title);
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 4000) : String(existing.description);
  const category = typeof body.category === 'string' ? body.category.trim() : String(existing.category);
  const listingType = body.listingType === 'Rent' || body.listingType === 'Sale' ? body.listingType : String(existing.listing_type);
  const price = body.price !== undefined && !Number.isNaN(Number(body.price)) ? Number(body.price) : Number(existing.price);
  const currency = body.currency === 'SOS' || body.currency === 'USD' ? body.currency : String(existing.currency);
  const city = typeof body.city === 'string' ? body.city.trim() : String(existing.city);
  const district = typeof body.district === 'string' ? body.district.trim() : String(existing.district);
  const address = typeof body.address === 'string' ? body.address.trim().slice(0, 200) : String(existing.address);
  const sizeSqm = body.sizeSqm !== undefined ? Number(body.sizeSqm) : Number(existing.size_sqm);
  const bedrooms = body.bedrooms !== undefined ? Math.max(0, Math.floor(Number(body.bedrooms))) : Number(existing.bedrooms);
  const bathrooms = body.bathrooms !== undefined ? Math.max(0, Math.floor(Number(body.bathrooms))) : Number(existing.bathrooms);
  const facilities = Array.isArray(body.facilities)
    ? body.facilities.filter((f): f is string => typeof f === 'string').slice(0, 20)
    : (JSON.parse(String(existing.facilities_json || '[]')) as string[]);
  const images = Array.isArray(body.images)
    ? body.images.filter((i): i is string => typeof i === 'string').slice(0, 12)
    : (JSON.parse(String(existing.images_json || '[]')) as string[]);
  const ownerName = typeof body.ownerName === 'string' ? body.ownerName.trim() : String(existing.owner_name);
  const ownerPhone = typeof body.ownerPhone === 'string' ? body.ownerPhone.trim() : String(existing.owner_phone);
  const agentId = typeof body.agentId === 'string' ? body.agentId : (existing.agent_id ? String(existing.agent_id) : null);

  // Only Admin can change approval status or featured flag
  const allowedStatuses = new Set(['Available', 'Rented', 'Sold', 'Pending Approval', 'Rejected']);
  const status = isAdmin && typeof body.status === 'string' && allowedStatuses.has(body.status)
    ? body.status
    : String(existing.status);
  const featured = isAdmin && typeof body.featured === 'boolean' ? (body.featured ? 1 : 0) : Number(existing.featured);

  db.prepare(`
    UPDATE properties SET
      title = ?, description = ?, category = ?, listing_type = ?, price = ?, currency = ?,
      city = ?, district = ?, address = ?, size_sqm = ?, bedrooms = ?, bathrooms = ?,
      facilities_json = ?, images_json = ?, owner_name = ?, owner_phone = ?, agent_id = ?,
      status = ?, featured = ?, updated_at = ?
    WHERE id = ?
  `).run(
    title, description, category, listingType, price, currency,
    city, district, address, sizeSqm, bedrooms, bathrooms,
    JSON.stringify(facilities), JSON.stringify(images), ownerName, ownerPhone, agentId,
    status, featured, now, req.params.id
  );

  const updated = db.prepare('SELECT * FROM properties WHERE id = ?').get(req.params.id) as Record<string, unknown>;
  res.json({ property: formatPropertyRow(updated) });
});

app.delete('/api/properties/:id', requireAuth, requirePasswordChanged, (req: AuthRequest, res) => {
  const user = req.authUser!;
  const existing = db.prepare('SELECT id, listed_by_user_id FROM properties WHERE id = ?').get(req.params.id) as { id: string; listed_by_user_id: string | null } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }
  if (user.role !== 'ADMIN' && existing.listed_by_user_id !== user.id) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  db.prepare('DELETE FROM saved_properties WHERE property_id = ?').run(req.params.id);
  db.prepare('DELETE FROM properties WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==========================================
// CATEGORIES, LOCATIONS & AGENTS (PUBLIC READ)
// ==========================================
app.get('/api/catalog/meta', (_req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY name ASC').all() as Record<string, unknown>[];
  const locations = db.prepare('SELECT * FROM locations ORDER BY city ASC').all() as Record<string, unknown>[];
  const agents = db.prepare('SELECT * FROM agents WHERE active = 1 ORDER BY created_at ASC').all() as Record<string, unknown>[];

  res.json({
    categories: categories.map((c) => ({
      id: String(c.id),
      name: String(c.name),
      description: String(c.description),
      active: Number(c.active) === 1,
    })),
    locations: locations.map((l) => ({
      id: String(l.id),
      city: String(l.city),
      districts: JSON.parse(String(l.districts_json || '[]')) as string[],
      active: Number(l.active) === 1,
    })),
    agents: agents.map((a) => ({
      id: String(a.id),
      fullName: String(a.full_name),
      title: String(a.title),
      phone: String(a.phone),
      whatsapp: String(a.whatsapp),
      email: String(a.email),
      city: String(a.city),
      bio: String(a.bio),
      photoUrl: String(a.photo_url || ''),
      licenseNo: String(a.license_no || ''),
      active: Number(a.active) === 1,
    })),
  });
});

// ==========================================
// SAVED PROPERTIES & INQUIRIES (USER + ADMIN)
// ==========================================
app.get('/api/saved-properties', requireAuth, requirePasswordChanged, (req: AuthRequest, res) => {
  const rows = db.prepare(`
    SELECT p.* FROM properties p
    INNER JOIN saved_properties s ON s.property_id = p.id
    WHERE s.user_id = ?
    ORDER BY s.created_at DESC
  `).all(req.authUser!.id) as Record<string, unknown>[];
  res.json({ properties: rows.map(formatPropertyRow) });
});

app.post('/api/saved-properties/:propertyId', requireAuth, requirePasswordChanged, (req: AuthRequest, res) => {
  const prop = db.prepare('SELECT id FROM properties WHERE id = ?').get(req.params.propertyId);
  if (!prop) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO saved_properties (user_id, property_id, created_at) VALUES (?, ?, ?)').run(
    req.authUser!.id,
    req.params.propertyId,
    now
  );
  res.status(201).json({ ok: true });
});

app.delete('/api/saved-properties/:propertyId', requireAuth, requirePasswordChanged, (req: AuthRequest, res) => {
  db.prepare('DELETE FROM saved_properties WHERE user_id = ? AND property_id = ?').run(
    req.authUser!.id,
    req.params.propertyId
  );
  res.json({ ok: true });
});

app.post('/api/inquiries', optionalAuth, (req: AuthRequest, res) => {
  const body = req.body as Record<string, unknown>;
  const propertyId = typeof body.propertyId === 'string' ? body.propertyId.trim() : 'general';
  const senderName = typeof body.senderName === 'string' ? body.senderName.trim().slice(0, 120) : '';
  const senderEmail = typeof body.senderEmail === 'string' ? body.senderEmail.trim().slice(0, 160) : '';
  const senderPhone = typeof body.senderPhone === 'string' ? body.senderPhone.trim().slice(0, 40) : '';
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';

  if (senderName.length < 2 || senderPhone.length < 5 || message.length < 5) {
    res.status(400).json({ error: 'Please provide your name, phone number, and inquiry message.' });
    return;
  }

  let propertyTitle = 'General Real Estate Inquiry';
  if (propertyId !== 'general') {
    const prop = db.prepare('SELECT id, title FROM properties WHERE id = ?').get(propertyId) as { id: string; title: string } | undefined;
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    propertyTitle = prop.title;
  }

  const id = `inq-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO inquiries (id, property_id, property_title, user_id, sender_name, sender_email, sender_phone, message, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'New', ?)
  `).run(id, propertyId, propertyTitle, req.authUser?.id || null, senderName, senderEmail, senderPhone, message, now);

  res.status(201).json({
    inquiry: {
      id,
      propertyId,
      propertyTitle,
      senderName,
      senderEmail,
      senderPhone,
      message,
      status: 'New',
      createdAt: now,
    },
  });
});

app.get('/api/inquiries/mine', requireAuth, requirePasswordChanged, (req: AuthRequest, res) => {
  const rows = db.prepare('SELECT * FROM inquiries WHERE user_id = ? ORDER BY created_at DESC LIMIT 100').all(req.authUser!.id) as Record<string, unknown>[];
  res.json({
    inquiries: rows.map((r) => ({
      id: String(r.id),
      propertyId: String(r.property_id),
      propertyTitle: String(r.property_title),
      senderName: String(r.sender_name),
      senderEmail: String(r.sender_email),
      senderPhone: String(r.sender_phone),
      message: String(r.message),
      status: String(r.status),
      createdAt: String(r.created_at),
    })),
  });
});

// ==========================================
// ADMIN-ONLY ENDPOINTS
// ==========================================
app.get('/api/admin/overview', requireAuth, requirePasswordChanged, requireAdmin, (_req, res) => {
  const totalProperties = (db.prepare('SELECT COUNT(*) as c FROM properties').get() as { c: number }).c;
  const totalUsers = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role != 'ADMIN'").get() as { c: number }).c;
  const totalAgents = (db.prepare('SELECT COUNT(*) as c FROM agents').get() as { c: number }).c;
  const totalCustomers = (db.prepare('SELECT COUNT(*) as c FROM customers').get() as { c: number }).c;
  const forSale = (db.prepare("SELECT COUNT(*) as c FROM properties WHERE listing_type = 'Sale'").get() as { c: number }).c;
  const forRent = (db.prepare("SELECT COUNT(*) as c FROM properties WHERE listing_type = 'Rent'").get() as { c: number }).c;
  const pendingProperties = (db.prepare("SELECT COUNT(*) as c FROM properties WHERE status = 'Pending Approval'").get() as { c: number }).c;
  const approvedProperties = (db.prepare("SELECT COUNT(*) as c FROM properties WHERE status IN ('Available', 'Rented', 'Sold')").get() as { c: number }).c;
  const rejectedProperties = (db.prepare("SELECT COUNT(*) as c FROM properties WHERE status = 'Rejected'").get() as { c: number }).c;
  const totalInquiries = (db.prepare('SELECT COUNT(*) as c FROM inquiries').get() as { c: number }).c;

  const byCity = db.prepare('SELECT city, COUNT(*) as count FROM properties GROUP BY city ORDER BY count DESC').all();
  const byCategory = db.prepare('SELECT category, COUNT(*) as count FROM properties GROUP BY category ORDER BY count DESC').all();
  const recentInquiries = db.prepare('SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 5').all() as Record<string, unknown>[];

  res.json({
    stats: {
      totalProperties,
      totalUsers,
      totalAgents,
      totalCustomers,
      forSale,
      forRent,
      pendingProperties,
      approvedProperties,
      rejectedProperties,
      totalInquiries,
    },
    breakdown: { byCity, byCategory },
    recentInquiries: recentInquiries.map((r) => ({
      id: String(r.id),
      propertyId: String(r.property_id),
      propertyTitle: String(r.property_title),
      senderName: String(r.sender_name),
      senderPhone: String(r.sender_phone),
      status: String(r.status),
      createdAt: String(r.created_at),
    })),
  });
});

// Admin User Management
app.get('/api/admin/users', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const rows = search
    ? (db.prepare("SELECT id, username, role, full_name, email, phone, avatar_url, status, must_change_password, token_version, created_at FROM users WHERE role != 'ADMIN' AND (username LIKE ? OR full_name LIKE ? OR email LIKE ?) ORDER BY created_at DESC").all(`%${search}%`, `%${search}%`, `%${search}%`) as Record<string, unknown>[])
    : (db.prepare("SELECT id, username, role, full_name, email, phone, avatar_url, status, must_change_password, token_version, created_at FROM users WHERE role != 'ADMIN' ORDER BY created_at DESC").all() as Record<string, unknown>[]);

  res.json({ users: rows.map(sanitizeUserRow) });
});

app.post('/api/admin/users', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const body = req.body as Record<string, unknown>;
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const tempPassword = typeof body.temporaryPassword === 'string' ? body.temporaryPassword : '';
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
  const email = typeof body.email === 'string' ? body.email.trim().slice(0, 160) : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
  // Enforce strictly USER or AGENT (never ADMIN)
  const role = body.role === 'AGENT' ? 'AGENT' : 'USER';

  if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) {
    res.status(400).json({ error: 'Username must be 3–40 letters, numbers, dots, dashes, or underscores.' });
    return;
  }
  if (tempPassword.length < 8 || tempPassword.length > 128) {
    res.status(400).json({ error: 'Temporary password must be 8–128 characters.' });
    return;
  }

  const exists = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)').get(username);
  if (exists) {
    res.status(409).json({ error: 'Username already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const id = `user-${crypto.randomUUID()}`;
  const { hash, salt } = hashPassword(tempPassword);

  db.prepare(`
    INSERT INTO users (
      id, username, password_hash, password_salt, role, full_name,
      email, phone, status, must_change_password, token_version, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 1, 1, ?, ?)
  `).run(id, username, hash, salt, fullName || username, email, phone, now, now);

  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
  res.status(201).json({ user: sanitizeUserRow(created) });
});

app.patch('/api/admin/users/:id', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.role === 'ADMIN') {
    res.status(403).json({ error: 'Administrator account cannot be modified here. Use Account Security.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const username = typeof body.username === 'string' && body.username.trim() ? body.username.trim() : String(target.username);
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : String(target.full_name);
  const email = typeof body.email === 'string' ? body.email.trim().slice(0, 160) : String(target.email);
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : String(target.phone);
  const status = body.status === 'INACTIVE' ? 'INACTIVE' : body.status === 'ACTIVE' ? 'ACTIVE' : String(target.status);
  const role = body.role === 'AGENT' ? 'AGENT' : body.role === 'USER' ? 'USER' : String(target.role);
  const now = new Date().toISOString();

  if (username.toLowerCase() !== String(target.username).toLowerCase()) {
    const dup = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?').get(username, req.params.id);
    if (dup) {
      res.status(409).json({ error: 'Username already taken.' });
      return;
    }
  }

  db.prepare(`
    UPDATE users SET username = ?, full_name = ?, email = ?, phone = ?, status = ?, role = ?, updated_at = ? WHERE id = ?
  `).run(username, fullName, email, phone, status, role, now, req.params.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as Record<string, unknown>;
  res.json({ user: sanitizeUserRow(updated) });
});

app.post('/api/admin/users/:id/reset-password', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!target || target.role === 'ADMIN') {
    res.status(403).json({ error: 'Cannot reset this account via user management.' });
    return;
  }
  const body = req.body as { temporaryPassword?: unknown };
  const tempPassword = typeof body.temporaryPassword === 'string' ? body.temporaryPassword : '';
  if (tempPassword.length < 8 || tempPassword.length > 128) {
    res.status(400).json({ error: 'Temporary password must be 8–128 characters.' });
    return;
  }

  const { hash, salt } = hashPassword(tempPassword);
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE users SET password_hash = ?, password_salt = ?, must_change_password = 1, token_version = token_version + 1, updated_at = ?
    WHERE id = ?
  `).run(hash, salt, now, req.params.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as Record<string, unknown>;
  res.json({ user: sanitizeUserRow(updated) });
});

app.post('/api/admin/users/:id/revoke-sessions', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(req.params.id) as { id: string; role: string } | undefined;
  if (!target || target.role === 'ADMIN') {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  db.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.delete('/api/admin/users/:id', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(req.params.id) as { id: string; role: string } | undefined;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.role === 'ADMIN') {
    res.status(403).json({ error: 'The single administrator account cannot be deleted.' });
    return;
  }
  db.prepare('DELETE FROM saved_properties WHERE user_id = ?').run(req.params.id);
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Admin Account Security (change admin username & password, revoke sessions)
app.post('/api/admin/security', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const admin = req.authUser!;
  const body = req.body as { currentPassword?: unknown; newUsername?: unknown; newPassword?: unknown };
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newUsername = typeof body.newUsername === 'string' ? body.newUsername.trim() : admin.username;
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  const adminRow = db.prepare('SELECT * FROM users WHERE id = ?').get(admin.id) as Record<string, unknown>;
  if (!verifyPassword(currentPassword, String(adminRow.password_hash), String(adminRow.password_salt))) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  if (!/^[a-zA-Z0-9_.-]{2,40}$/.test(newUsername)) {
    res.status(400).json({ error: 'Username must be 2–40 valid characters.' });
    return;
  }

  const now = new Date().toISOString();
  let nextHash = String(adminRow.password_hash);
  let nextSalt = String(adminRow.password_salt);
  let nextMustChange = Number(adminRow.must_change_password);
  const nextVersion = Number(adminRow.token_version) + 1;

  if (newPassword) {
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be 8–128 characters.' });
      return;
    }
    const hashed = hashPassword(newPassword);
    nextHash = hashed.hash;
    nextSalt = hashed.salt;
    nextMustChange = 0;
  }

  db.prepare(`
    UPDATE users SET username = ?, password_hash = ?, password_salt = ?, must_change_password = ?, token_version = ?, updated_at = ?
    WHERE id = ?
  `).run(newUsername, nextHash, nextSalt, nextMustChange, nextVersion, now, admin.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(admin.id) as Record<string, unknown>;
  const token = signSessionToken({ id: admin.id, role: 'ADMIN', token_version: nextVersion });
  res.json({ token, user: sanitizeUserRow(updated) });
});

app.post('/api/admin/security/revoke-all', requireAuth, requirePasswordChanged, requireAdmin, (req: AuthRequest, res) => {
  db.prepare("UPDATE users SET token_version = token_version + 1 WHERE id != ?").run(req.authUser!.id);
  res.json({ ok: true });
});

// Admin Settings (branding, homepage, general)
app.put('/api/admin/settings/:key', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const key = req.params.key;
  if (!['branding', 'homepage', 'general'].includes(key)) {
    res.status(400).json({ error: 'Invalid settings section.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO system_settings (key, value_json, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
  `).run(key, JSON.stringify(req.body), now);

  res.json({ key, value: req.body, updatedAt: now });
});

// Admin Agents Management
app.get('/api/admin/agents', requireAuth, requirePasswordChanged, requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM agents ORDER BY created_at DESC').all() as Record<string, unknown>[];
  res.json({
    agents: rows.map((a) => ({
      id: String(a.id),
      fullName: String(a.full_name),
      title: String(a.title),
      phone: String(a.phone),
      whatsapp: String(a.whatsapp),
      email: String(a.email),
      city: String(a.city),
      bio: String(a.bio),
      photoUrl: String(a.photo_url || ''),
      licenseNo: String(a.license_no || ''),
      active: Number(a.active) === 1,
    })),
  });
});

app.post('/api/admin/agents', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const id = `agent-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO agents (id, user_id, full_name, title, phone, whatsapp, email, city, bio, photo_url, license_no, active, created_at)
    VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    id,
    String(b.fullName || '').trim(),
    String(b.title || 'Property Consultant').trim(),
    String(b.phone || '').trim(),
    String(b.whatsapp || b.phone || '').replace(/\D/g, ''),
    String(b.email || '').trim(),
    String(b.city || 'Mogadishu').trim(),
    String(b.bio || '').trim(),
    String(b.photoUrl || ''),
    String(b.licenseNo || `GS-LIC-${Math.floor(100 + Math.random() * 900)}`),
    now
  );
  res.status(201).json({ ok: true, id });
});

app.patch('/api/admin/agents/:id', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const existing = db.prepare('SELECT * FROM agents WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Agent not found.' });
    return;
  }
  db.prepare(`
    UPDATE agents SET full_name = ?, title = ?, phone = ?, whatsapp = ?, email = ?, city = ?, bio = ?, photo_url = ?, license_no = ?, active = ?
    WHERE id = ?
  `).run(
    typeof b.fullName === 'string' ? b.fullName : existing.full_name,
    typeof b.title === 'string' ? b.title : existing.title,
    typeof b.phone === 'string' ? b.phone : existing.phone,
    typeof b.whatsapp === 'string' ? b.whatsapp : existing.whatsapp,
    typeof b.email === 'string' ? b.email : existing.email,
    typeof b.city === 'string' ? b.city : existing.city,
    typeof b.bio === 'string' ? b.bio : existing.bio,
    typeof b.photoUrl === 'string' ? b.photoUrl : existing.photo_url,
    typeof b.licenseNo === 'string' ? b.licenseNo : existing.license_no,
    typeof b.active === 'boolean' ? (b.active ? 1 : 0) : existing.active,
    req.params.id
  );
  res.json({ ok: true });
});

app.delete('/api/admin/agents/:id', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM agents WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Admin Customers Management
app.get('/api/admin/customers', requireAuth, requirePasswordChanged, requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM customers ORDER BY created_at DESC').all() as Record<string, unknown>[];
  res.json({
    customers: rows.map((c) => ({
      id: String(c.id),
      fullName: String(c.full_name),
      phone: String(c.phone),
      email: String(c.email),
      city: String(c.city),
      interestType: String(c.interest_type),
      budgetUsd: Number(c.budget_usd),
      notes: String(c.notes),
      assignedAgentId: c.assigned_agent_id ? String(c.assigned_agent_id) : null,
      createdAt: String(c.created_at),
    })),
  });
});

app.post('/api/admin/customers', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const id = `cust-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO customers (id, full_name, phone, email, city, interest_type, budget_usd, notes, assigned_agent_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    String(b.fullName || '').trim(),
    String(b.phone || '').trim(),
    String(b.email || '').trim(),
    String(b.city || 'Mogadishu').trim(),
    String(b.interestType || 'Buyer'),
    Number(b.budgetUsd || 0),
    String(b.notes || ''),
    b.assignedAgentId ? String(b.assignedAgentId) : null,
    now
  );
  res.status(201).json({ ok: true, id });
});

app.delete('/api/admin/customers/:id', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM customers WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Admin Categories & Locations Management
app.post('/api/admin/categories', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const b = req.body as { name?: unknown; description?: unknown };
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const id = `cat-${crypto.randomUUID()}`;
  db.prepare('INSERT INTO categories (id, name, description, active) VALUES (?, ?, ?, 1)').run(
    id,
    name,
    typeof b.description === 'string' ? b.description.trim() : ''
  );
  res.status(201).json({ ok: true, id });
});

app.delete('/api/admin/categories/:id', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/admin/locations', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const b = req.body as { city?: unknown; districts?: unknown };
  const city = typeof b.city === 'string' ? b.city.trim() : '';
  const districts = Array.isArray(b.districts) ? b.districts.filter((d): d is string => typeof d === 'string') : [];
  if (!city) {
    res.status(400).json({ error: 'City name is required.' });
    return;
  }
  const id = `loc-${crypto.randomUUID()}`;
  db.prepare(`
    INSERT INTO locations (id, city, districts_json, active) VALUES (?, ?, ?, 1)
    ON CONFLICT(city) DO UPDATE SET districts_json = excluded.districts_json
  `).run(id, city, JSON.stringify(districts));
  res.status(201).json({ ok: true });
});

app.delete('/api/admin/locations/:id', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM locations WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Admin Inquiries Management
app.get('/api/admin/inquiries', requireAuth, requirePasswordChanged, requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 200').all() as Record<string, unknown>[];
  res.json({
    inquiries: rows.map((r) => ({
      id: String(r.id),
      propertyId: String(r.property_id),
      propertyTitle: String(r.property_title),
      senderName: String(r.sender_name),
      senderEmail: String(r.sender_email),
      senderPhone: String(r.sender_phone),
      message: String(r.message),
      status: String(r.status),
      createdAt: String(r.created_at),
    })),
  });
});

app.patch('/api/admin/inquiries/:id', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  const body = req.body as { status?: unknown };
  const status = typeof body.status === 'string' && ['New', 'Contacted', 'Closed'].includes(body.status) ? body.status : 'Contacted';
  db.prepare('UPDATE inquiries SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json({ ok: true });
});

app.delete('/api/admin/inquiries/:id', requireAuth, requirePasswordChanged, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM inquiries WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ==========================================
// VITE / STATIC SERVING
// ==========================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use('/Guryasamo-real-state', express.static(distDir));
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GURYASAMO server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
