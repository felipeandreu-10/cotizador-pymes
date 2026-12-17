// Cotizador para pymes. Lee una lista de precios en CSV y hace las cuentas.
// No usa la red, no instala nada y no escribe archivos: solo muestra el resultado.
//
//   node cotizar.mjs revisar   precios.csv
//   node cotizar.mjs buscar    precios.csv "caja chica"
//   node cotizar.mjs cotizar   precios.csv pedido.json [--fecha AAAA-MM-DD]
//   node cotizar.mjs controlar cotizacion.json borrador.txt [empresa.md]
//
// pedido.json: {"items":[
//   {"codigo":"CAJA-40","cantidad":100},                                             producto claro
//   {"pedido":"cajas medianas","cantidad":100,"opciones":["CAJA-30","CAJA-40"]},     el cliente tiene que elegir
//   {"codigo":"CAJA-40","cantidades":[450,500]},                                     el cliente compara cantidades
//   {"pedido":"pallets de madera","cantidad":4}                                      no está en la lista
// ]}

import { readFileSync } from 'node:fs';

const ESCALA = 10000n; // los números se guardan como enteros, con 4 decimales
const COLUMNAS = ['codigo', 'producto', 'unidad', 'precio', 'moneda', 'desde', 'minimo', 'iva', 'vigente_hasta', 'notas'];
const OBLIGATORIAS = ['codigo', 'producto', 'precio', 'moneda'];

class ErrorDeUso extends Error {}

const normalizar = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

function leerTexto(ruta) {
  let bytes;
  try { bytes = readFileSync(ruta); } catch { throw new ErrorDeUso('No se pudo leer el archivo: ' + ruta); }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) throw new ErrorDeUso('El archivo es un Excel, no un CSV: ' + ruta);
  let texto;
  try { texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { texto = new TextDecoder('windows-1252').decode(bytes); }
  return texto.replace(/^﻿/, '');
}

function leerJson(ruta) {
  try { return JSON.parse(leerTexto(ruta)); }
  catch (e) { if (e instanceof ErrorDeUso) throw e; throw new ErrorDeUso('El archivo no es un JSON válido: ' + ruta); }
}

function aEscala(entero, decimales = '') {
  return BigInt(entero) * ESCALA + BigInt(decimales.padEnd(4, '0'));
}

// Acepta 38500 · 38.500 · 38.500,50 · 38,500.50 · 38500,5 · $ 38.500
// Devuelve null si está vacío. Si se puede leer de dos maneras (38,500), avisa en vez de adivinar.
function numero(valor) {
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) throw new Error('no es un número');
    const t = String(valor);
    if (!/^\d+(\.\d{1,4})?$/.test(t)) throw new Error('"' + t + '" no es un número positivo con hasta 4 decimales');
    return aEscala(...t.split('.'));
  }
  const t = String(valor ?? '').replace(/US\$|U\$S|[$€]|\s| /gi, '');
  if (!t) return null;
  let m;
  if (/^\d+$/.test(t)) return aEscala(t);
  if ((m = t.match(/^([1-9]\d{0,2}(?:\.\d{3})+)(?:,(\d{1,4}))?$/))) return aEscala(m[1].replace(/\./g, ''), m[2]);
  if ((m = t.match(/^([1-9]\d{0,2}(?:,\d{3})+)\.(\d{1,4})$/))) return aEscala(m[1].replace(/,/g, ''), m[2]);
  if (/^[1-9]\d{0,2}(,\d{3}){2,}$/.test(t)) return aEscala(t.replace(/,/g, ''));
  if (/^[1-9]\d{0,2},\d{3}$/.test(t)) throw new Error('"' + t + '" se puede leer de dos maneras; escribilo sin separador de miles');
  if ((m = t.match(/^(\d+)[.,](\d{1,4})$/))) return aEscala(m[1], m[2]);
  throw new Error('"' + String(valor).trim() + '" no es un número');
}

