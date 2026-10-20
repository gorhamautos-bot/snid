import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Staff-only registry: every page under this layout requires a signed-in,
// approved staff account. The database enforces the same rule server-side.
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
    return { userId: user.id, isAdmin };
  },
  component: () => <Outlet />,
});
