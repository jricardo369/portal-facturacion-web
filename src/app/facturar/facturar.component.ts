import { Component, ElementRef, HostListener, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { HeaderComponent } from '../layout/header/header.component';
import { FooterComponent } from '../layout/footer/footer.component';
import { ErrorDialogComponent } from '../shared/error-dialog.component';
import { LoadingOverlayComponent } from '../shared/loading-overlay.component';
import { EnvioFacturaDialogComponent } from './envio-factura-dialog.component';
import { FacturacionService } from '../facturacion/facturacion.service';
import { DatosFacturaStore } from '../facturacion/datos-factura.store';

type Pestana = 'facturar' | 'consulta';

@Component({
    selector: 'app-facturar',
    imports: [FormsModule, RouterLink, HeaderComponent, FooterComponent, ErrorDialogComponent, LoadingOverlayComponent, EnvioFacturaDialogComponent],
    templateUrl: './facturar.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./facturar.component.css']
})
export class FacturarComponent implements OnInit {
  pestana: Pestana = 'facturar';
  rfc = '';
  numeroTicket = '';
  fecha = '';
  total = '';
  numeroTicketConsulta = '';
  fechaConsulta = '';
  totalConsulta = '';
  correoConsulta = '';
  cargando = false;
  errorAbierto = false;
  errorMensaje = '';
  correoConsultaEnviado = '';
  ticketConsultaEnviado = '';
  dialogoEnvioAbierto = false;
  ayudaTicketVisible = false;
  intento = false;
  desdeAdmin = false;

