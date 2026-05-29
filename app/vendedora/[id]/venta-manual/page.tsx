/** * VENTA MANUAL - MATT BOLIVIA 2026 - ORACLE MIGRATION */
export const dynamic = 'force-dynamic';

import { executeQuery } from "@/src/lib/db"; // Tu conexión Oracle
import VentaInterface from "./VentaInterface";
import { redirect } from "next/navigation";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function VentaManualPage({ params }: PageProps) {
  const { id } = await params;
  const sedeId = Number(id);

  // 1. Obtener datos de la sede
  const sucursal = await executeQuery(
    "SELECT nombre_tienda FROM sucursal WHERE id_sucursal = :1",
    [sedeId]
  );

  if (!sucursal || sucursal.length === 0) redirect("/404");
  const nombreSede = (sucursal[0] as any).NOMBRE_TIENDA || (sucursal[0] as any).nombre_tienda;

  // 2. Obtener inventario PLANO (Oracle no usa JSON functions)
  // Obtenemos todo en una sola consulta relacional
  const productosRaw = await executeQuery(`
    SELECT 
      p.id_producto, p.nombre, c.genero,
      m.id_modelo, m.color, m.talla, m.precio, s.cantidad as stock_actual,
      (SELECT url_imagen FROM imagen_producto WHERE id_producto = p.id_producto AND ROWNUM = 1) as imagen_url
    FROM producto p
    JOIN categoria c ON p.id_categoria = c.id_categoria
    JOIN modelo m ON p.id_producto = m.id_producto
    JOIN stock s ON m.id_modelo = s.id_modelo
    WHERE s.id_sucursal = :1 AND s.cantidad > 0
    ORDER BY p.nombre ASC
  `, [sedeId]);

  // 3. AGRUPAMIENTO EN MEMORIA (Más eficiente y compatible con Oracle)
  // Transformamos el array plano en la estructura que VentaInterface espera
  const inventarioAgrupado = (productosRaw as any[]).reduce((acc: any[], row: any) => {
    const idProd = row.ID_PRODUCTO || row.id_producto;
    const variante = {
      id_modelo: row.ID_MODELO || row.id_modelo,
      color: row.COLOR || row.color,
      talla: row.TALLA || row.talla,
      precio: row.PRECIO || row.precio,
      stock_actual: row.STOCK_ACTUAL || row.stock_actual
    };

    const index = acc.findIndex((p: any) => p.id_producto === idProd);
    if (index === -1) {
      acc.push({
        id_producto: idProd,
        producto_nombre: row.NOMBRE || row.nombre,
        genero: row.GENERO || row.genero,
        imagen_url: row.IMAGEN_URL || row.imagen_url || "",
        variantes: [variante]
      });
    } else {
      acc[index].variantes.push(variante);
    }
    return acc;
  }, []);

  return (
    <div className="min-h-screen bg-zinc-50">
      <VentaInterface 
        sedeId={sedeId} 
        nombreSede={String(nombreSede)} 
        inventario={inventarioAgrupado} 
      />
    </div>
  );
}