const centavos = n => (n + 50n) / 100n * 100n; // redondeo a 2 decimales, medio hacia arriba
const multiplicar = (a, b) => centavos((a * b + ESCALA / 2n) / ESCALA);

function mostrar(n) {
  const entero = String(n / ESCALA).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dec = String(n % ESCALA).padStart(4, '0').replace(/0+$/, '');
  return dec ? entero + ',' + dec.padEnd(2, '0') : entero;
}

// Lee de vuelta un número escrito por mostrar()
const desdeTexto = t => aEscala(...t.replace(/\./g, '').split(','));

function separarCsv(texto) {
  const primera = texto.split(/\r?\n/, 1)[0];
  const sep = [';', '\t', ','].map(c => [c, primera.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const filas = [];
  let fila = [], celda = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { celda += '"'; i++; }
      else if (c === '"') comillas = false;
      else celda += c;
    } else if (c === '"' && !celda.trim()) { comillas = true; celda = ''; }
    else if (c === sep) { fila.push(celda); celda = ''; }
    else if (c === '\n') { fila.push(celda); filas.push(fila); fila = []; celda = ''; }
    else if (c !== '\r') celda += c;
  }
  if (comillas) throw new ErrorDeUso('El CSV tiene unas comillas sin cerrar.');
  if (celda || fila.length) { fila.push(celda); filas.push(fila); }
  return filas;
}

function fechaValida(t) {
  const m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.toISOString().slice(0, 10) === t;
}

function leerPrecios(ruta) {
  const filas = separarCsv(leerTexto(ruta));
  const cabecera = (filas.shift() || []).map(c => normalizar(c).replace(/ /g, '_'));
  const faltan = OBLIGATORIAS.filter(c => !cabecera.includes(c));
  if (faltan.length) throw new ErrorDeUso('A la lista de precios le faltan columnas: ' + faltan.join(', ') + '. Columnas posibles: ' + COLUMNAS.join(', ') + '.');
  const repetidas = cabecera.filter((c, i) => c && cabecera.indexOf(c) !== i);
  if (repetidas.length) throw new ErrorDeUso('La lista de precios tiene columnas repetidas: ' + repetidas.join(', ') + '.');
  const precios = [], errores = [], vistos = new Set();

  filas.forEach((celdas, i) => {
    if (!celdas.some(c => c.trim())) return;
    const linea = i + 2;
    const mal = t => errores.push({ fila: linea, codigo: f.codigo || null, problema: t });
    const f = Object.fromEntries(cabecera.map((c, j) => [c, (celdas[j] ?? '').trim()]));
    const p = { fila: linea, codigo: f.codigo, producto: f.producto, unidad: f.unidad || '', moneda: (f.moneda || '').toUpperCase(), vigente_hasta: f.vigente_hasta || '', notas: f.notas || '' };
    const antes = errores.length;
    p.consultar = /^(a )?(consultar|convenir|cotizar)$/.test(normalizar(f.precio));
    if (celdas.length > cabecera.length) mal('tiene más celdas que columnas; revisá si un precio con coma quedó partido');
    if (!p.codigo) mal('falta el código');
    if (!p.producto) mal('falta el producto');
    if (!p.moneda) mal('falta la moneda');
    for (const c of ['precio', 'desde', 'minimo', 'iva']) {
      try { p[c] = c === 'precio' && p.consultar ? null : numero(f[c]); } catch (e) { p[c] = null; mal(c + ': ' + e.message); }
    }
    if (p.precio === null && !p.consultar && !errores.slice(antes).some(e => e.problema.startsWith('precio'))) mal('falta el precio');
    if (p.precio === 0n) mal('el precio es cero');
    if (p.vigente_hasta && !fechaValida(p.vigente_hasta)) mal('vigente_hasta tiene que ser AAAA-MM-DD');
    const clave = normalizar(p.codigo) + '|' + (p.desde ?? 0n);
    if (p.codigo && vistos.has(clave)) mal('el código está repetido para la misma cantidad');
    vistos.add(clave);
    p.valida = errores.length === antes;
    precios.push(p);
  });
  return { precios, errores };
}

