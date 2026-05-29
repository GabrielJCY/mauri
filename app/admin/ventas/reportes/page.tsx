"use client";

import { useState } from "react";
import { generarReporteFlexible } from "./actions";
import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";

export default function ReporteReportesPage() {
  // Cambiamos idSucursal por nombreSucursal para reflejar que buscaremos texto
  const [filtros, setFiltros] = useState({ nombreSucursal: "", color: "", precioMax: "" });
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const handleBuscar = async () => {
    setLoading(true);
    const res = await generarReporteFlexible({
      // Enviamos el nombre como string ahora
      idSucursal: filtros.nombreSucursal || null, 
      color: filtros.color || null,
      precioMax: filtros.precioMax ? Number(filtros.precioMax) : null,
    });

    if (res.success) {
      setData(res.data || []);
    } else {
      alert(res.error);
      setData([]);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-white text-black p-4 md:p-12 font-sans selection:bg-black selection:text-white">
      {/* NAV */}
      <nav className="max-w-7xl mx-auto mb-10 flex justify-between items-center">
        <Link 
          href="/admin/ventas" 
          className="flex items-center gap-2 border-[3px] border-black px-6 py-2 hover:bg-black hover:text-white transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
        >
          <ArrowLeft size={16} strokeWidth={3} />
          <span className="text-[10px] font-black uppercase tracking-[0.2em]">Volver</span>
        </Link>
      </nav>

      {/* HEADER */}
      <header className="max-w-7xl mx-auto mb-10 border-b-[8px] border-black pb-8">
        <h1 className="text-6xl md:text-8xl font-black uppercase italic tracking-tighter">
          STOCK <span className="text-gray-300">SEARCH</span>
        </h1>
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-500 mt-4 italic">
          Buscador Universal de Inventario // Matt Bolivia
        </p>
      </header>

      {/* FILTROS */}
      <div className="max-w-7xl mx-auto mb-12">
        <div className="bg-white border-[3px] border-black p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] grid grid-cols-1 md:grid-cols-4 gap-6">
          <input 
            type="text" 
            placeholder="Nombre Sucursal (ej. TUMUSLA)" 
            className="p-4 border-2 border-black font-black uppercase italic text-sm outline-none focus:bg-black focus:text-white"
            onChange={(e) => setFiltros({...filtros, nombreSucursal: e.target.value})}
          />
          <input 
            type="text" 
            placeholder="Color" 
            className="p-4 border-2 border-black font-black uppercase italic text-sm outline-none focus:bg-black focus:text-white"
            onChange={(e) => setFiltros({...filtros, color: e.target.value})}
          />
          <input 
            type="number" 
            placeholder="Precio Máximo" 
            className="p-4 border-2 border-black font-black uppercase italic text-sm outline-none focus:bg-black focus:text-white"
            onChange={(e) => setFiltros({...filtros, precioMax: e.target.value})}
          />
          <button 
            onClick={handleBuscar}
            className="bg-black text-white p-4 font-black uppercase italic text-[10px] tracking-widest border-2 border-black hover:bg-white hover:text-black transition-all flex items-center justify-center gap-2"
          >
            {loading ? "PROCESANDO..." : <><Search size={14} /> APLICAR_FILTRO</>}
          </button>
        </div>
      </div>

      {/* TABLA */}
      <div className="max-w-7xl mx-auto border-[3px] border-black bg-white shadow-[15px_15px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-black text-white uppercase text-[10px] font-black tracking-[0.3em]">
              <th className="p-6 border-r border-gray-800">Producto</th>
              <th className="p-6 border-r border-gray-800">Color</th>
              <th className="p-6 border-r border-gray-800">Precio</th>
              <th className="p-6 border-r border-gray-800">Stock</th>
              <th className="p-6">Sucursal</th>
            </tr>
          </thead>
          <tbody className="divide-y-[3px] divide-black">
            {data.length > 0 ? (
              data.map((item: any, index: number) => (
                <tr key={index} className="hover:bg-gray-50 font-black uppercase italic text-sm">
                  <td className="p-6 border-r border-gray-200">{item.PRODUCTO || item.producto}</td>
                  <td className="p-6 border-r border-gray-200">{item.COLOR || item.color}</td>
                  <td className="p-6 border-r border-gray-200">{Number(item.PRECIO || item.precio).toFixed(2)} BS</td>
                  <td className="p-6 border-r border-gray-200">{item.CANTIDAD || item.cantidad}</td>
                  <td className="p-6">{item.SUCURSAL || item.sucursal}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="p-12 text-center text-gray-400 font-black italic tracking-widest">
                  SIN_RESULTADOS_EN_BASE_DE_DATOS
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}