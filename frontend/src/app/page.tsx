import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  Clock,
  IdCard,
  ShieldCheck,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import { CardDotPattern } from "@/features/instructor/components/card-svgs";
import { EnquiryForm } from "@/components/shared/enquiry-form";
import { HomeAuthActions } from "@/components/shared/home-auth-actions";

const COURSES = [
  {
    code: "TWO-WHEELER",
    name: "Two-Wheeler",
    price: "₹3,500",
    unit: "complete course",
    lessons: "10 lessons · 30 min each",
    featured: false,
    features: [
      "Guided riding lessons on a scooter",
      "Road signs & traffic rules class",
      "Flexible morning & evening slots",
    ],
  },
  {
    code: "CAR LEARNER",
    name: "Car Learner",
    price: "₹7,500",
    unit: "complete course",
    lessons: "20 lessons · 45 min each",
    featured: false,
    features: [
      "Dual-control car with extra brake",
      "Home pick-up & drop included",
      "Theory classes + 4 simulator sessions",
    ],
  },
  {
    code: "MOST POPULAR",
    name: "Car + Licence",
    price: "₹10,500",
    unit: "all-inclusive base",
    lessons: "20 lessons · 45 min each",
    featured: true,
    features: [
      "Everything in Car Learner",
      "RTO learner & permanent licence paperwork",
      "Test booking + practice car on test day",
    ],
  },
  {
    code: "REFRESHER",
    name: "Refresher",
    price: "₹700",
    unit: "per lesson",
    lessons: "1 hour · pay per session",
    featured: false,
    features: [
      "For existing licence holders",
      "City traffic, parking & highway confidence",
      "Book as many sessions as you need",
    ],
  },
];

const STEPS = [
  {
    step: "01",
    title: "Create your account",
    icon: UserPlus,
  },
  {
    step: "02",
    title: "Book conflict-free slots",
    icon: CalendarCheck,
  },
  {
    step: "03",
    title: "Track every driving skill",
    icon: TrendingUp,
  },
  {
    step: "04",
    title: "Drive away licensed",
    icon: IdCard,
  },
];

function BrandLogo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect width="28" height="28" rx="8" fill="#09090B" />
        <circle cx="14" cy="14" r="7.5" stroke="#FFFFFF" strokeWidth="1.8" />
        <circle cx="14" cy="14" r="2" fill="#FFFFFF" />
        <path
          d="M6.8 12.6L12 13.6M21.2 12.6L16 13.6M14 16V21.2"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <div className="leading-none">
        <span className="block text-sm font-bold tracking-tight text-zinc-950">FirstGear</span>
        <span className="block text-[10px] font-medium uppercase tracking-widest text-zinc-500">
          Driving School · Pune
        </span>
      </div>
    </Link>
  );
}

