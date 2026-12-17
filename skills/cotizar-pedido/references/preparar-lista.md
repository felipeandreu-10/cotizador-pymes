# Preparar la lista de precios

El objetivo es un `precios.csv` que la persona pueda mantener en su planilla de siempre.

1. Pedí la lista como la tenga: Excel, CSV, PDF, foto o texto.
2. Pasala a las columnas de `assets/plantilla-precios.csv`. Copiá los precios como están escritos, con sus puntos y comas: el script entiende los formatos habituales y avisa si uno se puede leer de dos maneras. No completes los que faltan ni corrijas los que parecen raros.
3. Revisala:

   ```
   node "${CLAUDE_SKILL_DIR}/scripts/cotizar.mjs" revisar precios.csv
   ```

4. Compará la cantidad de filas con la lista original. Preguntale a la persona por los errores que encontró el script y por las columnas que no sabés, como moneda o IVA. Mostrale hasta cinco precios para que los confirme antes de cotizar.
5. Guardá el archivo donde ella diga. Si ya hay uno con ese nombre, preguntá antes de reemplazarlo.

## Columnas

| Columna | Obligatoria | Qué va |
| --- | --- | --- |
| codigo | Sí | Un código por producto. Si no tienen, creá uno corto y mostráselo |
| producto | Sí | El nombre que usa la empresa |
| precio | Sí | Precio por unidad, sin IVA. Si no tiene precio fijo, escribí `consultar` |
| moneda | Sí | ARS, USD, EUR. Si no está clara, preguntá: `$` puede ser varias monedas |
| unidad | No | Unidad, caja, hora, kilo, pallet |
| desde | No | Cantidad desde la que vale ese precio. Para precios por volumen, repetí el código en otra fila |
| minimo | No | Importe mínimo a cobrar por ese producto |
| iva | No | Porcentaje, por ejemplo 21. Vacío si no lo saben |
| vigente_hasta | No | AAAA-MM-DD. Pasada esa fecha, el script no usa el precio |
| notas | No | Lo que el cliente puede leer: plazo, medidas, qué incluye |

Si la lista trae los precios con IVA incluido, no los conviertas sin preguntar. Separá las columnas con punto y coma.

## Datos de la empresa

Ofrecé completar `assets/plantilla-empresa.md` con lo que la persona ya tenga, por ejemplo dos o tres respuestas que haya mandado. Preguntá lo que falte y dejá vacío lo que no sepa.

## Para volver a usarlo

En claude.ai, los dos archivos se pueden guardar en un Proyecto. En Cowork o Claude Code, en una carpeta de la computadora.
