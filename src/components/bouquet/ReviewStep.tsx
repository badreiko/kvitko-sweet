import bouquetStepSummaryIcon from "@/assets/icons/bouquet/bouquet-step-summary.webp";

export function ReviewStep() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center max-w-md animate-fade-in-up">
        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6 text-primary">
          <img
            src={bouquetStepSummaryIcon}
            alt=""
            aria-hidden="true"
            className="h-14 w-14 object-contain"
          />
        </div>
        <h2 className="text-3xl font-serif font-bold mb-4">Vaše mistrovské dílo je připraveno</h2>
        <p className="text-muted-foreground mb-8">
          Zkontrolujte si ingredience v košíku vpravo a přidejte kytici do objednávky. Naši floristé ji poskládají s maximální péčí.
        </p>
      </div>
    </div>
  );
}
