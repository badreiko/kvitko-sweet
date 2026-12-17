import { slugify } from '@/utils/slugify';
import { deleteField } from 'firebase/firestore';
import { FC, useState, useEffect } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Search, Plus, Edit, Trash2, Tag, Loader2, Upload, X, AlertCircle } from "lucide-react";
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
import { toast } from "sonner";
import { readImageDimensions, validateImageFile, MAX_IMAGE_MB } from "@/utils/imageCompression";
import { checkAspect } from "@/utils/aspectRatio";
import { ImageUploadHint } from "@/components/admin/ImageUploadHint";
import { FocalPointPicker, FocalPoint } from "@/components/admin/FocalPointPicker";
import {
  Category,
  getAllCategories,
  getCategoryById,
  CategoryUpdate,
  addCategory,
  updateCategory,
  deleteCategory
} from "@/firebase/services/categoryService";

// Окно не выше экрана: форма прокручивается внутри, кнопки всегда видны
const categoryDialogContentClassName =
  "flex max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] flex-col overflow-hidden sm:max-w-lg";
const categoryDialogBodyClassName = "min-h-0 flex-1 space-y-4 overflow-y-auto py-4 pr-2";
const categoryDialogFooterClassName = "shrink-0 border-t pt-4";

const Categories: FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [currentCategory, setCurrentCategory] = useState<Category | null>(null);
  const [newCategory, setNewCategory] = useState<Partial<Category>>({
    name: "",
    slug: "",
    description: "",
    imageUrl: "",
    order: 0,
    isActive: true
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [focalPoint, setFocalPoint] = useState<FocalPoint | undefined>(undefined);
  // Масштаб фото в плитке на главной (см. FramedImage)
  const [imageZoom, setImageZoom] = useState<number | undefined>(undefined);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Загрузка категорий из Firestore
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoading(true);
        const categoriesData = await getAllCategories();
        setCategories(categoriesData);
      } catch (error) {
        console.error("Error fetching categories:", error);
        toast.error("Ошибка при загрузке категорий");
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

  // Фильтрация категорий по поиску
  const filteredCategories = categories.filter(category => {
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      return (
        category.name.toLowerCase().includes(searchLower) ||
        category.slug.toLowerCase().includes(searchLower) ||
        (category.description && category.description.toLowerCase().includes(searchLower))
      );
    }
    return true;
  });

  // Обработчики для формы добавления/редактирования
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setNewCategory(prev => ({ ...prev, [name]: value }));
  };

  const handleSwitchChange = (checked: boolean) => {
    setNewCategory(prev => ({ ...prev, isActive: checked }));
  };

  // Обработчик изменения названия для автогенерации slug
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value;
    setNewCategory(prev => ({
      ...prev,
      name,
      slug: isEditDialogOpen ? prev.slug : slugify(name)
    }));
  };

  // Обработка выбора изображения
  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const validationError = validateImageFile(file);
      if (validationError) {
        toast.error(validationError);
        e.target.value = '';
        return;
      }
      setImageFile(file);

      const reader = new FileReader();
      reader.onload = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);

      // Мягкая проверка соотношения сторон
      try {
        const dims = await readImageDimensions(file);
        const result = checkAspect(dims.aspectRatio, "category", dims.orientation);
        if (!result.ok && result.message) {
          toast.warning(result.message);
        }
      } catch (err) {
        console.warn("[Categories] Не удалось проверить размеры изображения:", err);
      }
    }
  };

  // Удаление изображения
  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview(null);
    setFocalPoint(undefined);
    setImageZoom(undefined);
    setNewCategory(prev => ({
      ...prev,
      imageUrl: ""
    }));
  };

  // Добавление новой категории
  const handleAddCategory = async () => {
    try {
      if (!newCategory.name || !newCategory.slug) {
        toast.error("Название и slug обязательны");
        return;
      }

      setLoading(true);
      const categoryData = {
        name: newCategory.name,
        slug: newCategory.slug,
        ...(newCategory.description ? { description: newCategory.description } : {}),
        ...(newCategory.imageUrl ? { imageUrl: newCategory.imageUrl } : {}),
        ...(newCategory.order !== undefined ? { order: newCategory.order } : {}),
        isActive: newCategory.isActive === undefined ? true : newCategory.isActive,
        ...(focalPoint ? { imageFocalPoint: focalPoint } : {}),
        ...(imageZoom !== undefined ? { imageZoom } : {}),
      };

      const categoryId = await addCategory(categoryData as Omit<Category, 'id'>, imageFile || undefined);

      const savedCategory = await getCategoryById(categoryId);
      if (savedCategory) setCategories(prev => [...prev, savedCategory]);

      // Сбрасываем форму
      setNewCategory({
        name: "",
        slug: "",
        description: "",
        imageUrl: "",
        order: 0,
        isActive: true
      });
      setImageFile(null);
      setImagePreview(null);
      setFocalPoint(undefined);
      setImageZoom(undefined);

      setIsAddDialogOpen(false);
      toast.success("Категория успешно добавлена");
    } catch (error) {
      console.error("Error adding category:", error);
      toast.error("Ошибка при добавлении категории");
    } finally {
      setLoading(false);
    }
  };

  // Редактирование категории
  const handleEditCategory = (category: Category) => {
    setCurrentCategory(category);
    setNewCategory({
      name: category.name,
      slug: category.slug,
      description: category.description,
      imageUrl: category.imageUrl || "",
      order: category.order,
      isActive: category.isActive
    });
    setImageFile(null);
    setImagePreview(category.imageUrl || null);
    setFocalPoint(category.imageFocalPoint);
    setImageZoom(category.imageZoom);
    setIsEditDialogOpen(true);
  };

  // Сохранение изменений категории
  const handleSaveCategory = async () => {
    try {
      if (!currentCategory || !newCategory.name || !newCategory.slug) {
        toast.error("Название и slug обязательны");
        return;
      }

      setLoading(true);
      const categoryData: CategoryUpdate = {
        name: newCategory.name,
        slug: newCategory.slug,
        description: newCategory.description || deleteField(),
        imageUrl: newCategory.imageUrl || deleteField(),
        order: newCategory.order ?? deleteField(),
        isActive: newCategory.isActive === undefined ? true : newCategory.isActive,
        imageFocalPoint: focalPoint ?? deleteField(),
        imageZoom: imageZoom ?? deleteField(),
      };

      await updateCategory(currentCategory.id, categoryData, imageFile || undefined);

      const savedCategory = await getCategoryById(currentCategory.id);
      if (savedCategory) setCategories(prev => prev.map(cat => cat.id === savedCategory.id ? savedCategory : cat));

      setImageFile(null);
      setImagePreview(null);
      setFocalPoint(undefined);
      setImageZoom(undefined);
      setIsEditDialogOpen(false);
      toast.success("Категория успешно обновлена");
    } catch (error) {
      console.error("Error updating category:", error);
      toast.error("Ошибка при обновлении категории");
    } finally {
      setLoading(false);
    }
  };

  // Удаление категории
  const handleDeleteCategory = async (id: string) => {
    if (confirm("Вы уверены, что хотите удалить эту категорию?")) {
      try {
        setLoading(true);
        await deleteCategory(id);

        // Удаляем категорию из локального state
        setCategories(prev => prev.filter(cat => cat.id !== id));

        toast.success("Категория успешно удалена");
      } catch (error) {
        console.error("Error deleting category:", error);
        toast.error("Ошибка при удалении категории");
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Категории товаров</h1>
          <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
            setIsAddDialogOpen(open);
            if (open) {
              // Сбрасываем состояние полей при открытии Add-диалога,
              // чтобы не утекали значения из предыдущего edit-сеанса.
              setImageFile(null);
              setImagePreview(null);
              setFocalPoint(undefined);
              setImageZoom(undefined);
            }
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Добавить категорию
              </Button>
            </DialogTrigger>
            <DialogContent className={categoryDialogContentClassName}>
              <DialogHeader>
                <DialogTitle>Добавить новую категорию</DialogTitle>
                <DialogDescription>
                  Заполните данные для новой категории товаров
                </DialogDescription>
              </DialogHeader>
              <div className={categoryDialogBodyClassName}>
                <div className="space-y-2">
                  <Label htmlFor="name">Название категории</Label>
                  <Input
                    id="name"
                    name="name"
                    value={newCategory.name}
                    onChange={handleNameChange}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="slug">Slug (для URL)</Label>
                  <Input
                    id="slug"
                    name="slug"
                    value={newCategory.slug}
                    onChange={handleInputChange}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Описание (необязательно)</Label>
                  <Input
                    id="description"
                    name="description"
                    value={newCategory.description}
                    onChange={handleInputChange}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="image">Образ категории (Опционально)</Label>
                  <ImageUploadHint target="category" />
                  {imagePreview ? (
                    <div className="relative aspect-video overflow-hidden rounded-md border">
                      <img
                        src={imagePreview}
                        alt="Предпросмотр"
                        className="w-full h-full object-cover"
                      />
                      <Button
                        variant="destructive"
                        size="icon"
                        className="absolute top-2 right-2 rounded-full h-8 w-8"
                        onClick={handleRemoveImage}
                        type="button"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed border-muted-foreground/25 rounded-md flex flex-col items-center justify-center p-6 text-center cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => document.getElementById('image')?.click()}>
                      <Upload className="h-6 w-6 text-muted-foreground mb-2" />
                      <div className="mb-2">
                        <p className="text-sm font-medium">
                          Нажмите для выбора изображения
                        </p>
                        <p className="text-xs text-muted-foreground">
                          PNG, JPG, WEBP (до {MAX_IMAGE_MB} МБ)
                        </p>
                      </div>
                      <Input
                        id="image"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageChange}
                      />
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
                      previewClassName="bg-muted/30"
                      previewLabel="Так плитка будет выглядеть на главной"
                    />
                  )}
                  {!imagePreview && (
                    <div className="p-2 bg-amber-50 text-amber-800 rounded flex items-start mt-2">
                      <AlertCircle className="h-4 w-4 mr-2 shrink-0 mt-0.5" />
                      <p className="text-xs">
                        Рекомендуется добавить изображение.
                      </p>
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="order">Порядок отображения</Label>
                  <Input
                    id="order"
                    name="order"
                    type="number"
                    placeholder="0"
                    value={newCategory.order ?? ""}
                    onChange={(e) => setNewCategory(prev => ({ ...prev, order: e.target.value === "" ? undefined : Number(e.target.value) }))}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="isActive">Активная категория</Label>
                  <Switch
                    id="isActive"
                    checked={newCategory.isActive}
                    onCheckedChange={handleSwitchChange}
                  />
                </div>
              </div>
              <DialogFooter className={categoryDialogFooterClassName}>
                <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Отмена
                </Button>
                <Button onClick={handleAddCategory} disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Загрузка...
                    </>
                  ) : (
                    "Добавить"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle>Все категории</CardTitle>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Поиск категорий..."
                    className="pl-8 w-[250px]"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading && categories.length === 0 ? (
              <div className="flex justify-center items-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <span className="ml-2 text-lg">Загрузка категорий...</span>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Фото</TableHead>
                    <TableHead>Название</TableHead>
                    <TableHead>Slug</TableHead>
                    <TableHead>Порядок</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead className="text-right">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCategories.length > 0 ? (
                    filteredCategories.map((category) => (
                      <TableRow key={category.id}>
                        <TableCell>
                          {category.imageUrl ? (
                            <img src={category.imageUrl} alt={category.name} className="w-12 h-12 rounded-lg object-cover" />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center text-muted-foreground text-xs">нет</div>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">{category.name}</TableCell>
                        <TableCell>{category.slug}</TableCell>
                        <TableCell>{category.order ?? "-"}</TableCell>
                        <TableCell>
                          {category.isActive ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              Активна
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                              Неактивна
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEditCategory(category)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteCategory(category.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-6">
                        <div className="flex flex-col items-center justify-center text-center">
                          <Tag className="h-10 w-10 text-muted-foreground mb-2" />
                          <p className="text-lg font-medium">Категории не найдены</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            {searchTerm
                              ? "Попробуйте изменить параметры поиска"
                              : "Нет доступных категорий"}
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Диалог редактирования категории */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className={categoryDialogContentClassName}>
            <DialogHeader>
              <DialogTitle>Редактировать категорию</DialogTitle>
              <DialogDescription>
                Измените данные категории
              </DialogDescription>
            </DialogHeader>
            <div className={categoryDialogBodyClassName}>
              <div className="space-y-2">
                <Label htmlFor="edit-name">Название категории</Label>
                <Input
                  id="edit-name"
                  name="name"
                  value={newCategory.name}
                  onChange={handleNameChange}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-slug">Slug (для URL)</Label>
                <Input
                  id="edit-slug"
                  name="slug"
                  value={newCategory.slug}
                  onChange={handleInputChange}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-description">Описание (необязательно)</Label>
                <Input
                  id="edit-description"
                  name="description"
                  value={newCategory.description}
                  onChange={handleInputChange}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-image">Образ категории (Опционально)</Label>
                <ImageUploadHint target="category" />
                {imagePreview ? (
                  <div className="relative aspect-video overflow-hidden rounded-md border">
                    <img
                      src={imagePreview}
                      alt="Предпросмотр"
                      className="w-full h-full object-cover"
                    />
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 rounded-full h-8 w-8"
                      onClick={handleRemoveImage}
                      type="button"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-muted-foreground/25 rounded-md flex flex-col items-center justify-center p-6 text-center cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => document.getElementById('edit-image')?.click()}>
                    <Upload className="h-6 w-6 text-muted-foreground mb-2" />
                    <div className="mb-2">
                      <p className="text-sm font-medium">
                        Нажмите для выбора нового изображения
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Текущее изображение будет заменено
                      </p>
                    </div>
                    <Input
                      id="edit-image"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageChange}
                    />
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
                    previewClassName="bg-muted/30"
                    previewLabel="Так плитка будет выглядеть на главной"
                  />
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-order">Порядок отображения</Label>
                <Input
                  id="edit-order"
                  name="order"
                  type="number"
                  placeholder="0"
                  value={newCategory.order ?? ""}
                  onChange={(e) => setNewCategory(prev => ({ ...prev, order: e.target.value === "" ? undefined : Number(e.target.value) }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="edit-isActive">Активная категория</Label>
                <Switch
                  id="edit-isActive"
                  checked={newCategory.isActive}
                  onCheckedChange={handleSwitchChange}
                />
              </div>
            </div>
            <DialogFooter className={categoryDialogFooterClassName}>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Отмена
              </Button>
              <Button onClick={handleSaveCategory} disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Сохранение...
                  </>
                ) : (
                  "Сохранить"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default Categories;
