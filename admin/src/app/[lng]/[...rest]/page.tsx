import { notFound } from "next/navigation";

/** Any unknown address under a language shows the not-found page in that language. */
export default function UnknownPage() {
  notFound();
}
