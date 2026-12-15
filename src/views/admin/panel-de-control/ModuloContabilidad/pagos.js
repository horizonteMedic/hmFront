// Opciones del registro de pago (los values son los que recibe el backend)
export const TIPOS_PAGO = [
    { value: "EFECTIVO", label: "Efectivo" },
    { value: "TRANSFERENCIA", label: "Transferencia" },
    { value: "DEPOSITO", label: "Depósito" },
    { value: "YAPE", label: "Yape" },
    { value: "PLIN", label: "Plin" },
    { value: "TARJETA_DEBITO", label: "Tarjeta débito" },
    { value: "IZIPAY", label: "Izipay" },
];

export const BANCOS = [
    { value: "BCP", label: "BCP" },
    { value: "INTERBANK", label: "Interbank" },
    { value: "BBVA", label: "BBVA" },
];

export const COMPROBANTES = [
    { value: "FACTURA", label: "Factura", numero: "N° de factura", ejemplo: "F001-00000123" },
    { value: "BOLETA", label: "Boleta", numero: "N° de boleta", ejemplo: "B001-00000123" },
];

// El efectivo no pasa por un banco: no lleva banco ni N° de operación
export const requiereBanco = (tipoPago) => Boolean(tipoPago) && tipoPago !== "EFECTIVO";

export const etiquetaTipoPago = (valor) => TIPOS_PAGO.find((tipo) => tipo.value === valor)?.label ?? valor;
