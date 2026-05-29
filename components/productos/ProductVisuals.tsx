"use client";

import { useState } from "react";
import Image from "next/image";

export default function ProductVisuals({ imagenes, productoNombre }: { imagenes: any[], productoNombre: string }) {
  // Inicialización segura: Busca el campo en mayúsculas o minúsculas y tiene un valor por defecto
  const primeraImagen = imagenes[0]?.URL_IMAGEN || imagenes[0]?.url_imagen || "/placeholder-chamarra.png";
  
  const [fotoPrincipal, setFotoPrincipal] = useState(primeraImagen);

  return (
    <div className="space-y-4">
      {/* Imagen Grande con Zoom suave */}
      <div className="aspect-[3/4] bg-zinc-900 rounded-3xl overflow-hidden relative border border-white/5 group">
        <Image 
          src={fotoPrincipal} 
          // CORRECCIÓN: Si productoNombre es null/undefined, ponemos un texto genérico
          alt={productoNombre || "Imagen del producto"}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          priority
        />
      </div>
      
      {/* Miniaturas interactivas */}
      {imagenes.length > 1 && (
        <div className="grid grid-cols-4 gap-4">
          {imagenes.map((img: any, i: number) => {
            // CORRECCIÓN: Resolvemos la URL tanto si viene en mayúsculas como en minúsculas
            const urlImg = img.URL_IMAGEN || img.url_imagen;
            
            return (
              <div 
                key={i} 
                onClick={() => setFotoPrincipal(urlImg)} 
                className={`aspect-square bg-zinc-900 rounded-xl overflow-hidden relative border cursor-pointer transition-all ${
                  fotoPrincipal === urlImg ? 'border-white' : 'border-white/5 opacity-50'
                }`}
              >
                <Image 
                  src={urlImg} 
                  alt={`Vista detallada ${i + 1}`} 
                  fill 
                  className="object-cover" 
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}