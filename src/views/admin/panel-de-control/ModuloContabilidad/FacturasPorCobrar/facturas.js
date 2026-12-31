import { RUCS_EMISOR } from "./extraerFactura";

export const TIPOS_CLIENTE = [
    { value: "EMPRESA", label: "Empresa" },
    { value: "CONTRATA", label: "Contrata" },
];

export const MONEDAS = [
    { value: "PEN", label: "Soles", simbolo: "S/" },
    { value: "USD", label: "Dólares", simbolo: "US$" },
];

export const DIAS_PROXIMO = 7;
const MS_DIA = 86400000;

export const formatoMonto = (monto, moneda) =>
    `${MONEDAS.find((m) => m.value === moneda)?.simbolo ?? ""} ${Number(monto ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`.trim();

// "2027-01-27" -> "27/01/2027"
export const formatoFecha = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

export const diasEntre = (desde, hasta) => Math.round((Date.parse(hasta.slice(0, 10)) - Date.parse(desde.slice(0, 10))) / MS_DIA);
export const sumarDias = (fecha, dias) => new Date(Date.parse(fecha) + dias * MS_DIA).toISOString().slice(0, 10);

const enCentimos = (monto) => Math.round(Number(monto) * 100);
const mismoMonto = (a, b) => Math.abs(enCentimos(a) - enCentimos(b)) <= 1;
export const sumar = (montos) => montos.reduce((total, monto) => total + enCentimos(monto), 0) / 100;

// ---------- Registro ----------

const CUOTA_VACIA = { numero: 1, fechaVencimiento: "", monto: "" };
const aTexto = (numero) => (numero === null || numero === undefined ? "" : String(numero));

const buscarCliente = (clientes, ruc, tipo) => clientes.find((cliente) => ruc && cliente.ruc === ruc && cliente.tipo === tipo);

// cliente: uno de los registrados, o undefined para dejarlo sin elegir
export const conCliente = (form, cliente) => ({
    ...form,
    rucCliente: cliente?.ruc ?? "",
    razonSocial: cliente?.razonSocial ?? "",
    tipoCliente: cliente?.tipo ?? form.tipoCliente,
});

// Al cambiar entre empresa y contrata, se busca en la otra lista el RUC elegido y luego el de la factura; si no están, lo elige el usuario
export const conTipoCliente = (form, tipo, rucLeido, clientes) =>
    conCliente({ ...form, tipoCliente: tipo }, buscarCliente(clientes, form.rucCliente, tipo) ?? buscarCliente(clientes, rucLeido, tipo));

// Con una sola cuota, su monto es siempre el neto
export const conNeto = (form, neto) => ({
    ...form,
    neto,
    cuotas: form.cuotas.length === 1 ? [{ ...form.cuotas[0], monto: neto }] : form.cuotas,
});

// Datos leídos del PDF -> formulario editable
export const formularioDe = (leida, clientes) => {
    const neto = aTexto(leida.neto ?? (leida.montoDetraccion ? null : leida.total));
    const form = {
        numero: leida.numero,
        tipoCliente: "EMPRESA",
        moneda: leida.moneda,
        fechaEmision: leida.fechaEmision,
        subTotal: aTexto(leida.subTotal),
        igv: aTexto(leida.igv),
        total: aTexto(leida.total),
        porcentajeDetraccion: aTexto(leida.porcentajeDetraccion),
        montoDetraccion: aTexto(leida.montoDetraccion),
        neto,
        cuotas: leida.cuotas.length
            ? leida.cuotas.map((cuota) => ({ ...cuota, monto: aTexto(cuota.monto) }))
            : [{ ...CUOTA_VACIA, monto: neto }],
    };
    // Primero como empresa y, si no existe, como contrata
    return conCliente(form, buscarCliente(clientes, leida.rucCliente, "EMPRESA") ?? buscarCliente(clientes, leida.rucCliente, "CONTRATA"));
};

// Motivo por el que el archivo no se puede registrar, aunque se corrijan sus datos; "" si no hay
export const motivoRechazo = (leida) => {
    if (leida.esOtroDocumento) return "No es una factura: parece una boleta o una nota.";
    if (leida.rucEmisor && !RUCS_EMISOR.includes(leida.rucEmisor)) return `La factura no la emitió Horizonte (RUC ${leida.rucEmisor}).`;
    return "";
};

// Errores que impiden guardar: { campo: mensaje }
export const validarFactura = (form) => {
    const errores = {};
    if (!/^[EF][A-Z0-9]{3}-\d{1,8}$/.test(form.numero)) errores.numero = "Indique el número, por ejemplo E001-26326.";
    if (!form.rucCliente) errores.cliente = `Elija la ${form.tipoCliente === "CONTRATA" ? "contrata" : "empresa"} de la lista.`;
    if (!form.moneda) errores.moneda = "Elija la moneda.";
    if (!form.fechaEmision) errores.fechaEmision = "Indique la emisión.";
    if (!(Number(form.total) > 0)) errores.total = "Indique el total.";
    if (!(Number(form.neto) > 0)) errores.neto = "Indique el neto por cobrar.";
    else if (Number(form.total) > 0 && Number(form.neto) > Number(form.total)) errores.neto = "No puede ser mayor que el total.";

    if (form.cuotas.some((cuota) => !cuota.fechaVencimiento)) errores.cuotas = "Falta el vencimiento.";
    else if (form.fechaEmision && form.cuotas.some((cuota) => cuota.fechaVencimiento < form.fechaEmision)) errores.cuotas = "El vencimiento no puede ser anterior a la emisión.";
    else if (form.cuotas.some((cuota) => !(Number(cuota.monto) > 0))) errores.cuotas = "Cada cuota debe tener un monto.";
    else if (!errores.neto && !mismoMonto(sumar(form.cuotas.map((cuota) => cuota.monto)), form.neto)) errores.cuotas = "Las cuotas no suman el neto por cobrar.";
    return errores;
};

