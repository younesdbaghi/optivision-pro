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
  Divider,
  Grid,
  MenuItem,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HiOutlinePlus, HiOutlineBanknotes, HiOutlineClipboardDocumentList } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import WhatsappButton from '../components/WhatsappButton';
import { BulkActionToolbar, SelectAllCardBar, useBulkSelection } from '../components/BulkActionToolbar';
import {
  AnimatedNumber,
  EmptyStatePanel,
  InteractiveCard,
} from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDate, formatMoney, interpolateTemplate } from '../utils/formatters';

const ORDER_FLOW = [
  { key: 'NOUVELLE', label: 'Nouvelle' },
  { key: 'ATTENTE_VALIDATION', label: 'Validation' },
  { key: 'ACOMPTE_RECU', label: 'Acompte reçu' },
  { key: 'COMMANDE_FOURNISSEUR', label: 'Cmd Labo' },
  { key: 'EN_FABRICATION', label: 'Fabrication' },
  { key: 'EN_MONTAGE', label: 'Montage' },
  { key: 'PRETE', label: 'Prête' },
  { key: 'CLIENT_INFORME', label: 'Client informé' },
  { key: 'LIVREE', label: 'Livrée' },
];

export default function OrdersPage() {
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [depositTarget, setDepositTarget] = useState<any>(null);
  const [depositAddAmount, setDepositAddAmount] = useState(500);
  const [form, setForm] = useState({
    clientId: '',
    frameName: '',
    lensesDescription: '',
    totalPrice: 2500,
    deposit: 1000,
    estimatedDate: '',
    notes: '',
  });

  const { data } = useQuery({
    queryKey: ['orders', activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/orders')).data,
  });

  const { data: clientsData } = useQuery({
    queryKey: ['orders-clients', activeInstanceId],
    queryFn: async () => (await api.get('/clients')).data,
  });

  const allOrders = data?.orders || [];
  const orders = allOrders.filter(
    (o: any) => statusFilter === 'ALL' || o.status === statusFilter
  );
  const clients = clientsData?.clients || [];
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
  } = useBulkSelection(orders.map((o: any) => o._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/orders/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} commande(s) supprimée(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const inProgressCount = allOrders.filter((o: any) => !['LIVREE', 'ANNULEE'].includes(o.status)).length;
  const readyCount = allOrders.filter((o: any) => ['PRETE', 'CLIENT_INFORME'].includes(o.status)).length;
  const totalRemaining = allOrders
    .filter((o: any) => o.status !== 'ANNULEE')
    .reduce((s: number, o: any) => s + Number(o.remainingAmount || 0), 0);

  const handleCreate = async () => {
    if (!form.clientId) {
      notify('Veuillez sélectionner un client', 'warning');
      return;
    }
    try {
      await api.post('/orders', form);
      notify('Commande optique créée');
      setDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      notify(`Statut mis à jour : ${nextStatus}`);
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleAddDeposit = async () => {
    if (!depositTarget) return;
    try {
      await api.post(`/orders/${depositTarget._id}/deposit`, { amount: depositAddAmount });
      notify('Acompte enregistré sur la commande');
      setDepositTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Suivi Laboratoire & Montage"
        title="Commandes clients & Suivi optique"
        subtitle="Suivez chaque équipement de la prise d'acompte au montage jusqu'à la livraison et notification WhatsApp."
        actions={
          <Button
            variant="contained"
            startIcon={<HiOutlinePlus size={18} />}
            onClick={() => setDialogOpen(true)}
          >
            Nouvelle commande
          </Button>
        }
      />

      {/* KPI Strip */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Total commandes</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={allOrders.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">En cours de traitement</Typography>
            <Typography variant="h5" color="primary" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={inProgressCount} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Prêtes à retirer</Typography>
            <Typography variant="h5" color="success.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={readyCount} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Reste à encaisser</Typography>
            <Typography variant="h5" color="warning.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber
                value={totalRemaining}
                formatter={(n) => `${n.toLocaleString('fr-FR')} ${currency}`}
              />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      <Card sx={{ p: 2, mb: 2.5 }}>
        <TextField
          select
          size="small"
          label="Filtrer par statut"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          sx={{ minWidth: 240 }}
        >
          <MenuItem value="ALL">Tous les statuts</MenuItem>
          {ORDER_FLOW.map((s) => (
            <MenuItem key={s.key} value={s.key}>
              {s.label}
            </MenuItem>
          ))}
          <MenuItem value="ANNULEE">Annulée</MenuItem>
        </TextField>
      </Card>

      <SelectAllCardBar
        totalCount={orders.length}
        selectedCount={selectedCount}
        allSelected={allSelected}
        someSelected={someSelected}
        onToggleAll={toggleAll}
        label="Tout sélectionner les commandes"
      />

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={orders.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="commande(s)"
      />

      {orders.length === 0 ? (
        <Card>
          <EmptyStatePanel
            icon={<HiOutlineClipboardDocumentList size={24} />}
            title="Aucune commande trouvée"
            description="Créez une commande client ou modifiez le filtre de statut."
            actionLabel="Nouvelle commande"
            onAction={() => setDialogOpen(true)}
          />
        </Card>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {orders.map((o: any, idx: number) => {
            const activeStep = Math.max(
              0,
              ORDER_FLOW.findIndex((s) => s.key === o.status)
            );
            const readyMsg = interpolateTemplate(
              settings?.whatsappTemplates?.orderReady ||
                'Bonjour {client}, vos lunettes (commande {orderNumber}) sont prêtes chez {store}.',
              {
                client: o.clientName,
                orderNumber: o.orderNumber,
                store: settings?.companyName || 'OPTIVISION PRO',
              }
            );

            return (
              <InteractiveCard
                key={o._id}
                delay={Math.min(idx * 0.03, 0.2)}
                hoverLift={false}
                sx={{
                  p: 2.5,
                  borderColor: isSelected(o._id) ? 'primary.main' : undefined,
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', md: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'flex-start', md: 'center' },
                    gap: 2,
                    mb: 2,
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
                    <Checkbox
                      size="small"
                      checked={isSelected(o._id)}
                      onChange={() => toggleOne(o._id)}
                      sx={{ p: 0.25, mt: 0.2 }}
                      slotProps={{ input: { 'aria-label': `Sélectionner ${o.orderNumber}` } }}
                    />
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        <span className="font-mono-tabular">{o.orderNumber}</span> · {o.clientName}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                        Monture : {o.frameName || '—'} · Verres : {o.lensesDescription || '—'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" className="tabular-nums" sx={{ display: 'block', mt: 0.4 }}>
                        Cmd le {formatDate(o.orderDate)} · Prévue le {formatDate(o.estimatedDate)} · Total :{' '}
                        <strong>{formatMoney(o.totalPrice, currency)}</strong> · Acompte :{' '}
                        {formatMoney(o.deposit, currency)} · Reste :{' '}
                        <strong style={{ color: o.remainingAmount > 0 ? '#D97706' : '#16A34A' }}>
                          {formatMoney(o.remainingAmount, currency)}
                        </strong>
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    {o.remainingAmount > 0 && o.status !== 'ANNULEE' && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<HiOutlineBanknotes size={15} />}
                        onClick={() => {
                          setDepositTarget(o);
                          setDepositAddAmount(o.remainingAmount);
                        }}
                      >
                        Ajouter acompte
                      </Button>
                    )}
                    <WhatsappButton phone={o.clientPhone} message={readyMsg} label="Notifier client" />
                    <TextField
                      select
                      size="small"
                      value={o.status}
                      onChange={(e) => handleStatusChange(o._id, e.target.value)}
                      sx={{ minWidth: 185 }}
                    >
                      {ORDER_FLOW.map((s) => (
                        <MenuItem key={s.key} value={s.key}>
                          {s.label}
                        </MenuItem>
                      ))}
                      <MenuItem value="ANNULEE">Annulée</MenuItem>
                    </TextField>
                  </Box>
                </Box>

                {o.status !== 'ANNULEE' && (
                  <Box sx={{ overflowX: 'auto', pt: 1 }}>
                    <Stepper activeStep={activeStep} alternativeLabel sx={{ minWidth: 680 }}>
                      {ORDER_FLOW.map((step) => (
                        <Step key={step.key}>
                          <StepLabel>{step.label}</StepLabel>
                        </Step>
                      ))}
                    </Stepper>
                  </Box>
                )}
              </InteractiveCard>
            );
          })}
        </Box>
      )}

      {/* New Order Sectioned Modal */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Nouvelle commande optique</DialogTitle>
        <DialogContent dividers>
          <Typography variant="caption" color="primary" sx={{ fontWeight: 700, display: 'block', mb: 1.25 }}>
            1. Client & Équipement
          </Typography>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12 }}>
              <TextField
                select
                fullWidth
                required
                label="Client"
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
              >
                {clients.map((c: any) => (
                  <MenuItem key={c._id} value={c._id}>
                    {c.firstName} {c.lastName} — {c.phone}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Monture sélectionnée"
                value={form.frameName}
                onChange={(e) => setForm({ ...form, frameName: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Verres / Traitement"
                value={form.lensesDescription}
                onChange={(e) => setForm({ ...form, lensesDescription: e.target.value })}
              />
            </Grid>
          </Grid>

          <Divider sx={{ my: 2.25 }} />
          <Typography variant="caption" color="primary" sx={{ fontWeight: 700, display: 'block', mb: 1.25 }}>
            2. Tarification, Acompte & Délai
          </Typography>
          <Grid container spacing={2}>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="number"
                label={`Prix total (${currency})`}
                value={form.totalPrice}
                onChange={(e) => setForm({ ...form, totalPrice: Number(e.target.value) })}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="number"
                label={`Acompte versé (${currency})`}
                value={form.deposit}
                onChange={(e) => setForm({ ...form, deposit: Number(e.target.value) })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                type="date"
                label="Date de livraison estimée"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.estimatedDate}
                onChange={(e) => setForm({ ...form, estimatedDate: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                rows={2}
                label="Notes montage / centrage"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialogOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleCreate}>Créer la commande</Button>
        </DialogActions>
      </Dialog>

      {/* Add Deposit Modal */}
      <Dialog open={Boolean(depositTarget)} onClose={() => setDepositTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Ajouter un acompte — {depositTarget?.orderNumber}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Reste actuel à payer : <strong>{formatMoney(depositTarget?.remainingAmount, currency)}</strong>
          </Typography>
          <TextField
            fullWidth
            type="number"
            label={`Montant de l'acompte (${currency})`}
            value={depositAddAmount}
            onChange={(e) => setDepositAddAmount(Number(e.target.value))}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDepositTarget(null)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleAddDeposit}>Enregistrer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
