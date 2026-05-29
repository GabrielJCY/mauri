"use server";

import { executeQuery } from "@/src/lib/db";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function loginUniversal(formData: FormData) {
  const correo = formData.get("correo") as string;
  const password = formData.get("password") as string;
  let targetRoute = ""; 

  try {
    // 1. BUSCAR EN ADMIN (CORREGIDO PARA ORACLE)
    const resAdmin = (await executeQuery(
      `SELECT id_admin AS "id_admin", password AS "password" FROM admin WHERE correo = :1 FETCH FIRST 1 ROWS ONLY`, 
      [correo]
    )) as any[];
    
    if (resAdmin.length > 0) {
      const user = resAdmin[0];
      if (await bcrypt.compare(password, user.password)) {
        await createSession(user.id_admin, 'admin');
        targetRoute = "/admin";
      }
    }

    // 2. BUSCAR EN EMPLEADO (Vendedor) (CORREGIDO PARA ORACLE)
    if (!targetRoute) {
      const resEmp = (await executeQuery(
        `SELECT id_empleado AS "id_empleado", password AS "password", id_sucursal AS "id_sucursal" FROM empleado WHERE correo = :1 FETCH FIRST 1 ROWS ONLY`, 
        [correo]
      )) as any[];
      
      if (resEmp.length > 0) {
        const user = resEmp[0];
        if (await bcrypt.compare(password, user.password)) {
          await createSession(user.id_empleado, 'empleado');
          
          // Redirección dinámica usando el ID de la sucursal (Tumusla=2, Illampu=3)
          if (user.id_sucursal) {
            targetRoute = `/vendedora/${user.id_sucursal}`;
          } else {
            targetRoute = "/vendedora"; 
          }
        }
      }
    }

    // 3. BUSCAR EN CLIENTE (CORREGIDO PARA ORACLE)
    if (!targetRoute) {
      const resCli = (await executeQuery(
        `SELECT id_cliente AS "id_cliente", password AS "password" FROM cliente WHERE correo = :1 FETCH FIRST 1 ROWS ONLY`, 
        [correo]
      )) as any[];
      
      if (resCli.length > 0) {
        const user = resCli[0];
        if (await bcrypt.compare(password, user.password)) {
          await createSession(user.id_cliente, 'cliente');
          targetRoute = "/mi-cuenta";
        }
      }
    }
  } catch (err) {
    console.error("Login Error:", err);
    return { error: "Error de conexión con el servidor" };
  }

  // Si después de buscar en las 3 tablas no hay ruta, falló
  if (!targetRoute) {
    return { error: "Email o contraseña incorrectos" };
  }

  // Redirección final
  redirect(targetRoute);
}

/**
 * Crea la cookie de sesión de forma segura
 */
async function createSession(id: number, role: string) {
  const cookieStore = await cookies();
  cookieStore.set("matt_session", JSON.stringify({ id, role }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7, // 7 días
    path: "/",
  });
}

/**
 * Cierra la sesión borrando la cookie
 */
export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete("matt_session");
  redirect("/login");
}