import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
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
import { useQuery } from '@tanstack/react-query';
import { HiOutlineArrowDownTray, HiOutlineShieldCheck } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { EmptyStatePanel } from '../components/MotionPrimitives';
import { api } from '../services/api';
import { exportToCsv, formatDateTime } from '../utils/formatters';

export default function AuditLogsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', search, statusFilter, actionFilter],
    queryFn: async () =>
      (
        await api.get('/superadmin/audit-logs', {
          params: {
            search,
            status: statusFilter,
            action: actionFilter,
            limit: 250,
          },
        })
      ).data,
  });

  const logs = data?.logs || [];

  const handleExport = () => {
    exportToCsv(
      `audit_logs_${new Date().toISOString().slice(0, 10)}.csv`,
      logs.map((l: any) => ({
        Date: formatDateTime(l.createdAt),
        Acteur: l.actorName,
        Role: l.actorRole,
        Instance: l.instanceName || l.instanceId,
        Action: l.action,
        Ressource: l.resource,
        Statut: l.status,
        IP: l.ipAddress,
        Details: l.details,
      }))
    );
  };

  return (
    <Box>
      <PageHeader
        kicker="Sécurité & Gouvernance"
        title="Traçabilité & Journaux d'accès"
        subtitle="Audit complet en temps réel des connexions, révélations de mots de passe, déblocages et opérations critiques."
        actions={
          <Button
            variant="outlined"
            startIcon={<HiOutlineArrowDownTray size={17} />}
            onClick={handleExport}
            disabled={logs.length === 0}
          >
            Exporter CSV
          </Button>
        }
      />

      <Card sx={{ p: 2, mb: 2.5 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="Rechercher par acteur, IP, action, détails..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: 280, flex: 1 }}
          />
          <TextField
            select
            size="small"
            label="Statut"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="ALL">Tous statuts</MenuItem>
            <MenuItem value="SUCCESS">Succès</MenuItem>
            <MenuItem value="WARNING">Avertissement</MenuItem>
            <MenuItem value="DENIED">Refusé / Bloqué</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="ALL">Toutes actions</MenuItem>
            <MenuItem value="LOGIN_SUCCESS">LOGIN_SUCCESS</MenuItem>
            <MenuItem value="LOGIN_FAILED">LOGIN_FAILED</MenuItem>
            <MenuItem value="PASSWORD_REVEALED">PASSWORD_REVEALED</MenuItem>
            <MenuItem value="INSTANCE_CREATED">INSTANCE_CREATED</MenuItem>
            <MenuItem value="INSTANCE_UNLOCK_OFFICIAL">INSTANCE_UNLOCK_OFFICIAL</MenuItem>
            <MenuItem value="SALE_COMPLETED">SALE_COMPLETED</MenuItem>
            <MenuItem value="PRESCRIPTION_CREATED">PRESCRIPTION_CREATED</MenuItem>
            <MenuItem value="PERMISSION_DENIED">PERMISSION_DENIED</MenuItem>
          </TextField>
        </Box>
      </Card>

      <Card>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Horodatage</TableCell>
                <TableCell>Acteur</TableCell>
                <TableCell>Instance</TableCell>
                <TableCell>Action / Ressource</TableCell>
                <TableCell>Statut</TableCell>
                <TableCell>Adresse IP</TableCell>
                <TableCell>Détails</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!isLoading &&
                logs.map((log: any) => (
                  <TableRow key={log._id} hover>
                    <TableCell className="font-mono-tabular" sx={{ whiteSpace: 'nowrap', fontSize: '0.78rem' }}>
                      {formatDateTime(log.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {log.actorName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {log.actorRole || 'Système'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {log.instanceName || log.instanceId}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" className="font-mono-tabular" sx={{ fontWeight: 600, fontSize: "0.78rem" }}>
                        {log.action}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {log.resource}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography
                        variant="caption"
                        sx={{ fontWeight: 700, 
                          color:
                            log.status === 'SUCCESS'
                              ? '#16A34A'
                              : log.status === 'WARNING'
                              ? '#D97706'
                              : '#DC2626',
                        }}
                      >
                        {log.status}
                      </Typography>
                    </TableCell>
                    <TableCell className="font-mono-tabular" sx={{ fontSize: '0.78rem' }}>
                      {log.ipAddress || '—'}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 320 }}>
                      <Typography variant="caption" color="text.secondary">
                        {log.details}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              {!isLoading && logs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ py: 3 }}>
                    <EmptyStatePanel
                      icon={<HiOutlineShieldCheck size={26} />}
                      title="Aucun événement trouvé"
                      subtitle="Ajustez vos filtres de recherche pour inspecter les journaux d'audit."
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
}
