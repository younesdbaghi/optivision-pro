import React from 'react';
import { Box, Card, Grid, Typography } from '@mui/material';
import PageHeader from '../components/PageHeader';
import { InteractiveCard } from '../components/MotionPrimitives';

const SECTIONS = [
  {
    title: '01. Gestion SuperAdmin & Espaces Clients',
    body: "Connectez-vous avec admin / admin pour accéder à la console « Instances & Accès Clients ». Vous pouvez y créer des espaces de test isolés (14 jours par défaut), afficher ou masquer le mot de passe généré sans jamais le perdre, puis débloquer l'espace de TEST vers OFFICIEL en un clic. Chaque action est enregistrée dans « Traçabilité & Logs ».",
  },
  {
    title: '02. Point de Vente (POS) & Stock temps réel',
    body: "Scannez un code-barres ou recherchez un produit par SKU/nom, appliquez une remise (% ou fixe), acceptez un acompte ou un paiement mixte (espèces + carte). La validation décrémente automatiquement le stock, génère la facture PDF et met à jour la caisse ouverte.",
  },
  {
    title: '03. Prescriptions optiques & Confidentialité',
    body: "Les corrections OD/OG (Sphère, Cylindre, Axe, Addition, Écart pupillaire, Hauteur) sont protégées côté serveur par le système RBAC : seuls le Propriétaire, l'Administrateur, le Responsable et l'Opticien habilité peuvent les consulter ou les modifier.",
  },
  {
    title: '04. Commandes clients, Atelier & WhatsApp',
    body: "Suivez l'avancement des montages sur la timeline des commandes et gérez les réparations sur le tableau Kanban. Les boutons WhatsApp ouvrent Click-to-Chat (wa.me) avec numéro normalisé et message pré-rempli depuis vos modèles configurables.",
  },
];

export default function HelpCenterPage() {
  return (
    <Box>
      <PageHeader
        kicker="Base de Connaissances"
        title="Centre d'aide & Documentation métier"
        subtitle="Guide opérationnel OPTIVISION PRO pour les équipes optiques et administrateurs."
      />
      <Grid container spacing={2.5}>
        {SECTIONS.map((s) => (
          <Grid key={s.title} size={{ xs: 12, md: 6 }}>
            <InteractiveCard sx={{ p: 2.5, height: '100%' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
                {s.title}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                {s.body}
              </Typography>
            </InteractiveCard>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
