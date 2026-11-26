import { Router } from 'express';
import { z } from 'zod';
import { DB } from '../config/db';
import {
  decryptSecret,
  encryptSecret,
  generateCode,
  hashPassword,
} from '../utils/crypto';
import {
  AuthedRequest,
  logAudit,
  requireAuth,
  requireSuperAdmin,
} from '../middleware/auth';
import { seedInstanceBusinessData } from '../seed/seedData';

const router = Router();

router.use(requireAuth);

const createInstanceSchema = z.object({
  companyName: z.string().trim().min(2, 'Nom de la société / magasin requis'),
  contactName: z.string().trim().min(2, 'Nom du contact requis'),
  phone: z.string().trim().min(6, 'Téléphone requis'),
  whatsapp: z.string().trim().optional().default(''),
  email: z.string().trim().email('Email valide requis'),
  city: z.string().trim().optional().default('Casablanca'),
  address: z.string().trim().optional().default(''),
  mode: z.enum(['TEST', 'OFFICIAL']).default('TEST'),
  testDurationDays: z.number().min(1).max(365).optional().default(14),
  ownerLogin: z.string().trim().min(3, 'Identifiant de connexion requis'),
  ownerPassword: z.string().min(4, 'Mot de passe requis (min 4 caractères)'),
  includeFullDemo: z.boolean().optional().default(true),
  notes: z.string().optional().default(''),
});

router.get('/instances', requireSuperAdmin, async (_req, res) => {
  const instances = await DB.Instances.find({}, { sort: { createdAt: -1 } });
  const enriched = await Promise.all(
    instances.map(async (inst) => {
      const [productsCount, clientsCount, salesCount, usersCount] = await Promise.all([
        DB.Products.countDocuments({ instanceId: inst._id }),
        DB.Clients.countDocuments({ instanceId: inst._id }),
        DB.Sales.countDocuments({ instanceId: inst._id }),
        DB.Users.countDocuments({ instanceId: inst._id }),
      ]);
      return {
        _id: inst._id,
        code: inst.code,
        companyName: inst.companyName,
        contactName: inst.contactName,
        phone: inst.phone,
        whatsapp: inst.whatsapp,
        email: inst.email,
        city: inst.city,
        address: inst.address,
        mode: inst.mode,
        status: inst.status,
        expiresAt: inst.expiresAt,
        unlockedAt: inst.unlockedAt,
        ownerLogin: inst.ownerLogin,
        hasVaultPassword: Boolean(inst.encryptedOwnerPassword),
        notes: inst.notes,
        hasDemoData: inst.hasDemoData,
        createdAt: inst.createdAt,
        metrics: { productsCount, clientsCount, salesCount, usersCount },
      };
    })
  );
  return res.json({ instances: enriched });
});

router.post('/instances', requireSuperAdmin, async (req: AuthedRequest, res) => {
  const parsed = createInstanceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }
  const data = parsed.data;
  const loginNormalized = data.ownerLogin.toLowerCase();

  const existingUser = await DB.Users.findOne({
    $or: [{ username: loginNormalized }, { email: loginNormalized }],
  });
  if (existingUser) {
    return res.status(409).json({
      error: `L'identifiant "${data.ownerLogin}" est déjà utilisé par un autre compte.`,
    });
  }

  let expiresAt: string | null = null;
  if (data.mode === 'TEST') {
    const exp = new Date();
    exp.setDate(exp.getDate() + data.testDurationDays);
    expiresAt = exp.toISOString();
  }

  const instance = await DB.Instances.create({
    code: generateCode('INST'),
    companyName: data.companyName,
    contactName: data.contactName,
    phone: data.phone,
    whatsapp: data.whatsapp || data.phone,
    email: data.email.toLowerCase(),
    city: data.city,
    address: data.address,
    mode: data.mode,
    status: 'ACTIVE',
    expiresAt,
    unlockedAt: data.mode === 'OFFICIAL' ? new Date().toISOString() : null,
    ownerLogin: loginNormalized,
    encryptedOwnerPassword: encryptSecret(data.ownerPassword),
    notes: data.notes,
    hasDemoData: data.includeFullDemo,
  });

  const seeded = await seedInstanceBusinessData(
    instance._id,
    data.companyName,
    {
      fullName: data.contactName,
      email: loginNormalized.includes('@') ? loginNormalized : data.email.toLowerCase(),
      username: loginNormalized,
      passwordPlain: data.ownerPassword,
      phone: data.phone,
    },
    { includeFullDemo: data.includeFullDemo }
  );

  if (seeded.ownerUser) {
    await DB.Instances.findByIdAndUpdate(instance._id, {
      $set: { ownerUserId: seeded.ownerUser._id },
    });
  }

  await logAudit({
    instanceId: instance._id,
    instanceName: instance.companyName,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'INSTANCE_CREATED',
    resource: 'INSTANCE',
    resourceId: instance._id,
    status: 'SUCCESS',
    req,
    details: `Nouvelle instance ${data.mode} créée pour ${data.companyName} (login: ${loginNormalized})`,
  });

  return res.status(201).json({ instance });
});

