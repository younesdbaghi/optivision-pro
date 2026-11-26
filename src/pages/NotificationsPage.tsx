import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  Checkbox,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HiOutlineBell } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { BulkActionToolbar, SelectAllCardBar, useBulkSelection } from '../components/BulkActionToolbar';
import { EmptyStatePanel, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDateTime } from '../utils/formatters';

export default function NotificationsPage() {
  const { activeInstanceId } = useAuth();
  const { notify } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState('ALL');
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const { data } = useQuery({
    queryKey: ['notifications-page', category, activeInstanceId],
    queryFn: async () => (await api.get('/notifications', { params: { category } })).data,
  });

  const notifications = data?.notifications || [];
  const {
    selectedIds,
    selectedCount,
    isSelected,
    toggleOne,
    allSelected,
    someSelected,
    toggleAll,
    clearSelection,
  } = useBulkSelection(notifications.map((n: any) => n._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/notifications/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} notification(s) supprimée(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
      await queryClient.invalidateQueries({ queryKey: ['notifications-bell'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    await queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
    await queryClient.invalidateQueries({ queryKey: ['notifications-bell'] });
  };

  const handleMarkAll = async () => {
    await api.post('/notifications/read-all');
    await queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
    await queryClient.invalidateQueries({ queryKey: ['notifications-bell'] });
  };

  return (
    <Box>
      <PageHeader
        kicker="Alertes & Veille Opérationnelle"
        title="Centre de notifications"
        subtitle="Alertes stock, commandes prêtes, rendez-vous, factures impayées et sécurité."
        actions={
          <Button variant="outlined" onClick={handleMarkAll}>
            Tout marquer comme lu
          </Button>
        }
      />

      <Card sx={{ p: 2, mb: 2.5 }}>
        <TextField
          select
          size="small"
          label="Filtrer par catégorie"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="ALL">Toutes catégories</MenuItem>
          <MenuItem value="STOCK">Stock & Ruptures</MenuItem>
          <MenuItem value="COMMANDE">Commandes</MenuItem>
          <MenuItem value="RDV">Rendez-vous</MenuItem>
          <MenuItem value="FACTURE">Factures</MenuItem>
          <MenuItem value="ATELIER">Atelier</MenuItem>
          <MenuItem value="SECURITE">Sécurité & Licence</MenuItem>
        </TextField>
      </Card>

      <SelectAllCardBar
        totalCount={notifications.length}
        selectedCount={selectedCount}
        allSelected={allSelected}
        someSelected={someSelected}
        onToggleAll={toggleAll}
        label="Tout sélectionner les notifications"
      />

      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={notifications.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="notification(s)"
      />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        {notifications.map((n: any) => (
          <InteractiveCard
            key={n._id}
            sx={{
              p: 2,
              bgcolor: n.isRead ? '#FFFFFF' : '#F8FAFF',
              borderColor: isSelected(n._id) ? 'primary.main' : undefined,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
              <Checkbox
                size="small"
                checked={isSelected(n._id)}
                onChange={() => toggleOne(n._id)}
                sx={{ p: 0.25, mt: 0.25 }}
                slotProps={{ input: { 'aria-label': `Sélectionner ${n.title}` } }}
              />
              <Box>
                <Typography variant="caption" color="text.secondary" className="tabular-nums">
                  {n.category} · {n.severity} · {formatDateTime(n.createdAt)}
                </Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {n.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {n.message}
                </Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 1, flexShrink: 0 }}>
              {n.link && (
                <Button size="small" variant="outlined" onClick={() => navigate(n.link)}>
                  Ouvrir
                </Button>
              )}
              {!n.isRead && (
                <Button size="small" onClick={() => handleMarkRead(n._id)}>
                  Marquer lu
                </Button>
              )}
            </Box>
          </InteractiveCard>
        ))}
        {notifications.length === 0 && (
          <Card>
            <EmptyStatePanel
              icon={<HiOutlineBell size={26} />}
              title="Aucune notification"
              subtitle="Toutes les alertes de votre magasin sont à jour."
            />
          </Card>
        )}
      </Box>
    </Box>
  );
}
