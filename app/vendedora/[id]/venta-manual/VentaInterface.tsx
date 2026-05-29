"use client";
import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { 
  Plus, 
  Minus, 
  Trash2, 
  ChevronRight, 
  X,
  ShoppingBag,
  Search,
  Check
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import TicketModal from "./TicketModal";
import { registrarVentaManual } from "./actions";

// ✅ LÓGICA ORACLE: Soporte dual para minúsculas (mapeadas) o MAYÚSCULAS (nativas de Oracle)
interface Variante {
  id_modelo?: number; ID_MODELO?: number;
  color?: string; COLOR?: string;
  talla?: string; TALLA?: string;
  precio?: number; PRECIO?: number;
  stock_actual?: number; STOCK_ACTUAL?: number;
}

interface Producto {
  id_producto?: number; ID_PRODUCTO?: number;
  producto_nombre?: string; PRODUCTO_NOMBRE?: string;
  genero?: string; GENERO?: string;
  imagen_url?: string; IMAGEN_URL?: string;
  variantes: Variante[];
}

interface VentaInterfaceProps {
  sedeId: number;
  nombreSede: string;
  inventario: Producto[];
}

export default function VentaInterface({ sedeId, nombreSede, inventario }: VentaInterfaceProps) {
  const router = useRouter();

  const [busqueda, setBusqueda] = useState("");
  const [mostrarTicket, setMostrarTicket] = useState(false);
  const [productoParaSeleccionar, setProductoParaSeleccionar] = useState<Producto | null>(null);
  
  // ✅ CORRECCIÓN TS: Añadidas las variantes en mayúscula al estado del carrito
  const [carrito, setCarrito] = useState<(Variante & { 
    id_producto: number; 
    ID_PRODUCTO?: number; 
    producto_nombre: string; 
    PRODUCTO_NOMBRE?: string; 
    cantidad: number; 
  })[]>([]);

  const [metodoPago, setMetodoPago] = useState<'Efectivo' | 'QR'>('Efectivo');
  const [isPending, setIsPending] = useState(false);
  const [ventaExitosa, setVentaExitosa] = useState(false);

  // ✅ FILTRO A PRUEBA DE ORACLE (Busca en mayúscula o minúscula)
  const productosFiltrados = useMemo(() => {
    if (!busqueda) return [];
    const query = busqueda.toLowerCase();
    
    return inventario.filter(item => {
      const nombreReal = item.producto_nombre || item.PRODUCTO_NOMBRE || "";
      const nombreMatch = nombreReal.toLowerCase().includes(query);
      
      const varianteMatch = item.variantes?.some(v => {
        const colorReal = v.color || v.COLOR || "";
        const tallaReal = v.talla || v.TALLA || "";
        return colorReal.toLowerCase().includes(query) || tallaReal.toLowerCase().includes(query);
      });
      
      return nombreMatch || varianteMatch;
    }).slice(0, 24); 
  }, [busqueda, inventario]);

  const agregarAlCarrito = (producto: Producto, variante: Variante) => {
    setCarrito(prev => {
      const idModeloVariante = variante.id_modelo || variante.ID_MODELO || 0;
      const stockVariante = variante.stock_actual || variante.STOCK_ACTUAL || 0;
      
      const existe = prev.find(item => (item.id_modelo || item.ID_MODELO) === idModeloVariante);
      
      if (existe) {
        if (existe.cantidad >= stockVariante) return prev;
        return prev.map(item => 
          (item.id_modelo || item.ID_MODELO) === idModeloVariante 
            ? { ...item, cantidad: item.cantidad + 1 } 
            : item
        );
      }
      
      return [...prev, { 
        ...variante, 
        id_producto: producto.id_producto || producto.ID_PRODUCTO || 0,
        producto_nombre: producto.producto_nombre || producto.PRODUCTO_NOMBRE || "Producto",
        cantidad: 1 
      }];
    });
    setProductoParaSeleccionar(null); 
  };

  const actualizarCantidad = (id_modelo: number, incremento: number) => {
    setCarrito(prev => prev.map(item => {
      const currentId = item.id_modelo || item.ID_MODELO;
      const currentStock = item.stock_actual || item.STOCK_ACTUAL || 0;
      
      if (currentId === id_modelo) {
        const nuevaCant = item.cantidad + incremento;
        if (nuevaCant > currentStock) return item;
        return { ...item, cantidad: Math.max(1, nuevaCant) };
      }
      return item;
    }));
  };

  const actualizarPrecio = (id_modelo: number, nuevoPrecio: number) => {
    setCarrito(prev => prev.map(item => {
      const currentId = item.id_modelo || item.ID_MODELO;
      if (currentId === id_modelo) {
        return { ...item, precio: nuevoPrecio, PRECIO: nuevoPrecio };
      }
      return item;
    }));
  };

  const eliminarDelCarrito = (id_modelo: number) => {
    setCarrito(prev => prev.filter(item => (item.id_modelo || item.ID_MODELO) !== id_modelo));
  };

  const totalVenta = carrito.reduce((acc, item) => acc + (Number(item.precio || item.PRECIO || 0) * item.cantidad), 0);

  const handleFinalizarVenta = async () => {
    if (carrito.length === 0 || isPending) return;
    setIsPending(true);

    // ✅ LÓGICA ORACLE: Limpiamos el payload para que coincida exactamente con lo que espera actions.ts
    const itemsLimpios = carrito.map(item => ({
      id_producto: item.id_producto || item.ID_PRODUCTO,
      id_modelo: item.id_modelo || item.ID_MODELO,
      cantidad: item.cantidad,
      precio: item.precio || item.PRECIO || 0
    }));

    try {
      const resultado = await registrarVentaManual({
        sedeId: sedeId,
        items: itemsLimpios,
        total: totalVenta,
        metodoPago: metodoPago
      });
      
      if (resultado.success) {
        setMostrarTicket(false); 
        setVentaExitosa(true);   

        router.refresh();
        
        setTimeout(() => setCarrito([]), 400);          
        setTimeout(() => setVentaExitosa(false), 2500);
      } else {
        alert("Error en la Base de Datos: " + resultado.error);
      }
    } catch (error) {
      console.error(error);
      alert("Error inesperado al conectar con Oracle");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-zinc-50/50 font-sans text-zinc-900 overflow-hidden relative">
      
      <header className="px-5 lg:px-8 py-4 bg-white border-b border-zinc-200 flex justify-between items-center shrink-0 z-40 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
            <ShoppingBag size={20} strokeWidth={2.5} />
          </div>
          <div className="truncate pr-4">
            <p className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">{nombreSede}</p>
            <h2 className="text-xl font-bold text-zinc-800 leading-none mt-0.5">Venta Manual</h2>
          </div>
        </div>
        <button 
          onClick={() => window.history.back()} 
          className="p-2.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-full transition-colors"
        >
          <X size={22} />
        </button>
      </header>

      <div className="flex flex-1 overflow-hidden">
        
        <div className="flex-1 flex flex-col min-w-0 border-r border-zinc-200 bg-zinc-50/50">
          
          <div className="p-4 lg:p-6 sticky top-0 z-30">
            <div className="relative flex items-center max-w-2xl mx-auto group">
              <Search className="absolute left-4 text-zinc-400 group-focus-within:text-blue-500 transition-colors" size={20} />
              <input 
                type="text"
                placeholder="Buscar prenda o color..."
                className="w-full pl-12 pr-4 py-3.5 bg-white border border-zinc-200 text-sm font-medium text-zinc-800 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 shadow-sm rounded-2xl transition-all"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
          </div>

          <main className="flex-1 overflow-y-auto px-4 lg:px-6 pb-32 lg:pb-8 custom-scrollbar">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-6">
              {productosFiltrados.map((item) => {
                const imgUrl = item.imagen_url || item.IMAGEN_URL;
                const nombre = item.producto_nombre || item.PRODUCTO_NOMBRE;
                const idProd = item.id_producto || item.ID_PRODUCTO;
                const primerPrecio = item.variantes[0]?.precio || item.variantes[0]?.PRECIO || 0;

                return (
                  <motion.div 
                    layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                    key={idProd} 
                    className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:border-blue-200 transition-all cursor-pointer group flex flex-col"
                    onClick={() => setProductoParaSeleccionar(item)}
                  >
                    <div className="aspect-square bg-zinc-100 relative overflow-hidden">
                      {imgUrl ? (
                        <img src={imgUrl} alt={nombre} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-medium text-zinc-400">Sin imagen</div>
                      )}
                      <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-md text-zinc-800 px-2.5 py-1 font-bold text-[10px] rounded-full shadow-sm">
                        {item.variantes.length} opciones
                      </div>
                    </div>

                    <div className="p-4 flex flex-col justify-between flex-1">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-zinc-800 leading-tight line-clamp-2">{nombre}</h3>
                      </div>

                      <div className="flex items-center justify-between mt-4 pt-4 border-t border-zinc-100">
                        <p className="text-base font-bold text-zinc-900">Bs. {primerPrecio}</p>
                        <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                          <Plus size={16} strokeWidth={3} />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
            
            {productosFiltrados.length === 0 && busqueda && (
               <div className="text-center py-20 text-zinc-400">
                 <Search size={48} className="mx-auto mb-4 opacity-20" />
                 <p className="text-sm font-medium">No se encontraron prendas con "{busqueda}"</p>
               </div>
            )}
          </main>
        </div>

        <aside className="hidden lg:flex w-80 xl:w-96 bg-white flex-col shrink-0 shadow-[-10px_0_30px_rgba(0,0,0,0.03)] z-40">
          <div className="p-6 border-b border-zinc-100 flex justify-between items-center bg-white">
            <div>
              <h3 className="font-bold text-lg text-zinc-800">Orden Actual</h3>
              <p className="text-xs text-zinc-400 font-medium">{carrito.length} artículos</p>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-50/50 custom-scrollbar">
            {carrito.map((item) => {
              const idMod = item.id_modelo || item.ID_MODELO || 0;
              const colorReal = item.color || item.COLOR || "";
              const tallaReal = item.talla || item.TALLA || "";
              const precioReal = item.precio || item.PRECIO || 0;

              return (
                <motion.div 
                  layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                  key={idMod} 
                  className="flex flex-col bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm relative group"
                >
                  <div className="flex justify-between items-start mb-3 pr-6">
                    <div>
                      <p className="font-semibold text-sm text-zinc-800 leading-tight">{item.producto_nombre}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[10px] font-bold bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-md uppercase tracking-wider">{colorReal}</span>
                        <span className="text-[10px] font-bold bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-md">Talla {tallaReal}</span>
                      </div>
                    </div>
                    <button 
                      onClick={() => eliminarDelCarrito(idMod)} 
                      className="absolute top-4 right-4 text-zinc-300 hover:text-red-500 hover:bg-red-50 p-1.5 rounded-lg transition-colors"
                    >
                      <Trash2 size={16}/>
                    </button>
                  </div>
                  
                  <div className="flex justify-between items-center pt-3 border-t border-zinc-100">
                    {/* ✅ PRECIO ESTÁTICO: El input ha sido reemplazado por un div no editable */}
                    <div className="flex items-center bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5">
                      <span className="text-xs font-semibold text-zinc-400 mr-1">Bs.</span>
                      <span className="text-sm font-bold text-zinc-800">{precioReal}</span>
                    </div>

                    <div className="flex items-center bg-zinc-100 rounded-lg p-1">
                      <button onClick={() => actualizarCantidad(idMod, -1)} className="w-7 h-7 flex items-center justify-center rounded-md bg-white text-zinc-600 shadow-sm hover:text-blue-600 transition-colors"><Minus size={14} strokeWidth={3}/></button>
                      <span className="w-8 text-center font-bold text-sm text-zinc-800">{item.cantidad}</span>
                      <button onClick={() => actualizarCantidad(idMod, 1)} className="w-7 h-7 flex items-center justify-center rounded-md bg-white text-zinc-600 shadow-sm hover:text-blue-600 transition-colors"><Plus size={14} strokeWidth={3}/></button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
            
            {carrito.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-zinc-400 space-y-3 opacity-50">
                <ShoppingBag size={48} strokeWidth={1.5} />
                <p className="text-sm font-medium">El carrito está vacío</p>
              </div>
            )}
          </div>
          
          <div className="p-6 bg-white border-t border-zinc-100 shadow-[0_-10px_20px_rgba(0,0,0,0.02)]">
            
            <div className="mb-4">
              <p className="text-xs font-semibold text-zinc-500 mb-2">Método de Pago</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setMetodoPago('Efectivo')}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all ${
                    metodoPago === 'Efectivo' 
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30' 
                      : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'
                  }`}
                >
                  Efectivo
                </button>
                <button
                  onClick={() => setMetodoPago('QR')}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all ${
                    metodoPago === 'QR' 
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30' 
                      : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'
                  }`}
                >
                  QR
                </button>
              </div>
            </div>

            <div className="flex justify-between items-end mb-5">
              <span className="text-sm font-medium text-zinc-500">Total a cobrar</span>
              <div className="text-right">
                <span className="text-sm font-bold text-zinc-400 mr-1">Bs.</span>
                <span className="text-3xl font-black text-zinc-900 tracking-tight">{totalVenta}</span>
              </div>
            </div>
            <button 
              onClick={handleFinalizarVenta}
              disabled={isPending || carrito.length === 0}
              className="w-full bg-emerald-500 text-white py-4 rounded-xl font-bold text-base shadow-lg shadow-emerald-500/30 hover:bg-emerald-600 hover:shadow-emerald-600/40 disabled:opacity-50 disabled:shadow-none transition-all flex justify-center items-center gap-2 active:scale-[0.98]"
            >
              {isPending ? "Procesando..." : "Confirmar Pago"}
            </button>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {productoParaSeleccionar && (
          <div className="fixed inset-0 bg-zinc-900/40 z-[110] flex items-center justify-center p-4 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 10 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col"
            >
              <div className="p-5 border-b border-zinc-100 flex justify-between items-center bg-white shrink-0">
                <div>
                  <h3 className="font-bold text-lg text-zinc-800 leading-tight">
                    {productoParaSeleccionar.producto_nombre || productoParaSeleccionar.PRODUCTO_NOMBRE}
                  </h3>
                  <p className="text-xs font-medium text-zinc-400 mt-0.5">Selecciona el color y talla</p>
                </div>
                <button 
                  onClick={() => setProductoParaSeleccionar(null)}
                  className="w-8 h-8 flex items-center justify-center bg-zinc-100 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-800 rounded-full transition-colors"
                >
                  <X size={18}/>
                </button>
              </div>
              
              <div className="p-5 max-h-[60vh] overflow-y-auto bg-zinc-50/50 custom-scrollbar">
                <div className="space-y-6">
                  {Object.entries(
                    productoParaSeleccionar.variantes.reduce((acc, v) => {
                      const colorReal = v.color || v.COLOR || "Sin definir";
                      const colorNormalizado = colorReal.toUpperCase().trim();
                      if (!acc[colorNormalizado]) acc[colorNormalizado] = [];
                      acc[colorNormalizado].push(v);
                      return acc;
                    }, {} as Record<string, Variante[]>)
                  ).map(([color, variantes]) => (
                    <div key={color} className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-3 h-3 rounded-full bg-zinc-300"></div>
                        <h4 className="font-bold text-sm text-zinc-800">{color}</h4>
                        <span className="ml-auto text-[10px] font-semibold bg-zinc-100 text-zinc-500 px-2 py-0.5 rounded-full">{variantes.length} tallas</span>
                      </div>
                      
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {variantes.map((v) => {
                          const stockReal = v.stock_actual || v.STOCK_ACTUAL || 0;
                          const tallaReal = v.talla || v.TALLA || "-";
                          const idModReal = v.id_modelo || v.ID_MODELO || 0;
                          const sinStock = stockReal <= 0;
                          
                          return (
                            <button 
                              key={idModReal}
                              onClick={() => !sinStock && agregarAlCarrito(productoParaSeleccionar, v)}
                              disabled={sinStock}
                              className={`relative p-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
                                sinStock 
                                  ? 'border-dashed border-zinc-200 bg-zinc-50 opacity-60 cursor-not-allowed' 
                                  : 'border-zinc-200 bg-white hover:border-blue-500 hover:shadow-md hover:shadow-blue-500/10 active:scale-95 group'
                              }`}
                            >
                              <span className={`font-bold text-lg ${sinStock ? 'text-zinc-400' : 'text-zinc-800 group-hover:text-blue-600'}`}>
                                {tallaReal}
                              </span>
                              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded text-center w-full ${
                                sinStock ? 'bg-zinc-200 text-zinc-500' : 'bg-green-100 text-green-700'
                              }`}>
                                {sinStock ? 'Agotado' : `${stockReal} disp.`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {carrito.length > 0 && !productoParaSeleccionar && (
          <motion.div 
            initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }}
            className="lg:hidden fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-zinc-200 z-50 flex gap-3 shadow-[0_-10px_20px_rgba(0,0,0,0.05)] rounded-t-3xl"
          >
            <button 
              onClick={() => setMostrarTicket(true)} 
              className="flex-1 bg-zinc-100 rounded-2xl flex flex-col items-center justify-center py-2 px-3 active:bg-zinc-200 transition-colors"
            >
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">{carrito.length} artículos</span>
              <span className="text-lg font-black text-zinc-800 leading-none mt-0.5">Bs. {totalVenta}</span>
            </button>
            <button 
              onClick={() => setMostrarTicket(true)} 
              className="flex-[1.5] bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-bold text-base shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              Cobrar <ChevronRight size={20} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mostrarTicket && (
          <TicketModal 
            carrito={carrito}
            totalVenta={totalVenta}
            isPending={isPending}
            ventaExitosa={ventaExitosa}
            metodoPago={metodoPago} 
            setMetodoPago={setMetodoPago} 
            onClose={() => setMostrarTicket(false)}
            onActualizarCantidad={actualizarCantidad}
            onActualizarPrecio={actualizarPrecio}
            onEliminarDelCarrito={eliminarDelCarrito}
            onFinalizarVenta={handleFinalizarVenta}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {ventaExitosa && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-emerald-500 z-[200] flex flex-col items-center justify-center text-white backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.5, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              transition={{ type: "spring", bounce: 0.5 }}
              className="bg-white/20 p-8 rounded-full mb-6 backdrop-blur-md"
            >
              <div className="bg-white text-emerald-500 w-24 h-24 rounded-full flex items-center justify-center shadow-2xl shadow-black/10">
                <Check size={48} strokeWidth={4} />
              </div>
            </motion.div>
            <motion.h2 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="text-4xl md:text-5xl font-bold tracking-tight text-center"
            >
              ¡Venta Exitosa!
            </motion.h2>
            <motion.p
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-emerald-100 font-medium mt-3"
            >
              El inventario ha sido actualizado.
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}