import { FramedImage } from "@/components/FramedImage";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import customBouquetFallback from "@/assets/custom-bouquet.svg";
import type { BouquetBuilder } from '@/hooks/useBouquetBuilder';
import { QuantityControl } from './QuantityControl';

export function AdditionStep({
  loading, options, lines, onChange, message, setMessage,
}: BouquetBuilder['additionStep']) {
  return (
    <div className="flex-1">
      <div className="mb-8">
        <h2 className="text-3xl font-serif font-bold">Přidejte osobní dotek</h2>
        <p className="text-muted-foreground mt-2">Drobnost navíc a láskyplný vzkaz dělají divy.</p>
      </div>

      <Tabs defaultValue="items" className="w-full">
        <TabsList className="mb-8 p-1 bg-muted/50 backdrop-blur-sm border border-border/50 rounded-xl w-full max-w-sm">
          <TabsTrigger value="items" className="w-1/2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">Dárky</TabsTrigger>
          <TabsTrigger value="message" className="w-1/2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">Vzkaz</TabsTrigger>
        </TabsList>

        <TabsContent value="items" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pb-8">
            {loading ? (
              <div className="col-span-full flex justify-center py-20">
                <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
              </div>
            ) : options.length === 0 ? (
              <div className="col-span-full text-center py-12 bg-muted/20 rounded-2xl border border-dashed border-border">
                <p className="text-muted-foreground">Aktuálně nemáme k dispozici žádné doplňky.</p>
              </div>
            ) : (
              options.map(addition => {
                const qty = lines.find(line => line.id === addition.id)?.quantity ?? 0;
                const { name } = addition;

                return (
                  <div key={addition.id} className={`group relative bg-background rounded-2xl border transition-all duration-300 overflow-hidden flex flex-row items-center p-3 gap-4 ${qty > 0 ? 'border-primary shadow-md ring-1 ring-primary/20' : 'border-border/50 hover:border-primary/50 shadow-sm hover:shadow-md'}`}>
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-white shrink-0 relative">
                      <FramedImage
                        src={addition.imageUrl || customBouquetFallback}
                        alt={name}
                        focalPoint={addition.imageFocalPoint}
                        zoom={addition.imageZoom}
                        className="absolute inset-0"
                        imgClassName="transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                    <div className="flex-1 flex flex-col justify-between h-full py-1">
                      <div>
                        <h3 className="font-medium text-sm sm:text-base line-clamp-1">{name}</h3>
                        <p className="text-sm font-semibold text-muted-foreground">{addition.price} Kč</p>
                      </div>
                      <QuantityControl compact option={addition} quantity={qty} onChange={onChange} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </TabsContent>

        <TabsContent value="message" className="mt-0 focus-visible:outline-none focus-visible:ring-0 pb-8">
          <div className="bg-muted/30 rounded-2xl p-6 border border-border/50">
            <Label htmlFor="message" className="text-base font-medium mb-3 block">Napište vzkaz na kartičku</Label>
            <Textarea
              id="message"
              placeholder="Milý oslavenče, přeji ti vše nejlepší k narozeninám..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-2 text-base resize-none bg-background border-border/50 focus-visible:ring-primary/20"
              rows={5}
            />
            <p className="text-xs text-muted-foreground mt-3 text-right">Kartičku přidáme ke kytici zdarma.</p>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
