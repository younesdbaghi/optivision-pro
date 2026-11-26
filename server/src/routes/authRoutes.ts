import { Router } from 'express';
import { z } from 'zod';
import { DB } from '../config/db';
import { comparePassword, hashPassword } from '../utils/crypto';
import { resolveEffectivePermissions } from '../config/permissions';
import {
  AuthedRequest,
  clearAuthCookie,
  logAudit,
  requireAuth,
  setAuthCookie,
  signAuthToken,
} from '../middleware/auth';

const router = Router();

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Identifiant ou email requis'),
  password: z.string().min(1, 'Mot de passe requis'),
  rememberMe: z.boolean().optional(),
});

router.post('/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides' });
    }

    const { identifier, password, rememberMe } = parsed.data;
    const normalized = identifier.toLowerCase();

    const users = await DB.Users.find({
      $or: [{ username: normalized }, { email: normalized }, { username: identifier }],
    });
    const user = users[0];

    if (!user) {
      await logAudit({
        actorName: identifier,
        action: 'LOGIN_FAILED',
        resource: 'AUTH',
        status: 'DENIED',
        req,
        details: `Tentative de connexion avec identifiant inconnu: ${identifier}`,
      });
      return res.status(401).json({ error: 'Identifiants incorrects' });
    }

    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      await logAudit({
        instanceId: user.instanceId,
        actorId: user._id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'LOGIN_FAILED',
        resource: 'AUTH',
        status: 'DENIED',
        req,
        details: `Mot de passe invalide pour ${identifier}`,
      });
      return res.status(401).json({ error: 'Identifiants incorrects' });
    }

    if (!user.isActive) {
      await logAudit({
        instanceId: user.instanceId,
        actorId: user._id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'LOGIN_BLOCKED',
        resource: 'AUTH',
        status: 'DENIED',
        req,
        details: 'Tentative de connexion sur compte désactivé',
      });
      return res.status(403).json({ error: 'Votre compte est désactivé.' });
    }

    const instance = await DB.Instances.findById(user.instanceId);
    if (user.role !== 'SUPER_ADMIN' && instance) {
      if (instance.status === 'SUSPENDED') {
        await logAudit({
          instanceId: instance._id,
          instanceName: instance.companyName,
          actorId: user._id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'LOGIN_BLOCKED_SUSPENDED',
          resource: 'INSTANCE',
          status: 'DENIED',
          req,
          details: 'Instance suspendue',
        });
        return res.status(403).json({ error: 'Cet espace client est actuellement suspendu.' });
      }
      if (
        instance.mode === 'TEST' &&
        instance.expiresAt &&
        new Date(instance.expiresAt).getTime() < Date.now()
      ) {
        await logAudit({
          instanceId: instance._id,
          instanceName: instance.companyName,
          actorId: user._id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'LOGIN_BLOCKED_EXPIRED',
          resource: 'INSTANCE',
          status: 'DENIED',
          req,
          details: 'Période de test expirée',
        });
        return res.status(403).json({
          error: 'Votre espace de test a expiré. Demandez le déblocage officiel à votre administrateur.',
        });
      }
    }

    await DB.Users.findByIdAndUpdate(user._id, {
      $set: { lastLoginAt: new Date().toISOString() },
    });

    const token = signAuthToken(
      {
        userId: user._id,
        instanceId: user.instanceId,
        role: user.role,
      },
      Boolean(rememberMe)
    );
    setAuthCookie(req, res, token, Boolean(rememberMe));

    await logAudit({
      instanceId: user.role === 'SUPER_ADMIN' ? 'GLOBAL' : user.instanceId,
      instanceName: instance?.companyName || 'OPTIVISION PRO',
      actorId: user._id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'LOGIN_SUCCESS',
      resource: 'AUTH',
      resourceId: user._id,
      status: 'SUCCESS',
      req,
      details: `Connexion réussie (${user.role})`,
    });

    const stores = await DB.Stores.find({ instanceId: user.instanceId });
    const settings = await DB.AppSettings.findOne({ instanceId: user.instanceId });
    const allInstances =
      user.role === 'SUPER_ADMIN'
        ? await DB.Instances.find({}, { sort: { createdAt: -1 } })
        : [];

    return res.json({
      token,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        instanceId: user.instanceId,
        storeIds: user.storeIds || [],
        defaultStoreId: user.defaultStoreId || stores[0]?._id || '',
        effectivePermissions: resolveEffectivePermissions(user),
      },
      activeInstanceId: user.instanceId,
      instance,
      stores,
      settings,
      allInstances: allInstances.map((inst) => ({
        _id: inst._id,
        code: inst.code,
        companyName: inst.companyName,
        mode: inst.mode,
        status: inst.status,
      })),
    });
  } catch (err) {
    console.error('[Auth Login Error]', err);
    return res.status(500).json({ error: 'Erreur lors de la connexion' });
  }
});

