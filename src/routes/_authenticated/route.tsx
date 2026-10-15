import { createFileRoute, Outlet } from "@tanstack/react-router";

// Open access: no sign-in required.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: () => ({ userId: "", isAdmin: false }),
  component: () => <Outlet />,
});
