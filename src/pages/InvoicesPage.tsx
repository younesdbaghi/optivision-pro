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
  Tooltip,
  Typography,
} from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HiOutlinePlus, HiOutlineDocumentArrowDown, HiOutlineArrowPath, HiOutlineDocumentText } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import { AnimatedNumber, EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDate, formatMoney, generateInvoicePdf } from '../utils/formatters';

export default function InvoicesPage() {
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [docTypeFilter, setDocTypeFilter] = useState('ALL');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    docType: 'DEVIS',
    clientId: '',
    itemName: 'Équipement optique complet',
    unitPrice: 2400,
    quantity: 1,
    notes: 'Valable 30 jours',
  });

  const { data } = useQuery({
    queryKey: ['invoices', docTypeFilter, activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/invoices', { params: { docType: docTypeFilter } })).data,
  });

  const { data: clientsData } = useQuery({
    queryKey: ['invoices-clients', activeInstanceId],
    queryFn: async () => (await api.get('/clients')).data,
  });

  const invoices = data?.invoices || [];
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
  } = useBulkSelection(invoices.map((i: any) => i._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/invoices/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} document(s) supprimé(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['invoices'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleCreate = async () => {
    if (!form.clientId || !form.itemName.trim()) {
      notify('Veuillez sélectionner un client et saisir une désignation', 'warning');
      return;
    }
    try {
      await api.post('/invoices', {
        docType: form.docType,
        clientId: form.clientId,
        items: [{ name: form.itemName, quantity: form.quantity, unitPrice: form.unitPrice }],
        notes: form.notes,
      });
      notify(`${form.docType} créé(e)`);
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['invoices'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handlePay = async (inv: any) => {
    try {
      await api.patch(`/invoices/${inv._id}/pay`, {});
      notify('Facture marquée réglée');
      await queryClient.invalidateQueries({ queryKey: ['invoices'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleConvert = async (quoteId: string) => {
    try {
      await api.post(`/invoices/${quoteId}/convert`);
      notify('Devis converti en facture');
      await queryClient.invalidateQueries({ queryKey: ['invoices'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const totalBilled = invoices.filter((i: any) => i.docType === 'FACTURE').reduce((s: number, i: any) => s + Number(i.total || 0), 0);
  const totalPaid = invoices.filter((i: any) => i.docType === 'FACTURE').reduce((s: number, i: any) => s + Number(i.paidAmount || 0), 0);
  const unpaidCount = invoices.filter((i: any) => i.docType === 'FACTURE' && Number(i.paidAmount || 0) < Number(i.total || 0)).length;
  const quotesCount = invoices.filter((i: any) => i.docType === 'DEVIS').length;

  return (
    <Box>
      <PageHeader
        kicker="Facturation & Devis Mutuelle"
        title="Factures, Devis & Avoirs"
        subtitle="Générez vos devis mutuelle, factures PDF et suivez les créances clients."
        actions={
          <Button variant="contained" startIcon={<HiOutlinePlus size={18} />} onClick={() => setOpen(true)}>
            Nouveau Devis / Facture
          </Button>
        }
      />

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Total facturé</Typography>
            <Typography variant="h5" color="primary" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={totalBilled} formatter={(n) => formatMoney(n, currency)} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Encaissé</Typography>
            <Typography variant="h5" color="success.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={totalPaid} formatter={(n) => formatMoney(n, currency)} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Factures en attente</Typography>
            <Typography variant="h5" color="warning.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={unpaidCount} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Devis ouverts</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={quotesCount} />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
        Les documents générés doivent être validés selon les règles fiscales locales applicables à votre entreprise.
      </Alert>

      <Card sx={{ p: 2, mb: 2.5 }}>
        <TextField
          select
          size="small"
          label="Type de document"
          value={docTypeFilter}
          onChange={(e) => setDocTypeFilter(e.target.value)}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="ALL">Tous les documents</MenuItem>
          <MenuItem value="FACTURE">Factures</MenuItem>
          <MenuItem value="DEVIS">Devis</MenuItem>
          <MenuItem value="AVOIR">Avoirs</MenuItem>
        </TextField>
      </Card>

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={invoices.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="document(s)"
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
                    slotProps={{ input: { 'aria-label': 'Tout sélectionner les documents' } }}
                  />
                </TableCell>
                <TableCell>Numéro</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Client</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell align="right">Payé</TableCell>
                <TableCell>Statut</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoices.map((inv: any) => (
                <TableRow key={inv._id} hover selected={isSelected(inv._id)}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={isSelected(inv._id)}
                      onChange={() => toggleOne(inv._id)}
                      slotProps={{ input: { 'aria-label': `Sélectionner ${inv.number}` } }}
                    />
                  </TableCell>
                  <TableCell className="font-mono-tabular" sx={{ fontWeight: 700 }}>{inv.number}</TableCell>
                  <TableCell>{inv.docType}</TableCell>
                  <TableCell className="tabular-nums">{formatDate(inv.issueDate)}</TableCell>
                  <TableCell>{inv.clientName}</TableCell>
                  <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700 }}>
                    {formatMoney(inv.total, currency)}
                  </TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {formatMoney(inv.paidAmount, currency)}
                  </TableCell>
                  <TableCell>
                    <Typography
                      variant="caption"
                      sx={{ fontWeight: 700, 
                        color:
                          inv.status === 'PAYEE' || inv.status === 'ACCEPTE'
                            ? '#16A34A'
                            : inv.status === 'IMPAYEE'
                            ? '#DC2626'
                            : '#D97706',
                      }}
                    >
                      {inv.status}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    {inv.docType === 'DEVIS' && inv.status !== 'ACCEPTE' && (
                      <Tooltip title="Convertir en facture">
                        <IconButton size="small" color="primary" onClick={() => handleConvert(inv._id)}>
                          <HiOutlineArrowPath size={16} />
                        </IconButton>
                      </Tooltip>
                    )}
                    {inv.docType === 'FACTURE' && inv.paidAmount < inv.total && (
                      <Button size="small" onClick={() => handlePay(inv)}>
                        Régler
                      </Button>
                    )}
                    <Tooltip title="Télécharger PDF">
                      <IconButton
                        size="small"
                        onClick={() =>
                          generateInvoicePdf({
                            companyName: settings?.companyName || 'OPTIVISION PRO',
                            address: settings?.address,
                            phone: settings?.phone,
                            currency,
                            number: inv.number,
                            docType: inv.docType,
                            issueDate: inv.issueDate,
                            clientName: inv.clientName,
                            clientPhone: inv.clientPhone,
                            items: inv.items || [],
                            subtotal: inv.subtotal,
                            taxAmount: inv.taxAmount,
                            total: inv.total,
                            paidAmount: inv.paidAmount,
                          })
                        }
                      >
                        <HiOutlineDocumentArrowDown size={17} />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
              {invoices.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} sx={{ py: 3 }}>
                    <EmptyStatePanel
                      icon={<HiOutlineDocumentText size={26} />}
                      title="Aucun document sur ce filtre"
                      subtitle="Créez un devis mutuelle ou une facture pour démarrer la facturation."
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Nouveau document commercial</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                fullWidth
                label="Type"
                value={form.docType}
                onChange={(e) => setForm({ ...form, docType: e.target.value })}
              >
                <MenuItem value="DEVIS">Devis</MenuItem>
                <MenuItem value="FACTURE">Facture</MenuItem>
                <MenuItem value="AVOIR">Avoir</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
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
                    {c.firstName} {c.lastName}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Désignation"
                value={form.itemName}
                onChange={(e) => setForm({ ...form, itemName: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="number"
                label="Quantité"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                type="number"
                label={`Prix unitaire (${currency})`}
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleCreate}>Générer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
