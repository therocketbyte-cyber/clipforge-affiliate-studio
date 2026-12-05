import { redirect } from "next/navigation";

// The root route opens the focused Malaysia affiliate workflow in this fork.
export default function HomePage() {
  redirect("/affiliate-studio");
}
