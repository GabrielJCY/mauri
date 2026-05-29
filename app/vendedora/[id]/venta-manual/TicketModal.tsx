"use client";
import { Plus, Minus, Trash2, X, Check } from "lucide-react";
import { motion } from "framer-motion";

interface TicketModalProps {
  carrito: any[];
  totalVenta: number;
  isPending: boolean;
  ventaExitosa: boolean;
  metodoPago: 'Efectivo' | 'QR';
  setMetodoPago: (metodo: 'Efectivo' | 'QR') => void;
  onClose: () => void;
  onActualizarCantidad: (id_modelo: number, incremento: number) => void;
  onActualizarPrecio: (id_modelo: number, nuevoPrecio: number) => void;
  onEliminarDelCarrito: (id_modelo: number) => void;
  onFinalizarVenta: () => void;
}

export default function TicketModal({
  carrito,
  totalVenta,
  isPending,
  ventaExitosa,
  metodoPago,
  setMetodoPago,
  onClose,
  onActualizarCantidad,
  onActualizarPrecio,
  onEliminarDelCarrito,
  onFinalizarVenta
}: TicketModalProps) {
  return (
    <div className="fixed inset-0 bg-black/40 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }} 
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white w-full max-w-md border-[4px] border-black shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] p-6"
      >
        <div className="flex justify-between items-center mb-6 border-b-4 border-black pb-4">
          <div>
            <h3 className="font-black text-2xl uppercase italic tracking-tighter">Resumen Venta</h3>
            <p className="text-[10px] font-black uppercase text-zinc-400">{carrito.length} artículos</p>
          </div>
          <button onClick={onClose} className="bg-black text-white p-2 hover:bg-zinc-800 transition-colors">
            <X size={20}/>
          </button>
        </div>

        <div className="max-h-[50vh] overflow-y-auto space-y-4 mb-6 pr-2">
          {carrito.map((item) => (
            <div key={item.id_modelo} className="bg-zinc-50 border-[2px] border-black p-4">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="font-black text-sm uppercase italic">{item.producto_nombre}</p>
                  <p className="text-[9px] font-black uppercase text-zinc-500">Color: {item.color} | Talla: {item.talla}</p>
                </div>
                <button onClick={() => onEliminarDelCarrito(item.id_modelo)} className="text-red-600"><Trash2 size={16}/></button>
              </div>
              
              <div className="flex justify-between items-center">
                <input
                  type="number"
                  value={item.precio || ''}
                  onChange={(e) => onActualizarPrecio(item.id_modelo, Number(e.target.value))}
                  className="w-20 p-2 border-2 border-black font-black text-sm text-center"
                />
                <div className="flex items-center border-2 border-black bg-white">
                  <button onClick={() => onActualizarCantidad(item.id_modelo, -1)} className="p-2 hover:bg-zinc-200"><Minus size={14}/></button>
                  <span className="w-8 text-center font-black">{item.cantidad}</span>
                  <button onClick={() => onActualizarCantidad(item.id_modelo, 1)} className="p-2 hover:bg-zinc-200"><Plus size={14}/></button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* MÉTODOS DE PAGO BRUTALISTAS */}
        <div className="mb-6 grid grid-cols-2 gap-2">
          {(['Efectivo', 'QR'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMetodoPago(m)}
              className={`py-3 font-black uppercase text-xs border-[3px] border-black transition-all ${
                metodoPago === m ? 'bg-black text-white' : 'bg-white text-black'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="border-t-4 border-black pt-4">
          <div className="flex justify-between items-center mb-6">
            <span className="font-black uppercase italic text-lg">Total</span>
            <span className="text-3xl font-black">Bs. {totalVenta}</span>
          </div>
          
          <button 
            onClick={onFinalizarVenta}
            disabled={isPending || ventaExitosa}
            className="w-full bg-emerald-600 text-white py-4 font-black uppercase italic text-lg border-[3px] border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:translate-y-1 hover:shadow-none transition-all disabled:opacity-50"
          >
            {isPending ? "PROCESANDO..." : ventaExitosa ? "¡ÉXITO!" : "CONFIRMAR PAGO"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}