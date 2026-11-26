import { Router } from 'express';
import { DB, withTransaction } from '../config/db';
import {
  AuthedRequest,
  buildStoreScopedQuery,
  logAudit,
  requireAuth,
  requireModule,
} from '../middleware/auth';
import { generateCode } from '../utils/crypto';

const router = Router();
router.use(requireAuth);

// ==================== SALES & POS ====================
router.get('/sales', requireModule('sales'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  let sales = await DB.Sales.find(scope, { sort: { saleDate: -1 } });
  const search = String(req.query.search || '').trim().toLowerCase();
  if (search) {
    sales = sales.filter(
      (s) =>
        s.saleNumber.toLowerCase().includes(search) ||
        s.clientName.toLowerCase().includes(search)
    );
  }
  return res.json({ sales });
});

router.post('/sales', requireModule('sales'), async (req: AuthedRequest, res) => {
  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
  if (rawItems.length === 0) {
    return res.status(400).json({ error: 'Le panier est vide' });
  }

  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = req.body.storeId || req.activeStoreId || stores[0]?._id || '';
  const settings = await DB.AppSettings.findOne({ instanceId: req.activeInstanceId });

  const result = await withTransaction(async () => {
    const items: any[] = [];
    let subtotal = 0;

    for (const row of rawItems) {
      const prod = await DB.Products.findOne({
        _id: row.productId,
        instanceId: req.activeInstanceId,
      });
      if (!prod) throw new Error(`Produit introuvable: ${row.productId}`);
      const qty = Math.max(1, Number(row.quantity || 1));

      if (prod.category !== 'SERVICES') {
        if (Number(prod.quantity || 0) < qty) {
          throw new Error(`Stock insuffisant pour ${prod.name} (disponible: ${prod.quantity})`);
        }
        const prevQty = Number(prod.quantity || 0);
        const nextQty = prevQty - qty;
        await DB.Products.findByIdAndUpdate(prod._id, { $set: { quantity: nextQty } });

        await DB.StockMovements.create({
          instanceId: req.activeInstanceId,
          storeId,
          productId: prod._id,
          productName: prod.name,
          sku: prod.sku,
          type: 'VENTE',
          quantityDelta: -qty,
          previousQty: prevQty,
          newQty: nextQty,
          reason: 'Vente caisse POS',
          performedBy: req.user.fullName,
        });

        if (nextQty <= Number(prod.minThreshold || 3)) {
          await DB.Notifications.create({
            instanceId: req.activeInstanceId,
            storeId,
            category: 'STOCK',
            title: nextQty === 0 ? `Rupture: ${prod.name}` : `Stock faible: ${prod.name}`,
            message: `Stock restant après vente: ${nextQty} unité(s).`,
            severity: nextQty === 0 ? 'CRITICAL' : 'WARNING',
            isRead: false,
            link: '/inventory',
          });
        }
      }

      const unitPrice = Number(row.unitPrice ?? prod.sellingPrice);
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;

      items.push({
        productId: prod._id,
        name: prod.name,
        sku: prod.sku,
        category: prod.category,
        brand: prod.brand,
        quantity: qty,
        unitPrice,
        purchasePrice: prod.purchasePrice,
        lineTotal,
      });
    }

    const discountType = req.body.discountType === 'PERCENT' ? 'PERCENT' : 'FIXED';
    const discountValue = Math.max(0, Number(req.body.discountValue || 0));
    const discountAmount =
      discountType === 'PERCENT'
        ? Math.round((subtotal * Math.min(100, discountValue)) / 100)
        : Math.min(subtotal, discountValue);

    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const taxRate = Number(req.body.taxRate ?? settings?.taxRate ?? 20);
    // Prices TTC by default, extract TVA component transparently
    const taxAmount = Math.round((afterDiscount * taxRate) / (100 + taxRate));
    const total = afterDiscount;

    const payments = Array.isArray(req.body.payments) && req.body.payments.length > 0
      ? req.body.payments
      : [{ method: req.body.paymentMethod || 'ESPECES', amount: Number(req.body.paidAmount ?? total) }];

    const paidAmount = Math.min(
      total,
      payments.reduce((s: number, p: any) => s + Number(p.amount || 0), 0)
    );
    const remainingAmount = Math.max(0, total - paidAmount);
    const status = remainingAmount === 0 ? 'PAYEE' : 'PARTIELLE';

    let clientName = req.body.clientName || 'Client Comptoir';
    let clientPhone = req.body.clientPhone || '';
    if (req.body.clientId) {
      const cl = await DB.Clients.findById(req.body.clientId);
      if (cl) {
        clientName = `${cl.firstName} ${cl.lastName}`;
        clientPhone = cl.phone;
        await DB.Clients.findByIdAndUpdate(cl._id, {
          $inc: { totalSpent: paidAmount },
          $set: { lastVisitAt: new Date().toISOString() },
        });
      }
    }

    const saleNumber = generateCode('VTE');
    const saleDate = new Date().toISOString();

    const sale = await DB.Sales.create({
      instanceId: req.activeInstanceId,
      storeId,
      saleNumber,
      clientId: req.body.clientId || '',
      clientName,
      clientPhone,
      items,
      subtotal,
      discountType,
      discountValue,
      discountAmount,
      taxRate,
      taxAmount,
      total,
      paidAmount,
      remainingAmount,
      payments: payments.map((p: any) => ({ ...p, date: saleDate })),
      paymentMethod: payments.length > 1 ? 'MIXTE' : payments[0]?.method || 'ESPECES',
      status,
      employeeId: req.user._id,
      employeeName: req.user.fullName,
      notes: req.body.notes || '',
      saleDate,
    });

    await DB.Users.findByIdAndUpdate(req.user._id, {
      $inc: { salesCount: 1, salesTotal: total },
    });

    // Generate Invoice automatically
    const invPrefix = settings?.invoicePrefix || 'FAC';
    const invoice = await DB.Invoices.create({
      instanceId: req.activeInstanceId,
      storeId,
      number: generateCode(invPrefix),
      docType: 'FACTURE',
      saleId: sale._id,
      clientId: req.body.clientId || '',
      clientName,
      clientPhone,
      items,
      subtotal: afterDiscount,
      taxAmount,
      total,
      paidAmount,
      status: remainingAmount === 0 ? 'PAYEE' : 'PARTIELLE',
      issueDate: saleDate.slice(0, 10),
      dueDate: saleDate.slice(0, 10),
      notes: req.body.notes || '',
    });

    // Update open cash session if any cash payment
    const cashPortion = payments
      .filter((p: any) => p.method === 'ESPECES')
      .reduce((s: number, p: any) => s + Number(p.amount || 0), 0);
    if (cashPortion > 0) {
      const openSession = await DB.CashSessions.findOne({
        instanceId: req.activeInstanceId,
        storeId,
        status: 'OUVERTE',
      });
      if (openSession) {
        await DB.CashSessions.findByIdAndUpdate(openSession._id, {
          $inc: { expectedBalance: cashPortion },
          $push: {
            transactions: {
              type: 'ENTREE',
              label: `Vente ${saleNumber} (Espèces)`,
              amount: cashPortion,
              date: saleDate,
              actor: req.user.fullName,
            },
          },
        });
      }
    }

    return { sale, invoice };
  });

  await logAudit({
    instanceId: req.activeInstanceId,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'SALE_COMPLETED',
    resource: 'SALE',
    resourceId: result.sale._id,
    status: 'SUCCESS',
    req,
    details: `Vente ${result.sale.saleNumber} validée (${result.sale.total} MAD)`,
  });

  return res.status(201).json(result);
});