const resumen = p => ({
  codigo: p.codigo, producto: p.producto, unidad: p.unidad, precio: p.consultar ? 'a consultar' : p.precio === null ? null : mostrar(p.precio), moneda: p.moneda,
  desde: p.desde === null ? null : mostrar(p.desde), minimo: p.minimo === null ? null : mostrar(p.minimo),
  iva: p.iva === null ? null : mostrar(p.iva), vigente_hasta: p.vigente_hasta || null, notas: p.notas || null,
});

function revisar(ruta, fecha) {
  const { precios, errores } = leerPrecios(ruta);
  return {
    filas: precios.length, filas_sin_errores: precios.filter(p => p.valida).length, errores,
    vencidos: precios.filter(p => p.valida && p.vigente_hasta && p.vigente_hasta < fecha).map(p => p.codigo),
    a_consultar: precios.filter(p => p.consultar).map(p => p.codigo),
    sin_iva_indicado: precios.filter(p => p.iva === null).length,
    muestra: precios.filter(p => p.valida).slice(0, 5).map(resumen),
  };
}

const VACIAS = new Set('a al con de del el en la las lo los o para por un una unos unas y'.split(' '));

// "cajas" → "caja", "cartones" → "carton"
const singular = t => t.length < 4 ? t : t.replace(/([lnrdz])es$/, '$1').replace(/([aeiou])s$/, '$1');

function buscar(ruta, consulta) {
  const palabras = normalizar(consulta).split(/[^a-z0-9ñ.,/-]+/).filter(x => x && !VACIAS.has(x)).map(singular);
  if (!palabras.length) throw new ErrorDeUso('Falta el texto a buscar.');
  const conPuntos = leerPrecios(ruta).precios.map(p => {
    const t = normalizar([p.codigo, p.producto, p.unidad].join(' '));
    return { p, puntos: palabras.filter(x => t.includes(x)).length };
  });
  const maximo = Math.max(0, ...conPuntos.map(x => x.puntos));
  const mejores = maximo ? conPuntos.filter(x => x.puntos === maximo) : [];
  return {
    consulta, coincidencia: maximo === palabras.length ? 'todas las palabras' : maximo + ' de ' + palabras.length + ' palabras',
    encontrados: mejores.length, resultados: mejores.slice(0, 20).map(x => resumen(x.p)),
  };
}

// Devuelve la línea calculada, o { problema } si no se puede dar un precio
function calcularLinea({ precios, errores }, codigo, cantidadPedida, fecha) {
  const igual = c => normalizar(c) === normalizar(codigo);
  const filas = precios.filter(p => igual(p.codigo));
  if (!filas.length) return { problema: 'no está en la lista de precios' };
  const error = errores.find(e => igual(e.codigo));
  if (error) return { problema: 'la lista tiene un error en la fila ' + error.fila + ': ' + error.problema };
  let cantidad;
  try { cantidad = numero(cantidadPedida); } catch (e) { return { problema: 'cantidad: ' + e.message }; }
  if (!cantidad) return { problema: 'falta la cantidad' };

  const tramos = filas.slice().sort((a, b) => ((a.desde ?? 0n) < (b.desde ?? 0n) ? -1 : 1));
  const p = tramos.filter(t => (t.desde ?? 0n) <= cantidad).pop();
  if (!p) return { problema: 'la cantidad mínima es ' + mostrar(tramos[0].desde) + (tramos[0].unidad ? ' (' + tramos[0].unidad + ')' : '') };
  if (p.consultar) return { problema: 'el precio es a consultar' };
  if (p.vigente_hasta && p.vigente_hasta < fecha) return { problema: 'el precio venció el ' + p.vigente_hasta };

  const calculado = multiplicar(p.precio, cantidad);
  const aplicaMinimo = p.minimo !== null && p.minimo > calculado;
  const neto = aplicaMinimo ? centavos(p.minimo) : calculado;
  return { p, cantidad, neto, aplicaMinimo, iva: p.iva === null ? null : multiplicar(neto, p.iva / 100n) };
}

