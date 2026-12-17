# Cotizador para pymes

Un cliente pide precio por mail o WhatsApp. Este plugin ayuda a ChatGPT a preparar la respuesta en español, con los precios de **tu** lista. Vos la revisás y la enviás.

*English: drafts replies to quote requests for Spanish-speaking small businesses. Prices come from the user's own price list, ChatGPT shows every calculation, and a person reviews and sends every reply. Instructions only: no bundled code.*

## Cómo trabaja

1. ChatGPT lee el pedido y busca cada producto en tu lista.
2. Arma una tabla con cada cuenta: precio por cantidad, importe mínimo, IVA y vencimiento del precio.
3. Escribe la respuesta con tu trato, tus condiciones y tu firma.
4. Compara cada importe, porcentaje y plazo del borrador con la tabla y con tus condiciones.
5. Te muestra el borrador y las cuentas, para que los revises.

Si falta un dato, el precio venció o el producto no está en la lista, no da un total: te dice qué falta.

## Qué necesitás

- Tu lista de precios. Si está en Excel, PDF o una foto, ChatGPT te ayuda a pasarla.
- Opcional: tus condiciones y tu firma.

## Para probarlo

- "Mostrame cómo funciona el cotizador con los datos de ejemplo: un cliente pide 600 cajas de 40x30x30 con el logo impreso."
- "Te paso mi lista de precios en Excel. Preparala para cotizar."
- "Un cliente me escribió esto: 'Hola, ¿cuánto salen 100 cajas medianas y 3 cintas?'. Preparame la respuesta con mi lista."

Los precios y la empresa de las plantillas son inventados.

## Privacidad

Política de privacidad del plugin, vigente desde el 17/12/2026.

- **Qué datos usa:** tu lista de precios, los datos de tu empresa y el pedido del cliente, que puede incluir su nombre y su contacto.
- **Para qué:** solo para preparar la respuesta al pedido.
- **Quién los recibe:** BonsAI no recibe ningún dato. El plugin son instrucciones en texto, sin programas ni conexión a otros servicios. ChatGPT procesa lo que le pasás dentro de tu cuenta, según los términos y la política de privacidad de OpenAI.
- **Cuánto se guardan:** BonsAI no guarda nada. Tus conversaciones y archivos se conservan según la configuración de tu cuenta de ChatGPT.
- **Qué podés hacer:** borrar conversaciones y archivos desde ChatGPT, o desinstalar el plugin cuando quieras.

El plugin le indica a ChatGPT que no envíe mensajes. Si se lo pedís y tenés tu correo conectado, deja un borrador.

*Privacy, in English: the plugin uses the price list, company details and customer request you provide, only to draft the reply. BonsAI receives and stores nothing. ChatGPT processes the content in your account under OpenAI's terms. You can delete your conversations and files in ChatGPT, or uninstall the plugin, at any time.*

## Límites

- Las cuentas y el control los hace ChatGPT, y puede equivocarse. Revisá los importes y leé el borrador antes de enviarlo.
- No hace facturas ni da asesoramiento impositivo.
- Si algo falla, pedile a ChatGPT que revise tu lista de precios: te dice qué fila tiene el problema.

## Contacto

Lo hace [BonsAI Agentes](https://bonsaiagentes.vercel.app), el proyecto de Felipe Andreu. Si encontrás un error, abrí un *issue* en este repositorio, sin datos de tus clientes.

Licencia MIT.
