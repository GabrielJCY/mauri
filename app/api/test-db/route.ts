import { NextResponse } from 'next/server';
// Asegúrate de que la ruta de importación coincida con donde está tu archivo db.ts
// Si usas alias en Next.js, podría ser import { executeQuery } from '@/lib/db';
import { executeQuery } from '../../../src/lib/db';
export async function GET() {
  try {
    // Consultamos una vista interna de Oracle que nos devuelve la versión del motor
    const resultado = await executeQuery('SELECT * FROM v$version');
    
    return NextResponse.json({ 
      estado: "✅ Éxito",
      mensaje: "¡Tu backend de Next.js está conectado a Oracle XE!", 
      version_oracle: resultado 
    });
    
  } catch (error) {
    console.error("Fallo en la prueba de conexión:", error);
    
    return NextResponse.json({ 
      estado: "❌ Error",
      mensaje: "No se pudo conectar a la base de datos.",
      detalle: String(error)
    }, { status: 500 });
  }
}