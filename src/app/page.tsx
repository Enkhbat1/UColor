import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import ShareRedirect from "@/components/ShareRedirect";
import LandingScene from "@/components/LandingScene";
import { SEASONS, SeasonId } from "@/lib/palettes";
import { Mascot, MascotSay } from "@/components/Mascot";
import { BOOK_LIST_PRICE, BOOK_PRICE, mnt, onSale, paymentsEnabled } from "@/lib/business";

const FAMILIES: { name: string; note: string; ids: SeasonId[] }[] = [
  { name: "Хавар", note: "Дулаан · тод · гэрэлтэй", ids: ["light-spring", "true-spring", "bright-spring"] },
  { name: "Зун", note: "Сэрүүн · зөөлөн · цайвар", ids: ["light-summer", "true-summer", "soft-summer"] },
  { name: "Намар", note: "Дулаан · зөөлөн · гүн", ids: ["soft-autumn", "true-autumn", "deep-autumn"] },
  { name: "Өвөл", note: "Сэрүүн · тод · гүн", ids: ["deep-winter", "true-winter", "bright-winter"] },
];

export default function Landing() {
  return (
    <>
      <ShareRedirect />
      <LandingScene />
      {/* Warm the face model cache while people read, so analysis starts instantly. */}
      <link rel="prefetch" href="/models/face_landmarker.task" as="fetch" crossOrigin="anonymous" />
      <SiteHeader />
      <main>
        <Hero />
        <What />
        <How />
        <Features />
        <Seasons />
        <Privacy />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}

/* ---------------------------------------------------------------- */

function Hero() {
  return (
    <section className="relative">
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-24 pt-14 sm:px-6 md:grid-cols-[1.1fr_1fr] md:pb-40 md:pt-20">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-[var(--brand)] ring-1 ring-[var(--rose)]">
            Хувийн өнгөний шинжилгээ
          </p>
          <h1 className="font-display mt-5 text-[2.6rem] font-semibold leading-[1.1] tracking-tight sm:text-6xl">
            Танд төгс <span className="italic text-[var(--brand)]">зохицох</span> өнгийг олоорой
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-neutral-600">
            UColor таны арьс, нүд, үсний өнгөнд тулгуурлан хувийн өнгөний төрлийг тань тодорхойлж, хувцас, нүүр будалт,
            гоёл чимэглэлд тань хамгийн их зохицох өнгийг санал болгоно.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/analyze" className="rounded-full bg-[var(--brand)] px-7 py-3.5 font-semibold text-white shadow-sm shadow-[var(--brand)]/20 transition hover:bg-[var(--brand-dark)]">
              Өнгөө тодорхойлох
            </Link>
            <a href="#how" className="rounded-full bg-white px-7 py-3.5 font-semibold ring-1 ring-neutral-300 transition hover:ring-neutral-400">
              Дэлгэрэнгүй
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-neutral-600">
            {["Бүртгэл шаардлагагүй", "Зураг серверт илгээгдэхгүй", "~2 минут"].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><Check /> {t}</li>
            ))}
          </ul>
        </div>
        <HeroVisual />
      </div>
    </section>
  );
}

/** A miniature of the real result screen, built from the actual Soft Summer palette. */
function HeroVisual() {
  const s = SEASONS["soft-summer"];
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden>
      <div className="rotate-[-3deg] rounded-[2rem] bg-white p-4 shadow-xl shadow-[var(--brand)]/10 ring-1 ring-neutral-200">
        <div className="grid grid-cols-2 gap-3">
          <Silhouette drape={s.accents[0]} label="✓ Тохирох" good />
          <Silhouette drape="#FF8C00" label="✕ Зайлсхийх" />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[var(--brand)]">Зун · таны өнгөний төрөл</p>
        <p className="font-display text-3xl font-semibold">{s.name}</p>
        <div className="mt-3 grid grid-cols-6 gap-1.5">
          {[...s.neutrals.slice(0, 3), ...s.accents.slice(0, 9)].map((c) => (
            <span key={c} className="aspect-square rounded-lg ring-1 ring-black/5" style={{ background: c }} />
          ))}
        </div>
      </div>
      <Mascot pose="search" scarf={s.accents[0]} eager className="absolute -bottom-12 -left-2 z-10 h-36 drop-shadow-md sm:-left-20 sm:h-52" />
      <div className="absolute -bottom-6 right-2 rotate-[-3deg] rounded-2xl bg-white px-4 py-3 shadow-lg ring-1 ring-neutral-200 sm:-right-6">
        <p className="text-[11px] text-neutral-500">Суурь өнгө</p>
        <p className="flex items-center gap-2 font-semibold"><span className="h-4 w-4 rounded-full bg-[#D9AE98]" /> Сэрүүн · Цайвар</p>
      </div>
      <div className="absolute -right-2 -top-5 rotate-[6deg] rounded-2xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white shadow-lg sm:-right-8">
        Итгэлцэл 87%
      </div>
    </div>
  );
}

