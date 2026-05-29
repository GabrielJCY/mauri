"use client";

import { useState } from "react";
import { useRouter } from "next/navigation"; // Importamos el router de Next.js
import { actualizarEstadoPedido } from "./actions";

interface Props {
  idPedido: number;
  idProducto: number;
  estadoActual: string;
}

export default function SelectorEstado({ idPedido, idProducto, estadoActual }: Props) {
  const [loading, setLoading] = useState(false);
  const router = useRouter(); // Inicializamos el router

  // 🔥 PROTECCIÓN: Normalizamos el texto a minúsculas por si Oracle lo envía en MAYÚSCULAS
  const estadoNormalizado = (estadoActual || "").toLowerCase();

  const cambiarEstado = async (nuevoEstado: string) => {
    // Comparamos con el estado normalizado
    if (nuevoEstado === estadoNormalizado) return;

    // Confirmación para cambios importantes
    const mensaje = nuevoEstado === "cancelado" 
      ? "¿Estás seguro de cancelar este pedido?" 
      : `¿Cambiar estado a ${nuevoEstado.toUpperCase()}?`;

    if (!confirm(mensaje)) return;

    setLoading(true);
    // Nota: Pasamos 0 en el id_modelo porque aquí solo cambiamos estado
    const res = await actualizarEstadoPedido(idPedido, nuevoEstado, 0); 
    setLoading(false);

    if (res.success) {
      // 🔥 MEJORA DE NEXT.JS: Refresca los datos del servidor sin recargar toda la página web
      router.refresh(); 
    } else {
      alert("Hubo un error al actualizar el estado.");
    }
  };

  // Si ya está entregado, no mostramos acciones
  if (estadoNormalizado === "entregado") return null;

  return (
    <div className="flex gap-2 justify-end items-center">
      
      {/* BOTÓN CONFIRMAR (Solo aparece si está pendiente) */}
      {estadoNormalizado === "pendiente" && (
        <button
          disabled={loading}
          onClick={() => cambiarEstado("confirmado")}
          className="px-3 py-1 bg-blue-600 text-white border-b-2 border-blue-800 text-[9px] font-black uppercase hover:bg-blue-700 active:translate-y-[1px] transition-all disabled:opacity-50"
        >
          Confirmar
        </button>
      )}

      {/* BOTÓN CANCELAR (Aparece siempre que no esté cancelado) */}
      {estadoNormalizado !== "cancelado" && (
        <button
          disabled={loading}
          onClick={() => cambiarEstado("cancelado")}
          title="Cancelar Pedido"
          className="px-2 py-1 bg-white text-zinc-400 border-2 border-zinc-200 text-[9px] font-black uppercase hover:border-red-500 hover:text-red-500 transition-all disabled:opacity-50"
        >
          ✕
        </button>
      )}

      {/* INDICADOR SI YA ESTÁ CANCELADO */}
      {estadoNormalizado === "cancelado" && (
        <span className="text-[8px] font-black text-red-400 uppercase italic">
          Pedido Anulado
        </span>
      )}
    </div>
  );
}