router.post('/sales/:id/payment', requireModule('sales'), async (req: AuthedRequest, res) => {
  const sale = await DB.Sales.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!sale) return res.status(404).json({ error: 'Vente introuvable' });
  const amount = Math.min(sale.remainingAmount, Math.max(0, Number(req.body.amount || 0)));
  if (amount <= 0) return res.status(400).json({ error: 'Montant invalide' });

  const nextPaid = sale.paidAmount + amount;
  const nextRemaining = Math.max(0, sale.total - nextPaid);
  const updated = await DB.Sales.findByIdAndUpdate(sale._id, {
    $set: {
      paidAmount: nextPaid,
      remainingAmount: nextRemaining,
      status: nextRemaining === 0 ? 'PAYEE' : 'PARTIELLE',
    },
    $push: {
      payments: {
        method: req.body.method || 'ESPECES',
        amount,
        date: new Date().toISOString(),
      },
    },
  });
  return res.json({ sale: updated });
});

router.post('/sales/:id/cancel', requireModule('sales'), async (req: AuthedRequest, res) => {
  const sale = await DB.Sales.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!sale) return res.status(404).json({ error: 'Vente introuvable' });
  if (sale.status === 'ANNULEE') return res.status(400).json({ error: 'Déjà annulée' });

  const nextStatus = req.body.isReturn ? 'RETOURNEE' : 'ANNULEE';

  await withTransaction(async () => {
    for (const item of sale.items || []) {
      if (item.category === 'SERVICES' || !item.productId) continue;
      const prod = await DB.Products.findById(item.productId);
      if (!prod) continue;
      const prevQty = Number(prod.quantity || 0);
      const nextQty = prevQty + Number(item.quantity || 1);
      await DB.Products.findByIdAndUpdate(prod._id, { $set: { quantity: nextQty } });
      await DB.StockMovements.create({
        instanceId: req.activeInstanceId,
        storeId: sale.storeId,
        productId: prod._id,
        productName: prod.name,
        sku: prod.sku,
        type: 'ENTREE',
        quantityDelta: Number(item.quantity || 1),
        previousQty: prevQty,
        newQty: nextQty,
        reason: `${nextStatus} vente ${sale.saleNumber}`,
        performedBy: req.user.fullName,
      });
    }
    await DB.Sales.findByIdAndUpdate(sale._id, { $set: { status: nextStatus } });
  });

  await logAudit({
    instanceId: req.activeInstanceId,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: nextStatus === 'RETOURNEE' ? 'SALE_RETURNED' : 'SALE_CANCELLED',
    resource: 'SALE',
    resourceId: sale._id,
    status: 'WARNING',
    req,
    details: `${nextStatus} de la vente ${sale.saleNumber}`,
  });

  return res.json({ ok: true });
});

