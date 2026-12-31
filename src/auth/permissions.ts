/**
 * Sistema de permissões baseado em módulo + nível de acesso (READ / WRITE).
 *
 * REGRA CRÍTICA: Usuários já cadastrados em produção mantêm suas permissões.
 * - Se user.permissions existe e tem itens → usar (novo formato)
 * - Se user.modules existe e tem itens → tratar como WRITE (legado)
 * - Senão → aplicar permissões padrão do role
 */

export type AccessLevel = "READ" | "WRITE";

export type Role =
  | "super_admin"
  | "admin"
  | "admin_igreja"
  | "pastor"
  | "copastor"
  | "secretaria"
  | "tesouraria"
  | "lider"
  | "membro"
  | "visitante";

export const MODULES = [
  "dashboard",
  "biblia",
  "devocionais",
  "louvores",
  "membros",
  "visitantes",
  "comunicados",
  "financeiro",
  "oracao",
  "departamentos",
  "escalas",
  "cultos",
  "eventos",
  "aprovar-pre-cadastros",
  "configuracoes",
] as const;

/** Módulos que existem nas permissões gravadas, mas não aparecem mais no app (ex.: pedidos de oração, removidos). */
export const MODULOS_DESATIVADOS: ReadonlySet<string> = new Set(["oracao"]);

/** Módulos exibidos nas telas de cargos e aprovação. */
export const MODULOS_VISIVEIS = MODULES.filter((m) => !MODULOS_DESATIVADOS.has(m));

export type ModuleKey = (typeof MODULES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Dono da Plataforma",
  admin: "Administração",
  admin_igreja: "Administrador da Igreja",
  pastor: "Pastor",
  copastor: "Co-pastor",
  secretaria: "Secretaria",
  tesouraria: "Tesouraria",
  lider: "Líder de ministério",
  membro: "Membro",
  visitante: "Visitante",
};

export const PUBLIC_ROUTES = [
  "/login",
  "/pre-cadastro",
  "/landing",
  "/precos",
  "/solicitar-acesso",
  "/esqueci-senha",
];

/** Rotas autenticadas sem módulo específico (acesso liberado a qualquer usuário logado da igreja) */
const AUTHENTICATED_OPEN_ROUTES = ["/sobre", "/mais", "/acesso-negado", "/ofertar", "/carteirinha"];

export const ROUTE_TO_MODULE: Record<string, ModuleKey> = {
  "/": "dashboard",
  "/biblia": "biblia",
  "/devocionais": "devocionais",
  "/louvores": "louvores",
  "/membros": "membros",
  "/visitantes": "visitantes",
  "/aniversariantes": "membros",
  "/comunicados": "comunicados",
  "/avisos": "comunicados",
  "/financeiro": "financeiro",
  "/aprovar-pre-cadastros": "aprovar-pre-cadastros",
  "/configuracoes": "configuracoes",
  "/configuracoes-igreja": "configuracoes",
  "/jornada": "biblia",
  "/desafios": "biblia",
  "/informativos": "comunicados",
  "/notificacoes": "dashboard",
  "/departamentos": "departamentos",
  "/escalas": "escalas",
  "/cultos": "cultos",
  "/eventos": "eventos",
};

export const MODULE_LABELS: Record<ModuleKey, string> = {
  dashboard: "Dashboard",
  biblia: "Bíblia",
  devocionais: "Devocionais",
  louvores: "Louvores",
  membros: "Membros",
  visitantes: "Visitantes",
  comunicados: "Comunicados",
  financeiro: "Financeiro",
  "aprovar-pre-cadastros": "Aprovar pré-cadastros",
  configuracoes: "Configurações",
  oracao: "Oração",
  departamentos: "Departamentos",
  escalas: "Escalas",
  cultos: "Culto",
  eventos: "Eventos",
};

/** Perfis com WRITE em todos os módulos da igreja */
const ROLES_FULL_ACCESS: Role[] = ["admin", "admin_igreja", "pastor", "copastor"];

const AUTHORITIES_ACESSO_TOTAL = [
  "ROLE_ADMIN",
  "ROLE_ADMIN_IGREJA",
  "ROLE_PASTOR",
  "ROLE_COPASTOR",
] as const;