router.post('/instances/:id/reveal-password', requireSuperAdmin, async (req: AuthedRequest, res) => {
  const inst = await DB.Instances.findById(req.params.id);
  if (!inst) {
    return res.status(404).json({ error: 'Instance introuvable' });
  }
  try {
    const plain = decryptSecret(inst.encryptedOwnerPassword);
    await logAudit({
      instanceId: inst._id,
      instanceName: inst.companyName,
      actorId: req.user._id,
      actorName: req.user.fullName,
      actorRole: req.user.role,
      action: 'PASSWORD_REVEALED',
      resource: 'INSTANCE_CREDENTIALS',
      resourceId: inst._id,
      status: 'WARNING',
      req,
      details: `Affichage du mot de passe d'accès client pour ${inst.ownerLogin}`,
    });
    return res.json({ password: plain });
  } catch {
    return res.status(500).json({ error: 'Impossible de déchiffrer les identifiants' });
  }
});

router.post('/instances/:id/unlock-official', requireSuperAdmin, async (req: AuthedRequest, res) => {
  const inst = await DB.Instances.findById(req.params.id);
  if (!inst) {
    return res.status(404).json({ error: 'Instance introuvable' });
  }
  const cleanDemo = Boolean(req.body?.purgeDemoData);

  if (cleanDemo) {
    await Promise.all([
      DB.Sales.deleteMany({ instanceId: inst._id }),
      DB.Orders.deleteMany({ instanceId: inst._id }),
      DB.Repairs.deleteMany({ instanceId: inst._id }),
      DB.Appointments.deleteMany({ instanceId: inst._id }),
      DB.Invoices.deleteMany({ instanceId: inst._id }),
      DB.Expenses.deleteMany({ instanceId: inst._id }),
      DB.Clients.deleteMany({ instanceId: inst._id }),
      DB.Prescriptions.deleteMany({ instanceId: inst._id }),
    ]);
  }

  const updated = await DB.Instances.findByIdAndUpdate(inst._id, {
    $set: {
      mode: 'OFFICIAL',
      status: 'ACTIVE',
      expiresAt: null,
      unlockedAt: new Date().toISOString(),
      hasDemoData: cleanDemo ? false : inst.hasDemoData,
    },
  });

  await DB.Notifications.create({
    instanceId: inst._id,
    category: 'SECURITE',
    title: 'Licence Officielle activée',
    message: 'Votre espace a été débloqué en version Officielle illimitée.',
    severity: 'INFO',
    isRead: false,
  });

  await logAudit({
    instanceId: inst._id,
    instanceName: inst.companyName,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'INSTANCE_UNLOCK_OFFICIAL',
    resource: 'INSTANCE',
    resourceId: inst._id,
    status: 'SUCCESS',
    req,
    details: `Déblocage TEST → OFFICIAL effectué${cleanDemo ? ' avec purge des données démo' : ''}`,
  });

  return res.json({ instance: updated });
});