// Detalles que conviene revisar, pero que no impiden guardar
export const avisosDe = (form, leida, clientes) => {
    const avisos = [];
    if (!leida.tieneTexto) avisos.push("El PDF es una imagen y no se pudo leer: complete los datos a mano.");
    if (leida.alContado) avisos.push("La factura indica pago al contado.");
    if (leida.totalCuotas !== null && leida.totalCuotas !== form.cuotas.length) {
        avisos.push(`La factura indica ${leida.totalCuotas} cuota(s) y aquí hay ${form.cuotas.length}.`);
    }
    const [cuota] = form.cuotas;
    if (leida.diasCredito && form.cuotas.length === 1 && form.fechaEmision && cuota.fechaVencimiento) {
        const dias = diasEntre(form.fechaEmision, cuota.fechaVencimiento);
        if (dias !== leida.diasCredito) avisos.push(`La observación dice ${leida.diasCredito} días de crédito, pero vence a los ${dias} días.`);
    }
    if (form.subTotal && form.igv && form.total && !mismoMonto(sumar([form.subTotal, form.igv]), form.total)) {
        avisos.push("El subtotal más el IGV no da el total.");
    }
    if (leida.rucCliente && !clientes.some((cliente) => cliente.ruc === leida.rucCliente)) {
        avisos.push(`El cliente de la factura no está registrado como empresa ni como contrata: ${leida.razonSocial} (RUC ${leida.rucCliente}).`);
    } else if (leida.rucCliente && form.rucCliente && form.rucCliente !== leida.rucCliente) {
        avisos.push(`La factura está a nombre de otro cliente: ${leida.razonSocial} (RUC ${leida.rucCliente}).`);
    }
    return avisos;
};

const aNumeroONulo = (texto) => (texto === "" ? null : Number(texto));

// Formulario -> cuerpo que recibe el backend
export const cuerpoFactura = (form, usuario) => ({
    numero: form.numero,
    tipoCliente: form.tipoCliente,
    rucCliente: form.rucCliente,
    razonSocial: form.razonSocial,
    moneda: form.moneda,
    fechaEmision: form.fechaEmision,
    subTotal: aNumeroONulo(form.subTotal),
    igv: aNumeroONulo(form.igv),
    total: Number(form.total),
    porcentajeDetraccion: aNumeroONulo(form.porcentajeDetraccion),
    montoDetraccion: aNumeroONulo(form.montoDetraccion),
    neto: Number(form.neto),
    cuotas: form.cuotas.map((cuota) => ({ numero: cuota.numero, fechaVencimiento: cuota.fechaVencimiento, monto: Number(cuota.monto) })),
    usuario,
});

// ---------- Listado ----------

export const COLORES_SITUACION = {
    VENCIDA: "bg-red-50 text-red-700",
    PROXIMA: "bg-amber-50 text-amber-800",
    AL_DIA: "bg-slate-100 text-slate-800",
    PAGADA: "bg-emerald-50 text-emerald-800",
};

export const cuotasPendientes = (factura) =>
    factura.cuotas.filter((cuota) => !cuota.pago).sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));

export const saldoDe = (factura) => sumar(cuotasPendientes(factura).map((cuota) => cuota.monto));

const plural = (dias) => `${dias} ${dias === 1 ? "día" : "días"}`;

// Situación según la cuota pendiente que vence primero
export const situacionDe = (factura, hoy) => {
    const [proxima] = cuotasPendientes(factura);
    if (!proxima) return { clave: "PAGADA", texto: "Pagada" };
    const dias = diasEntre(hoy, proxima.fechaVencimiento);
    if (dias < 0) return { clave: "VENCIDA", texto: `Vencida hace ${plural(-dias)}` };
    if (dias === 0) return { clave: "PROXIMA", texto: "Vence hoy" };
    return { clave: dias <= DIAS_PROXIMO ? "PROXIMA" : "AL_DIA", texto: `Vence en ${plural(dias)}` };
};

// Montos pendientes por moneda: [{ moneda, porCobrar, vencido, proximo }]
export const resumenDe = (facturas, hoy) =>
    MONEDAS.map(({ value: moneda }) => {
        const cuotas = facturas.filter((factura) => factura.moneda === moneda).flatMap(cuotasPendientes);
        const total = (condicion) => sumar(cuotas.filter((cuota) => condicion(diasEntre(hoy, cuota.fechaVencimiento))).map((cuota) => cuota.monto));
        return {
            moneda,
            porCobrar: total(() => true),
            vencido: total((dias) => dias < 0),
            proximo: total((dias) => dias >= 0 && dias <= DIAS_PROXIMO),
        };
    }).filter((resumen) => resumen.moneda === "PEN" || resumen.porCobrar > 0);
