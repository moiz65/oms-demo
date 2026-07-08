import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  ShoppingCart,
  Users,
  Package,
  ShoppingBag,
  BarChart3,
  Megaphone,
  Settings,
  ChevronRight,
  UtensilsCrossed,
} from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'

const navItems = [
  { title: 'Dashboard', icon: LayoutDashboard, href: '/' },
  {
    title: 'Orders',
    icon: ShoppingCart,
    children: [
      { title: 'Upcoming Orders', href: '/orders/upcoming' },
      { title: 'Rejected Orders', href: '/orders/rejected' },
    ],
  },
  { title: 'Customers', icon: Users, href: '/customers' },
  {
    title: 'Products',
    icon: Package,
    children: [
      { title: 'All Products', href: '/products' },
      { title: 'Categories', href: '/products/categories' },
      { title: 'Brands/Collections', href: '/products/brands' },
      { title: 'Product Reviews', href: '/products/reviews' },
    ],
  },
  { title: 'Abandoned Carts', icon: ShoppingBag, href: '/abandoned-carts' },
  { title: 'Reports', icon: BarChart3, href: '/reports' },
  {
    title: 'Marketing & Promotions',
    icon: Megaphone,
    children: [
      { title: 'Coupons', href: '/marketing/coupons' },
      { title: 'Discounts', href: '/marketing/discounts' },
      { title: 'Offers', href: '/marketing/offers' },
    ],
  },
  {
    title: 'Settings',
    icon: Settings,
    children: [
      { title: 'Payment Gateways', href: '/settings/payment' },
      { title: 'Shipping Methods', href: '/settings/shipping' },
      { title: 'Users & Roles', href: '/settings/users' },
    ],
  },
]

function NavItem({ item }) {
  const location = useLocation()
  const isActive = item.href
    ? location.pathname === item.href
    : item.children?.some((c) => location.pathname === c.href)

  if (item.children) {
    return (
      <Collapsible defaultOpen={isActive} className="group/collapsible">
        <SidebarMenuItem>
          <CollapsibleTrigger asChild>
            <SidebarMenuButton tooltip={item.title}>
              <item.icon />
              <span>{item.title}</span>
              <ChevronRight className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-90" />
            </SidebarMenuButton>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <SidebarMenuSub>
              {item.children.map((child) => (
                <SidebarMenuSubItem key={child.href}>
                  <SidebarMenuSubButton asChild isActive={location.pathname === child.href}>
                    <Link to={child.href}>{child.title}</Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              ))}
            </SidebarMenuSub>
          </CollapsibleContent>
        </SidebarMenuItem>
      </Collapsible>
    )
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
        <Link to={item.href}>
          <item.icon />
          <span>{item.title}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link to="/">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <UtensilsCrossed className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Savory Admin</span>
                  <span className="truncate text-xs text-muted-foreground">Restaurant Portal</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <NavItem key={item.title} item={item} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <p className="text-xs text-muted-foreground px-2">Demo data · localStorage</p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
