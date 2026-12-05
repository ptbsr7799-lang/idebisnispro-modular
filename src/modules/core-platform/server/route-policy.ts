export interface ModuleRouteDefinition {
  id: string;
  lifecycle: string;
  apiRoutes?: readonly string[];
  pageRoutes?: readonly string[];
}

export interface ModuleSettingRow {
  id?: string;
  enabled?: boolean;
}

export function matchesModuleRoute(pathname: string, pattern: string): boolean {
  if (!pattern.endsWith("/*")) return pathname === pattern;
  const basePath = pattern.slice(0, -2);
  return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

export function getGuardedModulesForRequest(
  pathname: string,
  queryView: string,
  isApiRequest: boolean,
  modules: readonly ModuleRouteDefinition[],
  templateViewModules: Readonly<Record<string, string>>
): ModuleRouteDefinition[] {
  const matched = new Map<string, ModuleRouteDefinition>();

  if (pathname === "/template.html") {
    const viewModuleId = templateViewModules[queryView];
    const viewModule = modules.find((item) => item.id === viewModuleId);
    if (viewModule) matched.set(viewModule.id, viewModule);
  }

  for (const projectModule of modules) {
    const patterns = isApiRequest ? projectModule.apiRoutes ?? [] : projectModule.pageRoutes ?? [];
    if (patterns.some((pattern) => matchesModuleRoute(pathname, pattern))) {
      matched.set(projectModule.id, projectModule);
    }
  }

  return [...matched.values()].filter((item) => item.lifecycle === "modularized");
}

export function findDisabledModule<T extends ModuleRouteDefinition>(
  modules: readonly T[],
  rows: readonly ModuleSettingRow[]
): T | undefined {
  return modules.find((projectModule) =>
    rows.some((row) => row.id === projectModule.id && row.enabled === false)
  );
}
