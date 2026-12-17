import { ArrowRight, ArrowLeft } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Layout from "@/components/layout/Layout";
import { motion, AnimatePresence } from "framer-motion";
import bouquetStepFlowersIcon from "@/assets/icons/bouquet/bouquet-step-flowers.webp";
import bouquetStepWrappingIcon from "@/assets/icons/bouquet/bouquet-step-wrapping.webp";
import bouquetStepAddonsIcon from "@/assets/icons/bouquet/bouquet-step-addons.webp";
import bouquetStepSummaryIcon from "@/assets/icons/bouquet/bouquet-step-summary.webp";
import { StepNavigation } from '@/components/StepNavigation';
import { FlowerStep } from '@/components/bouquet/FlowerStep';
import { WrappingStep } from '@/components/bouquet/WrappingStep';
import { AdditionStep } from '@/components/bouquet/AdditionStep';
import { BouquetSummary } from '@/components/bouquet/BouquetSummary';
import { SaveBouquetDialog } from '@/components/bouquet/SaveBouquetDialog';
import { ReviewStep } from '@/components/bouquet/ReviewStep';
import { useBouquetBuilder } from '@/hooks/useBouquetBuilder';
import { useBouquetCart } from '@/hooks/useBouquetCart';

const steps = [
  { label: 'Květiny', src: bouquetStepFlowersIcon },
  { label: 'Balení', src: bouquetStepWrappingIcon },
  { label: 'Doplňky', src: bouquetStepAddonsIcon },
  { label: 'Shrnutí', src: bouquetStepSummaryIcon },
].map(({ label, src }) => ({
  label,
  icon: <img src={src} alt="" aria-hidden="true" className="h-6 w-6 object-contain" />,
}));

export default function CustomBouquet() {
  const { step, setStep, canReachStep, selection, draft, flowerStep, wrappingStep, additionStep } = useBouquetBuilder();
  const { requestAdd, saving, dialog } = useBouquetCart({ draft });

  return (
    <Layout>
      {/* Hero Section */}
      <section className="bg-primary/5 pt-16 pb-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="container-custom relative z-10">
          <Badge className="mb-4 bg-background/50 text-foreground backdrop-blur-md hover:bg-background/80 transition-colors cursor-default border-border/50">
            Designové Studio
          </Badge>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-serif font-bold mb-6 text-foreground tracking-tight balance-text">
            Sestavte si <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent italic font-light pr-2">Mistrovské dílo</span>
          </h1>
          <p className="text-muted-foreground max-w-2xl text-lg leading-relaxed mix-blend-multiply dark:mix-blend-screen">
            Staňte se na chvíli naším floristou. Vyberte si ty nejčerstvější květiny, zvolte elegantní balení a vytvořte kytici, která vypráví váš vlastní příběh.
          </p>
        </div>
      </section>

      <section className="py-12 bg-background min-h-[600px]">
        <div className="container-custom">
          <div className="mb-12 max-w-4xl mx-auto">
            <StepNavigation steps={steps} step={step} onSelect={setStep} canReachStep={canReachStep} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">

            <div className="lg:col-span-8 overflow-hidden min-h-[400px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                  className="h-full flex flex-col"
                >
                  {step === 1 && <FlowerStep {...flowerStep} />}
                  {step === 2 && <WrappingStep {...wrappingStep} />}
                  {step === 3 && <AdditionStep {...additionStep} />}
                  {step === 4 && <ReviewStep />}

                  <div className="mt-auto pt-6 pb-6 border-t border-border/50 flex items-center justify-between">
                    <Button
                      variant="ghost"
                      onClick={() => setStep(step - 1)}
                      disabled={step === 1}
                      className={`gap-2 ${step === 1 ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                    >
                      <ArrowLeft className="w-4 h-4" /> Zpět
                    </Button>

                    {step < 4 ? (
                      <Button onClick={() => setStep(step + 1)} disabled={!canReachStep(step + 1)} className="gap-2 rounded-full px-8 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all">
                        Pokračovat <ArrowRight className="w-4 h-4 leading-none inline-block mt-[1px]" />
                      </Button>
                    ) : (
                      <Button disabled className="opacity-0 pointer-events-none">Dokončeno</Button>
                    )}
                  </div>

                </motion.div>
              </AnimatePresence>
            </div>
            <BouquetSummary selection={selection} totalPrice={draft.totalPrice} saving={saving} onAdd={requestAdd} />
          </div>
        </div>
      </section>
      <SaveBouquetDialog {...dialog} />
    </Layout>
  );
}
