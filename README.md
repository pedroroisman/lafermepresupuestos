# La Ferme · Estudio de historias

Herramienta web para armar historias (9:16) y posts (4:5) de Instagram con la identidad de La Ferme, cargando productos y fotos directamente desde la tienda Shopify.

## Qué hay en esta carpeta

```
index.html        La aplicación: inicio, editor y exportación a PNG / ZIP
api/shopify.js    Lee colecciones y productos de laferme.com.ar
api/img.js        Sirve las fotos de Shopify desde el mismo dominio (necesario para exportar)
presupuesto/      Herramienta de presupuestos en PDF (se abre en /presupuesto)
```

No necesita instalar nada ni base de datos.

## Publicar en Vercel

**Opción A: con GitHub (recomendada)**

1. Creá un repositorio nuevo en GitHub y subí el contenido de esta carpeta.
2. En vercel.com: *Add New → Project → Import* ese repositorio.
3. Framework Preset: **Other**. No hace falta configurar build. *Deploy*.
4. Cada cambio que subas al repositorio se publica solo.

**Opción B: desde la terminal**

```
cd la-ferme-estudio
npx vercel --prod
```

Opcional: en *Settings → Domains* podés asignarle un subdominio, por ejemplo `historias.laferme.com.ar`.

Opcional: si la tienda cambia de dominio, en *Settings → Environment Variables* agregá `SHOP_DOMAIN` con el dominio nuevo. También hay que cambiar `SHOP_DOMAIN` al principio del script en `index.html`.

## Cómo se usa

1. Elegí el formato (historia o post) y el tipo de publicación.
2. Pegá el link de una colección o de un producto de laferme.com.ar y tocá **Cargar**. También podés elegir la colección de la lista.
3. Ajustá textos, elegí qué productos mostrar, cambiá fotos y arrastralas para encuadrar.
4. **Descargar todo (.zip)** baja todas las imágenes numeradas en orden.

## Para tener en cuenta

- Lo que se arma queda guardado en el navegador de quien lo usa, no se comparte entre computadoras.
- Los productos agotados se cargan ocultos; se pueden mostrar con su casilla.
- Abierta como archivo (doble clic en `index.html`) la herramienta funciona, pero la carga desde la tienda solo funciona una vez publicada en Vercel.
- La carga usa los datos públicos de Shopify (`/collections/…/products.json` y `/products/….js`), que están activos por defecto en las tiendas.

## Contraseña

`middleware.js` pide usuario y contraseña antes de mostrar cualquier parte de la herramienta.
En Vercel → *Settings → Environment Variables* configurá:

- `APP_PASSWORD`: la contraseña (obligatoria; sin ella la herramienta no abre).
- `APP_USER`: el usuario (opcional, por defecto `laferme`).

Después de cambiarlas hay que volver a publicar (*Deployments → … → Redeploy*).

## Presupuestos (/presupuesto)

1. Copiá los datos del sistema (Fecha, Num, Cliente, Descripción producto, Precio Final) y pegalos en **Pegar datos del sistema**. Cada pegado suma un producto.
2. La herramienta busca sola la foto del producto en la tienda; se puede cambiar, buscar por nombre, pegar un link o subir una foto.
3. Ajustá cantidades, estado (A fabricar / Stock / A confirmar stock), ambiente, descuentos, seña y condiciones.
4. **Descargar PDF** baja el archivo con el nombre "Presupuesto N° - Cliente.pdf".

Las condiciones, descuentos y sucursales se pueden guardar como predeterminados. Los últimos 20 presupuestos descargados quedan en "Descargados recientemente" (en ese navegador).

## Archivo central de presupuestos

`api/budgets.js` guarda todos los presupuestos (datos, PDF y fotos subidas) para que se vean desde cualquier computadora, y asigna la numeración sin repetir.
Necesita dos servicios conectados al proyecto en Vercel (Storage):

