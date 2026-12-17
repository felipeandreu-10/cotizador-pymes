// Pruebas del script de cálculo: node pruebas/probar.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'skills', 'cotizar-pedido');
const PLANTILLA = join(raiz, 'assets', 'plantilla-precios.csv');
const EMPRESA = join(raiz, 'assets', 'plantilla-empresa.md');
const dir = mkdtempSync(join(tmpdir(), 'cotizador-'));
let n = 0, bien = 0;

const archivo = (contenido, ext = 'csv') => { const r = join(dir, 'a' + (++n) + '.' + ext); writeFileSync(r, contenido); return r; };
const correr = (...args) => {
  const r = spawnSync(process.execPath, [join(raiz, 'scripts', 'cotizar.mjs'), ...args], { encoding: 'utf8' });
  return { codigo: r.status, error: r.stderr, datos: r.status === 0 ? JSON.parse(r.stdout) : null };
};
const cotizar = (items, lista = PLANTILLA, fecha = '2026-01-15') => correr('cotizar', lista, archivo(JSON.stringify({ items }), 'json'), '--fecha', fecha).datos;
const controlar = (cot, texto, ...mas) => correr('controlar', archivo(JSON.stringify(cot), 'json'), archivo(texto, 'txt'), ...mas).datos;
const lista = (...filas) => archivo(['codigo;producto;precio;moneda;iva', ...filas].join('\n'));
const prueba = (nombre, f) => { try { f(); bien++; console.log('bien  ' + nombre); } catch (e) { process.exitCode = 1; console.log('MAL   ' + nombre + '\n      ' + e.message); } };

const avisos = (c, texto, ...mas) => controlar(c, texto, ...mas).avisos.map(a => a.texto);

