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
import { HiOutlinePlus, HiOutlineCalendarDays } from 'react-icons/hi2';
import { motion } from 'motion/react';
import PageHeader from '../components/PageHeader';
import WhatsappButton from '../components/WhatsappButton';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import { AnimatedNumber, EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDate, interpolateTemplate } from '../utils/formatters';

const APT_TYPES = [
  'Essayage',
  'Retrait de lunettes',
  'Réglage',
  'Réparation',
  'Consultation commerciale',
  'Examen visuel (si proposé)',
  'Autre',
];

export default function AppointmentsPage() {
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('week');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({
    clientId: '',
    date: new Date().toISOString().slice(0, 10),
    time: '10:30',
    durationMinutes: 30,
    type: 'Essayage',
    notes: '',
  });

  const { data } = useQuery({
    queryKey: ['appointments', activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/appointments')).data,
  });

  const { data: clientsData } = useQuery({
    queryKey: ['apt-clients', activeInstanceId],
    queryFn: async () => (await api.get('/clients')).data,
  });

  const appointments = data?.appointments || [];
  const clients = clientsData?.clients || [];

  const filtered = appointments.filter((a: any) => {
    if (viewMode === 'day') return a.date === selectedDate;
    if (viewMode === 'week') {
      const ref = new Date(selectedDate);
      const d = new Date(a.date);
      const diff = (d.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24);
      return diff >= -1 && diff <= 7;
    }
    return String(a.date).slice(0, 7) === selectedDate.slice(0, 7);
  });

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
  } = useBulkSelection(filtered.map((a: any) => a._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/appointments/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} rendez-vous supprimé(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['appointments'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleCreate = async () => {
    if (!form.clientId) {
      notify('Veuillez sélectionner un client', 'warning');
      return;
    }
    try {
      await api.post('/appointments', form);
      notify('Rendez-vous planifié');
      setDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['appointments'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await api.put(`/appointments/${id}`, { status });
      notify('Statut du rendez-vous mis à jour');
      await queryClient.invalidateQueries({ queryKey: ['appointments'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const confirmedCount = appointments.filter((a: any) => a.status === 'CONFIRME').length;
  const plannedCount = appointments.filter((a: any) => a.status === 'PLANIFIE').length;

  return (
    <Box>
      <PageHeader
        kicker="Agenda & Rappels Boutique"
        title="Calendrier des rendez-vous"
        subtitle="Planification boutique et rappels WhatsApp (outil d'organisation magasin, non destiné au diagnostic médical)."
        actions={
          <Button
            variant="contained"
            startIcon={<HiOutlinePlus size={18} />}
            onClick={() => setDialogOpen(true)}
          >
            Nouveau rendez-vous
          </Button>
        }
      />

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 4 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Total agenda</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={appointments.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 4 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">À confirmer</Typography>
            <Typography variant="h5" color="warning.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={plannedCount} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 4 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Confirmés</Typography>
            <Typography variant="h5" color="success.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={confirmedCount} />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      <Card sx={{ p: 1.5, mb: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', bgcolor: '#F1F5F9', p: 0.5, borderRadius: 2.5, gap: 0.5 }}>
          {(
            [
              ['day', 'Jour'],
              ['week', 'Semaine'],
              ['month', 'Mois'],
            ] as const
          ).map(([k, lbl]) => {
            const active = viewMode === k;
            return (
              <Box key={k} sx={{ position: 'relative' }}>
                {active && (
                  <motion.div
                    layoutId="apt-view-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 8,
                      background: '#FFFFFF',
                      boxShadow: '0 1px 3px rgba(15,23,42,0.1)',
                    }}
                  />
                )}
                <Button
                  size="small"
                  onClick={() => setViewMode(k)}
                  sx={{
                    position: 'relative',
                    zIndex: 1,
                    color: active ? '#0F172A' : '#64748B',
                    fontWeight: active ? 700 : 500,
                    bgcolor: 'transparent',
                    '&:hover': { bgcolor: 'transparent' },
                  }}
                >
                  {lbl}
                </Button>
              </Box>
            );
          })}
        </Box>
        <TextField
          type="date"
          size="small"
          label="Date de référence"
          slotProps={{ inputLabel: { shrink: true } }}
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
        />
      </Card>

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={filtered.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="rendez-vous"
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
                    slotProps={{ input: { 'aria-label': 'Tout sélectionner les rendez-vous' } }}
                  />
                </TableCell>
                <TableCell>Date & Heure</TableCell>
                <TableCell>Client</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Conseiller</TableCell>
                <TableCell>Statut</TableCell>
                <TableCell align="right">Confirmation WhatsApp</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((a: any) => {
                const msg = interpolateTemplate(
                  settings?.whatsappTemplates?.appointmentReminder ||
                    'Bonjour {client}, rappel de votre rendez-vous ({type}) le {date} à {time} chez {store}.',
                  {
                    client: a.clientName,
                    type: a.type,
                    date: formatDate(a.date),
                    time: a.time,
                    store: settings?.companyName || 'OPTIVISION PRO',
                  }
                );
                return (
                  <TableRow key={a._id} hover selected={isSelected(a._id)}>
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={isSelected(a._id)}
                        onChange={() => toggleOne(a._id)}
                        slotProps={{ input: { 'aria-label': `Sélectionner RDV ${a.clientName}` } }}
                      />
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {formatDate(a.date)} · {a.time}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Durée : {a.durationMinutes} min
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{a.clientName}</Typography>
                      <Typography variant="caption" color="text.secondary" className="tabular-nums">
                        {a.phone}
                      </Typography>
                    </TableCell>
                    <TableCell>{a.type}</TableCell>
                    <TableCell>{a.employeeName}</TableCell>
                    <TableCell>
                      <TextField
                        select
                        size="small"
                        value={a.status}
                        onChange={(e) => handleStatusChange(a._id, e.target.value)}
                        sx={{ minWidth: 135 }}
                      >
                        <MenuItem value="PLANIFIE">Planifié</MenuItem>
                        <MenuItem value="CONFIRME">Confirmé</MenuItem>
                        <MenuItem value="TERMINE">Terminé</MenuItem>
                        <MenuItem value="ABSENT">Absent</MenuItem>
                        <MenuItem value="ANNULE">Annulé</MenuItem>
                      </TextField>
                    </TableCell>
                    <TableCell align="right">
                      <WhatsappButton phone={a.phone} message={msg} label="Rappeler" />
                    </TableCell>
                  </TableRow>
                );
              })}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ py: 3 }}>
                    <EmptyStatePanel
                      icon={<HiOutlineCalendarDays size={26} />}
                      title="Aucun rendez-vous sur cette plage"
                      subtitle="Changez la fenêtre Jour / Semaine / Mois ou planifiez un nouveau créneau."
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Planifier un rendez-vous</DialogTitle>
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
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="date"
                label="Date"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="time"
                label="Heure"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 8 }}>
              <TextField
                select
                fullWidth
                label="Motif"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                {APT_TYPES.map((t) => (
                  <MenuItem key={t} value={t}>{t}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 4 }}>
              <TextField
                fullWidth
                type="number"
                label="Durée (min)"
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                rows={2}
                label="Notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleCreate}>Planifier</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
