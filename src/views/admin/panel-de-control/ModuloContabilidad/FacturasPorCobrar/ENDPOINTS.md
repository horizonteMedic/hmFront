# Facturas por cobrar: endpoints del backend

Base: `/api/v01/ct/contabilidad/facturas`. Todos llevan `Authorization: Bearer <token>`.
Los errores responden `{ "mensaje": "..." }`: ese texto se muestra al usuario.
Fechas en `yyyy-MM-dd`; montos con 2 decimales (`DECIMAL`, no `float`).

## Permiso

Crear la vista **`Facturas por Cobrar`** (nombre exacto) en Gestión de Opciones y asignarla a los roles.
Sin ella, el botón no aparece en Contabilidad. El backend también debe validar el permiso.

## Factura

```json
{
  "id": 1,
  "numero": "E001-00001",
  "tipoCliente": "EMPRESA",
  "rucCliente": "20123456789",
  "razonSocial": "CLIENTE DE EJEMPLO S.A.C.",
  "moneda": "PEN",
  "fechaEmision": "2026-12-28",
  "subTotal": 1000.00,
  "igv": 180.00,
  "total": 1180.00,
  "porcentajeDetraccion": 12.00,
  "montoDetraccion": 142.00,
  "neto": 1038.40,
  "cuotas": [
    { "numero": 1, "fechaVencimiento": "2027-01-27", "monto": 1038.40, "pago": null }
  ],
  "fechaRegistro": "2026-12-30T10:15:00",
  "usuarioRegistro": "usuario"
}
```

- `tipoCliente`: `EMPRESA` o `CONTRATA`. `moneda`: `PEN` o `USD`.
- `subTotal`, `igv`, `porcentajeDetraccion` y `montoDetraccion` pueden ser `null`.
- **No recalcular `neto` como `total - montoDetraccion`**: SUNAT redondea la detracción a soles enteros, pero no el neto, y difieren en céntimos. Se guarda el que figura en la factura.
- `rucCliente` siempre es de una empresa o contrata registrada, según `tipoCliente`: la pantalla solo deja elegir de esas listas. El backend debe validarlo (`400`). `razonSocial` se guarda como estaba al registrar la factura.

## GET `/listado`

- `?estado=PENDIENTE`: todas las facturas con al menos una cuota sin pagar.
- `?estado=PAGADA&fechaInicio=...&fechaFin=...`: con todas las cuotas pagadas; el rango es sobre `fechaEmision`, incluidos ambos extremos.

Responde un arreglo de facturas (`[]` si no hay), con todas sus cuotas y pagos.

## POST `/registrar`

`multipart/form-data`:

- `datos` (`application/json`): la factura sin `id`, `fechaRegistro` ni `usuarioRegistro`; las cuotas van sin `pago`. Incluye `usuario`.
- `archivo`: el PDF.

La factura, sus cuotas y el PDF se guardan en una sola transacción. Responde la factura creada.

- `400`: el archivo no es un PDF, faltan datos, un vencimiento es anterior a la emisión o las cuotas no suman `neto` (tolerancia de 0.01).
- `409`: ya existe esa factura. Necesita un índice único sobre `numero` (o sobre RUC emisor + `numero`, si llegan a facturar con más de un RUC).

## GET `/{id}/pdf`

Responde el PDF (`application/pdf`). `404` si no existe.

## POST `/{id}/cuotas/{numero}/pago`

```json
{
  "fechaPago": "2027-01-25",
  "monto": 1038.40,
  "tipoPago": "TRANSFERENCIA",
  "banco": "BCP",
  "numeroOperacion": "00123456",
  "usuario": "usuario"
}
```

- `tipoPago` y `banco`: los mismos valores que en el pago de órdenes (`pagos.js`). Con `EFECTIVO`, `banco` y `numeroOperacion` son `null`.
- El pago cubre la cuota completa: `400` si `monto` no coincide con el de la cuota.
- `404` si no existe la factura o la cuota; `409` si la cuota ya está pagada.

Responde la factura actualizada. Cada cuota pagada trae `pago` con estos mismos campos, más `fechaRegistro` y `usuarioRegistro`.

## Recomendación

Tomar el usuario del token y no del campo `usuario`, que el navegador puede alterar.
