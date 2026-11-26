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
  IconButton,
  MenuItem,
  Switch,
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
import { HiOutlinePlus, HiOutlineTrash, HiOutlineSparkles, HiOutlineTag } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { BulkActionToolbar, SelectAllCardBar, useBulkSelection } from '../components/BulkActionToolbar';
import { EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDate } from '../utils/formatters';

export function BrandsPage() {
  const { activeInstanceId } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', country: 'Italie', segment: 'Luxe', description: '' });

  const { data } = useQuery({
    queryKey: ['brands', activeInstanceId],
    queryFn: async () => (await api.get('/brands')).data,
  });

  const brands = data?.brands || [];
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
  } = useBulkSelection(brands.map((b: any) => b._id));

  const handleSave = async () => {
    if (!form.name.trim()) {
      notify('Le nom de la marque est obligatoire', 'warning');
      return;
    }
    try {
      await api.post('/brands', form);
      notify('Marque ajoutée');
      setOpen(false);
      setForm({ name: '', country: 'Italie', segment: 'Luxe', description: '' });
      await queryClient.invalidateQueries({ queryKey: ['brands'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleBulkDeleteBrands = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/brands/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} marque(s) supprimée(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['brands'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Portfolio & Maisons"
        title="Marques & Maisons d'optique"
        subtitle="Référentiel des marques distribuées en magasin."
        actions={
          <Button variant="contained" startIcon={<HiOutlinePlus size={18} />} onClick={() => setOpen(true)}>
            Ajouter une marque
          </Button>
        }
      />

      <SelectAllCardBar
        totalCount={brands.length}
        selectedCount={selectedCount}
        allSelected={allSelected}
        someSelected={someSelected}
        onToggleAll={toggleAll}
        label="Tout sélectionner les marques"
      />

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={brands.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDeleteBrands}
        deleting={bulkDeleting}
        entityLabel="marque(s)"
      />

      <Grid container spacing={2}>
        {brands.map((b: any) => (
          <Grid key={b._id} size={{ xs: 12, sm: 6, md: 3 }}>
            <InteractiveCard
              sx={{
                p: 2.25,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                borderColor: isSelected(b._id) ? 'primary.main' : undefined,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <Checkbox
                  size="small"
                  checked={isSelected(b._id)}
                  onChange={() => toggleOne(b._id)}
                  sx={{ p: 0.25, mt: 0.1 }}
                  slotProps={{ input: { 'aria-label': `Sélectionner ${b.name}` } }}
                />
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{b.name}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                    {b.country} · {b.segment}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 0.75, display: 'block' }}>
                    {b.description}
                  </Typography>
                </Box>
              </Box>
              <IconButton
                size="small"
                color="error"
                onClick={async () => {
                  try {
                    await api.delete(`/brands/${b._id}`);
                    notify('Marque supprimée');
                    await queryClient.invalidateQueries({ queryKey: ['brands'] });
                  } catch (err) {
                    notify(getApiError(err), 'error');
                  }
                }}
              >
                <HiOutlineTrash size={16} />
              </IconButton>
            </InteractiveCard>
          </Grid>
        ))}
        {brands.length === 0 && (
          <Grid size={{ xs: 12 }}>
            <Card>
              <EmptyStatePanel
                icon={<HiOutlineSparkles size={26} />}
                title="Aucune marque référencée"
                subtitle="Ajoutez vos maisons d'optique partenaires pour structurer votre catalogue."
              />
            </Card>
          </Grid>
        )}
      </Grid>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Nouvelle marque</DialogTitle>
        <DialogContent dividers>
          <TextField fullWidth label="Nom" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} sx={{ mb: 2, mt: 0.5 }} />
          <TextField fullWidth label="Pays d'origine" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth label="Segment" value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleSave}>Enregistrer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export function PromotionsPage() {
  const { activeInstanceId } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    code: '',
    discountType: 'PERCENT',
    discountValue: 15,
    category: 'TOUTES',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  });

  const { data } = useQuery({
    queryKey: ['promotions', activeInstanceId],
    queryFn: async () => (await api.get('/promotions')).data,
  });

  const promotions = data?.promotions || [];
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
  } = useBulkSelection(promotions.map((p: any) => p._id));

  const handleSave = async () => {
    if (!form.name.trim()) {
      notify("Le nom de l'offre est obligatoire", 'warning');
      return;
    }
    try {
      await api.post('/promotions', form);
      notify('Promotion créée');
      setOpen(false);
      setForm({
        name: '',
        code: '',
        discountType: 'PERCENT',
        discountValue: 15,
        category: 'TOUTES',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      });
      await queryClient.invalidateQueries({ queryKey: ['promotions'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleBulkDeletePromos = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/promotions/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} promotion(s) supprimée(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['promotions'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Animation Commerciale"
        title="Promotions & Campagnes commerciales"
        subtitle="Offres deuxième paire, remises saisonnières et codes promo caisse."
        actions={
          <Button variant="contained" startIcon={<HiOutlinePlus size={18} />} onClick={() => setOpen(true)}>
            Nouvelle promotion
          </Button>
        }
      />

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={promotions.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDeletePromos}
        deleting={bulkDeleting}
        entityLabel="promotion(s)"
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
                    slotProps={{ input: { 'aria-label': 'Tout sélectionner les promotions' } }}
                  />
                </TableCell>
                <TableCell>Nom de l'offre</TableCell>
                <TableCell>Code</TableCell>
                <TableCell>Remise</TableCell>
                <TableCell>Catégorie</TableCell>
                <TableCell>Période</TableCell>
                <TableCell>Active</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {promotions.map((p: any) => (
                <TableRow key={p._id} hover selected={isSelected(p._id)}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={isSelected(p._id)}
                      onChange={() => toggleOne(p._id)}
                      slotProps={{ input: { 'aria-label': `Sélectionner ${p.name}` } }}
                    />
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{p.name}</TableCell>
                  <TableCell className="font-mono-tabular">{p.code || '—'}</TableCell>
                  <TableCell className="tabular-nums" sx={{ fontWeight: 700 }}>
                    {p.discountType === 'PERCENT' ? `${p.discountValue}%` : `${p.discountValue}`}
                  </TableCell>
                  <TableCell>{p.category}</TableCell>
                  <TableCell className="tabular-nums">
                    {formatDate(p.startDate)} → {formatDate(p.endDate)}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={Boolean(p.isActive)}
                      onChange={async (e) => {
                        try {
                          await api.patch(`/promotions/${p._id}`, { isActive: e.target.checked });
                          await queryClient.invalidateQueries({ queryKey: ['promotions'] });
                        } catch (err) {
                          notify(getApiError(err), 'error');
                        }
                      }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={async () => {
                        try {
                          await api.delete(`/promotions/${p._id}`);
                          notify('Promotion supprimée');
                          await queryClient.invalidateQueries({ queryKey: ['promotions'] });
                        } catch (err) {
                          notify(getApiError(err), 'error');
                        }
                      }}
                    >
                      <HiOutlineTrash size={16} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
              {promotions.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} sx={{ py: 3 }}>
                    <EmptyStatePanel
                      icon={<HiOutlineTag size={26} />}
                      title="Aucune campagne active"
                      subtitle="Créez une remise ou un code promotionnel applicable en caisse POS."
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Nouvelle promotion</DialogTitle>
        <DialogContent dividers>
          <TextField fullWidth label="Nom de l'offre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} sx={{ mb: 2, mt: 0.5 }} />
          <TextField fullWidth label="Code promo" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} sx={{ mb: 2 }} />
          <TextField select fullWidth label="Type" value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} sx={{ mb: 2 }}>
            <MenuItem value="PERCENT">Pourcentage (%)</MenuItem>
            <MenuItem value="FIXED">Montant fixe</MenuItem>
          </TextField>
          <TextField fullWidth type="number" label="Valeur" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} sx={{ mb: 2 }} />
          <TextField fullWidth type="date" label="Fin" slotProps={{ inputLabel: { shrink: true } }} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleSave}>Créer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
