import React, { useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HiOutlinePlus } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { BulkActionToolbar, SelectAllCardBar, useBulkSelection } from '../components/BulkActionToolbar';
import { InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';

export default function StoresPage() {
  const { activeInstanceId, activeStoreId, setActiveStoreId, refreshMe } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    code: '',
    city: '',
    address: '',
    phone: '',
    email: '',
    managerName: '',
  });

  const { data } = useQuery({
    queryKey: ['stores-list', activeInstanceId],
    queryFn: async () => (await api.get('/stores')).data,
  });

  const stores = data?.stores || [];
  const deletableStores = stores.filter((st: any) => !st.isMain);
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
  } = useBulkSelection(deletableStores.map((st: any) => st._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/stores/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} succursale(s) supprimée(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['stores-list'] });
      await refreshMe();
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      notify('Le nom du magasin est obligatoire', 'warning');
      return;
    }
    try {
      await api.post('/stores', form);
      notify('Magasin ajouté');
      setOpen(false);
      setForm({ name: '', code: '', city: '', address: '', phone: '', email: '', managerName: '' });
      await queryClient.invalidateQueries({ queryKey: ['stores-list'] });
      await refreshMe();
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Réseau Multi-Boutiques"
        title="Magasins & Succursales"
        subtitle="Isolation des stocks, caisses et ventes par point de vente avec vue consolidée propriétaire."
        actions={
          <Button variant="contained" startIcon={<HiOutlinePlus size={18} />} onClick={() => setOpen(true)}>
            Ajouter une succursale
          </Button>
        }
      />

      <SelectAllCardBar
        totalCount={deletableStores.length}
        selectedCount={selectedCount}
        allSelected={allSelected}
        someSelected={someSelected}
        onToggleAll={toggleAll}
        label="Tout sélectionner les succursales"
      />

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={deletableStores.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="succursale(s)"
      />

      <Grid container spacing={2.5}>
        {stores.map((st: any) => {
          const isSelectedStore = activeStoreId === st._id;
          return (
            <Grid key={st._id} size={{ xs: 12, md: 6 }}>
              <InteractiveCard
                sx={{
                  p: 2.5,
                  borderColor: isSelected(st._id) ? 'primary.main' : undefined,
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                    {!st.isMain && (
                      <Checkbox
                        size="small"
                        checked={isSelected(st._id)}
                        onChange={() => toggleOne(st._id)}
                        sx={{ p: 0.25, mt: 0.25 }}
                        slotProps={{ input: { 'aria-label': `Sélectionner ${st.name}` } }}
                      />
                    )}
                    <Box>
                      <Typography variant="caption" color="text.secondary" className="font-mono-tabular">
                        {st.code} {st.isMain ? '· Siège Principal' : '· Succursale'}
                      </Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {st.name}
                      </Typography>
                    </Box>
                  </Box>
                  <Button
                    size="small"
                    variant={isSelectedStore ? 'contained' : 'outlined'}
                    onClick={() => {
                      setActiveStoreId(isSelectedStore ? 'ALL' : st._id);
                      void queryClient.invalidateQueries();
                    }}
                  >
                    {isSelectedStore ? 'Vue active (Réinitialiser)' : 'Filtrer sur ce magasin'}
                  </Button>
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {st.address}, {st.city}
                </Typography>
                <Typography variant="body2" color="text.secondary" className="tabular-nums" sx={{ mt: 0.5 }}>
                  Tél : {st.phone} · Email : {st.email}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block",  mt: 1 }}>
                  Responsable : <strong>{st.managerName || '—'}</strong>
                </Typography>
              </InteractiveCard>
            </Grid>
          );
        })}
      </Grid>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Nouveau magasin / succursale</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 8 }}>
              <TextField fullWidth required label="Nom du magasin" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 4 }}>
              <TextField fullWidth label="Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField fullWidth label="Ville" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField fullWidth label="Responsable" value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField fullWidth label="Téléphone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField fullWidth label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField fullWidth label="Adresse" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleSave}>Créer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
