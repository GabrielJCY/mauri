import { executeQuery } from "@/src/lib/db";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") || "";

  try {
    // CORREGIDO PARA ORACLE: Función nueva, marcadores :1, alias, FETCH FIRST y GROUP BY estricto
    const rows = await executeQuery(
      `SELECT 
        p.id_producto AS "id_producto", 
        p.nombre AS "nombre", 
        MIN(m.precio) AS "precio_min", 
        MAX(m.precio) AS "precio_max"
      FROM producto p
      JOIN modelo m ON p.id_producto = m.id_producto
      WHERE p.nombre LIKE :1
      GROUP BY p.id_producto, p.nombre
      FETCH FIRST 5 ROWS ONLY`,
      [`%${query}%`]
    );

    // executeQuery ya devuelve el arreglo directamente, sin el .rows
    return NextResponse.json(rows);
    
  } catch (error) {
    console.error("Error en API de búsqueda:", error);
    // Si hay error, devolvemos un arreglo vacío para que el frontend no se rompa
    return NextResponse.json([], { status: 500 }); 
  }
}