const AUTHORITIES_COM_DEFAULTS_MERGE = [
  ...AUTHORITIES_ACESSO_TOTAL,
  "ROLE_SECRETARIA",
  "ROLE_TESOURARIA",
  "ROLE_LIDER",
] as const;

const ROLES_COM_DEFAULTS_MERGE: Role[] = [
  "admin",
  "admin_igreja",
  "pastor",
  "copastor",
  "secretaria",
  "tesouraria",
  "lider",
];

const writeAll = (mods: ModuleKey[]): ModulePermission[] =>
  mods.map((module) => ({ module, access: "WRITE" as AccessLevel }));

const readAll = (mods: ModuleKey[]): ModulePermission[] =>
  mods.map((module) => ({ module, access: "READ" as AccessLevel }));

const mergePerms = (...groups: ModulePermission[][]): ModulePermission[] => {
  const map = new Map<ModuleKey, AccessLevel>();
  for (const group of groups) {
    for (const p of group) {
      const atual = map.get(p.module);
      if (!atual || (atual === "READ" && p.access === "WRITE")) {
        map.set(p.module, p.access);
      }
    }
  }
  return Array.from(map.entries()).map(([module, access]) => ({ module, access }));
};

const SECRETARIA_DEFAULT_PERMISSIONS: ModulePermission[] = writeAll([
  "dashboard",
  "biblia",
  "devocionais",
  "louvores",
  "membros",
  "visitantes",
  "comunicados",
  "oracao",
  "departamentos",
  "escalas",
  "cultos",
  "eventos",
  "aprovar-pre-cadastros",
  "configuracoes",
]);

const TESOURARIA_DEFAULT_PERMISSIONS: ModulePermission[] = writeAll([
  "dashboard",
  "biblia",
  "devocionais",
  "comunicados",
  "financeiro",
  "oracao",
  "configuracoes",
]);

const LIDER_DEFAULT_PERMISSIONS: ModulePermission[] = mergePerms(
  writeAll([
    "dashboard",
    "biblia",
    "devocionais",
    "louvores",
    "oracao",
    "departamentos",
    "escalas",
    "cultos",
    "configuracoes",
    "comunicados",
  ]),
  readAll(["membros", "visitantes", "comunicados", "eventos"]),
);

const MEMBRO_DEFAULT_PERMISSIONS_INTERNAL: ModulePermission[] = mergePerms(
  readAll(["dashboard", "biblia", "devocionais", "comunicados", "eventos", "cultos", "configuracoes"]),
  writeAll(["oracao"]),
);

const VISITANTE_DEFAULT_PERMISSIONS: ModulePermission[] = readAll(["biblia", "oracao", "configuracoes"]);

export type ModulePermission = {
  module: ModuleKey;
  access: AccessLevel;
};

export type UserAccess = {
  role: Role;
  isSuperAdmin?: boolean;
  authorities?: string[];
  modules?: (string | string[])[];
  permissions?: ModulePermission[];
  /** Permissões efetivas calculadas no servidor (cargos + override). Formato: `modulo:READ|WRITE` */
  permissoesEfetivas?: string[];
  cargoIds?: number[];
};

const parseStringsPermissao = (items: string[]): ModulePermission[] => {
  const result: ModulePermission[] = [];
  for (const item of items) {
    const colonIdx = item.indexOf(":");
    if (colonIdx >= 0) {
      const nomeModulo = item.slice(0, colonIdx);
      const module = nomeModulo as ModuleKey;
      const access = item.slice(colonIdx + 1).toUpperCase() as AccessLevel;
      if (MODULES.includes(module) && (access === "READ" || access === "WRITE")) {
        result.push({ module, access });
      } else if ((nomeModulo === "avisos" || nomeModulo === "informativos") && (access === "READ" || access === "WRITE")) {
        result.push({ module: "comunicados", access });
      }
    }
  }
  return result;
};

export const usuarioTemAcessoTotalIgreja = (user: UserAccess | null | undefined): boolean => {
  if (!user) return false;
  if (ROLES_FULL_ACCESS.includes(user.role)) return true;
  return user.authorities?.some((a) => AUTHORITIES_ACESSO_TOTAL.includes(a as (typeof AUTHORITIES_ACESSO_TOTAL)[number])) ?? false;
};

