# OPTIVISION PRO — Premium Optical Management System (MERN)

Logiciel SaaS professionnel de gestion destiné aux opticiens indépendants, lunetteries, ateliers de montage et réseaux multi-magasins.

## Architecture Technique

- **Frontend** : React 19 + Vite + TypeScript + Material UI (MUI) + Tailwind CSS + TanStack Query + React Router + React Hook Form + Zod + Recharts + Axios + React Icons (`FaWhatsapp`, `Hi2`) + `xlsx` + `jspdf`.
- **Backend** : Node.js + Express.js + Mongoose (MongoDB) avec moteur document persistant intégré (`data/optivision-db.json`) lorsque `MONGODB_URI` n'est pas configuré.
- **Sécurité** : Hachage `bcryptjs`, JWT en cookie `HttpOnly`, coffre-fort AES-256-GCM pour les accès d'instances provisionnés par le SuperAdmin, contrôle RBAC côté serveur, Helmet, CORS, Rate Limiting sur `/api/auth/login`, Multer sécurisé (type MIME + 5 Mo max), et journal d'audit complet.

## Démarrage rapide

```bash
npm install
npm run dev
```

L'application démarre sur `http://localhost:3000`.

### Variables d'environnement (`.env`)

Voir `.env.example` :
- `MONGODB_URI` : Chaîne de connexion MongoDB Atlas ou locale (optionnel en mode démo embarqué).
- `JWT_SECRET` : Clé secrète de signature des jetons JWT.
- `CREDENTIAL_ENCRYPTION_KEY` : Clé 32 octets pour le chiffrement AES-256-GCM du coffre d'accès SuperAdmin.
- `PORT` : `3000`

## Identifiants de démonstration (générés par le seed initial)

1. **Super Administrateur** (Console Multi-Instances + Traçabilité + Tous les modules) :
   - Identifiant : `admin`
   - Mot de passe : `admin`
2. **Propriétaire Magasin Démo (Instance Officielle)** :
   - Identifiant : `direction@optivision.ma`
   - Mot de passe : `Opti2026!`
3. **Instance Test Prospect pré-créée** :
   - Identifiant : `lumiere@optique.ma`
   - Mot de passe : visible/masquable depuis le panneau SuperAdmin (`Instances & Accès Clients`).

## Fonctionnalités SuperAdmin & Traçabilité

- Création d'espaces clients isolés (`TEST` avec durée configurable ou `OFFICIAL`) avec infos client, identifiant et mot de passe.
- Affichage / masquage sécurisé du mot de passe créé (chaque révélation est tracée dans les logs).
- Déblocage en 1 clic `TEST → OFFICIAL` (avec option de purge des données démo ou conservation).
- Journal complet `Traçabilité & Logs` avec filtrage par statut, action, acteur et export CSV.
