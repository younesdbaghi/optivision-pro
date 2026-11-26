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
  Drawer,
  FormControlLabel,
  Grid,
  IconButton,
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
import {
  HiOutlinePlus,
  HiOutlineEye,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineUsers,
} from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import WhatsappButton from '../components/WhatsappButton';
import ConfirmDialog from '../components/ConfirmDialog';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import { AnimatedNumber, EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDate, formatMoney } from '../utils/formatters';

const emptyClient = {
  firstName: '',
  lastName: '',
  phone: '',
  whatsapp: '',
  email: '',
  address: '',
  birthDate: '',
  gender: 'Femme',
  notes: '',
  consentMarketing: false,
  consentHealthData: true,
};

export default function ClientsPage() {
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyClient);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [newNote, setNewNote] = useState('');

  const { data } = useQuery({
    queryKey: ['clients', search, activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/clients', { params: { search } })).data,
  });

  const { data: detailData, refetch: refetchDetails } = useQuery({
    queryKey: ['client-details', selectedClientId],
    queryFn: async () => (await api.get(`/clients/${selectedClientId}/details`)).data,
    enabled: Boolean(selectedClientId),
  });

  const clients = data?.clients || [];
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
  } = useBulkSelection(clients.map((c: any) => c._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/clients/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} client(s) supprimé(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleSave = async () => {
    try {
      if (editingId) {
        await api.put(`/clients/${editingId}`, form);
        notify('Fiche client mise à jour');
      } else {
        await api.post('/clients', form);
        notify('Nouveau client créé');
      }
      setDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleAddInteraction = async () => {
    if (!selectedClientId || !newNote.trim()) return;
    await api.post(`/clients/${selectedClientId}/interactions`, {
      type: 'Suivi client',
      summary: newNote.trim(),
    });
    setNewNote('');
    await refetchDetails();
    notify('Interaction ajoutée');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/clients/${deleteTarget._id}`);
      notify('Client supprimé');
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const totalClientRevenue = clients.reduce((s: number, c: any) => s + Number(c.totalSpent || 0), 0);
  const optInWhatsapp = clients.filter((c: any) => c.consentMarketing).length;
  const vipClients = clients.filter((c: any) => Number(c.totalSpent || 0) >= 3000).length;

  return (
    <Box>
      <PageHeader
        kicker="Relation Client & Fidélité"
        title="Gestion des clients (CRM Optique)"
        subtitle={`${clients.length} client(s) — Dossiers complets, historique d'achats, consentements et WhatsApp direct.`}
        actions={
          <Button
            variant="contained"
            startIcon={<HiOutlinePlus size={18} />}
            onClick={() => {
              setEditingId(null);
              setForm(emptyClient);
              setDialogOpen(true);
            }}
          >
            Nouveau client
          </Button>
        }
      />

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Total dossiers</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={clients.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">CA cumulé portefeuille</Typography>
            <Typography variant="h5" color="primary" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={totalClientRevenue} formatter={(n) => formatMoney(n, currency)} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Clients VIP (≥ 3 000)</Typography>
            <Typography variant="h5" color="success.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={vipClients} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Opt-in rappels WhatsApp</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={optInWhatsapp} />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      <Card sx={{ p: 2, mb: 2.5 }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Rechercher par nom, prénom, téléphone ou email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Card>

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={clients.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="client(s)"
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
                    slotProps={{ input: { 'aria-label': 'Tout sélectionner les clients' } }}
                  />
                </TableCell>
                <TableCell>Client</TableCell>
                <TableCell>Téléphone / Email</TableCell>
                <TableCell>Dernière visite</TableCell>
                <TableCell align="right">Total dépensé</TableCell>
                <TableCell align="right">WhatsApp & Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {clients.map((c: any) => (
                <TableRow key={c._id} hover selected={isSelected(c._id)}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={isSelected(c._id)}
                      onChange={() => toggleOne(c._id)}
                      slotProps={{ input: { 'aria-label': `Sélectionner ${c.firstName} ${c.lastName}` } }}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {c.firstName} {c.lastName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {c.gender || '—'} · {c.address || 'Adresse non renseignée'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" className="tabular-nums">
                      {c.phone}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {c.email || '—'}
                    </Typography>
                  </TableCell>
                  <TableCell className="tabular-nums">{formatDate(c.lastVisitAt)}</TableCell>
                  <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700 }}>
                    {formatMoney(c.totalSpent, currency)}
                  </TableCell>
                  <TableCell align="right">
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
                      <WhatsappButton
                        compact
                        phone={c.whatsapp || c.phone}
                        message={`Bonjour ${c.firstName} ${c.lastName}, toute l'équipe de ${settings?.companyName || 'OptiVision'} reste à votre disposition pour vos équipements optiques.`}
                      />
                      <IconButton size="small" onClick={() => setSelectedClientId(c._id)}>
                        <HiOutlineEye size={16} />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={() => {
                          setEditingId(c._id);
                          setForm({ ...emptyClient, ...c });
                          setDialogOpen(true);
                        }}
                      >
                        <HiOutlinePencilSquare size={16} />
                      </IconButton>
                      <IconButton size="small" color="error" onClick={() => setDeleteTarget(c)}>
                        <HiOutlineTrash size={16} />
                      </IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
              {clients.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} sx={{ py: 3 }}>
                    <EmptyStatePanel
                      icon={<HiOutlineUsers size={26} />}
                      title="Aucun client trouvé"
                      subtitle="Créez un dossier client pour suivre ses équipements, prescriptions et rappels WhatsApp."
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* 360 Client Details Drawer */}
      <Drawer
        anchor="right"
        open={Boolean(selectedClientId)}
        onClose={() => setSelectedClientId(null)}
        slotProps={{ paper: { sx: { width: { xs: '100%', sm: 520 }, p: 3 } } }}
      >
        {detailData?.client && (
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  {detailData.client.firstName} {detailData.client.lastName}
                </Typography>
                <Typography variant="body2" color="text.secondary" className="tabular-nums">
                  {detailData.client.phone} · {detailData.client.email}
                </Typography>
              </Box>
              <WhatsappButton
                phone={detailData.client.whatsapp || detailData.client.phone}
                message={`Bonjour ${detailData.client.firstName}, message depuis ${settings?.companyName || 'OPTIVISION PRO'}.`}
              />
            </Box>

            <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
              <Grid size={{ xs: 4 }}>
                <Card sx={{ p: 1.5 }}>
                  <Typography variant="caption" color="text.secondary">Total achats</Typography>
                  <Typography variant="subtitle1" className="tabular-nums" sx={{ fontWeight: 700 }}>
                    {formatMoney(detailData.client.totalSpent, currency)}
                  </Typography>
                </Card>
              </Grid>
              <Grid size={{ xs: 4 }}>
                <Card sx={{ p: 1.5 }}>
                  <Typography variant="caption" color="text.secondary">Commandes</Typography>
                  <Typography variant="subtitle1" className="tabular-nums" sx={{ fontWeight: 700 }}>
                    {detailData.orders?.length || 0}
                  </Typography>
                </Card>
              </Grid>
              <Grid size={{ xs: 4 }}>
                <Card sx={{ p: 1.5 }}>
                  <Typography variant="caption" color="text.secondary">Rendez-vous</Typography>
                  <Typography variant="subtitle1" className="tabular-nums" sx={{ fontWeight: 700 }}>
                    {detailData.appointments?.length || 0}
                  </Typography>
                </Card>
              </Grid>
            </Grid>

            <Typography variant="caption" color="text.secondary" sx={{ display: "block",  mb: 2 }}>
              Consentement santé visuelle : {detailData.client.consentHealthData ? 'Accordé' : 'Non accordé'} · Marketing : {detailData.client.consentMarketing ? 'Oui' : 'Non'}
            </Typography>

            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700,  mb: 1 }}>
              Ventes & Factures ({detailData.sales?.length || 0})
            </Typography>
            {(detailData.sales || []).map((s: any) => (
              <Box key={s._id} sx={{ py: 0.75, borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" className="font-mono-tabular">
                  {s.saleNumber} ({formatDate(s.saleDate)})
                </Typography>
                <Typography variant="body2" className="tabular-nums" sx={{ fontWeight: 600 }}>
                  {formatMoney(s.total, currency)}
                </Typography>
              </Box>
            ))}

            {detailData.canSeePrescriptions && (
              <>
                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700,  mb: 1 }}>
                  Prescriptions optiques ({detailData.prescriptions?.length || 0})
                </Typography>
                {(detailData.prescriptions || []).map((p: any) => (
                  <Box key={p._id} sx={{ p: 1.25, bgcolor: '#F8FAFC', borderRadius: 1.5, mb: 1, border: '1px solid #E2E8F0' }}>
                    <Typography variant="caption" sx={{ fontWeight: 700 }}>
                      {formatDate(p.prescriptionDate)} · {p.correctionType}
                    </Typography>
                    <Typography variant="caption" className="font-mono-tabular" sx={{ display: "block" }}>
                      OD: {p.od?.sphere} ({p.od?.cylinder}) {p.od?.axis} | OG: {p.og?.sphere} ({p.og?.cylinder}) {p.og?.axis}
                    </Typography>
                  </Box>
                ))}
              </>
            )}

            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700,  mb: 1 }}>
              Historique des interactions
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
              <TextField
                fullWidth
                size="small"
                placeholder="Ajouter une note d'interaction..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
              />
              <Button variant="contained" size="small" onClick={handleAddInteraction}>
                Ajouter
              </Button>
            </Box>
            {(detailData.client.interactions || []).map((it: any, i: number) => (
              <Typography key={i} variant="caption" color="text.secondary" sx={{ display: "block",  mb: 0.5 }}>
                {formatDate(it.date)} · {it.type} — {it.summary}
              </Typography>
            ))}
          </Box>
        )}
      </Drawer>

      {/* Add / Edit Client Modal */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingId ? 'Modifier la fiche client' : 'Nouveau client'}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                required
                label="Prénom"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                required
                label="Nom"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                required
                label="Téléphone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="WhatsApp"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                type="date"
                label="Date de naissance"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.birthDate}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Adresse"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                rows={2}
                label="Notes internes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={form.consentHealthData}
                    onChange={(e) => setForm({ ...form, consentHealthData: e.target.checked })}
                  />
                }
                label="Consentement pour la conservation des données de correction optique"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={form.consentMarketing}
                    onChange={(e) => setForm({ ...form, consentMarketing: e.target.checked })}
                  />
                }
                label="Accord rappels WhatsApp / renouvellement"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleSave}>Enregistrer</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer ce client ?"
        message={`Confirmez-vous la suppression de ${deleteTarget?.firstName} ${deleteTarget?.lastName} ?`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </Box>
  );
}