const usuarioDeveMesclarDefaultsPerfil = (user: UserAccess): boolean => {
  if (ROLES_COM_DEFAULTS_MERGE.includes(user.role)) return true;
  return (
    user.authorities?.some((a) =>
      AUTHORITIES_COM_DEFAULTS_MERGE.includes(a as (typeof AUTHORITIES_COM_DEFAULTS_MERGE)[number]),
    ) ?? false
  );
};

const roleParaDefaults = (user: UserAccess): Role => (user.role === "admin" ? "admin_igreja" : user.role);

export const temPermissoesDinamicas = (user: UserAccess | null | undefined): boolean =>
  Boolean(user?.permissoesEfetivas && user.permissoesEfetivas.length > 0);

export const podeAcessarSuporte = (user: UserAccess | null | undefined): boolean => user != null;

export const podeAcessarRotaSuporte = (path: string): boolean =>
  path === "/suporte" || path.startsWith("/suporte/");

export const podeGerenciarDocumentosIgreja = (user: UserAccess | null | undefined): boolean => {
  if (!user) return false;
  if (user.authorities?.includes("ROLE_ADMIN_IGREJA")) return true;
  if (user.authorities?.includes("ROLE_ADMIN")) return true;
  return user.role === "admin" || user.role === "admin_igreja";
};

export const usuarioEhSuperAdmin = (user: UserAccess | null | undefined): boolean => {
  if (!user) return false;
  if (user.isSuperAdmin) return true;
  if (user.role === "super_admin") return true;
  return user.authorities?.includes("ROLE_SUPER_ADMIN") ?? false;
};

const parsePermissoes = (user: UserAccess | null | undefined): ModulePermission[] => {
  if (!user) return [];

  if (user.permissions && Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions.filter(
      (p): p is ModulePermission =>
        p && typeof p.module === "string" && (p.access === "READ" || p.access === "WRITE"),
    );
  }

  const raw = user.modules;
  if (!raw) return [];

  const items: string[] = (Array.isArray(raw) ? raw.flat().map(String) : String(raw).split(","))
    .map((s) => s.trim())
    .filter(Boolean);
  const result: ModulePermission[] = [];

  for (const item of items) {
    const colonIdx = item.indexOf(":");
    if (colonIdx >= 0) {
      const nomeModulo = item.slice(0, colonIdx);
      const module = nomeModulo as ModuleKey;
      const access = item.slice(colonIdx + 1).toUpperCase() as AccessLevel;
      if (MODULES.includes(module) && (access === "READ" || access === "WRITE")) {
        result.push({ module, access });
      } else if ((nomeModulo === "avisos" || nomeModulo === "informativos") && (access === "READ" || access === "WRITE")) {
        result.push({ module: "comunicados", access });
      }
    } else {
      const module = item as ModuleKey;
      if (MODULES.includes(module)) {
        result.push({ module, access: "WRITE" });
      }
    }
  }

  return result;
};

export const getDefaultPermissionsForRole = (role: Role): ModulePermission[] => {
  if (ROLES_FULL_ACCESS.includes(role)) {
    return MODULES.map((m) => ({ module: m, access: "WRITE" as AccessLevel }));
  }
  if (role === "secretaria") return SECRETARIA_DEFAULT_PERMISSIONS;
  if (role === "tesouraria") return TESOURARIA_DEFAULT_PERMISSIONS;
  if (role === "lider") return LIDER_DEFAULT_PERMISSIONS;
  if (role === "membro") return MEMBRO_DEFAULT_PERMISSIONS_INTERNAL;
  if (role === "visitante") return VISITANTE_DEFAULT_PERMISSIONS;
  return [];
};

