"use client";

import { useState } from "react";
import { generarYObtenerComisiones } from "../actions";
import Link from "next/link";
import { ArrowLeft, RefreshCw, Trophy } from "lucide-react";

export default function ComisionesPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [fecha, setFecha] = useState({ 
    mes: new Date().getMonth() + 1, 
    anio: new Date().getFullYear() 
  });

  const handleGenerar = async () => {
    setLoading(true);
    const res = await generarYObtenerComisiones(fecha.mes, fecha.anio);
    if (res.success) {
      setData(res.data);
    } else {
      alert("Error: " + res.error);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-white text-black p-4 md:p-12 font-sans">
      {/* NAV */}
      <nav className="max-w-7xl mx-auto mb-10">
        <Link 
          href="/admin/ventas" 
          className="inline-flex items-center gap-2 border-[3px] border-black px-6 py-2 hover:bg-black hover:text-white transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
        >
          <ArrowLeft size={16} strokeWidth={3} />
          <span className="text-[10px] font-black uppercase tracking-[0.2em]">Volver</span>
        </Link>
      </nav>

      {/* HEADER */}
      <header className="max-w-7xl mx-auto mb-10 border-b-[8px] border-black pb-8">
        <h1 className="text-6xl md:text-8xl font-black uppercase italic tracking-tighter flex items-center gap-6">
          <Trophy size={60} className="hidden md:block" />
          CIERRE <span className="text-gray-300">COMISIONES</span>
        </h1>
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-500 mt-4 italic">
          Módulo de Incentivos // Matt Bolivia
        </p>
      </header>

      {/* CONTROLES */}
      <div className="max-w-7xl mx-auto mb-12 bg-gray-50 border-[3px] border-black p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-wrap gap-4 items-end">
        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black uppercase">Mes</label>
          <input 
            type="number" 
            value={fecha.mes} 
            onChange={(e) => setFecha({...fecha, mes: Number(e.target.value)})} 
            className="border-[3px] border-black p-4 w-24 font-black italic text-lg outline-none focus:bg-black focus:text-white"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black uppercase">Año</label>
          <input 
            type="number" 
            value={fecha.anio} 
            onChange={(e) => setFecha({...fecha, anio: Number(e.target.value)})} 
            className="border-[3px] border-black p-4 w-32 font-black italic text-lg outline-none focus:bg-black focus:text-white"
          />
        </div>
        <button 
          onClick={handleGenerar} 
          className="bg-black text-white px-8 py-4 font-black uppercase tracking-widest border-[3px] border-black hover:bg-white hover:text-black transition-all flex items-center gap-2"
        >
          {loading ? "PROCESANDO..." : <><RefreshCw size={16}/> GENERAR_REPORTE</>}
        </button>
      </div>

      {/* TABLA DE RESULTADOS */}
      <div className="max-w-7xl mx-auto border-[3px] border-black bg-white shadow-[15px_15px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-black text-white uppercase text-[10px] font-black tracking-[0.3em]">
              <th className="p-6 border-r border-gray-800">Empleado</th>
              <th className="p-6 border-r border-gray-800">Total Ventas</th>
              <th className="p-6 border-r border-gray-800">Comisión (5%)</th>
              <th className="p-6">Actualizado</th>
            </tr>
          </thead>
          <tbody className="divide-y-[3px] divide-black">
            {data.length > 0 ? (
              data.map((c: any, i: number) => (
                <tr key={i} className="hover:bg-gray-50 font-black uppercase italic text-sm">
                  <td className="p-6 border-r border-gray-200">{c.empleado}</td>
                  <td className="p-6 border-r border-gray-200">{Number(c.total_ventas).toFixed(2)} BS</td>
                  <td className="p-6 border-r border-gray-200 text-black">{Number(c.comision).toFixed(2)} BS</td>
                  <td className="p-6 text-gray-400">{c.ultima_actualizacion}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="p-12 text-center text-gray-400 font-black italic tracking-widest">
                  SELECCIONA_MES_Y_AÑO_PARA_GENERAR
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}