/**
 * Illustrated portrait. The same face reacts to the drape the way a real one does:
 * a flattering color brings out a fresh, rosy glow; a clashing one makes skin look
 * sallow, with shadows under the eyes and paler lips.
 */
function Silhouette({ drape, label, good }: { drape: string; label: string; good?: boolean }) {
  const skin = good ? "#EECAB4" : "#D8C2A0";
  const shade = good ? "#DEAE96" : "#BCA382";
  const lips = good ? "#C9707C" : "#B3928A";
  const hair = "#5A4034";
  const id = good ? "g" : "b";
  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-[var(--petal)]">
      <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id={`glow-${id}`} cx="0.5" cy="0.45" r="0.55">
            <stop offset="0" stopColor="#fff" stopOpacity={good ? 0.35 : 0} />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* back hair */}
        <path d="M70 160 C60 70 110 52 150 52 C190 52 240 70 230 160 C236 220 228 266 214 290 L86 290 C72 266 64 220 70 160Z" fill={hair} />
        {/* neck */}
        <path d="M128 222 L172 222 L177 296 L123 296Z" fill={shade} />
        {/* ears */}
        <ellipse cx="93" cy="166" rx="9" ry="15" fill={shade} />
        <ellipse cx="207" cy="166" rx="9" ry="15" fill={shade} />
        {/* face */}
        <path d="M93 148 C93 102 118 92 150 92 C182 92 207 102 207 148 C207 200 186 240 150 244 C114 240 93 200 93 148Z" fill={skin} />
        <path d="M93 148 C93 102 118 92 150 92 C182 92 207 102 207 148 C207 200 186 240 150 244 C114 240 93 200 93 148Z" fill={`url(#glow-${id})`} />
        {/* cheeks / under-eye */}
        {good ? (
          <g fill="#E88A9A" opacity="0.4">
            <ellipse cx="116" cy="192" rx="15" ry="8" />
            <ellipse cx="184" cy="192" rx="15" ry="8" />
          </g>
        ) : (
          <g fill="#6E6078" opacity="0.28">
            <ellipse cx="124" cy="171" rx="13" ry="5" />
            <ellipse cx="176" cy="171" rx="13" ry="5" />
          </g>
        )}
        {/* brows, eyes, nose, lips */}
        <g fill="none" stroke={hair} strokeWidth="4" strokeLinecap="round">
          <path d="M111 141 Q124 133 137 139" />
          <path d="M163 139 Q176 133 189 141" />
        </g>
        <ellipse cx="124" cy="159" rx="7" ry="5.5" fill="#3B2A24" />
        <ellipse cx="176" cy="159" rx="7" ry="5.5" fill="#3B2A24" />
        {good && (
          <g fill="#fff">
            <circle cx="126.5" cy="157" r="1.8" />
            <circle cx="178.5" cy="157" r="1.8" />
          </g>
        )}
        <path d="M150 168 Q145 186 153 190" fill="none" stroke={shade} strokeWidth="3" strokeLinecap="round" />
        <path d="M135 210 Q150 201 165 210 Q150 222 135 210Z" fill={lips} />
        {/* side-swept bangs */}
        <path d="M89 152 C86 96 120 70 158 72 C198 74 216 108 211 154 C203 122 184 104 160 102 C142 122 114 136 89 152Z" fill={hair} />
        {/* top */}
        <path d="M0 400 L0 330 C30 304 86 290 118 286 C130 308 170 308 182 286 C214 290 270 304 300 330 L300 400Z" fill={drape} />
        <path d="M118 286 C130 308 170 308 182 286 C176 300 164 312 150 312 C136 312 124 300 118 286Z" fill="#000" opacity="0.1" />
        {good && (
          <g fill="#fff">
            <path d="M232 112 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4Z" />
            <path d="M64 216 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3Z" opacity="0.85" />
          </g>
        )}
      </svg>
      <span className={`absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold ${good ? "text-green-700" : "text-red-700"}`}>{label}</span>
    </div>
  );
}