router.patch('/instances/:id', requireSuperAdmin, async (req: AuthedRequest, res) => {
  const inst = await DB.Instances.findById(req.params.id);
  if (!inst) {
    return res.status(404).json({ error: 'Instance introuvable' });
  }
  const updates: Record<string, any> = {};
  const allowed = ['companyName', 'contactName', 'phone', 'whatsapp', 'email', 'city', 'address', 'status', 'notes'];
  for (const k of allowed) {
    if (req.body[k] !== undefined) updates[k] = req.body[k];
  }
  if (req.body.extendDays && Number(req.body.extendDays) > 0) {
    const base = inst.expiresAt ? new Date(inst.expiresAt) : new Date();
    base.setDate(base.getDate() + Number(req.body.extendDays));
    updates.expiresAt = base.toISOString();
    updates.status = 'ACTIVE';
  }
  if (req.body.newPassword && String(req.body.newPassword).length >= 4) {
    const newPass = String(req.body.newPassword);
    updates.encryptedOwnerPassword = encryptSecret(newPass);
    if (inst.ownerUserId) {
      await DB.Users.findByIdAndUpdate(inst.ownerUserId, {
        $set: { passwordHash: await hashPassword(newPass) },
      });
    }
  }

  const updated = await DB.Instances.findByIdAndUpdate(inst._id, { $set: updates });
  await logAudit({
    instanceId: inst._id,
    instanceName: inst.companyName,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'INSTANCE_UPDATED',
    resource: 'INSTANCE',
    resourceId: inst._id,
    status: 'SUCCESS',
    req,
    details: `Mise à jour instance (${Object.keys(updates).join(', ')})`,
  });
  return res.json({ instance: updated });
});

router.delete('/instances/:id', requireSuperAdmin, async (req: AuthedRequest, res) => {
  const inst = await DB.Instances.findById(req.params.id);
  if (!inst) {
    return res.status(404).json({ error: 'Instance introuvable' });
  }
  if (inst.code === 'INST-FLAGSHIP-01') {
    return res.status(400).json({ error: 'Impossible de supprimer l’instance principale de démonstration.' });
  }

  await Promise.all([
    DB.Stores.deleteMany({ instanceId: inst._id }),
    DB.Users.deleteMany({ instanceId: inst._id }),
    DB.Products.deleteMany({ instanceId: inst._id }),
    DB.Clients.deleteMany({ instanceId: inst._id }),
    DB.Prescriptions.deleteMany({ instanceId: inst._id }),
    DB.Sales.deleteMany({ instanceId: inst._id }),
    DB.Orders.deleteMany({ instanceId: inst._id }),
    DB.Repairs.deleteMany({ instanceId: inst._id }),
    DB.Appointments.deleteMany({ instanceId: inst._id }),
    DB.Invoices.deleteMany({ instanceId: inst._id }),
    DB.Expenses.deleteMany({ instanceId: inst._id }),
    DB.Purchases.deleteMany({ instanceId: inst._id }),
    DB.Brands.deleteMany({ instanceId: inst._id }),
    DB.Suppliers.deleteMany({ instanceId: inst._id }),
    DB.Promotions.deleteMany({ instanceId: inst._id }),
    DB.StockMovements.deleteMany({ instanceId: inst._id }),
    DB.CashSessions.deleteMany({ instanceId: inst._id }),
    DB.Notifications.deleteMany({ instanceId: inst._id }),
    DB.AppSettings.deleteMany({ instanceId: inst._id }),
    DB.Instances.deleteOne({ _id: inst._id }),
  ]);

  await logAudit({
    instanceId: 'GLOBAL',
    instanceName: inst.companyName,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'INSTANCE_DELETED',
    resource: 'INSTANCE',
    resourceId: inst._id,
    status: 'WARNING',
    req,
    details: `Suppression définitive de l'instance ${inst.companyName}`,
  });

  return res.json({ ok: true });
});

router.post('/instances/bulk-delete', requireSuperAdmin, async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucune instance sélectionnée' });
  let deletedCount = 0;
  for (const id of ids) {
    const inst = await DB.Instances.findById(id);
    if (!inst || inst.code === 'INST-FLAGSHIP-01') continue;
    await Promise.all([
      DB.Stores.deleteMany({ instanceId: inst._id }),
      DB.Users.deleteMany({ instanceId: inst._id }),
      DB.Products.deleteMany({ instanceId: inst._id }),
      DB.Clients.deleteMany({ instanceId: inst._id }),
      DB.Prescriptions.deleteMany({ instanceId: inst._id }),
      DB.Sales.deleteMany({ instanceId: inst._id }),
      DB.Orders.deleteMany({ instanceId: inst._id }),
      DB.Repairs.deleteMany({ instanceId: inst._id }),
      DB.Appointments.deleteMany({ instanceId: inst._id }),
      DB.Invoices.deleteMany({ instanceId: inst._id }),
      DB.Expenses.deleteMany({ instanceId: inst._id }),
      DB.Purchases.deleteMany({ instanceId: inst._id }),
      DB.Brands.deleteMany({ instanceId: inst._id }),
      DB.Suppliers.deleteMany({ instanceId: inst._id }),
      DB.Promotions.deleteMany({ instanceId: inst._id }),
      DB.StockMovements.deleteMany({ instanceId: inst._id }),
      DB.CashSessions.deleteMany({ instanceId: inst._id }),
      DB.Notifications.deleteMany({ instanceId: inst._id }),
      DB.AppSettings.deleteMany({ instanceId: inst._id }),
      DB.Instances.deleteOne({ _id: inst._id }),
    ]);
    deletedCount += 1;
  }
  return res.json({ ok: true, deletedCount });
});

