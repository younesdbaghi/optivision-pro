import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  Divider,
  Drawer,
  Grid,
  MenuItem,
  Skeleton,
  TextField,
  Typography,
} from '@mui/material';
import { motion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import {
  HiOutlineEye,
  HiOutlineMagnifyingGlass,
  HiOutlineShoppingCart,
} from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import {
  EmptyStatePanel,
  InteractiveCard,
  LUXURY_EASE,
  OpticalImage,
} from '../components/MotionPrimitives';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { formatMoney } from '../utils/formatters';
import { PRODUCT_CATEGORIES } from './ProductsPage';

export default function CatalogPage() {
  const navigate = useNavigate();
  const { settings, activeInstanceId, activeStoreId } = useAuth();
  const currency = settings?.currency || 'MAD';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [gender, setGender] = useState('ALL');
  const [selectedProduct, setSelectedProduct] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['catalog-products', search, category, activeInstanceId, activeStoreId],
    queryFn: async () =>
      (await api.get('/products', { params: { search, category } })).data,
  });

  const products = (data?.products || []).filter(
    (p: any) => gender === 'ALL' || p.gender === gender
  );

  return (
    <Box>
      <PageHeader
        kicker="Showroom & Collections"
        title="Catalogue optique visuel"
        subtitle="Consultez vos montures, solaires, verres techniques, lentilles et accessoires avec calibres et disponibilités en direct."
        actions={
          <Button
            variant="contained"
            startIcon={<HiOutlineShoppingCart size={17} />}
            onClick={() => navigate('/sales')}
          >
            Ouvrir la caisse POS
          </Button>
        }
      />

      {/* Filter Toolbar */}
      <Card sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              size="small"
              placeholder="Rechercher par modèle, marque, SKU ou matière..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ minWidth: 260, flex: 1 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <HiOutlineMagnifyingGlass
                      size={17}
                      color="#64748B"
                      style={{ marginRight: 8, flexShrink: 0 }}
                    />
                  ),
                },
              }}
            />
            <TextField
              select
              size="small"
              label="Genre"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              sx={{ minWidth: 155 }}
            >
              <MenuItem value="ALL">Tous genres</MenuItem>
              <MenuItem value="Homme">Homme</MenuItem>
              <MenuItem value="Femme">Femme</MenuItem>
              <MenuItem value="Enfant">Enfant</MenuItem>
              <MenuItem value="Unisexe">Unisexe</MenuItem>
            </TextField>
          </Box>

          {/* Segmented Category Pills */}
          <Box
            sx={{
              display: 'flex',
              gap: 0.6,
              flexWrap: 'wrap',
              p: 0.5,
              borderRadius: 2.5,
              bgcolor: 'rgba(15, 23, 42, 0.04)',
            }}
          >
            {[{ value: 'ALL', label: 'Tout le catalogue' }, ...PRODUCT_CATEGORIES].map((cat) => {
              const active = category === cat.value;
              return (
                <Button
                  key={cat.value}
                  size="small"
                  onClick={() => setCategory(cat.value)}
                  sx={{
                    position: 'relative',
                    minHeight: 32,
                    px: 1.5,
                    fontSize: '0.78rem',
                    color: active ? '#0F172A' : '#475569',
                    bgcolor: 'transparent',
                    '&:hover': { bgcolor: 'transparent', color: '#0F172A' },
                  }}
                >
                  {active && (
                    <motion.div
                      layoutId="catalog-cat-pill"
                      transition={{ duration: 0.2, ease: LUXURY_EASE }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 8,
                        backgroundColor: '#FFFFFF',
                        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
                        zIndex: 0,
                      }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 1 }}>{cat.label}</span>
                </Button>
              );
            })}
          </Box>
        </Box>
      </Card>

      {isLoading ? (
        <Grid container spacing={2.5}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <Grid key={i} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
              <Card sx={{ overflow: 'hidden' }}>
                <Skeleton variant="rectangular" height={195} />
                <Box sx={{ p: 2 }}>
                  <Skeleton width="45%" height={16} />
                  <Skeleton width="85%" height={22} sx={{ mt: 0.75 }} />
                  <Skeleton width="60%" height={18} sx={{ mt: 1.5 }} />
                </Box>
              </Card>
            </Grid>
          ))}
        </Grid>
      ) : products.length === 0 ? (
        <Card>
          <EmptyStatePanel
            title="Aucune référence optique trouvée"
            description="Modifiez vos filtres de recherche ou réinitialisez la catégorie pour afficher tout le catalogue."
            actionLabel="Réinitialiser les filtres"
            onAction={() => {
              setSearch('');
              setCategory('ALL');
              setGender('ALL');
            }}
          />
        </Card>
      ) : (
        <Grid container spacing={2.5}>
          {products.map((p: any, idx: number) => (
            <Grid key={p._id} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
              <InteractiveCard
                delay={Math.min(idx * 0.025, 0.25)}
                onClick={() => setSelectedProduct(p)}
                sx={{
                  overflow: 'hidden',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <Box sx={{ borderBottom: '1px solid rgba(15, 23, 42, 0.06)' }}>
                  <OpticalImage src={p.images?.[0]} alt={p.name} height={195} />
                </Box>
                <Box
                  sx={{
                    p: 2.25,
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      {p.brand} · {p.subCategory || p.category}
                    </Typography>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 0.35, mb: 0.75, lineHeight: 1.3 }}>
                      {p.name}
                    </Typography>
                    {p.frameSpecs && (
                      <Typography variant="caption" color="text.secondary" className="font-mono-tabular" sx={{ display: 'block' }}>
                        Calibre {p.frameSpecs.lensWidth} □ {p.frameSpecs.bridgeWidth} — {p.frameSpecs.templeLength}
                      </Typography>
                    )}
                    {p.lensSpecs && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        Indice {p.lensSpecs.index} · {p.lensSpecs.coating}
                      </Typography>
                    )}
                  </Box>

                  <Box
                    sx={{
                      mt: 2,
                      pt: 1.5,
                      borderTop: '1px solid rgba(15, 23, 42, 0.06)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <Typography variant="subtitle1" color="primary" className="tabular-nums" sx={{ fontWeight: 700 }}>
                      {formatMoney(p.sellingPrice, currency)}
                    </Typography>
                    <Typography
                      variant="caption"
                      className="tabular-nums"
                      sx={{
                        fontWeight: 700,
                        color:
                          p.category === 'SERVICES'
                            ? '#64748B'
                            : p.quantity <= 0
                            ? '#DC2626'
                            : p.quantity <= 3
                            ? '#D97706'
                            : '#16A34A',
                      }}
                    >
                      {p.category === 'SERVICES'
                        ? 'Prestation'
                        : p.quantity <= 0
                        ? 'Rupture'
                        : `${p.quantity} en stock`}
                    </Typography>
                  </Box>
                </Box>
              </InteractiveCard>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Quick Optical Specification Drawer */}
      <Drawer
        anchor="right"
        open={Boolean(selectedProduct)}
        onClose={() => setSelectedProduct(null)}
        slotProps={{ paper: { sx: { width: { xs: '100%', sm: 420 }, p: 3 } } }}
      >
        {selectedProduct && (
          <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
            <Box>
              <Typography variant="caption" color="primary" sx={{ fontWeight: 600 }}>
                {selectedProduct.brand} · {selectedProduct.sku}
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 700, mt: 0.35, mb: 2 }}>
                {selectedProduct.name}
              </Typography>
              <OpticalImage
                src={selectedProduct.images?.[0]}
                alt={selectedProduct.name}
                height={220}
                borderRadius={3}
                zoomOnHover={false}
              />
              <Box sx={{ mt: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="h5" color="primary" className="tabular-nums" sx={{ fontWeight: 700 }}>
                  {formatMoney(selectedProduct.sellingPrice, currency)}
                </Typography>
                <Typography variant="body2" color="text.secondary" className="tabular-nums">
                  {selectedProduct.category === 'SERVICES'
                    ? 'Service atelier'
                    : `Stock disponible : ${selectedProduct.quantity}`}
                </Typography>
              </Box>
              <Divider sx={{ my: 2 }} />
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.6 }}>
                {selectedProduct.description || 'Référence optique certifiée.'}
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                <Box>
                  <Typography variant="caption" color="text.secondary">Couleur</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{selectedProduct.color || '—'}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Matière</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{selectedProduct.material || '—'}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Forme / Genre</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {selectedProduct.shape || '—'} · {selectedProduct.gender || 'Unisexe'}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Code-barres</Typography>
                  <Typography variant="body2" className="font-mono-tabular" sx={{ fontWeight: 600 }}>
                    {selectedProduct.barcode || '—'}
                  </Typography>
                </Box>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 1.25, pt: 2, borderTop: '1px solid rgba(15,23,42,0.08)' }}>
              <Button fullWidth variant="outlined" onClick={() => navigate('/products')} startIcon={<HiOutlineEye size={17} />}>
                Fiche produit
              </Button>
              <Button
                fullWidth
                variant="contained"
                onClick={() => navigate(`/sales?sku=${encodeURIComponent(selectedProduct.sku)}`)}
                startIcon={<HiOutlineShoppingCart size={17} />}
              >
                Vendre au POS
              </Button>
            </Box>
          </Box>
        )}
      </Drawer>
    </Box>
  );
}
