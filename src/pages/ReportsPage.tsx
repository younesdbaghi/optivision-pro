import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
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
import { useQuery } from '@tanstack/react-query';
import { HiOutlineArrowDownTray } from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import { AnimatedNumber, InteractiveCard } from '../components/MotionPrimitives';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { exportToCsv, exportToExcel, formatMoney, generateReportPdf } from '../utils/formatters';

export default function ReportsPage() {
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const currency = settings?.currency || 'MAD';
  const [period, setPeriod] = useState('month');

  const { data } = useQuery({
    queryKey: ['reports', period, activeInstanceId, activeStoreId],
    queryFn: async () => (await api.get('/reports', { params: { period } })).data,
  });

  const summary = data?.summary || {};
  const marginByCat = data?.marginByCategory || [];
  const bestSellers = data?.bestSellers || [];
  const dormantStock = data?.dormantStock || [];
  const loyalClients = data?.loyalClients || [];
  const storePerformance = data?.storePerformance || [];

  const handleExportPdf = () => {
    generateReportPdf(
      'Rapport Financier & Marges',
      ['Catégorie', 'CA', 'Coût achat', 'Marge brute'],
      marginByCat.map((m: any) => [
        m.category,
        formatMoney(m.revenue, currency),
        formatMoney(m.cost, currency),
        formatMoney(m.margin, currency),
      ])
    );
  };

  return (
    <Box>
      <PageHeader
        kicker="Business Intelligence & Marges"
        title="Rapports & Analyses avancées"
        subtitle="Marges par catégorie, valorisation du stock, produits dormants, performance par succursale et exports."
        actions={
          <>
            <TextField
              select
              size="small"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              sx={{ minWidth: 150 }}
            >
              <MenuItem value="today">Aujourd'hui</MenuItem>
              <MenuItem value="week">Cette semaine</MenuItem>
              <MenuItem value="month">Ce mois</MenuItem>
              <MenuItem value="year">Cette année</MenuItem>
            </TextField>
            <Button
              size="small"
              variant="outlined"
              startIcon={<HiOutlineArrowDownTray size={16} />}
              onClick={() => exportToCsv('rapport_marges.csv', marginByCat)}
            >
              CSV
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<HiOutlineArrowDownTray size={16} />}
              onClick={() => exportToExcel('rapport_optivision.xlsx', 'Marges', marginByCat)}
            >
              Excel
            </Button>
            <Button size="small" variant="contained" startIcon={<HiOutlineArrowDownTray size={16} />} onClick={handleExportPdf}>
              PDF
            </Button>
          </>
        }
      />

      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          { label: 'Chiffre d’affaires', val: Number(summary.revenue || 0), color: 'primary.main' },
          { label: 'Marge brute', val: Number(summary.grossMargin || 0), color: 'success.main' },
          { label: 'Dépenses période', val: Number(summary.expenses || 0), color: 'error.main' },
          { label: 'Bénéfice net estimé', val: Number(summary.netEstimatedProfit || 0), color: 'success.main' },
          { label: 'Valeur stock (achat)', val: Number(summary.stockValuationPurchase || 0), color: 'text.primary' },
          { label: 'Valeur stock (vente)', val: Number(summary.stockValuationRetail || 0), color: 'primary.main' },
        ].map((item) => (
          <Grid key={item.label} size={{ xs: 6, sm: 4, md: 2 }}>
            <InteractiveCard sx={{ p: 2 }}>
              <Typography variant="caption" color="text.secondary">{item.label}</Typography>
              <Typography variant="subtitle1" color={item.color} className="tabular-nums" sx={{ fontWeight: 700, mt: 0.5 }}>
                <AnimatedNumber value={item.val} formatter={(n) => formatMoney(n, currency)} />
              </Typography>
            </InteractiveCard>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700,  mb: 1.5 }}>
              Marge par catégorie
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Catégorie</TableCell>
                    <TableCell align="right">CA</TableCell>
                    <TableCell align="right">Coût</TableCell>
                    <TableCell align="right">Marge</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {marginByCat.map((m: any) => (
                    <TableRow key={m.category}>
                      <TableCell sx={{ fontWeight: 600 }}>{m.category}</TableCell>
                      <TableCell align="right" className="tabular-nums">{formatMoney(m.revenue, currency)}</TableCell>
                      <TableCell align="right" className="tabular-nums">{formatMoney(m.cost, currency)}</TableCell>
                      <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700, color: '#16A34A' }}>
                        {formatMoney(m.margin, currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700,  mb: 1.5 }}>
              Performance par magasin
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Magasin</TableCell>
                    <TableCell align="right">Ventes</TableCell>
                    <TableCell align="right">Chiffre d'affaires</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {storePerformance.map((st: any) => (
                    <TableRow key={st.storeName}>
                      <TableCell sx={{ fontWeight: 600 }}>{st.storeName}</TableCell>
                      <TableCell align="right" className="tabular-nums">{st.salesCount}</TableCell>
                      <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700 }}>
                        {formatMoney(st.revenue, currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700,  mb: 1.5 }}>
              Top produits vendus
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Produit</TableCell>
                    <TableCell align="right">Qté</TableCell>
                    <TableCell align="right">CA</TableCell>
                    <TableCell align="right">Marge</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {bestSellers.map((p: any) => (
                    <TableRow key={p.sku + p.name}>
                      <TableCell>{p.name}</TableCell>
                      <TableCell align="right" className="tabular-nums">{p.qty}</TableCell>
                      <TableCell align="right" className="tabular-nums">{formatMoney(p.revenue, currency)}</TableCell>
                      <TableCell align="right" className="tabular-nums" sx={{ color: '#16A34A', fontWeight: 600 }}>
                        {formatMoney(p.margin, currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700,  mb: 1.5 }}>
              Clients fidèles & Stock dormant
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Client fidèle</TableCell>
                    <TableCell align="right">Total dépensé</TableCell>
                    <TableCell>Stock dormant (SKU)</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {loyalClients.slice(0, 6).map((c: any, idx: number) => (
                    <TableRow key={c._id}>
                      <TableCell>{c.firstName} {c.lastName}</TableCell>
                      <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700 }}>
                        {formatMoney(c.totalSpent, currency)}
                      </TableCell>
                      <TableCell className="font-mono-tabular">
                        {dormantStock[idx] ? `${dormantStock[idx].sku} (${dormantStock[idx].quantity})` : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
