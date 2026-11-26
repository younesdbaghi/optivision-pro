export type RoleType =
  | 'SUPER_ADMIN'
  | 'OWNER'
  | 'ADMIN'
  | 'STORE_MANAGER'
  | 'OPTICIAN'
  | 'SALESPERSON'
  | 'TECHNICIAN'
  | 'ACCOUNTANT';

export const ALL_MODULES = [
  'dashboard',
  'products',
  'catalog',
  'inventory',
  'sales',
  'purchases',
  'orders',
  'clients',
  'prescriptions',
  'appointments',
  'repairs',
  'suppliers',
  'brands',
  'promotions',
  'cash',
  'invoices',
  'expenses',
  'reports',
  'employees',
  'stores',
  'notifications',
  'settings',
  'help',
] as const;

export type ModuleKey = (typeof ALL_MODULES)[number];

export const DEFAULT_ROLE_PERMISSIONS: Record<RoleType, ModuleKey[]> = {
  SUPER_ADMIN: [...ALL_MODULES],
  OWNER: [...ALL_MODULES],
  ADMIN: [...ALL_MODULES],
  STORE_MANAGER: [
    'dashboard',
    'products',
    'catalog',
    'inventory',
    'sales',
    'purchases',
    'orders',
    'clients',
    'prescriptions',
    'appointments',
    'repairs',
    'suppliers',
    'brands',
    'promotions',
    'cash',
    'invoices',
    'expenses',
    'reports',
    'employees',
    'notifications',
    'help',
  ],
  OPTICIAN: [
    'dashboard',
    'products',
    'catalog',
    'inventory',
    'sales',
    'orders',
    'clients',
    'prescriptions',
    'appointments',
    'repairs',
    'brands',
    'notifications',
    'help',
  ],
  SALESPERSON: [
    'dashboard',
    'products',
    'catalog',
    'sales',
    'orders',
    'clients',
    'appointments',
    'promotions',
    'cash',
    'invoices',
    'notifications',
    'help',
  ],
  TECHNICIAN: [
    'dashboard',
    'products',
    'catalog',
    'inventory',
    'orders',
    'repairs',
    'notifications',
    'help',
  ],
  ACCOUNTANT: [
    'dashboard',
    'sales',
    'purchases',
    'suppliers',
    'cash',
    'invoices',
    'expenses',
    'reports',
    'notifications',
    'help',
  ],
};

export function resolveEffectivePermissions(user: {
  role: RoleType;
  permissions?: Record<string, boolean>;
}): ModuleKey[] {
  if (user.role === 'SUPER_ADMIN') {
    return [...ALL_MODULES];
  }
  const defaults = new Set<ModuleKey>(DEFAULT_ROLE_PERMISSIONS[user.role] || []);
  if (user.permissions && typeof user.permissions === 'object') {
    for (const [key, allowed] of Object.entries(user.permissions)) {
      if ((ALL_MODULES as readonly string[]).includes(key)) {
        if (allowed === true) defaults.add(key as ModuleKey);
        if (allowed === false) defaults.delete(key as ModuleKey);
      }
    }
  }
  return Array.from(defaults);
}

export function userHasModuleAccess(
  user: { role: RoleType; permissions?: Record<string, boolean> },
  moduleKey: ModuleKey
): boolean {
  return resolveEffectivePermissions(user).includes(moduleKey);
}
