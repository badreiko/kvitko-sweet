import { FC, useState, useEffect } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Search, Plus, Edit, Trash2, Tag, Loader2 } from "lucide-react";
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
import { toast } from "sonner";
import { getTagsWithPostCount, addBlogTag, updateBlogTag, deleteBlogTag } from "@/firebase/services/blogTagService";

// Интерфейс для тега
interface BlogTag {
  id: string;
  name: string;
  slug: string;
  postCount: number;
}

const BlogTags: FC = () => {
  const [tags, setTags] = useState<BlogTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [currentTag, setCurrentTag] = useState<BlogTag | null>(null);
  const [newTag, setNewTag] = useState<Partial<BlogTag>>({
    name: "",
    slug: ""
  });

  // Загрузка тегов из Firestore
  useEffect(() => {
    const fetchTags = async () => {
      try {
        setLoading(true);
        setTags(await getTagsWithPostCount());
      } catch (error) {
        console.error("Error fetching blog tags:", error);
        toast.error("Nepodařilo se načíst štítky blogu");
      } finally {
        setLoading(false);
      }
    };

    fetchTags();
  }, []);

  // Фильтрация тегов по поиску
  const filteredTags = tags.filter(tag => {
    const searchLower = searchTerm.toLowerCase();
    return (
      tag.name.toLowerCase().includes(searchLower) ||
      tag.slug.toLowerCase().includes(searchLower)
    );
  });

  // Обработчики для формы добавления/редактирования
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setNewTag(prev => ({ ...prev, [name]: value }));
  };

  // Генерация slug из названия
  const generateSlug = (name: string) => {
    return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^\w\s-]/g, '') // Удаляем специальные символы
      .replace(/\s+/g, '-') // Заменяем пробелы на дефисы
      .replace(/-+/g, '-'); // Удаляем повторяющиеся дефисы
  };

  // Обработчик изменения названия для автогенерации slug
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    setNewTag(prev => ({
      ...prev,
      name: value,
      slug: generateSlug(value)
    }));
  };

  // Добавление нового тега
  const [saving, setSaving] = useState(false);
  const handleAddTag = async () => {
    if (saving) return;
    if (!newTag.name?.trim()) { toast.error("Zadejte název štítku"); return; }
    setSaving(true);
    try {
      await addBlogTag({ name: newTag.name.trim(), slug: newTag.slug || generateSlug(newTag.name) });
      setTags(await getTagsWithPostCount());
      setNewTag({ name: "", slug: "" });
      setIsAddDialogOpen(false);
      toast.success("Štítek byl přidán");
    } catch (error) {
      console.error("Error adding tag:", error);
      toast.error("Nepodařilo se přidat štítek. Zkontrolujte, zda už neexistuje.");
    } finally { setSaving(false); }
  };

  // Редактирование тега
  const handleEditTag = (tag: BlogTag) => {
    setCurrentTag(tag);
    setNewTag({ ...tag });
    setIsEditDialogOpen(true);
  };

  // Сохранение изменений тега
  const handleSaveTag = async () => {
    if (saving || !currentTag) return;
    if (!newTag.name?.trim()) { toast.error("Zadejte název štítku"); return; }
    setSaving(true);
    try {
      await updateBlogTag(currentTag.id, { name: newTag.name.trim(), slug: newTag.slug || generateSlug(newTag.name) });
      setTags(await getTagsWithPostCount());
      setIsEditDialogOpen(false);
      toast.success("Štítek byl aktualizován");
    } catch (error) {
      console.error("Error updating tag:", error);
      toast.error("Nepodařilo se uložit štítek");
    } finally { setSaving(false); }
  };

  const handleDeleteTag = async (id: string) => {
    if (saving || !confirm("Opravdu chcete smazat tento štítek?")) return;
    setSaving(true);
    try {
      await deleteBlogTag(id);
      setTags(await getTagsWithPostCount());
      toast.success("Štítek byl smazán");
    } catch (error) {
      console.error("Error deleting tag:", error);
      toast.error("Štítek se nepodařilo smazat. Může být použitý v článcích.");
    } finally { setSaving(false); }
  };

  return (
    <AdminLayout>
      <Card className="w-full">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Správa štítků blogu</CardTitle>
          <div className="flex items-center space-x-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Hledat štítky…"
                className="w-[200px] pl-8 md:w-[300px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  Přidat štítek
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Přidat nový štítek</DialogTitle>
                  <DialogDescription>
                    Vytvořte nový štítek pro třídění článků blogu.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="name" className="text-right">
                      Název*
                    </Label>
                    <Input
                      id="name"
                      name="name"
                      value={newTag.name}
                      onChange={handleNameChange}
                      className="col-span-3"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="slug" className="text-right">
                      Slug
                    </Label>
                    <Input
                      id="slug"
                      name="slug"
                      value={newTag.slug}
                      onChange={handleInputChange}
                      className="col-span-3"
                      placeholder="Vytvoří se automaticky z názvu"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={saving} onClick={handleAddTag}>
                    Přidat
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center items-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="ml-2">Načítání štítků…</span>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Název</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Počet článků</TableHead>
                  <TableHead className="text-right">Akce</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTags.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8">
                      {searchTerm ? "Štítky nenalezeny" : "Žádné štítky"}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTags.map((tag) => (
                    <TableRow key={tag.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center">
                          <Tag className="h-4 w-4 mr-2 text-primary" />
                          {tag.name}
                        </div>
                      </TableCell>
                      <TableCell>{tag.slug}</TableCell>
                      <TableCell>{tag.postCount}</TableCell>
                      <TableCell className="text-right">
                        <Dialog open={isEditDialogOpen && currentTag?.id === tag.id} onOpenChange={(open) => !open && setCurrentTag(null)}>
                          <DialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEditTag(tag)}
                            >
                              <Edit className="h-4 w-4" />
                              <span className="sr-only">Upravit</span>
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Upravit štítek</DialogTitle>
                              <DialogDescription>
                                Upravte údaje štítku.
                              </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-name" className="text-right">
                                  Název*
                                </Label>
                                <Input
                                  id="edit-name"
                                  name="name"
                                  value={newTag.name}
                                  onChange={handleNameChange}
                                  className="col-span-3"
                                  required
                                />
                              </div>
                              <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-slug" className="text-right">
                                  Slug
                                </Label>
                                <Input
                                  id="edit-slug"
                                  name="slug"
                                  value={newTag.slug}
                                  onChange={handleInputChange}
                                  className="col-span-3"
                                  placeholder="Vytvoří se automaticky z názvu"
                                />
                              </div>
                            </div>
                            <DialogFooter>
                              <Button type="submit" disabled={saving} onClick={handleSaveTag}>
                                Uložit
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteTag(tag.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                          <span className="sr-only">Smazat</span>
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

export default BlogTags;
