import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Drawer,
  IconButton,
  InputBase,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Popover,
  Select,
  Tooltip,
  Typography,
  Badge,
  Divider,
  Button,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { motion } from 'motion/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  HiOutlineChartBarSquare,
  HiOutlineCube,
  HiOutlineSquares2X2,
  HiOutlineArchiveBox,
  HiOutlineShoppingCart,
  HiOutlineTruck,
  HiOutlineClipboardDocumentList,
  HiOutlineUsers,
  HiOutlineEye,
  HiOutlineCalendarDays,
  HiOutlineWrenchScrewdriver,
  HiOutlineBuildingStorefront,
  HiOutlineTag,
  HiOutlineSparkles,
  HiOutlineBanknotes,
  HiOutlineDocumentText,
  HiOutlineReceiptPercent,
  HiOutlineChartPie,
  HiOutlineUserGroup,
  HiOutlineMapPin,
  HiOutlineBell,
  HiOutlineCog6Tooth,
  HiOutlineQuestionMarkCircle,
  HiOutlineShieldCheck,
  HiOutlineKey,
  HiOutlineMagnifyingGlass,
  HiOutlinePlus,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineBars3,
  HiOutlineArrowRightOnRectangle,
  HiOutlineLanguage,
} from 'react-icons/hi2';
import { useAuth } from '../contexts/AuthContext';
import { Language, useI18n } from '../contexts/I18nContext';
import { api } from '../services/api';
import { LUXURY_EASE, PageTransition } from '../components/MotionPrimitives';

const SIDEBAR_WIDTH = 268;
const SIDEBAR_COLLAPSED = 76;

interface NavItem {
  key: string;
  path: string;
  labelKey: string;
  icon: React.ReactNode;
  superAdminOnly?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'SuperAdmin',
    items: [
      { key: 'instances', path: '/instances', labelKey: 'instances', icon: <HiOutlineKey size={18} />, superAdminOnly: true },
      { key: 'audit', path: '/audit-logs', labelKey: 'audit', icon: <HiOutlineShieldCheck size={18} />, superAdminOnly: true },
    ],
  },
  {
    title: 'Pilotage',
    items: [
      { key: 'dashboard', path: '/dashboard', labelKey: 'dashboard', icon: <HiOutlineChartBarSquare size={18} /> },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { key: 'products', path: '/products', labelKey: 'products', icon: <HiOutlineCube size={18} /> },
      { key: 'catalog', path: '/catalog', labelKey: 'catalog', icon: <HiOutlineSquares2X2 size={18} /> },
      { key: 'inventory', path: '/inventory', labelKey: 'inventory', icon: <HiOutlineArchiveBox size={18} /> },
      { key: 'brands', path: '/brands', labelKey: 'brands', icon: <HiOutlineTag size={18} /> },
      { key: 'promotions', path: '/promotions', labelKey: 'promotions', icon: <HiOutlineSparkles size={18} /> },
    ],
  },
  {
    title: 'Gestion commerciale',
    items: [
      { key: 'sales', path: '/sales', labelKey: 'sales', icon: <HiOutlineShoppingCart size={18} /> },
      { key: 'orders', path: '/orders', labelKey: 'orders', icon: <HiOutlineClipboardDocumentList size={18} /> },
      { key: 'purchases', path: '/purchases', labelKey: 'purchases', icon: <HiOutlineTruck size={18} /> },
      { key: 'suppliers', path: '/suppliers', labelKey: 'suppliers', icon: <HiOutlineBuildingStorefront size={18} /> },
    ],
  },
  {
    title: 'Clients',
    items: [
      { key: 'clients', path: '/clients', labelKey: 'clients', icon: <HiOutlineUsers size={18} /> },
      { key: 'prescriptions', path: '/prescriptions', labelKey: 'prescriptions', icon: <HiOutlineEye size={18} /> },
      { key: 'appointments', path: '/appointments', labelKey: 'appointments', icon: <HiOutlineCalendarDays size={18} /> },
    ],
  },
  {
    title: 'Atelier',
    items: [
      { key: 'repairs', path: '/repairs', labelKey: 'repairs', icon: <HiOutlineWrenchScrewdriver size={18} /> },
    ],
  },
  {
    title: 'Finances',
    items: [
      { key: 'cash', path: '/cash', labelKey: 'cash', icon: <HiOutlineBanknotes size={18} /> },
      { key: 'invoices', path: '/invoices', labelKey: 'invoices', icon: <HiOutlineDocumentText size={18} /> },
      { key: 'expenses', path: '/expenses', labelKey: 'expenses', icon: <HiOutlineReceiptPercent size={18} /> },
      { key: 'reports', path: '/reports', labelKey: 'reports', icon: <HiOutlineChartPie size={18} /> },
    ],
  },
  {
    title: 'Administration',
    items: [
      { key: 'employees', path: '/employees', labelKey: 'employees', icon: <HiOutlineUserGroup size={18} /> },
      { key: 'stores', path: '/stores', labelKey: 'stores', icon: <HiOutlineMapPin size={18} /> },
      { key: 'notifications', path: '/notifications', labelKey: 'notifications', icon: <HiOutlineBell size={18} /> },
      { key: 'settings', path: '/settings', labelKey: 'settings', icon: <HiOutlineCog6Tooth size={18} /> },
      { key: 'help', path: '/help', labelKey: 'help', icon: <HiOutlineQuestionMarkCircle size={18} /> },
    ],
  },
];

