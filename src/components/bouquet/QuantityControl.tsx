import { Minus, Plus } from 'lucide-react';
import { Button } from "@/components/ui/button";
import type { BouquetOption } from '@/lib/bouquetBuilder';

interface QuantityControlProps {
  option: BouquetOption;
  quantity: number;
  onChange: (option: BouquetOption, amount: number) => void;
  compact?: boolean;
}

export function QuantityControl({ option, quantity, onChange, compact = false }: QuantityControlProps) {
  const size = compact ? 'h-6 w-6 sm:h-7 sm:w-7' : 'h-8 w-8';
  const icon = compact ? 'h-3 w-3' : 'h-4 w-4';
  return (
    <div className={`flex items-center justify-between rounded-full p-1 border border-border/50 ${compact ? 'mt-2 max-w-[120px] bg-muted/40' : 'bg-muted/50'}`}>
      <Button variant="ghost" size="icon" className={`${size} rounded-full hover:bg-background hover:text-destructive`}
        aria-label={`Odebrat ${option.name}`} disabled={quantity === 0} onClick={() => onChange(option, quantity - 1)}>
        <Minus className={icon} />
      </Button>
      <span className={`text-center font-medium ${compact ? 'text-sm' : 'w-8'} ${quantity > 0 ? 'text-primary' : 'text-foreground'}`}>{quantity}</span>
      <Button variant="ghost" size="icon" className={`${size} rounded-full hover:bg-background hover:text-primary`}
        aria-label={`Přidat ${option.name}`} disabled={quantity >= option.maxQuantity} onClick={() => onChange(option, quantity + 1)}>
        <Plus className={icon} />
      </Button>
    </div>
  );
}