router.post('/logout', requireAuth, async (req: AuthedRequest, res) => {
  await logAudit({
    instanceId: req.user.role === 'SUPER_ADMIN' ? 'GLOBAL' : req.activeInstanceId,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'LOGOUT',
    resource: 'AUTH',
    status: 'SUCCESS',
    req,
    details: 'Déconnexion utilisateur',
  });
  clearAuthCookie(req, res);
  return res.json({ ok: true });
});

router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  const instanceId = req.activeInstanceId || req.user.instanceId;
  const instance = await DB.Instances.findById(instanceId);
  const stores = await DB.Stores.find({ instanceId });
  const settings = await DB.AppSettings.findOne({ instanceId });
  const allInstances =
    req.user.role === 'SUPER_ADMIN'
      ? await DB.Instances.find({}, { sort: { createdAt: -1 } })
      : [];

  return res.json({
    user: {
      _id: req.user._id,
      username: req.user.username,
      email: req.user.email,
      fullName: req.user.fullName,
      role: req.user.role,
      instanceId: req.user.instanceId,
      storeIds: req.user.storeIds || [],
      defaultStoreId: req.user.defaultStoreId || stores[0]?._id || '',
      effectivePermissions: resolveEffectivePermissions(req.user),
    },
    activeInstanceId: instanceId,
    instance,
    stores,
    settings,
    allInstances: allInstances.map((inst) => ({
      _id: inst._id,
      code: inst.code,
      companyName: inst.companyName,
      mode: inst.mode,
      status: inst.status,
    })),
  });
});

router.post('/change-password', requireAuth, async (req: AuthedRequest, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(6, '6 caractères minimum'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }
  const ok = await comparePassword(parsed.data.currentPassword, req.user.passwordHash);
  if (!ok) {
    return res.status(400).json({ error: 'Mot de passe actuel incorrect' });
  }
  await DB.Users.findByIdAndUpdate(req.user._id, {
    $set: { passwordHash: await hashPassword(parsed.data.newPassword) },
  });
  await logAudit({
    instanceId: req.activeInstanceId,
    actorId: req.user._id,
    actorName: req.user.fullName,
    actorRole: req.user.role,
    action: 'PASSWORD_CHANGED',
    resource: 'USER',
    resourceId: req.user._id,
    status: 'SUCCESS',
    req,
    details: 'Changement de mot de passe personnel',
  });
  return res.json({ ok: true });
});

router.post('/forgot-password', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) {
    return res.status(400).json({ error: 'Veuillez saisir votre email ou identifiant.' });
  }
  await logAudit({
    actorName: email,
    action: 'PASSWORD_RESET_REQUESTED',
    resource: 'AUTH',
    status: 'WARNING',
    req,
    details: `Demande de réinitialisation de mot de passe pour ${email}`,
  });
  return res.json({
    ok: true,
    message:
      'Demande enregistrée dans le journal de sécurité. Contactez votre Super Administrateur pour réinitialiser l’accès.',
  });
});

export default router;
