import { useFulfillment } from '@/context/FulfillmentContext';
import { useSiteTheme } from '@/context/SiteThemeContext';
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, ShoppingCart, User, Search, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle
} from "@/components/ui/navigation-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import Logo from "./Logo";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { CartDrawer } from "@/components/CartDrawer";

const Header = () => {
  const previewMenu = useSiteTheme().previewDisplay?.menu;
  const isHome = useLocation().pathname === '/';
  const { label: fulfillmentLabel } = useFulfillment();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { user, logout } = useAuth();
  const { getItemsCount } = useCart();
  const navigate = useNavigate();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/catalog?q=${encodeURIComponent(q)}`);
    setIsSearchOpen(false);
  };

  // Количество товаров в корзине
  const itemsCount = getItemsCount();

  // Обработчик выхода из системы
  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  return (
    <header className="shop-header bg-background/80 backdrop-blur-md border-b border-border sticky top-0 z-40 transition-all duration-300">
      <div className="container-custom py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Logo className="shop-brand" />

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6">
            <NavigationMenu value={previewMenu && (previewMenu === 'desktop' ? 'catalog' : '')}>
              <NavigationMenuList>
                <NavigationMenuItem>
                  <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
                    <Link to="/" aria-current={isHome ? 'page' : undefined}>Domů</Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>

                <NavigationMenuItem value="catalog">
                  <NavigationMenuTrigger>Katalog</NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <ul className="grid w-[400px] gap-3 p-4 md:w-[500px] md:grid-cols-2 lg:w-[600px]">
                      <li>
                        <NavigationMenuLink asChild className="block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground">
                          <Link to="/catalog/bouquets">
                            <div className="text-sm font-medium leading-none">Kytice</div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                              Krásné kytice pro každou příležitost
                            </p>
                          </Link>
                        </NavigationMenuLink>
                      </li>
                      <li>
                        <NavigationMenuLink asChild className="block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground">
                          <Link to="/catalog/wedding">
                            <div className="text-sm font-medium leading-none">Svatební květiny</div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                              Svatební kytice a dekorace
                            </p>
                          </Link>
                        </NavigationMenuLink>
                      </li>
                      <li>
                        <NavigationMenuLink asChild className="block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground">
                          <Link to="/catalog/plants">
                            <div className="text-sm font-medium leading-none">Pokojové rostliny</div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                              Zelené rostliny pro váš domov
                            </p>
                          </Link>
                        </NavigationMenuLink>
                      </li>
                      <li>
                        <NavigationMenuLink asChild className="block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground">
                          <Link to="/catalog/gifts">
                            <div className="text-sm font-medium leading-none">Dárky</div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                              Dárkové předměty a doplňky
                            </p>
                          </Link>
                        </NavigationMenuLink>
                      </li>
                    </ul>
                  </NavigationMenuContent>
                </NavigationMenuItem>

                <NavigationMenuItem>
                  <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
                    <Link to="/custom-bouquet">Vlastní kytice</Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>

                <NavigationMenuItem>
                  <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
                    <Link to="/delivery">{fulfillmentLabel}</Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>

                <NavigationMenuItem>
                  <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
                    <Link to="/blog">Blog</Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>

                <NavigationMenuItem>
                  <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
                    <Link to="/contact">Kontakt</Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
          </div>

          {/* Action Buttons */}
          <div className="shop-actions flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              aria-label="Hledat"
            >
              <Search aria-hidden="true" className="h-5 w-5" />
            </Button>

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Můj účet">
                    <User aria-hidden="true" className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>
                    <div className="flex flex-col">
                      <span>Můj účet</span>
                      <span className="text-xs text-muted-foreground">{user.email}</span>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/account">Osobní profil</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/account?tab=orders">Moje objednávky</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/account?tab=bouquets">Moje kytice</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={handleLogout}
                  >
                    <LogOut aria-hidden="true" className="mr-2 h-4 w-4" />
                    <span>Odhlásit se</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild variant="ghost" size="icon" aria-label="Můj účet">
                <Link to="/login">
                  <User aria-hidden="true" className="h-5 w-5" />
                </Link>
              </Button>
            )}

            <CartDrawer open={isCartOpen} onOpenChange={setIsCartOpen}>
              <Button variant="ghost" size="icon" className="relative" aria-label="Košík">
                <ShoppingCart aria-hidden="true" className="h-5 w-5" />
                {itemsCount > 0 && (
                  <Badge className="shop-count absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs">
                    {itemsCount}
                  </Badge>
                )}
              </Button>
            </CartDrawer>

            {/* Mobile Menu Trigger */}
            <Sheet open={previewMenu ? previewMenu === 'mobile' : isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="Otevřít menu">
                  <Menu aria-hidden="true" className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              {/* В предпросмотре оставляем портал внутри inert-корня, включая ссылки и корзину. */}
              <SheetContent side="right" className="shop-mobile-menu" aria-describedby={undefined}
                portalContainer={previewMenu ? document.getElementById('root') : undefined}
                onCloseAutoFocus={(event) => {
                if (isCartOpen) event.preventDefault();
              }}>
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <div className="flex flex-col h-full">
                  <div className="flex items-center justify-between mb-6">
                    <Logo showText={false} size="sm" className="shop-brand" />
                  </div>

                  {/* User info in mobile menu */}
                  {user && (
                    <div className="mb-6 p-4 bg-muted rounded-lg">
                      <div className="flex items-center">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mr-3">
                          <User aria-hidden="true" className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{user.displayName || 'Uživatel'}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <nav className="flex flex-col gap-4">
                    <Link
                      to="/"
                      aria-current={isHome ? 'page' : undefined}
                      className="text-lg font-medium py-2 border-b border-border"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      Domů
                    </Link>
                    <Link
                      to="/catalog"
                      className="text-lg font-medium py-2 border-b border-border"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      Katalog
                    </Link>
                    <Link
                      to="/custom-bouquet"
                      className="text-lg font-medium py-2 border-b border-border"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      Vlastní kytice
                    </Link>
                    <Link
                      to="/delivery"
                      className="text-lg font-medium py-2 border-b border-border"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      {fulfillmentLabel}
                    </Link>
                    <Link
                      to="/blog"
                      className="text-lg font-medium py-2 border-b border-border"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      Blog
                    </Link>
                    <Link
                      to="/contact"
                      className="text-lg font-medium py-2 border-b border-border"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      Kontakt
                    </Link>
                  </nav>

                  <div className="mt-auto flex flex-col gap-4">
                    {user ? (
                      <>
                        <Button asChild variant="outline" className="w-full">
                          <Link
                            to="/account"
                            onClick={() => setIsMobileMenuOpen(false)}
                          >
                            <User aria-hidden="true" className="mr-2 h-4 w-4" />
                            Můj účet
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          className="w-full"
                          onClick={() => {
                            handleLogout();
                            setIsMobileMenuOpen(false);
                          }}
                        >
                          <LogOut aria-hidden="true" className="mr-2 h-4 w-4" />
                          Odhlásit se
                        </Button>
                      </>
                    ) : (
                      <Button asChild variant="outline" className="w-full">
                        <Link
                          to="/login"
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          <User aria-hidden="true" className="mr-2 h-4 w-4" />
                          Přihlásit se
                        </Link>
                      </Button>
                    )}
                    <Button className="w-full" onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsCartOpen(true);
                    }}>
                        <ShoppingCart aria-hidden="true" className="mr-2 h-4 w-4" />
                        Košík
                        {itemsCount > 0 && (
                          <Badge className="ml-2 bg-secondary text-secondary-foreground hover:bg-secondary/80">{itemsCount}</Badge>
                        )}
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Search Bar */}
        {isSearchOpen && (
          <form onSubmit={handleSearchSubmit} className="mt-4 animate-fade-in">
            <div className="relative">
              <Search aria-hidden="true" className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Hledat produkty" placeholder="Hledat produkty..."
                className="pl-10 pr-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Zavřít vyhledávání" className="absolute right-1 top-1/2 transform -translate-y-1/2"
                onClick={() => {
                  setSearchQuery("");
                  setIsSearchOpen(false);
                }}
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          </form>
        )}
      </div>
    </header>
  );
};

export default Header;
