import { deleteField } from 'firebase/firestore';
import { FC, useState, useEffect, useMemo } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Search, Filter, Plus, Edit, Trash2, Flower, Loader2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import {
  filterFlowers,
  FLOWER_FILTER_OPTIONS,
  formatFlowerStock,
  initialNewFlowerStock,
  isFlowerForCustomBouquet,
  resolveFlowerStockForSave,
  setFlowerQuantityInput,
  stockStateFromFlower,
  toggleFlowerInStock,
  toggleFlowerUnlimited,
  type FlowerFilter,
  type FlowerStockState,
} from "@/lib/flowerStock";
import { ImageUploadHint } from "@/components/admin/ImageUploadHint";
import { FocalPointPicker, FocalPoint } from "@/components/admin/FocalPointPicker";
import {
  FlowerTypeField,
  collectCustomFlowerTypes,
  flowerTypeLabel,
  normalizeFlowerType,
} from "@/components/admin/FlowerTypeField";
import { FlowerColorField, colorSwatchCss } from "@/components/admin/FlowerColorField";
import { X } from "lucide-react";
import {
  Flower as FlowerType,
  getAllFlowers,
  FlowerUpdate,
  addFlower,
  updateFlower,
  deleteFlower
} from "@/firebase/services/flowerService";
import { ItemType } from "@/firebase/services/bouquetFlowerService";
import { storage } from "@/firebase/config";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { compressImage, readImageDimensions, formatFileSize, validateImageFile, IMAGE_UPLOAD_METADATA } from "@/utils/imageCompression";
import { checkAspect } from "@/utils/aspectRatio";

// Пустая форма цветка. Одна фабрика для начального состояния и всех
// сбросов — чтобы при повторном открытии не терялись поля по умолчанию
// (раньше сброс забывал itemType и forCustomBouquet).
const emptyFlower = (): Partial<FlowerType> => ({
  name: {
    cs: "", // Чешский (основной)
    uk: "", // Украинский
    en: "", // Английский
    ru: ""  // Русский
  },
  latinName: "",
  type: "other",
  color: "",
  price: 0,
  inStock: true,
  stockQuantity: 0,
  description: "",
  itemType: ItemType.FLOWER, // Вид элемента (по умолчанию - цветок)
  forCustomBouquet: true // Элемент доступен в конструкторе букета
});

const flowerDialogContentClassName =
  "flex max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] flex-col overflow-hidden sm:max-w-[640px]";
const flowerDialogBodyClassName = "grid min-h-0 flex-1 gap-4 overflow-y-auto py-4 pr-2";
const flowerDialogFooterClassName = "shrink-0 border-t pt-4";

