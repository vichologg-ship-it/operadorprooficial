import { redirect } from "next/navigation";

// El proxy redirige "/" según sesión; esto es solo un respaldo.
export default function Home() {
  redirect("/dashboard");
}
