export function isTicketCourtPage(pathname: string) {
  return pathname === "/court-dashboard" || pathname === "/fines-collection";
}