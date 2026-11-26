import { Router } from 'express';
import { DB } from '../config/db';
import {
  AuthedRequest,
  buildStoreScopedQuery,
  requireAuth,
  requireModule,
} from '../middleware/auth';

const router = Router();
router.use(requireAuth);

function getPeriodBounds(period: string, startParam?: string, endParam?: string) {
  const now = new Date();
  const end = endParam ? new Date(`${endParam}T23:59:59.999Z`) : now;
  let start = new Date(now);

  switch (period) {
    case 'today':
      start.setHours(0, 0, 0, 0);
      break;
    case 'week':
      start.setDate(now.getDate() - 7);
      start.setHours(0, 0, 0, 0);
      break;
    case 'year':
      start = new Date(now.getFullYear(), 0, 1);
      break;
    case 'custom':
      start = startParam ? new Date(`${startParam}T00:00:00.000Z`) : new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'month':
    default:
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
  }
  return { start, end };
}

const CATEGORY_LABELS: Record<string, string> = {
  MONTURES_OPTIQUES: 'Montures optiques',
  LUNETTES_SOLEIL: 'Lunettes de soleil',
  VERRES_OPTIQUES: 'Verres optiques',
  LENTILLES: 'Lentilles',
  ACCESSOIRES: 'Accessoires',
  SERVICES: 'Services',
};

