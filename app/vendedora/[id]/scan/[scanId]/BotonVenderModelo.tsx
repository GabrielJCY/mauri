"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";

// Ampliamos la interfaz por si Oracle manda las props en mayúsculas
interface Props {
  id_modelo?: number;
  ID_MODELO?: number;
  id_sucursal?: number;
  ID_SUCURSAL?: number;
}

export default function BotonVenderModelo(props: Props) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // 🔥 PROTECCIÓN ORACLE: Aseguramos que los IDs siempre existan
  const idModeloSeguro = props.id_modelo || props.ID_MODELO;
  const idSucursalSegura = props.id_sucursal || props.ID_SUCURSAL;

  const handleVenta = async () => {
    // Validación de seguridad por si los datos llegan vacíos
    if (!idModeloSeguro || !idSucursalSegura) {
      alert("Error: Faltan datos del modelo o sucursal.");
      return;
    }

    if (!confirm("¿CONFIRMAR VENTA DE ESTA UNIDAD?")) return;
    
    setLoading(true);
    try {
      const res = await fetch('/api/ventas/procesar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          id_modelo: idModeloSeguro, 
          id_sucursal: idSucursalSegura, 
          cantidad: 1 
        })
      });

      if (res.ok) {
        alert("VENTA REGISTRADA");
        router.refresh(); // Actualiza el stock mágicamente sin parpadear
      } else {
        alert("ERROR EN LA VENTA");
      }
    } catch (e) {
      console.error("Error al procesar la venta:", e);
      alert("ERROR DE CONEXIÓN");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button 
      onClick={handleVenta}
      disabled={loading}
      className="bg-black text-white px-6 py-4 font-black text-[10px] uppercase tracking-[0.2em] shadow-[4px_4px_0px_0px_rgba(0,255,100,0.5)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {loading ? "PROCESANDO..." : (
        <>
          <Check size={14} strokeWidth={4} />
          Vender Modelo
        </>
      )}
    </button>
  );
}