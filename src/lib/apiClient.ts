import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase.ts';
import type {
  Agent,
  BrandingConfig,
  CategoryItem,
  Customer,
  GeneralConfig,
  HomepageConfig,
  Inquiry,
  LocationItem,
  Property,
  User,
} from '../types.ts';
import {
  SEED_AGENTS,
  SEED_BRANDING,
  SEED_CATEGORIES,
  SEED_CUSTOMERS,
  SEED_GENERAL,
  SEED_HOMEPAGE,
  SEED_INQUIRIES,
  SEED_LOCATIONS,
  SEED_PROPERTIES,
} from './staticCatalog.ts';

interface StoredUserRecord extends User {
  passwordHash: string;
  passwordSalt: string;
}

interface StaticStore {
  users: StoredUserRecord[];
  properties: Property[];
  agents: Agent[];
  customers: Customer[];
  categories: CategoryItem[];
  locations: LocationItem[];
  inquiries: (Inquiry & { userId?: string | null })[];
  savedByUser: Record<string, string[]>;
  branding: BrandingConfig;
  homepage: HomepageConfig;
  general: GeneralConfig;
}

const STORAGE_KEY = 'guryasamo_static_store_v1';
let backendAvailablePromise: Promise<boolean> | null = null;
const memoryTokens = new Map<string, { uid: string; role: string; tv: number }>();

export function detectExpressBackend(): Promise<boolean> {
  if (!backendAvailablePromise) {
    backendAvailablePromise = (async () => {
      try {
        const res = await fetch('/api/health', { method: 'GET' });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          return false;
        }
        const data = (await res.json()) as { ok?: boolean };
        return data.ok === true;
      } catch {
        return false;
      }
    })();
  }
  return backendAvailablePromise;
}

function readStore(): StaticStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as StaticStore;
    }
  } catch {
    // Fallback to seed store
  }
  const initial: StaticStore = {
    users: [],
    properties: SEED_PROPERTIES,
    agents: SEED_AGENTS,
    customers: SEED_CUSTOMERS,
    categories: SEED_CATEGORIES,
    locations: SEED_LOCATIONS,
    inquiries: SEED_INQUIRIES,
    savedByUser: {},
    branding: SEED_BRANDING,
    homepage: SEED_HOMEPAGE,
    general: SEED_GENERAL,
  };
  writeStore(initial);
  return initial;
}

function writeStore(store: StaticStore) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

