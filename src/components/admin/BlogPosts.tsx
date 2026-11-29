import { useState, useEffect, FC } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Search, Plus, Edit, Trash2, Tag, Loader2, Eye, ArrowUpRight, FileText } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  BlogPost,
  createPost,
  updatePost,
  deletePost,
  getAllBlogTags,
  getPostById
} from "@/firebase/services/blogService";
import { format } from "date-fns";
import { cs } from "date-fns/locale";
import { readImageDimensions } from "@/utils/imageCompression";
import { checkAspect } from "@/utils/aspectRatio";
import { ImageUploadHint } from "@/components/admin/ImageUploadHint";
import { FocalPointPicker, FocalPoint } from "@/components/admin/FocalPointPicker";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBlogPosts } from "@/hooks/useBlogPosts";

const BlogPosts: FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [allTags, setAllTags] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [currentPost, setCurrentPost] = useState<BlogPost | null>(null);

  // Check for openNew param
  useEffect(() => {
    if (searchParams.get("openNew") === "true") {
      setIsAddDialogOpen(true);
      // Clean up the URL
      const newSearchParams = new URLSearchParams(searchParams);
      newSearchParams.delete("openNew");
      setSearchParams(newSearchParams);
    }
  }, [searchParams, setSearchParams]);
  const [newPost, setNewPost] = useState<Partial<BlogPost>>({
    title: "",
    content: "",
    excerpt: "",
    imageUrl: "",
    author: "",
    tags: [],
    published: false
  });
  const [newTag, setNewTag] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [focalPoint, setFocalPoint] = useState<FocalPoint | undefined>(undefined);

  // Используем новый хук для real-time получения всех постов (включая неопубликованные)
  const { posts, loading, refreshPosts } = useBlogPosts({
    publishedOnly: false,
    realTime: true
  });

  // Check for editId param — open edit dialog for specific post
  useEffect(() => {
    const editId = searchParams.get("editId");
    if (!editId || loading) return;
    let cancelled = false;
    const openPost = async () => {
      try {
        const post = posts.find(p => p.id === editId) ?? await getPostById(editId);
        if (cancelled) return;
        if (post) {
          setCurrentPost(post);
          setNewPost(post);
          setImagePreview(post.imageUrl || null);
          setFocalPoint(post.imageFocalPoint);
          setSelectedImage(null);
          setIsEditDialogOpen(true);
        } else toast.error("Článek nenalezen");
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("editId");
        setSearchParams(nextParams);
      } catch (error) {
        console.error("Error loading edit post:", error);
        if (!cancelled) toast.error("Nepodařilo se načíst článek");
      }
    };
    void openPost();
    return () => { cancelled = true; };
  }, [searchParams, setSearchParams, posts, loading]);

  // Статистика блога
  const [blogStats, setBlogStats] = useState({
    totalPosts: 0,
    publishedPosts: 0,
    draftPosts: 0,
    totalViews: 0,
    totalComments: 0,
    popularTags: [] as { tag: string, count: number }[]
  });

  // Загрузка всех тегов
  useEffect(() => {
    const fetchTags = async () => {
      try {
        const tags = await getAllBlogTags(true);
        setAllTags(tags);
      } catch (error) {
        console.error("Error fetching blog tags:", error);
        toast.error("Nepodařilo se načíst štítky");
      }
    };

    fetchTags();
  }, []);

  // Обновление статистики блога
  useEffect(() => {
    if (!posts) return;

    const publishedPosts = posts.filter(post => post.published).length;
    const draftPosts = posts.length - publishedPosts;

    // Подсчет просмотров
    const totalViews = posts.reduce((sum, post) => sum + (post.viewCount || 0), 0);

    // Подсчет комментариев
    const totalComments = posts.reduce((sum, post) => sum + (post.commentCount || 0), 0);

    // Подсчет популярных тегов
    const tagCounts: Record<string, number> = {};
    posts.forEach(post => {
      if (post.tags) {
        post.tags.forEach(tag => {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        });
      }
    });

    const popularTags = Object.entries(tagCounts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    setBlogStats({
      totalPosts: posts.length,
      publishedPosts,
      draftPosts,
      totalViews,
      totalComments,
      popularTags
    });
  }, [posts]);

  // Фильтрация постов по поиску и тегу
  const filteredPosts = posts?.filter(post => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = (
      post.title.toLowerCase().includes(searchLower) ||
      post.excerpt.toLowerCase().includes(searchLower) ||
      post.content.toLowerCase().includes(searchLower) ||
      post.author.toLowerCase().includes(searchLower) ||
      (post.tags && post.tags.some(tag => tag.toLowerCase().includes(searchLower)))
    );
    const matchesTag = selectedTag ? post.tags?.includes(selectedTag) : true;
    return matchesSearch && matchesTag;
  });

  // Обработчики для формы добавления/редактирования
  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setNewPost(prev => ({ ...prev, [name]: value }));
  };

  const handleSwitchChange = (checked: boolean) => {
    setNewPost(prev => ({ ...prev, published: checked }));
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedImage(file);

      const reader = new FileReader();
      reader.onload = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);

      try {
        const dims = await readImageDimensions(file);
        const result = checkAspect(dims.aspectRatio, "blog", dims.orientation);
        if (!result.ok && result.message) {
          toast.warning(result.message);
        }
      } catch (err) {
        console.warn("[BlogPosts] Не удалось проверить размеры изображения:", err);
      }
    }
  };

  const handleAddTag = () => {
    if (newTag.trim() && !newPost.tags?.includes(newTag.trim())) {
      setNewPost((prev: Partial<BlogPost>) => ({
        ...prev,
        tags: [...(prev.tags || []), newTag.trim()]
      }));
      setNewTag("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setNewPost((prev: Partial<BlogPost>) => ({
      ...prev,
      tags: prev.tags?.filter((tag: string) => tag !== tagToRemove)
    }));
  };

  // Добавление нового поста
  const handleAddPost = async () => {
    try {
      if (!newPost.title || !newPost.content || !newPost.excerpt) {
        toast.error("Vyplňte všechna povinná pole");
        return;
      }

      // Создаем копию данных поста, исключая поле imageUrl если выбран файл
      const { imageUrl, ...postDataWithoutImage } = newPost;

      const postData = {
        ...postDataWithoutImage,
        // Если файл не выбран, но URL есть, сохраняем его
        ...(selectedImage ? {} : { imageUrl }),
        imageFocalPoint: focalPoint,
        createdAt: new Date(),
        publishedAt: newPost.published ? new Date() : null
      } as Omit<BlogPost, 'id' | 'publishedAt' | 'createdAt'>;

      // Загружаем файл только если он выбран
      await createPost(postData, selectedImage || undefined);

      toast.success("Článek byl přidán");
      setIsAddDialogOpen(false);
      setNewPost({
        title: "",
        content: "",
        excerpt: "",
        imageUrl: "",
        author: "",
        tags: [],
        published: false
      });
      setSelectedImage(null);
      setImagePreview(null);
      setFocalPoint(undefined);

      // Обновление списка постов
      refreshPosts();
    } catch (error) {
      console.error("Error adding blog post:", error);
      toast.error("Nepodařilo se přidat článek");
    }
  };

  // Редактирование поста
  const handleEditPost = (post: BlogPost) => {
    setCurrentPost(post);
    setNewPost(post);
    setImagePreview(post.imageUrl || null);
    setFocalPoint(post.imageFocalPoint);
    setSelectedImage(null);
    setIsEditDialogOpen(true);
  };

  // Сохранение изменений поста
  const handleSavePost = async () => {
    try {
      if (!currentPost || !newPost.title || !newPost.content || !newPost.excerpt) {
        toast.error("Vyplňte všechna povinná pole");
        return;
      }

      // Создаем копию данных поста, исключая поле imageUrl если выбран файл
      const { imageUrl, ...postDataWithoutImage } = newPost;

      await updatePost(
        currentPost.id,
        {
          ...postDataWithoutImage,
          // Если файл не выбран, но URL есть, сохраняем его
          ...(selectedImage ? {} : { imageUrl }),
          imageFocalPoint: focalPoint,
          publishedAt: newPost.published && !currentPost.published ? new Date() : currentPost.publishedAt
        },
        selectedImage || undefined
      );

      toast.success("Článek byl aktualizován");
      setIsEditDialogOpen(false);
      setCurrentPost(null);
      setNewPost({
        title: "",
        content: "",
        excerpt: "",
        imageUrl: "",
        author: "",
        tags: [],
        published: false
      });
      setSelectedImage(null);
      setImagePreview(null);
      setFocalPoint(undefined);

      // Обновление списка постов
      refreshPosts();
    } catch (error) {
      console.error("Error updating blog post:", error);
      toast.error("Nepodařilo se aktualizovat článek");
    }
  };

  const [deletePostId, setDeletePostId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Удаление поста
  const handleDeletePost = async (id: string) => {
    if (deleting) return;
    setDeleting(true);
    try {
      try {
        await deletePost(id);

        setDeletePostId(null);
        toast.success("Článek byl smazán");

        // Обновление списка постов
        refreshPosts();
      } catch (error) {
        console.error("Error deleting blog post:", error);
        toast.error("Nepodařilo se smazat článek");
      }
    } finally { setDeleting(false); }
  };

  // Форматирование даты
  const formatDate = (date: Date | null) => {
    if (!date || !Number.isFinite(date.getTime())) return "—";
    return format(date, "dd MMMM yyyy", { locale: cs });
  };

  // Обрезка текста
  const truncateText = (text: string, maxLength: number) => {
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  };

  return (
    <AdminLayout>
      {/* Диалог для добавления нового поста */}
      <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
        setIsAddDialogOpen(open);
        if (open) {
          setSelectedImage(null);
          setImagePreview(null);
          setFocalPoint(undefined);
        }
      }}>
        <DialogContent className="sm:max-w-[625px]">
          <DialogHeader>
            <DialogTitle>Přidat nový článek</DialogTitle>
            <DialogDescription>
              Vyplňte údaje nového článku blogu
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="add-title" className="text-right">
                Nadpis*
              </Label>
              <Input
                id="add-title"
                name="title"
                value={newPost.title}
                onChange={handleInputChange}
                className="col-span-3"
                required
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="add-excerpt" className="text-right">
                Krátký popis*
              </Label>
              <Textarea
                id="add-excerpt"
                name="excerpt"
                value={newPost.excerpt}
                onChange={handleInputChange}
                className="col-span-3"
                required
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="add-content" className="text-right">
                Obsah*
              </Label>
              <Textarea
                id="add-content"
                name="content"
                value={newPost.content}
                onChange={handleInputChange}
                className="col-span-3 min-h-[200px]"
                required
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="add-author" className="text-right">
                Autor
              </Label>
              <Input
                id="add-author"
                name="author"
                value={newPost.author}
                onChange={handleInputChange}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-start gap-4">
              <Label htmlFor="add-image" className="text-right pt-2">
                Obrázek
              </Label>
              <div className="col-span-3 space-y-3">
                <ImageUploadHint target="blog" />
                <Input
                  id="add-image"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                />
                {imagePreview && (
                  <FocalPointPicker
                    imageUrl={imagePreview}
                    value={focalPoint}
                    onChange={setFocalPoint}
                    previewAspect="16 / 9"
                  />
                )}
              </div>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="add-tags" className="text-right">
                Štítky
              </Label>
              <div className="col-span-3">
                <div className="flex">
                  <Input
                    id="add-tags"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    placeholder="Přidat štítek"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    onClick={handleAddTag}
                    className="ml-2"
                    variant="secondary"
                  >
                    Přidat
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {newPost.tags?.map((tag: string) => (
                    <div
                      key={tag}
                      className="flex items-center bg-primary/10 text-primary px-2 py-1 rounded-md"
                    >
                      <Tag className="h-3 w-3 mr-1" />
                      {tag}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-4 w-4 ml-1 hover:bg-destructive/10"
                        onClick={() => handleRemoveTag(tag)}
                      >
                        <span className="sr-only">Smazat štítek</span>
                        ×
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="add-published" className="text-right">
                Zveřejnit
              </Label>
              <div className="col-span-3 flex items-center">
                <Switch
                  id="add-published"
                  checked={newPost.published}
                  onCheckedChange={handleSwitchChange}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" onClick={handleAddPost} disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Uložit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Диалог для редактирования поста */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[625px]">
          <DialogHeader>
            <DialogTitle>Upravit článek</DialogTitle>
            <DialogDescription>
              Upravte článek a klikněte na Uložit
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-title" className="text-right">
                Nadpis
              </Label>
              <Input
                id="edit-title"
                name="title"
                value={newPost.title}
                onChange={handleInputChange}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-excerpt" className="text-right">
                Krátký popis
              </Label>
              <Textarea
                id="edit-excerpt"
                name="excerpt"
                value={newPost.excerpt}
                onChange={handleInputChange}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-content" className="text-right">
                Obsah
              </Label>
              <Textarea
                id="edit-content"
                name="content"
                value={newPost.content}
                onChange={handleInputChange}
                className="col-span-3 min-h-[200px]"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-author" className="text-right">
                Autor
              </Label>
              <Input
                id="edit-author"
                name="author"
                value={newPost.author}
                onChange={handleInputChange}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-start gap-4">
              <Label htmlFor="edit-image" className="text-right pt-2">
                Obrázek
              </Label>
              <div className="col-span-3 space-y-3">
                <ImageUploadHint target="blog" />
                <Input
                  id="edit-image"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                />
                {imagePreview && (
                  <FocalPointPicker
                    imageUrl={imagePreview}
                    value={focalPoint}
                    onChange={setFocalPoint}
                    previewAspect="16 / 9"
                  />
                )}
              </div>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-tags" className="text-right">
                Štítky
              </Label>
              <div className="col-span-3">
                <div className="flex">
                  <Input
                    id="edit-tags"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    placeholder="Přidat štítek"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    onClick={handleAddTag}
                    className="ml-2"
                    variant="secondary"
                  >
                    Přidat
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {newPost.tags?.map((tag: string) => (
                    <div
                      key={tag}
                      className="flex items-center bg-primary/10 text-primary px-2 py-1 rounded-md"
                    >
                      <Tag className="h-3 w-3 mr-1" />
                      {tag}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-4 w-4 ml-1 hover:bg-destructive/10"
                        onClick={() => handleRemoveTag(tag)}
                      >
                        <span className="sr-only">Smazat štítek</span>
                        ×
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-published" className="text-right">
                Zveřejnit
              </Label>
              <div className="col-span-3 flex items-center">
                <Switch
                  id="edit-published"
                  checked={newPost.published}
                  onCheckedChange={handleSwitchChange}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" onClick={handleSavePost} disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Uložit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs defaultValue="posts" className="w-full">
        <div className="flex justify-between items-center mb-6">
          <TabsList>
            <TabsTrigger value="posts">Články</TabsTrigger>
            <TabsTrigger value="statistics">Statistiky</TabsTrigger>
          </TabsList>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Přidat článek
          </Button>
        </div>

        <TabsContent value="posts" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Správa blogu</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between py-4">
                <div className="relative w-full max-w-sm">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Hledat články…"
                    className="pl-8"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="flex gap-2">
                  {allTags.map(tag => (
                    <Badge
                      key={tag}
                      variant={selectedTag === tag ? "default" : "secondary"}
                      className="cursor-pointer"
                      onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className="flex justify-center items-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Název</TableHead>
                      <TableHead>Autor</TableHead>
                      <TableHead>Datum</TableHead>
                      <TableHead>Stav</TableHead>
                      <TableHead>Zobrazení</TableHead>
                      <TableHead>Akce</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPosts?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center">
                          Články nenalezeny
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPosts?.map((post) => (
                        <TableRow key={post.id}>
                          <TableCell className="font-medium">
                            {truncateText(post.title, 50)}
                          </TableCell>
                          <TableCell>{post.author}</TableCell>
                          <TableCell>
                            {post.publishedAt ? formatDate(post.publishedAt) : formatDate(post.createdAt)}
                          </TableCell>
                          <TableCell>
                            <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${post.published ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                              {post.published ? 'Zveřejněný' : 'Koncept'}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center">
                              <Eye className="h-4 w-4 mr-1 text-muted-foreground" />
                              {post.viewCount || 0}
                            </div>
                          </TableCell>
                          <TableCell className="flex items-center space-x-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEditPost(post)}
                            >
                              <Edit className="h-4 w-4" />
                              <span className="sr-only">Upravit</span>
                            </Button>

                            {/* Кнопка удаления поста */}
                            <Dialog open={deletePostId === post.id} onOpenChange={open => { if (!deleting) setDeletePostId(open ? post.id : null); }}>
                              <DialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-destructive ml-1"
                                  aria-label="Smazat článek"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-[400px]">
                                <DialogHeader>
                                  <DialogTitle>Smazat článek?</DialogTitle>
                                  <DialogDescription>Opravdu chcete smazat tento článek? Tuto akci nelze vrátit.</DialogDescription>
                                </DialogHeader>
                                <DialogFooter>
                                  <Button variant="outline" disabled={deleting} onClick={() => setDeletePostId(null)}>
                                    Zrušit
                                  </Button>
                                  <Button
                                    variant="destructive"
                                    disabled={deleting}
                                    onClick={() => handleDeletePost(post.id)}
                                  >
                                    Smazat
                                  </Button>
                                </DialogFooter>
                              </DialogContent>
                            </Dialog>

                            {/* Кнопка просмотра поста */}
                            <Button
                              variant="ghost"
                              size="icon"
                              asChild
                              className="ml-1"
                            >
                              <Link to={`/blog/${post.id}`} target="_blank">
                                <ArrowUpRight className="h-4 w-4" />
                                <span className="sr-only">Zobrazit</span>
                              </Link>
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
        </TabsContent>

        <TabsContent value="statistics" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Celkem článků</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{blogStats.totalPosts}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {blogStats.publishedPosts} zveřejněných, {blogStats.draftPosts} konceptů
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Zobrazení</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{blogStats.totalViews}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {blogStats.totalPosts > 0 ? Math.round(blogStats.totalViews / blogStats.totalPosts) : 0} v průměru na článek
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Komentáře</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{blogStats.totalComments}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  <Link to="/admin/blog/comments" className="text-primary flex items-center">
                    Správa komentářů
                    <ArrowUpRight className="h-3 w-3 ml-1" />
                  </Link>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Oblíbené štítky</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {blogStats.popularTags.map(({ tag, count }) => (
                    <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                      {tag}
                      <span className="text-xs bg-primary/10 px-1 rounded-sm">{count}</span>
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Nejnovější články</CardTitle>
              <CardDescription>Přehled posledních 5 zveřejněných článků</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Název</TableHead>
                    <TableHead>Datum zveřejnění</TableHead>
                    <TableHead>Zobrazení</TableHead>
                    <TableHead>Komentáře</TableHead>
                    <TableHead>Akce</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {posts
                    ?.filter(post => post.published)
                    .sort((a, b) => (b.publishedAt?.getTime() || 0) - (a.publishedAt?.getTime() || 0))
                    .slice(0, 5)
                    .map(post => (
                      <TableRow key={post.id}>
                        <TableCell className="font-medium">{truncateText(post.title, 40)}</TableCell>
                        <TableCell>{formatDate(post.publishedAt)}</TableCell>
                        <TableCell>{post.viewCount || 0}</TableCell>
                        <TableCell>{post.commentCount || 0}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" asChild>
                            <Link to={`/blog/${post.id}`} target="_blank" className="flex items-center">
                              <FileText className="h-4 w-4 mr-1" />
                              Zobrazit
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  }
                  {posts?.filter(post => post.published).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-4">
                        Žádné zveřejněné články
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </AdminLayout>
  );
};

export default BlogPosts;