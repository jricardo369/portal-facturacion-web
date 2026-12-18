import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AdminAuthService } from './auth.service';
import { API_BASE } from '../shared/api-base';

export interface FacturaItem {
  idFactura?: number | null;
  folio?: string | null;
  serie?: string | null;
  fecha?: string | null;
  cliente?: string | null;
  rfc?: string | null;
  razonSocial?: string | null;
  correo?: string | null;
  noTicket?: string | null;
  tickets?: { numeroTicket?: string | null; subtotal?: number | null; iva?: number | null; isr?: number | null; cedular?: number | null; total?: number | null }[] | null;
  subtotal?: number | null;
  impuesto?: number | null;
  iva?: number | null;
  isr?: number | null;
  cedular?: number | null;
  total?: number | null;
  estatus?: string | null;
  uuid?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface PaginaFactura {
  content?: FacturaItem[] | null;
  page?: number | null;
  size?: number | null;
  totalElements?: number | null;
  totalPages?: number | null;
}

@Injectable({ providedIn: 'root' })
export class FacturasService {
  private readonly BASE = `${API_BASE}/facturas`;

  constructor(private http: HttpClient, private auth: AdminAuthService) {}

  obtenerFacturas(
    desde: string, hasta: string, noTicket: string, page: number, size: number,
    cliente?: string, rfc?: string, estatus?: string, uuid?: string,
    createdAt?: string, total?: number, sort?: string
  ): Observable<PaginaFactura> {
    let params = new HttpParams().set('page', String(page)).set('size', String(size));
    if (desde?.trim()) params = params.set('desde', `${desde}T00:00:00Z`);
    if (hasta?.trim()) params = params.set('hasta', `${hasta}T23:59:59.999Z`);
    if (noTicket?.trim()) params = params.set('noTicket', noTicket.trim());
    if (cliente?.trim()) params = params.set('cliente', cliente.trim());
    if (rfc?.trim()) params = params.set('rfc', rfc.trim());
    if (estatus?.trim()) params = params.set('estatus', estatus.trim());
    if (uuid?.trim()) params = params.set('uuid', uuid.trim());
    if (createdAt?.trim()) params = params.set('createdAt', createdAt.trim());
    if (total !== undefined && total !== null && Number.isFinite(Number(total))) params = params.set('total', String(total));
    if (sort?.trim()) params = params.set('sort', sort.trim());
    return this.http.get<PaginaFactura>(this.BASE, { params, headers: this.headers() });
  }

  descargarXml(uuid: string): Observable<Blob> {
    const params = new HttpParams().set('uuid', uuid.trim());
    return this.http.get(`${API_BASE}/facturacion/factura/xml`,
      { params, headers: this.headers(), responseType: 'blob' });
  }

  descargarPdf(uuid: string): Observable<Blob> {
    const params = new HttpParams().set('uuid', uuid.trim());
    return this.http.get(`${API_BASE}/facturacion/factura/pdf`,
      { params, headers: this.headers(), responseType: 'blob' });
  }

  private headers(): HttpHeaders {
    const session = this.auth.getSession<{ token?: string; tokenType?: string }>();
    const token = session?.token?.trim();
    if (!token) return new HttpHeaders();
    const tipo = session?.tokenType?.trim() || 'Bearer';
    return new HttpHeaders().set('Authorization', `${tipo} ${token}`);
  }
}