  @ViewChild('formFacturar') formFacturar?: ElementRef<HTMLFormElement>;
  @ViewChild('formConsulta') formConsulta?: ElementRef<HTMLFormElement>;
  @ViewChild('closeAyuda') closeAyuda?: ElementRef<HTMLButtonElement>;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private facturacion: FacturacionService,
    private store: DatosFacturaStore
  ) {}

  ngOnInit(): void {
    const tab = this.route.snapshot.data['tab'] as Pestana | undefined;
    if (tab) this.pestana = tab;
    this.desdeAdmin = this.route.snapshot.queryParamMap.get('admin') === '1';
  }

  get hoy(): string {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  esMesActual(fecha: string | null | undefined): boolean {
    const valor = (fecha ?? '').trim();
    if (!valor) return false;
    const [anioStr, mesStr] = valor.split('T')[0].split('-');
    const anio = Number(anioStr);
    const mes = Number(mesStr);
    const ahora = new Date();
    if (!Number.isFinite(anio) || !Number.isFinite(mes)) return false;
    return anio === ahora.getFullYear() && mes === ahora.getMonth() + 1;
  }

  mostrar(p: Pestana): void {
    this.pestana = p;
    this.intento = false;
  }

  onTabsKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const tabs = Array.from(
      (event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="tab"]')
    );
    const actual = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (actual === -1) return;
    event.preventDefault();
    const siguiente = event.key === 'ArrowRight'
      ? (actual + 1) % tabs.length
      : (actual - 1 + tabs.length) % tabs.length;
    tabs[siguiente].focus();
    this.mostrar(tabs[siguiente].id === 'tab-consulta' ? 'consulta' : 'facturar');
  }

  cancelar(): void {
    this.formFacturar?.nativeElement.reset();
    this.rfc = '';
    this.numeroTicket = '';
    this.fecha = '';
    this.total = '';
    this.intento = false;
    void this.router.navigate(['/']);
  }

  cancelarConsulta(): void {
    this.formConsulta?.nativeElement.reset();
    this.numeroTicketConsulta = '';
    this.fechaConsulta = '';
    this.totalConsulta = '';
    this.correoConsulta = '';
    this.correoConsultaEnviado = '';
    this.ticketConsultaEnviado = '';
    this.dialogoEnvioAbierto = false;
    this.intento = false;
    void this.router.navigate(['/']);
  }

  continuar(): void {
    if (this.pestana !== 'facturar') {
      this.continuarConsulta();
      return;
    }
    this.intento = true;
    const form = this.formFacturar?.nativeElement;
    if (form && !form.reportValidity()) return;
    if (!this.rfc.trim() || !this.numeroTicket.trim() || !String(this.fecha).trim() || !String(this.total).trim()) {
      this.mostrarError('Capture RFC, número de ticket, fecha y total.');
      return;
    }
    const totalNumero = Number(this.total);
    if (!Number.isFinite(totalNumero) || totalNumero <= 0) {
      this.mostrarError('Capture un total válido mayor a cero.');
      return;
    }
    const fechaTicket = String(this.fecha).trim();
    if (!this.desdeAdmin && !this.esMesActual(fechaTicket)) {
      this.mostrarError('La factura solo puede generarse para compras del mes actual.');
      return;
    }
    this.cargando = true;
    this.facturacion.obtenerDatosFactura(this.rfc, this.numeroTicket, String(this.fecha), totalNumero).subscribe({
      next: (datos) => {
        this.cargando = false;
        const rfcCapturado = this.rfc.trim();
        this.store.guardar(datos, rfcCapturado);
        void this.router.navigate(['/datos-factura'], {
          state: { datos, rfcCapturado },
          queryParams: this.desdeAdmin ? { admin: 1 } : {},
        });
      },
      error: (e: HttpErrorResponse) => {
        this.cargando = false;
        this.mostrarError(this.mensajeError(e));
      },
    });
  }

  continuarConsulta(): void {
    this.intento = true;
    const form = this.formConsulta?.nativeElement;
    if (form && !form.reportValidity()) return;
    const ticket = this.numeroTicketConsulta.trim();
    const correo = this.correoConsulta.trim();
    const fecha = String(this.fechaConsulta ?? '').trim();
    const totalNumero = this.totalConsulta === '' ? undefined : Number(this.totalConsulta);
    if (!ticket || !correo) {
      this.mostrarError('Capture el número de ticket y el correo electrónico.');
      return;
    }
    if (this.totalConsulta !== '' && (!Number.isFinite(totalNumero as number) || (totalNumero as number) <= 0)) {
      this.mostrarError('Capture un total válido mayor a cero.');
      return;
    }
    this.cargando = true;
    this.facturacion.reenviarFactura(correo, ticket, fecha || undefined, totalNumero).subscribe({
      next: () => {
        this.cargando = false;
        this.correoConsultaEnviado = correo;
        this.ticketConsultaEnviado = ticket;
        this.dialogoEnvioAbierto = true;
        this.formConsulta?.nativeElement.reset();
        this.numeroTicketConsulta = '';
        this.correoConsulta = '';
        this.intento = false;
      },
      error: (e: HttpErrorResponse) => {
        this.cargando = false;
        this.mostrarError(this.mensajeError(e));
      },
    });
  }

  cerrarDialogoEnvio(): void {
    this.dialogoEnvioAbierto = false;
  }

  mostrarAyudaTicket(): void {
    this.ayudaTicketVisible = true;
    document.body.style.overflow = 'hidden';
    setTimeout(() => this.closeAyuda?.nativeElement.focus());
  }

  cerrarAyudaTicket(): void {
    this.ayudaTicketVisible = false;
    document.body.style.overflow = '';
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.ayudaTicketVisible) this.cerrarAyudaTicket();
  }

  cerrarError(): void {
    this.errorAbierto = false;
  }

  enviar(): void {
    this.continuar();
  }

  private mostrarError(mensaje: string): void {
    this.errorMensaje = mensaje;
    this.errorAbierto = true;
  }

  private mensajeError(e: HttpErrorResponse): string {
    const detail = (e?.error as { detail?: string; message?: string })?.detail
      ?? (e?.error as { message?: string })?.message;
    if (detail) return detail;
    if (e.status === 0) return 'No se pudo conectar con el servidor. Verifique su conexión.';
    if (e.status === 401) return 'No autorizado. Inicie sesión para continuar.';
    if (e.status === 403) return 'No tiene permisos para consultar esta información.';
    if (e.status === 404) return 'No se encontró información para el RFC y ticket capturados.';
    return 'No se pudo completar la solicitud. Intente de nuevo.';
  }
}
