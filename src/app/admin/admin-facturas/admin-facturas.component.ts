import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HeaderComponent } from '../../layout/header/header.component';
import { FooterComponent } from '../../layout/footer/footer.component';
import { LoadingOverlayComponent } from '../../shared/loading-overlay.component';
import { ErrorDialogComponent } from '../../shared/error-dialog.component';
import { FacturasService, FacturaItem } from '../facturas.service';
import { FacturaDialogComponent } from './factura-dialog.component';
import { AdminAuthService } from '../auth.service';

@Component({
    selector: 'app-admin-facturas',
    imports: [CommonModule, FormsModule, HeaderComponent, FooterComponent, LoadingOverlayComponent, ErrorDialogComponent, FacturaDialogComponent],
    templateUrl: './admin-facturas.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./admin-facturas.component.css']
})
export class AdminFacturasComponent implements OnInit {
  facturas: FacturaItem[] = [];
  ticket = '';
  desde = '';
  hasta = '';
  clienteFiltro = '';
  rfc = '';
  estatus = '';
  uuid = '';
  createdAt = '';
  totalFiltro: number | null = null;
  sort = '';
  busquedaAvanzada = false;
  pagina = 1;
  porPagina = 10;
  totalElementos = 0;
  cargando = false;
  error = '';
  facturaSeleccionada?: FacturaItem;
  private totalPaginasApi = 1;
  private cargaId = 0;

  constructor(
    private svc: FacturasService,
    private auth: AdminAuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.establecerMesActual();
    this.cargar();
  }

  get total(): number {
    return this.facturas
      .filter((f) => !this.esCancelada(f))
      .reduce((a, f) => a + (f.total ?? 0), 0);
  }

  get totalPaginas(): number {
    return this.totalPaginasApi;
  }

  get paginas(): number[] {
    const total = this.totalPaginas;
    const maximo = 5;
    if (total <= maximo) return Array.from({ length: total }, (_, i) => i + 1);
    let inicio = Math.max(1, this.pagina - 2);
    const fin = Math.min(total, inicio + maximo - 1);
    inicio = Math.max(1, fin - maximo + 1);
    return Array.from({ length: fin - inicio + 1 }, (_, i) => inicio + i);
  }

  get rango(): string {
    if (this.totalElementos === 0) return '0 de 0';
    const inicio = (this.pagina - 1) * this.porPagina + 1;
    const fin = Math.min(this.pagina * this.porPagina, this.totalElementos);
    return `${inicio}–${fin} de ${this.totalElementos}`;
  }

  irAPagina(p: number): void {
    if (p >= 1 && p <= this.totalPaginas && p !== this.pagina) {
      this.pagina = p;
      this.cargar();
    }
  }

  buscar(): void {
    this.pagina = 1;
    this.cargar();
  }

  salir(): void {
    this.auth.logout();
    void this.router.navigate(['/admin']);
  }

  verDetalle(f: FacturaItem): void {
    this.facturaSeleccionada = f;
  }

  limpiar(): void {
    this.ticket = '';
    this.establecerMesActual();
    this.clienteFiltro = '';
    this.rfc = '';
    this.estatus = '';
    this.uuid = '';
    this.createdAt = '';
    this.totalFiltro = null;
    this.sort = '';
    this.pagina = 1;
    this.cargar();
  }

  cargar(): void {
    const id = ++this.cargaId;
    this.cargando = true;
    this.error = '';
    this.svc
      .obtenerFacturas(this.desde, this.hasta, this.ticket, this.pagina - 1, this.porPagina, this.clienteFiltro, this.rfc, this.estatus, this.uuid, this.createdAt, this.totalFiltro ?? undefined, this.sort)
      .subscribe({
        next: (res) => {
          if (id !== this.cargaId) return;
          this.facturas = res.content ?? [];
          this.totalElementos = res.totalElements ?? 0;
          this.totalPaginasApi = Math.max(1, res.totalPages ?? 1);
          if (this.pagina > this.totalPaginasApi) this.pagina = this.totalPaginasApi;
          this.cargando = false;
        },
        error: () => {
          if (id !== this.cargaId) return;
          this.facturas = [];
          this.totalElementos = 0;
          this.cargando = false;
          this.error = 'No se pudieron cargar las facturas. Verifica la conexi��n e intenta de nuevo.';
        },
      });
  }

  private establecerMesActual(): void {
    const hoy = new Date();
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const fin = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
    this.desde = this.formatearFechaInput(inicio);
    this.hasta = this.formatearFechaInput(fin);
  }

  private formatearFechaInput(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  estado(f: FacturaItem): string {
    const e = (f.estatus ?? '').trim().toLowerCase();
    if (!e) return '';
    return e.charAt(0).toUpperCase() + e.slice(1);
  }

  esCancelada(f: FacturaItem): boolean {
    return (f.estatus ?? '').toLowerCase() === 'cancelada';
  }

  esCargada(f: FacturaItem): boolean {
    return (f.estatus ?? '').toLowerCase() === 'cargada';
  }

  formatearFecha(iso?: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  cliente(f: FacturaItem): string {
    return f.cliente ?? f.razonSocial ?? '';
  }
}