router.post('/sales/bulk-delete', requireModule('sales'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Sales.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== OPTICAL ORDERS ====================
router.get('/orders', requireModule('orders'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  const orders = await DB.Orders.find(scope, { sort: { createdAt: -1 } });
  return res.json({ orders });
});

router.post('/orders', requireModule('orders'), async (req: AuthedRequest, res) => {
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = req.body.storeId || req.activeStoreId || stores[0]?._id || '';
  const cl = req.body.clientId ? await DB.Clients.findById(req.body.clientId) : null;
  const totalPrice = Number(req.body.totalPrice || 0);
  const deposit = Number(req.body.deposit || 0);

  const order = await DB.Orders.create({
    instanceId: req.activeInstanceId,
    storeId,
    orderNumber: generateCode('CMD'),
    clientId: cl?._id || req.body.clientId || '',
    clientName: cl ? `${cl.firstName} ${cl.lastName}` : req.body.clientName || 'Client',
    clientPhone: cl?.phone || req.body.clientPhone || '',
    prescriptionId: req.body.prescriptionId || '',
    frameName: req.body.frameName || '',
    lensesDescription: req.body.lensesDescription || '',
    items: req.body.items || [],
    totalPrice,
    deposit,
    remainingAmount: Math.max(0, totalPrice - deposit),
    status: req.body.status || (deposit > 0 ? 'ACOMPTE_RECU' : 'NOUVELLE'),
    orderDate: new Date().toISOString().slice(0, 10),
    estimatedDate: req.body.estimatedDate || '',
    employeeId: req.user._id,
    employeeName: req.user.fullName,
    notes: req.body.notes || '',
    timeline: [
      {
        status: req.body.status || 'NOUVELLE',
        date: new Date().toISOString(),
        actor: req.user.fullName,
      },
    ],
  });

  return res.status(201).json({ order });
});

router.patch('/orders/:id/status', requireModule('orders'), async (req: AuthedRequest, res) => {
  const existing = await DB.Orders.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!existing) return res.status(404).json({ error: 'Commande introuvable' });

  const nextStatus = req.body.status;
  const updates: Record<string, any> = { status: nextStatus };
  if (nextStatus === 'LIVREE') {
    updates.deliveryDate = new Date().toISOString().slice(0, 10);
    updates.remainingAmount = 0;
  }

  const updated = await DB.Orders.findByIdAndUpdate(existing._id, {
    $set: updates,
    $push: {
      timeline: {
        status: nextStatus,
        date: new Date().toISOString(),
        actor: req.user.fullName,
      },
    },
  });

  if (nextStatus === 'PRETE') {
    await DB.Notifications.create({
      instanceId: req.activeInstanceId,
      storeId: existing.storeId,
      category: 'COMMANDE',
      title: `Commande prête: ${existing.orderNumber}`,
      message: `La commande de ${existing.clientName} est prête pour livraison.`,
      severity: 'INFO',
      isRead: false,
      link: '/orders',
    });
  }

  return res.json({ order: updated });
});

router.post('/orders/:id/deposit', requireModule('orders'), async (req: AuthedRequest, res) => {
  const existing = await DB.Orders.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!existing) return res.status(404).json({ error: 'Commande introuvable' });

  const added = Math.max(0, Number(req.body.amount || 0));
  if (!added) return res.status(400).json({ error: 'Montant invalide' });

  const nextDeposit = Math.min(Number(existing.totalPrice || 0), Number(existing.deposit || 0) + added);
  const nextRemaining = Math.max(0, Number(existing.totalPrice || 0) - nextDeposit);
  const nextStatus =
    existing.status === 'NOUVELLE' || existing.status === 'ATTENTE_VALIDATION'
      ? 'ACOMPTE_RECU'
      : existing.status;

  const updated = await DB.Orders.findByIdAndUpdate(existing._id, {
    $set: {
      deposit: nextDeposit,
      remainingAmount: nextRemaining,
      status: nextStatus,
    },
    $push: {
      timeline: {
        status: nextStatus,
        date: new Date().toISOString(),
        actor: `${req.user.fullName} (Acompte +${added})`,
      },
    },
  });

  const openSession = await DB.CashSessions.findOne({
    instanceId: req.activeInstanceId,
    storeId: existing.storeId,
    status: 'OUVERTE',
  });
  if (openSession) {
    await DB.CashSessions.findByIdAndUpdate(openSession._id, {
      $inc: { expectedBalance: added },
      $push: {
        transactions: {
          type: 'ENTREE',
          label: `Acompte commande ${existing.orderNumber} (${existing.clientName})`,
          amount: added,
          date: new Date().toISOString(),
          actor: req.user.fullName,
        },
      },
    });
  }

  return res.json({ order: updated });
});

