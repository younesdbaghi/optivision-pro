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
import { HiOutlinePlus, HiOutlineTrash, HiOutlinePencilSquare, HiOutlineTruck } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import WhatsappButton from '../components/WhatsappButton';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import { AnimatedNumber, EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatMoney } from '../utils/formatters';

export default function SuppliersPage() {
  const { activeInstanceId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    company: '',
    contactName: '',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
    taxId: '',
    paymentTerms: '30 jours',
    notes: '',
  });

  const { data } = useQuery({
    queryKey: ['suppliers', activeInstanceId],
    queryFn: async () => (await api.get('/suppliers')).data,
  });

  const suppliers = data?.suppliers || [];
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
  } = useBulkSelection(suppliers.map((s: any) => s._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/suppliers/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} fournisseur(s) supprimé(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const [editingId, setEditingId] = useState<string | null>(null);
  const totalBalanceDue = suppliers.reduce((s: number, sup: any) => s + Number(sup.balanceDue || 0), 0);

  const handleSave = async () => {
    if (!form.company.trim() || !form.phone.trim()) {
      notify('Le nom de société et le téléphone sont obligatoires', 'warning');
      return;
    }
    try {
      if (editingId) {
        await api.put(`/suppliers/${editingId}`, form);
        notify('Fournisseur mis à jour');
      } else {
        await api.post('/suppliers', form);
        notify('Fournisseur ajouté');
      }
      setOpen(false);
      setEditingId(null);
      await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Approvisionnement & Laboratoires"
        title="Fournisseurs & Laboratoires optiques"
        subtitle="Répertoire des distributeurs de montures, laboratoires verriers et soldes dus."
        actions={
          <Button
            variant="contained"
            startIcon={<HiOutlinePlus size={18} />}
            onClick={() => {
              setEditingId(null);
              setForm({
                company: '',
                contactName: '',
                phone: '',
                whatsapp: '',
                email: '',
                address: '',
                taxId: '',
                paymentTerms: '30 jours',
                notes: '',
              });
              setOpen(true);
            }}
          >
            Nouveau fournisseur
          </Button>
        }
      />

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 6 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Fournisseurs & Laboratoires</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={suppliers.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Solde fournisseur dû</Typography>
            <Typography variant="h5" color={totalBalanceDue > 0 ? 'warning.main' : 'success.main'} sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={totalBalanceDue} formatter={(n) => formatMoney(n, currency)} />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={suppliers.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="fournisseur(s)"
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
                    slotProps={{ input: { 'aria-label': 'Tout sélectionner les fournisseurs' } }}
                  />
                </TableCell>
                <TableCell>Société / Contact</TableCell>
                <TableCell>Téléphone / Email</TableCell>
                <TableCell>Identifiant fiscal</TableCell>
                <TableCell>Conditions</TableCell>
                <TableCell align="right">Montant dû</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {suppliers.map((s: any) => (
                <TableRow key={s._id} hover selected={isSelected(s._id)}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={isSelected(s._id)}
                      onChange={() => toggleOne(s._id)}
                      slotProps={{ input: { 'aria-label': `Sélectionner ${s.company}` } }}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.company}</Typography>
                    <Typography variant="caption" color="text.secondary">{s.contactName}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" className="tabular-nums">{s.phone}</Typography>
                    <Typography variant="caption" color="text.secondary">{s.email}</Typography>
                  </TableCell>
                  <TableCell className="font-mono-tabular">{s.taxId || '—'}</TableCell>
                  <TableCell>{s.paymentTerms}</TableCell>
                  <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700, color: s.balanceDue > 0 ? '#D97706' : '#16A34A' }}>
                    {formatMoney(s.balanceDue, currency)}
                  </TableCell>
                  <TableCell align="right">
                    <WhatsappButton
                      compact
                      phone={s.whatsapp || s.phone}
                      message={`Bonjour ${s.contactName || s.company}, commande réassort optique depuis ${settings?.companyName || 'OPTIVISION PRO'}.`}
                    />
                    <IconButton
                      size="small"
                      onClick={() => {
                        setEditingId(s._id);
                        setForm({
                          company: s.company || '',
                          contactName: s.contactName || '',
                          phone: s.phone || '',
                          whatsapp: s.whatsapp || '',
                          email: s.email || '',
                          address: s.address || '',
                          taxId: s.taxId || '',
                          paymentTerms: s.paymentTerms || '30 jours',
                          notes: s.notes || '',
                        });
                        setOpen(true);
                      }}
                    >
                      <HiOutlinePencilSquare size={16} />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={async () => {
                        await api.delete(`/suppliers/${s._id}`);
                        notify('Fournisseur supprimé');
                        await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
                      }}
                    >
                      <HiOutlineTrash size={16} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
              {suppliers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ py: 3 }}>
                    <EmptyStatePanel
                      icon={<HiOutlineTruck size={26} />}
                      title="Aucun fournisseur enregistré"
                      subtitle="Ajoutez vos distributeurs de montures et laboratoires verriers."
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingId ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth required label="Société" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth label="Nom du contact" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth required label="Téléphone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth label="Identifiant fiscal (ICE)" value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth label="Conditions de paiement" value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField fullWidth label="Adresse" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleSave}>Enregistrer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
