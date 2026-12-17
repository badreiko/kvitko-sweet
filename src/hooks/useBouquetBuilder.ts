import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getAllFlowersForBouquet, ItemType } from '@/firebase/services/bouquetFlowerService';
import { toMoney } from '@/lib/pricing.mjs';
import {
  asBouquetOption, bouquetDraft, canReachBouquetStep, presetFlowers, selectQuantity,
  type BouquetLine, type BouquetOption,
} from '@/lib/bouquetBuilder';

export function isBouquetBuilderElement(
  item: { forCustomBouquet?: boolean; inStock?: boolean; price: unknown },
): boolean {
  return item.forCustomBouquet !== false && item.inStock !== false && toMoney(item.price) !== null;
}

function useSelectedLines() {
  const [lines, setLines] = useState<BouquetLine[]>([]);
  function changeQuantity(option: BouquetOption, quantity: number) {
    setLines(current => selectQuantity(current, option, quantity));
  }
  return { lines, changeQuantity, setLines };
}

export function useBouquetBuilder() {
  const [searchParams] = useSearchParams();
  const preset = searchParams.get('flowers');
  const [options, setOptions] = useState<BouquetOption[]>([]);
  const catalog = useMemo(() => ({
    flowers: options.filter(item => item.itemType === ItemType.FLOWER),
    wrappings: options.filter(item => item.itemType === ItemType.WRAPPING),
    additions: options.filter(item => item.itemType === ItemType.ADDITION),
  }), [options]);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(1);
  const { lines: flowers, changeQuantity: changeFlower, setLines: setFlowers } = useSelectedLines();
  const { lines: additionalItems, changeQuantity: changeAddition } = useSelectedLines();
  const [wrapping, setWrapping] = useState<BouquetOption>();
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const elements = await getAllFlowersForBouquet();
        if (cancelled) return;
        const available = elements
          .filter(isBouquetBuilderElement)
          .map(asBouquetOption);
        setOptions(available);
      } catch (error) {
        if (!cancelled) console.error('CustomBouquet: Error fetching elements:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setFlowers(presetFlowers(preset, catalog.flowers));
    setStep(1);
  }, [preset, catalog, setFlowers]);

  function canReachStep(number: number) {
    return canReachBouquetStep(flowers.length, number);
  }

  const selection = { flowers, wrapping, additionalItems, message };
  return {
    step, setStep, canReachStep, selection, draft: bouquetDraft(selection),
    flowerStep: {
      options: catalog.flowers,
      loading, lines: flowers, onChange: changeFlower,
    },
    wrappingStep: {
      options: catalog.wrappings,
      loading, wrapping, onChange: setWrapping,
    },
    additionStep: {
      options: catalog.additions,
      loading, lines: additionalItems, onChange: changeAddition, message, setMessage,
    },
  };
}

export type BouquetBuilder = ReturnType<typeof useBouquetBuilder>;