/* ---------------------------------------------------------------- */

function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-[var(--brand)]">{eyebrow}</p>
      <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
      {sub && <p className="mt-4 text-lg leading-relaxed text-neutral-600">{sub}</p>}
    </div>
  );
}

function What() {
  const traits = [
    { t: "Суурь өнгө", d: "Арьсны өнгө тань дулаан (шаргал), сэрүүн (ягаавтар) эсвэл саармаг аль нь вэ?", from: "#E7B98C", to: "#D9A0AE" },
    { t: "Цайвар ба бараан", d: "Арьс, үс, нүдний өнгө тань цайвар уу, бараан уу?", from: "#F3DDD0", to: "#5A3A2A" },
    { t: "Ялгарал", d: "Арьс, үс, нүдний өнгө тань хоорондоо тод ялгардаг уу, эсвэл зөөлөн уусдаг уу?", from: "#FF4F9A", to: "#B48A9A" },
  ];
  return (
    <section className="bg-white/50 md:backdrop-blur-[6px] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHead
          eyebrow="UColor гэж юу вэ?"
          title="Таны байгалийн өнгөнд тулгуурласан зөвлөгөө"
          sub="Хүн бүрт нүүрийг нь гэрэлтүүлдэг өнгө, мөн ядарсан мэт харагдуулдаг өнгө байдаг. Энэ нь гурван шинжээс хамаардаг. UColor эдгээрийг шинжилж, таныг 12 өнгөний төрлийн аль нэгэнд хамааруулна."
        />
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {traits.map((x) => (
            <div key={x.t} className="rounded-3xl bg-[var(--bg)] p-6 ring-1 ring-neutral-200">
              <div className="h-3 rounded-full" style={{ background: `linear-gradient(90deg, ${x.from}, ${x.to})` }} />
              <h3 className="font-display mt-5 text-xl font-semibold">{x.t}</h3>
              <p className="mt-2 text-neutral-600">{x.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function How() {
  const steps = [
    { n: "01", t: "Зураг авах", d: "Байгалийн гэрэлд, будаггүй нүүрээрээ камераар шууд зураг авах эсвэл бэлэн зургаа оруулна уу. Гэрэл хангалттай эсэхийг систем автоматаар шалгаж, шаардлагатай бол зөвлөгөө өгнө." },
    { n: "02", t: "18 богино асуулт", d: "Судасныхаа өнгө, наранд хэрхэн борлодог, ямар өнгө танд зохидог зэрэг асуултад нэг товшилтоор хариулна." },
    { n: "03", t: "Таны өнгөний төрөл", d: "Зургийн шинжилгээ болон таны хариултыг нэгтгэн, 12 өнгөний төрлийн аль нь болохыг тань тодорхойлно." },
    { n: "04", t: "Өнгөө турших", d: "Санал болгосон өнгүүдийг зураг дээрээ даавуу мэт тавьж, зохицохгүй өнгөтэй харьцуулан үзээрэй." },
  ];
  return (
    <section id="how" className="scroll-mt-16 bg-white/35 md:backdrop-blur-[3px] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHead eyebrow="Хэрхэн тодорхойлдог вэ" title="4 алхам, ердөө 2 минут" />
        <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.n} className="relative rounded-3xl bg-white p-6 ring-1 ring-neutral-200">
              <span className="font-display text-4xl font-semibold text-[var(--rose)]">{s.n}</span>
              <h3 className="mt-3 text-lg font-semibold">{s.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">{s.d}</p>
              {i < steps.length - 1 && (
                <span aria-hidden className="absolute -right-4 top-1/2 hidden h-px w-3 bg-[var(--rose)] lg:block" />
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Features() {
  const items = [
    { t: "12 өнгөний төрөл", d: "Light Spring-ээс Bright Winter хүртэлх 12 төрлөөс таны хамгийн тод илэрдэг шинжид тулгуурлан яг тохирохыг тань тодорхойлно." },
    { t: "Таны өнгөний багц", d: "Танд зохицох өнгөнүүд (үндсэн болон тодотгох), мөн зайлсхийх өнгөнүүдийг илгээнэ." },
    { t: "Гоёл чимэглэлийн металл", d: "Алт, мөнгө, ягаан алт, хүрэл. Эдгээрээс аль нь танд хамгийн их зохицохыг харуулна." },
    { t: "Өнгөний зохицлын палитр", d: "Хувцас сонгохдоо ашиглах, хоорондоо сайн зохицох өнгөний хослолуудыг санал болгоно." },
    { t: "Хадгалах", d: "Өнгөний картаа зураг болгон татаж авах боломжтой. Таны зураг картад орохгүй." },
  ];
  return (
    <section className="bg-white/50 md:backdrop-blur-[6px] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHead eyebrow="И-мэйлээр илгээх үр дүн" title="Нэг шинжилгээгээр өнгөний бүрэн зөвлөмж" />
        <div className="mt-14 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-6">
          {items.map((f, i) => (
            <div key={f.t} className={`flex gap-4 ${i < 3 ? "lg:col-span-2" : "lg:col-span-3"} ${i === 4 ? "sm:col-span-2" : ""}`}>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--petal)] font-display text-lg font-semibold text-[var(--brand)]">
                {i + 1}
              </span>
              <div>
                <h3 className="font-semibold">{f.t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600">{f.d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Seasons() {
  return (
    <section id="seasons" className="scroll-mt-16 bg-white/35 md:backdrop-blur-[3px] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHead
          eyebrow="12 өнгөний төрөл"
          title="Таны өнгө аль улиралд хамаарах вэ?"
          sub="Дөрвөн улирал тус бүр гурван төрөлд хуваагддаг бөгөөд төрөл бүр өөрийн гэсэн өнгөтэй."
        />
        <div className="mt-14 grid gap-5 sm:grid-cols-2">
          {FAMILIES.map((f) => (
            <div key={f.name} className="rounded-3xl bg-white p-6 ring-1 ring-neutral-200">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-2xl font-semibold">{f.name}</h3>
                <span className="text-sm text-neutral-500">{f.note}</span>
              </div>
              <ul className="mt-5 space-y-4">
                {f.ids.map((id) => {
                  const s = SEASONS[id];
                  return (
                    <li key={id}>
                      <p className="text-sm font-medium">{s.name}</p>
                      <div className="mt-1.5 flex h-7 overflow-hidden rounded-lg ring-1 ring-black/5">
                        {[...s.neutrals.slice(0, 2), ...s.accents.slice(0, 8)].map((c) => (
                          <span key={c} className="flex-1" style={{ background: c }} />
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Privacy() {
  const points = [
    { t: "Төхөөрөмж дээрээ шинжилнэ", d: "Нүүр таних, өнгө хэмжих үйлдэл таны интернэт хөтөч (браузер) дотор хийгдэх тул зураг тань хаашаа ч илгээгдэхгүй. Зөвхөн хэмжсэн өнгөний тоон утга серверт очиж, өнгөний төрлийг тань тодорхойлно." },
    { t: "Зураг хадгалагдахгүй", d: "Цонхоо хаахад зураг тань автоматаар устна. Хуваалцах холбоос болон өнгөний картад таны зураг орохгүй." },
    { t: "Бүртгэл заавал биш", d: "Үр дүнгээ хадгалахыг хүсвэл бүртгүүлж болно. Энэ үед ч зөвхөн таны өнгөний мэдээллийг, таны зөвшөөрлөөр хадгална." },
  ];
  return (
    <section id="privacy" className="scroll-mt-16 px-4 py-20 sm:px-6 sm:py-24">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-[var(--fg)] px-6 py-14 text-white sm:px-12 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[var(--rose)]">Нууцлал</p>
            <h2 className="font-display mt-3 text-3xl font-semibold leading-tight sm:text-4xl">
              Таны зураг зөвхөн таны төхөөрөмж дээр үлдэнэ.
            </h2>
            <p className="mt-4 text-white/70">
              Бид таны зургийг хэзээ ч харахгүй, хадгалахгүй.
            </p>
          </div>
          <ul className="grid gap-4">
            {points.map((p) => (
              <li key={p.t} className="flex gap-4 rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--brand)]"><Check white /></span>
                <div>
                  <p className="font-semibold">{p.t}</p>
                  <p className="mt-1 text-sm text-white/70">{p.d}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  const qa = [
    ["Төлбөртэй юу?", paymentsEnabled() ? `Тийм. Шинжилгээ, өнгөний багц, өнгөний карт болон 11 хуудастай хувийн өнгөний ном (PDF) бүгд багтсан үнэ нь ${onSale() ? `хямдралтай ${mnt(BOOK_PRICE)} (энгийн үнэ ${mnt(BOOK_LIST_PRICE)})` : mnt(BOOK_PRICE)}. Төлбөрөө Google эсвэл и-мэйлээр нэвтэрсний дараа QPay-ээр төлнө.` : "Үгүй. Шинжилгээ, палитр, өнгөний карт бүгд үнэгүй, бүртгэл шаардлагагүй."],
    ["Үр дүн хэр нарийвчлалтай вэ?", "Бид зургаас тань авсан өнгөний мэдээллийг таны хариулттай нэгтгэдэг тул үр дүн 87% хүртэл нарийвчлалтай. Өдрийн байгалийн гэрэлд (шууд нарны гэрэлд биш), будаггүй авсан зураг хамгийн сайн үр дүн өгнө."],
    ["Ямар зураг хэрэгтэй вэ?", "Нүүр тань урдаас тод харагдах хөрөг зураг. JPEG, PNG, WebP форматтай, 10 МБ хүртэл хэмжээтэй зураг оруулах боломжтой. Шүүлтүүртэй (filter) зураг ашиглахгүй байхыг зөвлөж байна."],
    ["Нүүр будалттай байж болох уу?", "Үгүй. Нүүр будаг арьсны жинхэнэ өнгийг өөрчилдөг тул заавал будаггүй зураг оруулна уу."],
    ["Будсан үстэй бол яах вэ?", "Асуулгад байгалийн (будаагүй) үсний өнгөө сонгоорой. Зураг дээрх үсний өнгө үр дүнд төдийлөн нөлөөлөхгүй."],
    ["Утсан дээр ажилладаг уу?", "Тийм. Chrome, Safari, Edge, Firefox-ийн сүүлийн хувилбар дээр утас, компьютерт аль алинд ажиллана."],
  ];
  return (
    <section id="faq" className="scroll-mt-16 bg-white/50 md:backdrop-blur-[6px] py-20 sm:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <SectionHead eyebrow="Түгээмэл асуулт" title="Танд асуулт байна уу?" />
        <div className="mt-12 divide-y divide-neutral-200 rounded-3xl bg-[var(--bg)] ring-1 ring-neutral-200">
          {qa.map(([q, a]) => (
            <details key={q} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                {q}
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-[var(--brand)] ring-1 ring-neutral-200 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 leading-relaxed text-neutral-600">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="bg-white/35 md:backdrop-blur-[3px] py-20 sm:py-24">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
        <MascotSay pose="wave" scarf="#C2456E" size="h-32" className="mx-auto w-fit">
          Хамт өнгөө олцгооё!
        </MascotSay>
        <h2 className="font-display mt-6 text-3xl font-semibold tracking-tight sm:text-5xl">Өөрийн өнгөө нээ</h2>
        <p className="mt-4 text-lg text-neutral-600">Хоёр минут. Нэг зураг. Насан туршийн өнгөний гарын авлага.</p>
        <Link href="/analyze" className="mt-8 inline-block rounded-full bg-[var(--brand)] px-8 py-4 text-lg font-semibold text-white shadow-sm shadow-[var(--brand)]/20 transition hover:bg-[var(--brand-dark)]">
          Өнгөө тодорхойлох
        </Link>
      </div>
    </section>
  );
}

function Check({ white }: { white?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={white ? "#fff" : "var(--brand)"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
