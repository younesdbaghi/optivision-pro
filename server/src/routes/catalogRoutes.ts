import { Router } from 'express';
import { z } from 'zod';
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

// ==================== PRODUCTS ====================
const productSchema = z.object({
  name: z.string().trim().min(2, 'Nom du produit obligatoire (min. 2 caractères)'),
  sku: z.string().trim().min(2, 'SKU obligatoire (min. 2 caractères)'),
  barcode: z.string().optional().default(''),
  category: z.enum([
    'MONTURES_OPTIQUES',
    'LUNETTES_SOLEIL',
    'VERRES_OPTIQUES',
    'LENTILLES',
    'ACCESSOIRES',
    'SERVICES',
  ]),
  subCategory: z.string().optional().default(''),
  brand: z.string().optional().default(''),
  model: z.string().optional().default(''),
  description: z.string().optional().default(''),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  quantity: z.coerce.number().min(0),
  minThreshold: z.coerce.number().min(0).default(3),
  supplierId: z.string().optional().default(''),
  supplierName: z.string().optional().default(''),
  color: z.string().optional().default(''),
  material: z.string().optional().default(''),
  shape: z.string().optional().default(''),
  gender: z.string().optional().default('Unisexe'),
  size: z.string().optional().default(''),
  images: z.array(z.string()).optional().default([]),
  status: z.enum(['ACTIF', 'INACTIF', 'ARCHIVE']).optional().default('ACTIF'),
  storeId: z.string().optional(),
  frameSpecs: z.any().optional(),
  lensSpecs: z.any().optional(),
});

router.get('/products', requireModule('products'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  if (req.query.category && req.query.category !== 'ALL') {
    scope.category = String(req.query.category);
  }
  let products = await DB.Products.find(scope, { sort: { createdAt: -1 } });

  const search = String(req.query.search || '').trim().toLowerCase();
  if (search) {
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.sku.toLowerCase().includes(search) ||
        p.barcode?.toLowerCase().includes(search) ||
        p.brand?.toLowerCase().includes(search) ||
        p.subCategory?.toLowerCase().includes(search)
    );
  }

  if (req.query.stockFilter === 'LOW') {
    products = products.filter(
      (p) => p.category !== 'SERVICES' && p.quantity > 0 && p.quantity <= (p.minThreshold || 3)
    );
  } else if (req.query.stockFilter === 'OUT') {
    products = products.filter((p) => p.category !== 'SERVICES' && p.quantity <= 0);
  }

  const sortBy = String(req.query.sortBy || '');
  if (sortBy === 'price_asc') products.sort((a, b) => a.sellingPrice - b.sellingPrice);
  if (sortBy === 'price_desc') products.sort((a, b) => b.sellingPrice - a.sellingPrice);
  if (sortBy === 'stock_asc') products.sort((a, b) => a.quantity - b.quantity);
  if (sortBy === 'stock_desc') products.sort((a, b) => b.quantity - a.quantity);

  return res.json({ products });
});

router.post('/products', requireModule('products'), async (req: AuthedRequest, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }
  const d = parsed.data;
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = d.storeId || req.activeStoreId || stores[0]?._id || '';

  const created = await DB.Products.create({
    ...d,
    instanceId: req.activeInstanceId,
    storeId,
    margin: d.sellingPrice - d.purchasePrice,
    editHistory: [
      { date: new Date().toISOString(), actor: req.user.fullName, note: 'Création produit' },
    ],
  });

  if (d.quantity > 0 && d.category !== 'SERVICES') {
    await DB.StockMovements.create({
      instanceId: req.activeInstanceId,
      storeId,
      productId: created._id,
      productName: created.name,
      sku: created.sku,
      type: 'ENTREE',
      quantityDelta: d.quantity,
      previousQty: 0,
      newQty: d.quantity,
      reason: 'Stock initial à la création',
      performedBy: req.user.fullName,
    });
  }

  return res.status(201).json({ product: created });
});

router.put('/products/:id', requireModule('products'), async (req: AuthedRequest, res) => {
  const existing = await DB.Products.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!existing) return res.status(404).json({ error: 'Produit introuvable' });

  const parsed = productSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }
  const d = parsed.data;
  const nextPurchase = d.purchasePrice ?? existing.purchasePrice;
  const nextSelling = d.sellingPrice ?? existing.sellingPrice;

  const updated = await DB.Products.findByIdAndUpdate(existing._id, {
    $set: {
      ...d,
      margin: nextSelling - nextPurchase,
    },
    $push: {
      editHistory: {
        date: new Date().toISOString(),
        actor: req.user.fullName,
        note: 'Modification fiche produit',
      },
    },
  });
  return res.json({ product: updated });
});