// Precios unitarios que se pueden informar cuando el cliente no dijo la cantidad
function tramosVigentes({ precios, errores }, codigo, fecha) {
  const igual = c => normalizar(c) === normalizar(codigo);
  if (errores.some(e => igual(e.codigo))) return [];
  return precios.filter(p => igual(p.codigo) && !p.consultar && !(p.vigente_hasta && p.vigente_hasta < fecha)).map(p => ({
    codigo: p.codigo, producto: p.producto, unidad: p.unidad, moneda: p.moneda,
    desde: p.desde === null ? null : mostrar(p.desde), precio_unitario_sin_iva: mostrar(p.precio),
    importe_minimo: p.minimo === null ? null : mostrar(p.minimo), iva_porcentaje: p.iva === null ? null : mostrar(p.iva), notas: p.notas || null,
  }));
}

const mostrarLinea = l => ({
  codigo: l.p.codigo, fila: l.p.fila, producto: l.p.producto, cantidad: mostrar(l.cantidad), unidad: l.p.unidad, moneda: l.p.moneda,
  precio_unitario_sin_iva: mostrar(l.p.precio), importe_sin_iva: mostrar(l.neto), se_aplico_minimo: l.aplicaMinimo,
  iva_porcentaje: l.p.iva === null ? null : mostrar(l.p.iva), iva: l.iva === null ? null : mostrar(l.iva),
  importe_con_iva: l.iva === null ? null : mostrar(l.neto + l.iva),
  vigente_hasta: l.p.vigente_hasta || null, notas: l.p.notas || null,
});

function cotizar(ruta, pedido, fecha) {
  if (!Array.isArray(pedido?.items) || !pedido.items.length) throw new ErrorDeUso('El pedido tiene que traer "items".');
  const lista = leerPrecios(ruta);
  const lineas = [], alternativas = [], precios_por_cantidad = [], problemas = [];
  const veces = {};
  for (const i of pedido.items) if (i?.codigo) { const c = normalizar(i.codigo); veces[c] = (veces[c] || 0) + 1; }
  const agregarOpciones = (pedidoCliente, pares) => {
    const calculadas = pares.map(([codigo, cantidad]) => ({ codigo, cantidad, ...calcularLinea(lista, codigo, cantidad, fecha) }));
    alternativas.push({
      pedido: pedidoCliente, opciones: calculadas.filter(o => !o.problema).map(mostrarLinea),
      sin_precio: calculadas.filter(o => o.problema).map(o => ({ codigo: o.codigo, cantidad: String(o.cantidad ?? ''), problema: o.problema })),
    });
  };

  for (const item of pedido.items) {
    const codigo = String(item?.codigo ?? '').trim();
    const pedidoCliente = String(item?.pedido ?? '').trim() || codigo || null;
    const anotar = problema => problemas.push({ pedido: pedidoCliente, problema });
    const sinCantidad = [undefined, null, ''].includes(item?.cantidad);
    if (codigo && veces[normalizar(codigo)] > 1) anotar('el código está repetido en el pedido: sumá las cantidades o usá "cantidades" si son opciones');
    else if (codigo && Array.isArray(item.cantidades) && item.cantidades.length) {
      agregarOpciones(pedidoCliente, item.cantidades.map(c => [codigo, c]));
      anotar('el cliente tiene que elegir una cantidad');
    } else if (sinCantidad && (codigo || item?.opciones?.length)) {
      const codigos = codigo ? [codigo] : item.opciones.map(String);
      for (const c of codigos) precios_por_cantidad.push(...tramosVigentes(lista, c, fecha));
      anotar('falta la cantidad');
    } else if (codigo) {
      const l = calcularLinea(lista, codigo, item.cantidad, fecha);
      if (l.problema) anotar(l.problema); else lineas.push(l);
    } else if (Array.isArray(item?.opciones) && item.opciones.length) {
      agregarOpciones(pedidoCliente, item.opciones.map(o => [String(o), item.cantidad]));
      anotar('el cliente tiene que elegir una opción');
    } else anotar('no se encontró en la lista de precios');
  }

  const completa = problemas.length === 0;
  const monedas = [...new Set(lineas.map(l => l.p.moneda))];
  return {
    estado: completa ? 'completa' : 'revisar',
    fecha,
    lineas: lineas.map(mostrarLinea),
    alternativas,
    precios_por_cantidad,
    problemas,
    // Sin total si algo quedó sin resolver: un total parcial se puede confundir con el precio final
    totales: completa ? monedas.map(m => {
      const ls = lineas.filter(l => l.p.moneda === m);
      const neto = ls.reduce((a, l) => a + l.neto, 0n);
      const conIva = ls.every(l => l.iva !== null);
      const iva = conIva ? ls.reduce((a, l) => a + l.iva, 0n) : null;
      return { moneda: m, total_sin_iva: mostrar(neto), iva: conIva ? mostrar(iva) : null, total_con_iva: conIva ? mostrar(neto + iva) : null, aviso: conIva ? null : 'La lista no indica el IVA de todos los productos.' };
    }) : null,
  };
}