router.post('/reset-demo', requireSuperAdmin, async (req: AuthedRequest, res) => {
  const targetId = req.activeInstanceId || req.user.instanceId;
  const inst = await DB.Instances.findById(targetId);
  if (!inst) {
    return res.status(404).json({ error: 'Instance introuvable' });
  }

  await Promise.all([
    DB.Stores.deleteMany({ instanceId: inst._id }),
    DB.Brands.deleteMany({ instanceId: inst._id }),
    DB.Suppliers.deleteMany({ instanceId: inst._id }),
    DB.Products.deleteMany({ instanceId: inst._id }),
    DB.StockMovements.deleteMany({ instanceId: inst._id }),
    DB.Clients.deleteMany({ instanceId: inst._id }),
    DB.Prescriptions.deleteMany({ instanceId: inst._id }),
    DB.Sales.deleteMany({ instanceId: inst._id }),
    DB.Orders.deleteMany({ instanceId: inst._id }),
    DB.Repairs.deleteMany({ instanceId: inst._id }),
    DB.Appointments.deleteMany({ instanceId: inst._id }),
    DB.Purchases.deleteMany({ instanceId: inst._id }),
    DB.Expenses.deleteMany({ instanceId: inst._id }),
    DB.CashSessions.deleteMany({ instanceId: inst._id }),
    DB.Invoices.deleteMany({ instanceId: inst._id }),
    DB.Promotions.deleteMany({ instanceId: inst._id }),
    DB.Notifications.deleteMany({ instanceId: inst._id }),
    DB.AppSettings.deleteMany({ instanceId: inst._id }),
  ]);

  // Remove non-superadmin, non-owner demo users for clean reseed
  const existingUsers = await DB.Users.find({ instanceId: inst._id });
  for (const u of existingUsers) {
    if (u.role !== 'SUPER_ADMIN' && u._id !== inst.ownerUserId) {
      await DB.Users.deleteOne({ _id: u._id });
    }
  }

  await seedInstanceBusinessData(inst._id, inst.companyName, undefined, {
    includeFullDemo: true,
  });

  await logAudit({
    instanceId: inst._id,
    instanceName: inst.companyName,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'DEMO_DATA_RESET',
    resource: 'INSTANCE',
    resourceId: inst._id,
    status: 'WARNING',
    req,
    details: `Réinitialisation des données de démonstration pour ${inst.companyName}`,
  });

  return res.json({ ok: true });
});

router.get('/audit-logs', async (req: AuthedRequest, res) => {
  const isSuper = req.user.role === 'SUPER_ADMIN';
  const query: Record<string, any> = {};

  if (!isSuper) {
    query.instanceId = req.activeInstanceId;
  } else if (req.query.instanceId && req.query.instanceId !== 'ALL') {
    query.instanceId = String(req.query.instanceId);
  }

  if (req.query.status && req.query.status !== 'ALL') {
    query.status = String(req.query.status);
  }
  if (req.query.action && req.query.action !== 'ALL') {
    query.action = String(req.query.action);
  }

  let logs = await DB.AuditLogs.find(query, {
    sort: { createdAt: -1 },
    limit: Number(req.query.limit) || 200,
  });

  const q = String(req.query.search || '').trim().toLowerCase();
  if (q) {
    logs = logs.filter(
      (l) =>
        l.actorName?.toLowerCase().includes(q) ||
        l.action?.toLowerCase().includes(q) ||
        l.details?.toLowerCase().includes(q) ||
        l.resource?.toLowerCase().includes(q) ||
        l.ipAddress?.toLowerCase().includes(q)
    );
  }

  return res.json({ logs });
});

export default router;
