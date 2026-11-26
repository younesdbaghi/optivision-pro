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
  Drawer,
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
import {
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineEye,
  HiOutlineArrowDownTray,
  HiOutlineArrowUpTray,
  HiOutlineQrCode,
  HiOutlinePhoto,
} from 'react-icons/hi2';
import PageHeader from '../components/PageHeader';
import ConfirmDialog from '../components/ConfirmDialog';
import { BulkActionToolbar, useBulkSelection } from '../components/BulkActionToolbar';
import {
  AnimatedNumber,
  EmptyStatePanel,
  InteractiveCard,
  OpticalImage,
} from '../components/MotionPrimitives';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { exportToCsv, exportToExcel, formatDateTime, formatMoney } from '../utils/formatters';

export const PRODUCT_CATEGORIES = [
  { value: 'MONTURES_OPTIQUES', label: 'Montures optiques' },
  { value: 'LUNETTES_SOLEIL', label: 'Lunettes de soleil' },
  { value: 'VERRES_OPTIQUES', label: 'Verres optiques' },
  { value: 'LENTILLES', label: 'Lentilles' },
  { value: 'ACCESSOIRES', label: 'Accessoires' },
  { value: 'SERVICES', label: 'Services' },
];

const emptyForm = {
  name: '',
  sku: '',
  barcode: '',
  category: 'MONTURES_OPTIQUES',
  subCategory: '',
  brand: '',
  model: '',
  description: '',
  purchasePrice: 0,
  sellingPrice: 0,
  quantity: 0,
  minThreshold: 3,
  color: '',
  material: '',
  shape: '',
  gender: 'Unisexe',
  size: '',
  images: [] as string[],
  frameSpecs: {
    lensWidth: 51,
    lensHeight: 41,
    bridgeWidth: 19,
    templeLength: 145,
    frameType: 'Cerclée',
    frameMaterial: 'Acétate',
  },
  lensSpecs: {
    lensType: 'Unifocal',
    index: '1.60',
    coating: 'Anti-reflets',
    sphere: '',
    cylinder: '',
    addition: '',
    diameter: '70mm',
  },
};

