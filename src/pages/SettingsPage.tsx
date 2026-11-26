import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  Divider,
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import PageHeader from '../components/PageHeader';
import ConfirmDialog from '../components/ConfirmDialog';
import { api, getApiError } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { Language, useI18n } from '../contexts/I18nContext';

export default function SettingsPage() {
  const { settings, user, refreshMe } = useAuth();
  const { notify, setLang } = useI18n();
  const queryClient = useQueryClient();

  const [resetOpen, setResetOpen] = useState(false);
  const [form, setForm] = useState({
    companyName: '',
    address: '',
    phone: '',
    email: '',
    currency: 'MAD',
    taxRate: 20,
    invoicePrefix: 'FAC',
    quotePrefix: 'DEV',
    lowStockDefaultThreshold: 3,
    language: 'fr' as Language,
    whatsappTemplates: {
      orderReady: '',
      appointmentReminder: '',
      orderDelay: '',
      orderSummary: '',
    },
  });

  useEffect(() => {
    if (settings) {
      setForm({
        companyName: settings.companyName || '',
        address: settings.address || '',
        phone: settings.phone || '',
        email: settings.email || '',
        currency: settings.currency || 'MAD',
        taxRate: settings.taxRate ?? 20,
        invoicePrefix: settings.invoicePrefix || 'FAC',
        quotePrefix: settings.quotePrefix || 'DEV',
        lowStockDefaultThreshold: settings.lowStockDefaultThreshold ?? 3,
        language: settings.language || 'fr',
        whatsappTemplates: {
          orderReady: settings.whatsappTemplates?.orderReady || '',
          appointmentReminder: settings.whatsappTemplates?.appointmentReminder || '',
          orderDelay: settings.whatsappTemplates?.orderDelay || '',
          orderSummary: settings.whatsappTemplates?.orderSummary || '',
        },
      });
    }
  }, [settings]);

  const handleSave = async () => {
    try {
      await api.put('/settings', form);
      setLang(form.language);
      await refreshMe();
      notify('Paramètres enregistrés');
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  const handleDownloadBackup = async () => {
    const { data } = await api.get('/settings/backup');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `optivision_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Sauvegarde JSON téléchargée');
  };

  const handleResetDemo = async () => {
    try {
      await api.post('/superadmin/reset-demo');
      notify('Données de démonstration réinitialisées');
      setResetOpen(false);
      await queryClient.invalidateQueries();
      await refreshMe();
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        kicker="Préférences & Internationalisation"
        title="Paramètres & Configuration"
        subtitle="Devise (MAD, EUR...), fiscalité, langue (FR / AR RTL / EN), modèles WhatsApp et sauvegardes."
        actions={
          <>
            <Button variant="outlined" onClick={handleDownloadBackup}>
              Télécharger Sauvegarde JSON
            </Button>
            <Button variant="contained" onClick={handleSave}>
              Enregistrer
            </Button>
          </>
        }
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ p: 2.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700,  mb: 2 }}>
              Identité magasin & Paramètres fiscaux
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12 }}>
                <TextField fullWidth label="Nom commercial" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 6 }}>
                <TextField fullWidth label="Téléphone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 6 }}>
                <TextField fullWidth label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField fullWidth label="Adresse" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField select fullWidth label="Devise" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                  <MenuItem value="MAD">MAD (Dirham)</MenuItem>
                  <MenuItem value="EUR">EUR (€)</MenuItem>
                  <MenuItem value="USD">USD ($)</MenuItem>
                  <MenuItem value="CHF">CHF</MenuItem>
                  <MenuItem value="GBP">GBP (£)</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField fullWidth type="number" label="TVA (%)" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField select fullWidth label="Langue interface" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value as Language })}>
                  <MenuItem value="fr">Français (Défaut)</MenuItem>
                  <MenuItem value="ar">العربية (RTL)</MenuItem>
                  <MenuItem value="en">English</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 4 }}>
                <TextField fullWidth label="Préfixe Facture" value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 4 }}>
                <TextField fullWidth label="Préfixe Devis" value={form.quotePrefix} onChange={(e) => setForm({ ...form, quotePrefix: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 4 }}>
                <TextField fullWidth type="number" label="Seuil stock défaut" value={form.lowStockDefaultThreshold} onChange={(e) => setForm({ ...form, lowStockDefaultThreshold: Number(e.target.value) })} />
              </Grid>
            </Grid>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ p: 2.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700,  mb: 0.5 }}>
              Modèles de messages WhatsApp Click-to-Chat
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block",  mb: 2 }}>
              Variables disponibles : {'{client}'}, {'{orderNumber}'}, {'{store}'}, {'{date}'}, {'{time}'}, {'{type}'}.
            </Typography>
            <TextField
              fullWidth
              multiline
              rows={2}
              label="Commande prête"
              value={form.whatsappTemplates.orderReady}
              onChange={(e) =>
                setForm({
                  ...form,
                  whatsappTemplates: { ...form.whatsappTemplates, orderReady: e.target.value },
                })
              }
              sx={{ mb: 2 }}
            />
            <TextField
              fullWidth
              multiline
              rows={2}
              label="Rappel de rendez-vous"
              value={form.whatsappTemplates.appointmentReminder}
              onChange={(e) =>
                setForm({
                  ...form,
                  whatsappTemplates: { ...form.whatsappTemplates, appointmentReminder: e.target.value },
                })
              }
              sx={{ mb: 2 }}
            />
            <TextField
              fullWidth
              multiline
              rows={2}
              label="Information de retard"
              value={form.whatsappTemplates.orderDelay}
              onChange={(e) =>
                setForm({
                  ...form,
                  whatsappTemplates: { ...form.whatsappTemplates, orderDelay: e.target.value },
                })
              }
            />

            {user?.role === 'SUPER_ADMIN' && (
              <>
                <Divider sx={{ my: 2.5 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box>
                    <Typography variant="subtitle2" color="error" sx={{ fontWeight: 700 }}>
                      Réinitialisation des données de démonstration
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Réservé au Super Administrateur. Restaure les 54 produits, 22 clients et ventes démo.
                    </Typography>
                  </Box>
                  <Button variant="outlined" color="error" onClick={() => setResetOpen(true)}>
                    Réinitialiser Démo
                  </Button>
                </Box>
              </>
            )}
          </Card>
        </Grid>
      </Grid>

      <ConfirmDialog
        open={resetOpen}
        title="Réinitialiser les données de démonstration ?"
        message="Cette action remplace les données métier de l'instance active par le jeu de démonstration optique complet."
        confirmLabel="Réinitialiser"
        onClose={() => setResetOpen(false)}
        onConfirm={handleResetDemo}
      />
    </Box>
  );
}
