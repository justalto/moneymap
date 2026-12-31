import {
  ArrowLeftRight,
  Briefcase,
  Building2,
  Car,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  KeyRound,
  Landmark,
  Laptop,
  MoreHorizontal,
  Percent,
  Plane,
  Repeat,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  Utensils,
  Zap,
} from 'lucide-react'

const ICON_MAP: Record<string, typeof Tag> = {
  Utensils,
  ShoppingBasket,
  Car,
  Home,
  Zap,
  ShoppingBag,
  Film,
  HeartPulse,
  GraduationCap,
  Plane,
  ShieldCheck,
  Repeat,
  Briefcase,
  MoreHorizontal,
  Landmark,
  Laptop,
  Building2,
  KeyRound,
  Percent,
  Gift,
  ArrowLeftRight,
  Tag,
}

export function CategoryIcon({
  name,
  className = 'w-4 h-4',
}: {
  name: string
  className?: string
}) {
  const Icon = ICON_MAP[name] ?? Tag
  return <Icon className={className} aria-hidden="true" />
}