async function hashPass(password: string, existingSalt?: string): Promise<{ hash: string; salt: string }> {
  const saltBytes = existingSalt
    ? new Uint8Array(existingSalt.match(/.{1,2}/g)!.map((b) => parseInt(b, 16)))
    : crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(saltBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  const data = new TextEncoder().encode(`${saltHex}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hashHex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return { hash: hashHex, salt: saltHex };
}

function sanitizeUser(u: StoredUserRecord): User {
  const { passwordHash: _ph, passwordSalt: _ps, ...clean } = u;
  return clean;
}

function issueToken(u: StoredUserRecord): string {
  const token = `static_${crypto.randomUUID()}`;
  memoryTokens.set(token, { uid: u.id, role: u.role, tv: u.tokenVersion });
  return token;
}

function getAuthUser(init: RequestInit, store: StaticStore): StoredUserRecord | null {
  const headers = new Headers(init.headers);
  const auth = headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  const sess = memoryTokens.get(token);
  if (!sess) return null;
  const user = store.users.find((u) => u.id === sess.uid);
  if (!user || user.status !== 'ACTIVE' || user.tokenVersion !== sess.tv) return null;
  return user;
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function parseJsonBody(init: RequestInit): Record<string, unknown> {
  if (!init.body || typeof init.body !== 'string') return {};
  try {
    return JSON.parse(init.body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function handleStaticApi(url: string, init: RequestInit = {}): Promise<Response> {
  const parsed = new URL(url, window.location.origin);
  const pathname = parsed.pathname;
  const method = (init.method || 'GET').toUpperCase();
  const store = readStore();
  const authUser = getAuthUser(init, store);

  // Public settings (with optional Firestore read)
  if (pathname === '/api/settings/public' && method === 'GET') {
    try {
      const [bSnap, hSnap] = await Promise.all([
        getDoc(doc(db, 'settings', 'branding')).catch(() => null),
        getDoc(doc(db, 'settings', 'homepage')).catch(() => null),
      ]);
      const branding = bSnap?.exists() ? { ...store.branding, ...(bSnap.data() as Partial<BrandingConfig>) } : store.branding;
      const homepage = hSnap?.exists() ? { ...store.homepage, ...(hSnap.data() as Partial<HomepageConfig>) } : store.homepage;
      return jsonRes({ branding, homepage, general: store.general });
    } catch {
      return jsonRes({ branding: store.branding, homepage: store.homepage, general: store.general });
    }
  }

  // Auth routes
  if (pathname === '/api/auth/admin-status' && method === 'GET') {
    const admin = store.users.find((u) => u.role === 'ADMIN');
    return jsonRes({ needsBootstrap: !admin, defaultUsername: 'Guryasamo' });
  }

  if (pathname === '/api/auth/bootstrap-admin' && method === 'POST') {
    if (store.users.some((u) => u.role === 'ADMIN')) {
      return jsonRes({ error: 'Administrator account is already initialized. Please sign in.' }, 409);
    }
    const b = parseJsonBody(init);
    const username = typeof b.username === 'string' && b.username.trim().length >= 2 ? b.username.trim() : 'Guryasamo';
    const password = typeof b.password === 'string' ? b.password : '';
    if (password.length < 8) return jsonRes({ error: 'Administrator password must be at least 8 characters.' }, 400);
    const { hash, salt } = await hashPass(password);
    const now = new Date().toISOString();
    const admin: StoredUserRecord = {
      id: 'admin-primary',
      username,
      role: 'ADMIN',
      fullName: 'System Administrator',
      email: 'admin@guryasamo.so',
      phone: store.general.contactPhone,
      avatarUrl: '',
      status: 'ACTIVE',
      mustChangePassword: b.requirePasswordChange === true,
      tokenVersion: 1,
      createdAt: now,
      passwordHash: hash,
      passwordSalt: salt,
    };
    store.users.push(admin);
    writeStore(store);
    return jsonRes({ token: issueToken(admin), user: sanitizeUser(admin) }, 201);
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const b = parseJsonBody(init);
    const username = typeof b.username === 'string' ? b.username.trim() : '';
    const password = typeof b.password === 'string' ? b.password : '';
    const user = store.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
    if (!user) return jsonRes({ error: 'Invalid username or password.' }, 401);
    const { hash } = await hashPass(password, user.passwordSalt);
    if (hash !== user.passwordHash) return jsonRes({ error: 'Invalid username or password.' }, 401);
    if (user.status !== 'ACTIVE') return jsonRes({ error: 'This account is deactivated.' }, 403);
    if (b.expectedRole === 'ADMIN' && user.role !== 'ADMIN') {
      return jsonRes({ error: 'Access denied. Administrator credentials are required.' }, 403);
    }
    return jsonRes({ token: issueToken(user), user: sanitizeUser(user) });
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const b = parseJsonBody(init);
    const username = typeof b.username === 'string' ? b.username.trim() : '';
    const password = typeof b.password === 'string' ? b.password : '';
    if (username.length < 3) return jsonRes({ error: 'Username must be at least 3 characters.' }, 400);
    if (password.length < 8) return jsonRes({ error: 'Password must be at least 8 characters.' }, 400);
    if (store.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      return jsonRes({ error: 'Username is already taken.' }, 409);
    }
    const { hash, salt } = await hashPass(password);
    const newUser: StoredUserRecord = {
      id: `user-${crypto.randomUUID()}`,
      username,
      role: 'USER',
      fullName: String(b.fullName || username),
      email: String(b.email || ''),
      phone: String(b.phone || ''),
      avatarUrl: '',
      status: 'ACTIVE',
      mustChangePassword: false,
      tokenVersion: 1,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
    };
    store.users.push(newUser);
    writeStore(store);
    return jsonRes({ token: issueToken(newUser), user: sanitizeUser(newUser) }, 201);
  }

  if (pathname === '/api/auth/change-password' && method === 'POST') {
    if (!authUser) return jsonRes({ error: 'Authentication required.' }, 401);
    const b = parseJsonBody(init);
    const currentPassword = typeof b.currentPassword === 'string' ? b.currentPassword : '';
    const newPassword = typeof b.newPassword === 'string' ? b.newPassword : '';
    if (newPassword.length < 8) return jsonRes({ error: 'New password must be at least 8 characters.' }, 400);
    const { hash: curHash } = await hashPass(currentPassword, authUser.passwordSalt);
    if (curHash !== authUser.passwordHash) return jsonRes({ error: 'Current password is incorrect.' }, 401);
    const next = await hashPass(newPassword);
    authUser.passwordHash = next.hash;
    authUser.passwordSalt = next.salt;
    authUser.mustChangePassword = false;
    authUser.tokenVersion += 1;
    writeStore(store);
    return jsonRes({ token: issueToken(authUser), user: sanitizeUser(authUser) });
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    if (authUser) {
      authUser.tokenVersion += 1;
      writeStore(store);
    }
    return jsonRes({ ok: true });
  }

  if (pathname === '/api/account/profile' && method === 'PATCH') {
    if (!authUser) return jsonRes({ error: 'Authentication required.' }, 401);
    const b = parseJsonBody(init);
    if (typeof b.fullName === 'string') authUser.fullName = b.fullName.trim();
    if (typeof b.email === 'string') authUser.email = b.email.trim();
    if (typeof b.phone === 'string') authUser.phone = b.phone.trim();
    writeStore(store);
    return jsonRes({ user: sanitizeUser(authUser) });
  }

  // Uploads (client-side data URL in static mode)
  if (pathname === '/api/uploads' && method === 'POST') {
    if (!authUser) return jsonRes({ error: 'Authentication required.' }, 401);
    if (init.body instanceof FormData) {
      const file = init.body.get('image');
      if (file instanceof File) {
        const dataUrl = await fileToDataUrl(file);
        return jsonRes({ url: dataUrl }, 201);
      }
    }
    return jsonRes({ error: 'No image file provided.' }, 400);
  }

  // Catalog meta
  if (pathname === '/api/catalog/meta' && method === 'GET') {
    return jsonRes({
      categories: store.categories.filter((c) => c.active),
      locations: store.locations.filter((l) => l.active),
      agents: store.agents.filter((a) => a.active),
    });
  }

  // Properties list
  if (pathname === '/api/properties' && method === 'GET') {
    const q = parsed.searchParams;
    const isAdmin = authUser?.role === 'ADMIN';
    let list = [...store.properties];

    if (q.get('mine') === 'true' && authUser) {
      list = list.filter((p) => p.listedByUserId === authUser.id);
    } else if (!isAdmin) {
      list = list.filter((p) => p.status === 'Available');
    } else {
      const st = q.get('status');
      if (st && st !== 'All') list = list.filter((p) => p.status === st);
    }

    const city = q.get('city');
    const district = q.get('district');
    const category = q.get('category');
    const listingType = q.get('listingType');
    const minPrice = q.get('minPrice');
    const maxPrice = q.get('maxPrice');
    const bedrooms = q.get('bedrooms');
    const bathrooms = q.get('bathrooms');
    const minSize = q.get('minSize');
    const search = q.get('search')?.toLowerCase().trim();

    if (city && city !== 'All') list = list.filter((p) => p.city === city);
    if (district && district !== 'All') list = list.filter((p) => p.district === district);
    if (category && category !== 'All') list = list.filter((p) => p.category === category);
    if (listingType && listingType !== 'All') list = list.filter((p) => p.listingType === listingType);
    if (minPrice) list = list.filter((p) => p.price >= Number(minPrice));
    if (maxPrice) list = list.filter((p) => p.price <= Number(maxPrice));
    if (bedrooms) list = list.filter((p) => p.bedrooms >= Number(bedrooms));
    if (bathrooms) list = list.filter((p) => p.bathrooms >= Number(bathrooms));
    if (minSize) list = list.filter((p) => p.sizeSqm >= Number(minSize));
    if (search) {
      list = list.filter((p) =>
        `${p.title} ${p.description} ${p.city} ${p.district} ${p.propertyCode}`.toLowerCase().includes(search)
      );
    }

    const agentMap = new Map(store.agents.map((a) => [a.id, a]));
    return jsonRes({
      properties: list.map((p) => ({ ...p, agent: p.agentId ? agentMap.get(p.agentId) || null : null })),
    });
  }

  if (pathname.startsWith('/api/properties/') && method === 'GET') {
    const id = pathname.replace('/api/properties/', '');
    const prop = store.properties.find((p) => p.id === id);
    if (!prop) return jsonRes({ error: 'Property not found.' }, 404);
    const agent = prop.agentId ? store.agents.find((a) => a.id === prop.agentId) || null : null;
    const similar = store.properties.filter(
      (p) => p.id !== id && p.status === 'Available' && (p.city === prop.city || p.category === prop.category)
    ).slice(0, 3);
    return jsonRes({ property: { ...prop, agent }, similar });
  }

  if (pathname === '/api/properties' && method === 'POST') {
    if (!authUser) return jsonRes({ error: 'Authentication required.' }, 401);
    const b = parseJsonBody(init);
    const now = new Date().toISOString();
    const newProp: Property = {
      id: `prop-${crypto.randomUUID()}`,
      propertyCode: `GS-${Math.floor(1000 + Math.random() * 9000)}`,
      title: String(b.title || ''),
      description: String(b.description || ''),
      category: String(b.category || 'Houses'),
      listingType: b.listingType === 'Rent' ? 'Rent' : 'Sale',
      price: Number(b.price || 0),
      currency: b.currency === 'SOS' ? 'SOS' : 'USD',
      city: String(b.city || 'Mogadishu'),
      district: String(b.district || ''),
      address: String(b.address || ''),
      sizeSqm: Number(b.sizeSqm || 0),
      bedrooms: Number(b.bedrooms || 0),
      bathrooms: Number(b.bathrooms || 0),
      facilities: Array.isArray(b.facilities) ? b.facilities.map(String) : [],
      images: Array.isArray(b.images) ? b.images.map(String) : [],
      ownerName: String(b.ownerName || authUser.fullName),
      ownerPhone: String(b.ownerPhone || authUser.phone),
      agentId: b.agentId ? String(b.agentId) : 'agent-1',
      listedByUserId: authUser.id,
      status: authUser.role === 'ADMIN' ? ((b.status as Property['status']) || 'Available') : 'Pending Approval',
      featured: authUser.role === 'ADMIN' && b.featured === true,
      createdAt: now,
      updatedAt: now,
    };
    store.properties.unshift(newProp);
    writeStore(store);
    return jsonRes({ property: newProp }, 201);
  }

  if (pathname.startsWith('/api/properties/') && method === 'PATCH') {
    if (!authUser) return jsonRes({ error: 'Authentication required.' }, 401);
    const id = pathname.replace('/api/properties/', '');
    const idx = store.properties.findIndex((p) => p.id === id);
    if (idx === -1) return jsonRes({ error: 'Property not found.' }, 404);
    const existing = store.properties[idx];
    if (authUser.role !== 'ADMIN' && existing.listedByUserId !== authUser.id) {
      return jsonRes({ error: 'Forbidden.' }, 403);
    }
    const b = parseJsonBody(init);
    store.properties[idx] = {
      ...existing,
      ...(b as Partial<Property>),
      status: authUser.role === 'ADMIN' && typeof b.status === 'string' ? (b.status as Property['status']) : existing.status,
      updatedAt: new Date().toISOString(),
    };
    writeStore(store);
    return jsonRes({ property: store.properties[idx] });
  }

  if (pathname.startsWith('/api/properties/') && method === 'DELETE') {
    if (!authUser) return jsonRes({ error: 'Authentication required.' }, 401);
    const id = pathname.replace('/api/properties/', '');
    const target = store.properties.find((p) => p.id === id);
    if (!target) return jsonRes({ error: 'Property not found.' }, 404);
    if (authUser.role !== 'ADMIN' && target.listedByUserId !== authUser.id) {
      return jsonRes({ error: 'Forbidden.' }, 403);
    }
    store.properties = store.properties.filter((p) => p.id !== id);
    writeStore(store);
    return jsonRes({ ok: true });
  }

  // Saved properties
  if (pathname === '/api/saved-properties' && method === 'GET') {
    if (!authUser) return jsonRes({ error: 'Authentication required.' }, 401);
    const ids = new Set(store.savedByUser[authUser.id] || []);
    return jsonRes({ properties: store.properties.filter((p) => ids.has(p.id)) });
  }
  if (pathname.startsWith('/api/saved-properties/')) {
    if (!authUser) return jsonRes({ error: 'Authentication required.' }, 401);
    const propId = pathname.replace('/api/saved-properties/', '');
    const list = new Set(store.savedByUser[authUser.id] || []);
    if (method === 'POST') list.add(propId);
    if (method === 'DELETE') list.delete(propId);
    store.savedByUser[authUser.id] = Array.from(list);
    writeStore(store);
    return jsonRes({ ok: true });
  }

  // Inquiries
  if (pathname === '/api/inquiries' && method === 'POST') {
    const b = parseJsonBody(init);
    const propId = String(b.propertyId || 'general');
    const prop = store.properties.find((p) => p.id === propId);
    const item = {
      id: `inq-${crypto.randomUUID()}`,
      propertyId: propId,
      propertyTitle: prop?.title || 'General Real Estate Inquiry',
      userId: authUser?.id || null,
      senderName: String(b.senderName || ''),
      senderEmail: String(b.senderEmail || ''),
      senderPhone: String(b.senderPhone || ''),
      message: String(b.message || ''),
      status: 'New' as const,
      createdAt: new Date().toISOString(),
    };
    store.inquiries.unshift(item);
    writeStore(store);
    return jsonRes({ inquiry: item }, 201);
  }
  if (pathname === '/api/inquiries/mine' && method === 'GET') {
    if (!authUser) return jsonRes({ error: 'Authentication required.' }, 401);
    return jsonRes({ inquiries: store.inquiries.filter((i) => i.userId === authUser.id) });
  }

  // Admin gate for all /api/admin/*
  if (pathname.startsWith('/api/admin')) {
    if (!authUser || authUser.role !== 'ADMIN') {
      return jsonRes({ error: 'Administrator permission required.' }, 403);
    }
    if (authUser.mustChangePassword) {
      return jsonRes({ error: 'Password change required.', code: 'PASSWORD_CHANGE_REQUIRED' }, 403);
    }

    if (pathname === '/api/admin/overview' && method === 'GET') {
      const cityCounts = new Map<string, number>();
      const catCounts = new Map<string, number>();
      for (const p of store.properties) {
        cityCounts.set(p.city, (cityCounts.get(p.city) || 0) + 1);
        catCounts.set(p.category, (catCounts.get(p.category) || 0) + 1);
      }
      return jsonRes({
        stats: {
          totalProperties: store.properties.length,
          totalUsers: store.users.filter((u) => u.role !== 'ADMIN').length,
          totalAgents: store.agents.length,
          totalCustomers: store.customers.length,
          forSale: store.properties.filter((p) => p.listingType === 'Sale').length,
          forRent: store.properties.filter((p) => p.listingType === 'Rent').length,
          pendingProperties: store.properties.filter((p) => p.status === 'Pending Approval').length,
          approvedProperties: store.properties.filter((p) => ['Available', 'Rented', 'Sold'].includes(p.status)).length,
          rejectedProperties: store.properties.filter((p) => p.status === 'Rejected').length,
          totalInquiries: store.inquiries.length,
        },
        breakdown: {
          byCity: Array.from(cityCounts.entries()).map(([city, count]) => ({ city, count })),
          byCategory: Array.from(catCounts.entries()).map(([category, count]) => ({ category, count })),
        },
        recentInquiries: store.inquiries.slice(0, 5),
      });
    }

    if (pathname.startsWith('/api/admin/settings/') && method === 'PUT') {
      const key = pathname.replace('/api/admin/settings/', '');
      const b = parseJsonBody(init);
      if (key === 'branding') store.branding = b as unknown as BrandingConfig;
      if (key === 'homepage') store.homepage = b as unknown as HomepageConfig;
      if (key === 'general') store.general = b as unknown as GeneralConfig;
      writeStore(store);
      return jsonRes({ key, value: b });
    }

    if (pathname === '/api/admin/users' && method === 'GET') {
      const s = (parsed.searchParams.get('search') || '').toLowerCase();
      const users = store.users.filter(
        (u) => u.role !== 'ADMIN' && (!s || `${u.username} ${u.fullName} ${u.email}`.toLowerCase().includes(s))
      );
      return jsonRes({ users: users.map(sanitizeUser) });
    }

    if (pathname === '/api/admin/users' && method === 'POST') {
      const b = parseJsonBody(init);
      const username = String(b.username || '').trim();
      const tempPass = String(b.temporaryPassword || '');
      if (username.length < 3 || tempPass.length < 8) {
        return jsonRes({ error: 'Valid username and temporary password (8+ chars) required.' }, 400);
      }
      if (store.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        return jsonRes({ error: 'Username already exists.' }, 409);
      }
      const { hash, salt } = await hashPass(tempPass);
      const created: StoredUserRecord = {
        id: `user-${crypto.randomUUID()}`,
        username,
        role: b.role === 'AGENT' ? 'AGENT' : 'USER',
        fullName: String(b.fullName || username),
        email: String(b.email || ''),
        phone: String(b.phone || ''),
        avatarUrl: '',
        status: 'ACTIVE',
        mustChangePassword: true,
        tokenVersion: 1,
        createdAt: new Date().toISOString(),
        passwordHash: hash,
        passwordSalt: salt,
      };
      store.users.push(created);
      writeStore(store);
      return jsonRes({ user: sanitizeUser(created) }, 201);
    }

    if (pathname.startsWith('/api/admin/users/')) {
      const rest = pathname.replace('/api/admin/users/', '');
      const [id, action] = rest.split('/');
      const target = store.users.find((u) => u.id === id);
      if (!target || target.role === 'ADMIN') return jsonRes({ error: 'User not found.' }, 404);
      const b = parseJsonBody(init);

      if (action === 'reset-password' && method === 'POST') {
        const tempPass = String(b.temporaryPassword || '');
        if (tempPass.length < 8) return jsonRes({ error: 'Password must be at least 8 characters.' }, 400);
        const next = await hashPass(tempPass);
        target.passwordHash = next.hash;
        target.passwordSalt = next.salt;
        target.mustChangePassword = true;
        target.tokenVersion += 1;
        writeStore(store);
        return jsonRes({ user: sanitizeUser(target) });
      }
      if (action === 'revoke-sessions' && method === 'POST') {
        target.tokenVersion += 1;
        writeStore(store);
        return jsonRes({ ok: true });
      }
      if (!action && method === 'PATCH') {
        if (typeof b.fullName === 'string') target.fullName = b.fullName;
        if (typeof b.email === 'string') target.email = b.email;
        if (typeof b.phone === 'string') target.phone = b.phone;
        if (b.status === 'ACTIVE' || b.status === 'INACTIVE') target.status = b.status;
        if (b.role === 'USER' || b.role === 'AGENT') target.role = b.role;
        writeStore(store);
        return jsonRes({ user: sanitizeUser(target) });
      }
      if (!action && method === 'DELETE') {
        store.users = store.users.filter((u) => u.id !== id);
        writeStore(store);
        return jsonRes({ ok: true });
      }
    }

    if (pathname === '/api/admin/security' && method === 'POST') {
      const b = parseJsonBody(init);
      const { hash } = await hashPass(String(b.currentPassword || ''), authUser.passwordSalt);
      if (hash !== authUser.passwordHash) return jsonRes({ error: 'Current password is incorrect.' }, 401);
      if (typeof b.newUsername === 'string' && b.newUsername.trim().length >= 2) {
        authUser.username = b.newUsername.trim();
      }
      if (typeof b.newPassword === 'string' && b.newPassword.length >= 8) {
        const next = await hashPass(b.newPassword);
        authUser.passwordHash = next.hash;
        authUser.passwordSalt = next.salt;
        authUser.mustChangePassword = false;
      }
      authUser.tokenVersion += 1;
      writeStore(store);
      return jsonRes({ token: issueToken(authUser), user: sanitizeUser(authUser) });
    }

    if (pathname === '/api/admin/security/revoke-all' && method === 'POST') {
      store.users.forEach((u) => {
        if (u.role !== 'ADMIN') u.tokenVersion += 1;
      });
      writeStore(store);
      return jsonRes({ ok: true });
    }

    if (pathname === '/api/admin/agents' && method === 'GET') return jsonRes({ agents: store.agents });
    if (pathname === '/api/admin/agents' && method === 'POST') {
      const b = parseJsonBody(init);
      store.agents.push({
        id: `agent-${crypto.randomUUID()}`,
        fullName: String(b.fullName || ''),
        title: String(b.title || 'Property Advisor'),
        phone: String(b.phone || ''),
        whatsapp: String(b.whatsapp || b.phone || '').replace(/\D/g, ''),
        email: String(b.email || ''),
        city: String(b.city || 'Mogadishu'),
        bio: String(b.bio || ''),
        photoUrl: String(b.photoUrl || ''),
        licenseNo: `GS-LIC-${Math.floor(100 + Math.random() * 900)}`,
        active: true,
      });
      writeStore(store);
      return jsonRes({ ok: true }, 201);
    }
    if (pathname.startsWith('/api/admin/agents/') && method === 'DELETE') {
      const id = pathname.replace('/api/admin/agents/', '');
      store.agents = store.agents.filter((a) => a.id !== id);
      writeStore(store);
      return jsonRes({ ok: true });
    }

    if (pathname === '/api/admin/customers' && method === 'GET') return jsonRes({ customers: store.customers });
    if (pathname === '/api/admin/customers' && method === 'POST') {
      const b = parseJsonBody(init);
      store.customers.unshift({
        id: `cust-${crypto.randomUUID()}`,
        fullName: String(b.fullName || ''),
        phone: String(b.phone || ''),
        email: String(b.email || ''),
        city: String(b.city || 'Mogadishu'),
        interestType: String(b.interestType || 'Buyer'),
        budgetUsd: Number(b.budgetUsd || 0),
        notes: String(b.notes || ''),
        assignedAgentId: null,
        createdAt: new Date().toISOString(),
      });
      writeStore(store);
      return jsonRes({ ok: true }, 201);
    }
    if (pathname.startsWith('/api/admin/customers/') && method === 'DELETE') {
      const id = pathname.replace('/api/admin/customers/', '');
      store.customers = store.customers.filter((c) => c.id !== id);
      writeStore(store);
      return jsonRes({ ok: true });
    }

    if (pathname === '/api/admin/categories' && method === 'POST') {
      const b = parseJsonBody(init);
      store.categories.push({
        id: `cat-${crypto.randomUUID()}`,
        name: String(b.name || ''),
        description: String(b.description || ''),
        active: true,
      });
      writeStore(store);
      return jsonRes({ ok: true }, 201);
    }
    if (pathname.startsWith('/api/admin/categories/') && method === 'DELETE') {
      const id = pathname.replace('/api/admin/categories/', '');
      store.categories = store.categories.filter((c) => c.id !== id);
      writeStore(store);
      return jsonRes({ ok: true });
    }

    if (pathname === '/api/admin/locations' && method === 'POST') {
      const b = parseJsonBody(init);
      store.locations.push({
        id: `loc-${crypto.randomUUID()}`,
        city: String(b.city || ''),
        districts: Array.isArray(b.districts) ? b.districts.map(String) : [],
        active: true,
      });
      writeStore(store);
      return jsonRes({ ok: true }, 201);
    }
    if (pathname.startsWith('/api/admin/locations/') && method === 'DELETE') {
      const id = pathname.replace('/api/admin/locations/', '');
      store.locations = store.locations.filter((l) => l.id !== id);
      writeStore(store);
      return jsonRes({ ok: true });
    }

    if (pathname === '/api/admin/inquiries' && method === 'GET') {
      return jsonRes({ inquiries: store.inquiries });
    }
    if (pathname.startsWith('/api/admin/inquiries/') && method === 'PATCH') {
      const id = pathname.replace('/api/admin/inquiries/', '');
      const b = parseJsonBody(init);
      const target = store.inquiries.find((i) => i.id === id);
      if (target && (b.status === 'New' || b.status === 'Contacted' || b.status === 'Closed')) {
        target.status = b.status;
        writeStore(store);
      }
      return jsonRes({ ok: true });
    }
    if (pathname.startsWith('/api/admin/inquiries/') && method === 'DELETE') {
      const id = pathname.replace('/api/admin/inquiries/', '');
      store.inquiries = store.inquiries.filter((i) => i.id !== id);
      writeStore(store);
      return jsonRes({ ok: true });
    }
  }

  return jsonRes({ error: 'Endpoint not found.' }, 404);
}

export async function apiRequest(url: string, init: RequestInit = {}): Promise<Response> {
  const hasServer = await detectExpressBackend();
  if (hasServer) {
    return fetch(url, init);
  }
  return handleStaticApi(url, init);
}
