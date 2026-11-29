// src/components/admin/Users.tsx
import { FC, useState, useEffect } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Search,
  Filter,
  Users as UsersIcon,
  Mail,
  Shield,
  ShieldAlert,
  Loader2,
  RefreshCw
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import {
  User,
  getAllUsers,
  updateUserRole,
  updateUserStatus,
  deleteUser
} from "@/firebase/services/userService";

// Форматирование даты
const formatDate = (date: Date | undefined) => {
  if (!date) return "-";
  return new Intl.DateTimeFormat("cs-CZ", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(date);
};

const Users: FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "blocked">("all");

  // Загрузка пользователей
  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await getAllUsers();
      setUsers(data);
    } catch (error) {
      console.error("Error loading users:", error);
      toast.error("Nepodařilo se načíst uživatele");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  // Фильтрация пользователей
  const filteredUsers = users.filter(user => {
    // Фильтр по поиску
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      if (!user.displayName.toLowerCase().includes(searchLower) &&
        !user.email.toLowerCase().includes(searchLower)) {
        return false;
      }
    }

    // Filtr podle stavu
    if (filterStatus !== "all" && user.status !== filterStatus) {
      return false;
    }

    return true;
  });

  // Изменение статуса админа
  const handleToggleAdminStatus = async (user: User) => {
    if (user.id === currentUser?.id) {
      toast.error('Nelze provést u vlastního účtu');
      return;
    }
    try {
      await updateUserRole(user.id, !user.isAdmin);
      toast.success(
        user.isAdmin
          ? `${user.displayName} již není administrátor`
          : `${user.displayName} je nyní administrátor`
      );
      loadUsers();
    } catch (error) {
      console.error("Error toggling admin status:", error);
      toast.error("Nepodařilo se změnit roli uživatele");
    }
  };

  // Изменение статуса блокировки
  const handleToggleBlockStatus = async (user: User) => {
    if (user.id === currentUser?.id) {
      toast.error('Nelze provést u vlastního účtu');
      return;
    }
    try {
      const newStatus = user.status === "active" ? "blocked" : "active";
      await updateUserStatus(user.id, newStatus);
      toast.success(
        newStatus === "blocked"
          ? `${user.displayName} byl zablokován`
          : `${user.displayName} byl odblokován`
      );
      loadUsers();
    } catch (error) {
      console.error("Error toggling block status:", error);
      toast.error("Nepodařilo se změnit stav uživatele");
    }
  };

  // Удаление пользователя
  const handleDeleteUser = async (user: User) => {
    if (user.id === currentUser?.id) {
      toast.error('Nelze provést u vlastního účtu');
      return;
    }
    if (!confirm(`Opravdu chcete smazat uživatele "${user.displayName}"?`)) {
      return;
    }

    try {
      await deleteUser(user.id);
      toast.success(`Uživatel ${user.displayName} byl smazán`);
      loadUsers();
    } catch (error) {
      console.error("Error deleting user:", error);
      toast.error("Nepodařilo se smazat uživatele");
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Uživatelé</h2>
            <p className="text-muted-foreground">
              Správa uživatelů a jejich oprávnění ({users.length} celkem)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Hledat podle jména nebo e-mailu..."
                className="pl-8 w-full md:w-[300px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon">
                  <Filter className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Filtr podle stavu</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setFilterStatus("all")}>
                  Všichni uživatelé
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterStatus("active")}>
                  Pouze aktivní
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterStatus("blocked")}>
                  Pouze blokovaní
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" size="icon" onClick={loadUsers} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader className="p-4">
            <CardTitle className="text-base">
              Seznam uživatelů
              {filterStatus !== "all" && (
                <Badge variant="secondary" className="ml-2">
                  {filterStatus === "active" ? "Aktivní" : "Blokovaní"}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <UsersIcon className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">Nebyli nalezeni žádní uživatelé</h3>
                <p className="text-muted-foreground mt-1">
                  {searchTerm || filterStatus !== "all"
                    ? "Zkuste změnit hledání nebo filtr"
                    : "Zatím nejsou registrováni žádní uživatelé"}
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Uživatel</TableHead>
                    <TableHead className="hidden md:table-cell">Datum registrace</TableHead>
                    <TableHead className="hidden md:table-cell">Poslední přihlášení</TableHead>
                    <TableHead>Stav</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="text-right">Akce</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full overflow-hidden">
                            {user.photoURL ? (
                              <img src={user.photoURL} alt={user.displayName} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full bg-primary/10 flex items-center justify-center">
                                <UsersIcon className="h-4 w-4 text-primary" />
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="font-medium">{user.displayName}</div>
                            <div className="text-sm text-muted-foreground flex items-center">
                              <Mail className="h-3 w-3 mr-1" />
                              {user.email}
                            </div>
                            {(user.phoneNumber || user.phone) && (
                              <div className="text-sm text-muted-foreground">{user.phoneNumber || user.phone}</div>
                            )}
                            {user.address && (
                              <div className="text-sm text-muted-foreground">{user.address}</div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{formatDate(user.createdAt)}</TableCell>
                      <TableCell className="hidden md:table-cell">{formatDate(user.lastLogin)}</TableCell>
                      <TableCell>
                        {user.status === "active" ? (
                          <Badge variant="outline" className="bg-green-50 text-green-600 border-green-200">Aktivní</Badge>
                        ) : (
                          <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200">Blokovaný</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {user.isAdmin ? (
                          <Badge variant="outline" className="bg-purple-50 text-purple-600 border-purple-200">
                            <ShieldAlert className="h-3 w-3 mr-1" />
                            Administrátor
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-blue-50 text-blue-600 border-blue-200">
                            <Shield className="h-3 w-3 mr-1" />
                            Uživatel
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">Akce</Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Správa uživatele</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={user.id === currentUser?.id}
                              title={user.id === currentUser?.id ? 'Nelze provést u vlastního účtu' : undefined}
                              onClick={() => handleToggleAdminStatus(user)}>
                              {user.isAdmin ? "Odebrat práva administrátora" : "Nastavit jako administrátora"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={user.id === currentUser?.id}
                              title={user.id === currentUser?.id ? 'Nelze provést u vlastního účtu' : undefined}
                              onClick={() => handleToggleBlockStatus(user)}>
                              {user.status === "active" ? "Zablokovat" : "Odblokovat"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-red-600"
                              disabled={user.id === currentUser?.id}
                              title={user.id === currentUser?.id ? 'Nelze provést u vlastního účtu' : undefined}
                              onClick={() => handleDeleteUser(user)}
                            >
                              Smazat uživatele
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default Users;
