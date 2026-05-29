/**
 * --- CONFIGURACIÓN DE RENDERIZADO DINÁMICO ---
 * force-dynamic: Evita que Next.js guarde esta página como un archivo HTML estático 
 * durante el build, obligando a consultar la base de datos en cada visita.
 */
export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { executeQuery } from "@/src/lib/db"; // Actualizado a la nueva función
import FormularioProducto from "./FormularioProducto";

export default async function Page() {
  // 1. Obtenemos los datos de la DB en tiempo real (CORREGIDO PARA ORACLE: Alias con comillas dobles)
  const rows = await executeQuery(`
    SELECT 
      id_categoria AS "id_categoria", 
      nombre AS "nombre", 
      genero AS "genero" 
    FROM categoria 
    ORDER BY nombre ASC
  `);
  
  // 2. ✅ EL TRUCO: Convertimos a JSON y de vuelta a Objeto 
  // Esto elimina cualquier método o clase oculta, dejando solo "plain objects"
  // (Quitamos el result.rows porque executeQuery ya devuelve el arreglo)
  const categorias = JSON.parse(JSON.stringify(rows));

  // 3. Enviamos los datos frescos al Formulario (Client Component)
  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <FormularioProducto categorias={categorias} />
    </div>
  );
}