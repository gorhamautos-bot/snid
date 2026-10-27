import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Staff-only registry: every page under this layout requires a signed-in,
// approved staff account. The database enforces the same rule server-side.
// Delegated access control: suspended accounts and restricted pages are
// blocked here on every navigation (deny-overrides).
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);
    const list = (roles ?? []).map((r) => r.role);
    const isAdmin = list.includes("admin");
    if (!isAdmin && !list.includes("manager") && !list.includes("supervisor") && !list.includes("user")) {
      throw redirect({ to: "/auth", search: { pending: true } });
    }
    // Administrators are exempt from employee-specific access restrictions.
    if (!isAdmin) {
      const { data: suspended } = await supabase.rpc("is_user_suspended", { _user_id: user.id });
      if (suspended === true) {
        throw redirect({ to: "/auth", search: { suspended: true } });
      }
      const path = location.pathname.replace(/\/$/, "") || "/";
      const { data: pageBlocked } = await supabase.rpc("is_page_restricted", { _user_id: user.id, _path: path });
      if (pageBlocked === true) {
        if (path === "/search") {
          throw redirect({ to: "/auth", search: { restricted: true } });
        }
        throw redirect({ to: "/search", search: { scope: "all", q: "", restricted: true } });
      }
    }
    return { userId: user.id, isAdmin };
  },
  component: () => <Outlet />,
});
