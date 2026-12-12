import { Link, useRouterState } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { motion } from "framer-motion";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { NAV_ITEMS, type AppRole } from "@/lib/constants";
import type { AuthUser } from "@/lib/auth";

interface AppSidebarProps {
  role: AppRole;
  user: AuthUser;
  onLogout: () => void;
}

export function AppSidebar({ role, user, onLogout }: AppSidebarProps) {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

  const navItems = NAV_ITEMS[role] || [];

  // Group items
  const grouped = navItems.reduce<Record<string, typeof navItems>>((acc, item) => {
    const group = item.group || "General";
    if (!acc[group]) acc[group] = [];
    acc[group].push(item);
    return acc;
  }, {});

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-slate-800/80 sidebar-gradient-bg text-slate-200 shadow-xl"
    >
      {/* Brand Header */}
      <SidebarHeader className="border-b border-white/10 px-4 py-4">
        <Link to="/dashboard" className="flex items-center gap-3 group">
          <motion.div
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-md shadow-slate-950/40"
          >
            <img
              src="/logo-icon.png"
              alt="Tech Refresh Solution"
              className="h-full w-full object-contain"
            />
          </motion.div>
          {!isCollapsed && (
            <div className="flex flex-col overflow-hidden text-left leading-tight">
              <span className="font-serif font-bold text-sm tracking-wider text-white group-hover:text-blue-200 transition-colors">
                TECH REFRESH
              </span>
              <span className="text-[10px] font-semibold tracking-widest text-amber-400 uppercase">
                Solution
              </span>
            </div>
          )}
        </Link>
      </SidebarHeader>

      {/* Navigation Content */}
      <SidebarContent className="px-2.5 py-3 scrollbar-thin">
        {Object.entries(grouped).map(([groupName, items]) => (
          <SidebarGroup key={groupName} className="py-1">
            {!isCollapsed && (
              <SidebarGroupLabel className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {groupName}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/dashboard"
                      ? currentPath === "/dashboard"
                      : currentPath === item.href || currentPath.startsWith(item.href + "/");

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={isCollapsed ? item.label : undefined}
                        className={`group relative w-full rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                          isActive
                            ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25"
                            : "text-slate-300 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <Link to={item.href} preload="intent" className="flex items-center gap-3">
                          <Icon
                            className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                              isActive ? "text-white" : "text-slate-400 group-hover:text-white"
                            }`}
                          />
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                          {isActive && !isCollapsed && (
                            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white shadow-xs" />
                          )}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      {/* User Footer */}
      <SidebarFooter className="border-t border-white/10 p-3 bg-black/15">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <Avatar className="h-9 w-9 rounded-full border border-white/20 shadow-xs">
              {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.fullName} />}
              <AvatarFallback className="bg-gradient-to-br from-blue-600 to-indigo-700 text-xs font-bold text-white">
                {getInitials(user.fullName)}
              </AvatarFallback>
            </Avatar>
            {!isCollapsed && (
              <div className="flex flex-col truncate text-left">
                <span className="truncate text-xs font-semibold text-white">
                  {user.fullName}
                </span>
                <span className="text-[10px] capitalize font-medium text-blue-300">
                  {user.role}
                </span>
              </div>
            )}
          </div>
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            onClick={onLogout}
            title="Log out"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-500/20 hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
          </motion.button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
