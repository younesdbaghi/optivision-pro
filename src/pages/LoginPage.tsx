import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material';
import { motion } from 'motion/react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineLockClosed,
  HiOutlineUser,
} from 'react-icons/hi2';
import { useAuth } from '../contexts/AuthContext';
import { api, getApiError } from '../services/api';
import { useI18n } from '../contexts/I18nContext';
import { LUXURY_EASE } from '../components/MotionPrimitives';

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Identifiant ou email requis'),
  password: z.string().min(1, 'Mot de passe requis'),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuth();
  const { notify } = useI18n();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
      rememberMe: true,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setErrorMsg('');
    try {
      await login(values.identifier, values.password, values.rememberMe);
      notify('Connexion réussie. Bienvenue dans OPTIVISION PRO.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(getApiError(err));
    }
  };

  const handleForgotSubmit = async () => {
    try {
      const { data } = await api.post('/auth/forgot-password', { email: forgotEmail });
      notify(data.message, 'info');
      setForgotOpen(false);
      setForgotEmail('');
    } catch (err) {
      notify(getApiError(err), 'error');
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: '1.12fr 0.88fr' },
        bgcolor: '#F5F7FB',
      }}
    >
      {/* Left Luxury Optical Atelier Showcase Panel */}
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          bgcolor: '#070B19',
          color: '#FFFFFF',
          p: { xs: 4, lg: 7 },
          display: { xs: 'none', lg: 'flex' },
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderRight: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {/* Background boutique optical image with measured contrast scrim */}
        <Box
          component="img"
          src="/src/assets/images/luxury_optical_atelier_1794674589051.jpg"
          alt="Atelier Optique OPTIVISION PRO"
          referrerPolicy="no-referrer"
          sx={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.34,
            transform: 'scale(1.03)',
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(155deg, rgba(7, 11, 25, 0.92) 0%, rgba(11, 19, 43, 0.78) 52%, rgba(7, 11, 25, 0.96) 100%)',
          }}
        />

        {/* Brand Header */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: LUXURY_EASE }}
          style={{ position: 'relative', zIndex: 1 }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
            <Box
              component="img"
              src="/assets/aistudio/image-removebg-preview__3__adb59d99.png"
              alt="OPTIVISION PRO"
              sx={{
                width: 44,
                height: 44,
                objectFit: 'contain',
                bgcolor: '#FFFFFF',
                borderRadius: '11px',
                p: 0.65,
                boxShadow: '0 6px 20px rgba(37, 99, 235, 0.35)',
              }}
            />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: '-0.015em', lineHeight: 1.1 }}>
                OPTIVISION PRO
              </Typography>
              <Typography variant="caption" sx={{ color: '#94A3B8', letterSpacing: '0.04em', fontSize: '0.7rem' }}>
                THE FUTURE OF OPTICAL MANAGEMENT
              </Typography>
            </Box>
          </Box>
        </motion.div>

        {/* Center Editorial Copy */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: LUXURY_EASE }}
          style={{ position: 'relative', zIndex: 1, maxWidth: 540 }}
        >
          <Typography
            variant="h2"
            sx={{
              fontWeight: 700,
              fontSize: { lg: '2.55rem', xl: '2.9rem' },
              lineHeight: 1.12,
              mb: 2.5,
              color: '#F8FAFC',
            }}
          >
            La précision clinique et commerciale au service des maisons d’optique.
          </Typography>
          <Typography variant="body1" sx={{ color: '#CBD5E1', lineHeight: 1.7, mb: 4.5, maxWidth: 480 }}>
            Orchestrer votre catalogue de montures, verres techniques, ordonnances visuelles, atelier de montage, caisse POS et réseaux multi-succursales depuis une plateforme unifiée.
          </Typography>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 3,
              pt: 3,
              borderTop: '1px solid rgba(255,255,255,0.12)',
            }}
          >
            <Box>
              <Typography variant="subtitle2" sx={{ color: '#38BDF8', fontWeight: 600 }}>
                Sécurité & Traçabilité
              </Typography>
              <Typography variant="caption" sx={{ color: '#CBD5E1', display: 'block', mt: 0.5, lineHeight: 1.5 }}>
                Sessions chiffrées, contrôle d’accès par rôle et journalisation complète des prescriptions et ventes.
              </Typography>
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ color: '#38BDF8', fontWeight: 600 }}>
                Multi-Magasins & Atelier
              </Typography>
              <Typography variant="caption" sx={{ color: '#CBD5E1', display: 'block', mt: 0.5, lineHeight: 1.5 }}>
                Pilotage temps réel des stocks par succursale, suivi Kanban de montage et notifications WhatsApp.
              </Typography>
            </Box>
          </Box>
        </motion.div>

        <Typography variant="caption" sx={{ position: 'relative', zIndex: 1, color: '#94A3B8' }}>
          OPTIVISION PRO · Espace Professionnel Privé
        </Typography>
      </Box>

      {/* Right Private Login Surface */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2.5, sm: 5 },
          background:
            'radial-gradient(circle at 80% 20%, rgba(37, 99, 235, 0.06) 0%, transparent 55%), #F5F7FB',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: LUXURY_EASE }}
          style={{ width: '100%', maxWidth: 440 }}
        >
          <Card
            sx={{
              p: { xs: 3, sm: 4.5 },
              borderRadius: 4,
              border: '1px solid rgba(15, 23, 42, 0.08)',
              boxShadow: '0 24px 60px -18px rgba(15, 23, 42, 0.14)',
              bgcolor: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(16px)',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, mb: 3.5 }}>
              <Box
                component="img"
                src="/assets/aistudio/image-removebg-preview__3__adb59d99.png"
                alt="OPTIVISION PRO"
                sx={{ width: 42, height: 42, objectFit: 'contain' }}
              />
              <Box>
                <Typography variant="h5" color="#0F172A" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                  Connexion Administrateur
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                  Accédez à votre espace privé de gestion optique
                </Typography>
              </Box>
            </Box>

            {errorMsg && (
              <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2.5 }}>
                {errorMsg}
              </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
              <TextField
                fullWidth
                label="Identifiant ou Email"
                placeholder="Identifiant professionnel"
                margin="normal"
                {...register('identifier')}
                error={Boolean(errors.identifier)}
                helperText={errors.identifier?.message}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <HiOutlineUser size={18} color="#64748B" />
                      </InputAdornment>
                    ),
                  },
                }}
              />

              <TextField
                fullWidth
                label="Mot de passe"
                type={showPassword ? 'text' : 'password'}
                margin="normal"
                {...register('password')}
                error={Boolean(errors.password)}
                helperText={errors.password?.message}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <HiOutlineLockClosed size={18} color="#64748B" />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          aria-label="Afficher ou masquer le mot de passe"
                          onClick={() => setShowPassword((s) => !s)}
                          edge="end"
                          size="small"
                        >
                          {showPassword ? <HiOutlineEyeSlash size={18} /> : <HiOutlineEye size={18} />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', my: 1.25 }}>
                <FormControlLabel
                  control={<Checkbox defaultChecked size="small" {...register('rememberMe')} />}
                  label={<Typography variant="body2">Rester connecté</Typography>}
                />
                <Button
                  size="small"
                  variant="text"
                  onClick={() => setForgotOpen(true)}
                  sx={{ fontSize: '0.8rem' }}
                >
                  Mot de passe oublié ?
                </Button>
              </Box>

              <Button
                type="submit"
                fullWidth
                variant="contained"
                size="large"
                disabled={isSubmitting}
                sx={{ mt: 1.5, py: 1.35, fontSize: '0.95rem' }}
              >
                {isSubmitting ? 'Vérification en cours...' : 'Se connecter'}
              </Button>
            </Box>
          </Card>
        </motion.div>
      </Box>

      {/* Forgot Password Dialog */}
      <Dialog open={forgotOpen} onClose={() => setForgotOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Réinitialisation du mot de passe</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Saisissez votre identifiant ou adresse email. Votre demande sera enregistrée dans le journal de sécurité pour validation par l’administrateur.
          </Typography>
          <TextField
            fullWidth
            label="Email ou identifiant"
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setForgotOpen(false)} color="inherit">
            Annuler
          </Button>
          <Button onClick={handleForgotSubmit} variant="contained">
            Envoyer la demande
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
