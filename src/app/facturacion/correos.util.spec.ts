import { MAX_CORREOS, correosValidos, parseCorreos, primerCorreo } from './correos.util';

describe('correos.util', () => {
  it('parsea, limpia y elimina duplicados', () => {
    expect(parseCorreos(' uno@correo.com, dos@correo.com ,UNO@correo.com '))
      .toEqual(['uno@correo.com', 'dos@correo.com']);
  });

  it('rechaza correos inválidos', () => {
    expect(correosValidos('uno@correo.com, invalido')).toBeFalse();
    expect(() => parseCorreos('uno@correo.com, invalido')).toThrowError(/inválido/);
  });

  it('rechaza listas vacías y más del máximo', () => {
    expect(correosValidos(' , ')).toBeFalse();
    const correos = Array.from({ length: MAX_CORREOS + 1 }, (_, i) => `correo${i}@ejemplo.com`);
    expect(correosValidos(correos.join(','))).toBeFalse();
  });

  it('devuelve el primer correo válido', () => {
    expect(primerCorreo(' primero@correo.com, segundo@correo.com '))
      .toBe('primero@correo.com');
  });
});
