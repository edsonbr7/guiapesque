import {
  Briefcase,
  Car,
  Droplets,
  Hammer,
  HardHat,
  HeartPulse,
  Laptop,
  Pill,
  Scissors,
  Shirt,
  ShoppingBasket,
  Sparkles,
  Store,
  UtensilsCrossed,
  Wifi,
  Zap,
} from 'lucide-react';

const ICON_MAP = {
  UtensilsCrossed,
  ShoppingBasket,
  Pill,
  Shirt,
  Scissors,
  HeartPulse,
  Hammer,
  Car,
  Laptop,
  Zap,
  Droplets,
  HardHat,
  Wifi,
  Sparkles,
  Briefcase,
  Store,
};

export type CategoryIconName = keyof typeof ICON_MAP;

export const AVAILABLE_ICON_OPTIONS: { value: CategoryIconName; label: string }[] = [
  { value: 'UtensilsCrossed', label: 'Gastronomia' },
  { value: 'ShoppingBasket', label: 'Mercado' },
  { value: 'Pill', label: 'Farmácia' },
  { value: 'Shirt', label: 'Moda' },
  { value: 'Scissors', label: 'Beleza' },
  { value: 'HeartPulse', label: 'Saúde' },
  { value: 'Hammer', label: 'Construção' },
  { value: 'Car', label: 'Automóveis' },
  { value: 'Laptop', label: 'Tecnologia' },
  { value: 'Zap', label: 'Eletricista' },
  { value: 'Droplets', label: 'Encanador' },
  { value: 'HardHat', label: 'Pedreiro' },
  { value: 'Wifi', label: 'Internet' },
  { value: 'Sparkles', label: 'Serviços Domésticos' },
  { value: 'Briefcase', label: 'Outros Serviços' },
  { value: 'Store', label: 'Comércio Geral' },
];

export function CategoryIcon({
  name,
  className = 'w-5 h-5',
}: {
  name: string;
  className?: string;
}) {
  const IconComponent = ICON_MAP[name as CategoryIconName] || Store;
  return <IconComponent className={className} aria-hidden="true" />;
}
