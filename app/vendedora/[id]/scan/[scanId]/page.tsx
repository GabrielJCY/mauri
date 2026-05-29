/** * DETALLE DE PRODUCTO INTERACTIVO - MATT BOLIVIA 2026 */
export const dynamic = 'force-dynamic';

import { executeQuery } from "@/src/lib/db"; // 🔥 MIGRADO A ORACLE
import { notFound } from "next/navigation";
import { ArrowLeft, Tag, AlertCircle } from "lucide-react";
import Link from "next/link";
import SeleccionadorVenta from "./SeleccionadorVenta";

interface Props {
  params: Promise<{ id: string; scanId: string }>;
}

export default async function DetalleProductoVenta({ params }: Props) {
  const { id: sucursalId, scanId: productoId } = await params;

  /**
   * 1. CONSULTA DE DATOS CON UNIONES ROBUSTAS (MIGRADA A ORACLE)
   * Usamos FETCH FIRST 1 ROWS ONLY en lugar de LIMIT 1, y variables :1 y :2
   */
  const rows = await executeQuery(
    `
      SELECT 
        p.nombre AS "producto_nombre",
        p.id_producto AS "id_producto",
        c.nombre AS "categoria",
        m.id_modelo AS "id_modelo",
        m.talla AS "talla",
        m.color AS "color",
        m.precio AS "precio",
        COALESCE(s.cantidad, 0) AS "stock_actual",
        (SELECT url_imagen FROM imagen_producto WHERE id_producto = p.id_producto FETCH FIRST 1 ROWS ONLY) AS "imagen_url",
        COALESCE((
          SELECT descuento FROM anuncio 
          WHERE id_producto = p.id_producto 
          AND activo = 1 
          FETCH FIRST 1 ROWS ONLY
        ), 0) AS "descuento_promo"
      FROM producto p
      JOIN modelo m ON p.id_producto = m.id_producto
      LEFT JOIN stock s ON m.id_modelo = s.id_modelo AND s.id_sucursal = :1
      LEFT JOIN categoria c ON p.id_categoria = c.id_categoria
      WHERE p.id_producto = :2
    `,
    [Number(sucursalId), Number(productoId)]
  ) as any[];

  // Si no hay filas, el producto o sus variantes no existen en la base de datos
  if (!rows || rows.length === 0) notFound();

  // 🔥 PROTECCIÓN ORACLE: Aseguramos la extracción de datos de la primera fila
  const firstRow = rows[0];
  const producto = {
    id: String(firstRow.id_producto || firstRow.ID_PRODUCTO),
    nombre: String(firstRow.producto_nombre || firstRow.PRODUCTO_NOMBRE),
    categoria: String(firstRow.categoria || firstRow.CATEGORIA || 'General'),
    imagen: (firstRow.imagen_url || firstRow.IMAGEN_URL) ? String(firstRow.imagen_url || firstRow.IMAGEN_URL) : "/logo1.png"
  };

  /**
   * 2. MAPEADO DE VARIANTES (MIGRADO A ORACLE)
   * Calculamos el stock total para dar feedback visual inmediato
   */
  const variantes = rows.map((r: any) => ({
    id_producto: Number(r.id_producto || r.ID_PRODUCTO),
    id_modelo: Number(r.id_modelo || r.ID_MODELO),
    talla: String(r.talla || r.TALLA),
    color: String(r.color || r.COLOR),
    precio: Number(r.precio || r.PRECIO || 0),
    stock: Number(r.stock_actual || r.STOCK_ACTUAL || 0),
    descuento: Number(r.descuento_promo || r.DESCUENTO_PROMO || 0)
  }));

  const tieneStockGlobal = variantes.some(v => v.stock > 0);
  const hasImage = !!(firstRow.imagen_url || firstRow.IMAGEN_URL);

  return (
    <div className="min-h-screen bg-white text-black font-sans pb-20">
      {/* NAVBAR */}
      <nav className="p-4 border-b-2 border-black flex items-center gap-4 bg-white sticky top-0 z-50">
        <Link href={`/vendedora/${sucursalId}/scan`} className="active:scale-90 transition-transform">
          <ArrowLeft size={24} strokeWidth={3} />
        </Link>
        <div className="flex flex-col">
          <span className="text-[8px] font-black uppercase text-zinc-400 tracking-widest">
            Sucursal {sucursalId}
          </span>
          <span className="text-[10px] font-black uppercase tracking-tight">
            Terminal de Venta
          </span>
        </div>
      </nav>

      <main className="max-w-md mx-auto p-6 space-y-6">
        
        {/* FOTO DEL PRODUCTO */}
        <div className="relative aspect-square border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden bg-zinc-50 flex items-center justify-center">
          <img 
            src={producto.imagen} 
            alt={producto.nombre}
            className={`w-full h-full object-cover ${!hasImage ? 'p-12 opacity-10' : ''}`}
          />
          <div className="absolute top-4 left-4 bg-black text-white px-3 py-1 text-[10px] font-black uppercase italic">
            ID: {producto.id}
          </div>
          
          {!tieneStockGlobal && (
            <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] flex items-center justify-center">
              <div className="bg-red-600 text-white px-4 py-2 font-black uppercase text-xl border-2 border-black -rotate-12 shadow-xl">
                Agotado
              </div>
            </div>
          )}
        </div>

        {/* INFO BÁSICA */}
        <section className="space-y-1">
          <div className="flex items-center gap-2 text-zinc-400">
             <Tag size={12} className="text-black" />
             <span className="text-[10px] font-black uppercase tracking-[0.2em]">{producto.categoria}</span>
          </div>
          <h1 className="text-4xl font-black uppercase italic leading-[0.9] tracking-tighter">
            {producto.nombre}
          </h1>
        </section>

        {!tieneStockGlobal && (
          <div className="bg-red-50 border-2 border-red-600 p-3 flex items-center gap-3 text-red-600">
            <AlertCircle size={18} />
            <p className="text-[10px] font-black uppercase">Unidades no disponibles en esta sucursal</p>
          </div>
        )}

        <hr className="border-t-[3px] border-black" />

        {/* COMPONENTE INTERACTIVO */}
        <SeleccionadorVenta 
          variantes={variantes} 
          sucursalId={Number(sucursalId)} 
        />
      </main>

      <footer className="px-6 py-4 text-center mt-10">
        <p className="text-[8px] font-black text-zinc-300 uppercase tracking-[0.4em]">
          Matt Bolivia // Calzado de Autor // 2026
        </p>
      </footer>
    </div>
  );
}