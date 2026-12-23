import Swal from "sweetalert2";

export const avisarExito = (titulo) =>
    Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: titulo,
        timer: 2500,
        timerProgressBar: true,
        showConfirmButton: false,
    });

export const avisarError = (titulo, detalle) => Swal.fire({ icon: "error", title: titulo, text: detalle });

export const confirmar = async ({ titulo, texto, boton, peligro = false }) => {
    const { isConfirmed } = await Swal.fire({
        icon: peligro ? "warning" : "question",
        title: titulo,
        text: texto,
        showCancelButton: true,
        confirmButtonText: boton,
        cancelButtonText: "Cancelar",
        confirmButtonColor: peligro ? "#dc2626" : "#233245",
        cancelButtonColor: "#64748b",
        reverseButtons: true,
        focusCancel: peligro,
    });
    return isConfirmed;
};
