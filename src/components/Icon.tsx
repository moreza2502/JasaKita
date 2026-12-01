import {
  Baby, BookOpen, Briefcase, Brush, Building2, Camera, Car, Drama, Gauge, Globe, Hammer, Handshake, HeartPulse, House, Laptop, LayoutGrid, Lock,
  Luggage, Megaphone, Mic, Palette, PartyPopper, PawPrint, PenLine, Plug, Receipt, Recycle, Scale, Scissors, Shirt, Sparkles, Stethoscope, Sun, Truck, Wheat, Wrench,
  type LucideIcon,
} from 'lucide-react';

// Identifier ikon kategori (dipakai di src/lib/constants.ts) → komponen Lucide, agar tampilan seragam di semua OS.
export const CAT_ICONS: Record<string, LucideIcon> = {
  wrench: Wrench, stethoscope: Stethoscope, car: Car, briefcase: Briefcase, party: PartyPopper, sparkles: Sparkles,
  plug: Plug, hammer: Hammer, brush: Brush, house: House, laptop: Laptop,
  baby: Baby, scissors: Scissors, 'heart-pulse': HeartPulse, paw: PawPrint,
  gauge: Gauge, truck: Truck, luggage: Luggage,
  receipt: Receipt, scale: Scale, palette: Palette, globe: Globe, megaphone: Megaphone, camera: Camera,
  book: BookOpen, mic: Mic, shirt: Shirt, pen: PenLine,
  handshake: Handshake, wheat: Wheat, building: Building2, sun: Sun, lock: Lock, recycle: Recycle, drama: Drama,
};

export function CatIcon({ name, size = 22, className = '' }: { name: string; size?: number; className?: string }) {
  const I = CAT_ICONS[name] || LayoutGrid;
  return <I size={size} strokeWidth={1.75} className={className} aria-hidden />;
}