const MONEDA = '(?:US\\$|U\\$S|\\$|€|USD|ARS|EUR|UYU|CLP|MXN|COP|PEN|BRL)';
const NUM = '\\d+(?:[.,]\\d+)*';

// Solo cuando el texto lo dice sin dudas: "$" puede ser cualquier moneda
const monedaDe = t => /US\$|U\$S|USD|d[oó]lares/i.test(t) ? 'USD' : /€|EUR|euros/i.test(t) ? 'EUR' : (t.match(/ARS|UYU|CLP|MXN|COP|PEN|BRL/i) || [''])[0].toUpperCase();

function montos(texto) {
  const lista = [];
  // Un "$" seguido de un número es del número que sigue: "600 $1.050" no es "600 pesos"
  const re = new RegExp(`${MONEDA}\\s*(${NUM})(?:\\s*(mil|millones|mill[oó]n)\\b)?|(${NUM})\\s*(mil|millones|mill[oó]n)\\b|(${NUM})\\s*(?:${MONEDA}(?!\\s*\\d)|pesos|d[oó]lares|euros)|(${NUM})\\s*(%)|(?<![\\d.,])([1-9]\\d{0,2}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?)(?![\\d])`, 'gi');
  for (const m of texto.matchAll(re)) {
    const crudo = m[1] ?? m[3] ?? m[5] ?? m[6] ?? m[8];
    const multiplo = m[2] ?? m[4];
    let valor;
    try { valor = numero(crudo); }
    catch { valor = /^\d{1,3},\d{3}$/.test(crudo) ? numero(crudo.replace(',', '')) : null; }
    if (valor !== null && multiplo) valor *= /^mil$/i.test(multiplo) ? 1000n : 1000000n;
    lista.push({ texto: m[0].trim(), valor, tipo: m[7] ? 'porcentaje' : m[8] ? 'suelto' : 'dinero', moneda: monedaDe(m[0]) });
  }
  return lista;
}

// "5 días hábiles" → "5 dia". Sirve para comparar plazos escritos en español o en inglés
function plazos(texto) {
  const unidad = t => /^d/.test(t) ? 'dia' : /^h/.test(t) ? 'hora' : /^(se|w)/.test(t) ? 'semana' : 'mes';
  return [...normalizar(texto).matchAll(/(\d+)\s*(?:(?:working|business)\s+)?(dias?|horas?|hs|semanas?|mes(?:es)?|days?|hours?|weeks?|months?)\b/g)]
    .map(m => ({ texto: m[0], clave: m[1] + ' ' + unidad(m[2]) }));
}