function HeroGraphic() {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-zinc-900 bg-zinc-950 p-7 text-white shadow-sm sm:p-8">
      <CardDotPattern className="text-white/10" />

      {/* Crisp minimal white-line sedan car illustration on black card */}
      <svg
        viewBox="0 0 360 170"
        fill="none"
        className="relative mb-7 w-full text-white"
        aria-hidden="true"
      >
        <path
          d="M28 84H56M20 100H48M36 116H62"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.35"
        />
        <path d="M16 142H344" stroke="currentColor" strokeWidth="1.4" opacity="0.35" />
        <path
          d="M44 152H68M104 152H132M168 152H196M232 152H260M296 152H318"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.2"
        />
        <path
          d="M68 118V104C68 97 73 92 80 91L108 87L136 58C142 52 150 49 158 49H224C234 49 243 53 250 61L272 86L302 91C310 92 316 99 316 107V118C316 122 313 125 309 125H289"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M235 125H149" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M95 125H75C71 125 68 122 68 118" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M118 87L142 62C146 58 151 56 157 56H188V87H118Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
          opacity="0.85"
        />
        <path
          d="M196 56H222C229 56 236 59 241 65L259 87H196V56Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
          opacity="0.85"
        />
        <path d="M192 87V123" stroke="currentColor" strokeWidth="1.2" opacity="0.45" />
        <path d="M174 96H184M204 96H214" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
        <path d="M300 99H313" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M317 100L342 93M317 104L344 104" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" opacity="0.35" />
        <path d="M70 100H78" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <circle cx="262" cy="125" r="22" stroke="currentColor" strokeWidth="2" fill="#09090B" />
        <circle cx="262" cy="125" r="13" stroke="currentColor" strokeWidth="1.4" opacity="0.8" />
        <circle cx="262" cy="125" r="4" fill="currentColor" />
        <circle cx="122" cy="125" r="22" stroke="currentColor" strokeWidth="2" fill="#09090B" />
        <circle cx="122" cy="125" r="13" stroke="currentColor" strokeWidth="1.4" opacity="0.8" />
        <circle cx="122" cy="125" r="4" fill="currentColor" />
      </svg>

      <div className="relative grid grid-cols-2 gap-4 border-t border-white/15 pt-5">
        <div>
          <p className="text-2xl font-bold tabular-nums tracking-tight">12</p>
          <p className="text-xs text-zinc-400">Dual-control cars</p>
        </div>
        <div>
          <p className="text-2xl font-bold tabular-nums tracking-tight">6</p>
          <p className="text-xs text-zinc-400">Scooters in fleet</p>
        </div>
        <div>
          <p className="text-2xl font-bold tabular-nums tracking-tight">10</p>
          <p className="text-xs text-zinc-400">Certified instructors</p>
        </div>
        <div>
          <p className="text-2xl font-bold tabular-nums tracking-tight">6–8</p>
          <p className="text-xs text-zinc-400">AM to PM daily slots</p>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      {/* Sticky Minimal Top Nav */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
        <div className="flex h-16 w-full items-center justify-between px-5 md:px-10">
          <BrandLogo />

          <nav className="hidden items-center gap-7 text-sm font-medium text-zinc-600 md:flex">
            <a href="#courses" className="hover:text-zinc-950">
              Courses
            </a>
            <a href="#how-it-works" className="hover:text-zinc-950">
              How it works
            </a>
            <a href="#enquire" className="hover:text-zinc-950">
              Enquire
            </a>
          </nav>

          <HomeAuthActions />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-20 px-5 py-12 md:space-y-24 md:px-10 md:py-20">
        {/* Hero Section */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-zinc-950 sm:text-5xl lg:text-6xl">
              Learn to drive with calm, structure, and confidence.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-zinc-600">
              From your first trial ride to holding your permanent licence — book flexible lessons,
              track every driving skill, and stay ahead of every RTO deadline in one clear platform.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/register"
                prefetch={true}
                className="fg-press inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-zinc-950 px-6 text-sm font-medium text-white hover:bg-zinc-800"
              >
                Start learning today
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#enquire"
                className="fg-press inline-flex h-12 items-center justify-center rounded-lg border border-zinc-300 bg-white px-6 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
              >
                Enquire now
              </a>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs font-medium text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-zinc-900" />
                Zero double-booking guarantee
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-zinc-900" />
                Morning &amp; evening shifts
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroGraphic />
          </div>
        </section>

        {/* Courses Section */}
        <section id="courses" className="scroll-mt-24 space-y-8">
          <div className="flex flex-col gap-2 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                Courses &amp; Pricing
              </p>
              <h2 className="mt-1 text-3xl font-bold tracking-tight text-zinc-950">
                Four clear packages. Zero hidden fees.
              </h2>
            </div>
            <p className="text-xs text-zinc-500">
              GST invoices separate school fees from government RTO charges.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {COURSES.map((course) => (
              <div
                key={course.name}
                className={
                  course.featured
                    ? "fg-card relative flex flex-col justify-between overflow-hidden rounded-2xl border border-zinc-950 bg-zinc-950 p-6 text-white shadow-sm"
                    : "fg-card flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-950 shadow-sm"
                }
              >
                {course.featured && <CardDotPattern className="text-white/10" />}
                <div className="relative space-y-4">
                  <span
                    className={
                      course.featured
                        ? "inline-block rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white"
                        : "inline-block rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-700"
                    }
                  >
                    {course.code}
                  </span>

                  <div>
                    <h3 className="text-lg font-bold tracking-tight">{course.name}</h3>
                    <p className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold tabular-nums tracking-tight">
                        {course.price}
                      </span>
                      <span
                        className={
                          course.featured ? "text-xs text-zinc-400" : "text-xs text-zinc-500"
                        }
                      >
                        {course.unit}
                      </span>
                    </p>
                    <p
                      className={
                        course.featured
                          ? "mt-1 text-xs font-medium text-zinc-300"
                          : "mt-1 text-xs font-medium text-zinc-600"
                      }
                    >
                      {course.lessons}
                    </p>
                  </div>

                  <ul className="space-y-2 border-t border-current/10 pt-4 text-sm">
                    {course.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check
                          className={
                            course.featured
                              ? "mt-0.5 h-4 w-4 shrink-0 text-white"
                              : "mt-0.5 h-4 w-4 shrink-0 text-zinc-900"
                          }
                        />
                        <span className={course.featured ? "text-zinc-200" : "text-zinc-600"}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/register"
                  prefetch={true}
                  className={
                    course.featured
                      ? "fg-press relative mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-white text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
                      : "fg-press mt-6 inline-flex h-10 items-center justify-center rounded-lg border border-zinc-300 bg-white text-sm font-semibold text-zinc-950 hover:bg-zinc-950 hover:text-white"
                  }
                >
                  Choose {course.name}
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="scroll-mt-24 space-y-8">
          <div className="border-b border-zinc-200 pb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
              How It Works
            </p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-zinc-950">
              From first call to driving licence.
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((item) => {
              const StepIcon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold tabular-nums tracking-widest text-zinc-400">
                      STEP {item.step}
                    </p>
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-900">
                      <StepIcon className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="mt-4 text-base font-bold tracking-tight text-zinc-950">
                    {item.title}
                  </h3>
                </div>
              );
            })}
          </div>
        </section>
        {/* Public Enquiry Form */}
        <section id="enquire" className="scroll-mt-24 space-y-6">
          <div className="flex flex-col gap-2 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                Enquire Now
              </p>
              <h2 className="mt-1 text-3xl font-bold tracking-tight text-zinc-950">
                Questions or want a trial lesson?
              </h2>
            </div>
            <p className="text-xs text-zinc-500">
              Goes straight to our front desk for a quick callback.
            </p>
          </div>
          <EnquiryForm />
        </section>
      </main>
    </div>
  );
}
