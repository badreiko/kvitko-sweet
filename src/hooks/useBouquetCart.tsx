import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { createCustomBouquet } from '@/firebase/services/orderService';
import { bouquetAddProblem } from '@/lib/bouquetBuilder';
import type { BouquetBuilder } from './useBouquetBuilder';
import customBouquetFallback from "@/assets/custom-bouquet.svg";
import contactSuccessIcon from "@/assets/icons/contact/contact-success.webp";

function newBouquetId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? `bouquet-${crypto.randomUUID()}`
    : `bouquet-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function useBouquetCart({ draft }: Pick<BouquetBuilder, 'draft'>) {
  const { addToCart } = useCart();
  const { user } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);

  async function add(saveToProfile: boolean) {
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setDialogOpen(false);
    const { data, totalPrice, imageUrl } = draft;
    try {
      const id = saveToProfile && user
        ? await createCustomBouquet({ ...data, userId: user.id, totalPrice, status: 'submitted' })
        : newBouquetId();
      const added = await addToCart({
        id,
        name: 'Vlastní kytice',
        price: totalPrice,
        imageUrl: imageUrl || customBouquetFallback,
        isCustomBouquet: true,
        customBouquetData: data,
      });
      if (!added) throw new Error('Cart rejected bouquet');
      toast.success('Kytice uložena do košíku!', {
        description: `Celková cena: ${totalPrice} Kč`,
        icon: <img src={contactSuccessIcon} alt="" aria-hidden="true" className="h-5 w-5 object-contain" />
      });
    } catch {
      toast.error('Chyba při přidávání do košíku');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  function requestAdd() {
    const problem = bouquetAddProblem(draft);
    if (problem) {
      toast.error(problem);
    } else if (user) {
      setDialogOpen(true);
    } else {
      void add(false);
    }
  }

  return { requestAdd, saving, dialog: { open: dialogOpen, onOpenChange: setDialogOpen, onConfirm: add } };
}
