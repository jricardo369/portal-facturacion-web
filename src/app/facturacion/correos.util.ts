const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const MAX_CORREOS = 10;

export function parseCorreos(valor: string | null | undefined): string[] {
  const texto = (valor ?? '').trim();
  if (!texto) return [];
  const unicos = new Map<string, string>();
  for (const parte of texto.split(',')) {
    const correo = parte.trim();
    if (!correo) continue;
    if (correo.length > 150 || !CORREO.test(correo)) {
      throw new Error(`Correo electrónico inválido: ${correo}`);
    }
    const clave = correo.toLowerCase();
    if (!unicos.has(clave)) {
      unicos.set(clave, correo);
    }
  }
  if (unicos.size > MAX_CORREOS) {
    throw new Error(`Solo se permiten hasta ${MAX_CORREOS} correos por envío.`);
  }
  return [...unicos.values()];
}

export function correosValidos(valor: string | null | undefined): boolean {
  try {
    return parseCorreos(valor).length > 0;
  } catch {
    return false;
  }
}

export function primerCorreo(valor: string | null | undefined): string {
  try {
    return parseCorreos(valor)[0] ?? '';
  } catch {
    return (valor ?? '').split(',')[0]?.trim() ?? '';
  }
}

export function formatearCorreos(correos: string[]): string {
  return correos.join(', ');
}