router.delete('/orders/:id', requireModule('orders'), async (req: AuthedRequest, res) => {
  await DB.Orders.deleteOne({ _id: req.params.id, instanceId: req.activeInstanceId });
  return res.json({ ok: true });
});

router.post('/orders/bulk-delete', requireModule('orders'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Orders.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== WORKSHOP REPAIRS (KANBAN) ====================
router.get('/repairs', requireModule('repairs'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  const repairs = await DB.Repairs.find(scope, { sort: { createdAt: -1 } });
  return res.json({ repairs });
});

router.post('/repairs', requireModule('repairs'), async (req: AuthedRequest, res) => {
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = req.body.storeId || req.activeStoreId || stores[0]?._id || '';
  const cl = req.body.clientId ? await DB.Clients.findById(req.body.clientId) : null;

  const repair = await DB.Repairs.create({
    instanceId: req.activeInstanceId,
    storeId,
    repairNumber: generateCode('ATL'),
    clientId: cl?._id || '',
    clientName: cl ? `${cl.firstName} ${cl.lastName}` : req.body.clientName || 'Client',
    clientPhone: cl?.phone || req.body.clientPhone || '',
    productName: req.body.productName || 'Monture client',
    workType: req.body.workType || 'Réparation',
    issueDescription: req.body.issueDescription || '',
    beforePhotos: req.body.beforePhotos || [],
    afterPhotos: req.body.afterPhotos || [],
    cost: Number(req.body.cost || 0),
    technicianName: req.body.technicianName || req.user.fullName,
    receivedDate: new Date().toISOString().slice(0, 10),
    estimatedDate: req.body.estimatedDate || '',
    status: req.body.status || 'RECU',
    notes: req.body.notes || '',
  });
  return res.status(201).json({ repair });
});

router.patch('/repairs/:id', requireModule('repairs'), async (req: AuthedRequest, res) => {
  const updates = { ...req.body };
  if (updates.status === 'TERMINE' || updates.status === 'LIVRE') {
    updates.completedDate = new Date().toISOString().slice(0, 10);
  }
  const updated = await DB.Repairs.findByIdAndUpdate(req.params.id, { $set: updates });
  if (updates.status === 'TERMINE' && updated) {
    await DB.Notifications.create({
      instanceId: req.activeInstanceId,
      storeId: updated.storeId,
      category: 'ATELIER',
      title: `Réparation terminée: ${updated.repairNumber}`,
      message: `L'intervention sur ${updated.productName} (${updated.clientName}) est terminée.`,
      severity: 'INFO',
      isRead: false,
      link: '/repairs',
    });
  }
  return res.json({ repair: updated });
});

router.delete('/repairs/:id', requireModule('repairs'), async (req: AuthedRequest, res) => {
  await DB.Repairs.deleteOne({ _id: req.params.id, instanceId: req.activeInstanceId });
  return res.json({ ok: true });
});

router.post('/repairs/bulk-delete', requireModule('repairs'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Repairs.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

export default router;
