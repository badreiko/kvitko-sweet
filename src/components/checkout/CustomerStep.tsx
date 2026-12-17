import { ShopIcon } from '@/components/ShopIcon';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CheckoutFields } from '@/hooks/useCheckoutForm';

export function CustomerStep({ form, handleInputChange, updateForm, pickup }: CheckoutFields & { pickup?: boolean }) {
  const { customerInfo, companyFax } = form;
  return (
    <div className="flex-1">
      <div className="mb-8">
        <h2 className="text-2xl font-serif font-bold flex items-center gap-2">
          <ShopIcon name="address" className="size-7" /> Vaše kontaktní údaje
        </h2>
        <p className="text-muted-foreground mt-2">Abychom vás mohli kontaktovat ohledně vaší objednávky.</p>
      </div>

      <div className="space-y-6">
        {/* Honeypot для ботов — скрыт от людей и скринридеров. */}
        <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
          <label htmlFor="company_fax">Fax</label>
          <input
            id="company_fax"
            name="company_fax"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={companyFax}
            onChange={(e) => updateForm({ companyFax: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-2">
            <Label htmlFor="firstName" className="text-sm font-medium">Jméno <span className="text-red-500">*</span></Label>
            <Input
              id="firstName"
              name="firstName"
              value={customerInfo.firstName}
              onChange={handleInputChange}
              placeholder="Jan"
              className="bg-background border-border/50 focus-visible:ring-primary/20 rounded-xl"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName" className="text-sm font-medium">Příjmení <span className="text-red-500">*</span></Label>
            <Input
              id="lastName"
              name="lastName"
              value={customerInfo.lastName}
              onChange={handleInputChange}
              placeholder="Novák"
              className="bg-background border-border/50 focus-visible:ring-primary/20 rounded-xl"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-medium">E-mail <span className="text-red-500">*</span></Label>
            <Input
              id="email"
              name="email"
              type="email"
              value={customerInfo.email}
              onChange={handleInputChange}
              placeholder="jan@email.cz"
              className="bg-background border-border/50 focus-visible:ring-primary/20 rounded-xl"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone" className="text-sm font-medium">Telefon <span className="text-red-500">*</span></Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              value={customerInfo.phone}
              onChange={handleInputChange}
              placeholder="+420 123 456 789"
              className="bg-background border-border/50 focus-visible:ring-primary/20 rounded-xl"
            />
          </div>
        </div>

        <div className="pt-4">
          <Label htmlFor="note" className="text-sm font-medium">Poznámka k objednávce</Label>
          <Textarea
            id="note"
            name="note"
            value={customerInfo.note}
            onChange={handleInputChange}
            placeholder={pickup ? 'Např. přání na kartičku, čas vyzvednutí…' : 'Např. přání na kartičku, čas doručení…'}
            rows={3}
            className="mt-2 text-base resize-none bg-background border-border/50 focus-visible:ring-primary/20 rounded-xl"
          />
        </div>

      </div>
    </div>
  );
}
