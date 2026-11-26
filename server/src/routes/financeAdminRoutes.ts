import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { DB } from '../config/db';
import {
  AuthedRequest,
  buildStoreScopedQuery,
  logAudit,
  requireAuth,
  requireModule,
} from '../middleware/auth';
import { generateCode, hashPassword } from '../utils/crypto';
import { resolveEffectivePermissions } from '../config/permissions';

const router = Router();
router.use(requireAuth);

// Secure Multer setup for product & repair images
const uploadDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
      cb(null, `opt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Format image autorisé uniquement : JPG, PNG, WEBP'));
    }
    cb(null, true);
  },
});

router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Aucun fichier valide reçu' });
  }
  return res.json({ url: `/uploads/${req.file.filename}` });
});

// ==================== CASH SESSIONS ====================
router.get('/cash-sessions', requireModule('cash'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  const sessions = await DB.CashSessions.find(scope, { sort: { openedAt: -1 } });
  return res.json({ sessions });
});

router.post('/cash-sessions/open', requireModule('cash'), async (req: AuthedRequest, res) => {
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = req.body.storeId || req.activeStoreId || stores[0]?._id || '';
  const open = await DB.CashSessions.findOne({
    instanceId: req.activeInstanceId,
    storeId,
    status: 'OUVERTE',
  });
  if (open) return res.status(400).json({ error: 'Une caisse est déjà ouverte pour ce magasin.' });

  const openingBalance = Number(req.body.openingBalance || 0);
  const session = await DB.CashSessions.create({
    instanceId: req.activeInstanceId,
    storeId,
    openedAt: new Date().toISOString(),
    openedBy: req.user.fullName,
    openingBalance,
    expectedBalance: openingBalance,
    status: 'OUVERTE',
    transactions: [],
  });
  return res.status(201).json({ session });
});

router.post('/cash-sessions/:id/movement', requireModule('cash'), async (req: AuthedRequest, res) => {
  const session = await DB.CashSessions.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!session || session.status !== 'OUVERTE') {
    return res.status(400).json({ error: 'Session de caisse fermée ou introuvable' });
  }
  const type = req.body.type === 'SORTIE' ? 'SORTIE' : 'ENTREE';
  const amount = Math.max(0, Number(req.body.amount || 0));
  const delta = type === 'ENTREE' ? amount : -amount;

  const updated = await DB.CashSessions.findByIdAndUpdate(session._id, {
    $inc: { expectedBalance: delta },
    $push: {
      transactions: {
        type,
        label: req.body.label || (type === 'ENTREE' ? 'Entrée caisse' : 'Sortie caisse'),
        amount,
        date: new Date().toISOString(),
        actor: req.user.fullName,
      },
    },
  });
  return res.json({ session: updated });
});

router.post('/cash-sessions/:id/close', requireModule('cash'), async (req: AuthedRequest, res) => {
  const session = await DB.CashSessions.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!session || session.status !== 'OUVERTE') {
    return res.status(400).json({ error: 'Session déjà fermée' });
  }
  const updated = await DB.CashSessions.findByIdAndUpdate(session._id, {
    $set: {
      status: 'FERMEE',
      closedAt: new Date().toISOString(),
      closedBy: req.user.fullName,
      closingBalance: Number(req.body.closingBalance ?? session.expectedBalance),
    },
  });
  return res.json({ session: updated });
});

// ==================== INVOICES & QUOTES ====================
router.get('/invoices', requireModule('invoices'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  if (req.query.docType && req.query.docType !== 'ALL') {
    scope.docType = String(req.query.docType);
  }
  const invoices = await DB.Invoices.find(scope, { sort: { issueDate: -1, createdAt: -1 } });
  return res.json({ invoices });
});

router.post('/invoices', requireModule('invoices'), async (req: AuthedRequest, res) => {
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = req.body.storeId || req.activeStoreId || stores[0]?._id || '';
  const docType = req.body.docType || 'DEVIS';
  const prefix = docType === 'DEVIS' ? 'DEV' : docType === 'AVOIR' ? 'AVO' : 'FAC';

  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const total = items.reduce(
    (s: number, it: any) => s + Number(it.quantity || 1) * Number(it.unitPrice || 0),
    0
  );
  const taxAmount = Math.round((total * 20) / 120);

  const cl = req.body.clientId ? await DB.Clients.findById(req.body.clientId) : null;
  const doc = await DB.Invoices.create({
    instanceId: req.activeInstanceId,
    storeId,
    number: generateCode(prefix),
    docType,
    clientId: cl?._id || '',
    clientName: cl ? `${cl.firstName} ${cl.lastName}` : req.body.clientName || 'Client',
    clientPhone: cl?.phone || req.body.clientPhone || '',
    items,
    subtotal: total,
    taxAmount,
    total,
    paidAmount: Number(req.body.paidAmount || 0),
    status: docType === 'DEVIS' ? 'BROUILLON' : Number(req.body.paidAmount || 0) >= total ? 'PAYEE' : 'IMPAYEE',
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: req.body.dueDate || '',
    notes: req.body.notes || '',
  });
  return res.status(201).json({ invoice: doc });
});

router.patch('/invoices/:id/pay', requireModule('invoices'), async (req: AuthedRequest, res) => {
  const inv = await DB.Invoices.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!inv) return res.status(404).json({ error: 'Document introuvable' });
  const amount = Number(req.body.amount || inv.total - inv.paidAmount);
  const nextPaid = Math.min(inv.total, Number(inv.paidAmount || 0) + amount);
  const updated = await DB.Invoices.findByIdAndUpdate(inv._id, {
    $set: {
      paidAmount: nextPaid,
      status: nextPaid >= inv.total ? 'PAYEE' : 'PARTIELLE',
    },
  });
  return res.json({ invoice: updated });
});

router.post('/invoices/:id/convert', requireModule('invoices'), async (req: AuthedRequest, res) => {
  const quote = await DB.Invoices.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!quote) return res.status(404).json({ error: 'Devis introuvable' });
  const invoice = await DB.Invoices.create({
    ...quote,
    _id: undefined,
    number: generateCode('FAC'),
    docType: 'FACTURE',
    status: 'IMPAYEE',
    issueDate: new Date().toISOString().slice(0, 10),
  });
  await DB.Invoices.findByIdAndUpdate(quote._id, { $set: { status: 'ACCEPTE' } });
  return res.status(201).json({ invoice });
});

router.post('/invoices/bulk-delete', requireModule('invoices'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Invoices.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== EXPENSES ====================
router.get('/expenses', requireModule('expenses'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  const expenses = await DB.Expenses.find(scope, { sort: { date: -1 } });
  return res.json({ expenses });
});

router.post('/expenses', requireModule('expenses'), async (req: AuthedRequest, res) => {
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = req.body.storeId || req.activeStoreId || stores[0]?._id || '';
  const expense = await DB.Expenses.create({
    instanceId: req.activeInstanceId,
    storeId,
    category: req.body.category || 'Général',
    label: req.body.label,
    amount: Number(req.body.amount || 0),
    date: req.body.date || new Date().toISOString().slice(0, 10),
    paymentMethod: req.body.paymentMethod || 'VIREMENT',
    notes: req.body.notes || '',
    createdBy: req.user.fullName,
  });
  return res.status(201).json({ expense });
});

router.delete('/expenses/:id', requireModule('expenses'), async (req: AuthedRequest, res) => {
  await DB.Expenses.deleteOne({ _id: req.params.id, instanceId: req.activeInstanceId });
  return res.json({ ok: true });
});

router.post('/expenses/bulk-delete', requireModule('expenses'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Expenses.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== EMPLOYEES & PERMISSIONS ====================
router.get('/employees', requireModule('employees'), async (req: AuthedRequest, res) => {
  const users = await DB.Users.find({
    instanceId: req.activeInstanceId,
    role: { $ne: 'SUPER_ADMIN' },
  });
  return res.json({
    employees: users.map((u) => ({
      _id: u._id,
      username: u.username,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone,
      role: u.role,
      storeIds: u.storeIds || [],
      permissions: u.permissions || {},
      effectivePermissions: resolveEffectivePermissions(u),
      isActive: u.isActive,
      lastLoginAt: u.lastLoginAt,
      salesCount: u.salesCount || 0,
      salesTotal: u.salesTotal || 0,
    })),
  });
});

router.post('/employees', requireModule('employees'), async (req: AuthedRequest, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const username = String(req.body.username || email).trim().toLowerCase();
  const dup = await DB.Users.findOne({ $or: [{ email }, { username }] });
  if (dup) return res.status(409).json({ error: 'Email ou identifiant déjà utilisé' });

  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const created = await DB.Users.create({
    instanceId: req.activeInstanceId,
    storeIds: req.body.storeIds?.length ? req.body.storeIds : stores.map((s) => s._id),
    defaultStoreId: stores[0]?._id || '',
    username,
    email,
    passwordHash: await hashPassword(req.body.password || 'Opti2026!'),
    fullName: req.body.fullName,
    phone: req.body.phone || '',
    role: req.body.role || 'SALESPERSON',
    permissions: req.body.permissions || {},
    isActive: true,
    salesCount: 0,
    salesTotal: 0,
  });

  await logAudit({
    instanceId: req.activeInstanceId,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'EMPLOYEE_CREATED',
    resource: 'USER',
    resourceId: created._id,
    status: 'SUCCESS',
    req,
    details: `Ajout employé ${created.fullName} (${created.role})`,
  });

  return res.status(201).json({ employee: created });
});

router.put('/employees/:id', requireModule('employees'), async (req: AuthedRequest, res) => {
  const existing = await DB.Users.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!existing) return res.status(404).json({ error: 'Employé introuvable' });

  const updates: Record<string, any> = {};
  for (const k of ['fullName', 'phone', 'role', 'storeIds', 'permissions', 'isActive']) {
    if (req.body[k] !== undefined) updates[k] = req.body[k];
  }
  if (req.body.password) {
    updates.passwordHash = await hashPassword(req.body.password);
  }
  const updated = await DB.Users.findByIdAndUpdate(existing._id, { $set: updates });

  await logAudit({
    instanceId: req.activeInstanceId,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'EMPLOYEE_UPDATED',
    resource: 'USER',
    resourceId: existing._id,
    status: 'SUCCESS',
    req,
    details: `Mise à jour employé/permissions pour ${existing.fullName}`,
  });

  return res.json({ employee: updated });
});

router.post('/employees/bulk-delete', requireModule('employees'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids)
    ? req.body.ids.map(String).filter((id: string) => id && id !== req.user._id)
    : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun employé supprimable sélectionné' });
  const deletedCount = await DB.Users.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
    role: { $ne: 'SUPER_ADMIN' },
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== STORES ====================
router.get('/stores', async (req: AuthedRequest, res) => {
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  return res.json({ stores });
});

router.post('/stores', requireModule('stores'), async (req: AuthedRequest, res) => {
  const store = await DB.Stores.create({
    instanceId: req.activeInstanceId,
    name: req.body.name,
    code: req.body.code || generateCode('MAG'),
    city: req.body.city || '',
    address: req.body.address || '',
    phone: req.body.phone || '',
    email: req.body.email || '',
    managerName: req.body.managerName || '',
    isMain: Boolean(req.body.isMain),
    isActive: true,
  });
  return res.status(201).json({ store });
});

router.put('/stores/:id', requireModule('stores'), async (req: AuthedRequest, res) => {
  const updated = await DB.Stores.findByIdAndUpdate(req.params.id, { $set: req.body });
  return res.json({ store: updated });
});

router.post('/stores/bulk-delete', requireModule('stores'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun magasin sélectionné' });
  const deletedCount = await DB.Stores.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
    isMain: { $ne: true },
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== NOTIFICATIONS ====================
router.get('/notifications', async (req: AuthedRequest, res) => {
  const query: Record<string, any> = { instanceId: req.activeInstanceId };
  if (req.query.category && req.query.category !== 'ALL') {
    query.category = String(req.query.category);
  }
  const notifications = await DB.Notifications.find(query, {
    sort: { createdAt: -1 },
    limit: 100,
  });
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return res.json({ notifications, unreadCount });
});

router.patch('/notifications/:id/read', async (req: AuthedRequest, res) => {
  const updated = await DB.Notifications.findByIdAndUpdate(req.params.id, {
    $set: { isRead: true },
  });
  return res.json({ notification: updated });
});

router.post('/notifications/read-all', async (req: AuthedRequest, res) => {
  await DB.Notifications.updateMany(
    { instanceId: req.activeInstanceId, isRead: false },
    { $set: { isRead: true } }
  );
  return res.json({ ok: true });
});

router.post('/notifications/bulk-delete', async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucune notification sélectionnée' });
  const deletedCount = await DB.Notifications.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== SETTINGS & BACKUP ====================
router.get('/settings', async (req: AuthedRequest, res) => {
  let settings = await DB.AppSettings.findOne({ instanceId: req.activeInstanceId });
  if (!settings) {
    settings = await DB.AppSettings.create({ instanceId: req.activeInstanceId });
  }
  return res.json({ settings });
});

router.put('/settings', requireModule('settings'), async (req: AuthedRequest, res) => {
  const existing = await DB.AppSettings.findOne({ instanceId: req.activeInstanceId });
  if (!existing) {
    const created = await DB.AppSettings.create({
      ...req.body,
      instanceId: req.activeInstanceId,
    });
    return res.json({ settings: created });
  }
  const updated = await DB.AppSettings.findByIdAndUpdate(existing._id, {
    $set: req.body,
  });
  return res.json({ settings: updated });
});

router.get('/settings/backup', requireModule('settings'), async (req: AuthedRequest, res) => {
  const id = req.activeInstanceId;
  const [products, clients, sales, orders, repairs, appointments, invoices, settings] =
    await Promise.all([
      DB.Products.find({ instanceId: id }),
      DB.Clients.find({ instanceId: id }),
      DB.Sales.find({ instanceId: id }),
      DB.Orders.find({ instanceId: id }),
      DB.Repairs.find({ instanceId: id }),
      DB.Appointments.find({ instanceId: id }),
      DB.Invoices.find({ instanceId: id }),
      DB.AppSettings.findOne({ instanceId: id }),
    ]);

  return res.json({
    exportedAt: new Date().toISOString(),
    instanceId: id,
    data: { products, clients, sales, orders, repairs, appointments, invoices, settings },
  });
});

export default router;
