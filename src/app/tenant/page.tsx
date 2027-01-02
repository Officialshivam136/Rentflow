import { redirect } from "next/navigation";

export default function TenantEntryPage() {
  redirect("/api/auth/auto?role=tenant");
}
