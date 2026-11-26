import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  MenuItem,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { AnimatePresence, motion } from 'motion/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  HiOutlinePlus,
  HiOutlineMinus,
  HiOutlineTrash,
  HiOutlinePrinter,
  HiOutlineDocumentArrowDown,
  HiOutlineArrowUturnLeft,
  HiOutlineXCircle,
  HiOutlineQrCode,
  HiOutlineShoppingCart,
} from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import ConfirmDialog from '../components/ConfirmDialog';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import {
  AnimatedNumber,
  EmptyStatePanel,
  LUXURY_EASE,
  OpticalImage,
} from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDateTime, formatMoney, generateInvoicePdf } from '../utils/formatters';

interface CartItem {
  productId: string;
  name: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
  category: string;
  image?: string;
}

const POS_CATEGORIES = [
  ['ALL', 'Tous'],
  ['MONTURES_OPTIQUES', 'Montures'],
  ['LUNETTES_SOLEIL', 'Solaires'],
  ['VERRES_OPTIQUES', 'Verres'],
  ['LENTILLES', 'Lentilles'],
  ['ACCESSOIRES', 'Accessoires'],
  ['SERVICES', 'Atelier'],
] as const;

export default function SalesPosPage() {
  const [searchParams] = useSearchParams();
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState(searchParams.get('sku') || '');
  const [catFilter, setCatFilter] = useState('ALL');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [clientId, setClientId] = useState('');
  const [discountType, setDiscountType] = useState<'FIXED' | 'PERCENT'>('FIXED');
  const [discountValue, setDiscountValue] = useState(0);
  const [taxRate, setTaxRate] = useState<number>(settings?.taxRate ?? 20);
  const [paymentMethod, setPaymentMethod] = useState('CARTE');
  const [mixedCash, setMixedCash] = useState(0);
  const [mixedCard, setMixedCard] = useState(0);
  const [isPartial, setIsPartial] = useState(false);
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receiptSale, setReceiptSale] = useState<any>(null);
  const [cancelTarget, setCancelTarget] = useState<{ sale: any; isReturn: boolean } | null>(null);
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payAmount, setPayAmount] = useState(0);

  const { data: prodData } = useQuery({
    queryKey: ['pos-products', activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/products')).data,
  });

  const { data: clientData } = useQuery({
    queryKey: ['pos-clients', activeInstanceId],
    queryFn: async () => (await api.get('/clients')).data,
  });

  const { data: salesData } = useQuery({
    queryKey: ['sales-history', activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/sales')).data,
  });

  const products = prodData?.products || [];
  const clients = clientData?.clients || [];
  const sales = salesData?.sales || [];
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const {
    selectedIds,
    selectedCount,
    isSelected,
    toggleOne,
    allSelected,
    someSelected,
    toggleAll,
    clearSelection,
  } = useBulkSelection(sales.map((s: any) => s._id));

  const handleBulkDeleteSales = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/sales/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} vente(s) supprimée(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['sales-history'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  useEffect(() => {
    const skuParam = searchParams.get('sku');
    if (skuParam && products.length > 0 && cart.length === 0) {
      const matched = products.find((p: any) => p.sku === skuParam);
      if (matched) addToCart(matched);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, products.length]);

  const filteredProducts = products.filter((p: any) => {
    if (catFilter !== 'ALL' && p.category !== catFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.brand?.toLowerCase().includes(q) ||
      p.barcode?.toLowerCase().includes(q)
    );
  });

  const addToCart = (p: any) => {
    if (p.category !== 'SERVICES' && p.quantity <= 0) {
      notify('Produit en rupture de stock', 'warning');
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === p._id);
      if (idx >= 0) {
        const next = [...prev];
        if (p.category !== 'SERVICES' && next[idx].quantity + 1 > p.quantity) {
          notify('Quantité maximale en stock atteinte', 'warning');
          return prev;
        }
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          productId: p._id,
          name: p.name,
          sku: p.sku,
          unitPrice: p.sellingPrice,
          quantity: 1,
          maxStock: p.category === 'SERVICES' ? 999 : p.quantity,
          category: p.category,
          image: p.images?.[0],
        },
      ];
    });
  };

  const handleBarcodeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      const exact = products.find(
        (p: any) =>
          p.barcode === search.trim() || p.sku.toLowerCase() === search.trim().toLowerCase()
      );
      if (exact) {
        addToCart(exact);
        notify(`${exact.name} ajouté au panier`);
        setSearch('');
      }
    }
  };

  const subtotal = cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const discountAmount =
    discountType === 'PERCENT'
      ? Math.round((subtotal * Math.min(100, discountValue)) / 100)
      : Math.min(subtotal, discountValue);
  const total = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round((total * taxRate) / (100 + taxRate));

  const handleCheckout = async () => {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      let payments: Array<{ method: string; amount: number }> = [];
      if (paymentMethod === 'MIXTE') {
        payments = [
          { method: 'ESPECES', amount: Number(mixedCash || 0) },
          { method: 'CARTE', amount: Number(mixedCard || 0) },
        ].filter((p) => p.amount > 0);
      } else {
        payments = [
          {
            method: paymentMethod,
            amount: isPartial ? Math.min(total, Number(advanceAmount || 0)) : total,
          },
        ];
      }

      const { data } = await api.post('/sales', {
        clientId: clientId || undefined,
        items: cart.map((c) => ({
          productId: c.productId,
          quantity: c.quantity,
          unitPrice: c.unitPrice,
        })),
        discountType,
        discountValue,
        taxRate,
        payments,
        paymentMethod,
        notes,
      });

      notify(`Vente ${data.sale.saleNumber} validée`);
      setReceiptSale(data.sale);
      setCart([]);
      setDiscountValue(0);
      setIsPartial(false);
      setAdvanceAmount(0);
      setNotes('');
      await queryClient.invalidateQueries({ queryKey: ['pos-products'] });
      await queryClient.invalidateQueries({ queryKey: ['sales-history'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrReturn = async () => {
    if (!cancelTarget) return;
    try {
      await api.post(`/sales/${cancelTarget.sale._id}/cancel`, {
        isReturn: cancelTarget.isReturn,
      });
      notify(cancelTarget.isReturn ? 'Retour enregistré et stock remis à jour' : 'Vente annulée');
      setCancelTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['sales-history'] });
      await queryClient.invalidateQueries({ queryKey: ['pos-products'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleCompletePayment = async () => {
    if (!payTarget) return;
    try {
      await api.post(`/sales/${payTarget._id}/payment`, {
        amount: payAmount,
        method: 'CARTE',
      });
      notify('Règlement enregistré');
      setPayTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['sales-history'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Encaissement Haute Vitesse"
        title="Point de Vente (POS) & Ventes"
        subtitle="Scan code-barres instantané, recherche catalogue visuelle, remises, paiements mixtes/partiels et facturation."
      />

      <Box sx={{ borderBottom: '1px solid rgba(15,23,42,0.08)', mb: 2.5 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="Terminal de Caisse (POS)" />
          <Tab label={`Historique des ventes (${sales.length})`} />
        </Tabs>
      </Box>

      {tab === 0 && (
        <Grid container spacing={2.5} sx={{ alignItems: 'flex-start' }}>
          {/* Left: Fast Search + Category Filter + Visual Eyewear Grid */}
          <Grid size={{ xs: 12, lg: 7 }}>
            <Card sx={{ p: 2, mb: 2 }}>
              <TextField
                fullWidth
                size="small"
                placeholder="Scanner un code-barres (Entrée) ou rechercher par nom, SKU, marque..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleBarcodeKeyDown}
                slotProps={{
                  input: {
                    startAdornment: (
                      <HiOutlineQrCode size={18} color="#2563EB" style={{ marginRight: 10, flexShrink: 0 }} />
                    ),
                  },
                }}
              />
              <Box
                sx={{
                  display: 'flex',
                  gap: 0.5,
                  flexWrap: 'wrap',
                  mt: 1.5,
                  p: 0.45,
                  borderRadius: 2,
                  bgcolor: 'rgba(15, 23, 42, 0.04)',
                }}
              >
                {POS_CATEGORIES.map(([key, label]) => {
                  const active = catFilter === key;
                  return (
                    <Button
                      key={key}
                      size="small"
                      onClick={() => setCatFilter(key)}
                      sx={{
                        minHeight: 30,
                        px: 1.35,
                        fontSize: '0.76rem',
                        borderRadius: 1.75,
                        bgcolor: active ? '#FFFFFF' : 'transparent',
                        color: active ? '#0F172A' : '#475569',
                        boxShadow: active ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
                        '&:hover': { bgcolor: active ? '#FFFFFF' : 'rgba(255,255,255,0.6)' },
                      }}
                    >
                      {label}
                    </Button>
                  );
                })}
              </Box>
            </Card>

            <Grid container spacing={1.5}>
              {filteredProducts.slice(0, 24).map((p: any) => {
                const out = p.category !== 'SERVICES' && p.quantity <= 0;
                return (
                  <Grid key={p._id} size={{ xs: 12, sm: 6, md: 4 }}>
                    <motion.div
                      whileHover={out ? undefined : { y: -2 }}
                      whileTap={out ? undefined : { scale: 0.985 }}
                      transition={{ duration: 0.14 }}
                      style={{ height: '100%' }}
                    >
                      <Card
                        onClick={() => addToCart(p)}
                        sx={{
                          overflow: 'hidden',
                          cursor: out ? 'not-allowed' : 'pointer',
                          opacity: out ? 0.58 : 1,
                          height: '100%',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          '&:hover': out
                            ? undefined
                            : {
                                borderColor: '#2563EB',
                                boxShadow: '0 8px 22px -8px rgba(37, 99, 235, 0.25)',
                              },
                        }}
                      >
                        <OpticalImage src={p.images?.[0]} alt={p.name} height={105} zoomOnHover={!out} />
                        <Box sx={{ p: 1.5, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                          <Box>
                            <Typography variant="caption" color="text.secondary" className="font-mono-tabular">
                              {p.brand} · {p.sku}
                            </Typography>
                            <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.25, lineHeight: 1.3 }}>
                              {p.name}
                            </Typography>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1.25 }}>
                            <Typography variant="body2" color="primary" className="tabular-nums" sx={{ fontWeight: 700 }}>
                              {formatMoney(p.sellingPrice, currency)}
                            </Typography>
                            <Typography
                              variant="caption"
                              className="tabular-nums"
                              sx={{ fontWeight: 600, color: out ? '#DC2626' : '#64748B' }}
                            >
                              {p.category === 'SERVICES' ? 'Service' : out ? 'Rupture' : `Qté: ${p.quantity}`}
                            </Typography>
                          </Box>
                        </Box>
                      </Card>
                    </motion.div>
                  </Grid>
                );
              })}
            </Grid>
          </Grid>

          {/* Right: Sticky Live Cart & Payment */}
          <Grid size={{ xs: 12, lg: 5 }}>
            <Card sx={{ p: 2.5, position: { lg: 'sticky' }, top: { lg: 84 } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.75 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <HiOutlineShoppingCart size={19} color="#2563EB" />
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    Panier en cours ({cart.reduce((s, i) => s + i.quantity, 0)})
                  </Typography>
                </Box>
                {cart.length > 0 && (
                  <Button size="small" color="inherit" onClick={() => setCart([])}>
                    Vider
                  </Button>
                )}
              </Box>

              <TextField
                select
                fullWidth
                size="small"
                label="Client associé"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                sx={{ mb: 2 }}
              >
                <MenuItem value="">Client Comptoir (Anonyme)</MenuItem>
                {clients.map((c: any) => (
                  <MenuItem key={c._id} value={c._id}>
                    {c.firstName} {c.lastName} — {c.phone}
                  </MenuItem>
                ))}
              </TextField>

              <Box sx={{ maxHeight: 240, overflowY: 'auto', mb: 2 }}>
                {cart.length === 0 ? (
                  <EmptyStatePanel
                    icon={<HiOutlineShoppingCart size={22} />}
                    title="Panier vide"
                    description="Sélectionnez un article dans la grille ou scannez un code-barres."
                  />
                ) : (
                  <AnimatePresence initial={false}>
                    {cart.map((item) => (
                      <motion.div
                        key={item.productId}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 8 }}
                        transition={{ duration: 0.16, ease: LUXURY_EASE }}
                      >
                        <Box
                          sx={{
                            py: 1,
                            borderBottom: '1px solid rgba(15,23,42,0.06)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1,
                          }}
                        >
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                              {item.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" className="tabular-nums">
                              {formatMoney(item.unitPrice, currency)} × {item.quantity}
                            </Typography>
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <IconButton
                              size="small"
                              onClick={() =>
                                setCart((prev) =>
                                  prev
                                    .map((c) =>
                                      c.productId === item.productId
                                        ? { ...c, quantity: c.quantity - 1 }
                                        : c
                                    )
                                    .filter((c) => c.quantity > 0)
                                )
                              }
                            >
                              <HiOutlineMinus size={14} />
                            </IconButton>
                            <Typography variant="body2" className="tabular-nums" sx={{ fontWeight: 700, px: 0.5 }}>
                              {item.quantity}
                            </Typography>
                            <IconButton
                              size="small"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.map((c) =>
                                    c.productId === item.productId && c.quantity < c.maxStock
                                      ? { ...c, quantity: c.quantity + 1 }
                                      : c
                                  )
                                )
                              }
                            >
                              <HiOutlinePlus size={14} />
                            </IconButton>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() =>
                                setCart((prev) => prev.filter((c) => c.productId !== item.productId))
                              }
                            >
                              <HiOutlineTrash size={14} />
                            </IconButton>
                          </Box>
                        </Box>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </Box>

              <Divider sx={{ my: 1.5 }} />

              <Grid container spacing={1.5} sx={{ mb: 2 }}>
                <Grid size={{ xs: 4 }}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Type remise"
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'FIXED' | 'PERCENT')}
                  >
                    <MenuItem value="FIXED">Montant</MenuItem>
                    <MenuItem value="PERCENT">%</MenuItem>
                  </TextField>
                </Grid>
                <Grid size={{ xs: 4 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="number"
                    label="Remise"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                  />
                </Grid>
                <Grid size={{ xs: 4 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="number"
                    label="TVA (%)"
                    value={taxRate}
                    onChange={(e) => setTaxRate(Number(e.target.value))}
                  />
                </Grid>
              </Grid>

              <Grid container spacing={1.5} sx={{ mb: 2 }}>
                <Grid size={{ xs: 6 }}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Mode de paiement"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <MenuItem value="CARTE">Carte bancaire</MenuItem>
                    <MenuItem value="ESPECES">Espèces</MenuItem>
                    <MenuItem value="VIREMENT">Virement</MenuItem>
                    <MenuItem value="MIXTE">Paiement mixte</MenuItem>
                  </TextField>
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Règlement"
                    value={isPartial ? 'PARTIAL' : 'FULL'}
                    onChange={(e) => setIsPartial(e.target.value === 'PARTIAL')}
                  >
                    <MenuItem value="FULL">Paiement intégral</MenuItem>
                    <MenuItem value="PARTIAL">Acompte / Partiel</MenuItem>
                  </TextField>
                </Grid>
              </Grid>

              {paymentMethod === 'MIXTE' && (
                <Grid container spacing={1.5} sx={{ mb: 2 }}>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Part Espèces"
                      value={mixedCash}
                      onChange={(e) => setMixedCash(Number(e.target.value))}
                    />
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Part Carte"
                      value={mixedCard}
                      onChange={(e) => setMixedCard(Number(e.target.value))}
                    />
                  </Grid>
                </Grid>
              )}

              {isPartial && paymentMethod !== 'MIXTE' && (
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label={`Montant de l'avance reçue (${currency})`}
                  value={advanceAmount}
                  onChange={(e) => setAdvanceAmount(Number(e.target.value))}
                  sx={{ mb: 2 }}
                />
              )}

              {/* Obsidian Financial Total Summary */}
              <Box
                sx={{
                  bgcolor: '#070B19',
                  color: '#F8FAFC',
                  p: 2,
                  borderRadius: 3,
                  mb: 2,
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2" sx={{ color: '#94A3B8' }}>Sous-total</Typography>
                  <Typography variant="body2" className="tabular-nums">{formatMoney(subtotal, currency)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2" sx={{ color: '#94A3B8' }}>Remise</Typography>
                  <Typography variant="body2" className="tabular-nums" sx={{ color: '#38BDF8' }}>
                    -{formatMoney(discountAmount, currency)}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>Dont TVA ({taxRate}%)</Typography>
                  <Typography variant="caption" className="tabular-nums">{formatMoney(taxAmount, currency)}</Typography>
                </Box>
                <Divider sx={{ my: 1, borderColor: 'rgba(255,255,255,0.1)' }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Total TTC</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, color: '#38BDF8' }}>
                    <AnimatedNumber value={total} formatter={(n) => `${n.toLocaleString('fr-FR')} ${currency}`} duration={0.35} />
                  </Typography>
                </Box>
                {isPartial && (
                  <Typography variant="caption" sx={{ color: '#FBBF24', fontWeight: 600, display: 'block', mt: 0.75 }}>
                    Reste à payer : {formatMoney(Math.max(0, total - advanceAmount), currency)}
                  </Typography>
                )}
              </Box>

              <Button
                fullWidth
                size="large"
                variant="contained"
                disabled={cart.length === 0 || submitting}
                onClick={handleCheckout}
                sx={{ py: 1.4, fontSize: '0.95rem' }}
              >
                {submitting ? 'Validation en cours...' : `Encaisser (${formatMoney(total, currency)})`}
              </Button>
            </Card>
          </Grid>
        </Grid>
      )}

      {tab === 1 && (
        <>
          <BulkActionToolbar
            selectedCount={selectedCount}
            totalCount={sales.length}
            allSelected={allSelected}
            onToggleAll={toggleAll}
            onClear={clearSelection}
            onBulkDelete={handleBulkDeleteSales}
            deleting={bulkDeleting}
            entityLabel="vente(s)"
          />
          <Card>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={allSelected}
                        indeterminate={someSelected}
                        onChange={toggleAll}
                        slotProps={{ input: { 'aria-label': 'Tout sélectionner les ventes' } }}
                      />
                    </TableCell>
                    <TableCell>N° Vente</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell>Client</TableCell>
                    <TableCell>Mode</TableCell>
                    <TableCell align="right">Total</TableCell>
                    <TableCell align="right">Payé / Reste</TableCell>
                    <TableCell>Statut</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sales.map((s: any) => (
                    <TableRow key={s._id} hover selected={isSelected(s._id)}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          size="small"
                          checked={isSelected(s._id)}
                          onChange={() => toggleOne(s._id)}
                          slotProps={{ input: { 'aria-label': `Sélectionner ${s.saleNumber}` } }}
                        />
                      </TableCell>
                    <TableCell className="font-mono-tabular">{s.saleNumber}</TableCell>
                    <TableCell className="tabular-nums">{formatDateTime(s.saleDate)}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{s.clientName}</TableCell>
                    <TableCell>{s.paymentMethod}</TableCell>
                    <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700 }}>
                      {formatMoney(s.total, currency)}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums">
                      {formatMoney(s.paidAmount, currency)} / {formatMoney(s.remainingAmount, currency)}
                    </TableCell>
                    <TableCell>
                      <Typography
                        variant="caption"
                        sx={{
                          fontWeight: 700,
                          color:
                            s.status === 'PAYEE'
                              ? '#16A34A'
                              : s.status === 'PARTIELLE'
                              ? '#D97706'
                              : '#DC2626',
                        }}
                      >
                        {s.status}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      {s.remainingAmount > 0 && s.status !== 'ANNULEE' && (
                        <Button
                          size="small"
                          onClick={() => {
                            setPayTarget(s);
                            setPayAmount(s.remainingAmount);
                          }}
                        >
                          Encaisser solde
                        </Button>
                      )}
                      <IconButton
                        size="small"
                        onClick={() =>
                          generateInvoicePdf({
                            companyName: settings?.companyName || 'OPTIVISION PRO',
                            address: settings?.address,
                            phone: settings?.phone,
                            currency,
                            number: s.saleNumber,
                            docType: 'FACTURE',
                            issueDate: String(s.saleDate).slice(0, 10),
                            clientName: s.clientName,
                            clientPhone: s.clientPhone,
                            items: s.items || [],
                            subtotal: s.subtotal,
                            taxAmount: s.taxAmount,
                            total: s.total,
                            paidAmount: s.paidAmount,
                          })
                        }
                      >
                        <HiOutlineDocumentArrowDown size={16} />
                      </IconButton>
                      <IconButton size="small" onClick={() => setReceiptSale(s)}>
                        <HiOutlinePrinter size={16} />
                      </IconButton>
                      {s.status !== 'ANNULEE' && s.status !== 'RETOURNEE' && (
                        <>
                          <IconButton
                            size="small"
                            color="warning"
                            onClick={() => setCancelTarget({ sale: s, isReturn: true })}
                          >
                            <HiOutlineArrowUturnLeft size={15} />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => setCancelTarget({ sale: s, isReturn: false })}
                          >
                            <HiOutlineXCircle size={15} />
                          </IconButton>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
        </>
      )}

      {/* Printable POS Receipt Modal */}
      <Dialog open={Boolean(receiptSale)} onClose={() => setReceiptSale(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Ticket de caisse — {receiptSale?.saleNumber}</DialogTitle>
        <DialogContent>
          {receiptSale && (
            <Box sx={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
              <Typography variant="subtitle2" align="center" sx={{ fontWeight: 700 }}>
                {settings?.companyName || 'OPTIVISION PRO'}
              </Typography>
              <Typography variant="caption" align="center" sx={{ display: 'block', mb: 1.5 }}>
                {formatDateTime(receiptSale.saleDate)} · Client: {receiptSale.clientName}
              </Typography>
              <Divider sx={{ my: 1 }} />
              {(receiptSale.items || []).map((it: any, i: number) => (
                <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <span>{it.quantity}x {it.name}</span>
                  <span>{formatMoney(it.lineTotal, currency)}</span>
                </Box>
              ))}
              <Divider sx={{ my: 1 }} />
              <Box sx={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>TOTAL TTC</span>
                <span>{formatMoney(receiptSale.total, currency)}</span>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Payé ({receiptSale.paymentMethod})</span>
                <span>{formatMoney(receiptSale.paidAmount, currency)}</span>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Reste dû</span>
                <span>{formatMoney(receiptSale.remainingAmount, currency)}</span>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReceiptSale(null)} color="inherit">Fermer</Button>
          <Button
            variant="outlined"
            onClick={() =>
              receiptSale &&
              generateInvoicePdf({
                companyName: settings?.companyName || 'OPTIVISION PRO',
                currency,
                number: receiptSale.saleNumber,
                docType: 'FACTURE',
                issueDate: String(receiptSale.saleDate).slice(0, 10),
                clientName: receiptSale.clientName,
                items: receiptSale.items || [],
                subtotal: receiptSale.subtotal,
                taxAmount: receiptSale.taxAmount,
                total: receiptSale.total,
                paidAmount: receiptSale.paidAmount,
              })
            }
          >
            PDF
          </Button>
          <Button variant="contained" onClick={() => window.print()}>
            Imprimer
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(payTarget)} onClose={() => setPayTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Encaisser le solde — {payTarget?.saleNumber}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            type="number"
            label={`Montant (${currency})`}
            value={payAmount}
            onChange={(e) => setPayAmount(Number(e.target.value))}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPayTarget(null)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleCompletePayment}>Encaisser</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={cancelTarget?.isReturn ? 'Enregistrer un retour client ?' : 'Annuler cette vente ?'}
        message={`Les produits de la vente ${cancelTarget?.sale?.saleNumber} seront réintégrés automatiquement en stock.`}
        confirmLabel="Confirmer"
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelOrReturn}
      />
    </Box>
  );
}