- **Upstash Redis** (desde el Marketplace): datos y numeración. Crea las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN`.
- **Vercel Blob** (privado): PDFs y fotos. Crea la variable `BLOB_READ_WRITE_TOKEN`.

Sin esos servicios la herramienta funciona igual, guardando solo en cada computadora.

## Seguimiento (CRM)

Con el archivo central conectado, la herramienta abre en la pestaña **Presupuestos** (seguimiento):

- Cada presupuesto descargado queda "Enviado", asignado a la vendedora que lo hizo y con un recordatorio para dentro de 2 días (configurable).
- **Para hoy** muestra los clientes a contactar hoy o atrasados. El botón **WhatsApp** abre la conversación con un mensaje ya escrito y editable; después se elige cuándo volver a escribir.
- Estados: Enviado, En seguimiento, Vendido, Perdido (con motivo). Cada contacto queda en el historial.
- Vendedoras, días del primer recordatorio y textos de los mensajes se editan en Configuración.

## Postventa y resumen

- Al marcar **Vendido** se pide la fecha de entrega. La herramienta recuerda escribirle al cliente al día siguiente ("¿llegó todo bien?") y a los 30 días ("¿cómo quedó?").
- **Resumen del mes** (en Presupuestos, abierto a todos los usuarios): presupuestos enviados, ventas, monto vendido, % de cierre, motivos de pérdida y detalle por vendedora.

## Calculadora (reemplaza la de AppSheet)

Botón **+ Nuevo cálculo** (arriba): se cargan las piezas (largo, ancho, espesor, cantidad), los otros costos y hasta 4 maderas para comparar.

- Pies de cada pieza = largo (m) × ancho (m) × espesor (pulg) × 10,764 × cantidad × 1,1 (10% de desperdicio).
- Costo de madera = total de pies × precio del pie.
- Mueble: carpintería + madera + lustre + vidriería + herrería + tapizado + otros. Tapizado: carpintería + madera + tapicería + tela + otros.
- Precio sugerido = (costo − tela) × mark-up × 1,21 + tela.
- **Pasar al presupuesto** agrega el producto con el precio sugerido (y guarda el cálculo dentro del presupuesto).
- **Precios de las maderas** (al final de Nuevo cálculo): lista compartida por todas las computadoras. Para cambiarla se piden `RESUMEN_USER` / `RESUMEN_PASSWORD`. Las maderas marcadas en dólares se calculan con el "Dólar hoy".
- Pestaña **Cálculos**: fichas compartidas (en Upstash, clave `lf:pres:calcs`) con fecha, N°, cliente, descripción, precio sugerido, costo base y desglose por madera, mark-up y piezas. Cada cálculo se puede **Abrir** para editarlo, **Copiar** como base de otro o **Borrar**. Se guarda con el botón "Guardar cálculo" y también solo al pasarlo al presupuesto.
- En el presupuesto, los productos que vienen de la calculadora tienen el botón **Ver cálculo**. Si se modifica, el botón pasa a "Actualizar en el presupuesto" y cambia el precio de ese mismo producto en vez de agregar otro.
- **Dos métodos de cálculo de madera** (se elige en cada cálculo): *Por pie* (largo m × ancho m × espesor pulg × 10,764 × piezas × 1,1 × precio por pie) o *Por metro lineal* (largo cm ÷ 100 × piezas × 1,1 × precio por metro). El precio por metro lineal de cada madera es opcional y se carga en Precios de las maderas.
- **Vista de tabla** (botones Tarjetas / Tabla en Presupuestos y en Cálculos): muestra todos, de todas las vendedoras, con filtros por vendedora, estado, mes y método, buscador, orden por columna y total.
- **Son opciones: no sumar** (en Totales y seña): para presupuestos con varias opciones de las que el cliente elige una. El PDF muestra el precio de cada opción sin subtotal, descuentos ni seña; en el seguimiento se toma como monto la opción más barata.
- **Borrar presupuestos**: desde la vista de tabla (botón Borrar) o desde "Más opciones" en las tarjetas. Borra los datos, el PDF y las fotos subidas, para todas las computadoras.
- **Otros costos libres** en la calculadora: se agregan tantos como haga falta, con nombre propio o eligiendo de la lista (Vidriería, Herrería, Tapizado, Tapicería, Flete, Colocación, Embalaje). Arranca solo con Lustre. Los cálculos viejos se convierten solos.
- **Comentarios del cálculo**: sección 5 de la calculadora; se ven en la ficha y entran en la búsqueda.
- **Varias opciones al presupuesto**: cada opción de madera tiene su botón "Agregar al presupuesto" o "Actualizar", y con 2 o más opciones aparece "Agregar las N opciones al presupuesto", que además marca "Son opciones: no sumar".
- **Ningún presupuesto sin seguimiento**: cada presupuesto abierto tiene siempre una fecha. Al descargarlo y cada vez que se manda un WhatsApp queda agendado solo a 7 días (configurable en "Días hasta cada recordatorio"); la vendedora puede cambiar la fecha. Ya no existe "No volver a recordar": solo sale del seguimiento como Vendido o Perdido. Si alguno quedó sin fecha, aparece en "Para hoy" marcado en rojo.
