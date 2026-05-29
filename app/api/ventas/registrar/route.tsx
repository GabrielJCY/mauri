/** * REGISTRO DE VENTAS STAFF - MATT BOLIVIA 2026 */
import { executeQuery } from "@/src/lib/db"; // 🔥 MIGRADO A ORACLE
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../auth/[...nextauth]/route";

// Forzamos que la ruta sea dinámica para evitar cacheo
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json(
        { success: false, error: "Sesión expirada o no autorizada" }, 
        { status: 401 }
      );
    }

    const id_empleado = (session.user as any).id;

    const { 
      id_producto, 
      id_modelo, 
      id_sucursal, 
      id_cliente, 
      cantidad, 
      precio_final, 
      metodo_pago 
    } = await req.json();

    // 1. Verificación de stock previa (MIGRADO A ORACLE)
    const resStock = await executeQuery(
      `SELECT cantidad FROM stock WHERE id_modelo = :1 AND id_sucursal = :2 FETCH FIRST 1 ROWS ONLY`,
      [id_modelo, id_sucursal]
    ) as any[];

    // Protección de mayúsculas/minúsculas de Oracle
    const stockActual = resStock.length > 0 
      ? Number(resStock[0].CANTIDAD || resStock[0].cantidad || 0) 
      : 0;

    if (stockActual < cantidad) {
      return NextResponse.json(
        { success: false, error: `Stock insuficiente. Disponible: ${stockActual}` },
        { status: 400 }
      );
    }

    const clienteFinal = id_cliente || 1;
    const totalVenta = precio_final * cantidad;

    // 🔥 2. TRANSACCIÓN ATÓMICA CON PROCEDIMIENTO ALMACENADO 🔥
    // Invocamos el SP que creamos. Él se encarga de Venta, Detalle, Stock y dispara el Trigger del Kardex.
    await executeQuery(
      `BEGIN SP_REGISTRAR_VENTA_FISICA(:1, :2, :3, :4, :5, :6, :7, :8); END;`,
      [
        id_modelo,      // :1
        clienteFinal,   // :2
        id_empleado,    // :3
        id_sucursal,    // :4
        totalVenta,     // :5
        cantidad,       // :6
        metodo_pago,    // :7
        null            // :8 (Es nulo porque no viene de un pedido web, es venta staff)
      ]
    );

    return NextResponse.json({ 
      success: true, 
      id_venta: 1, 
      message: "Venta registrada con éxito" 
    });

  } catch (error: any) {
    console.error("CRITICAL_DATABASE_ERROR:", error);
    return NextResponse.json(
      { success: false, error: "Error al procesar la venta. Verifique los datos." }, 
      { status: 500 }
    );
  }
}