import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AdminAuthService } from '../admin/auth.service';
import { SesionInactivaService } from '../admin/sesion-inactiva.service';

const RETRY_HEADER = 'x-session-retry';

function esSesionExpirada(error: HttpErrorResponse, auth: AdminAuthService): boolean {
  if (error.status === 401) return true;
  if (error.status !== 403) return false;
  const body = error.error as { code?: string; detail?: string; message?: string } | null;
  const codigo = (body?.code ?? '').toUpperCase();
  const detalle = (body?.detail ?? body?.message ?? '').toLowerCase();
  if (codigo === 'SESSION_EXPIRED' || detalle.includes('sesión expir') || detalle.includes('sesion expir')) {
    return true;
  }
  // Fallback: token admin presente pero expirado localmente (backend devolvió 403 genérico)
  return auth.tieneSesion() && !auth.isTokenValido();
}

export const authSessionInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AdminAuthService);
  const sesion = inject(SesionInactivaService);

  const conToken = (token: string | null) =>
    token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  const peticion = req.url.includes('/api/')
    ? next(conToken(auth.getToken()))
    : next(req);

  return peticion.pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) return throwError(() => error);
      if (!req.url.includes('/api/')) return throwError(() => error);
      if (req.headers.has(RETRY_HEADER)) return throwError(() => error);
      if (req.url.includes('/api/v1/auth/login')) return throwError(() => error);
      if (!auth.tieneSesion()) return throwError(() => error);
      if (!esSesionExpirada(error, auth)) return throwError(() => error);

      return sesion
        .solicitarReautenticacion({
          motivo: 'expirada',
          mensaje:
            'Tu sesión expiró. Inicia sesión para continuar; los tickets que ya capturaste se conservan.',
        })
        .pipe(
          switchMap((ok) => {
            if (!ok) return throwError(() => error);
            const reintento = conToken(auth.getToken()).clone({
              setHeaders: { [RETRY_HEADER]: '1' },
            });
            return next(reintento);
          })
        );
    })
  );
};
