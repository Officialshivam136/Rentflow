import { redirect } from "next/navigation";

export default function LandlordEntryPage() {
  redirect("/api/auth/auto?role=landlord");
}
