import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, User, Search, Globe, LogOut, MapPin, BookOpen, Compass, Mountain, Users as UsersIcon } from "lucide-react";
import NotificationBell from "@/components/NotificationBell";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { User as SupabaseUser } from '@supabase/supabase-js';

const SEARCHABLE_ITEMS = [
  { label: "Plan a Trip", href: "/plan", icon: Compass, category: "Pages" },
  { label: "AI Planner", href: "/ai-planner", icon: Compass, category: "Pages" },
  { label: "Destinations", href: "/destinations", icon: MapPin, category: "Pages" },
  { label: "Campendium", href: "/campendium", icon: Mountain, category: "Pages" },
  { label: "Northeast India", href: "/northeast", icon: Mountain, category: "Pages" },
  { label: "Guides", href: "/guides", icon: BookOpen, category: "Pages" },
  { label: "Community", href: "/community", icon: UsersIcon, category: "Pages" },
  { label: "Profile", href: "/profile", icon: User, category: "Pages" },
  // Popular destinations
  { label: "Tawang, Arunachal Pradesh", href: "/destinations?q=tawang", icon: MapPin, category: "Destinations" },
  { label: "Kaziranga, Assam", href: "/destinations?q=kaziranga", icon: MapPin, category: "Destinations" },
  { label: "Shillong, Meghalaya", href: "/destinations?q=shillong", icon: MapPin, category: "Destinations" },
  { label: "Kohima, Nagaland", href: "/destinations?q=kohima", icon: MapPin, category: "Destinations" },
  { label: "Ziro Valley, Arunachal Pradesh", href: "/destinations?q=ziro", icon: MapPin, category: "Destinations" },
  { label: "Cherrapunji, Meghalaya", href: "/destinations?q=cherrapunji", icon: MapPin, category: "Destinations" },
  { label: "Loktak Lake, Manipur", href: "/destinations?q=loktak", icon: MapPin, category: "Destinations" },
  { label: "Mawlynnong, Meghalaya", href: "/destinations?q=mawlynnong", icon: MapPin, category: "Destinations" },
  { label: "Majuli Island, Assam", href: "/destinations?q=majuli", icon: MapPin, category: "Destinations" },
  { label: "Dzukou Valley, Nagaland", href: "/destinations?q=dzukou", icon: MapPin, category: "Destinations" },
  // Quick actions
  { label: "Plan trip to Tawang", href: "/plan?to=Tawang", icon: Compass, category: "Quick Actions" },
  { label: "Plan trip to Shillong", href: "/plan?to=Shillong", icon: Compass, category: "Quick Actions" },
  { label: "Plan trip to Kaziranga", href: "/plan?to=Kaziranga", icon: Compass, category: "Quick Actions" },
];

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Keyboard shortcut: Ctrl/Cmd + K
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
      else setProfile(null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (data) setProfile(data);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({ title: "Logged out", description: "You've been logged out successfully." });
    navigate('/');
  };

  const filteredItems = searchQuery.trim()
    ? SEARCHABLE_ITEMS.filter((item) =>
        item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : SEARCHABLE_ITEMS;

  const groupedItems = filteredItems.reduce<Record<string, typeof SEARCHABLE_ITEMS>>((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
  }, {});

  const handleSelect = useCallback((href: string) => {
    setSearchOpen(false);
    setSearchQuery("");
    navigate(href);
  }, [navigate]);

  const navigation = [
    { name: "Plan Trip", href: "/plan" },
    { name: "Destinations", href: "/destinations" },
    { name: "Campendium", href: "/campendium" },
    { name: "Northeast India", href: "/northeast" },
    { name: "Guides", href: "/guides" },
    { name: "Community", href: "/community" },
  ];

  return (
    <>
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <a href="/" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
              <Globe className="h-8 w-8 text-primary" />
              <span className="text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                TripWeave
              </span>
            </a>

            <nav className="hidden md:flex items-center space-x-8">
              {navigation.map((item) => (
                <a key={item.name} href={item.href}
                  className="text-foreground hover:text-primary transition-colors duration-200 font-medium">
                  {item.name}
                </a>
              ))}
              <a href="/ai-planner"
                className="text-foreground hover:text-primary transition-colors duration-200 font-medium flex items-center">
                AI Planner
              </a>
            </nav>

            <div className="hidden md:flex items-center space-x-4">
              <Button variant="ghost" size="sm" onClick={() => setSearchOpen(true)}>
                <Search className="h-4 w-4 mr-2" />
                Search
                <kbd className="ml-2 pointer-events-none hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
                  ⌘K
                </kbd>
              </Button>

              {user && <NotificationBell />}
              
              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={profile?.avatar_url} alt={profile?.full_name || user.email} />
                        <AvatarFallback>
                          {profile?.full_name?.charAt(0) || user.email?.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end">
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                        <p className="text-sm font-medium leading-none">{profile?.full_name || 'User'}</p>
                        <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate('/profile')}>
                      <User className="mr-2 h-4 w-4" /><span>Profile</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/plan')}>
                      <Globe className="mr-2 h-4 w-4" /><span>My Trips</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout}>
                      <LogOut className="mr-2 h-4 w-4" /><span>Log out</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <>
                  <Button variant="outline" size="sm" asChild>
                    <a href="/auth"><User className="h-4 w-4 mr-2" />Login</a>
                  </Button>
                  <Button size="sm" className="gradient-hero text-white border-0" asChild>
                    <a href="/auth">Sign Up</a>
                  </Button>
                </>
              )}
            </div>

            {/* Mobile: search + menu */}
            <div className="flex md:hidden items-center space-x-2">
              <Button variant="ghost" size="icon" onClick={() => setSearchOpen(true)}>
                <Search className="h-5 w-5" />
              </Button>
              <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="sm"><Menu className="h-6 w-6" /></Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-80">
                  <div className="flex flex-col space-y-6 pt-6">
                    <a href="/" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
                      <Globe className="h-6 w-6 text-primary" />
                      <span className="text-xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                        TripWeave
                      </span>
                    </a>
                    <nav className="flex flex-col space-y-4">
                      {navigation.map((item) => (
                        <a key={item.name} href={item.href}
                          className="text-foreground hover:text-primary transition-colors duration-200 font-medium py-2"
                          onClick={() => setIsMenuOpen(false)}>
                          {item.name}
                        </a>
                      ))}
                    </nav>
                    <div className="flex flex-col space-y-3 pt-6 border-t border-border">
                      {user ? (
                        <>
                          <div className="flex items-center space-x-3 px-2 py-3">
                            <Avatar className="h-10 w-10">
                              <AvatarImage src={profile?.avatar_url} alt={profile?.full_name || user.email} />
                              <AvatarFallback>
                                {profile?.full_name?.charAt(0) || user.email?.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col">
                              <p className="text-sm font-medium">{profile?.full_name || 'User'}</p>
                              <p className="text-xs text-muted-foreground">{user.email}</p>
                            </div>
                          </div>
                          <Button variant="outline" className="w-full" onClick={() => { navigate('/profile'); setIsMenuOpen(false); }}>
                            <User className="h-4 w-4 mr-2" />Profile
                          </Button>
                          <Button variant="outline" className="w-full" onClick={handleLogout}>
                            <LogOut className="h-4 w-4 mr-2" />Logout
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button variant="outline" className="w-full" asChild>
                            <a href="/auth"><User className="h-4 w-4 mr-2" />Login</a>
                          </Button>
                          <Button className="w-full gradient-hero text-white border-0" asChild>
                            <a href="/auth">Sign Up</a>
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>

      {/* Search Dialog */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="sm:max-w-[520px] p-0 gap-0 overflow-hidden">
          <div className="flex items-center border-b border-border px-4">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              placeholder="Search destinations, pages, actions…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 h-12 text-sm"
              autoFocus
            />
          </div>
          <div className="max-h-[360px] overflow-y-auto p-2">
            {Object.keys(groupedItems).length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No results found for "{searchQuery}"
              </div>
            ) : (
              Object.entries(groupedItems).map(([category, items]) => (
                <div key={category} className="mb-2">
                  <p className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {category}
                  </p>
                  {items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.href + item.label}
                        onClick={() => handleSelect(item.href)}
                        className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
                      >
                        <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default Header;