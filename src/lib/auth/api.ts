import "server-only";
import { canAccessModule, hasPermission } from "@/lib/auth/authorization";
import { getSession, type AuthenticatedUser } from "@/lib/auth/session";
import { errorResponse, isSameOriginRequest } from "@/lib/http/responses";
import type { AdminModuleId, PermissionCode } from "@/types/admin";

type ApiAuthOptions = {
  module?: AdminModuleId;
  permission?: PermissionCode;
  mutating?: boolean;
};

export async function getApiUser(
  request: Request,
  options: ApiAuthOptions = {},
) {
  if (options.mutating && !isSameOriginRequest(request)) {
    return {
      user: null,
      response: errorResponse("Solicitud no válida.", 403),
    } as const;
  }

  let user: AuthenticatedUser | null;
  try {
    user = await getSession();
  } catch {
    return {
      user: null,
      response: errorResponse("No se pudo verificar la sesión.", 503),
    } as const;
  }

  if (!user) {
    return {
      user: null,
      response: errorResponse("Debes iniciar sesión.", 401),
    } as const;
  }

  if (options.module && !canAccessModule(user.role, options.module)) {
    return {
      user: null,
      response: errorResponse("No tienes permiso para esta operación.", 403),
    } as const;
  }

  if (options.permission && !(await hasPermission(user.role, options.permission))) {
    return {
      user: null,
      response: errorResponse("No tienes permiso para esta operación.", 403),
    } as const;
  }

  return { user, response: null } as const;
}
