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
  FormControlLabel,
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
import { HiOutlinePlus, HiOutlinePencilSquare, HiOutlineUserGroup } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import { AnimatedNumber, EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDateTime, formatMoney } from '../utils/formatters';

const ROLES = [
  { value: 'OWNER', label: 'Propriétaire' },
  { value: 'ADMIN', label: 'Administrateur' },
  { value: 'STORE_MANAGER', label: 'Responsable de magasin' },
  { value: 'OPTICIAN', label: 'Opticien' },
  { value: 'SALESPERSON', label: 'Vendeur' },
  { value: 'TECHNICIAN', label: 'Technicien atelier' },
  { value: 'ACCOUNTANT', label: 'Comptable' },
];

const MODULE_LABELS = [
  ['dashboard', 'Tableau de bord'],
  ['products', 'Produits'],
  ['inventory', 'Stock'],
  ['sales', 'Ventes & POS'],
  ['orders', 'Commandes'],
  ['clients', 'Clients'],
  ['prescriptions', 'Prescriptions (Sensible)'],
  ['appointments', 'Rendez-vous'],
  ['repairs', 'Atelier'],
  ['purchases', 'Achats'],
  ['cash', 'Caisse'],
  ['invoices', 'Factures'],
  ['reports', 'Rapports'],
  ['employees', 'Employés'],
  ['settings', 'Paramètres'],
] as const;

export default function EmployeesPage() {
  const { activeInstanceId, settings, user } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    username: '',
    phone: '',
    role: 'OPTICIAN',
    password: '',
    permissions: {} as Record<string, boolean>,
  });

  const { data } = useQuery({
    queryKey: ['employees', activeInstanceId],
    queryFn: async () => (await api.get('/employees')).data,
  });

  const employees = data?.employees || [];
  const deletableEmployees = employees.filter(
    (e: any) => e._id !== user?._id && e.role !== 'SUPER_ADMIN'
  );
  const {
    selectedIds,
    selectedCount,
    isSelected,
    toggleOne,
    allSelected,
    someSelected,
    toggleAll,
    clearSelection,
  } = useBulkSelection(deletableEmployees.map((e: any) => e._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/employees/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} collaborateur(s) supprimé(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleOpenCreate = () => {
    setEditing(null);
    setForm({
      fullName: '',
      email: '',
      username: '',
      phone: '',
      role: 'OPTICIAN',
      password: '',
      permissions: {},
    });
    setOpen(true);
  };

  const handleOpenEdit = (emp: any) => {
    setEditing(emp);
    const permObj: Record<string, boolean> = {};
    (emp.effectivePermissions || []).forEach((k: string) => {
      permObj[k] = true;
    });
    setForm({
      fullName: emp.fullName,
      email: emp.email,
      username: emp.username,
      phone: emp.phone || '',
      role: emp.role,
      password: '',
      permissions: permObj,
    });
    setOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editing) {
        await api.put(`/employees/${editing._id}`, form);
        notify('Profil et permissions mis à jour');
      } else {
        await api.post('/employees', form);
        notify('Employé ajouté');
      }
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const activeStaff = employees.filter((e: any) => e.isActive).length;
  const totalTeamSales = employees.reduce((s: number, e: any) => s + Number(e.salesTotal || 0), 0);

  return (
    <Box>
      <PageHeader
        kicker="Équipe & Gouvernance RBAC"
        title="Employés, Rôles & Permissions"
        subtitle="Contrôle d'accès RBAC vérifié côté serveur, gestion des comptes et performance commerciale."
        actions={
          <Button variant="contained" startIcon={<HiOutlinePlus size={18} />} onClick={handleOpenCreate}>
            Nouvel employé
          </Button>
        }
      />

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 4 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Collaborateurs</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={employees.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 4 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Comptes actifs</Typography>
            <Typography variant="h5" color="success.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={activeStaff} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 4 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">CA cumulé équipe</Typography>
            <Typography variant="h5" color="primary" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={totalTeamSales} formatter={(n) => formatMoney(n, currency)} />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={deletableEmployees.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="collaborateur(s)"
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
                    disabled={deletableEmployees.length === 0}
                    slotProps={{ input: { 'aria-label': 'Tout sélectionner les employés' } }}
                  />
                </TableCell>
                <TableCell>Employé</TableCell>
                <TableCell>Identifiant / Email</TableCell>
                <TableCell>Rôle</TableCell>
                <TableCell align="right">Ventes</TableCell>
                <TableCell align="right">CA réalisé</TableCell>
                <TableCell>Dernière connexion</TableCell>
                <TableCell>Actif</TableCell>
                <TableCell align="right">Permissions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {employees.map((emp: any) => {
                const canDelete = emp._id !== user?._id && emp.role !== 'SUPER_ADMIN';
                return (
                  <TableRow key={emp._id} hover selected={isSelected(emp._id)}>
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        disabled={!canDelete}
                        checked={isSelected(emp._id)}
                        onChange={() => toggleOne(emp._id)}
                        slotProps={{ input: { 'aria-label': `Sélectionner ${emp.fullName}` } }}
                      />
                    </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{emp.fullName}</Typography>
                    <Typography variant="caption" color="text.secondary">{emp.phone}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" className="font-mono-tabular" sx={{ fontSize: "0.78rem" }}>
                      {emp.username}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">{emp.email}</Typography>
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{emp.role}</TableCell>
                  <TableCell align="right" className="tabular-nums">{emp.salesCount}</TableCell>
                  <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700 }}>
                    {formatMoney(emp.salesTotal, currency)}
                  </TableCell>
                  <TableCell className="tabular-nums">{formatDateTime(emp.lastLoginAt)}</TableCell>
                  <TableCell>
                    <Switch
                      size="small"
                      checked={Boolean(emp.isActive)}
                      onChange={async (e) => {
                        await api.put(`/employees/${emp._id}`, { isActive: e.target.checked });
                        notify(e.target.checked ? 'Compte activé' : 'Compte désactivé');
                        await queryClient.invalidateQueries({ queryKey: ['employees'] });
                      }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <IconButton size="small" onClick={() => handleOpenEdit(emp)}>
                      <HiOutlinePencilSquare size={16} />
                    </IconButton>
                  </TableCell>
                  </TableRow>
                );
              })}
              {employees.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} sx={{ py: 3 }}>
                    <EmptyStatePanel
                      icon={<HiOutlineUserGroup size={26} />}
                      title="Aucun employé configuré"
                      subtitle="Ajoutez vos opticiens, conseillers de vente et techniciens atelier."
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editing ? `Modifier ${editing.fullName}` : 'Ajouter un employé'}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth required label="Nom complet" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth select label="Rôle" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ROLES.map((r) => (
                  <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth required label="Email" disabled={Boolean(editing)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                type="password"
                label={editing ? 'Nouveau mot de passe (optionnel)' : 'Mot de passe initial'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700,  mt: 1, mb: 0.5 }}>
                Matrice de permissions par module
              </Typography>
              <Grid container spacing={0.5}>
                {MODULE_LABELS.map(([key, lbl]) => (
                  <Grid key={key} size={{ xs: 6, sm: 4 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={Boolean(form.permissions[key])}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              permissions: { ...form.permissions, [key]: e.target.checked },
                            })
                          }
                        />
                      }
                      label={<Typography variant="caption">{lbl}</Typography>}
                    />
                  </Grid>
                ))}
              </Grid>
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
