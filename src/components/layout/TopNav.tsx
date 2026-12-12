import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, LogOut, Settings, User, Calendar as CalendarIcon } from "lucide-react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { AuthUser } from "@/lib/auth";

interface TopNavProps {
  user: AuthUser;
  onLogout: () => void;
  unreadNotifications?: number;
}

export function TopNav({ user, onLogout, unreadNotifications = 0 }: TopNavProps) {
  const routerState = useRouterState();
  const pathSegments = routerState.location.pathname.split("/").filter(Boolean);
  const formattedToday = format(new Date(), "EEE, dd MMM yyyy");

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-md sm:px-6 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="flex items-center gap-3 sm:gap-4">
        <SidebarTrigger className="h-9 w-9 rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900" />
        <div className="h-4 w-px bg-slate-200 hidden sm:block" />

        {/* Dynamic Breadcrumbs */}
        <Breadcrumb className="hidden sm:block">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link
                  to="/dashboard"
                  className="text-xs font-medium text-slate-500 hover:text-blue-600 transition-colors"
                >
                  Dashboard
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            {pathSegments.map((segment, idx) => {
              const isLast = idx === pathSegments.length - 1;
              const href = "/" + pathSegments.slice(0, idx + 1).join("/");
              const formattedName = segment
                .replace(/-/g, " ")
                .replace(/\b\w/g, (c) => c.toUpperCase());

              if (segment === "dashboard") return null;

              return (
                <div key={href} className="flex items-center gap-1.5">
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    {isLast ? (
                      <BreadcrumbPage className="text-xs font-semibold text-slate-800">
                        {formattedName}
                      </BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link
                          to={href}
                          className="text-xs font-medium text-slate-500 hover:text-blue-600 transition-colors"
                        >
                          {formattedName}
                        </Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </div>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-3">
        {/* Live Date Chip */}
        <div className="hidden lg:flex items-center gap-1.5 rounded-full bg-slate-100/80 border border-slate-200/60 px-3 py-1 text-xs font-medium text-slate-600">
          <CalendarIcon className="h-3.5 w-3.5 text-blue-600" />
          <span>{formattedToday}</span>
        </div>

        {/* Role badge */}
        <div className="hidden sm:flex items-center">
          <StatusBadge status={user.role} variant="info" className="text-xs py-0.5" />
        </div>

        {/* Notifications Icon with animated ping badge */}
        <Link
          to="/notifications"
          className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 shadow-2xs transition-all hover:bg-slate-50 hover:text-blue-600 hover:border-blue-200"
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadNotifications > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-rose-500 to-red-600 px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
              {unreadNotifications > 99 ? "99+" : unreadNotifications}
            </span>
          )}
        </Link>

        {/* User Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-xl p-1 transition-all hover:bg-slate-100/80 focus:outline-hidden">
            <Avatar className="h-8 w-8 border border-slate-200 shadow-xs">
              {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.fullName} />}
              <AvatarFallback className="bg-gradient-to-br from-blue-600 to-indigo-700 text-xs font-bold text-white">
                {getInitials(user.fullName)}
              </AvatarFallback>
            </Avatar>
            <div className="hidden text-left sm:block">
              <p className="text-xs font-semibold text-slate-800 leading-tight">
                {user.fullName}
              </p>
              <p className="text-[10px] capitalize text-slate-500">{user.role}</p>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-xl border border-slate-200/80 p-1.5 shadow-lg">
            <DropdownMenuLabel className="px-2 py-1.5">
              <p className="text-xs font-semibold text-slate-900">{user.fullName}</p>
              <p className="text-[11px] text-slate-500 font-normal truncate">{user.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="my-1 bg-slate-100" />
            <DropdownMenuItem asChild>
              <Link
                to="/profile"
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <User className="h-3.5 w-3.5 text-blue-600" />
                <span>My Profile</span>
              </Link>
            </DropdownMenuItem>
            {user.role === "superadmin" && (
              <DropdownMenuItem asChild>
                <Link
                  to="/settings"
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5 text-indigo-600" />
                  <span>System Settings</span>
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator className="my-1 bg-slate-100" />
            <DropdownMenuItem
              onClick={onLogout}
              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-rose-600 hover:bg-rose-50 cursor-pointer focus:text-rose-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log Out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