router.delete('/products/:id', requireModule('products'), async (req: AuthedRequest, res) => {
  const existing = await DB.Products.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!existing) return res.status(404).json({ error: 'Produit introuvable' });
  await DB.Products.deleteOne({ _id: existing._id });
  return res.json({ ok: true });
});

router.post('/products/bulk-delete', requireModule('products'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Products.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

router.post('/products/import', requireModule('products'), async (req: AuthedRequest, res) => {
  const rows = Array.isArray(req.body?.items) ? req.body.items : [];
  if (rows.length === 0) {
    return res.status(400).json({ error: 'Aucune ligne CSV valide fournie' });
  }
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = req.activeStoreId || stores[0]?._id || '';
  const inserted = [];
  for (const r of rows.slice(0, 200)) {
    if (!r.name || !r.sku) continue;
    const purchasePrice = Number(r.purchasePrice || 0);
    const sellingPrice = Number(r.sellingPrice || 0);
    const doc = await DB.Products.create({
      instanceId: req.activeInstanceId,
      storeId,
      name: String(r.name),
      sku: String(r.sku),
      barcode: String(r.barcode || ''),
      category: r.category || 'MONTURES_OPTIQUES',
      subCategory: String(r.subCategory || ''),
      brand: String(r.brand || ''),
      purchasePrice,
      sellingPrice,
      margin: sellingPrice - purchasePrice,
      quantity: Number(r.quantity || 0),
      minThreshold: Number(r.minThreshold || 3),
      status: 'ACTIF',
    });
    inserted.push(doc);
  }
  return res.json({ importedCount: inserted.length, products: inserted });
});

// ==================== INVENTORY & STOCK MOVEMENTS ====================
router.get('/stock/movements', requireModule('inventory'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  const movements = await DB.StockMovements.find(scope, {
    sort: { createdAt: -1 },
    limit: 200,
  });
  return res.json({ movements });
});

router.post('/stock/movements', requireModule('inventory'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    productId: z.string().min(1),
    type: z.enum(['ENTREE', 'SORTIE', 'AJUSTEMENT', 'TRANSFERT', 'INVENTAIRE', 'ENDOMMAGE']),
    quantity: z.coerce.number().min(0),
    targetStoreId: z.string().optional(),
    lotNumber: z.string().optional().default(''),
    reason: z.string().optional().default(''),
    idempotencyKey: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }
  const d = parsed.data;

  if (d.idempotencyKey) {
    const dup = await DB.StockMovements.findOne({
      instanceId: req.activeInstanceId,
      idempotencyKey: d.idempotencyKey,
    });
    if (dup) {
      return res.json({ movement: dup, deduplicated: true });
    }
  }

  const result = await withTransaction(async () => {
    const product = await DB.Products.findOne({
      _id: d.productId,
      instanceId: req.activeInstanceId,
    });
    if (!product) throw new Error('Produit introuvable');

    const prevQty = Number(product.quantity || 0);
    let delta = d.quantity;
    let newQty = prevQty;

    if (d.type === 'ENTREE') {
      newQty = prevQty + d.quantity;
    } else if (['SORTIE', 'ENDOMMAGE', 'TRANSFERT'].includes(d.type)) {
      delta = -Math.abs(d.quantity);
      newQty = Math.max(0, prevQty + delta);
    } else if (d.type === 'INVENTAIRE' || d.type === 'AJUSTEMENT') {
      newQty = d.quantity;
      delta = newQty - prevQty;
    }

    await DB.Products.findByIdAndUpdate(product._id, {
      $set: { quantity: newQty },
    });

    const movement = await DB.StockMovements.create({
      instanceId: req.activeInstanceId,
      storeId: product.storeId,
      targetStoreId: d.targetStoreId || '',
      productId: product._id,
      productName: product.name,
      sku: product.sku,
      type: d.type,
      quantityDelta: delta,
      previousQty: prevQty,
      newQty,
      lotNumber: d.lotNumber,
      reason: d.reason || d.type,
      idempotencyKey: d.idempotencyKey || '',
      performedBy: req.user.fullName,
    });

    if (newQty <= Number(product.minThreshold || 3) && product.category !== 'SERVICES') {
      await DB.Notifications.create({
        instanceId: req.activeInstanceId,
        storeId: product.storeId,
        category: 'STOCK',
        title: newQty === 0 ? `Rupture: ${product.name}` : `Stock faible: ${product.name}`,
        message: `Quantité restante: ${newQty} (seuil: ${product.minThreshold || 3}).`,
        severity: newQty === 0 ? 'CRITICAL' : 'WARNING',
        isRead: false,
        link: '/inventory',
      });
    }

    return { movement, newQty };
  });

  return res.status(201).json(result);
});

router.post('/stock/movements/bulk-delete', requireModule('inventory'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.StockMovements.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== BRANDS ====================
router.get('/brands', requireModule('brands'), async (req: AuthedRequest, res) => {
  const brands = await DB.Brands.find(
    { instanceId: req.activeInstanceId },
    { sort: { name: 1 } }
  );
  return res.json({ brands });
});

router.post('/brands', requireModule('brands'), async (req: AuthedRequest, res) => {
  const brand = await DB.Brands.create({
    instanceId: req.activeInstanceId,
    name: String(req.body.name || '').trim(),
    country: String(req.body.country || ''),
    segment: String(req.body.segment || 'Standard'),
    description: String(req.body.description || ''),
    isActive: true,
  });
  return res.status(201).json({ brand });
});

router.delete('/brands/:id', requireModule('brands'), async (req: AuthedRequest, res) => {
  await DB.Brands.deleteOne({ _id: req.params.id, instanceId: req.activeInstanceId });
  return res.json({ ok: true });
});

router.post('/brands/bulk-delete', requireModule('brands'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Brands.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== PROMOTIONS ====================
router.get('/promotions', requireModule('promotions'), async (req: AuthedRequest, res) => {
  const promotions = await DB.Promotions.find(
    { instanceId: req.activeInstanceId },
    { sort: { createdAt: -1 } }
  );
  return res.json({ promotions });
});

router.post('/promotions', requireModule('promotions'), async (req: AuthedRequest, res) => {
  const promo = await DB.Promotions.create({
    instanceId: req.activeInstanceId,
    name: String(req.body.name),
    code: String(req.body.code || '').toUpperCase(),
    discountType: req.body.discountType || 'PERCENT',
    discountValue: Number(req.body.discountValue || 0),
    category: req.body.category || 'TOUTES',
    startDate: req.body.startDate || new Date().toISOString().slice(0, 10),
    endDate: req.body.endDate || new Date().toISOString().slice(0, 10),
    isActive: req.body.isActive ?? true,
  });
  return res.status(201).json({ promotion: promo });
});

router.patch('/promotions/:id', requireModule('promotions'), async (req: AuthedRequest, res) => {
  const promo = await DB.Promotions.findByIdAndUpdate(req.params.id, {
    $set: { isActive: Boolean(req.body.isActive) },
  });
  return res.json({ promotion: promo });
});

router.delete('/promotions/:id', requireModule('promotions'), async (req: AuthedRequest, res) => {
  await DB.Promotions.deleteOne({ _id: req.params.id, instanceId: req.activeInstanceId });
  return res.json({ ok: true });
});

router.post('/promotions/bulk-delete', requireModule('promotions'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Promotions.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

// ==================== SUPPLIERS & PURCHASES ====================
router.get('/suppliers', requireModule('suppliers'), async (req: AuthedRequest, res) => {
  const suppliers = await DB.Suppliers.find(
    { instanceId: req.activeInstanceId },
    { sort: { company: 1 } }
  );
  return res.json({ suppliers });
});

router.post('/suppliers', requireModule('suppliers'), async (req: AuthedRequest, res) => {
  const supplier = await DB.Suppliers.create({
    instanceId: req.activeInstanceId,
    company: req.body.company,
    contactName: req.body.contactName || '',
    phone: req.body.phone,
    whatsapp: req.body.whatsapp || req.body.phone,
    email: req.body.email || '',
    address: req.body.address || '',
    taxId: req.body.taxId || '',
    paymentTerms: req.body.paymentTerms || '30 jours',
    balanceDue: Number(req.body.balanceDue || 0),
    notes: req.body.notes || '',
  });
  return res.status(201).json({ supplier });
});

router.put('/suppliers/:id', requireModule('suppliers'), async (req: AuthedRequest, res) => {
  const updated = await DB.Suppliers.findByIdAndUpdate(req.params.id, {
    $set: req.body,
  });
  return res.json({ supplier: updated });
});

router.delete('/suppliers/:id', requireModule('suppliers'), async (req: AuthedRequest, res) => {
  await DB.Suppliers.deleteOne({ _id: req.params.id, instanceId: req.activeInstanceId });
  return res.json({ ok: true });
});

router.post('/suppliers/bulk-delete', requireModule('suppliers'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Suppliers.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

router.get('/purchases', requireModule('purchases'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  const purchases = await DB.Purchases.find(scope, { sort: { createdAt: -1 } });
  return res.json({ purchases });
});

router.post('/purchases', requireModule('purchases'), async (req: AuthedRequest, res) => {
  const stores = await DB.Stores.find({ instanceId: req.activeInstanceId });
  const storeId = req.body.storeId || req.activeStoreId || stores[0]?._id || '';
  const supplier = await DB.Suppliers.findById(req.body.supplierId);
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const totalAmount = items.reduce(
    (sum: number, it: any) => sum + Number(it.quantity || 1) * Number(it.unitCost || 0),
    0
  );

  const po = await DB.Purchases.create({
    instanceId: req.activeInstanceId,
    storeId,
    poNumber: generateCode('ACH'),
    supplierId: req.body.supplierId,
    supplierName: supplier?.company || req.body.supplierName || 'Fournisseur',
    items,
    totalAmount,
    paidAmount: Number(req.body.paidAmount || 0),
    status: 'COMMANDE',
    orderDate: new Date().toISOString().slice(0, 10),
    notes: req.body.notes || '',
  });

  if (supplier) {
    const dueDelta = totalAmount - Number(req.body.paidAmount || 0);
    await DB.Suppliers.findByIdAndUpdate(supplier._id, {
      $inc: { balanceDue: Math.max(0, dueDelta) },
    });
  }

  return res.status(201).json({ purchase: po });
});

router.patch('/purchases/:id/receive', requireModule('purchases'), async (req: AuthedRequest, res) => {
  const po = await DB.Purchases.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!po) return res.status(404).json({ error: 'Commande fournisseur introuvable' });
  if (po.status === 'RECEPTIONNE' || po.status === 'PAYEE') {
    return res.status(400).json({ error: 'Commande déjà réceptionnée' });
  }

  const updated = await withTransaction(async () => {
    for (const item of po.items || []) {
      if (!item.productId) continue;
      const prod = await DB.Products.findById(item.productId);
      if (!prod) continue;
      const prevQty = Number(prod.quantity || 0);
      const qty = Number(item.quantity || 0);
      const nextQty = prevQty + qty;

      await DB.Products.findByIdAndUpdate(prod._id, { $set: { quantity: nextQty } });
      await DB.StockMovements.create({
        instanceId: req.activeInstanceId,
        storeId: po.storeId,
        productId: prod._id,
        productName: prod.name,
        sku: prod.sku,
        type: 'ACHAT',
        quantityDelta: qty,
        previousQty: prevQty,
        newQty: nextQty,
        reason: `Réception achat ${po.poNumber}`,
        referenceId: po._id,
        performedBy: req.user.fullName,
      });
    }
    return DB.Purchases.findByIdAndUpdate(po._id, {
      $set: {
        status: 'RECEPTIONNE',
        receivedDate: new Date().toISOString().slice(0, 10),
      },
    });
  });

  await logAudit({
    instanceId: req.activeInstanceId,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'PURCHASE_RECEIVED',
    resource: 'PURCHASE',
    resourceId: po._id,
    status: 'SUCCESS',
    req,
    details: `Réception stock achat ${po.poNumber} (${po.totalAmount} MAD)`,
  });

  return res.json({ purchase: updated });
});

router.patch('/purchases/:id/pay', requireModule('purchases'), async (req: AuthedRequest, res) => {
  const po = await DB.Purchases.findOne({
    _id: req.params.id,
    instanceId: req.activeInstanceId,
  });
  if (!po) return res.status(404).json({ error: 'Commande introuvable' });
  const amount = Number(req.body.amount || po.totalAmount - po.paidAmount);
  const nextPaid = Math.min(po.totalAmount, Number(po.paidAmount || 0) + amount);
  const updated = await DB.Purchases.findByIdAndUpdate(po._id, {
    $set: {
      paidAmount: nextPaid,
      status: nextPaid >= po.totalAmount ? 'PAYEE' : po.status,
    },
  });
  if (po.supplierId) {
    const sup = await DB.Suppliers.findById(po.supplierId);
    if (sup) {
      await DB.Suppliers.findByIdAndUpdate(sup._id, {
        $set: { balanceDue: Math.max(0, Number(sup.balanceDue || 0) - amount) },
      });
    }
  }
  return res.json({ purchase: updated });
});

router.post('/purchases/bulk-delete', requireModule('purchases'), async (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return res.status(400).json({ error: 'Aucun élément sélectionné' });
  const deletedCount = await DB.Purchases.deleteMany({
    _id: { $in: ids },
    instanceId: req.activeInstanceId,
  });
  return res.json({ ok: true, deletedCount });
});

export default router;
