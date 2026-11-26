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
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HiOutlineArrowsRightLeft, HiOutlinePlus, HiOutlineCube } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import { AnimatedNumber, EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDateTime } from '../utils/formatters';

export default function InventoryPage() {
  const { activeInstanceId, activeStoreId, stores } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    productId: '',
    type: 'ENTREE',
    quantity: 1,
    targetStoreId: '',
    lotNumber: '',
    reason: '',
  });

  const { data: prodData } = useQuery({
    queryKey: ['products-inventory', activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/products')).data,
  });

  const { data: movData } = useQuery({
    queryKey: ['stock-movements', activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/stock/movements')).data,
  });

  const products = prodData?.products || [];
  const movements = movData?.movements || [];
  const lowOrOut = products.filter(
    (p: any) => p.category !== 'SERVICES' && p.quantity <= (p.minThreshold || 3)
  );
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
  } = useBulkSelection(movements.map((m: any) => m._id));

  const handleBulkDeleteMovements = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/stock/movements/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} mouvement(s) supprimé(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleCreateMovement = async () => {
    if (!form.productId) {
      notify('Veuillez sélectionner un produit', 'warning');
      return;
    }
    try {
      await api.post('/stock/movements', {
        ...form,
        idempotencyKey: `mov_${Date.now()}_${form.productId}_${form.type}`,
      });
      notify('Mouvement de stock enregistré');
      setModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      await queryClient.invalidateQueries({ queryKey: ['products-inventory'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const trackedProducts = products.filter((p: any) => p.category !== 'SERVICES');
  const outCount = trackedProducts.filter((p: any) => p.quantity <= 0).length;

  return (
    <Box>
      <PageHeader
        kicker="Flux & Contrôle Stock"
        title="Inventaire & Mouvements de stock"
        subtitle="Entrées, sorties, transferts inter-magasins, inventaire physique, casse et alertes de seuil."
        actions={
          <Button
            variant="contained"
            startIcon={<HiOutlinePlus size={18} />}
            onClick={() => setModalOpen(true)}
          >
            Nouveau mouvement
          </Button>
        }
      />

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Articles suivis</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={trackedProducts.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Mouvements enregistrés</Typography>
            <Typography variant="h5" color="primary" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={movements.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Alertes seuil bas</Typography>
            <Typography variant="h5" color="warning.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={lowOrOut.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Ruptures totales</Typography>
            <Typography variant="h5" color="error.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={outCount} />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      <Box sx={{ borderBottom: '1px solid #E2E8F0', mb: 2.5 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label={`Journal des mouvements (${movements.length})`} />
          <Tab label={`Alertes & ruptures (${lowOrOut.length})`} />
        </Tabs>
      </Box>

      {tab === 0 && (
        <>
          <BulkActionToolbar
            selectedCount={selectedCount}
            totalCount={movements.length}
            allSelected={allSelected}
            onToggleAll={toggleAll}
            onClear={clearSelection}
            onBulkDelete={handleBulkDeleteMovements}
            deleting={bulkDeleting}
            entityLabel="mouvement(s)"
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
                        slotProps={{ input: { 'aria-label': 'Tout sélectionner les mouvements' } }}
                      />
                    </TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell>Produit</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell align="right">Variation</TableCell>
                    <TableCell align="right">Avant → Après</TableCell>
                    <TableCell>Motif / Lot</TableCell>
                    <TableCell>Opérateur</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {movements.map((m: any) => (
                    <TableRow key={m._id} hover selected={isSelected(m._id)}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          size="small"
                          checked={isSelected(m._id)}
                          onChange={() => toggleOne(m._id)}
                          slotProps={{ input: { 'aria-label': `Sélectionner mouvement ${m.sku}` } }}
                        />
                      </TableCell>
                    <TableCell className="font-mono-tabular" sx={{ fontSize: '0.78rem' }}>
                      {formatDateTime(m.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{m.productName}</Typography>
                      <Typography variant="caption" color="text.secondary" className="font-mono-tabular">
                        {m.sku}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" sx={{ fontWeight: 700 }}>
                        {m.type}
                      </Typography>
                    </TableCell>
                    <TableCell
                      align="right"
                      className="tabular-nums"
                      sx={{
                        fontWeight: 700,
                        color: m.quantityDelta >= 0 ? '#16A34A' : '#DC2626',
                      }}
                    >
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums">
                      {m.previousQty} → {m.newQty}
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">
                        {m.reason} {m.lotNumber ? `· Lot ${m.lotNumber}` : ''}
                      </Typography>
                    </TableCell>
                    <TableCell>{m.performedBy}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
        </>
      )}

      {tab === 1 && (
        <Card>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>SKU</TableCell>
                  <TableCell>Produit</TableCell>
                  <TableCell>Fournisseur</TableCell>
                  <TableCell align="right">Disponible</TableCell>
                  <TableCell align="right">Seuil min</TableCell>
                  <TableCell align="right">Action rapide</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {lowOrOut.map((p: any) => (
                  <TableRow key={p._id} hover>
                    <TableCell className="font-mono-tabular">{p.sku}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{p.name}</TableCell>
                    <TableCell>{p.supplierName || '—'}</TableCell>
                    <TableCell
                      align="right"
                      className="tabular-nums"
                      sx={{ fontWeight: 700, color: p.quantity <= 0 ? '#DC2626' : '#D97706' }}
                    >
                      {p.quantity}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums">{p.minThreshold}</TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<HiOutlineArrowsRightLeft size={15} />}
                        onClick={() => {
                          setForm({
                            productId: p._id,
                            type: 'ENTREE',
                            quantity: 5,
                            targetStoreId: '',
                            lotNumber: '',
                            reason: 'Réapprovisionnement seuil',
                          });
                          setModalOpen(true);
                        }}
                      >
                        Réapprovisionner
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {lowOrOut.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ py: 3 }}>
                      <EmptyStatePanel
                        icon={<HiOutlineCube size={26} />}
                        title="Aucune alerte de stock"
                        subtitle="Tous vos produits suivis disposent d'un stock supérieur au seuil minimum."
                      />
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Enregistrer une opération de stock</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                select
                fullWidth
                label="Produit"
                value={form.productId}
                onChange={(e) => setForm({ ...form, productId: e.target.value })}
              >
                {products
                  .filter((p: any) => p.category !== 'SERVICES')
                  .map((p: any) => (
                    <MenuItem key={p._id} value={p._id}>
                      {p.sku} — {p.name} (Stock actuel: {p.quantity})
                    </MenuItem>
                  ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                fullWidth
                label="Type d'opération"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <MenuItem value="ENTREE">Entrée de stock (+)</MenuItem>
                <MenuItem value="SORTIE">Sortie manuelle (-)</MenuItem>
                <MenuItem value="AJUSTEMENT">Ajustement / Inventaire (valeur exacte)</MenuItem>
                <MenuItem value="TRANSFERT">Transfert vers un autre magasin</MenuItem>
                <MenuItem value="ENDOMMAGE">Produit endommagé / Casse (-)</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                type="number"
                label={form.type === 'AJUSTEMENT' ? 'Nouvelle quantité réelle' : 'Quantité'}
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              />
            </Grid>
            {form.type === 'TRANSFERT' && (
              <Grid size={{ xs: 12 }}>
                <TextField
                  select
                  fullWidth
                  label="Magasin destinataire"
                  value={form.targetStoreId}
                  onChange={(e) => setForm({ ...form, targetStoreId: e.target.value })}
                >
                  {stores.map((s: any) => (
                    <MenuItem key={s._id} value={s._id}>
                      {s.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            )}
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="N° de lot (facultatif)"
                value={form.lotNumber}
                onChange={(e) => setForm({ ...form, lotNumber: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Motif / Commentaire"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setModalOpen(false)} color="inherit">
            Annuler
          </Button>
          <Button variant="contained" onClick={handleCreateMovement}>
            Valider le mouvement
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
