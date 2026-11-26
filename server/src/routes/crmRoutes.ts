import { Router } from 'express';
import { z } from 'zod';
import { DB } from '../config/db';
import { userHasModuleAccess } from '../config/permissions';
import {
  AuthedRequest,
  buildStoreScopedQuery,
  logAudit,
  requireAuth,
  requireModule,
} from '../middleware/auth';

const router = Router();
router.use(requireAuth);

// ==================== CLIENTS ====================
const clientSchema = z.object({
  firstName: z.string().trim().min(1, 'Prénom requis'),
  lastName: z.string().trim().min(1, 'Nom requis'),
  phone: z.string().trim().min(6, 'Téléphone requis'),
  whatsapp: z.string().optional().default(''),
  email: z.string().optional().default(''),
  address: z.string().optional().default(''),
  birthDate: z.string().optional().default(''),
  gender: z.string().optional().default(''),
  notes: z.string().optional().default(''),
  consentMarketing: z.boolean().optional().default(false),
  consentHealthData: z.boolean().optional().default(true),
  storeId: z.string().optional(),
});

router.get('/clients', requireModule('clients'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  let clients = await DB.Clients.find(scope, { sort: { createdAt: -1 } });
  const search = String(req.query.search || '').trim().toLowerCase();
  if (search) {
    clients = clients.filter(
      (c) =>
        `${c.firstName} ${c.lastName}`.toLowerCase().includes(search) ||
        c.phone.toLowerCase().includes(search) ||
        c.email?.toLowerCase().includes(search)
    );
  }
  return res.json({ clients });
});

router.post('/clients', requireModule('clients'), async (req: AuthedRequest, res) => {
  const parsed = clientSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }
  const d = parsed.data;
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = d.storeId || req.activeStoreId || stores[0]?._id || '';

  const client = await DB.Clients.create({
    ...d,
    whatsapp: d.whatsapp || d.phone,
    instanceId: req.activeInstanceId,
    storeId,
    totalSpent: 0,
    lastVisitAt: new Date().toISOString(),
    interactions: [
      {
        date: new Date().toISOString(),
        type: 'Création dossier',
        summary: `Fiche créée par ${req.user.fullName}`,
      },
    ],
  });
  return res.status(201).json({ client });
});

router.put('/clients/:id', requireModule('clients'), async (req: AuthedRequest, res) => {
  const existing = await DB.Clients.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!existing) return res.status(404).json({ error: 'Client introuvable' });

  const updated = await DB.Clients.findByIdAndUpdate(existing._id, {
    $set: req.body,
  });
  return res.json({ client: updated });
});

router.post('/clients/:id/interactions', requireModule('clients'), async (req: AuthedRequest, res) => {
  const existing = await DB.Clients.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!existing) return res.status(404).json({ error: 'Client introuvable' });

  const updated = await DB.Clients.findByIdAndUpdate(existing._id, {
    $push: {
      interactions: {
        date: new Date().toISOString(),
        type: req.body.type || 'Note',
        summary: req.body.summary || '',
        actor: req.user.fullName,
      },
    },
  });
  return res.json({ client: updated });
});

router.get('/clients/:id/details', requireModule('clients'), async (req: AuthedRequest, res) => {
  const client = await DB.Clients.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!client) return res.status(404).json({ error: 'Client introuvable' });

  const canSeePrescriptions = userHasModuleAccess(req.user, 'prescriptions');

  const [sales, invoices, orders, repairs, appointments, prescriptions] = await Promise.all([
    DB.Sales.find({ instanceId: req.activeInstanceId, clientId: client._id }, { sort: { saleDate: -1 } }),
    DB.Invoices.find({ instanceId: req.activeInstanceId, clientId: client._id }, { sort: { issueDate: -1 } }),
    DB.Orders.find({ instanceId: req.activeInstanceId, clientId: client._id }, { sort: { createdAt: -1 } }),
    DB.Repairs.find({ instanceId: req.activeInstanceId, clientId: client._id }, { sort: { createdAt: -1 } }),
    DB.Appointments.find({ instanceId: req.activeInstanceId, clientId: client._id }, { sort: { date: -1 } }),
    canSeePrescriptions
      ? DB.Prescriptions.find(
          { instanceId: req.activeInstanceId, clientId: client._id },
          { sort: { prescriptionDate: -1 } }
        )
      : Promise.resolve([]),
  ]);

  return res.json({
    client,
    sales,
    invoices,
    orders,
    repairs,
    appointments,
    prescriptions,
    canSeePrescriptions,
  });
});

router.delete('/clients/:id', requireModule('clients'), async (req: AuthedRequest, res) => {
  await DB.Clients.deleteOne({ _id: req.params.id, instanceId: req.activeInstanceId });
  return res.json({ ok: true });
});