router.get('/dashboard', requireModule('dashboard'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  const period = String(req.query.period || 'month');
  const { start, end } = getPeriodBounds(
    period,
    req.query.startDate as string | undefined,
    req.query.endDate as string | undefined
  );

  const [
    sales,
    products,
    clients,
    orders,
    appointments,
    repairs,
    invoices,
    expenses,
    users,
    movements,
    logs,
  ] = await Promise.all([
    DB.Sales.find(scope, { sort: { saleDate: -1 } }),
    DB.Products.find(scope),
    DB.Clients.find(scope, { sort: { createdAt: -1 } }),
    DB.Orders.find(scope, { sort: { createdAt: -1 } }),
    DB.Appointments.find(scope, { sort: { date: 1, time: 1 } }),
    DB.Repairs.find(scope, { sort: { createdAt: -1 } }),
    DB.Invoices.find(scope),
    DB.Expenses.find(scope),
    DB.Users.find({ instanceId: req.activeInstanceId }),
    DB.StockMovements.find(scope, { sort: { createdAt: -1 }, limit: 30 }),
    DB.AuditLogs.find({ instanceId: req.activeInstanceId }, { sort: { createdAt: -1 }, limit: 12 }),
  ]);

  const activeSales = sales.filter((s) => s.status !== 'ANNULEE');
  const todayStr = new Date().toISOString().slice(0, 10);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  const todaySales = activeSales.filter((s) => String(s.saleDate).slice(0, 10) === todayStr);
  const monthSales = activeSales.filter((s) => new Date(s.saleDate) >= monthStart);
  const periodSales = activeSales.filter((s) => {
    const d = new Date(s.saleDate);
    return d >= start && d <= end;
  });

  const revenueToday = todaySales.reduce((sum, s) => sum + Number(s.total || 0), 0);
  const revenueMonth = monthSales.reduce((sum, s) => sum + Number(s.total || 0), 0);
  const revenuePeriod = periodSales.reduce((sum, s) => sum + Number(s.total || 0), 0);
  const avgBasket =
    periodSales.length > 0 ? Math.round(revenuePeriod / periodSales.length) : 0;

  // Estimated profit = sales total - COGS - period expenses
  let cogsPeriod = 0;
  for (const s of periodSales) {
    for (const item of s.items || []) {
      cogsPeriod += Number(item.purchasePrice || 0) * Number(item.quantity || 1);
    }
  }
  const periodExpenses = expenses
    .filter((e) => {
      const d = new Date(e.date);
      return d >= start && d <= end;
    })
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const estimatedProfit = Math.round(revenuePeriod - cogsPeriod - periodExpenses);

  const outOfStockProducts = products.filter(
    (p) => p.category !== 'SERVICES' && Number(p.quantity) <= 0
  );
  const lowStockProducts = products.filter(
    (p) =>
      p.category !== 'SERVICES' &&
      Number(p.quantity) > 0 &&
      Number(p.quantity) <= Number(p.minThreshold || 3)
  );
  const pendingOrders = orders.filter(
    (o) => !['LIVREE', 'ANNULEE'].includes(o.status)
  );
  const todayAppointments = appointments.filter((a) => a.date === todayStr && a.status !== 'ANNULE');
  const activeRepairs = repairs.filter((r) => !['LIVRE', 'TERMINE'].includes(r.status));
  const unpaidInvoices = invoices.filter(
    (inv) => inv.docType === 'FACTURE' && ['IMPAYEE', 'PARTIELLE'].includes(inv.status)
  );

  // Revenue evolution series (last 14 days or monthly)
  const dayBuckets: Record<string, { label: string; revenue: number; count: number; profit: number }> = {};
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
    dayBuckets[key] = { label, revenue: 0, count: 0, profit: 0 };
  }
  for (const s of activeSales) {
    const key = String(s.saleDate).slice(0, 10);
    if (dayBuckets[key]) {
      dayBuckets[key].revenue += Number(s.total || 0);
      dayBuckets[key].count += 1;
      const cost = (s.items || []).reduce(
        (c: number, it: any) => c + Number(it.purchasePrice || 0) * Number(it.quantity || 1),
        0
      );
      dayBuckets[key].profit += Math.max(0, Number(s.total || 0) - cost);
    }
  }
  const revenueEvolution = Object.values(dayBuckets);

  // Monthly comparison (6 months)
  const monthlyMap: Record<string, { month: string; ventes: number; depenses: number }> = {};
  for (let m = 5; m >= 0; m--) {
    const dt = new Date();
    dt.setMonth(dt.getMonth() - m);
    const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleDateString('fr-FR', { month: 'short' });
    monthlyMap[k] = { month: label, ventes: 0, depenses: 0 };
  }
  for (const s of activeSales) {
    const k = String(s.saleDate).slice(0, 7);
    if (monthlyMap[k]) monthlyMap[k].ventes += Number(s.total || 0);
  }
  for (const e of expenses) {
    const k = String(e.date).slice(0, 7);
    if (monthlyMap[k]) monthlyMap[k].depenses += Number(e.amount || 0);
  }
  const monthlyComparison = Object.values(monthlyMap);

  // Sales by category & top products & top brands
  const categoryTotals: Record<string, number> = {};
  const productSold: Record<string, { name: string; qty: number; revenue: number }> = {};
  const brandTotals: Record<string, number> = {};

  for (const s of periodSales) {
    for (const item of s.items || []) {
      const cat = CATEGORY_LABELS[item.category] || item.category || 'Autres';
      const lineTotal = Number(item.lineTotal || item.unitPrice * item.quantity || 0);
      categoryTotals[cat] = (categoryTotals[cat] || 0) + lineTotal;

      if (!productSold[item.name]) {
        productSold[item.name] = { name: item.name, qty: 0, revenue: 0 };
      }
      productSold[item.name].qty += Number(item.quantity || 1);
      productSold[item.name].revenue += lineTotal;

      if (item.brand) {
        brandTotals[item.brand] = (brandTotals[item.brand] || 0) + lineTotal;
      }
    }
  }

  const salesByCategory = Object.entries(categoryTotals)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const topProducts = Object.values(productSold)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  const topBrands = Object.entries(brandTotals)
    .map(([brand, revenue]) => ({ brand, revenue }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  // Employee performance calculated from real sales
  const empPerfMap: Record<string, { name: string; role: string; count: number; total: number }> = {};
  for (const u of users.filter((usr) => usr.role !== 'SUPER_ADMIN')) {
    empPerfMap[u._id] = { name: u.fullName, role: u.role, count: 0, total: 0 };
  }
  for (const s of activeSales) {
    if (s.employeeId && empPerfMap[s.employeeId]) {
      empPerfMap[s.employeeId].count += 1;
      empPerfMap[s.employeeId].total += Number(s.total || 0);
    }
  }
  const employeePerformance = Object.values(empPerfMap)
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  // Stock evolution by category (units + value)
  const stockByCat: Record<string, { category: string; units: number; value: number }> = {};
  for (const p of products) {
    if (p.category === 'SERVICES') continue;
    const label = CATEGORY_LABELS[p.category] || p.category;
    if (!stockByCat[label]) stockByCat[label] = { category: label, units: 0, value: 0 };
    stockByCat[label].units += Number(p.quantity || 0);
    stockByCat[label].value += Number(p.quantity || 0) * Number(p.purchasePrice || 0);
  }

  // Popular products enriched with real thumbnails & stock
  const productByName = new Map(products.map((p) => [p.name, p]));
  const popularProducts = topProducts.map((tp) => {
    const matched = productByName.get(tp.name);
    return {
      _id: matched?._id || tp.name,
      name: tp.name,
      sku: matched?.sku || '',
      brand: matched?.brand || '',
      category: matched?.category || '',
      sellingPrice: matched?.sellingPrice || 0,
      quantity: matched?.quantity ?? 0,
      image: matched?.images?.[0] || '',
      qtySold: tp.qty,
      revenue: tp.revenue,
    };
  });
  if (popularProducts.length < 4) {
    for (const p of products.filter((pr) => pr.category !== 'SERVICES')) {
      if (!popularProducts.some((pp) => pp.name === p.name)) {
        popularProducts.push({
          _id: p._id,
          name: p.name,
          sku: p.sku,
          brand: p.brand,
          category: p.category,
          sellingPrice: p.sellingPrice,
          quantity: p.quantity,
          image: p.images?.[0] || '',
          qtySold: 0,
          revenue: 0,
        });
      }
      if (popularProducts.length >= 6) break;
    }
  }

  return res.json({
    kpis: {
      revenueToday,
      revenueMonth,
      revenuePeriod,
      totalSalesCount: periodSales.length,
      clientsCount: clients.length,
      productsCount: products.length,
      outOfStockCount: outOfStockProducts.length,
      lowStockCount: lowStockProducts.length,
      pendingOrdersCount: pendingOrders.length,
      todayAppointmentsCount: todayAppointments.length,
      activeRepairsCount: activeRepairs.length,
      unpaidInvoicesCount: unpaidInvoices.length,
      estimatedProfit,
      avgBasket,
    },
    charts: {
      revenueEvolution,
      monthlyComparison,
      salesByCategory,
      topProducts,
      topBrands,
      employeePerformance,
      stockByCategory: Object.values(stockByCat),
    },
    lists: {
      popularProducts,
      recentSales: activeSales.slice(0, 6),
      recentClients: clients.slice(0, 6),
      recentOrders: orders.slice(0, 6),
      stockAlerts: [...outOfStockProducts, ...lowStockProducts].slice(0, 8),
      upcomingAppointments: appointments
        .filter((a) => a.date >= todayStr && a.status !== 'ANNULE')
        .slice(0, 6),
      recentActivities: logs.slice(0, 8),
      recentMovements: movements.slice(0, 6),
    },
  });
});

router.get('/reports', requireModule('reports'), async (req: AuthedRequest, res) => {
  const scope = buildStoreScopedQuery(req);
  const { start, end } = getPeriodBounds(
    String(req.query.period || 'month'),
    req.query.startDate as string | undefined,
    req.query.endDate as string | undefined
  );

  const [sales, products, clients, expenses, stores, purchases] = await Promise.all([
    DB.Sales.find(scope),
    DB.Products.find(scope),
    DB.Clients.find(scope),
    DB.Expenses.find(scope),
    DB.Stores.find({ instanceId: req.activeInstanceId }),
    DB.Purchases.find(scope),
  ]);

  const activeSales = sales.filter((s) => {
    const d = new Date(s.saleDate);
    return s.status !== 'ANNULEE' && d >= start && d <= end;
  });

  let revenue = 0;
  let cogs = 0;
  const paymentBreakdown: Record<string, number> = {};
  const marginByCat: Record<string, { category: string; revenue: number; cost: number; margin: number }> = {};
  const prodPerf: Record<string, { sku: string; name: string; qty: number; revenue: number; margin: number }> = {};
  const storePerf: Record<string, { storeName: string; salesCount: number; revenue: number }> = {};

  for (const st of stores) {
    storePerf[st._id] = { storeName: st.name, salesCount: 0, revenue: 0 };
  }

  for (const s of activeSales) {
    revenue += Number(s.total || 0);
    const pm = s.paymentMethod || 'AUTRE';
    paymentBreakdown[pm] = (paymentBreakdown[pm] || 0) + Number(s.total || 0);
    if (s.storeId && storePerf[s.storeId]) {
      storePerf[s.storeId].salesCount += 1;
      storePerf[s.storeId].revenue += Number(s.total || 0);
    }

    for (const it of s.items || []) {
      const qty = Number(it.quantity || 1);
      const lineRev = Number(it.lineTotal || it.unitPrice * qty || 0);
      const lineCost = Number(it.purchasePrice || 0) * qty;
      cogs += lineCost;

      const catLabel = CATEGORY_LABELS[it.category] || it.category || 'Autres';
      if (!marginByCat[catLabel]) {
        marginByCat[catLabel] = { category: catLabel, revenue: 0, cost: 0, margin: 0 };
      }
      marginByCat[catLabel].revenue += lineRev;
      marginByCat[catLabel].cost += lineCost;
      marginByCat[catLabel].margin += lineRev - lineCost;

      const key = it.sku || it.name;
      if (!prodPerf[key]) {
        prodPerf[key] = { sku: it.sku || '-', name: it.name, qty: 0, revenue: 0, margin: 0 };
      }
      prodPerf[key].qty += qty;
      prodPerf[key].revenue += lineRev;
      prodPerf[key].margin += lineRev - lineCost;
    }
  }

  const periodExpenses = expenses
    .filter((e) => {
      const d = new Date(e.date);
      return d >= start && d <= end;
    })
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const stockValuationPurchase = products
    .filter((p) => p.category !== 'SERVICES')
    .reduce((sum, p) => sum + Number(p.quantity || 0) * Number(p.purchasePrice || 0), 0);
  const stockValuationRetail = products
    .filter((p) => p.category !== 'SERVICES')
    .reduce((sum, p) => sum + Number(p.quantity || 0) * Number(p.sellingPrice || 0), 0);

  const soldProductNames = new Set(Object.values(prodPerf).map((p) => p.name));
  const dormantStock = products
    .filter((p) => p.category !== 'SERVICES' && p.quantity > 0 && !soldProductNames.has(p.name))
    .slice(0, 12);

  const loyalClients = [...clients]
    .sort((a, b) => Number(b.totalSpent || 0) - Number(a.totalSpent || 0))
    .slice(0, 10);

  return res.json({
    summary: {
      revenue,
      cogs,
      grossMargin: revenue - cogs,
      expenses: periodExpenses,
      netEstimatedProfit: revenue - cogs - periodExpenses,
      purchasesTotal: purchases.reduce((sum, p) => sum + Number(p.totalAmount || 0), 0),
      stockValuationPurchase,
      stockValuationRetail,
      newClientsCount: clients.filter((c) => new Date(c.createdAt) >= start).length,
    },
    marginByCategory: Object.values(marginByCat),
    paymentBreakdown: Object.entries(paymentBreakdown).map(([method, total]) => ({ method, total })),
    bestSellers: Object.values(prodPerf).sort((a, b) => b.revenue - a.revenue).slice(0, 10),
    worstSellers: Object.values(prodPerf).sort((a, b) => a.qty - b.qty).slice(0, 10),
    storePerformance: Object.values(storePerf),
    dormantStock,
    loyalClients,
  });
});

router.get('/search', async (req: AuthedRequest, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q || q.length < 2) {
    return res.json({ results: [] });
  }
  const scope = buildStoreScopedQuery(req);
  const [products, clients, orders, invoices] = await Promise.all([
    DB.Products.find(scope),
    DB.Clients.find(scope),
    DB.Orders.find(scope),
    DB.Invoices.find(scope),
  ]);

  const results: Array<{ type: string; id: string; title: string; subtitle: string; path: string }> = [];

  products
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode?.toLowerCase().includes(q) ||
        p.brand?.toLowerCase().includes(q)
    )
    .slice(0, 5)
    .forEach((p) =>
      results.push({
        type: 'Produit',
        id: p._id,
        title: p.name,
        subtitle: `${p.sku} · ${p.sellingPrice} MAD · Stock: ${p.quantity}`,
        path: '/products',
      })
    );

  clients
    .filter(
      (c) =>
        `${c.firstName} ${c.lastName}`.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    )
    .slice(0, 5)
    .forEach((c) =>
      results.push({
        type: 'Client',
        id: c._id,
        title: `${c.firstName} ${c.lastName}`,
        subtitle: c.phone,
        path: '/clients',
      })
    );

  orders
    .filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.clientName.toLowerCase().includes(q)
    )
    .slice(0, 4)
    .forEach((o) =>
      results.push({
        type: 'Commande',
        id: o._id,
        title: o.orderNumber,
        subtitle: `${o.clientName} · ${o.status}`,
        path: '/orders',
      })
    );

  invoices
    .filter(
      (i) =>
        i.number.toLowerCase().includes(q) ||
        i.clientName.toLowerCase().includes(q)
    )
    .slice(0, 4)
    .forEach((i) =>
      results.push({
        type: 'Facture',
        id: i._id,
        title: i.number,
        subtitle: `${i.clientName} · ${i.total} MAD`,
        path: '/invoices',
      })
    );

  return res.json({ results });
});

export default router;
