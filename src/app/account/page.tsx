import Account from "@/components/Account";
import { SiteHeader } from "@/components/SiteChrome";

export const metadata = { title: "Миний профайл — UColor" };

export default function AccountPage() {
  return (
    <>
      <SiteHeader />
      <main className="min-h-dvh px-4 pb-16 pt-8 sm:px-6">
        <Account />
      </main>
    </>
  );
}