export default function ProductsPage() {
  const { activeInstanceId, activeStoreId, settings } = useAuth();
  const { notify } = useI18n();
  const queryClient = useQueryClient();
  const currency = settings?.currency || 'MAD';

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [detailProduct, setDetailProduct] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [labelTarget, setLabelTarget] = useState<any>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'name;sku;category;brand;purchasePrice;sellingPrice;quantity\nRay-Ban New Wayfarer;MON-RB-2132;MONTURES_OPTIQUES;Ray-Ban;650;1450;6'
  );

  const { data, isLoading } = useQuery({
    queryKey: ['products', search, category, stockFilter, sortBy, activeInstanceId, activeStoreId],
    queryFn: async () =>
      (
        await api.get('/products', {
          params: { search, category, stockFilter, sortBy },
        })
      ).data,
  });

  const products = data?.products || [];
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
  } = useBulkSelection(products.map((p: any) => p._id));

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const { data: res } = await api.post('/products/bulk-delete', { ids: selectedIds });
      notify(`${res.deletedCount ?? selectedIds.length} produit(s) supprimé(s)`);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const handleOpenEdit = (p: any) => {
    setEditingId(p._id);
    setForm({
      ...emptyForm,
      ...p,
      frameSpecs: { ...emptyForm.frameSpecs, ...(p.frameSpecs || {}) },
      lensSpecs: { ...emptyForm.lensSpecs, ...(p.lensSpecs || {}) },
    });
    setDialogOpen(true);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const { data: res } = await api.post('/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({ ...prev, images: [res.url, ...(prev.images || [])] }));
      notify('Image téléversée');
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.sku.trim()) {
      notify('Le nom du produit et le SKU sont obligatoires', 'warning');
      return;
    }
    try {
      if (editingId) {
        await api.put(`/products/${editingId}`, form);
        notify('Produit mis à jour');
      } else {
        await api.post('/products', form);
        notify('Produit ajouté au catalogue');
      }
      setDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/products/${deleteTarget._id}`);
      notify('Produit supprimé');
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleImportCsv = async () => {
    const lines = csvText.trim().split('\n').filter(Boolean);
    if (lines.length < 2) return;
    const headers = lines[0].split(/[;,]/).map((h) => h.trim());
    const items = lines.slice(1).map((line) => {
      const vals = line.split(/[;,]/).map((v) => v.trim());
      const obj: Record<string, any> = {};
      headers.forEach((h, i) => {
        obj[h] = vals[i];
      });
      return obj;
    });
    try {
      const { data: res } = await api.post('/products/import', { items });
      notify(`${res.importedCount} produit(s) importé(s)`);
      setImportOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleExport = (type: 'csv' | 'xlsx') => {
    const rows = products.map((p: any) => ({
      SKU: p.sku,
      CodeBarres: p.barcode,
      Nom: p.name,
      Categorie: p.category,
      SousCategorie: p.subCategory,
      Marque: p.brand,
      PrixAchat: p.purchasePrice,
      PrixVente: p.sellingPrice,
      Marge: p.margin,
      Quantite: p.quantity,
      SeuilMin: p.minThreshold,
    }));
    if (type === 'csv') exportToCsv('produits_optivision.csv', rows);
    else exportToExcel('produits_optivision.xlsx', 'Produits', rows);
  };

  const lowStockCount = products.filter(
    (p: any) => p.category !== 'SERVICES' && p.quantity > 0 && p.quantity <= (p.minThreshold || 3)
  ).length;
  const outStockCount = products.filter(
    (p: any) => p.category !== 'SERVICES' && p.quantity <= 0
  ).length;
  const stockRetailValue = products.reduce(
    (s: number, p: any) => s + (p.category === 'SERVICES' ? 0 : Number(p.sellingPrice || 0) * Math.max(0, Number(p.quantity || 0))),
    0
  );

  return (
    <Box>
      <PageHeader
        kicker="Catalogue & Références"
        title="Gestion des produits optiques"
        subtitle={`${products.length} référence(s) — Montures, solaires, verres, lentilles, accessoires et services atelier.`}
        actions={
          <>
            <Button
              size="small"
              variant="outlined"
              startIcon={<HiOutlineArrowUpTray size={16} />}
              onClick={() => setImportOpen(true)}
            >
              Import CSV
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<HiOutlineArrowDownTray size={16} />}
              onClick={() => handleExport('csv')}
            >
              CSV
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<HiOutlineArrowDownTray size={16} />}
              onClick={() => handleExport('xlsx')}
            >
              Excel
            </Button>
            <Button
              variant="contained"
              startIcon={<HiOutlinePlus size={18} />}
              onClick={handleOpenCreate}
            >
              Nouveau produit
            </Button>
          </>
        }
      />

      {/* KPI Strip */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Références actives</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={products.length} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Valeur vente en stock</Typography>
            <Typography variant="h5" color="primary" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={stockRetailValue} formatter={(n) => formatMoney(n, currency)} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">Sous seuil alerte</Typography>
            <Typography variant="h5" color="warning.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={lowStockCount} />
            </Typography>
          </InteractiveCard>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <InteractiveCard sx={{ p: 2 }}>
            <Typography variant="caption" color="text.secondary">En rupture</Typography>
            <Typography variant="h5" color="error.main" sx={{ fontWeight: 700, mt: 0.4 }}>
              <AnimatedNumber value={outStockCount} />
            </Typography>
          </InteractiveCard>
        </Grid>
      </Grid>

      {/* Filters */}
      <Card sx={{ p: 2, mb: 2.5 }}>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="Rechercher nom, SKU, code-barres, marque..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: 260, flex: 1 }}
          />
          <TextField
            select
            size="small"
            label="Catégorie"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            sx={{ minWidth: 190 }}
          >
            <MenuItem value="ALL">Toutes catégories</MenuItem>
            {PRODUCT_CATEGORIES.map((c) => (
              <MenuItem key={c.value} value={c.value}>
                {c.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Niveau de stock"
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            sx={{ minWidth: 170 }}
          >
            <MenuItem value="ALL">Tous niveaux</MenuItem>
            <MenuItem value="LOW">Sous seuil minimum</MenuItem>
            <MenuItem value="OUT">En rupture (0)</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Tri"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            sx={{ minWidth: 170 }}
          >
            <MenuItem value="">Plus récents</MenuItem>
            <MenuItem value="price_asc">Prix croissant</MenuItem>
            <MenuItem value="price_desc">Prix décroissant</MenuItem>
            <MenuItem value="stock_asc">Stock croissant</MenuItem>
            <MenuItem value="stock_desc">Stock décroissant</MenuItem>
          </TextField>
        </Box>
      </Card>

      {/* Bulk Action Toolbar */}
      <BulkActionToolbar
        selectedCount={selectedCount}
        totalCount={products.length}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onClear={clearSelection}
        onBulkDelete={handleBulkDelete}
        deleting={bulkDeleting}
        entityLabel="produit(s)"
      />

      {/* Products Table */}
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
                    slotProps={{ input: { 'aria-label': 'Tout sélectionner les produits' } }}
                  />
                </TableCell>
                <TableCell>Produit</TableCell>
                <TableCell>SKU / Code</TableCell>
                <TableCell>Catégorie & Marque</TableCell>
                <TableCell align="right">Achat</TableCell>
                <TableCell align="right">Vente</TableCell>
                <TableCell align="right">Marge</TableCell>
                <TableCell align="right">Stock</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!isLoading &&
                products.map((p: any) => (
                  <TableRow key={p._id} hover selected={isSelected(p._id)}>
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={isSelected(p._id)}
                        onChange={() => toggleOne(p._id)}
                        slotProps={{ input: { 'aria-label': `Sélectionner ${p.name}` } }}
                      />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box
                          sx={{
                            width: 48,
                            height: 36,
                            borderRadius: 1.5,
                            overflow: 'hidden',
                            bgcolor: '#F1F5F9',
                            border: '1px solid #E2E8F0',
                            flexShrink: 0,
                          }}
                        >
                          <OpticalImage
                            src={p.images?.[0]}
                            alt={p.name}
                            category={p.category}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        </Box>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {p.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {p.color || p.subCategory || '—'}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" className="font-mono-tabular" sx={{ fontSize: "0.78rem" }}>
                        {p.sku}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" className="font-mono-tabular">
                        {p.barcode || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{p.brand || '—'}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {PRODUCT_CATEGORIES.find((c) => c.value === p.category)?.label}
                      </Typography>
                    </TableCell>
                    <TableCell align="right" className="tabular-nums">
                      {formatMoney(p.purchasePrice, currency)}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums" sx={{ fontWeight: 700 }}>
                      {formatMoney(p.sellingPrice, currency)}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums" sx={{ color: '#16A34A' }}>
                      {formatMoney(p.margin, currency)}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums">
                      <Typography
                        variant="body2"
                        sx={{ fontWeight: 700, 
                          color:
                            p.category === 'SERVICES'
                              ? '#64748B'
                              : p.quantity <= 0
                              ? '#DC2626'
                              : p.quantity <= (p.minThreshold || 3)
                              ? '#D97706'
                              : '#0F172A',
                        }}
                      >
                        {p.category === 'SERVICES' ? '∞' : p.quantity}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Détails complets">
                        <IconButton size="small" onClick={() => setDetailProduct(p)}>
                          <HiOutlineEye size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Étiquette code-barres">
                        <IconButton size="small" onClick={() => setLabelTarget(p)}>
                          <HiOutlineQrCode size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => handleOpenEdit(p)}>
                          <HiOutlinePencilSquare size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton size="small" color="error" onClick={() => setDeleteTarget(p)}>
                          <HiOutlineTrash size={16} />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              {!isLoading && products.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} sx={{ py: 3 }}>
                    <EmptyStatePanel
                      icon={<HiOutlinePhoto size={26} />}
                      title="Aucune référence trouvée"
                      subtitle="Ajustez vos filtres ou ajoutez une nouvelle référence optique au catalogue."
                      action={
                        <Button variant="contained" size="small" onClick={handleOpenCreate}>
                          Ajouter un produit
                        </Button>
                      }
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingId ? 'Modifier le produit optique' : 'Nouveau produit optique'}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 0.25 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                required
                label="Nom du produit"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField
                fullWidth
                required
                label="SKU"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField
                fullWidth
                label="Code-barres"
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                fullWidth
                label="Catégorie"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <MenuItem key={c.value} value={c.value}>
                    {c.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                label="Sous-catégorie"
                value={form.subCategory}
                onChange={(e) => setForm({ ...form, subCategory: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                label="Marque"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
              />
            </Grid>

            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                fullWidth
                type="number"
                label={`Prix d'achat (${currency})`}
                value={form.purchasePrice}
                onChange={(e) => setForm({ ...form, purchasePrice: Number(e.target.value) })}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                fullWidth
                type="number"
                label={`Prix de vente (${currency})`}
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: Number(e.target.value) })}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                fullWidth
                type="number"
                label="Quantité en stock"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                fullWidth
                type="number"
                label="Seuil minimum"
                value={form.minThreshold}
                onChange={(e) => setForm({ ...form, minThreshold: Number(e.target.value) })}
              />
            </Grid>

            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                fullWidth
                label="Couleur"
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                fullWidth
                label="Matière"
                value={form.material}
                onChange={(e) => setForm({ ...form, material: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                fullWidth
                label="Forme"
                value={form.shape}
                onChange={(e) => setForm({ ...form, shape: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                select
                fullWidth
                label="Genre"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <MenuItem value="Homme">Homme</MenuItem>
                <MenuItem value="Femme">Femme</MenuItem>
                <MenuItem value="Enfant">Enfant</MenuItem>
                <MenuItem value="Unisexe">Unisexe</MenuItem>
              </TextField>
            </Grid>

            {(form.category === 'MONTURES_OPTIQUES' || form.category === 'LUNETTES_SOLEIL') && (
              <>
                <Grid size={{ xs: 12 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Dimensions techniques monture (mm)
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Largeur verre"
                    value={form.frameSpecs.lensWidth}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        frameSpecs: { ...form.frameSpecs, lensWidth: Number(e.target.value) },
                      })
                    }
                  />
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Hauteur verre"
                    value={form.frameSpecs.lensHeight}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        frameSpecs: { ...form.frameSpecs, lensHeight: Number(e.target.value) },
                      })
                    }
                  />
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Pont"
                    value={form.frameSpecs.bridgeWidth}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        frameSpecs: { ...form.frameSpecs, bridgeWidth: Number(e.target.value) },
                      })
                    }
                  />
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Branches"
                    value={form.frameSpecs.templeLength}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        frameSpecs: { ...form.frameSpecs, templeLength: Number(e.target.value) },
                      })
                    }
                  />
                </Grid>
              </>
            )}

            {form.category === 'VERRES_OPTIQUES' && (
              <>
                <Grid size={{ xs: 12 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Spécifications techniques verre
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <TextField
                    fullWidth
                    label="Type de verre"
                    value={form.lensSpecs.lensType}
                    onChange={(e) =>
                      setForm({ ...form, lensSpecs: { ...form.lensSpecs, lensType: e.target.value } })
                    }
                  />
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <TextField
                    fullWidth
                    label="Indice"
                    value={form.lensSpecs.index}
                    onChange={(e) =>
                      setForm({ ...form, lensSpecs: { ...form.lensSpecs, index: e.target.value } })
                    }
                  />
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <TextField
                    fullWidth
                    label="Traitement"
                    value={form.lensSpecs.coating}
                    onChange={(e) =>
                      setForm({ ...form, lensSpecs: { ...form.lensSpecs, coating: e.target.value } })
                    }
                  />
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <TextField
                    fullWidth
                    label="Diamètre"
                    value={form.lensSpecs.diameter}
                    onChange={(e) =>
                      setForm({ ...form, lensSpecs: { ...form.lensSpecs, diameter: e.target.value } })
                    }
                  />
                </Grid>
              </>
            )}

            <Grid size={{ xs: 12 }}>
              <Box
                sx={{
                  p: 1.75,
                  borderRadius: 2,
                  bgcolor: '#F8FAFC',
                  border: '1px solid rgba(148,163,184,0.2)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 2,
                }}
              >
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Marge brute unitaire estimée
                  </Typography>
                  <Typography
                    variant="subtitle1"
                    className="tabular-nums"
                    sx={{
                      fontWeight: 700,
                      color:
                        Number(form.sellingPrice || 0) - Number(form.purchasePrice || 0) >= 0
                          ? '#059669'
                          : '#DC2626',
                    }}
                  >
                    {formatMoney(
                      Number(form.sellingPrice || 0) - Number(form.purchasePrice || 0),
                      currency
                    )}
                    {Number(form.sellingPrice || 0) > 0 &&
                      ` (${Math.round(
                        ((Number(form.sellingPrice || 0) - Number(form.purchasePrice || 0)) /
                          Number(form.sellingPrice || 1)) *
                          100
                      )}%)`}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Button component="label" variant="outlined" startIcon={<HiOutlinePhoto size={18} />}>
                    Ajouter une photo
                    <input type="file" hidden accept="image/*" onChange={handleUploadImage} />
                  </Button>
                  <Typography variant="caption" color="text.secondary">
                    {form.images?.length || 0} photo(s)
                  </Typography>
                </Box>
              </Box>
              {form.images && form.images.length > 0 && (
                <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', mt: 1.5 }}>
                  {form.images.map((imgUrl, idx) => (
                    <Box
                      key={idx}
                      sx={{
                        position: 'relative',
                        width: 72,
                        height: 54,
                        borderRadius: 1.5,
                        overflow: 'hidden',
                        border: '1px solid #CBD5E1',
                      }}
                    >
                      <img
                        src={imgUrl}
                        alt={`Produit ${idx + 1}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <IconButton
                        size="small"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            images: prev.images.filter((_, i) => i !== idx),
                          }))
                        }
                        sx={{
                          position: 'absolute',
                          top: 2,
                          right: 2,
                          bgcolor: 'rgba(15,23,42,0.72)',
                          color: '#FFF',
                          p: 0.25,
                          '&:hover': { bgcolor: '#DC2626' },
                        }}
                      >
                        <HiOutlineTrash size={12} />
                      </IconButton>
                    </Box>
                  ))}
                </Box>
              )}
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialogOpen(false)} color="inherit">
            Annuler
          </Button>
          <Button variant="contained" onClick={handleSave}>
            Enregistrer
          </Button>
        </DialogActions>
      </Dialog>

      {/* Product Detail Drawer */}
      <Drawer
        anchor="right"
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        slotProps={{ paper: { sx: { width: { xs: '100%', sm: 440 }, p: 3 } } }}
      >
        {detailProduct && (
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {detailProduct.name}
            </Typography>
            <Typography variant="caption" color="text.secondary" className="font-mono-tabular">
              {detailProduct.sku} · {detailProduct.barcode}
            </Typography>
            {detailProduct.images?.[0] && (
              <Box sx={{ mt: 2, borderRadius: 2, overflow: 'hidden', border: '1px solid #E2E8F0' }}>
                <img
                  src={detailProduct.images[0]}
                  alt={detailProduct.name}
                  style={{ width: '100%', height: 210, objectFit: 'cover' }}
                />
              </Box>
            )}
            <Box sx={{ mt: 2.5, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
              <Box>
                <Typography variant="caption" color="text.secondary">Prix d'achat</Typography>
                <Typography variant="body1" className="tabular-nums" sx={{ fontWeight: 600 }}>
                  {formatMoney(detailProduct.purchasePrice, currency)}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Prix de vente</Typography>
                <Typography variant="body1" color="primary" className="tabular-nums" sx={{ fontWeight: 700 }}>
                  {formatMoney(detailProduct.sellingPrice, currency)}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Marge unitaire</Typography>
                <Typography variant="body1" color="success.main" className="tabular-nums" sx={{ fontWeight: 600 }}>
                  {formatMoney(detailProduct.margin, currency)}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Quantité</Typography>
                <Typography variant="body1" className="tabular-nums" sx={{ fontWeight: 700 }}>
                  {detailProduct.quantity} (seuil {detailProduct.minThreshold})
                </Typography>
              </Box>
            </Box>
            {detailProduct.frameSpecs && (
              <Box sx={{ mt: 2.5, p: 1.5, bgcolor: '#F8FAFC', borderRadius: 2, border: '1px solid #E2E8F0' }}>
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  Calibre & Monture
                </Typography>
                <Typography variant="body2" className="font-mono-tabular" sx={{ mt: 0.5 }}>
                  {detailProduct.frameSpecs.lensWidth} □ {detailProduct.frameSpecs.bridgeWidth} — {detailProduct.frameSpecs.templeLength} mm · {detailProduct.frameSpecs.frameType}
                </Typography>
              </Box>
            )}
            <Box sx={{ mt: 2.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700,  mb: 1 }}>
                Historique des modifications
              </Typography>
              {(detailProduct.editHistory || []).map((h: any, idx: number) => (
                <Typography key={idx} variant="caption" color="text.secondary" sx={{ display: "block",  mb: 0.5 }}>
                  {formatDateTime(h.date)} · {h.actor} — {h.note}
                </Typography>
              ))}
            </Box>
          </Box>
        )}
      </Drawer>

      {/* Barcode / Label Print Modal */}
      <Dialog open={Boolean(labelTarget)} onClose={() => setLabelTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Étiquette optique code-barres</DialogTitle>
        <DialogContent>
          {labelTarget && (
            <Box
              sx={{
                border: '1px dashed #94A3B8',
                p: 2.5,
                borderRadius: 2,
                textAlign: 'center',
                bgcolor: '#FFFFFF',
              }}
            >
              <Typography variant="caption" sx={{ fontWeight: 700 }}>
                OPTIVISION PRO · {labelTarget.brand}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700,  mt: 0.5 }}>
                {labelTarget.name}
              </Typography>
              <Typography variant="h6" color="primary" className="tabular-nums" sx={{ fontWeight: 800,  my: 1 }}>
                {formatMoney(labelTarget.sellingPrice, currency)}
              </Typography>
              <Box
                sx={{
                  height: 36,
                  background:
                    'repeating-linear-gradient(90deg, #0F172A 0 2px, #FFF 2px 4px, #0F172A 4px 7px, #FFF 7px 9px)',
                  mx: 'auto',
                  width: 190,
                  mb: 0.75,
                }}
              />
              <Typography variant="caption" className="font-mono-tabular">
                {labelTarget.barcode || labelTarget.sku}
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLabelTarget(null)} color="inherit">
            Fermer
          </Button>
          <Button variant="contained" onClick={() => window.print()}>
            Imprimer l'étiquette
          </Button>
        </DialogActions>
      </Dialog>

      {/* CSV Import Modal */}
      <Dialog open={importOpen} onClose={() => setImportOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Import CSV rapide de produits</DialogTitle>
        <DialogContent>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block",  mb: 1.5 }}>
            Collez vos lignes CSV séparées par point-virgule (en-têtes : name;sku;category;brand;purchasePrice;sellingPrice;quantity).
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            sx={{ fontFamily: 'monospace' }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImportOpen(false)} color="inherit">
            Annuler
          </Button>
          <Button variant="contained" onClick={handleImportCsv}>
            Importer
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer ce produit ?"
        message={`Confirmez-vous la suppression de "${deleteTarget?.name}" (${deleteTarget?.sku}) ?`}
        confirmLabel="Supprimer"
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </Box>
  );
}
