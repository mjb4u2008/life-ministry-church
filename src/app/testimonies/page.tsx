import { redirect } from "next/navigation";

export default function TestimoniesPage() {
  redirect("/community?tab=testimonies");
}
