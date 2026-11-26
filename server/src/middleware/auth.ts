import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { DB } from '../config/db';
import { ModuleKey, RoleType, userHasModuleAccess } from '../config/permissions';

export interface AuthPayload {
  userId: string;
  instanceId: string;
  role: RoleType;
  activeInstanceId?: string;
}

export interface AuthedRequest extends Request {
  user?: any;
  auth?: AuthPayload;
  activeInstanceId?: string;
  activeStoreId?: string;
}

export const AUTH_COOKIE_NAME = 'optivision_token';

export function signAuthToken(payload: AuthPayload, rememberMe = false): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: rememberMe ? '30d' : '24h',
  });
}

function getCookieOptions(req: Request, maxAge?: number) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const isHttps = req.secure || proto === 'https' || env.APP_URL.startsWith('https://') || env.IS_PROD;
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: (isHttps ? 'none' : 'lax') as 'none' | 'lax',
    path: '/',
    ...(typeof maxAge === 'number' ? { maxAge } : {}),
  };
}

export function setAuthCookie(req: Request, res: Response, token: string, rememberMe = false) {
  const maxAge = (rememberMe ? 30 : 1) * 24 * 60 * 60 * 1000;
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions(req, maxAge));
}

export function clearAuthCookie(req: Request, res: Response) {
  res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions(req));
}

export async function logAudit(params: {
  instanceId?: string;
  instanceName?: string;
  actorId?: string;
  actorName: string;
  actorRole?: string;
  action: string;
  resource: string;
  resourceId?: string;
  status?: 'SUCCESS' | 'DENIED' | 'WARNING';
  req?: Request;
  details?: string;
}) {
  try {
    const ip =
      (params.req?.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      params.req?.socket?.remoteAddress ||
      '127.0.0.1';
    const ua = String(params.req?.headers['user-agent'] || '').slice(0, 180);

    await DB.AuditLogs.create({
      instanceId: params.instanceId || 'GLOBAL',
      instanceName: params.instanceName || '',
      actorId: params.actorId || '',
      actorName: params.actorName,
      actorRole: params.actorRole || '',
      action: params.action,
      resource: params.resource,
      resourceId: params.resourceId || '',
      status: params.status || 'SUCCESS',
      ipAddress: ip,
      userAgent: ua,
      details: params.details || '',
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record:', err);
  }
}

export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice(7);
    }
    if (!token) {
      return res.status(401).json({ error: 'Authentification requise' });
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
    const user = await DB.Users.findById(decoded.userId);
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Compte introuvable ou désactivé' });
    }

    const headerInstanceId = req.headers['x-instance-id'] as string | undefined;
    let activeInstanceId = decoded.instanceId;

    if (user.role === 'SUPER_ADMIN') {
      activeInstanceId =
        headerInstanceId || decoded.activeInstanceId || decoded.instanceId;
    } else {
      const instance = await DB.Instances.findById(user.instanceId);
      if (!instance) {
        return res.status(403).json({ error: 'Instance client introuvable' });
      }
      if (instance.status === 'SUSPENDED') {
        return res.status(403).json({
          error: 'Cette instance a été suspendue par l’administrateur.',
        });
      }
      if (
        instance.mode === 'TEST' &&
        instance.expiresAt &&
        new Date(instance.expiresAt).getTime() < Date.now()
      ) {
        return res.status(403).json({
          error: 'La période de test de cette instance est expirée. Contactez votre administrateur.',
        });
      }
      activeInstanceId = user.instanceId;
    }

    const storeHeader = req.headers['x-store-id'] as string | undefined;
    req.user = user;
    req.auth = decoded;
    req.activeInstanceId = activeInstanceId;
    req.activeStoreId = storeHeader && storeHeader !== 'ALL' ? storeHeader : undefined;

    next();
  } catch {
    return res.status(401).json({ error: 'Session expirée ou invalide' });
  }
}

export function requireSuperAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.user || req.user.role !== 'SUPER_ADMIN') {
    void logAudit({
      instanceId: req.activeInstanceId,
      actorId: req.user?._id,
      actorName: req.user?.fullName || 'Inconnu',
      actorRole: req.user?.role,
      action: 'UNAUTHORIZED_SUPERADMIN_ACCESS',
      resource: 'SUPERADMIN',
      status: 'DENIED',
      req,
      details: `Tentative d'accès refusée sur ${req.originalUrl}`,
    });
    return res.status(403).json({ error: 'Accès réservé au Super Administrateur' });
  }
  next();
}

export function requireModule(moduleKey: ModuleKey) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentification requise' });
    }
    if (!userHasModuleAccess(req.user, moduleKey)) {
      void logAudit({
        instanceId: req.activeInstanceId,
        actorId: req.user._id,
        actorName: req.user.fullName,
        actorRole: req.user.role,
        action: 'PERMISSION_DENIED',
        resource: moduleKey.toUpperCase(),
        status: 'DENIED',
        req,
        details: `Accès au module ${moduleKey} refusé pour le rôle ${req.user.role}`,
      });
      return res
        .status(403)
        .json({ error: `Permission insuffisante pour le module ${moduleKey}` });
    }
    next();
  };
}

export function buildStoreScopedQuery(req: AuthedRequest, extra: Record<string, any> = {}) {
  const q: Record<string, any> = {
    instanceId: req.activeInstanceId,
    ...extra,
  };
  if (req.activeStoreId) {
    q.storeId = req.activeStoreId;
  } else if (
    req.user?.role !== 'SUPER_ADMIN' &&
    req.user?.role !== 'OWNER' &&
    req.user?.role !== 'ADMIN' &&
    Array.isArray(req.user?.storeIds) &&
    req.user.storeIds.length > 0
  ) {
    q.storeId = { $in: req.user.storeIds };
  }
  return q;
}
