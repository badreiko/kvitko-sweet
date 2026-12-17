import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SaveBouquetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (save: boolean) => void;
}

export function SaveBouquetDialog({ open, onOpenChange, onConfirm }: SaveBouquetDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Uložit kytici na profil?</DialogTitle>
          <DialogDescription>
            Přidáváte tuto kytici do košíku. Přejete si tuto vlastní kytici také uložit na svém profilu do záložky "Moje kytice" pro budoucí nákupy?
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex flex-col sm:flex-row gap-2 mt-4">
          <Button variant="outline" onClick={() => onConfirm(false)}>Ne, jen přidat do košíku</Button>
          <Button onClick={() => onConfirm(true)}>Ano, uložit a přidat do košíku</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