export const getEffectivePermissions = (user: UserAccess | null | undefined): ModulePermission[] => {
  if (!user) return [];

  let perms: ModulePermission[] = [];
  if (user.permissoesEfetivas && user.permissoesEfetivas.length > 0) {
    perms = parseStringsPermissao(user.permissoesEfetivas);
  } else {
    const parsed = parsePermissoes(user);
    perms = parsed.length > 0 ? parsed : getDefaultPermissionsForRole(user.role);
  }

  // Cargos legados em produção podem não incluir módulos novos (departamentos, escalas, etc.)
  if (usuarioDeveMesclarDefaultsPerfil(user)) {
    perms = mergePerms(perms, getDefaultPermissionsForRole(roleParaDefaults(user)));
  }

  return perms;
};

export const hasModuleAccess = (
  user: UserAccess | null | undefined,
  module: ModuleKey,
  action: AccessLevel,
): boolean => {
  if (!user) return false;
  if (usuarioEhSuperAdmin(user)) return true;
  if (usuarioTemAcessoTotalIgreja(user)) return true;

  const perms = getEffectivePermissions(user);
  const perm = perms.find((p) => p.module === module);
  if (perm) {
    if (action === "READ") return perm.access === "READ" || perm.access === "WRITE";
    if (action === "WRITE") return perm.access === "WRITE";
  }

  return false;
};

export const canAccess = (user: UserAccess | null | undefined, path: string): boolean => {
  if (!user) return false;

  const base = path.split("?")[0].split("#")[0];
  if (PUBLIC_ROUTES.includes(base)) return true;
  if (AUTHENTICATED_OPEN_ROUTES.includes(base)) return true;
  if (podeAcessarRotaSuporte(base)) return podeAcessarSuporte(user);
  if (base.startsWith("/i/")) return true;
  if (base === "/quiz-biblico" || base.startsWith("/quiz-biblico/")) return true;

  if (usuarioEhSuperAdmin(user)) return true;
  if (usuarioTemAcessoTotalIgreja(user)) return true;

  const moduleKey = getModuleForRoute(base);
  if (!moduleKey) return false;

  return hasModuleAccess(user, moduleKey, "READ");
};

export const canWrite = (user: UserAccess | null | undefined, path: string): boolean => {
  if (!user) return false;

  const base = path.split("?")[0].split("#")[0];
  if (PUBLIC_ROUTES.includes(base)) return false;
  if (podeAcessarRotaSuporte(base)) return false;

  if (usuarioEhSuperAdmin(user)) return true;
  if (usuarioTemAcessoTotalIgreja(user)) return true;

  const moduleKey = getModuleForRoute(base);
  if (!moduleKey) return false;

  return hasModuleAccess(user, moduleKey, "WRITE");
};

export const getModuleForRoute = (path: string): ModuleKey | null => {
  const base = path.split("?")[0].split("#")[0];
  return ROUTE_TO_MODULE[base] ?? null;
};

export const podeVerVisaoGerencial = (user: UserAccess | null | undefined): boolean => {
  if (!user) return false;
  if (usuarioEhSuperAdmin(user)) return true;
  const rolesGerenciais: Role[] = [
    "admin",
    "admin_igreja",
    "pastor",
    "copastor",
    "secretaria",
    "tesouraria",
    "lider",
  ];
  return rolesGerenciais.includes(user.role);
};

/** Criar/editar/excluir eventos e ver inscritos — admin, pastor, co-pastor e secretaria. */
export const podeGerenciarEventos = (user: UserAccess | null | undefined): boolean => {
  if (!user) return false;
  if (usuarioEhSuperAdmin(user)) return true;
  const roles: Role[] = ["admin", "admin_igreja", "pastor", "copastor", "secretaria"];
  if (roles.includes(user.role)) return true;
  const authorities = [
    "ROLE_ADMIN",
    "ROLE_ADMIN_IGREJA",
    "ROLE_PASTOR",
    "ROLE_COPASTOR",
    "ROLE_SECRETARIA",
  ] as const;
  return user.authorities?.some((a) => authorities.includes(a as (typeof authorities)[number])) ?? false;
};

/** Liderança que modera pedidos de oração (badge no menu). */
export const ehLiderancaOracao = (user: UserAccess | null | undefined): boolean => {
  if (!user) return false;
  if (usuarioEhSuperAdmin(user)) return true;
  const roles: Role[] = ["admin", "admin_igreja", "pastor", "copastor", "secretaria", "lider"];
  return roles.includes(user.role);
};

