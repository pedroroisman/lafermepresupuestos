import { redirect } from "next/navigation";
import { getUser } from "@/lib/session";

// El sitio público con precios llega en la etapa de lanzamiento.
export default async function Home() {
  redirect((await getUser()) ? "/hoy" : "/login");
}
