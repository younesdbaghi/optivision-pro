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
  TextField,
  Typography,
} from '@mui/material';
import { motion } from 'motion/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HiOutlinePlus, HiOutlinePhoto } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import WhatsappButton from '../components/WhatsappButton';
import { BulkActionToolbar, SelectAllCardBar, useBulkSelection } from '../components/BulkActionToolbar';
import { LUXURY_EASE } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDate, formatMoney } from '../utils/formatters';

const KANBAN_COLS = [
  { key: 'RECU', label: 'Reçu', color: '#64748B' },
  { key: 'A_DIAGNOSTIQUER', label: 'À diagnostiquer', color: '#D97706' },
  { key: 'EN_COURS', label: 'En cours', color: '#2563EB' },
  { key: 'ATTENTE_PIECE', label: 'Attente pièce', color: '#7C3AED' },
  { key: 'TERMINE', label: 'Terminé', color: '#16A34A' },
  { key: 'LIVRE', label: 'Livré', color: '#0F172A' },
];

const WORK_TYPES = [
  'Réglage',
  'Réparation',
  'Remplacement de branches',
  'Remplacement de verres',
  'Montage de verres',
  'Ajustement',
  'Nettoyage',
  'Soudure',
  'Autres interventions',
];

export default function RepairsKanbanPage() {
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({
    clientId: '',
    productName: '',
    workType: 'Réparation',
    issueDescription: '',
    cost: 150,
    estimatedDate: '',
    notes: '',
    beforePhotos: [] as string[],
  });

  const { data } = useQuery({
    queryKey: ['repairs', activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/repairs')).data,
  });

  const { data: clientsData } = useQuery({
    queryKey: ['repairs-clients', activeInstanceId],
    queryFn: async () => (await api.get('/clients')).data,
  });

  const repairs = data?.repairs || [];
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
  } = useBulkSelection(repairs.map((r: any) => r._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/repairs/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} fiche(s) atelier supprimée(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['repairs'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleUploadBefore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const { data: res } = await api.post('/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({ ...prev, beforePhotos: [res.url, ...prev.beforePhotos] }));
      notify('Photo avant intervention ajoutée');
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleCreate = async () => {
    if (!form.clientId || !form.productName.trim()) {
      notify('Veuillez sélectionner un client et indiquer le produit concerné', 'warning');
      return;
    }
    try {
      await api.post('/repairs', form);
      notify('Intervention atelier enregistrée');
      setDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['repairs'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleMoveStatus = async (repairId: string, status: string) => {
    try {
      await api.patch(`/repairs/${repairId}`, { status });
      notify(`Statut atelier : ${status}`);
      await queryClient.invalidateQueries({ queryKey: ['repairs'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Atelier de Montage & Savoir-Faire"
        title="Atelier & Réparations (Kanban)"
        subtitle="Pilotez vos montages, soudures laser, remplacements de branches/verres et notifications clients prêtes."
        actions={
          <Button
            variant="contained"
            startIcon={<HiOutlinePlus size={18} />}
            onClick={() => setDialogOpen(true)}
          >
            Nouvelle intervention
          </Button>
        }
      />

      <SelectAllCardBar
        totalCount={repairs.length}
        selectedCount={selectedCount}
        allSelected={allSelected}
        someSelected={someSelected}
        onToggleAll={toggleAll}
        label="Tout sélectionner les fiches atelier"
      />

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={repairs.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="fiche(s) atelier"
      />

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            md: 'repeat(3, 1fr)',
            xl: 'repeat(6, 1fr)',
          },
          gap: 1.75,
          alignItems: 'start',
        }}
      >
        {KANBAN_COLS.map((col) => {
          const colItems = repairs.filter((r: any) => r.status === col.key);
          return (
            <Box
              key={col.key}
              sx={{
                bgcolor: 'rgba(15, 23, 42, 0.04)',
                border: '1px solid rgba(15, 23, 42, 0.06)',
                borderRadius: 3,
                p: 1.25,
                minHeight: 420,
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  px: 0.75,
                  pb: 1,
                  mb: 1.25,
                  borderBottom: '1px solid rgba(15, 23, 42, 0.06)',
                }}
              >
                <Typography variant="caption" sx={{ fontWeight: 700, color: col.color }}>
                  {col.label}
                </Typography>
                <Typography variant="caption" className="tabular-nums" color="text.secondary" sx={{ fontWeight: 700 }}>
                  {colItems.length}
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {colItems.map((r: any) => (
                  <motion.div
                    key={r._id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={{ y: -2 }}
                    transition={{ duration: 0.18, ease: LUXURY_EASE }}
                  >
                    <Card
                      sx={{
                        p: 1.6,
                        borderColor: isSelected(r._id) ? 'primary.main' : undefined,
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Checkbox
                            size="small"
                            checked={isSelected(r._id)}
                            onChange={() => toggleOne(r._id)}
                            sx={{ p: 0.2 }}
                            slotProps={{ input: { 'aria-label': `Sélectionner ${r.repairNumber}` } }}
                          />
                          <Typography variant="caption" className="font-mono-tabular" color="text.secondary">
                            {r.repairNumber}
                          </Typography>
                        </Box>
                        <WhatsappButton
                          compact
                          phone={r.clientPhone}
                          message={`Bonjour ${r.clientName}, votre intervention atelier (${r.repairNumber} - ${r.productName}) est actuellement au statut : ${col.label}.`}
                        />
                      </Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {r.clientName}
                      </Typography>
                      <Typography variant="caption" color="primary" sx={{ fontWeight: 600, display: 'block', mt: 0.2 }}>
                        {r.workType} · {r.productName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', my: 0.75 }}>
                        {r.issueDescription}
                      </Typography>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Typography variant="caption" color="text.secondary" className="tabular-nums">
                          {formatDate(r.receivedDate)}
                        </Typography>
                        <Typography variant="caption" className="tabular-nums" sx={{ fontWeight: 700 }}>
                          {formatMoney(r.cost, currency)}
                        </Typography>
                      </Box>
                      <TextField
                        select
                        fullWidth
                        size="small"
                        value={r.status}
                        onChange={(e) => handleMoveStatus(r._id, e.target.value)}
                        sx={{ '& .MuiInputBase-input': { py: 0.6, fontSize: '0.75rem' } }}
                      >
                        {KANBAN_COLS.map((c) => (
                          <MenuItem key={c.key} value={c.key}>
                            {c.label}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Card>
                  </motion.div>
                ))}
              </Box>
            </Box>
          );
        })}
      </Box>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Nouvelle fiche atelier / réparation</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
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
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                required
                label="Produit / Monture concernée"
                value={form.productName}
                onChange={(e) => setForm({ ...form, productName: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                fullWidth
                label="Type de travail"
                value={form.workType}
                onChange={(e) => setForm({ ...form, workType: e.target.value })}
              >
                {WORK_TYPES.map((w) => (
                  <MenuItem key={w} value={w}>{w}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                rows={2}
                required
                label="Description du problème / intervention"
                value={form.issueDescription}
                onChange={(e) => setForm({ ...form, issueDescription: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="number"
                label={`Coût estimé (${currency})`}
                value={form.cost}
                onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="date"
                label="Date estimée"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.estimatedDate}
                onChange={(e) => setForm({ ...form, estimatedDate: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Button component="label" variant="outlined" startIcon={<HiOutlinePhoto size={18} />}>
                Photo avant intervention ({form.beforePhotos.length})
                <input type="file" hidden accept="image/*" onChange={handleUploadBefore} />
              </Button>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialogOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleCreate}>Créer fiche</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