const REGALO = /(?<!\bno (?:es|son|sale|salen|is|are) )\b(gratis|gratuit[oa]s?|sin cargo|sin costo|bonificad[oa]s?|for free|free of charge|no charge|free (?:shipping|delivery)|(?:is|are) free)\b/g;
const regalos = texto => normalizar(texto).match(REGALO) || [];

// Todo monto, porcentaje, plazo o regalo del borrador tiene que estar en la cotización o en los datos de la empresa
function controlar(cotizacion, borrador, empresa = '') {
  if (!Array.isArray(cotizacion?.lineas)) throw new ErrorDeUso('El primer archivo tiene que ser el resultado de "cotizar".');
  if (!borrador.trim()) return { resultado: 'corregir', montos_revisados: 0, avisos: [{ texto: '', motivo: 'el borrador está vacío' }] };
  const lineas = [...cotizacion.lineas, ...(cotizacion.alternativas || []).flatMap(a => a.opciones), ...(cotizacion.precios_por_cantidad || [])];
  const totales = cotizacion.totales || [];
  const respaldo = [empresa, ...lineas.map(l => l.notas || '')].join('\n');
  const conjunto = valores => new Set(valores.filter(Boolean).map(v => String(desdeTexto(v))));
  const sinIva = conjunto([...lineas.flatMap(l => [l.precio_unitario_sin_iva, l.importe_sin_iva, l.importe_minimo]), ...totales.map(t => t.total_sin_iva)]);
  const conIva = conjunto([...lineas.map(l => l.importe_con_iva), ...totales.map(t => t.total_con_iva)]);
  const validos = {
    dinero: new Set([...sinIva, ...conIva, ...conjunto([...lineas, ...totales].map(x => x.iva))]),
    porcentaje: conjunto(lineas.map(l => l.iva_porcentaje)),
    suelto: conjunto(lineas.flatMap(l => [l.cantidad, l.desde])),
  };
  const deLaEmpresa = new Set();
  const monedas = new Set(lineas.map(l => l.moneda));
  for (const m of montos(respaldo)) {
    if (m.valor !== null) { validos[m.tipo].add(String(m.valor)); deLaEmpresa.add(String(m.valor)); }
    if (m.moneda) monedas.add(m.moneda);
  }

  const avisos = [];
  const avisar = (texto, motivo) => avisos.push({ texto, motivo });
  const encontrados = montos(borrador);
  for (const m of encontrados) {
    const v = String(m.valor);
    if (m.valor === null) avisar(m.texto, 'no se entiende el número');
    else if (m.moneda && !monedas.has(m.moneda)) avisar(m.texto, 'la cotización no está en esa moneda');
    else if (!validos[m.tipo].has(v) && !(m.tipo === 'suelto' && validos.dinero.has(v))) avisar(m.texto, 'no está en la cotización ni en los datos de la empresa');
  }

  // En los renglones con un solo importe, "con IVA" y "sin IVA" tienen que corresponder a ese importe
  for (const renglon of borrador.split(/\n|(?<=[.;])\s+/)) {
    const importes = montos(renglon).filter(m => m.tipo === 'dinero' && m.valor !== null);
    if (importes.length !== 1) continue;
    const v = String(importes[0].valor), t = normalizar(renglon);
    if (!validos.dinero.has(v) || deLaEmpresa.has(v)) continue;
    const diceCon = /\b(con iva|iva incluido|incluyen? (?:el )?iva|con (?:los )?impuestos|impuestos incluidos|todo incluido|final|vat included|including vat|incl\.? vat)\b/.test(t);
    const diceSin = /\bsin iva\b|(\+|\bmas) iva\b|\b(plus|excluding|before) vat\b|\+ vat\b/.test(t);
    if (/^\W*(el |the )?(precio |importe )?total\b/.test(t) && !diceCon && !diceSin && !/\b(iva|vat)\b/.test(t) && sinIva.has(v) && !conIva.has(v)) avisar(renglon.trim(), 'aclará que ese total es sin IVA');
    if (diceCon && !diceSin && !conIva.has(v)) avisar(renglon.trim(), 'ese importe no incluye IVA');
    if (diceSin && !diceCon && !sinIva.has(v)) avisar(renglon.trim(), 'ese importe no es sin IVA');
  }

  // Montos escritos en palabras o sin signo, y descuentos: el resto del control no los ve
  const plano = normalizar(borrador);
  for (const m of plano.matchAll(/\b(?:\d[\d.,]*\s*)?(?:lucas?|palos?)\b|\b(?:un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|cien|quinientos)\s+(?:mil|mill[o]n(?:es)?)\b/g)) avisar(m[0], 'escribí el importe en números y con su moneda');
  for (const m of plano.matchAll(/\b(?:precio|total|cuesta|cuestan|sale|salen|cada un[oa]|por unidad|caja a|unidad a)\s*:?\s*(?:de |a |es |son )?(\d+(?:[.,]\d+)?)(?![\d.,]*\s*(?:%|mil\b|pesos|dolares|euros|usd|ars|\$|[a-z]))/g)) avisar(m[0], 'falta la moneda, o no es un precio');
  const descuentos = t => [...normalizar(t).matchAll(/\d+(?:[.,]\d+)?\s*%\s*(?:de\s+)?(?:descuento|off\b|discount|bonificacion)|(?:descuento|discount|bonificacion)\s*(?:del?|of)?\s*(?:el )?\d+(?:[.,]\d+)?\s*%|mitad de precio|half price/g)].map(m => m[0]);
  const descuentosValidos = new Set(descuentos(respaldo));
  for (const d of descuentos(borrador)) if (!descuentosValidos.has(d)) avisar(d, 'ese descuento no está en los datos de la empresa');

  const plazosValidos = new Set(plazos(respaldo).map(x => x.clave));
  for (const x of plazos(borrador)) if (!plazosValidos.has(x.clave)) avisar(x.texto, 'ese plazo no está en los datos de la empresa');
  const regalosValidos = new Set(regalos(respaldo));
  for (const x of regalos(borrador)) if (!regalosValidos.has(x)) avisar(x, 'la empresa no ofrece eso');

  return { resultado: avisos.length ? 'corregir' : 'bien', montos_revisados: encontrados.length, avisos };
}

function principal(args) {
  const hoy = new Date();
  let fecha = [hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const i = args.indexOf('--fecha');
  if (i !== -1) {
    fecha = args[i + 1] || '';
    if (!fechaValida(fecha)) throw new ErrorDeUso('--fecha tiene que ser AAAA-MM-DD.');
    args.splice(i, 2);
  }
  const [accion, a, b, c] = args;
  if (accion === 'revisar' && a) return revisar(a, fecha);
  if (accion === 'buscar' && a && b) return buscar(a, b);
  if (accion === 'cotizar' && a && b) return cotizar(a, leerJson(b), fecha);
  if (accion === 'controlar' && a && b) return controlar(leerJson(a), leerTexto(b), c ? leerTexto(c) : '');
  throw new ErrorDeUso('Uso: revisar precios.csv | buscar precios.csv "texto" | cotizar precios.csv pedido.json | controlar cotizacion.json borrador.txt [empresa.md]');
}

try {
  console.log(JSON.stringify(principal(process.argv.slice(2)), null, 2));
} catch (e) {
  if (!(e instanceof ErrorDeUso)) throw e;
  console.error(e.message);
  process.exitCode = 2;
}
