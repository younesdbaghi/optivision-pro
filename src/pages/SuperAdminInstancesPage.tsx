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
  InputAdornment,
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
import {
  HiOutlinePlus,
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineLockOpen,
  HiOutlineClipboardDocument,
  HiOutlineArrowRightCircle,
  HiOutlinePauseCircle,
  HiOutlinePlayCircle,
  HiOutlineTrash,
  HiOutlineClock,
} from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import ConfirmDialog from '../components/ConfirmDialog';
import WhatsappButton from '../components/WhatsappButton';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import { AnimatedNumber, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import { formatDate } from '../utils/formatters';

export default function SuperAdminInstancesPage() {
  const { notify } = useI18n();
  const { switchInstance, activeInstanceId } = useAuth();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, string>>({});
  const [unlockTarget, setUnlockTarget] = useState<any>(null);
  const [purgeOnUnlock, setPurgeOnUnlock] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [showCreatePwd, setShowCreatePwd] = useState(false);

  const [form, setForm] = useState({
    companyName: '',
    contactName: '',
    phone: '',
    whatsapp: '',
    email: '',
    city: 'Casablanca',
    address: '',
    mode: 'TEST',
    testDurationDays: 14,
    ownerLogin: '',
    ownerPassword: '',
    includeFullDemo: true,
    notes: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['superadmin-instances'],
    queryFn: async () => (await api.get('/superadmin/instances')).data,
  });

  const instances = data?.instances || [];
  const deletableInstances = instances.filter((i: any) => i.code !== 'INST-FLAGSHIP-01');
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
  } = useBulkSelection(deletableInstances.map((i: any) => i._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/superadmin/instances/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} instance(s) supprimée(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['superadmin-instances'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleToggleReveal = async (instId: string) => {
    if (revealedPasswords[instId]) {
      const next = { ...revealedPasswords };
      delete next[instId];
      setRevealedPasswords(next);
      return;
    }
    try {
      const { data: res } = await api.post(`/superadmin/instances/${instId}/reveal-password`);
      setRevealedPasswords((prev) => ({ ...prev, [instId]: res.password }));
      notify('Mot de passe déchiffré (événement enregistré dans les logs)', 'info');
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleCopyCredentials = async (inst: any) => {
    let pwd = revealedPasswords[inst._id];
    if (!pwd) {
      const { data: res } = await api.post(`/superadmin/instances/${inst._id}/reveal-password`);
      pwd = res.password;
      setRevealedPasswords((prev) => ({ ...prev, [inst._id]: pwd }));
    }
    await navigator.clipboard.writeText(
      `OPTIVISION PRO — ${inst.companyName}\nURL: ${window.location.origin}/login\nIdentifiant: ${inst.ownerLogin}\nMot de passe: ${pwd}`
    );
    notify('Accès copiés dans le presse-papiers');
  };

  const handleCreate = async () => {
    try {
      await api.post('/superadmin/instances', {
        ...form,
        testDurationDays: Number(form.testDurationDays || 14),
      });
      notify(`Instance "${form.companyName}" créée avec succès`);
      setCreateOpen(false);
      setForm({
        companyName: '',
        contactName: '',
        phone: '',
        whatsapp: '',
        email: '',
        city: 'Casablanca',
        address: '',
        mode: 'TEST',
        testDurationDays: 14,
        ownerLogin: '',
        ownerPassword: '',
        includeFullDemo: true,
        notes: '',
      });
      await queryClient.invalidateQueries({ queryKey: ['superadmin-instances'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleUnlockOfficial = async () => {
    if (!unlockTarget) return;
    try {
      await api.post(`/superadmin/instances/${unlockTarget._id}/unlock-official`, {
        purgeDemoData: purgeOnUnlock,
      });
      notify(`L'instance "${unlockTarget.companyName}" est désormais en Licence Officielle.`);
      setUnlockTarget(null);
      setPurgeOnUnlock(false);
      await queryClient.invalidateQueries({ queryKey: ['superadmin-instances'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleToggleStatus = async (inst: any) => {
    const nextStatus = inst.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await api.patch(`/superadmin/instances/${inst._id}`, { status: nextStatus });
      notify(`Statut mis à jour : ${nextStatus}`);
      await queryClient.invalidateQueries({ queryKey: ['superadmin-instances'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleExtend14Days = async (inst: any) => {
    try {
      await api.patch(`/superadmin/instances/${inst._id}`, { extendDays: 14 });
      notify(`Période de test prolongée de +14 jours`);
      await queryClient.invalidateQueries({ queryKey: ['superadmin-instances'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/superadmin/instances/${deleteTarget._id}`);
      notify('Instance supprimée');
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['superadmin-instances'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Console SaaS Multi-Tenants"
        title="Instances & Accès Clients"
        subtitle="Créez des espaces de test isolés, consultez ou masquez les identifiants créés et débloquez les licences Test → Officiel."
        actions={
          <Button
            variant="contained"
            startIcon={<HiOutlinePlus size={18} />}
            onClick={() => setCreateOpen(true)}
          >
            Créer un espace client
          </Button>
        }
      />

      {/* Summary Strip */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <InteractiveCard sx={{ p: 2.25 }}>
            <Typography variant="caption" color="text.secondary">
              Total Instances Provisionnées
            </Typography>
            <Typography variant="h4" className="tabular-nums" sx={{ fontWeight: 700, mt: 0.5 }}>
              <AnimatedNumber value={instances.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <InteractiveCard sx={{ p: 2.25 }}>
            <Typography variant="caption" color="text.secondary">
              Espaces en Mode TEST
            </Typography>
            <Typography variant="h4" color="warning.main" className="tabular-nums" sx={{ fontWeight: 700, mt: 0.5 }}>
              <AnimatedNumber value={instances.filter((i: any) => i.mode === 'TEST').length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <InteractiveCard sx={{ p: 2.25 }}>
            <Typography variant="caption" color="text.secondary">
              Licences OFFICIELLES Actives
            </Typography>
            <Typography variant="h4" color="success.main" className="tabular-nums" sx={{ fontWeight: 700, mt: 0.5 }}>
              <AnimatedNumber value={instances.filter((i: any) => i.mode === 'OFFICIAL' && i.status === 'ACTIVE').length} />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      {/* Bulk Action Toolbar */}
      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={deletableInstances.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="instance(s)"
      />

      {/* Instances Table */}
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
                    disabled={deletableInstances.length === 0}
                    slotProps={{ input: { 'aria-label': 'Tout sélectionner les instances' } }}
                  />
                </TableCell>
                <TableCell>Code / Société</TableCell>
                <TableCell>Contact & Ville</TableCell>
                <TableCell>Identifiant & Mot de passe (Coffre)</TableCell>
                <TableCell>Mode / Échéance</TableCell>
                <TableCell align="right">Données</TableCell>
                <TableCell align="right">Actions & Déblocage</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!isLoading &&
                instances.map((inst: any) => {
                  const revealed = revealedPasswords[inst._id];
                  const isCurrent = activeInstanceId === inst._id;
                  const canDelete = inst.code !== 'INST-FLAGSHIP-01';
                  return (
                    <TableRow key={inst._id} hover selected={isSelected(inst._id)}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          size="small"
                          disabled={!canDelete}
                          checked={isSelected(inst._id)}
                          onChange={() => toggleOne(inst._id)}
                          slotProps={{ input: { 'aria-label': `Sélectionner ${inst.companyName}` } }}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {inst.companyName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" className="font-mono-tabular">
                          {inst.code} · {inst.status}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {inst.contactName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {inst.phone} · {inst.city}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" className="font-mono-tabular" sx={{ fontWeight: 600 }}>
                          {inst.ownerLogin}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25 }}>
                          <Typography
                            variant="caption"
                            className="font-mono-tabular"
                            sx={{ color: revealed ? '#0F172A' : '#64748B', fontWeight: revealed ? 700 : 400 }}
                          >
                            {revealed ? revealed : '••••••••••••'}
                          </Typography>
                          <Tooltip title={revealed ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
                            <IconButton size="small" onClick={() => handleToggleReveal(inst._id)}>
                              {revealed ? <HiOutlineEyeSlash size={15} /> : <HiOutlineEye size={15} />}
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Copier les accès complets">
                            <IconButton size="small" onClick={() => handleCopyCredentials(inst)}>
                              <HiOutlineClipboardDocument size={15} />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography
                          variant="body2"
                          sx={{ fontWeight: 700,  color: inst.mode === 'OFFICIAL' ? '#16A34A' : '#D97706' }}
                        >
                          {inst.mode === 'OFFICIAL' ? 'OFFICIELLE' : 'TEST / DÉMO'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" className="tabular-nums">
                          {inst.mode === 'OFFICIAL'
                            ? `Débloqué le ${formatDate(inst.unlockedAt || inst.createdAt)}`
                            : `Expire le ${formatDate(inst.expiresAt)}`}
                        </Typography>
                      </TableCell>
                      <TableCell align="right" className="tabular-nums">
                        <Typography variant="caption" sx={{ display: "block" }}>
                          {inst.metrics?.productsCount || 0} prod · {inst.metrics?.clientsCount || 0} clients
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {inst.metrics?.salesCount || 0} ventes · {inst.metrics?.usersCount || 0} util.
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                          {inst.mode === 'TEST' && (
                            <>
                              <Button
                                size="small"
                                variant="contained"
                                color="success"
                                startIcon={<HiOutlineLockOpen size={15} />}
                                onClick={() => setUnlockTarget(inst)}
                                sx={{ fontSize: '0.75rem', py: 0.4, px: 1.25 }}
                              >
                                Débloquer Officiel
                              </Button>
                              <Tooltip title="Prolonger de 14 jours">
                                <IconButton size="small" onClick={() => handleExtend14Days(inst)}>
                                  <HiOutlineClock size={17} />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                          <WhatsappButton
                            compact
                            phone={inst.whatsapp || inst.phone}
                            message={`Bonjour ${inst.contactName}, voici vos accès OPTIVISION PRO pour ${inst.companyName} : Identifiant ${inst.ownerLogin}`}
                          />
                          <Tooltip title={isCurrent ? 'Instance active' : 'Basculer dans cet espace'}>
                            <IconButton
                              size="small"
                              color={isCurrent ? 'primary' : 'default'}
                              onClick={async () => {
                                await switchInstance(inst._id);
                                await queryClient.invalidateQueries();
                                notify(`Contexte basculé sur ${inst.companyName}`);
                              }}
                            >
                              <HiOutlineArrowRightCircle size={18} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={inst.status === 'ACTIVE' ? 'Suspendre' : 'Réactiver'}>
                            <IconButton size="small" onClick={() => handleToggleStatus(inst)}>
                              {inst.status === 'ACTIVE' ? (
                                <HiOutlinePauseCircle size={18} color="#D97706" />
                              ) : (
                                <HiOutlinePlayCircle size={18} color="#16A34A" />
                              )}
                            </IconButton>
                          </Tooltip>
                          {inst.code !== 'INST-FLAGSHIP-01' && (
                            <Tooltip title="Supprimer l'instance">
                              <IconButton size="small" color="error" onClick={() => setDeleteTarget(inst)}>
                                <HiOutlineTrash size={17} />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Create Instance Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Créer un nouvel espace client (Test ou Officiel)
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                required
                label="Nom du magasin / société"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                required
                label="Nom du responsable / client"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                required
                label="Téléphone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                label="WhatsApp"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                required
                label="Email client"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                label="Ville"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 8 }}>
              <TextField
                fullWidth
                label="Adresse"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700,  mt: 1 }}>
                Identifiants de connexion client & Licence
              </Typography>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                required
                label="Login / Email de connexion"
                value={form.ownerLogin}
                onChange={(e) => setForm({ ...form, ownerLogin: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                required
                label="Mot de passe initial"
                type={showCreatePwd ? 'text' : 'password'}
                value={form.ownerPassword}
                onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })}
                slotProps={{ input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setShowCreatePwd((s) => !s)}>
                        {showCreatePwd ? <HiOutlineEyeSlash size={17} /> : <HiOutlineEye size={17} />}
                      </IconButton>
                    </InputAdornment>
                  ),
                } }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                fullWidth
                label="Mode d'accès"
                value={form.mode}
                onChange={(e) => setForm({ ...form, mode: e.target.value })}
              >
                <MenuItem value="TEST">Mode TEST (Période d'essai limitée)</MenuItem>
                <MenuItem value="OFFICIAL">Mode OFFICIEL (Licence illimitée)</MenuItem>
              </TextField>
            </Grid>
            {form.mode === 'TEST' && (
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  type="number"
                  label="Durée du test (jours)"
                  value={form.testDurationDays}
                  onChange={(e) => setForm({ ...form, testDurationDays: Number(e.target.value) })}
                />
              </Grid>
            )}
            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={form.includeFullDemo}
                    onChange={(e) => setForm({ ...form, includeFullDemo: e.target.checked })}
                  />
                }
                label="Pré-remplir avec le jeu de données optiques réaliste (54 produits, 22 clients, ventes, commandes)"
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                rows={2}
                label="Notes internes SuperAdmin"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setCreateOpen(false)} color="inherit">
            Annuler
          </Button>
          <Button variant="contained" onClick={handleCreate}>
            Provisionner l'espace
          </Button>
        </DialogActions>
      </Dialog>

      {/* Unlock Test -> Official Dialog */}
      <ConfirmDialog
        open={Boolean(unlockTarget)}
        title="Débloquer Test → Licence Officielle"
        message={`Vous êtes sur le point de passer l'espace "${unlockTarget?.companyName}" en version Officielle illimitée.`}
        confirmLabel="Débloquer Officiel"
        confirmColor="success"
        onClose={() => setUnlockTarget(null)}
        onConfirm={handleUnlockOfficial}
      >
        <FormControlLabel
          sx={{ mt: 2 }}
          control={
            <Checkbox
              checked={purgeOnUnlock}
              onChange={(e) => setPurgeOnUnlock(e.target.checked)}
            />
          }
          label="Purger les ventes/clients de démonstration pour démarrer à zéro (conserver le catalogue et les paramètres)"
        />
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer cette instance client ?"
        message={`Toutes les données de "${deleteTarget?.companyName}" seront définitivement supprimées.`}
        confirmLabel="Supprimer définitivement"
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </Box>
  );
}
