# Cotizador para pymes

Un cliente pide precio por mail o WhatsApp. Este plugin ayuda a Claude a preparar la respuesta en español, con los precios de **tu** lista. Vos la revisás y la enviás.

*English: drafts replies to quote requests for Spanish-speaking small businesses. Prices come from the user's own CSV price list, a bundled script does the math, and a person reviews and sends every reply.*

## Cómo trabaja

1. Claude lee el pedido y busca cada producto en tu lista.
2. Un script hace las cuentas: precio por cantidad, importe mínimo, IVA y vencimiento del precio.
3. Claude escribe la respuesta con tu trato, tus condiciones y tu firma.
4. El script controla que los montos, porcentajes y plazos del borrador estén en la cotización o en tus condiciones.

Si falta un dato, el precio venció o el producto no está en la lista, no da un total: te dice qué falta.

## Qué necesitás

- Tu lista de precios. Si está en Excel, PDF o una foto, Claude te ayuda a pasarla.
- Opcional: tus condiciones y tu firma.
- Node.js 18 o posterior, si lo usás en tu computadora. Sin Node, Claude hace las cuentas paso a paso y avisa que no hubo control automático.

## Instalarlo en Claude Code

```
/plugin install cotizador-pymes-bonsai-agentes --marketplace felipeandreu-10/cotizador-pymes
```

## Para probarlo

- "Mostrame cómo funciona el cotizador con los datos de ejemplo: un cliente pide 600 cajas de 40x30x30 con el logo impreso."
- "Te paso mi lista de precios en Excel. Preparala para cotizar."
- "Un cliente me escribió esto: 'Hola, ¿cuánto salen 100 cajas medianas y 3 cintas?'. Preparame la respuesta con mi lista."

Los precios y la empresa de las plantillas son inventados.

## Tus datos

El plugin no se conecta a ningún servicio y BonsAI no recibe nada. El script lee los archivos que le indicás y muestra el resultado; no usa la red ni guarda archivos. Claude trabaja con tu lista y el pedido dentro de tu cuenta, según los términos de tu plan.

El plugin le indica a Claude que no envíe mensajes. Si se lo pedís y tenés tu correo conectado, deja un borrador.

## Límites

- El control revisa cifras y algunas palabras, como "gratis". No entiende el texto: puede no notar un producto equivocado, un precio puesto al lado de otro producto o una promesa de más. Leé el borrador antes de enviarlo.
- No hace facturas ni da asesoramiento impositivo.
- Si algo falla, pedile a Claude que revise tu lista de precios: te dice qué fila tiene el problema.

## Contacto

Lo hace [BonsAI Agentes](https://bonsaiagentes.vercel.app). Si encontrás un error, abrí un *issue* en este repositorio, sin datos de tus clientes.

Licencia MIT.
