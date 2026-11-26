import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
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
import { HiOutlinePlus, HiOutlineLockClosed, HiOutlineLockOpen } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { AnimatedNumber, InteractiveCard } from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { formatDateTime, formatMoney } from '../utils/formatters';

export default function CashRegisterPage() {
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [openModal, setOpenModal] = useState(false);
  const [openingBalance, setOpeningBalance] = useState(2000);
  const [movModal, setMovModal] = useState(false);
  const [movType, setMovType] = useState<'ENTREE' | 'SORTIE'>('ENTREE');
  const [movAmount, setMovAmount] = useState(100);
  const [movLabel, setMovLabel] = useState('');

  const { data } = useQuery({
    queryKey: ['cash-sessions', activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/cash-sessions')).data,
  });

  const sessions = data?.sessions || [];
  const activeSession = sessions.find((s: any) => s.status === 'OUVERTE');

  const handleOpenSession = async () => {
    try {
      await api.post('/cash-sessions/open', { openingBalance });
      notify('Caisse ouverte');
      setOpenModal(false);
      await queryClient.invalidateQueries({ queryKey: ['cash-sessions'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleAddMovement = async () => {
    if (!activeSession) return;
    if (Number(movAmount) <= 0) {
      notify('Le montant doit être strictement positif', 'warning');
      return;
    }
    try {
      await api.post(`/cash-sessions/${activeSession._id}/movement`, {
        type: movType,
        amount: movAmount,
        label: movLabel,
      });
      notify('Mouvement de caisse enregistré');
      setMovModal(false);
      setMovLabel('');
      await queryClient.invalidateQueries({ queryKey: ['cash-sessions'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleCloseSession = async () => {
    if (!activeSession) return;
    try {
      await api.post(`/cash-sessions/${activeSession._id}/close`, {
        closingBalance: activeSession.expectedBalance,
      });
      notify('Caisse clôturée (Bilan Z généré)');
      await queryClient.invalidateQueries({ queryKey: ['cash-sessions'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Trésorerie Boutique"
        title="Gestion de caisse & Bilan journalier"
        subtitle="Ouverture de fond, entrées/sorties d'espèces et clôture de caisse Z."
        actions={
          activeSession ? (
            <>
              <Button variant="outlined" startIcon={<HiOutlinePlus size={17} />} onClick={() => setMovModal(true)}>
                Entrée / Sortie
              </Button>
              <Button variant="contained" color="warning" startIcon={<HiOutlineLockClosed size={17} />} onClick={handleCloseSession}>
                Clôturer la caisse
              </Button>
            </>
          ) : (
            <Button variant="contained" startIcon={<HiOutlineLockOpen size={17} />} onClick={() => setOpenModal(true)}>
              Ouvrir la caisse
            </Button>
          )
        }
      />

      {activeSession && (
        <Grid container spacing={2.25} sx={{ mb: 3 }}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Card
              sx={{
                p: 2.75,
                height: '100%',
                color: '#FFFFFF',
                background: 'linear-gradient(155deg, #070B19 0%, #0F172A 100%)',
                border: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                Solde théorique en caisse
              </Typography>
              <Typography variant="h3" sx={{ fontWeight: 700, color: '#38BDF8', mt: 0.75 }}>
                <AnimatedNumber
                  value={activeSession.expectedBalance || 0}
                  formatter={(n) => `${n.toLocaleString('fr-FR')} ${currency}`}
                />
              </Typography>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3.5 }}>
            <InteractiveCard sx={{ p: 2.5 }}>
              <Typography variant="caption" color="text.secondary">Fond de caisse initial</Typography>
              <Typography variant="h5" className="tabular-nums" sx={{ fontWeight: 700, mt: 0.75 }}>
                <AnimatedNumber
                  value={activeSession.openingBalance || 0}
                  formatter={(n) => `${n.toLocaleString('fr-FR')} ${currency}`}
                />
              </Typography>
            </InteractiveCard>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3.5 }}>
            <InteractiveCard sx={{ p: 2.5 }}>
              <Typography variant="caption" color="text.secondary">Session ouverte par</Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 0.75 }}>
                {activeSession.openedBy}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatDateTime(activeSession.openedAt)}
              </Typography>
            </InteractiveCard>
          </Grid>
        </Grid>
      )}

      {activeSession && (
        <Card sx={{ mb: 3 }}>
          <Box sx={{ p: 2, borderBottom: '1px solid rgba(15,23,42,0.08)' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Mouvements de la session en cours
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Heure</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Libellé</TableCell>
                  <TableCell>Opérateur</TableCell>
                  <TableCell align="right">Montant</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(activeSession.transactions || []).map((tx: any, i: number) => (
                  <TableRow key={i} hover>
                    <TableCell className="tabular-nums">{formatDateTime(tx.date)}</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>{tx.type}</TableCell>
                    <TableCell>{tx.label}</TableCell>
                    <TableCell>{tx.actor}</TableCell>
                    <TableCell
                      align="right"
                      className="tabular-nums"
                      sx={{ fontWeight: 700, color: tx.type === 'ENTREE' ? '#16A34A' : '#DC2626' }}
                    >
                      {tx.type === 'ENTREE' ? '+' : '-'}{formatMoney(tx.amount, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      <Card>
        <Box sx={{ p: 2, borderBottom: '1px solid rgba(15,23,42,0.08)' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Historique des sessions de caisse
          </Typography>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Ouverture</TableCell>
                <TableCell>Clôture</TableCell>
                <TableCell>Responsable</TableCell>
                <TableCell align="right">Fond initial</TableCell>
                <TableCell align="right">Solde final</TableCell>
                <TableCell>Statut</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sessions.map((s: any) => (
                <TableRow key={s._id} hover>
                  <TableCell className="tabular-nums">{formatDateTime(s.openedAt)}</TableCell>
                  <TableCell className="tabular-nums">{s.closedAt ? formatDateTime(s.closedAt) : '—'}</TableCell>
                  <TableCell>{s.openedBy}</TableCell>
                  <TableCell align="right" className="tabular-nums">{formatMoney(s.openingBalance, currency)}</TableCell>
                  <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700 }}>
                    {formatMoney(s.closingBalance ?? s.expectedBalance, currency)}
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: s.status === 'OUVERTE' ? '#16A34A' : '#64748B' }}>
                      {s.status}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={openModal} onClose={() => setOpenModal(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Ouvrir une session de caisse</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            type="number"
            label={`Fond de caisse initial (${currency})`}
            value={openingBalance}
            onChange={(e) => setOpeningBalance(Number(e.target.value))}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenModal(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleOpenSession}>Ouvrir la caisse</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={movModal} onClose={() => setMovModal(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Nouveau mouvement de caisse</DialogTitle>
        <DialogContent>
          <TextField
            select
            fullWidth
            label="Type"
            value={movType}
            onChange={(e) => setMovType(e.target.value as 'ENTREE' | 'SORTIE')}
            sx={{ mt: 1, mb: 2 }}
          >
            <MenuItem value="ENTREE">Entrée d'espèces</MenuItem>
            <MenuItem value="SORTIE">Sortie / Remise banque</MenuItem>
          </TextField>
          <TextField
            fullWidth
            type="number"
            label={`Montant (${currency})`}
            value={movAmount}
            onChange={(e) => setMovAmount(Number(e.target.value))}
            sx={{ mb: 2 }}
          />
          <TextField
            fullWidth
            label="Libellé / Motif"
            value={movLabel}
            onChange={(e) => setMovLabel(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMovModal(false)} color="inherit">Annuler</Button>
          <Button variant="contained" onClick={handleAddMovement}>Enregistrer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
