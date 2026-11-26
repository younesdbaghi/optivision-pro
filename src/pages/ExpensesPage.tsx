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
import { HiOutlinePlus, HiOutlineTrash, HiOutlineReceiptPercent } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import { AnimatedNumber, EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDate, formatMoney } from '../utils/formatters';

export default function ExpensesPage() {
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    category: 'Loyer',
    label: '',
    amount: 0,
    date: new Date().toISOString().slice(0, 10),
    paymentMethod: 'VIREMENT',
  });

  const { data } = useQuery({
    queryKey: ['expenses', activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/expenses')).data,
  });

  const expenses = data?.expenses || [];
  const totalExpenses = expenses.reduce((s: number, e: any) => s + Number(e.amount || 0), 0);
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
  } = useBulkSelection(expenses.map((e: any) => e._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/expenses/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} dépense(s) supprimée(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['expenses'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleCreate = async () => {
    if (!form.label.trim() || Number(form.amount) <= 0) {
      notify('Le libellé et un montant positif sont obligatoires', 'warning');
      return;
    }
    try {
      await api.post('/expenses', form);
      notify('Dépense enregistrée');
      setOpen(false);
      setForm({ ...form, label: '', amount: 0 });
      await queryClient.invalidateQueries({ queryKey: ['expenses'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Trésorerie & Charges"
        title="Dépenses & Charges d'exploitation"
        subtitle={`Total enregistré : ${formatMoney(totalExpenses, currency)}`}
        actions={
          <Button variant="contained" startIcon={<HiOutlinePlus size={18} />} onClick={() => setOpen(true)}>
            Nouvelle dépense
          </Button>
        }
      />

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 6 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Total charges enregistrées</Typography>
            <Typography variant="h5" color="error.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={totalExpenses} formatter={(n) => formatMoney(n, currency)} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Nombre d'écritures</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={expenses.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={expenses.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="dépense(s)"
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
                    slotProps={{ input: { 'aria-label': 'Tout sélectionner les dépenses' } }}
                  />
                </TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Catégorie</TableCell>
                <TableCell>Libellé</TableCell>
                <TableCell>Mode</TableCell>
                <TableCell align="right">Montant</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {expenses.map((e: any) => (
                <TableRow key={e._id} hover selected={isSelected(e._id)}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={isSelected(e._id)}
                      onChange={() => toggleOne(e._id)}
                      slotProps={{ input: { 'aria-label': `Sélectionner ${e.label}` } }}
                    />
                  </TableCell>
                  <TableCell className="tabular-nums">{formatDate(e.date)}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{e.category}</TableCell>
                  <TableCell>{e.label}</TableCell>
                  <TableCell>{e.paymentMethod}</TableCell>
                  <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700,  color: '#DC2626' }}>
                    {formatMoney(e.amount, currency)}
                  </TableCell>
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={async () => {
                        await api.delete(`/expenses/${e._id}`);
                        notify('Dépense supprimée');
                        await queryClient.invalidateQueries({ queryKey: ['expenses'] });
                      }}
                    >
                      <HiOutlineTrash size={16} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
              {expenses.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ py: 3 }}>
                    <EmptyStatePanel
                      icon={<HiOutlineReceiptPercent size={26} />}
                      title="Aucune dépense enregistrée"
                      subtitle="Enregistrez vos loyers, charges atelier, énergie et frais généraux."
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Nouvelle dépense</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                select
                fullWidth
                label="Catégorie"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <MenuItem value="Loyer">Loyer</MenuItem>
                <MenuItem value="Salaires">Salaires</MenuItem>
                <MenuItem value="Énergie & Télécom">Énergie & Télécom</MenuItem>
                <MenuItem value="Marketing">Marketing</MenuItem>
                <MenuItem value="Atelier">Atelier & Consommables</MenuItem>
                <MenuItem value="Entretien">Entretien</MenuItem>
                <MenuItem value="Autres">Autres</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                required
                label="Libellé"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="number"
                label={`Montant (${currency})`}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
              />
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
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleCreate}>Enregistrer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
