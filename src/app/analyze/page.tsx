import App from "@/components/App";
import { SiteHeader } from "@/components/SiteChrome";

export const metadata = { title: "Өнгөө тодорхойлох — UColor" };

export default function AnalyzePage() {
  return (
    <>
      <link rel="preload" href="/models/face_landmarker.task" as="fetch" crossOrigin="anonymous" />
      <SiteHeader cta={false} />
      <main className="min-h-dvh px-4 pb-16 pt-8 sm:px-6">
        <App />
      </main>
    </>
  );
}
