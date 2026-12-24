import type { Metadata } from "next";
import { sharePreview } from "@/lib/share-preview";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const preview = await sharePreview(id);
  if (!preview) return {};
  return {
    title: preview.title,
    description: preview.description,
    openGraph: { title: preview.title, description: preview.description },
  };
}

export default function TripLayout({ children }: { children: React.ReactNode }) {
  return children;
}
