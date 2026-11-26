import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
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
import { HiOutlinePlus, HiOutlinePencilSquare, HiOutlineTrash, HiOutlineEye } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { BulkActionToolbar, SelectAllCardBar, useBulkSelection } from '../components/BulkActionToolbar';
import { EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDate } from '../utils/formatters';

const emptyPresc = {
  clientId: '',
  prescriptionDate: new Date().toISOString().slice(0, 10),
  validityDate: '',
  correctionType: 'Progressifs',
  recommendedLensType: 'Essilor Varilux Comfort Max 1.60',
  notes: '',
  od: { sphere: '-1.25', cylinder: '-0.50', axis: '90°', addition: '+2.00', pupillaryDistance: '31.5', mountingHeight: '19' },
  og: { sphere: '-1.50', cylinder: '-0.25', axis: '85°', addition: '+2.00', pupillaryDistance: '31.0', mountingHeight: '19' },
};

export default function PrescriptionsPage() {
  const { activeInstanceId, activeStoreId } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyPresc);

  const { data } = useQuery({
    queryKey: ['prescriptions', search, activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/prescriptions', { params: { search } })).data,
  });

  const { data: clientsData } = useQuery({
    queryKey: ['prescriptions-clients', activeInstanceId],
    queryFn: async () => (await api.get('/clients')).data,
  });

  const prescriptions = data?.prescriptions || [];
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
  } = useBulkSelection(prescriptions.map((p: any) => p._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/prescriptions/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} prescription(s) supprimée(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleSave = async () => {
    if (!editingId && !form.clientId) {
      notify('Veuillez sélectionner un client', 'warning');
      return;
    }
    try {
      if (editingId) {
        await api.put(`/prescriptions/${editingId}`, form);
        notify('Prescription mise à jour');
      } else {
        await api.post('/prescriptions', form);
        notify('Prescription enregistrée et journalisée');
      }
      setDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Données Cliniques Protégées"
        title="Prescriptions optiques (OD / OG)"
        subtitle="Données de correction visuelle protégées par habilitation stricte et traçabilité d'accès."
        actions={
          <Button
            variant="contained"
            startIcon={<HiOutlinePlus size={18} />}
            onClick={() => {
              setEditingId(null);
              setForm(emptyPresc);
              setDialogOpen(true);
            }}
          >
            Nouvelle prescription
          </Button>
        }
      />

      <Alert severity="info" sx={{ mb: 2.5, borderRadius: 2 }}>
        Protection des données de santé visuelle : l’accès à ce module est restreint au personnel habilité et exclu des statistiques marketing.
      </Alert>

      <Card sx={{ p: 2, mb: 2.5 }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Rechercher par nom de client, type de correction ou verre conseillé..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Card>

      <SelectAllCardBar
        totalCount={prescriptions.length}
        selectedCount={selectedCount}
        allSelected={allSelected}
        someSelected={someSelected}
        onToggleAll={toggleAll}
        label="Tout sélectionner les prescriptions"
      />

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={prescriptions.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="prescription(s)"
      />

      <Grid container spacing={2}>
        {prescriptions.map((p: any) => (
          <Grid key={p._id} size={{ xs: 12, lg: 6 }}>
            <InteractiveCard
              sx={{
                p: 2.25,
                borderColor: isSelected(p._id) ? 'primary.main' : undefined,
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Checkbox
                    size="small"
                    checked={isSelected(p._id)}
                    onChange={() => toggleOne(p._id)}
                    sx={{ p: 0.25, mt: 0.2 }}
                    slotProps={{ input: { 'aria-label': `Sélectionner prescription ${p.clientName}` } }}
                  />
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      {p.clientName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Date : {formatDate(p.prescriptionDate)} · {p.correctionType} · {p.recommendedLensType}
                    </Typography>
                  </Box>
                </Box>
                <Box>
                  <IconButton
                    size="small"
                    onClick={() => {
                      setEditingId(p._id);
                      setForm({ ...emptyPresc, ...p });
                      setDialogOpen(true);
                    }}
                  >
                    <HiOutlinePencilSquare size={16} />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={async () => {
                      await api.delete(`/prescriptions/${p._id}`);
                      notify('Prescription supprimée');
                      await queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
                    }}
                  >
                    <HiOutlineTrash size={16} />
                  </IconButton>
                </Box>
              </Box>

              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Œil</TableCell>
                      <TableCell align="right">Sphère</TableCell>
                      <TableCell align="right">Cylindre</TableCell>
                      <TableCell align="right">Axe</TableCell>
                      <TableCell align="right">Addition</TableCell>
                      <TableCell align="right">Écart Pup.</TableCell>
                      <TableCell align="right">Hauteur</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>OD (Droit)</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.od?.sphere || '0.00'}</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.od?.cylinder || '0.00'}</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.od?.axis || '0°'}</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.od?.addition || '—'}</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.od?.pupillaryDistance || '—'}</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.od?.mountingHeight || '—'}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>OG (Gauche)</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.og?.sphere || '0.00'}</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.og?.cylinder || '0.00'}</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.og?.axis || '0°'}</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.og?.addition || '—'}</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.og?.pupillaryDistance || '—'}</TableCell>
                      <TableCell align="right" className="font-mono-tabular">{p.og?.mountingHeight || '—'}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>

              {p.notes && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.25 }}>
                  Notes : {p.notes}
                </Typography>
              )}
            </InteractiveCard>
          </Grid>
        ))}
        {prescriptions.length === 0 && (
          <Grid size={{ xs: 12 }}>
            <Card>
              <EmptyStatePanel
                icon={<HiOutlineEye size={26} />}
                title="Aucune prescription enregistrée"
                subtitle="Saisissez les paramètres OD/OG pour associer une correction vérifiée au dossier client."
              />
            </Card>
          </Grid>
        )}
      </Grid>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingId ? 'Modifier la prescription' : 'Nouvelle prescription optique'}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                fullWidth
                required
                label="Client"
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                disabled={Boolean(editingId)}
              >
                {clients.map((c: any) => (
                  <MenuItem key={c._id} value={c._id}>
                    {c.firstName} {c.lastName} — {c.phone}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                fullWidth
                type="date"
                label="Date prescription"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.prescriptionDate}
                onChange={(e) => setForm({ ...form, prescriptionDate: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                fullWidth
                type="date"
                label="Validité (opt.)"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.validityDate}
                onChange={(e) => setForm({ ...form, validityDate: e.target.value })}
              />
            </Grid>

            {(['od', 'og'] as const).map((eye) => (
              <Grid key={eye} size={{ xs: 12 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700,  mb: 1 }}>
                  {eye === 'od' ? 'Œil Droit (OD)' : 'Œil Gauche (OG)'}
                </Typography>
                <Grid container spacing={1.5}>
                  {(['sphere', 'cylinder', 'axis', 'addition', 'pupillaryDistance', 'mountingHeight'] as const).map(
                    (field) => (
                      <Grid key={field} size={{ xs: 4, sm: 2 }}>
                        <TextField
                          fullWidth
                          size="small"
                          label={
                            field === 'sphere'
                              ? 'Sphère'
                              : field === 'cylinder'
                              ? 'Cylindre'
                              : field === 'axis'
                              ? 'Axe'
                              : field === 'addition'
                              ? 'Add.'
                              : field === 'pupillaryDistance'
                              ? 'EP (mm)'
                              : 'Haut.'
                          }
                          value={form[eye][field]}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              [eye]: { ...form[eye], [field]: e.target.value },
                            })
                          }
                        />
                      </Grid>
                    )
                  )}
                </Grid>
              </Grid>
            ))}

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                fullWidth
                label="Type de correction"
                value={form.correctionType}
                onChange={(e) => setForm({ ...form, correctionType: e.target.value })}
              >
                <MenuItem value="Unifocaux">Unifocaux</MenuItem>
                <MenuItem value="Progressifs">Progressifs</MenuItem>
                <MenuItem value="Bifocaux">Bifocaux</MenuItem>
                <MenuItem value="Lentilles">Lentilles</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Type de verre conseillé"
                value={form.recommendedLensType}
                onChange={(e) => setForm({ ...form, recommendedLensType: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                rows={2}
                label="Notes professionnelles"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleSave}>Enregistrer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
