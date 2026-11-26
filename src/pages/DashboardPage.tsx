import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  Grid,
  LinearProgress,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { motion, useReducedMotion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  HiOutlineArrowUpRight,
  HiOutlineBanknotes,
  HiOutlineCalendarDays,
  HiOutlineClipboardDocumentList,
  HiOutlineExclamationTriangle,
  HiOutlineShoppingCart,
  HiOutlineUsers,
  HiOutlineWrenchScrewdriver,
} from 'react-icons/hi2';
import WhatsappButton from '../components/WhatsappButton';
import {
  AnimatedNumber,
  InteractiveCard,
  LUXURY_EASE,
  OpticalImage,
} from '../components/MotionPrimitives';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { formatDate, formatDateTime, formatMoney } from '../utils/formatters';

const CHART_COLORS = ['#2563EB', '#0891B2', '#0F172A', '#16A34A', '#D97706', '#64748B'];

function ChartTooltipBox({ active, payload, label, currency }: any) {
  if (!active || !payload?.length) return null;
  return (
    <Box
      sx={{
        bgcolor: 'rgba(7, 11, 25, 0.94)',
        color: '#F8FAFC',
        border: '1px solid rgba(255,255,255,0.12)',
        borderRadius: 2.5,
        px: 1.75,
        py: 1.25,
        boxShadow: '0 12px 30px rgba(7, 11, 25, 0.35)',
        backdropFilter: 'blur(10px)',
      }}
    >
      {label && (
        <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', mb: 0.5, fontWeight: 600 }}>
          {label}
        </Typography>
      )}
      {payload.map((entry: any, i: number) => (
        <Box key={i} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2.5 }}>
          <Typography variant="caption" sx={{ color: '#E2E8F0' }}>
            {entry.name}
          </Typography>
          <Typography variant="caption" className="tabular-nums" sx={{ fontWeight: 700, color: '#38BDF8' }}>
            {typeof entry.value === 'number'
              ? entry.value.toLocaleString('fr-FR') + (String(entry.name).includes(currency) ? '' : ` ${currency}`)
              : entry.value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();
  const { user, instance, stores, activeInstanceId, activeStoreId, settings } = useAuth();
  const currency = settings?.currency || 'MAD';

  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'year' | 'custom'>('month');
  const [startDate, setStartDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', period, startDate, endDate, activeInstanceId, activeStoreId],
    queryFn: async () =>
      (
        await api.get('/dashboard', {
          params: { period, startDate, endDate },
        })
      ).data,
  });

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const lists = data?.lists || {};

  const activeStoreObj = useMemo(() => {
    if (activeStoreId && activeStoreId !== 'ALL') {
      return stores.find((s: any) => s._id === activeStoreId);
    }
    return stores[0];
  }, [stores, activeStoreId]);

  const formattedToday = useMemo(
    () =>
      new Date().toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    []
  );

  const firstName = user?.fullName?.split(' ')[0] || 'Directeur';
  const marginRatio =
    Number(kpis.revenuePeriod || 0) > 0
      ? Math.max(0, Math.min(100, Math.round((Number(kpis.estimatedProfit || 0) / Number(kpis.revenuePeriod)) * 100)))
      : 0;

  return (
    <Box>
      {/* 1. Editorial Luxury Welcome Hero */}
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: LUXURY_EASE }}
      >
        <Card
          sx={{
            mb: 3,
            overflow: 'hidden',
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1.35fr 0.65fr' },
            alignItems: 'stretch',
            border: '1px solid rgba(15, 23, 42, 0.08)',
          }}
        >
          {/* Left Welcome & Quick Actions */}
          <Box
            sx={{
              p: { xs: 2.5, md: 3.5 },
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 2.5,
              background:
                'linear-gradient(135deg, #FFFFFF 0%, #F8FAFF 100%)',
            }}
          >
            <Box>
              <Typography
                variant="caption"
                sx={{
                  color: '#475569',
                  fontWeight: 500,
                  display: 'block',
                  mb: 0.75,
                  textTransform: 'capitalize',
                }}
              >
                {formattedToday} · {activeStoreObj?.name || instance?.companyName || 'OPTIVISION PRO'}
              </Typography>
              <Typography
                variant="h3"
                sx={{
                  fontWeight: 700,
                  fontSize: { xs: '1.45rem', md: '1.95rem' },
                  color: '#0F172A',
                  lineHeight: 1.15,
                  mb: 1,
                }}
              >
                Bonjour {firstName}, votre atelier optique est prêt.
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 640, lineHeight: 1.6 }}>
                Aujourd’hui :{' '}
                <strong className="tabular-nums">{kpis.todayAppointmentsCount ?? 0}</strong> rendez-vous prévus,{' '}
                <strong className="tabular-nums">{kpis.pendingOrdersCount ?? 0}</strong> commandes en cours et{' '}
                <strong className="tabular-nums">{(kpis.outOfStockCount ?? 0) + (kpis.lowStockCount ?? 0)}</strong> alertes de stock à surveiller.
              </Typography>
            </Box>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25 }}>
              <Button
                variant="contained"
                startIcon={<HiOutlineShoppingCart size={17} />}
                onClick={() => navigate('/sales')}
              >
                Ouvrir le POS
              </Button>
              <Button
                variant="outlined"
                startIcon={<HiOutlineUsers size={17} />}
                onClick={() => navigate('/clients')}
              >
                Nouveau client
              </Button>
              <Button
                variant="outlined"
                startIcon={<HiOutlineClipboardDocumentList size={17} />}
                onClick={() => navigate('/orders')}
              >
                Commandes
              </Button>
              <Button
                variant="outlined"
                startIcon={<HiOutlineCalendarDays size={17} />}
                onClick={() => navigate('/appointments')}
              >
                Agenda
              </Button>
            </Box>
          </Box>

          {/* Right Architectural Atelier Showcase */}
          <Box
            sx={{
              position: 'relative',
              minHeight: { xs: 170, lg: '100%' },
              display: { xs: 'none', sm: 'block' },
              overflow: 'hidden',
              bgcolor: '#070B19',
            }}
          >
            <Box
              component="img"
              src="/src/assets/images/luxury_optical_atelier_1794674589051.jpg"
              alt="Vitrine OPTIVISION PRO"
              referrerPolicy="no-referrer"
              sx={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(7,11,25,0.18) 0%, rgba(7,11,25,0.82) 100%)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                p: 2.5,
              }}
            >
              <Typography variant="caption" sx={{ color: '#38BDF8', fontWeight: 600, letterSpacing: '0.03em' }}>
                OPTIVISION PRO
              </Typography>
              <Typography variant="subtitle2" sx={{ color: '#FFFFFF', fontWeight: 700, mt: 0.25 }}>
                The Future of Optical Management
              </Typography>
            </Box>
          </Box>
        </Card>
      </motion.div>

      {/* 2. Period Filter Bar with layoutId active indicator */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1.5,
          mb: 2.5,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 700, color: '#0F172A' }}>
          Performance & Pilotage
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
          <Box
            sx={{
              display: 'flex',
              bgcolor: 'rgba(15, 23, 42, 0.05)',
              p: 0.5,
              borderRadius: 2.5,
              gap: 0.4,
              flexWrap: 'wrap',
            }}
          >
            {(
              [
                ['today', "Aujourd'hui"],
                ['week', 'Cette semaine'],
                ['month', 'Ce mois'],
                ['year', 'Cette année'],
                ['custom', 'Personnalisée'],
              ] as const
            ).map(([key, label]) => {
              const active = period === key;
              return (
                <Button
                  key={key}
                  size="small"
                  onClick={() => setPeriod(key)}
                  sx={{
                    position: 'relative',
                    minHeight: 32,
                    py: 0.4,
                    px: 1.5,
                    fontSize: '0.78rem',
                    color: active ? '#0F172A' : '#475569',
                    bgcolor: 'transparent',
                    '&:hover': { bgcolor: 'transparent', color: '#0F172A' },
                  }}
                >
                  {active && (
                    <motion.div
                      layoutId="dashboard-period-pill"
                      transition={{ duration: 0.2, ease: LUXURY_EASE }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 8,
                        backgroundColor: '#FFFFFF',
                        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.1)',
                        zIndex: 0,
                      }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
                </Button>
              );
            })}
          </Box>
          {period === 'custom' && (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField
                type="date"
                size="small"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <TextField
                type="date"
                size="small"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </Box>
          )}
        </Box>
      </Box>

      {/* 3. Asymmetric Editorial KPI Composition */}
      <Grid container spacing={2.25} sx={{ mb: 3 }}>
        {/* Dominant Revenue Anchor Card (Dark Obsidian Sapphire) */}
        <Grid size={{ xs: 12, lg: 5 }}>
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: LUXURY_EASE }}
            style={{ height: '100%' }}
          >
            <Card
              sx={{
                height: '100%',
                p: 3,
                color: '#FFFFFF',
                background:
                  'radial-gradient(circle at 88% 15%, rgba(37, 99, 235, 0.35) 0%, transparent 52%), linear-gradient(155deg, #070B19 0%, #0F172A 100%)',
                border: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 2.5,
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 600 }}>
                    Chiffre d’affaires du mois
                  </Typography>
                  {isLoading ? (
                    <Skeleton width={200} height={46} sx={{ bgcolor: 'rgba(255,255,255,0.1)' }} />
                  ) : (
                    <Typography
                      variant="h3"
                      sx={{ fontWeight: 700, color: '#FFFFFF', mt: 0.75, fontSize: { xs: '1.9rem', md: '2.25rem' } }}
                    >
                      <AnimatedNumber
                        value={kpis.revenueMonth || 0}
                        formatter={(n) => `${n.toLocaleString('fr-FR')} ${currency}`}
                      />
                    </Typography>
                  )}
                </Box>
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 2.5,
                    bgcolor: 'rgba(56, 189, 248, 0.14)',
                    color: '#38BDF8',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <HiOutlineBanknotes size={21} />
                </Box>
              </Box>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 2,
                  pt: 2,
                  borderTop: '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <Box>
                  <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                    Aujourd’hui
                  </Typography>
                  <Typography variant="subtitle1" className="tabular-nums" sx={{ color: '#38BDF8', fontWeight: 700 }}>
                    {formatMoney(kpis.revenueToday, currency)}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                    Panier moyen
                  </Typography>
                  <Typography variant="subtitle1" className="tabular-nums" sx={{ color: '#FFFFFF', fontWeight: 700 }}>
                    {formatMoney(kpis.avgBasket, currency)}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                    Ventes (période)
                  </Typography>
                  <Typography variant="subtitle1" className="tabular-nums" sx={{ color: '#FFFFFF', fontWeight: 700 }}>
                    <AnimatedNumber value={kpis.totalSalesCount || 0} />
                  </Typography>
                </Box>
              </Box>
            </Card>
          </motion.div>
        </Grid>

        {/* Right Asymmetric Strategic KPI Cluster */}
        <Grid size={{ xs: 12, lg: 7 }}>
          <Grid container spacing={2} sx={{ height: '100%' }}>
            {/* Profit Card with margin progress */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <InteractiveCard delay={0.04} sx={{ p: 2.5, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                    Bénéfice estimé (période)
                  </Typography>
                  <Typography
                    variant="h4"
                    sx={{
                      fontWeight: 700,
                      mt: 0.5,
                      color: Number(kpis.estimatedProfit || 0) >= 0 ? '#16A34A' : '#DC2626',
                    }}
                  >
                    {isLoading ? (
                      <Skeleton width={140} />
                    ) : (
                      <AnimatedNumber
                        value={kpis.estimatedProfit || 0}
                        formatter={(n) => `${n.toLocaleString('fr-FR')} ${currency}`}
                      />
                    )}
                  </Typography>
                </Box>
                <Box sx={{ mt: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.6 }}>
                    <Typography variant="caption" color="text.secondary">
                      Ratio de rentabilité nette
                    </Typography>
                    <Typography variant="caption" className="tabular-nums" sx={{ fontWeight: 700 }}>
                      {marginRatio}%
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={marginRatio}
                    sx={{
                      height: 6,
                      borderRadius: 99,
                      bgcolor: 'rgba(22, 163, 74, 0.12)',
                      '& .MuiLinearProgress-bar': { bgcolor: '#16A34A', borderRadius: 99 },
                    }}
                  />
                </Box>
              </InteractiveCard>
            </Grid>

            {/* Clients & Agenda Card */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <InteractiveCard delay={0.08} sx={{ p: 2.5, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                      Base Clients & Catalogue
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 700, mt: 0.5, color: '#0F172A' }}>
                      {isLoading ? <Skeleton width={90} /> : <AnimatedNumber value={kpis.clientsCount || 0} />}
                      <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                        clients
                      </Typography>
                    </Typography>
                  </Box>
                  <Button size="small" onClick={() => navigate('/clients')} endIcon={<HiOutlineArrowUpRight size={14} />}>
                    Dossiers
                  </Button>
                </Box>
                <Box sx={{ display: 'flex', gap: 2.5, mt: 2, pt: 1.5, borderTop: '1px solid rgba(15,23,42,0.06)' }}>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      Produits actifs
                    </Typography>
                    <Typography variant="subtitle2" className="tabular-nums" sx={{ fontWeight: 700 }}>
                      <AnimatedNumber value={kpis.productsCount || 0} />
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      RDV du jour
                    </Typography>
                    <Typography variant="subtitle2" className="tabular-nums" sx={{ fontWeight: 700, color: '#0891B2' }}>
                      <AnimatedNumber value={kpis.todayAppointmentsCount || 0} />
                    </Typography>
                  </Box>
                </Box>
              </InteractiveCard>
            </Grid>

            {/* Operational Pulse Strip */}
            <Grid size={{ xs: 12 }}>
              <InteractiveCard delay={0.12} hoverLift={false} sx={{ p: 2 }}>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(5, 1fr)' },
                    gap: 1.5,
                  }}
                >
                  {[
                    {
                      label: 'Ruptures stock',
                      val: kpis.outOfStockCount ?? 0,
                      color: '#DC2626',
                      path: '/inventory',
                    },
                    {
                      label: 'Seuil minimum',
                      val: kpis.lowStockCount ?? 0,
                      color: '#D97706',
                      path: '/inventory',
                    },
                    {
                      label: 'Commandes en cours',
                      val: kpis.pendingOrdersCount ?? 0,
                      color: '#2563EB',
                      path: '/orders',
                    },
                    {
                      label: 'Atelier / Réparations',
                      val: kpis.activeRepairsCount ?? 0,
                      color: '#0891B2',
                      path: '/repairs',
                    },
                    {
                      label: 'Factures impayées',
                      val: kpis.unpaidInvoicesCount ?? 0,
                      color: '#DC2626',
                      path: '/invoices',
                    },
                  ].map((item) => (
                    <Box
                      key={item.label}
                      onClick={() => navigate(item.path)}
                      sx={{
                        p: 1.25,
                        borderRadius: 2.5,
                        cursor: 'pointer',
                        transition: 'background-color 150ms ease',
                        '&:hover': { bgcolor: '#F8FAFC' },
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>
                        {item.label}
                      </Typography>
                      <Typography variant="h6" className="tabular-nums" sx={{ fontWeight: 700, color: item.color, mt: 0.25 }}>
                        <AnimatedNumber value={item.val} />
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </InteractiveCard>
            </Grid>
          </Grid>
        </Grid>
      </Grid>

      {/* 4. Primary Charts Row */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <InteractiveCard delay={0.14} hoverLift={false} sx={{ p: 2.75, height: 390 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Évolution du chiffre d’affaires & marge brute
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  14 derniers jours — calculé sur les encaissements réels
                </Typography>
              </Box>
              <Button size="small" onClick={() => navigate('/reports')}>
                Rapports détaillés
              </Button>
            </Box>
            <ResponsiveContainer width="100%" height={290}>
              <AreaChart data={charts.revenueEvolution || []}>
                <defs>
                  <linearGradient id="revGradLuxury" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profitGradLuxury" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0891B2" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0891B2" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<ChartTooltipBox currency={currency} />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name={`CA (${currency})`}
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fill="url(#revGradLuxury)"
                  animationDuration={850}
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  name={`Marge brute (${currency})`}
                  stroke="#0891B2"
                  strokeWidth={2}
                  fill="url(#profitGradLuxury)"
                  animationDuration={950}
                />
              </AreaChart>
            </ResponsiveContainer>
          </InteractiveCard>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <InteractiveCard delay={0.16} hoverLift={false} sx={{ p: 2.75, height: 390 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.25 }}>
              Répartition par univers optique
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
              Part du chiffre d’affaires sur la période
            </Typography>
            <ResponsiveContainer width="100%" height={295}>
              <PieChart>
                <Pie
                  data={charts.salesByCategory || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="44%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={3}
                  animationDuration={850}
                >
                  {(charts.salesByCategory || []).map((_: any, idx: number) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip content={<ChartTooltipBox currency={currency} />} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </InteractiveCard>
        </Grid>
      </Grid>

      {/* 5. Popular Products Visual Showcase (Real Eyewear Thumbnails) */}
      <Box sx={{ mb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.75 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Produits populaires
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Modèles et verres les plus performants du magasin
            </Typography>
          </Box>
          <Button size="small" variant="outlined" onClick={() => navigate('/catalog')}>
            Explorer le catalogue
          </Button>
        </Box>
        <Grid container spacing={2}>
          {(lists.popularProducts || []).slice(0, 4).map((p: any, idx: number) => (
            <Grid key={p._id || idx} size={{ xs: 12, sm: 6, lg: 3 }}>
              <InteractiveCard
                delay={idx * 0.05}
                onClick={() => navigate('/catalog')}
                sx={{ overflow: 'hidden', cursor: 'pointer', display: 'flex', flexDirection: 'column' }}
              >
                <OpticalImage src={p.image} alt={p.name} height={155} />
                <Box sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      {p.brand || 'OptiVision'} · {p.sku}
                    </Typography>
                    <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, mt: 0.25 }}>
                      {p.name}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      mt: 1.5,
                      pt: 1.25,
                      borderTop: '1px solid rgba(15,23,42,0.06)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Typography variant="subtitle2" color="primary" className="tabular-nums" sx={{ fontWeight: 700 }}>
                      {formatMoney(p.sellingPrice || p.revenue, currency)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" className="tabular-nums">
                      {p.qtySold > 0 ? `${p.qtySold} vendu(s)` : `Stock : ${p.quantity}`}
                    </Typography>
                  </Box>
                </Box>
              </InteractiveCard>
            </Grid>
          ))}
        </Grid>
      </Box>

      {/* 6. Secondary Analytics Row */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <InteractiveCard hoverLift={false} sx={{ p: 2.5, height: 345 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
              Comparaison mensuelle : Ventes vs Dépenses
            </Typography>
            <ResponsiveContainer width="100%" height={255}>
              <BarChart data={charts.monthlyComparison || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.06)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<ChartTooltipBox currency={currency} />} />
                <Legend />
                <Bar dataKey="ventes" name="Ventes" fill="#2563EB" radius={[6, 6, 0, 0]} animationDuration={800} />
                <Bar dataKey="depenses" name="Dépenses" fill="#D97706" radius={[6, 6, 0, 0]} animationDuration={900} />
              </BarChart>
            </ResponsiveContainer>
          </InteractiveCard>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <InteractiveCard hoverLift={false} sx={{ p: 2.5, height: 345 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
              Valeur du stock par catégorie ({currency})
            </Typography>
            <ResponsiveContainer width="100%" height={255}>
              <BarChart data={charts.stockByCategory || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.06)" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<ChartTooltipBox currency={currency} />} />
                <Bar dataKey="value" name="Valeur achat" fill="#0891B2" radius={[6, 6, 0, 0]} animationDuration={850} />
              </BarChart>
            </ResponsiveContainer>
          </InteractiveCard>
        </Grid>
      </Grid>

      {/* 7. Third Charts Row: Top Products, Brands, Team Performance */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 4 }}>
          <InteractiveCard hoverLift={false} sx={{ p: 2.5, height: 320 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
              Top chiffre d’affaires produit
            </Typography>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={charts.topProducts || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.06)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<ChartTooltipBox currency={currency} />} />
                <Bar dataKey="revenue" name="CA" fill="#2563EB" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </InteractiveCard>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <InteractiveCard hoverLift={false} sx={{ p: 2.5, height: 320 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
              Marques les plus vendues
            </Typography>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={charts.topBrands || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.06)" vertical={false} />
                <XAxis dataKey="brand" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<ChartTooltipBox currency={currency} />} />
                <Bar dataKey="revenue" name="Ventes" fill="#0F172A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </InteractiveCard>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <InteractiveCard hoverLift={false} sx={{ p: 2.5, height: 320 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
              Performance de l’équipe
            </Typography>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={charts.employeePerformance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<ChartTooltipBox currency={currency} />} />
                <Bar dataKey="total" name="Ventes" fill="#16A34A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </InteractiveCard>
        </Grid>
      </Grid>

      {/* 8. À ne pas manquer & Activité du magasin */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <InteractiveCard hoverLift={false} sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.75 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <HiOutlineExclamationTriangle size={19} color="#D97706" />
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  À ne pas manquer — Alertes intelligentes
                </Typography>
              </Box>
              <Button size="small" onClick={() => navigate('/inventory')}>
                Gérer le stock
              </Button>
            </Box>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>SKU</TableCell>
                    <TableCell>Produit</TableCell>
                    <TableCell align="right">Dispo</TableCell>
                    <TableCell align="right">Seuil</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(lists.stockAlerts || []).map((p: any) => (
                    <TableRow key={p._id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate('/inventory')}>
                      <TableCell className="font-mono-tabular">{p.sku}</TableCell>
                      <TableCell sx={{ fontWeight: 500 }}>{p.name}</TableCell>
                      <TableCell
                        align="right"
                        className="tabular-nums"
                        sx={{ fontWeight: 700, color: p.quantity <= 0 ? '#DC2626' : '#D97706' }}
                      >
                        {p.quantity <= 0 ? 'Rupture (0)' : p.quantity}
                      </TableCell>
                      <TableCell align="right" className="tabular-nums">
                        {p.minThreshold}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </InteractiveCard>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <InteractiveCard hoverLift={false} sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.75 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <HiOutlineWrenchScrewdriver size={19} color="#2563EB" />
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Activité du magasin (Timeline)
                </Typography>
              </Box>
              <Button size="small" onClick={() => navigate('/sales')}>
                Voir les ventes
              </Button>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
              {(lists.recentActivities || []).slice(0, 6).map((l: any, idx: number) => (
                <Box
                  key={l._id || idx}
                  sx={{
                    display: 'flex',
                    gap: 1.75,
                    pb: idx === 5 ? 0 : 1.5,
                    position: 'relative',
                  }}
                >
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', pt: 0.5 }}>
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        bgcolor: l.status === 'DENIED' ? '#DC2626' : '#2563EB',
                        flexShrink: 0,
                      }}
                    />
                    {idx < 5 && (
                      <Box sx={{ width: 1.5, flex: 1, bgcolor: 'rgba(15,23,42,0.1)', mt: 0.5 }} />
                    )}
                  </Box>
                  <Box sx={{ pb: 0.5, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {l.action} · {l.actorName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {formatDateTime(l.createdAt)} — {l.details}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </InteractiveCard>
        </Grid>
      </Grid>

      {/* 9. Operational Lists: Recent Sales, Orders, Appointments */}
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 4 }}>
          <InteractiveCard hoverLift={false} sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Dernières ventes
              </Typography>
              <Button size="small" onClick={() => navigate('/sales')}>
                POS
              </Button>
            </Box>
            {(lists.recentSales || []).map((s: any) => (
              <Box
                key={s._id}
                sx={{
                  py: 1.1,
                  borderBottom: '1px solid rgba(15,23,42,0.06)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {s.clientName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" className="font-mono-tabular">
                    {s.saleNumber} · {s.paymentMethod}
                  </Typography>
                </Box>
                <Typography variant="body2" className="tabular-nums" sx={{ fontWeight: 700 }}>
                  {formatMoney(s.total, currency)}
                </Typography>
              </Box>
            ))}
          </InteractiveCard>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <InteractiveCard hoverLift={false} sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Commandes en cours
              </Typography>
              <Button size="small" onClick={() => navigate('/orders')}>
                Voir tout
              </Button>
            </Box>
            {(lists.recentOrders || []).map((o: any) => (
              <Box
                key={o._id}
                sx={{
                  py: 1.1,
                  borderBottom: '1px solid rgba(15,23,42,0.06)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1,
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                    {o.orderNumber} · {o.clientName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                    {o.frameName} · {o.status}
                  </Typography>
                </Box>
                <Typography variant="body2" className="tabular-nums" sx={{ fontWeight: 700, flexShrink: 0 }}>
                  {formatMoney(o.totalPrice, currency)}
                </Typography>
              </Box>
            ))}
          </InteractiveCard>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <InteractiveCard hoverLift={false} sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Prochains rendez-vous
              </Typography>
              <Button size="small" onClick={() => navigate('/appointments')}>
                Calendrier
              </Button>
            </Box>
            {(lists.upcomingAppointments || []).map((a: any) => (
              <Box
                key={a._id}
                sx={{
                  py: 1.1,
                  borderBottom: '1px solid rgba(15,23,42,0.06)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1,
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                    {a.clientName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" className="tabular-nums" noWrap sx={{ display: 'block' }}>
                    {formatDate(a.date)} à {a.time} · {a.type}
                  </Typography>
                </Box>
                <WhatsappButton
                  compact
                  phone={a.phone}
                  message={`Bonjour ${a.clientName}, rappel de votre rendez-vous (${a.type}) le ${formatDate(a.date)} à ${a.time}.`}
                />
              </Box>
            ))}
          </InteractiveCard>
        </Grid>
      </Grid>
    </Box>
  );
}