router.post('/clients/bulk-delete', requireModule('clients'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Clients.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== PRESCRIPTIONS (PROTECTED HEALTH DATA) ====================
router.get('/prescriptions', requireModule('prescriptions'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  if (req.query.clientId) scope.clientId = String(req.query.clientId);

  let prescriptions = await DB.Prescriptions.find(scope, {
    sort: { prescriptionDate: -1 },
  });

  const search = String(req.query.search || '').trim().toLowerCase();
  if (search) {
    prescriptions = prescriptions.filter(
      (p) =>
        p.clientName.toLowerCase().includes(search) ||
        p.correctionType?.toLowerCase().includes(search) ||
        p.recommendedLensType?.toLowerCase().includes(search)
    );
  }

  return res.json({ prescriptions });
});

router.post('/prescriptions', requireModule('prescriptions'), async (req: AuthedRequest, res) => {
  const client = await DB.Clients.findOne({
    _id: req.body.clientId,
    instanceId: req.activeInstanceId,
  });
  if (!client) return res.status(400).json({ error: 'Client introuvable' });

  const created = await DB.Prescriptions.create({
    instanceId: req.activeInstanceId,
    storeId: client.storeId || req.activeStoreId || '',
    clientId: client._id,
    clientName: `${client.firstName} ${client.lastName}`,
    prescriptionDate: req.body.prescriptionDate || new Date().toISOString().slice(0, 10),
    validityDate: req.body.validityDate || '',
    od: req.body.od || {},
    og: req.body.og || {},
    correctionType: req.body.correctionType || 'Unifocaux',
    recommendedLensType: req.body.recommendedLensType || '',
    notes: req.body.notes || '',
    createdBy: req.user.fullName,
  });

  await logAudit({
    instanceId: req.activeInstanceId,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'PRESCRIPTION_CREATED',
    resource: 'PRESCRIPTION',
    resourceId: created._id,
    status: 'SUCCESS',
    req,
    details: `Création prescription optique pour ${created.clientName}`,
  });

  return res.status(201).json({ prescription: created });
});

router.put('/prescriptions/:id', requireModule('prescriptions'), async (req: AuthedRequest, res) => {
  const existing = await DB.Prescriptions.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!existing) return res.status(404).json({ error: 'Prescription introuvable' });

  const updated = await DB.Prescriptions.findByIdAndUpdate(existing._id, {
    $set: req.body,
  });

  await logAudit({
    instanceId: req.activeInstanceId,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'PRESCRIPTION_UPDATED',
    resource: 'PRESCRIPTION',
    resourceId: existing._id,
    status: 'SUCCESS',
    req,
    details: `Modification prescription optique de ${existing.clientName}`,
  });

  return res.json({ prescription: updated });
});

router.delete('/prescriptions/:id', requireModule('prescriptions'), async (req: AuthedRequest, res) => {
  await DB.Prescriptions.deleteOne({ _id: req.params.id, instanceId: req.activeInstanceId });
  return res.json({ ok: true });
});

router.post('/prescriptions/bulk-delete', requireModule('prescriptions'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Prescriptions.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== APPOINTMENTS ====================
router.get('/appointments', requireModule('appointments'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  const appointments = await DB.Appointments.find(scope, {
    sort: { date: 1, time: 1 },
  });
  return res.json({ appointments });
});

router.post('/appointments', requireModule('appointments'), async (req: AuthedRequest, res) => {
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = req.body.storeId || req.activeStoreId || stores[0]?._id || '';
  let clientName = req.body.clientName || '';
  let phone = req.body.phone || '';

  if (req.body.clientId) {
    const cl = await DB.Clients.findById(req.body.clientId);
    if (cl) {
      clientName = `${cl.firstName} ${cl.lastName}`;
      phone = cl.phone;
    }
  }

  const apt = await DB.Appointments.create({
    instanceId: req.activeInstanceId,
    storeId,
    clientId: req.body.clientId || '',
    clientName,
    phone,
    date: req.body.date || new Date().toISOString().slice(0, 10),
    time: req.body.time || '10:00',
    durationMinutes: Number(req.body.durationMinutes || 30),
    type: req.body.type || 'Essayage',
    employeeName: req.body.employeeName || req.user.fullName,
    status: req.body.status || 'PLANIFIE',
    notes: req.body.notes || '',
  });
  return res.status(201).json({ appointment: apt });
});

router.put('/appointments/:id', requireModule('appointments'), async (req: AuthedRequest, res) => {
  const updated = await DB.Appointments.findByIdAndUpdate(req.params.id, {
    $set: req.body,
  });
  return res.json({ appointment: updated });
});

router.delete('/appointments/:id', requireModule('appointments'), async (req: AuthedRequest, res) => {
  await DB.Appointments.deleteOne({ _id: req.params.id, instanceId: req.activeInstanceId });
  return res.json({ ok: true });
});

router.post('/appointments/bulk-delete', requireModule('appointments'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Appointments.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

export default router;
