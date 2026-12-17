import { Check } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import type { OrderSubmission } from '@/hooks/useOrderSubmission';

type ConfirmationProps = Pick<OrderSubmission, 'orderNumber' | 'orderTotal'> & { email: string };

export function OrderConfirmation({ orderNumber, orderTotal, email }: ConfirmationProps) {
  const navigate = useNavigate();
  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-[500px] text-center px-4">
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 20 }}
        className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mb-8 mx-auto"
      >
        <Check aria-hidden="true" className="h-12 w-12 text-primary" />
      </motion.div>

      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }}>
        <h2 className="text-4xl font-serif font-bold mb-4">Děkujeme za váš nákup!</h2>
        <p className="text-lg text-muted-foreground mb-6 max-w-lg mx-auto leading-relaxed">
          Vaše objednávka byla úspěšně přijata. Na e-mail <strong>{email}</strong> jsme zaslali veškeré detaily.
        </p>
        <div className="bg-muted/30 border border-border/50 rounded-2xl p-6 mb-10 max-w-md mx-auto">
          <p className="text-sm text-muted-foreground uppercase tracking-wider font-semibold mb-1">Číslo objednávky</p>
          <p className="text-2xl font-mono font-bold text-foreground">{orderNumber}</p>
          <p className="mt-3 font-semibold">Celkem k úhradě {orderTotal} Kč</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button variant="outline" size="lg" className="rounded-full px-8 border-border/50" onClick={() => navigate('/')}>
            Zpět na hlavní stránku
          </Button>
          <Button size="lg" className="rounded-full px-8 shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all" onClick={() => navigate('/catalog')}>
            Pokračovat v nákupu
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