prueba('calcula total, IVA y total con IVA', () => {
  const r = cotizar([{ codigo: 'CAJA-40', cantidad: 100 }, { codigo: 'cinta-48', cantidad: 3 }]);
  assert.equal(r.estado, 'completa');
  assert.deepEqual(r.totales[0], { moneda: 'ARS', total_sin_iva: '126.901,50', iva: '26.649,32', total_con_iva: '153.550,82', aviso: null });
});
prueba('usa el precio por cantidad desde el límite justo', () => {
  assert.equal(cotizar([{ codigo: 'CAJA-40', cantidad: 499 }]).lineas[0].precio_unitario_sin_iva, '1.200');
  assert.equal(cotizar([{ codigo: 'CAJA-40', cantidad: 500 }]).lineas[0].precio_unitario_sin_iva, '1.050');
});
prueba('aplica el importe mínimo', () => {
  const l = cotizar([{ codigo: 'IMPR-1C', cantidad: 100 }]).lineas[0];
  assert.equal(l.importe_sin_iva, '60.000'); assert.equal(l.se_aplico_minimo, true);
});
prueba('no cotiza por debajo de la cantidad mínima', () => {
  const r = cotizar([{ codigo: 'CAJA-30', cantidad: 10 }]);
  assert.equal(r.estado, 'revisar'); assert.equal(r.totales, null); assert.match(r.problemas[0].problema, /mínima es 50/);
});
prueba('no usa un precio vencido, sí el último día', () => {
  assert.equal(cotizar([{ codigo: 'FILM-50', cantidad: 1 }], PLANTILLA, '2026-01-31').estado, 'completa');
  assert.match(cotizar([{ codigo: 'FILM-50', cantidad: 1 }], PLANTILLA, '2026-02-01').problemas[0].problema, /venció/);
});
prueba('con un producto desconocido no da total', () => {
  const r = cotizar([{ codigo: 'CAJA-40', cantidad: 100 }, { codigo: 'PALLET', cantidad: 1 }]);
  assert.equal(r.totales, null); assert.equal(r.lineas.length, 1);
});
prueba('sin cantidad, cero o negativa no cotiza', () => {
  for (const cantidad of [undefined, null, 0, -5, 'muchas']) assert.equal(cotizar([{ codigo: 'CAJA-40', cantidad }]).estado, 'revisar');
});
prueba('lee los formatos de número habituales', () => {
  for (const [t, v] of [['38500', '38.500'], ['38.500', '38.500'], ['$ 38.500,50', '38.500,50'], ['"38,500.50"', '38.500,50'], ['38500,5', '38.500,50'], ['0.500', '0,50'], ['12.50', '12,50']])
    assert.equal(cotizar([{ codigo: 'A', cantidad: 1 }], lista('A;Prod;' + t + ';ARS;')).lineas[0].precio_unitario_sin_iva, v, t);
});
prueba('no adivina un número ambiguo', () => {
  assert.match(cotizar([{ codigo: 'A', cantidad: 1 }], lista('A;Prod;38,500;ARS;')).problemas[0].problema, /dos maneras/);
});
prueba('avisa si un precio quedó partido por la coma', () => {
  const r = correr('revisar', archivo('codigo,producto,precio,moneda\nA,Prod,38.500,50,ARS')).datos;
  assert.match(r.errores[0].problema, /más celdas/);
});
prueba('detecta códigos repetidos y precios vacíos', () => {
  assert.equal(correr('revisar', lista('A;Uno;10;ARS;', 'A;Dos;12;ARS;', 'B;Tres;;ARS;')).datos.errores.length, 2);
});
prueba('cantidades con decimales, sin errores de redondeo', () => {
  assert.equal(cotizar([{ codigo: 'A', cantidad: 1.125 }], lista('A;Kilo;0,10;USD;')).lineas[0].importe_sin_iva, '0,11');
  assert.equal(cotizar([{ codigo: 'A', cantidad: 3 }], lista('A;Kilo;1,005;USD;'.replace('1,005', '1.0050'))).lineas[0].importe_sin_iva, '3,02');
});
prueba('separa los totales por moneda', () => {
  const r = cotizar([{ codigo: 'A', cantidad: 1 }, { codigo: 'B', cantidad: 1 }], lista('A;Uno;10;ARS;21', 'B;Dos;20;USD;21'));
  assert.deepEqual(r.totales.map(t => t.moneda), ['ARS', 'USD']);
});
prueba('sin IVA en la lista no lo supone', () => {
  const t = cotizar([{ codigo: 'A', cantidad: 1 }], lista('A;Uno;10;ARS;')).totales[0];
  assert.equal(t.total_con_iva, null); assert.match(t.aviso, /IVA/);
});
prueba('lee archivos guardados por Excel en Windows', () => {
  const r = archivo(Buffer.from('c\xf3digo;producto;precio;moneda\r\nA;Cart\xf3n;10;ARS\r\n', 'latin1'));
  assert.equal(correr('revisar', r).datos.muestra[0].producto, 'Cartón');
});
prueba('busca sin importar tildes ni mayúsculas', () => {
  assert.equal(correr('buscar', PLANTILLA, 'CARTON 40x30').datos.resultados[0].codigo, 'CAJA-40');
});
prueba('el control acepta un borrador correcto', () => {
  const c = cotizar([{ codigo: 'CAJA-40', cantidad: 1000 }]);
  const r = controlar(c, 'Son 1.000 cajas a $ 1.050 cada una: $ 1.050.000 + IVA (21%). Total $1.270.500. Se paga 50% al confirmar.', EMPRESA);
  assert.deepEqual(r, { resultado: 'bien', montos_revisados: 6, avisos: [] });
});
prueba('el control encuentra precios, descuentos y monedas sin respaldo', () => {
  const c = cotizar([{ codigo: 'CAJA-40', cantidad: 100 }]);
  assert.deepEqual(avisos(c, 'Te lo dejo en $ 110.000 con 10% menos'), ['$ 110.000', '10%']);
  assert.deepEqual(avisos(c, 'Cuesta USD 1.200 cada una'), ['USD 1.200']);
  assert.deepEqual(avisos(c, 'Cuesta $ 100'), ['$ 100']);
});
prueba('el control distingue con IVA y sin IVA', () => {
  const c = cotizar([{ codigo: 'CAJA-40', cantidad: 100 }]);
  assert.deepEqual(avisos(c, 'Total con IVA: $ 120.000'), ['Total con IVA: $ 120.000']);
  assert.deepEqual(avisos(c, 'Total sin IVA: $ 145.200'), ['Total sin IVA: $ 145.200']);
  assert.deepEqual(avisos(c, 'Total sin IVA: $ 120.000\nIVA (21%): $ 25.200\nTotal con IVA: $ 145.200'), []);
  assert.deepEqual(avisos(c, 'Total: ARS 120,000 plus VAT. ARS 145,200 VAT included.'), []);
});
prueba('el control avisa de regalos, plazos inventados y montos en palabras', () => {
  const c = cotizar([{ codigo: 'CAJA-40', cantidad: 100 }]);
  assert.deepEqual(avisos(c, 'Las cajas son gratis', EMPRESA), ['gratis']);
  assert.deepEqual(avisos(c, 'Lo entregamos en 5 días hábiles', EMPRESA), ['5 dias']);
  assert.deepEqual(avisos(c, 'Total 900 mil pesos', EMPRESA), ['900 mil']);
  assert.deepEqual(avisos(c, 'La cotización vale por 7 días. Valid for 7 days.', EMPRESA), []);
});
prueba('el control no confunde una medida seguida de un precio', () => {
  const c = cotizar([{ codigo: 'CAJA-40', cantidad: 600 }]);
  assert.deepEqual(avisos(c, '600 cajas 40x30x30 $1.050 cada una. Cajas x 600 $630.000'), []);
});
prueba('con opciones muestra los dos precios y ningún total', () => {
  const r = cotizar([{ pedido: 'cajas medianas', cantidad: 100, opciones: ['CAJA-30', 'CAJA-40'] }, { codigo: 'CINTA-48', cantidad: 3 }]);
  assert.equal(r.estado, 'revisar'); assert.equal(r.totales, null); assert.equal(r.lineas.length, 1);
  assert.deepEqual(r.alternativas[0].opciones.map(o => o.importe_sin_iva), ['85.000', '120.000']);
  assert.deepEqual(avisos(r, 'La de 30 sale $ 85.000 y la de 40, $ 120.000'), []);
});
prueba('un producto sin identificar impide el total', () => {
  const r = cotizar([{ pedido: 'pallets de madera', cantidad: 4 }, { codigo: 'CINTA-48', cantidad: 3 }]);
  assert.equal(r.totales, null); assert.equal(r.problemas[0].pedido, 'pallets de madera');
});
prueba('acepta precios a consultar, sin cotizarlos', () => {
  const l = lista('A;Abono;consultar;ARS;21');
  assert.deepEqual(correr('revisar', l).datos.errores, []);
  assert.match(cotizar([{ codigo: 'A', cantidad: 1 }], l).problemas[0].problema, /consultar/);
});
prueba('busca en plural y deja solo las mejores coincidencias', () => {
  const b = t => correr('buscar', PLANTILLA, t).datos.resultados.map(r => r.codigo);
  assert.deepEqual(b('cintas'), ['CINTA-48']); assert.deepEqual(b('rollos de film'), ['FILM-50']);
  assert.deepEqual(b('cajas de 40x30x30'), ['CAJA-40', 'CAJA-40']); assert.ok(b('cajas medianas').length >= 3); assert.deepEqual(b('zapatos'), []);
});
prueba('compara cantidades sin sumarlas', () => {
  const r = cotizar([{ codigo: 'CAJA-40', cantidades: [450, 500] }]);
  assert.equal(r.totales, null); assert.equal(r.estado, 'revisar');
  assert.deepEqual(r.alternativas[0].opciones.map(o => o.importe_sin_iva), ['540.000', '525.000']);
  assert.deepEqual(avisos(r, '450 cajas: $ 540.000 más IVA\n500 cajas: $ 525.000 más IVA'), []);
  assert.deepEqual(avisos(r, 'Total con IVA: $ 1.288.650').length, 1);
});
prueba('un código repetido no se suma en silencio', () => {
  const r = cotizar([{ codigo: 'CAJA-40', cantidad: 450 }, { codigo: 'CAJA-40', cantidad: 500 }]);
  assert.equal(r.totales, null); assert.match(r.problemas[0].problema, /repetido/);
});
prueba('sin cantidad informa los precios de la lista', () => {
  const r = cotizar([{ codigo: 'CAJA-40' }]);
  assert.equal(r.totales, null); assert.deepEqual(r.precios_por_cantidad.map(x => x.precio_unitario_sin_iva), ['1.200', '1.050']);
  assert.deepEqual(avisos(r, 'Desde 50 unidades: $ 1.200 más IVA\nDesde 500 unidades: $ 1.050 más IVA'), []);
  assert.equal(cotizar([{ pedido: 'cajas', opciones: ['CAJA-30', 'CAJA-40'] }]).precios_por_cantidad.length >= 3, true);
});
prueba('el control avisa de IVA confuso, descuentos, montos en palabras y borrador vacío', () => {
  const c = cotizar([{ codigo: 'CAJA-40', cantidad: 100 }]);
  for (const t of ['Total: $ 120.000', 'El total con los impuestos es de $ 120.000', 'Todo incluido: $ 120.000', 'Los precios ya incluyen IVA: $ 1.200 cada una',
    'Cada caja a 900', 'Precio: 999', 'Total 1270 lucas', 'Total un millón de pesos', 'The boxes are free', 'Free shipping to Rosario', '50% de descuento', 'mitad de precio', ''])
    assert.notDeepEqual(avisos(c, t, EMPRESA), [], t);
  for (const t of ['El envío no es gratis, se cotiza aparte', 'Total: $ 145.200', 'Total con IVA: $ 145.200', '100 cajas: $ 1.200 cada una, $ 120.000 más IVA', 'Feel free to ask.', 'El precio por 100 cajas es de $ 1.200 cada una más IVA'])
    assert.deepEqual(avisos(c, t, EMPRESA), [], t);
});
prueba('los errores de archivo se explican', () => {
  for (const [args, texto] of [[['revisar', 'no-existe.csv'], /No se pudo leer/], [['revisar', archivo('PK\x03\x04', 'xlsx')], /Excel/], [['revisar', archivo('nombre;valor\nA;1')], /faltan columnas/], [[], /Uso/]]) {
    const r = correr(...args); assert.equal(r.codigo, 2); assert.match(r.error, texto);
  }
});

rmSync(dir, { recursive: true, force: true });
console.log('\n' + bien + ' pruebas bien' + (process.exitCode ? ', hay errores' : ''));
