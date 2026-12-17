# Cotizador para pymes

Un cliente pide precio por mail o WhatsApp. Este plugin ayuda a Claude a preparar la respuesta en español, con los precios de **tu** lista. Vos la revisás y la enviás.

*English: drafts replies to quote requests for Spanish-speaking small businesses. Prices come from the user's own CSV price list, Claude shows every calculation, and a person reviews and sends every reply. Instructions only: no bundled code.*

## Cómo trabaja

1. Claude lee el pedido y busca cada producto en tu lista.
2. Arma una tabla con cada cuenta: precio por cantidad, importe mínimo, IVA y vencimiento del precio.
3. Escribe la respuesta con tu trato, tus condiciones y tu firma.
4. Compara cada importe, porcentaje y plazo del borrador con la tabla y con tus condiciones.
5. Te muestra el borrador y las cuentas, para que los revises.

Si falta un dato, el precio venció o el producto no está en la lista, no da un total: te dice qué falta.

## Qué necesitás

- Tu lista de precios. Si está en Excel, PDF o una foto, Claude te ayuda a pasarla.
- Opcional: tus condiciones y tu firma.

## Para probarlo

- "Mostrame cómo funciona el cotizador con los datos de ejemplo: un cliente pide 600 cajas de 40x30x30 con el logo impreso."
- "Te paso mi lista de precios en Excel. Preparala para cotizar."
- "Un cliente me escribió esto: 'Hola, ¿cuánto salen 100 cajas medianas y 3 cintas?'. Preparame la respuesta con mi lista."

Los precios y la empresa de las plantillas son inventados.

## Tus datos

El plugin no se conecta a ningún servicio y BonsAI no recibe nada. Son instrucciones en texto, sin programas. Claude trabaja con tu lista y el pedido dentro de tu cuenta, según los términos de tu plan.

El plugin le indica a Claude que no envíe mensajes. Si se lo pedís y tenés tu correo conectado, deja un borrador.

## Límites

- Las cuentas y el control los hace Claude, y puede equivocarse. Revisá los importes y leé el borrador antes de enviarlo.
- No hace facturas ni da asesoramiento impositivo.
- Si algo falla, pedile a Claude que revise tu lista de precios: te dice qué fila tiene el problema.

## Contacto

Lo hace [BonsAI Agentes](https://bonsaiagentes.vercel.app). Si encontrás un error, abrí un *issue* en este repositorio, sin datos de tus clientes.

Licencia MIT.