const Flowers: FC = () => {
  const [flowers, setFlowers] = useState<FlowerType[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState<FlowerFilter>("all");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [currentFlower, setCurrentFlower] = useState<FlowerType | null>(null);
  const [newFlower, setNewFlower] = useState<Partial<FlowerType>>(emptyFlower);
  const [stockState, setStockState] = useState<FlowerStockState>(initialNewFlowerStock);
  const [stockError, setStockError] = useState<string | null>(null);

  // Свои типы, уже сохранённые у цветов, — пополняют список выбора типа
  const customTypes = useMemo(() => collectCustomFlowerTypes(flowers), [flowers]);

  // Состояния для работы с файлами
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [focalPoint, setFocalPoint] = useState<FocalPoint | undefined>(undefined);
  // Масштаб фото в окне конструктора букета (см. FramedImage)
  const [imageZoom, setImageZoom] = useState<number | undefined>(undefined);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  // Загрузка цветов из Firestore
  useEffect(() => {
    const fetchFlowers = async () => {
      try {
        setLoading(true);
        const flowersData = await getAllFlowers();
        setFlowers(flowersData);
      } catch (error) {
        console.error("Error fetching flowers:", error);
        toast.error("Ошибка при загрузке цветов");
      } finally {
        setLoading(false);
      }
    };

    fetchFlowers();
  }, []);

  // Фильтрация цветов по поиску и выбранному фильтру
  const filteredFlowers = useMemo(
    () => filterFlowers(flowers, searchTerm, activeFilter),
    [flowers, searchTerm, activeFilter],
  );
  const activeFilterLabel = FLOWER_FILTER_OPTIONS.find(option => option.value === activeFilter)?.label;

  // Обработчики для формы добавления/редактирования
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    // Обработка многоязычных полей
    if (name.includes('.')) {
      const [fieldName, langCode] = name.split('.');
      if (fieldName === 'name') {
        setNewFlower(prev => ({
          ...prev,
          name: {
            ...(prev.name || { cs: '', uk: '', en: '', ru: '' }),
            [langCode]: value
          }
        }));
      }
    }
    // Преобразование числовых значений
    else if (name === "price" || name === "stockQuantity") {
      setNewFlower(prev => ({ ...prev, [name]: Number(value) }));
    } else {
      setNewFlower(prev => ({ ...prev, [name]: value }));
    }
  };

  // Обработчик файла изображения с предпросмотром и проверкой пропорции
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!(e.target.files && e.target.files[0])) return;
    const file = e.target.files[0];
    const validationError = validateImageFile(file);
    if (validationError) {
      toast.error(validationError);
      e.target.value = '';
      return;
    }
    setSelectedFile(file);

    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);

    try {
      const dims = await readImageDimensions(file);
      const result = checkAspect(dims.aspectRatio, "flower", dims.orientation);
      if (!result.ok && result.message) toast.warning(result.message);
    } catch (err) {
      console.warn("[Flowers] Не удалось проверить размеры изображения:", err);
    }
  };

  // Удалить выбранный файл / превью
  const handleRemoveImage = () => {
    setSelectedFile(null);
    setImagePreview(null);
    setFocalPoint(undefined);
    setImageZoom(undefined);
    setNewFlower(prev => ({ ...prev, imageUrl: "" }));
  };

  // Сжатие и загрузка изображения в Firebase Storage.
  // Возвращает URL и метаданные ориентации.
  const uploadImage = async (
    file: File,
    flowerId: string
  ): Promise<{ url: string; orientation: 'portrait' | 'landscape' | 'square'; aspectRatio: number }> => {
    try {
      setUploadProgress(10);
      const compressed = await compressImage(file, {
        maxSizeMB: 0.5,
        maxWidthOrHeight: 1200,
        quality: 0.85,
        fileType: 'image/webp',
        onProgress: (p) => setUploadProgress(10 + Math.round(p * 0.6)),
      });

      const imageRef = ref(storage, `flowers/${flowerId}.webp`);
      await uploadBytes(imageRef, compressed.file, IMAGE_UPLOAD_METADATA);
      setUploadProgress(85);
      const baseUrl = await getDownloadURL(imageRef);
      // Cache-busting (см. productService): детерминированный путь требует
      // версии в URL, чтобы CDN/браузер не отдавали старую картинку.
      const downloadURL = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}v=${Date.now()}`;
      setUploadProgress(100);
      console.log(`[Flowers] Загружено: ${formatFileSize(compressed.compressedSize)}`);
      return { url: downloadURL, orientation: compressed.orientation, aspectRatio: compressed.aspectRatio };
    } catch (error) {
      console.error('Error uploading image:', error);
      toast.error(`Ошибка при загрузке изображения: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`);
      throw error;
    }
  };

  // Функция для открытия диалога добавления цветка
  const openAddDialog = () => {
    // Сбрасываем форму
    setNewFlower(emptyFlower());
    setStockState(initialNewFlowerStock());
    setStockError(null);

    // Сбрасываем выбранный файл
    setSelectedFile(null);
    setImagePreview(null);
    setFocalPoint(undefined);
    setImageZoom(undefined);
    setUploadProgress(0);

    // Открываем диалог
    setIsAddDialogOpen(true);
  };

  const handleColorChange = (color: string, colorHex: string | undefined) => {
    setNewFlower(prev => ({ ...prev, color, colorHex }));
  };

  const handleTypeChange = (value: string) => {
    setNewFlower(prev => ({ ...prev, type: value }));
  };

  const handleSwitchChange = (checked: boolean) => {
    setStockState(prev => toggleFlowerInStock(prev, checked));
    setStockError(null);
  };

  const handleUnlimitedChange = (checked: boolean) => {
    setStockState(prev => toggleFlowerUnlimited(prev, checked));
    setStockError(null);
  };

  const handleStockQuantityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStockState(prev => setFlowerQuantityInput(prev, e.target.value));
    setStockError(null);
  };

  const handleForCustomBouquetChange = (checked: boolean) => {
    setNewFlower(prev => ({ ...prev, forCustomBouquet: checked }));
  };

  // Добавление нового цветка
  const handleAddFlower = async () => {
    try {
      console.log('Adding new flower with data:', newFlower);
      console.log('Selected file:', selectedFile);

      // Проверка обязательных полей
      if (!newFlower.name?.cs?.trim() || !newFlower.type?.trim() || !newFlower.color || newFlower.price === undefined || newFlower.price <= 0) {
        toast.error("Заполните все обязательные поля");
        return;
      }

      const resolvedStock = resolveFlowerStockForSave(stockState);
      if (!resolvedStock.ok) {
        setStockError(resolvedStock.error);
        toast.error(resolvedStock.error);
        return;
      }

      if (!selectedFile) {
        toast.error("Выберите изображение для цветка");
        return;
      }

      setLoading(true);
      toast.info('Добавление нового цветка...');

      try {
        // Проверяем наличие всех языковых версий имени
        const flowerName = {
          cs: newFlower.name?.cs || "",
          uk: newFlower.name?.uk || "",
          en: newFlower.name?.en || "",
          ru: newFlower.name?.ru || ""
        };

        // Если нет перевода на какой-то язык, используем чешскую версию
        if (!flowerName.uk) flowerName.uk = flowerName.cs;
        if (!flowerName.en) flowerName.en = flowerName.cs;
        if (!flowerName.ru) flowerName.ru = flowerName.cs;

        // Добавляем цветок в Firestore
        const flowerData = {
          ...newFlower,
          forCustomBouquet: isFlowerForCustomBouquet(newFlower),
          inStock: resolvedStock.inStock,
          stockQuantity: resolvedStock.stockQuantity,
          latinName: newFlower.latinName || undefined,
          description: newFlower.description || undefined,
          colorHex: newFlower.colorHex || undefined,
          imageUrl: newFlower.imageUrl || undefined,
          name: flowerName,
          // Свой тип приводим к уже существующему написанию, чтобы не плодить дубли
          type: normalizeFlowerType(newFlower.type || "", customTypes)
        } as Omit<FlowerType, 'id'>;

        console.log('Flower data to be added:', flowerData);
        const flowerId = await addFlower(Object.fromEntries(Object.entries(flowerData).filter(([, value]) => value !== undefined)) as Omit<FlowerType, 'id'>);
        console.log('Flower added to database with ID:', flowerId);

        // Сжимаем и загружаем изображение, читаем ориентацию
        const { url, orientation, aspectRatio } = await uploadImage(selectedFile, flowerId);

        // Обновляем запись цветка с URL изображения и метаданными
        await updateFlower(flowerId, {
          imageUrl: url,
          imageOrientation: orientation,
          imageAspectRatio: aspectRatio,
          ...(focalPoint ? { imageFocalPoint: focalPoint } : {}),
          ...(imageZoom !== undefined ? { imageZoom } : {}),
        });

        // Обновляем список цветов
        const updatedFlowers = await getAllFlowers();
        setFlowers(updatedFlowers);
        console.log('Flowers list updated, new count:', updatedFlowers.length);

        // Сбрасываем форму
        setNewFlower(emptyFlower());
        setStockState(initialNewFlowerStock());
        setStockError(null);

        // Сбрасываем выбранный файл
        setSelectedFile(null);
        setImagePreview(null);
        setFocalPoint(undefined);
        setImageZoom(undefined);
        setUploadProgress(0);

        setIsAddDialogOpen(false);
        toast.success("Цветок успешно добавлен");
      } catch (innerError) {
        console.error('Error during flower creation process:', innerError);
        toast.error(`Ошибка при создании цветка: ${innerError instanceof Error ? innerError.message : 'Неизвестная ошибка'}`);
      }
    } catch (error) {
      console.error("Error adding flower:", error);
      toast.error(`Ошибка при добавлении цветка: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`);
    } finally {
      setLoading(false);
    }
  };

  // Редактирование цветка
  const handleEditFlower = (flower: FlowerType) => {
    setCurrentFlower(flower);
    setNewFlower({
      ...flower,
      forCustomBouquet: isFlowerForCustomBouquet(flower),
    });
    setStockState(stockStateFromFlower(flower));
    setStockError(null);
    setSelectedFile(null);
    setImagePreview(flower.imageUrl || null);
    setFocalPoint(flower.imageFocalPoint);
    setImageZoom(flower.imageZoom);
    setUploadProgress(0);
    setIsEditDialogOpen(true);
  };

  // Сохранение изменений цветка
  const handleSaveFlower = async () => {
    try {
      if (!currentFlower || !newFlower.name?.cs?.trim() || !newFlower.type?.trim() || !newFlower.color || newFlower.price === undefined || newFlower.price <= 0) {
        toast.error("Заполните все обязательные поля");
        return;
      }

      const resolvedStock = resolveFlowerStockForSave(stockState);
      if (!resolvedStock.ok) {
        setStockError(resolvedStock.error);
        toast.error(resolvedStock.error);
        return;
      }

      setLoading(true);

      // id — ключ документа, а не его поле: в данные цветка не пишем
      const { id: _docId, ...flowerFields } = newFlower;
      const flowerData: FlowerUpdate = {
        ...flowerFields,
        type: normalizeFlowerType(newFlower.type || "", customTypes),
        price: Number(newFlower.price),
        inStock: resolvedStock.inStock,
        stockQuantity: resolvedStock.stockQuantity,
        forCustomBouquet: isFlowerForCustomBouquet(newFlower),
        latinName: newFlower.latinName || deleteField(),
        description: newFlower.description || deleteField(),
        colorHex: newFlower.colorHex || deleteField(),
        imageUrl: newFlower.imageUrl || deleteField(),
        imageFocalPoint: focalPoint ?? deleteField(),
        imageZoom: imageZoom ?? deleteField(),
        updatedAt: new Date()
      };

      await updateFlower(currentFlower.id, flowerData, selectedFile || undefined);

      setFlowers(await getAllFlowers());

      setSelectedFile(null);
      setImagePreview(null);
      setFocalPoint(undefined);
      setImageZoom(undefined);
      setUploadProgress(0);
      setIsEditDialogOpen(false);
      toast.success("Цветок успешно обновлен");
    } catch (error) {
      console.error("Error updating flower:", error);
      toast.error("Ошибка при обновлении цветка");
    } finally {
      setLoading(false);
    }
  };

  // Удаление цветка
  const handleDeleteFlower = async (id: string) => {
    if (confirm("Вы уверены, что хотите удалить этот цветок?")) {
      try {
        setLoading(true);
        await deleteFlower(id);

        // Удаляем цветок из локального state
        setFlowers(prev => prev.filter(f => f.id !== id));

        toast.success("Цветок успешно удален");
      } catch (error) {
        console.error("Error deleting flower:", error);
        toast.error("Ошибка при удалении цветка");
      } finally {
        setLoading(false);
      }
    }
  };

  // Форматирование цены
  const formatPrice = (price: number) => {
    return `${price} Kč`;
  };

  return (
    <AdminLayout>
      <Card className="w-full">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Управление цветами</CardTitle>
          <div className="flex items-center space-x-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Поиск цветов..."
                className="w-[200px] pl-8 md:w-[300px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant={activeFilter === "all" ? "outline" : "secondary"}
                  size="sm"
                  aria-label="Фильтр цветов"
                >
                  <Filter className="mr-2 h-4 w-4" />
                  {activeFilter === "all" ? "Фильтр" : `Фильтр: ${activeFilterLabel}`}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                  value={activeFilter}
                  onValueChange={(value) => setActiveFilter(value as FlowerFilter)}
                >
                  {FLOWER_FILTER_OPTIONS.map((option) => (
                    <DropdownMenuRadioItem key={option.value} value={option.value}>
                      {option.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" onClick={openAddDialog}>
                  <Plus className="mr-2 h-4 w-4" />
                  Добавить цветок
                </Button>
              </DialogTrigger>
              <DialogContent className={flowerDialogContentClassName}>
                <DialogHeader>
                  <DialogTitle>Добавить новый цветок</DialogTitle>
                  <DialogDescription>
                    Заполните информацию о новом цветке для добавления в каталог.
                  </DialogDescription>
                </DialogHeader>
                <div className={flowerDialogBodyClassName}>
                  {/* Название на разных языках */}
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="name.cs" className="text-right">
                      Название (Чешский)*
                    </Label>
                    <Input
                      id="name.cs"
                      name="name.cs"
                      value={newFlower.name?.cs || ""}
                      onChange={handleInputChange}
                      className="col-span-3"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="name.uk" className="text-right">
                      Название (Украинский)
                    </Label>
                    <Input
                      id="name.uk"
                      name="name.uk"
                      value={newFlower.name?.uk || ""}
                      onChange={handleInputChange}
                      className="col-span-3"
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="name.en" className="text-right">
                      Название (Английский)
                    </Label>
                    <Input
                      id="name.en"
                      name="name.en"
                      value={newFlower.name?.en || ""}
                      onChange={handleInputChange}
                      className="col-span-3"
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="name.ru" className="text-right">
                      Название (Русский)
                    </Label>
                    <Input
                      id="name.ru"
                      name="name.ru"
                      value={newFlower.name?.ru || ""}
                      onChange={handleInputChange}
                      className="col-span-3"
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="latinName" className="text-right">
                      Латинское название
                    </Label>
                    <Input
                      id="latinName"
                      name="latinName"
                      value={newFlower.latinName || ""}
                      onChange={handleInputChange}
                      className="col-span-3"
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="type" className="text-right">
                      Тип*
                    </Label>
                    <div className="col-span-3">
                      <FlowerTypeField
                        id="type"
                        value={newFlower.type || ""}
                        onChange={handleTypeChange}
                        customTypes={customTypes}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="itemType" className="text-right">
                      Вид элемента*
                    </Label>
                    <Select
                      value={newFlower.itemType}
                      onValueChange={(value) => setNewFlower(prev => ({ ...prev, itemType: value as ItemType }))}
                    >
                      <SelectTrigger className="col-span-3">
                        <SelectValue placeholder="Выберите вид элемента" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ItemType.FLOWER}>Цветок</SelectItem>
                        <SelectItem value={ItemType.WRAPPING}>Упаковка</SelectItem>
                        <SelectItem value={ItemType.ADDITION}>Дополнение</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-4 items-start gap-4">
                    <Label htmlFor="color" className="text-right pt-2">
                      Цвет*
                    </Label>
                    <div className="col-span-3">
                      <FlowerColorField
                        id="color"
                        color={newFlower.color || ""}
                        colorHex={newFlower.colorHex}
                        onChange={handleColorChange}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="price" className="text-right">
                      Цена (Kč)*
                    </Label>
                    <Input
                      id="price"
                      name="price"
                      type="number"
                      value={newFlower.price}
                      onChange={handleInputChange}
                      className="col-span-3"
                      required
                      min="0"
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="inStock" className="text-right">
                      В наличии
                    </Label>
                    <div className="col-span-3 flex items-center">
                      <Switch
                        id="inStock"
                        checked={stockState.inStock}
                        onCheckedChange={handleSwitchChange}
                      />
                    </div>
                  </div>
                  {stockState.inStock && (
                    <>
                      <div className="grid grid-cols-4 items-start gap-4">
                        <Label htmlFor="unlimitedStock" className="text-right pt-1">
                          Не отслеживать количество
                        </Label>
                        <div className="col-span-3 space-y-1">
                          <Switch
                            id="unlimitedStock"
                            checked={stockState.unlimited}
                            onCheckedChange={handleUnlimitedChange}
                          />
                          <p className="text-xs text-muted-foreground">
                            Без ограничений по складу — количество не списывается при заказах.
                          </p>
                        </div>
                      </div>
                      {!stockState.unlimited && (
                        <div className="grid grid-cols-4 items-start gap-4">
                          <Label htmlFor="stockQuantity" className="text-right pt-2">
                            Количество*
                          </Label>
                          <div className="col-span-3 space-y-1">
                            <Input
                              id="stockQuantity"
                              name="stockQuantity"
                              type="number"
                              value={stockState.quantityInput}
                              onChange={handleStockQuantityChange}
                              min="1"
                              required
                            />
                            {stockError && (
                              <p className="text-xs text-destructive" role="alert">
                                {stockError}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  <div className="grid grid-cols-4 items-start gap-4">
                    <Label htmlFor="forCustomBouquet" className="text-right pt-1">
                      Показывать в конструкторе букета
                    </Label>
                    <div className="col-span-3 space-y-1">
                      <Switch
                        id="forCustomBouquet"
                        checked={isFlowerForCustomBouquet(newFlower)}
                        onCheckedChange={handleForCustomBouquetChange}
                      />
                      <p className="text-xs text-muted-foreground">
                        Выключите для комнатных растений в горшках и всего, что не ставят в букет.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="description" className="text-right">
                      Описание
                    </Label>
                    <Input
                      id="description"
                      name="description"
                      value={newFlower.description || ""}
                      onChange={handleInputChange}
                      className="col-span-3"
                    />
                  </div>
                  <div className="grid grid-cols-4 items-start gap-4">
                    <Label htmlFor="image" className="text-right pt-2">
                      Изображение
                    </Label>
                    <div className="col-span-3 space-y-3">
                      <ImageUploadHint target="flower" />

                      {imagePreview ? (
                        <div className="relative aspect-square w-40 overflow-hidden rounded-md border">
                          <img src={imagePreview} alt="Предпросмотр" className="w-full h-full object-cover" />
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute top-1 right-1 h-7 w-7 rounded-full"
                            onClick={handleRemoveImage}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : null}

                      <Input
                        id="image"
                        name="image"
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="col-span-3"
                      />
                      {selectedFile && (
                        <p className="text-sm text-muted-foreground mt-1">
                          Выбрано: {selectedFile.name}
                        </p>
                      )}
                      {uploadProgress > 0 && uploadProgress < 100 && (
                        <div className="w-full bg-secondary h-2 mt-2 rounded-full overflow-hidden">
                          <div
                            className="bg-primary h-full"
                            style={{ width: `${uploadProgress}%` }}
                          ></div>
                        </div>
                      )}

                      {imagePreview && (
                        <FocalPointPicker
                          imageUrl={imagePreview}
                          value={focalPoint}
                          onChange={setFocalPoint}
                          previewAspect="1 / 1"
                          zoom={imageZoom}
                          onZoomChange={setImageZoom}
                        />
                      )}
                    </div>
                  </div>
                </div>
                <DialogFooter className={flowerDialogFooterClassName}>
                  <Button type="submit" onClick={handleAddFlower} disabled={loading}>
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Добавить
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {loading && flowers.length === 0 ? (
            <div className="flex justify-center items-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="ml-2">Загрузка цветов...</span>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Название</TableHead>
                  <TableHead>Тип</TableHead>
                  <TableHead>Цвет</TableHead>
                  <TableHead>Цена</TableHead>
                  <TableHead>В наличии</TableHead>
                  <TableHead>Количество</TableHead>
                  <TableHead className="text-right">Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredFlowers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      {searchTerm || activeFilter !== "all" ? "Цветы не найдены" : "Нет доступных цветов"}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredFlowers.map((flower) => (
                    <TableRow key={flower.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center">
                          {flower.imageUrl ? (
                            <img
                              src={flower.imageUrl}
                              alt={flower.name.cs || ""}
                              className="w-10 h-10 rounded-full object-cover mr-2"
                            />
                          ) : (
                            <Flower className="w-10 h-10 p-2 rounded-full bg-primary/10 text-primary mr-2" />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span>{flower.name.cs || ""}</span>
                              {!isFlowerForCustomBouquet(flower) && (
                                <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                                  Не в конструкторе
                                </span>
                              )}
                            </div>
                            {flower.latinName && (
                              <div className="text-xs text-muted-foreground">
                                {flower.latinName}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {flowerTypeLabel(flower.type)}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-2">
                          {colorSwatchCss(flower.color, flower.colorHex) && (
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                              style={{ background: colorSwatchCss(flower.color, flower.colorHex) }}
                            />
                          )}
                          {flower.color}
                        </span>
                      </TableCell>
                      <TableCell>{formatPrice(flower.price)}</TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${flower.inStock
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                            }`}
                        >
                          {flower.inStock ? "Да" : "Нет"}
                        </span>
                      </TableCell>
                      <TableCell>{formatFlowerStock(flower)}</TableCell>
                      <TableCell className="text-right">
                        <Dialog open={isEditDialogOpen && currentFlower?.id === flower.id} onOpenChange={(open) => !open && setCurrentFlower(null)}>
                          <DialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEditFlower(flower)}
                            >
                              <Edit className="h-4 w-4" />
                              <span className="sr-only">Редактировать</span>
                            </Button>
                          </DialogTrigger>
                          <DialogContent className={flowerDialogContentClassName}>
                            <DialogHeader>
                              <DialogTitle>Редактировать цветок</DialogTitle>
                              <DialogDescription>
                                Измените информацию о цветке.
                              </DialogDescription>
                            </DialogHeader>
                            <div className={flowerDialogBodyClassName}>
                              {/* Название на разных языках */}
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-name.cs" className="text-right">
                                  Название (Чешский)*
                                </Label>
                                <Input
                                  id="edit-name.cs"
                                  name="name.cs"
                                  value={newFlower.name?.cs || ""}
                                  onChange={handleInputChange}
                                  className="col-span-3"
                                  required
                                />
                              </div>
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-name.uk" className="text-right">
                                  Название (Украинский)
                                </Label>
                                <Input
                                  id="edit-name.uk"
                                  name="name.uk"
                                  value={newFlower.name?.uk || ""}
                                  onChange={handleInputChange}
                                  className="col-span-3"
                                />
                              </div>
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-name.en" className="text-right">
                                  Название (Английский)
                                </Label>
                                <Input
                                  id="edit-name.en"
                                  name="name.en"
                                  value={newFlower.name?.en || ""}
                                  onChange={handleInputChange}
                                  className="col-span-3"
                                />
                              </div>
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-name.ru" className="text-right">
                                  Название (Русский)
                                </Label>
                                <Input
                                  id="edit-name.ru"
                                  name="name.ru"
                                  value={newFlower.name?.ru || ""}
                                  onChange={handleInputChange}
                                  className="col-span-3"
                                />
                              </div>
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-latinName" className="text-right">
                                  Латинское название
                                </Label>
                                <Input
                                  id="edit-latinName"
                                  name="latinName"
                                  value={newFlower.latinName || ""}
                                  onChange={handleInputChange}
                                  className="col-span-3"
                                />
                              </div>
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-type" className="text-right">
                                  Тип*
                                </Label>
                                <div className="col-span-3">
                                  <FlowerTypeField
                                    id="edit-type"
                                    value={newFlower.type || ""}
                                    onChange={handleTypeChange}
                                    customTypes={customTypes}
                                  />
                                </div>
                              </div>
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-itemType" className="text-right">
                                  Вид элемента*
                                </Label>
                                <Select
                                  value={newFlower.itemType}
                                  onValueChange={(value) => setNewFlower(prev => ({ ...prev, itemType: value as ItemType }))}
                                >
                                  <SelectTrigger className="col-span-3">
                                    <SelectValue placeholder="Выберите вид элемента" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value={ItemType.FLOWER}>Цветок</SelectItem>
                                    <SelectItem value={ItemType.WRAPPING}>Упаковка</SelectItem>
                                    <SelectItem value={ItemType.ADDITION}>Дополнение</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="grid grid-cols-4 items-start gap-4">
                                <Label htmlFor="edit-color" className="text-right pt-2">
                                  Цвет*
                                </Label>
                                <div className="col-span-3">
                                  <FlowerColorField
                                    id="edit-color"
                                    color={newFlower.color || ""}
                                    colorHex={newFlower.colorHex}
                                    onChange={handleColorChange}
                                  />
                                </div>
                              </div>
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-price" className="text-right">
                                  Цена (Kč)*
                                </Label>
                                <Input
                                  id="edit-price"
                                  name="price"
                                  type="number"
                                  value={newFlower.price}
                                  onChange={handleInputChange}
                                  className="col-span-3"
                                  required
                                  min="0"
                                />
                              </div>
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-inStock" className="text-right">
                                  В наличии
                                </Label>
                                <div className="col-span-3 flex items-center">
                                  <Switch
                                    id="edit-inStock"
                                    checked={stockState.inStock}
                                    onCheckedChange={handleSwitchChange}
                                  />
                                </div>
                              </div>
                              {stockState.inStock && (
                                <>
                                  <div className="grid grid-cols-4 items-start gap-4">
                                    <Label htmlFor="edit-unlimitedStock" className="text-right pt-1">
                                      Не отслеживать количество
                                    </Label>
                                    <div className="col-span-3 space-y-1">
                                      <Switch
                                        id="edit-unlimitedStock"
                                        checked={stockState.unlimited}
                                        onCheckedChange={handleUnlimitedChange}
                                      />
                                      <p className="text-xs text-muted-foreground">
                                        Без ограничений по складу — количество не списывается при заказах.
                                      </p>
                                    </div>
                                  </div>
                                  {!stockState.unlimited && (
                                    <div className="grid grid-cols-4 items-start gap-4">
                                      <Label htmlFor="edit-stockQuantity" className="text-right pt-2">
                                        Количество*
                                      </Label>
                                      <div className="col-span-3 space-y-1">
                                        <Input
                                          id="edit-stockQuantity"
                                          name="stockQuantity"
                                          type="number"
                                          value={stockState.quantityInput}
                                          onChange={handleStockQuantityChange}
                                          min="1"
                                          required
                                        />
                                        {stockError && (
                                          <p className="text-xs text-destructive" role="alert">
                                            {stockError}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </>
                              )}
                              <div className="grid grid-cols-4 items-start gap-4">
                                <Label htmlFor="edit-forCustomBouquet" className="text-right pt-1">
                                  Показывать в конструкторе букета
                                </Label>
                                <div className="col-span-3 space-y-1">
                                  <Switch
                                    id="edit-forCustomBouquet"
                                    checked={isFlowerForCustomBouquet(newFlower)}
                                    onCheckedChange={handleForCustomBouquetChange}
                                  />
                                  <p className="text-xs text-muted-foreground">
                                    Выключите для комнатных растений в горшках и всего, что не ставят в букет.
                                  </p>
                                </div>
                              </div>
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-description" className="text-right">
                                  Описание
                                </Label>
                                <Input
                                  id="edit-description"
                                  name="description"
                                  value={newFlower.description || ""}
                                  onChange={handleInputChange}
                                  className="col-span-3"
                                />
                              </div>
                              <div className="grid grid-cols-4 items-start gap-4">
                                <Label htmlFor="edit-image" className="text-right pt-2">
                                  Изображение
                                </Label>
                                <div className="col-span-3 space-y-3">
                                  <ImageUploadHint target="flower" />

                                  {imagePreview ? (
                                    <div className="relative aspect-square w-40 overflow-hidden rounded-md border">
                                      <img src={imagePreview} alt="Текущее изображение" className="w-full h-full object-cover" />
                                      <Button
                                        type="button"
                                        variant="destructive"
                                        size="icon"
                                        className="absolute top-1 right-1 h-7 w-7 rounded-full"
                                        onClick={handleRemoveImage}
                                      >
                                        <X className="h-3 w-3" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <p className="text-sm text-muted-foreground">Изображение не загружено</p>
                                  )}

                                  <Input
                                    id="edit-image"
                                    name="image"
                                    type="file"
                                    accept="image/*"
                                    onChange={handleFileChange}
                                  />
                                  {selectedFile && (
                                    <p className="text-sm text-muted-foreground mt-1">
                                      Будет загружено: {selectedFile.name}
                                    </p>
                                  )}
                                  {uploadProgress > 0 && uploadProgress < 100 && (
                                    <div className="w-full bg-secondary h-2 mt-2 rounded-full overflow-hidden">
                                      <div
                                        className="bg-primary h-full"
                                        style={{ width: `${uploadProgress}%` }}
                                      ></div>
                                    </div>
                                  )}

                                  {imagePreview && (
                                    <FocalPointPicker
                                      imageUrl={imagePreview}
                                      value={focalPoint}
                                      onChange={setFocalPoint}
                                      previewAspect="1 / 1"
                                      zoom={imageZoom}
                                      onZoomChange={setImageZoom}
                                    />
                                  )}
                                </div>
                              </div>
                            </div>
                            <DialogFooter className={flowerDialogFooterClassName}>
                              <Button type="submit" onClick={handleSaveFlower} disabled={loading}>
                                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Сохранить
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteFlower(flower.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                          <span className="sr-only">Удалить</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </AdminLayout>
  );
};

export default Flowers;