export const getDefaultRouteForRole = (role: Role) => {
  if (role === "super_admin") return "/super-admin/dashboard";
  if (role === "membro" || role === "visitante") return "/biblia";
  const perms = getDefaultPermissionsForRole(role);
  const first = perms[0];
  // Primeira rota registrada por módulo (evita /notificacoes sobrescrever / no dashboard)
  const moduleToRoute: Partial<Record<ModuleKey, string>> = {};
  for (const [route, mod] of Object.entries(ROUTE_TO_MODULE)) {
    if (!moduleToRoute[mod]) {
      moduleToRoute[mod] = route;
    }
  }
  return (first ? moduleToRoute[first.module] : undefined) ?? "/";
};

export const getDefaultRouteForUser = (user: UserAccess | null | undefined): string => {
  if (!user) return "/login";
  if (usuarioEhSuperAdmin(user)) return "/super-admin/dashboard";
  return getDefaultRouteForRole(user.role);
};

const modulesFromPerms = (perms: ModulePermission[]): ModuleKey[] =>
  perms.map((p) => p.module);

export const ROLE_DEFAULT_MODULES: Record<Role, ModuleKey[]> = {
  super_admin: [],
  admin: [...MODULES],
  admin_igreja: [...MODULES],
  pastor: [...MODULES],
  copastor: [...MODULES],
  secretaria: modulesFromPerms(SECRETARIA_DEFAULT_PERMISSIONS),
  tesouraria: modulesFromPerms(TESOURARIA_DEFAULT_PERMISSIONS),
  lider: modulesFromPerms(LIDER_DEFAULT_PERMISSIONS),
  membro: modulesFromPerms(MEMBRO_DEFAULT_PERMISSIONS_INTERNAL),
  visitante: modulesFromPerms(VISITANTE_DEFAULT_PERMISSIONS),
};

export const ROLE_ALLOWED_MODULES: Record<Role, ModuleKey[]> = {
  super_admin: [],
  admin: [...MODULES],
  admin_igreja: [...MODULES],
  pastor: [...MODULES],
  copastor: [...MODULES],
  secretaria: modulesFromPerms(SECRETARIA_DEFAULT_PERMISSIONS),
  tesouraria: modulesFromPerms(TESOURARIA_DEFAULT_PERMISSIONS),
  lider: [...MODULES],
  membro: modulesFromPerms(MEMBRO_DEFAULT_PERMISSIONS_INTERNAL),
  visitante: modulesFromPerms(VISITANTE_DEFAULT_PERMISSIONS),
};

export const MEMBRO_DEFAULT_PERMISSIONS = MEMBRO_DEFAULT_PERMISSIONS_INTERNAL;

export const FULL_ACCESS_PERMISSIONS: ModulePermission[] = MODULES.map((m) => ({
  module: m,
  access: "WRITE" as AccessLevel,
}));

export const permissionsToModules = (perms: ModulePermission[]): string[] =>
  perms.map((p) => `${p.module}:${p.access}`);

export const modulesToKeys = (raw: string[]): ModuleKey[] =>
  raw
    .map((s) => {
      const idx = s.indexOf(":");
      const key = idx >= 0 ? s.slice(0, idx).trim() : s.trim();
      return MODULES.includes(key as ModuleKey) ? (key as ModuleKey) : null;
    })
    .filter((k): k is ModuleKey => k != null);

/** Quem pode criar e encerrar desafios de leitura (espelha o @RolesAllowed do backend). */
export const podeGerenciarDesafios = (user: UserAccess | null | undefined): boolean => {
  if (!user) return false;
  if (usuarioEhSuperAdmin(user)) return true;
  const roles: Role[] = ["admin", "admin_igreja", "pastor", "copastor", "lider"];
  return roles.includes(user.role);
};

/** Quem cria e atualiza campanhas de oferta (espelha o @RolesAllowed do backend). */
export const podeGerenciarCampanhas = (user: UserAccess | null | undefined): boolean => {
  if (!user) return false;
  if (usuarioEhSuperAdmin(user)) return true;
  const roles: Role[] = ["admin", "admin_igreja", "pastor", "tesouraria"];
  return roles.includes(user.role);
};