export default function MainLayout() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchAnchor, setSearchAnchor] = useState<HTMLElement | null>(null);
  const [quickAddAnchor, setQuickAddAnchor] = useState<HTMLElement | null>(null);
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);
  const [userAnchor, setUserAnchor] = useState<HTMLElement | null>(null);
  const [langAnchor, setLangAnchor] = useState<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const {
    user,
    instance,
    allInstances,
    stores,
    activeInstanceId,
    activeStoreId,
    setActiveStoreId,
    switchInstance,
    logout,
    hasPermission,
  } = useAuth();
  const { t, lang, setLang, dir } = useI18n();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const { data: notifData } = useQuery({
    queryKey: ['notifications-bell', activeInstanceId],
    queryFn: async () => (await api.get('/notifications')).data,
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  const { data: searchData } = useQuery({
    queryKey: ['global-search', searchTerm, activeInstanceId],
    queryFn: async () => (await api.get('/search', { params: { q: searchTerm } })).data,
    enabled: searchTerm.trim().length >= 2,
  });

  const visibleGroups = useMemo(() => {
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((it) => {
        if (it.superAdminOnly) return user?.role === 'SUPER_ADMIN';
        return hasPermission(it.key);
      }),
    })).filter((g) => g.items.length > 0);
  }, [user, hasPermission]);

  const currentWidth = isMobile ? SIDEBAR_WIDTH : collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_WIDTH;
  const unreadCount = notifData?.unreadCount || 0;

  const handleMarkAllRead = async () => {
    await api.post('/notifications/read-all');
    await queryClient.invalidateQueries({ queryKey: ['notifications-bell'] });
  };

  const sidebarContent = (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: 'linear-gradient(180deg, #070B19 0%, #0C142B 55%, #091022 100%)',
        color: '#E2E8F0',
        borderRight: '1px solid rgba(255,255,255,0.06)',
        position: 'relative',
      }}
    >
      {/* Brand Lockup */}
      <Box
        sx={{
          height: 66,
          px: collapsed && !isMobile ? 1.25 : 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed && !isMobile ? 'center' : 'space-between',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
        }}
      >
        <Box
          onClick={() => navigate('/dashboard')}
          sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer', overflow: 'hidden' }}
        >
          <Box
            component="img"
            src="/assets/aistudio/image-removebg-preview__3__adb59d99.png"
            alt="OPTIVISION PRO"
            sx={{
              width: 34,
              height: 34,
              objectFit: 'contain',
              bgcolor: '#FFFFFF',
              borderRadius: '9px',
              p: 0.45,
              flexShrink: 0,
              boxShadow: '0 2px 10px rgba(37, 99, 235, 0.25)',
            }}
          />
          {(!collapsed || isMobile) && (
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="subtitle1"
                noWrap
                sx={{
                  fontFamily: '"Plus Jakarta Sans", sans-serif',
                  fontWeight: 700,
                  fontSize: '0.94rem',
                  letterSpacing: '-0.015em',
                  color: '#FFFFFF',
                  lineHeight: 1.15,
                }}
              >
                OPTIVISION PRO
              </Typography>
              <Typography
                variant="caption"
                noWrap
                sx={{
                  display: 'block',
                  color: '#64748B',
                  fontSize: '0.67rem',
                  letterSpacing: '0.02em',
                }}
              >
                Optical Management
              </Typography>
            </Box>
          )}
        </Box>
        {!isMobile && (
          <IconButton
            size="small"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Déplier la navigation' : 'Réduire la navigation'}
            sx={{
              color: '#94A3B8',
              width: 28,
              height: 28,
              '&:hover': { color: '#FFFFFF', bgcolor: 'rgba(255,255,255,0.08)' },
            }}
          >
            {collapsed ? (
              dir === 'rtl' ? <HiOutlineChevronLeft size={16} /> : <HiOutlineChevronRight size={16} />
            ) : dir === 'rtl' ? (
              <HiOutlineChevronRight size={16} />
            ) : (
              <HiOutlineChevronLeft size={16} />
            )}
          </IconButton>
        )}
      </Box>

      {/* Instance Workspace Context */}
      {(!collapsed || isMobile) && instance && (
        <Box
          sx={{
            mx: 1.75,
            mt: 1.5,
            px: 1.5,
            py: 1.1,
            borderRadius: 2,
            bgcolor: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.07)',
          }}
        >
          <Typography
            variant="caption"
            noWrap
            sx={{ color: '#94A3B8', display: 'block', fontSize: '0.7rem', lineHeight: 1.25 }}
          >
            {instance.mode === 'TEST' ? 'Espace Test' : 'Licence Officielle'} · {instance.code}
          </Typography>
          <Typography
            variant="body2"
            noWrap
            sx={{ color: '#F8FAFC', fontWeight: 600, fontSize: '0.82rem', mt: 0.25 }}
          >
            {instance.companyName}
          </Typography>
        </Box>
      )}

      {/* Navigation Links */}
      <Box sx={{ flex: 1, overflowY: 'auto', py: 1.5, px: 1.25 }}>
        {visibleGroups.map((group) => (
          <Box key={group.title} sx={{ mb: 1.75 }}>
            {(!collapsed || isMobile) && (
              <Typography
                variant="caption"
                sx={{
                  px: 1.25,
                  mb: 0.6,
                  display: 'block',
                  color: '#64748B',
                  fontWeight: 600,
                  fontSize: '0.71rem',
                  letterSpacing: '0.02em',
                }}
              >
                {group.title}
              </Typography>
            )}
            <List disablePadding>
              {group.items.map((item) => {
                const active = location.pathname === item.path;
                const btn = (
                  <ListItemButton
                    key={item.key}
                    onClick={() => {
                      navigate(item.path);
                      if (isMobile) setMobileOpen(false);
                    }}
                    sx={{
                      position: 'relative',
                      borderRadius: 2,
                      mb: 0.35,
                      minHeight: 38,
                      px: collapsed && !isMobile ? 1.25 : 1.35,
                      justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
                      color: active ? '#FFFFFF' : '#CBD5E1',
                      transition: 'color 150ms ease, background-color 150ms ease, transform 150ms ease',
                      '&:hover': {
                        bgcolor: active ? 'transparent' : 'rgba(255,255,255,0.06)',
                        color: '#FFFFFF',
                      },
                    }}
                  >
                    {active && (
                      <motion.div
                        layoutId="sidebar-active-pill"
                        transition={{ duration: 0.22, ease: LUXURY_EASE }}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 10,
                          background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                          boxShadow: '0 4px 14px -2px rgba(37, 99, 235, 0.48)',
                          zIndex: 0,
                        }}
                      />
                    )}
                    <ListItemIcon
                      sx={{
                        position: 'relative',
                        zIndex: 1,
                        minWidth: collapsed && !isMobile ? 0 : 32,
                        color: active ? '#FFFFFF' : '#94A3B8',
                      }}
                    >
                      {item.icon}
                    </ListItemIcon>
                    {(!collapsed || isMobile) && (
                      <ListItemText
                        primary={t(item.labelKey)}
                        sx={{ position: 'relative', zIndex: 1 }}
                        slotProps={{
                          primary: {
                            noWrap: true,
                            sx: {
                              fontSize: '0.84rem',
                              fontWeight: active ? 600 : 500,
                            },
                          },
                        }}
                      />
                    )}
                    {item.key === 'notifications' && unreadCount > 0 && (!collapsed || isMobile) && (
                      <Typography
                        variant="caption"
                        className="tabular-nums"
                        sx={{
                          position: 'relative',
                          zIndex: 1,
                          fontWeight: 700,
                          fontSize: '0.7rem',
                          color: active ? '#FFFFFF' : '#38BDF8',
                          ml: 1,
                        }}
                      >
                        {unreadCount}
                      </Typography>
                    )}
                  </ListItemButton>
                );
                return collapsed && !isMobile ? (
                  <Tooltip key={item.key} title={t(item.labelKey)} placement="right">
                    {btn}
                  </Tooltip>
                ) : (
                  btn
                );
              })}
            </List>
          </Box>
        ))}
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {/* Desktop / Mobile Sidebar */}
      {isMobile ? (
        <Drawer
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          slotProps={{ paper: { sx: { width: SIDEBAR_WIDTH, border: 'none' } } }}
        >
          {sidebarContent}
        </Drawer>
      ) : (
        <Box
          component="aside"
          sx={{
            width: currentWidth,
            flexShrink: 0,
            transition: 'width 200ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <Box
            sx={{
              position: 'fixed',
              top: 0,
              bottom: 0,
              [dir === 'rtl' ? 'right' : 'left']: 0,
              width: currentWidth,
              zIndex: 1200,
              transition: 'width 200ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {sidebarContent}
          </Box>
        </Box>
      )}

      {/* Main Content Area */}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* Frosted Glass Sticky Top Bar */}
        <Box
          component="header"
          className="no-print"
          sx={{
            height: 66,
            bgcolor: 'rgba(255, 255, 255, 0.84)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
            px: { xs: 2, md: 3.5 },
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            position: 'sticky',
            top: 0,
            zIndex: 1100,
          }}
        >
          {/* Left: Mobile menu + Spotlight Global Search */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, maxWidth: 480 }}>
            {isMobile && (
              <IconButton onClick={() => setMobileOpen(true)} size="small" aria-label="Menu">
                <HiOutlineBars3 size={22} />
              </IconButton>
            )}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                bgcolor: 'rgba(241, 245, 249, 0.8)',
                border: '1px solid rgba(15, 23, 42, 0.09)',
                borderRadius: 2.5,
                px: 1.5,
                py: 0.65,
                flex: 1,
                transition: 'background-color 150ms ease, border-color 150ms ease, box-shadow 150ms ease',
                '&:focus-within': {
                  bgcolor: '#FFFFFF',
                  borderColor: '#2563EB',
                  boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.1)',
                },
              }}
            >
              <HiOutlineMagnifyingGlass size={17} color="#64748B" />
              <InputBase
                inputRef={searchInputRef}
                placeholder="Rechercher monture, client, commande, facture..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setSearchAnchor(e.currentTarget);
                }}
                sx={{ fontSize: '0.84rem', flex: 1 }}
              />
              <Typography
                variant="caption"
                sx={{
                  display: { xs: 'none', sm: 'block' },
                  color: '#94A3B8',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.68rem',
                  whiteSpace: 'nowrap',
                }}
              >
                ⌘K
              </Typography>
            </Box>
            <Popover
              open={Boolean(searchAnchor) && searchTerm.trim().length >= 2}
              anchorEl={searchAnchor}
              onClose={() => setSearchAnchor(null)}
              disableAutoFocus
              disableEnforceFocus
              anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              slotProps={{ paper: { sx: { width: { xs: 320, sm: 420 }, mt: 1, p: 1 } } }}
            >
              {searchData?.results?.length ? (
                <List dense disablePadding>
                  {searchData.results.map((r: any) => (
                    <ListItemButton
                      key={`${r.type}-${r.id}`}
                      onClick={() => {
                        navigate(r.path);
                        setSearchAnchor(null);
                        setSearchTerm('');
                      }}
                      sx={{ borderRadius: 1.5 }}
                    >
                      <ListItemText
                        primary={r.title}
                        secondary={`${r.type} · ${r.subtitle}`}
                        slotProps={{
                          primary: { sx: { fontSize: '0.84rem', fontWeight: 600 } },
                          secondary: { sx: { fontSize: '0.75rem' } },
                        }}
                      />
                    </ListItemButton>
                  ))}
                </List>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ p: 1.5 }}>
                  Aucun résultat pour « {searchTerm} »
                </Typography>
              )}
            </Popover>
          </Box>

          {/* Right Controls */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.15, flexShrink: 0 }}>
            {/* SuperAdmin Instance Switcher */}
            {user?.role === 'SUPER_ADMIN' && allInstances.length > 0 && (
              <Select
                size="small"
                value={activeInstanceId || ''}
                onChange={async (e) => {
                  await switchInstance(String(e.target.value));
                  await queryClient.invalidateQueries();
                }}
                sx={{
                  height: 36,
                  fontSize: '0.8rem',
                  minWidth: 165,
                  maxWidth: 215,
                  display: { xs: 'none', lg: 'flex' },
                  bgcolor: '#F8FAFC',
                }}
              >
                {allInstances.map((inst: any) => (
                  <MenuItem key={inst._id} value={inst._id}>
                    {inst.companyName} ({inst.mode})
                  </MenuItem>
                ))}
              </Select>
            )}

            {/* Multi-Store Switcher */}
            {stores.length > 0 && (
              <Select
                size="small"
                value={activeStoreId}
                onChange={(e) => {
                  setActiveStoreId(String(e.target.value));
                  void queryClient.invalidateQueries();
                }}
                sx={{
                  height: 36,
                  fontSize: '0.8rem',
                  minWidth: 165,
                  display: { xs: 'none', md: 'flex' },
                  bgcolor: '#F8FAFC',
                }}
              >
                <MenuItem value="ALL">{t('allStores')}</MenuItem>
                {stores.map((st: any) => (
                  <MenuItem key={st._id} value={st._id}>
                    {st.name}
                  </MenuItem>
                ))}
              </Select>
            )}

            {/* Quick Add */}
            <Button
              variant="contained"
              size="small"
              startIcon={<HiOutlinePlus size={16} />}
              onClick={(e) => setQuickAddAnchor(e.currentTarget)}
              sx={{ height: 36, display: { xs: 'none', sm: 'inline-flex' } }}
            >
              {t('quickAdd')}
            </Button>
            <Menu
              anchorEl={quickAddAnchor}
              open={Boolean(quickAddAnchor)}
              onClose={() => setQuickAddAnchor(null)}
            >
              {hasPermission('sales') && (
                <MenuItem onClick={() => { setQuickAddAnchor(null); navigate('/sales'); }}>
                  Nouvelle vente (POS)
                </MenuItem>
              )}
              {hasPermission('orders') && (
                <MenuItem onClick={() => { setQuickAddAnchor(null); navigate('/orders'); }}>
                  Nouvelle commande client
                </MenuItem>
              )}
              {hasPermission('clients') && (
                <MenuItem onClick={() => { setQuickAddAnchor(null); navigate('/clients'); }}>
                  Nouveau client
                </MenuItem>
              )}
              {hasPermission('products') && (
                <MenuItem onClick={() => { setQuickAddAnchor(null); navigate('/products'); }}>
                  Nouveau produit
                </MenuItem>
              )}
              {hasPermission('appointments') && (
                <MenuItem onClick={() => { setQuickAddAnchor(null); navigate('/appointments'); }}>
                  Nouveau rendez-vous
                </MenuItem>
              )}
            </Menu>

            {/* Language Selector */}
            <IconButton
              size="small"
              aria-label="Langue"
              onClick={(e) => setLangAnchor(e.currentTarget)}
              sx={{ border: '1px solid rgba(15, 23, 42, 0.1)', borderRadius: 2.5, width: 36, height: 36 }}
            >
              <HiOutlineLanguage size={18} />
            </IconButton>
            <Menu
              anchorEl={langAnchor}
              open={Boolean(langAnchor)}
              onClose={() => setLangAnchor(null)}
            >
              {(['fr', 'ar', 'en'] as Language[]).map((l) => (
                <MenuItem
                  key={l}
                  selected={lang === l}
                  onClick={() => {
                    setLang(l);
                    setLangAnchor(null);
                  }}
                >
                  {l === 'fr' ? 'Français (FR)' : l === 'ar' ? 'العربية (RTL)' : 'English (EN)'}
                </MenuItem>
              ))}
            </Menu>

            {/* Notifications */}
            <IconButton
              size="small"
              aria-label="Notifications"
              onClick={(e) => setNotifAnchor(e.currentTarget)}
              sx={{ border: '1px solid rgba(15, 23, 42, 0.1)', borderRadius: 2.5, width: 36, height: 36 }}
            >
              <Badge badgeContent={unreadCount} color="error" max={99}>
                <HiOutlineBell size={18} />
              </Badge>
            </IconButton>
            <Popover
              anchorEl={notifAnchor}
              open={Boolean(notifAnchor)}
              onClose={() => setNotifAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              slotProps={{ paper: { sx: { width: 360, mt: 1, p: 1.75 } } }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Notifications ({unreadCount})
                </Typography>
                <Button size="small" onClick={handleMarkAllRead}>
                  Tout marquer lu
                </Button>
              </Box>
              <Divider sx={{ mb: 1 }} />
              <Box sx={{ maxHeight: 300, overflowY: 'auto' }}>
                {(notifData?.notifications || []).slice(0, 6).map((n: any) => (
                  <Box
                    key={n._id}
                    onClick={() => {
                      setNotifAnchor(null);
                      navigate(n.link || '/notifications');
                    }}
                    sx={{
                      p: 1.1,
                      borderRadius: 2,
                      cursor: 'pointer',
                      bgcolor: n.isRead ? 'transparent' : 'rgba(37, 99, 235, 0.06)',
                      mb: 0.5,
                      '&:hover': { bgcolor: '#F8FAFC' },
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {n.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {n.message}
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Button
                fullWidth
                size="small"
                sx={{ mt: 1 }}
                onClick={() => {
                  setNotifAnchor(null);
                  navigate('/notifications');
                }}
              >
                Voir toutes les notifications
              </Button>
            </Popover>

            {/* User Profile */}
            <Box
              onClick={(e) => setUserAnchor(e.currentTarget)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                pl: 0.9,
                pr: 1.4,
                py: 0.45,
                border: '1px solid rgba(15, 23, 42, 0.1)',
                borderRadius: 2.5,
                cursor: 'pointer',
                bgcolor: '#FFFFFF',
                transition: 'border-color 150ms ease, background-color 150ms ease',
                '&:hover': { bgcolor: '#F8FAFC', borderColor: 'rgba(37, 99, 235, 0.35)' },
              }}
            >
              <Box
                sx={{
                  width: 28,
                  height: 28,
                  borderRadius: 1.75,
                  background: 'linear-gradient(135deg, #0B132B 0%, #2563EB 100%)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                }}
              >
                {user?.fullName?.slice(0, 2).toUpperCase() || 'OP'}
              </Box>
              <Box sx={{ display: { xs: 'none', md: 'block' } }}>
                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8rem', lineHeight: 1.15 }}>
                  {user?.fullName}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                  {user?.role}
                </Typography>
              </Box>
            </Box>
            <Menu
              anchorEl={userAnchor}
              open={Boolean(userAnchor)}
              onClose={() => setUserAnchor(null)}
            >
              {user?.role === 'SUPER_ADMIN' && (
                <MenuItem onClick={() => { setUserAnchor(null); navigate('/instances'); }}>
                  Instances & Accès Clients
                </MenuItem>
              )}
              <MenuItem onClick={() => { setUserAnchor(null); navigate('/settings'); }}>
                Paramètres
              </MenuItem>
              <Divider />
              <MenuItem
                onClick={async () => {
                  setUserAnchor(null);
                  await logout();
                  navigate('/login');
                }}
                sx={{ color: 'error.main' }}
              >
                <HiOutlineArrowRightOnRectangle style={{ marginRight: 8 }} />
                {t('logout')}
              </MenuItem>
            </Menu>
          </Box>
        </Box>

        {/* Page Viewport with fluid transition */}
        <Box
          component="main"
          sx={{
            flex: 1,
            p: { xs: 2, sm: 2.5, md: 3.5 },
            maxWidth: 1600,
            width: '100%',
            mx: 'auto',
          }}
        >
          <PageTransition routeKey={location.pathname}>
            <Outlet />
          </PageTransition>
        </Box>
      </Box>
    </Box>
  );
}
