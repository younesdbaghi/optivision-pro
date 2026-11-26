import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HiOutlinePlus, HiOutlineCheckCircle, HiOutlineShoppingBag } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import { AnimatedNumber, EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDate, formatMoney } from '../utils/formatters';

export default function PurchasesPage() {
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [open, setOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(5);
  const [unitCost, setUnitCost] = useState(500);
  const [notes, setNotes] = useState('');

  const { data } = useQuery({
    queryKey: ['purchases', activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/purchases')).data,
  });

  const { data: supData } = useQuery({
    queryKey: ['purchases-suppliers', activeInstanceId],
    queryFn: async () => (await api.get('/suppliers')).data,
  });

  const { data: prodData } = useQuery({
    queryKey: ['purchases-products', activeInstanceId],
    queryFn: async () => (await api.get('/products')).data,
  });

  const purchases = data?.purchases || [];
  const suppliers = supData?.suppliers || [];
  const products = (prodData?.products || []).filter((p: any) => p.category !== 'SERVICES');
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
  } = useBulkSelection(purchases.map((p: any) => p._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/purchases/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} achat(s) supprimé(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['purchases'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleCreatePo = async () => {
    const prod = products.find((p: any) => p._id === productId);
    if (!supplierId || !prod) {
      notify('Veuillez sélectionner un fournisseur et un produit', 'warning');
      return;
    }
    try {
      await api.post('/purchases', {
        supplierId,
        items: [
          {
            productId: prod._id,
            productName: prod.name,
            quantity,
            unitCost,
            total: quantity * unitCost,
          },
        ],
        notes,
      });
      notify('Commande fournisseur créée');
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['purchases'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleReceive = async (poId: string) => {
    try {
      await api.patch(`/purchases/${poId}/receive`);
      notify('Commande réceptionnée — Stock mis à jour automatiquement');
      await queryClient.invalidateQueries({ queryKey: ['purchases'] });
      await queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handlePay = async (poId: string) => {
    try {
      await api.patch(`/purchases/${poId}/pay`, {});
      notify('Facture fournisseur marquée payée');
      await queryClient.invalidateQueries({ queryKey: ['purchases'] });
      await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const pendingPoCount = purchases.filter((p: any) => p.status === 'COMMANDE').length;
  const totalPoAmount = purchases.reduce((s: number, p: any) => s + Number(p.totalAmount || 0), 0);

  return (
    <Box>
      <PageHeader
        kicker="Réassorts & Réception Stock"
        title="Achats & Réceptions fournisseurs"
        subtitle="Commandez vos réassorts et incrémentez automatiquement votre stock à la réception."
        actions={
          <Button variant="contained" startIcon={<HiOutlinePlus size={18} />} onClick={() => setOpen(true)}>
            Nouvel achat fournisseur
          </Button>
        }
      />

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 4 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Bons d'achat</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={purchases.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 4 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">En attente réception</Typography>
            <Typography variant="h5" color="warning.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={pendingPoCount} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 4 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Volume total achats</Typography>
            <Typography variant="h5" color="primary" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={totalPoAmount} formatter={(n) => formatMoney(n, currency)} />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={purchases.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="bon(s) d'achat"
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
                    slotProps={{ input: { 'aria-label': 'Tout sélectionner les achats' } }}
                  />
                </TableCell>
                <TableCell>N° Achat</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Fournisseur</TableCell>
                <TableCell>Articles</TableCell>
                <TableCell align="right">Montant total</TableCell>
                <TableCell align="right">Payé</TableCell>
                <TableCell>Statut</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {purchases.map((po: any) => (
                <TableRow key={po._id} hover selected={isSelected(po._id)}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={isSelected(po._id)}
                      onChange={() => toggleOne(po._id)}
                      slotProps={{ input: { 'aria-label': `Sélectionner ${po.poNumber}` } }}
                    />
                  </TableCell>
                  <TableCell className="font-mono-tabular">{po.poNumber}</TableCell>
                  <TableCell className="tabular-nums">{formatDate(po.orderDate)}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{po.supplierName}</TableCell>
                  <TableCell>
                    {(po.items || []).map((it: any, idx: number) => (
                      <Typography key={idx} variant="caption" sx={{ display: "block" }}>
                        {it.quantity}x {it.productName}
                      </Typography>
                    ))}
                  </TableCell>
                  <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700 }}>
                    {formatMoney(po.totalAmount, currency)}
                  </TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {formatMoney(po.paidAmount, currency)}
                  </TableCell>
                  <TableCell>
                    <Typography
                      variant="caption"
                      sx={{ fontWeight: 700, 
                        color:
                          po.status === 'PAYEE' || po.status === 'RECEPTIONNE'
                            ? '#16A34A'
                            : '#D97706',
                      }}
                    >
                      {po.status}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    {po.status === 'COMMANDE' && (
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        startIcon={<HiOutlineCheckCircle size={15} />}
                        onClick={() => handleReceive(po._id)}
                        sx={{ mr: 1 }}
                      >
                        Réceptionner (+Stock)
                      </Button>
                    )}
                    {po.paidAmount < po.totalAmount && (
                      <Button size="small" variant="outlined" onClick={() => handlePay(po._id)}>
                        Solder
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {purchases.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} sx={{ py: 3 }}>
                    <EmptyStatePanel
                      icon={<HiOutlineShoppingBag size={26} />}
                      title="Aucune commande fournisseur"
                      subtitle="Créez un bon d'achat pour réapprovisionner vos références optiques."
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Créer une commande fournisseur</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                select
                fullWidth
                required
                label="Fournisseur"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
              >
                {suppliers.map((s: any) => (
                  <MenuItem key={s._id} value={s._id}>{s.company}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                select
                fullWidth
                required
                label="Produit à commander"
                value={productId}
                onChange={(e) => {
                  const p = products.find((x: any) => x._id === e.target.value);
                  setProductId(e.target.value);
                  if (p) setUnitCost(p.purchasePrice);
                }}
              >
                {products.map((p: any) => (
                  <MenuItem key={p._id} value={p._id}>
                    {p.sku} — {p.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="number"
                label="Quantité"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="number"
                label={`Coût unitaire (${currency})`}
                value={unitCost}
                onChange={(e) => setUnitCost(Number(e.target.value))}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleCreatePo}>Créer commande</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
