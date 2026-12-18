import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Observable, Subject, Subscription, filter, of } from 'rxjs';
import { AdminAuthService } from './auth.service';

export interface SesionReauthSolicitud {
  motivo: 'inactividad' | 'expirada';
  mensaje: string;
}

@Injectable({ providedIn: 'root' })
export class SesionInactivaService implements OnDestroy {
  private readonly IDLE_MILIS = 15 * 60 * 1000;
  private readonly EVENTOS = [
    'pointerdown',
    'keydown',
    'touchstart',
    'wheel',
    'scroll',
  ] as const;
  private readonly THROTTLE_MILIS = 1000;

  private activo = false;
  private temporizador?: ReturnType<typeof setTimeout>;
  private suscripcion = new Subscription();
  private ultimoReinicio = 0;
  private manejarActividad = (): void => this.reiniciar();
  private dialogo = new Subject<SesionReauthSolicitud>();
  private resolutorPendiente?: (valor: boolean) => void;
  private solicitudPendiente: SesionReauthSolicitud | null = null;

  dialogo$: Observable<SesionReauthSolicitud> = this.dialogo.asObservable();

  constructor(
    private router: Router,
    private ngZone: NgZone,
    private auth: AdminAuthService
  ) {}

  iniciar(): void {
    if (this.activo) return;
    this.activo = true;
    this.suscripcion.add(
      this.router.events
        .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
        .subscribe(() => this.sincronizar())
    );
    this.sincronizar();
  }

  ngOnDestroy(): void {
    this.detener();
  }

  private sincronizar(): void {
    if (this.esProtegida(this.router.url)) {
      this.armar();
    } else {
      this.desarmar();
    }
  }

  private esProtegida(url: string): boolean {
    const [ruta, query] = url.split('?');
    const normalizada = (ruta ?? '').split('#')[0];
    if (normalizada === '/refacturar') return true;
    if (normalizada === '/datos-factura') {
      const params = new URLSearchParams(query ?? '');
      return params.get('admin') === '1';
    }
    if (normalizada === '/admin' || normalizada === '/admin/') return false;
    return normalizada.startsWith('/admin/');
  }

  private armar(): void {
    window.clearTimeout(this.temporizador);
    this.temporizador = this.ngZone.runOutsideAngular(() =>
      setTimeout(() => this.ngZone.run(() => this.expiro()), this.IDLE_MILIS)
    );
    for (const evento of this.EVENTOS) {
      document.addEventListener(evento, this.manejarActividad, { passive: true });
    }
    document.addEventListener('mousemove', this.manejarActividad, { passive: true });
  }

  private desarmar(): void {
    window.clearTimeout(this.temporizador);
    this.temporizador = undefined;
    for (const evento of this.EVENTOS) {
      document.removeEventListener(evento, this.manejarActividad);
    }
    document.removeEventListener('mousemove', this.manejarActividad);
  }

  private reiniciar(): void {
    if (!this.temporizador) return;
    const ahora = Date.now();
    if (ahora - this.ultimoReinicio < this.THROTTLE_MILIS) return;
    this.ultimoReinicio = ahora;
    window.clearTimeout(this.temporizador);
    this.temporizador = this.ngZone.runOutsideAngular(() =>
      setTimeout(() => this.ngZone.run(() => this.expiro()), this.IDLE_MILIS)
    );
  }

  private expiro(): void {
    this.desarmar();
    void this.solicitarReautenticacion({
      motivo: 'inactividad',
      mensaje: 'El tiempo de sesión ha expirado. Para continuar, ingrese su usuario y contraseña.',
    });
  }

  solicitarReautenticacion(solicitud: SesionReauthSolicitud): Observable<boolean> {
    if (!this.auth.tieneSesion()) return of(false);
    if (this.solicitudPendiente) {
      return new Observable<boolean>((subscriber) => {
        const anterior = this.resolutorPendiente;
        this.resolutorPendiente = (valor: boolean) => {
          if (anterior) anterior(valor);
          subscriber.next(valor);
          subscriber.complete();
        };
      });
    }
    this.solicitudPendiente = solicitud;
    let resolver!: (valor: boolean) => void;
    const promesa = new Promise<boolean>((resolve) => {
      resolver = resolve;
    });
    this.resolutorPendiente = resolver;
    this.dialogo.next(solicitud);
    return new Observable<boolean>((subscriber) => {
      promesa.then((valor) => {
        subscriber.next(valor);
        subscriber.complete();
      });
    });
  }

  resolverReautenticacion(exito: boolean): void {
    const resolver = this.resolutorPendiente;
    this.resolutorPendiente = undefined;
    this.solicitudPendiente = null;
    if (resolver) resolver(exito);
    if (exito) this.reanudar();
  }

  reanudar(): void {
    this.sincronizar();
  }

  esRutaActualProtegida(): boolean {
    return this.esProtegida(this.router.url);
  }

  private detener(): void {
    this.desarmar();
    this.suscripcion.unsubscribe();
    this.activo = false;
  }
}