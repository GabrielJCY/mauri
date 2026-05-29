"use server";

import { executeQuery } from "@/src/lib/db";

export async function generarReporteFlexible(filtros: {
    idSucursal?: string | null, // Ahora es string porque es el NOMBRE
    color?: string | null,
    precioMax?: number | null
}) {
    try {
        const sql = `
            SELECT p.nombre AS "producto", 
                   m.color AS "color", 
                   m.precio AS "precio", 
                   s.cantidad AS "cantidad", 
                   suc.NOMBRE_TIENDA AS "sucursal"
            FROM modelo m 
            JOIN producto p ON m.id_producto = p.id_producto 
            JOIN stock s ON m.id_modelo = s.id_modelo 
            JOIN sucursal suc ON s.id_sucursal = suc.id_sucursal 
            WHERE s.cantidad > 0 
            AND (UPPER(suc.NOMBRE_TIENDA) LIKE UPPER('%' || :1 || '%') OR :2 IS NULL)
            AND (UPPER(m.color) = UPPER(:3) OR :4 IS NULL)
            AND (m.precio <= :5 OR :6 IS NULL)
        `;
        
        // Enviamos 6 valores: el filtro y su duplicado para el "OR ... IS NULL"
        const res = await executeQuery(sql, [
            filtros.idSucursal || null, filtros.idSucursal || null,
            filtros.color || null,       filtros.color || null,
            filtros.precioMax || null,   filtros.precioMax || null
        ]);

        return { success: true, data: res };
    } catch (error: any) {
        console.error("❌ ERROR:", error.message);
        return { success: false, error: "Error en el buscador: " + error.message };
    }
}