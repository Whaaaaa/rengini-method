import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import Link from "next/link";
import Image from "next/image";
import { Rubik } from "next/font/google";
import "./home.css";
import { Reveal, Counter, MotionFx, StickyHeader } from "./_home/motion";
import { SlideCarousel, VideoSlide } from "./_home/carousels";
import HomeContactForm from "./_home/HomeContactForm";
import NinetyDays from "./_home/NinetyDays";
import AutoVideo from "./_home/AutoVideo";
import BookingWidget from "./_components/BookingWidget";
import { CardBadge, LINE_ICONS, Seal, type BadgeName, type LineIconName } from "./_home/icons";
import { ALL_TESTIMONIALS, VIDEO_TESTIMONIALS } from "./_components/testimonialsData";

/*
 * Homepage. Structure, visual language and animations follow rengini.co.il
 * section for section (mirrored for left-to-right English); the copy is ours.
 */

const rubik = Rubik({ subsets: ["latin"], weight: ["300", "400", "500", "700", "800"], variable: "--font-rubik", display: "swap" });

export const metadata: Metadata = {
  title: "Rengini Method | Hebrew Reading Program by Malky Shapiro",
  description:
    "Help your child read Hebrew fluently and confidently. The Rengini Method takes children from Aleph-Bet to fluent reading with a brief daily practice. Book a free consultation.",
};

function Gear({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M43 2h14l2 12a37 37 0 0 1 9 4l10-7 10 10-7 10a37 37 0 0 1 4 9l12 2v14l-12 2a37 37 0 0 1-4 9l7 10-10 10-10-7a37 37 0 0 1-9 4l-2 12H43l-2-12a37 37 0 0 1-9-4l-10 7-10-10 7-10a37 37 0 0 1-4-9L3 57V43l12-2a37 37 0 0 1 4-9l-7-10 10-10 10 7a37 37 0 0 1 9-4zM50 30a20 20 0 1 0 0 40 20 20 0 1 0 0-40z"
      />
    </svg>
  );
}

/** A testimonial video by the speaker's name. */
const vid = (name: string) => {
  const v = VIDEO_TESTIMONIALS.find((t) => t.name === name)!;
  return { youtubeId: v.youtubeId!, name: v.name, role: v.role, thumbnailUrl: v.thumbnailUrl };
};

const Arrow = () => <span aria-hidden="true">→</span>;

/* ── Content (ours) ─────────────────────────────────────────────── */
const NAV = [
  { label: "Home", href: "/", active: true },
  { label: "Programs", href: "#programs" },
  { label: "How It Works", href: "#process" },
  { label: "Testimonials", href: "#testimonials" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

const HERO_STATS = [
  { to: 98, suffix: "%", label: "Parent satisfaction across our families." },
  { to: 2000, suffix: "+", label: "Children helped with the Rengini Method." },
  { to: 90, suffix: "", label: "Days, with a clear start and a clear finish." },
];

const PATHS = [
  { icon: "strugglingReader" as BadgeName, title: "My child is struggling or falling behind", text: "Go from slow, letter-by-letter decoding to fluent reading.", cta: "See the Full Program", href: "#programs" },
  { icon: "alephBet" as BadgeName, title: "My child is just starting out", text: "Build solid letter recognition and pronunciation from day one.", cta: "See Just Letters", href: "#programs" },
  { icon: "question" as BadgeName, title: "I'm not sure where my child stands", text: "A free, no-pressure conversation to find the right starting point.", cta: "Book a free call", href: "#contact" },
];

const ABOUT_BADGES = ["Thousands of children know how to read", "Significant change in just 90 days", "Parents have clarity on how to help their child"];

const STEPS = [
  { n: 1, title: "Consultation & placement", text: "We learn your child's needs and level, then match the right program and schedule." },
  { n: 2, title: "The Rengini Method", text: "A sequential curriculum that builds muscle memory — every session builds on the last." },
  { n: 3, title: "Confident reading", text: "Children finish reading fluently and independently — for a lifetime of davening." },
];

const PROGRAMS = [
  {
    icon: "book" as BadgeName,
    kicker: "Full Program",
    title: "Level 1 + Level 2 — fluent reading in 90 days",
    text: "A clear start and finish: a placement assessment, then every letter, vowel and blend in sequence with short daily practice.",
    cta: "About the Full Program",
  },
  {
    icon: "pencil" as BadgeName,
    kicker: "Just Letters",
    title: "Targeted letter recognition & pronunciation",
    text: "Focused reinforcement for young beginners — with a smooth transition into the Full Program.",
    cta: "About Just Letters",
  },
  {
    icon: "chat" as BadgeName,
    kicker: "Free Consultation",
    title: "Not sure which fits? Start here",
    text: "We learn about your child, their level and what hasn't worked before — then recommend the right program and a schedule that fits your family.",
    cta: "Book a free call",
  },
];

const BENEFITS = [
  { icon: "timer" as LineIconName, title: "Short, focused sessions", text: "A brief daily practice — no hours of drilling, no overwhelm." },
  { icon: "muscle" as LineIconName, title: "Builds muscle memory", text: "Reaches the motor channel in the brain — reading becomes automatic, not guessing." },
  { icon: "learners" as LineIconName, title: "Works for every learner", text: "Visual, auditory or kinesthetic — there's a path designed for each child." },
  { icon: "steps" as LineIconName, title: "Builds on every session", text: "Nothing is skipped; each lesson reinforces what came before." },
  { icon: "partnership" as LineIconName, title: "Parent partnership", text: "You always know where your child is and how to help between sessions." },
  { icon: "brain" as LineIconName, title: "Long-lasting results", text: "The method is ingrained deep in the brain — results that stay." },
];

const STATS = [
  { to: 2000, suffix: "+", title: "Children helped", text: "Children who went from struggling to reading with confidence." },
  { to: 98, suffix: "%", title: "Parent satisfaction", text: "Families who'd recommend the program to a friend." },
  { to: 20, suffix: "+", title: "Years of research", text: "Israeli research in Hebrew reading acquisition behind every lesson." },
  { to: 90, suffix: "", title: "Days, start to finish", text: "A 90-day process with a clear finish line, not open-ended tutoring." },
  { to: 2, suffix: "", title: "Structured levels", text: "Level 1 + Level 2 — a defined path with a clear finish line." },
  { to: 1, suffix: "", title: "Free consultation", text: "One no-pressure conversation to find your child's starting point." },
];

// Parents and students only — no teacher or school voices on this page.
const notEducator = (role: string) => !/teacher|principal|school/i.test(role);
const PHONE_QUOTES = ALL_TESTIMONIALS.filter((t) => t.real && notEducator(t.role) && t.quote.length < 330).slice(0, 8);
const VIDEOS = VIDEO_TESTIMONIALS.filter((v) => v.real && v.youtubeId && notEducator(v.role));

// Malky's reply in each phone chat, written for that message (keyed by testimonial id).
const PHONE_REPLIES: Record<number, string> = {
  1: "A different boy! Mazel tov 💙",
  3: "You did the work, and it shows! I'm so proud of you 🙌",
  4: "Fast AND fun, that's exactly how it should feel! Keep going 😊",
  6: "Just three weeks?! Kol hakavod! 💙",
  7: "\"For fun\"!!! That just made my whole week 😭💙",
  8: "Reading AND translating on your own, Ora, that's huge! Kol hakavod!",
  9: "\"It became part of me\", that's exactly what muscle memory means. So proud of you, Shuah!",
  11: "Thank you so much. It's been a privilege to watch him grow. The credit is his! 💙",
};
const FALLBACK_REPLIES = [
  "This made my day! Thank you for sharing 💙",
  "Baruch Hashem!! So proud of all the hard work 🙌",
  "Wow! That's what it's all about 😊",
  "Mazel tov! Every child can do it, and this is the proof 💙",
];
const replyFor = (id: number, i: number) => PHONE_REPLIES[id] ?? FALLBACK_REPLIES[i % FALLBACK_REPLIES.length];

/* ── Page ───────────────────────────────────────────────────────── */
export default async function HomePage() {
  // Same rule as the main site header: signed in → Dashboard, otherwise → Sign in.
  const isLoggedIn = !!(await getServerSession(authOptions));
  return (
    <div className={`rs ${rubik.variable}`}>
      {/* ═══ HEADER — sticky; frosts after 100px ═══════════════════ */}
      <StickyHeader>
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:gap-6 sm:px-5 lg:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-2">
            <Image src="/logo.png" alt="Rengini Method" width={52} height={52} className="h-9 w-auto shrink-0 sm:h-12" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[15px] font-extrabold max-[359px]:text-[13px] sm:text-xl">Malky Shapiro</span>
              <span className="hidden text-[12px] font-bold uppercase tracking-wide text-[var(--rs-gold)] sm:block">Rengini Method · Read in 90 days</span>
            </span>
          </Link>
          <nav className="rs-nav hidden items-center gap-6 xl:flex">
            {NAV.map((n) => (
              <a key={n.label} href={n.href} className={n.active ? "is-active" : ""}>{n.label}</a>
            ))}
            <Link href={isLoggedIn ? "/admin" : "/login"}>{isLoggedIn ? "Dashboard" : "Sign in"}</Link>
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Link href={isLoggedIn ? "/admin" : "/login"} className="rs-account xl:hidden" aria-label={isLoggedIn ? "Dashboard" : "Sign in"}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="sm:hidden"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
              <span className="hidden sm:inline">{isLoggedIn ? "Dashboard" : "Sign in"}</span>
            </Link>
            <a href="#process" className="rs-btn rs-btn--navy rs-grow hidden sm:inline-flex">How it works <Arrow /></a>
            <a href="#contact" className="rs-btn rs-btn--gold rs-grow shrink-0 !px-3.5 !py-2 !text-[13px] max-[359px]:!px-2.5 max-[359px]:!text-[12px] sm:!px-5 sm:!py-2.5 sm:!text-[14.4px]">Free consultation <Arrow /></a>
          </div>
        </div>
      </StickyHeader>

      {/* ═══ HERO ═════════════════════════════════════════════════ */}
      <section className="rs-hero-bg relative overflow-hidden pt-28 pb-24 lg:pt-32">
        <Gear className="absolute right-[18%] top-24 hidden w-64 text-[#eef1f5] lg:block" />
        <div className="relative mx-auto grid max-w-[1240px] items-center gap-10 px-5 lg:grid-cols-[1.25fr_1fr] lg:px-8">
          <div>
            <Reveal anim="fadeInDown" className="mb-4 inline-flex flex-wrap items-center gap-x-2 rounded-2xl bg-[var(--rs-navy)] px-4 sm:rounded-full py-1.5 text-[11px] font-bold uppercase tracking-wide text-white sm:text-[13px]">
              <span className="whitespace-nowrap">Malky Shapiro</span> <span className="hidden text-[var(--rs-gold)] sm:inline">·</span> <span className="whitespace-nowrap">Certified Rengini Method expert</span>
            </Reveal>
            <Reveal anim="bounceInLeft" as="h1" className="text-[34px] leading-[1.08] sm:text-[44px] lg:text-[50px]">
              <span className="rs-h-bold">Is your child struggling to read Hebrew? </span>
              <span className="rs-h-light">You&apos;re not alone.</span>
            </Reveal>
            <Reveal anim="bounceIn" as="h2" className="rs-gold mt-4 text-[22px] font-bold leading-tight sm:text-[28px]">
              Children, teens and adults reading fluently and confidently — in 90 days. A clear start and a clear finish.
            </Reveal>
            <Reveal anim="fadeIn" className="mt-5 max-w-xl text-[16px] leading-relaxed">
              It&apos;s heartbreaking to watch your child struggle with Kriah — but it doesn&apos;t have to stay that way. With the right
              tools and a brief daily practice, they can read with confidence and joy.{" "}
              <strong>The Rengini Method works for every learner — visual, auditory or kinesthetic.</strong>
            </Reveal>
            <div className="mt-8 grid max-w-xl grid-cols-3 gap-4 sm:gap-6">
              {HERO_STATS.map((s, i) => (
                <Reveal key={s.label} anim="fadeInUp" delay={i * 200} >
                  <Counter to={s.to} suffix={s.suffix} className="rs-counter-num block text-[26px] sm:text-[42px]" />
                  <span className="mt-1.5 block text-[13px] leading-snug">{s.label}</span>
                </Reveal>
              ))}
            </div>
          </div>

          <Reveal anim="fadeIn" className="relative order-first mx-auto w-full max-w-[250px] sm:max-w-[300px] lg:order-none lg:max-w-[340px]">
            <AutoVideo eager {...vid("First Grade Boy")} />
          </Reveal>
        </div>

        {/* Audience path cards */}
        <div className="relative mx-auto mt-16 grid max-w-[1240px] gap-10 px-5 md:grid-cols-3 md:gap-8 lg:px-8">
          {PATHS.map((p, i) => (
            <Reveal key={p.title} anim="fadeInUp" delay={i === 0 ? 0 : i === 1 ? 300 : 500}>
              <a href={p.href} className="rs-card rs-card--edge-start group block h-full px-8 pt-9 pb-7 transition-transform hover:-translate-y-1">
                <CardBadge name={p.icon} side="right" />
                <h3 className="max-w-[80%] text-[21px] font-bold leading-tight">{p.title}</h3>
                <p className="mt-2 text-[15px]">{p.text}</p>
                <span className="rs-link mt-5 text-[17px]">{p.cta} <Arrow /></span>
              </a>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ═══ MALKY SHAPIRO — the "big bang": children, teens & adults in 90 days ═══ */}
      <section className="rs-bang py-16 lg:py-20">
        <Gear className="absolute -right-16 -top-16 hidden w-80 text-white/5 lg:block" />
        <div className="relative mx-auto grid max-w-[1240px] items-center gap-10 px-5 lg:grid-cols-[1.5fr_1fr] lg:px-8">
          <div>
            <Reveal anim="fadeInDown" as="p" className="rs-bang__who"><b>Malky Shapiro</b> &amp; the Rengini Method</Reveal>
            <Reveal anim="bounceInLeft" as="h2" className="rs-bang__trio">
              <span>Children.</span><span>Teens.</span><span>Adults.</span>
            </Reveal>
            <Reveal anim="fadeInUp" delay={200} as="p" className="rs-bang__claim">Reading with ease in <b>90 days</b>.</Reveal>
            <div className="rs-bang__creds">
              {["Certified Rengini Method expert", "Former Kriah pull-out specialist", "2000+ students reading", "Serving families worldwide"].map((c, i) => (
                <Reveal key={c} anim="fadeIn" delay={300 + i * 120} as="span">{c}</Reveal>
              ))}
            </div>
          </div>
          <Reveal anim="bounceIn" delay={300} className="lg:justify-self-end">
            <a href="#contact" className="rs-btn rs-btn--gold rs-btn--lg rs-grow">Book a free consultation with Malky <Arrow /></a>
          </Reveal>
        </div>
      </section>

      {/* ═══ ABOUT — "The reading method that changes lives" ════════ */}
      <section id="about" className="relative scroll-mt-20 bg-white py-20 lg:py-24">
        <div className="mx-auto grid max-w-[1240px] items-center gap-12 px-5 lg:grid-cols-[1.2fr_1fr] lg:px-8">
          <div>
            <Reveal anim="fadeInDown" as="h2" className="rs-h-light text-[36px] lg:text-[43px]">The reading method that changes lives</Reveal>
            <Reveal anim="fadeInDown" as="h3" className="text-[28px] font-bold leading-tight text-[#bc970f]/50 lg:text-[34px]">
              How it works — and why it succeeds
            </Reveal>
            <Reveal anim="fadeInUp" delay={50} as="h4" className="mt-6 text-[26px] font-bold lg:text-[30px]">
              Nice to meet you — I&apos;m Malky Shapiro
            </Reveal>
            <Reveal anim="fadeInUp" delay={10} className="mt-3 space-y-3 text-[16px] leading-relaxed">
              <p>
                For years I was a Kriah pull-out specialist. The same smart, capable children came back year after year — still
                struggling. When a respected reading specialist told me <em>&ldquo;some children never graduate the Hebrew reading
                challenge,&rdquo;</em> a small, strong voice inside me said: <strong>No. That cannot be true.</strong>
              </p>
            </Reveal>
            <Reveal anim="bounceIn" delay={100} className="rs-mission" aria-label="Our mission">
              <p>Every child deserves to master Hebrew reading!!</p>
              <p>Every child deserves to succeed!!</p>
            </Reveal>
            <Reveal anim="fadeInUp" delay={10} className="mt-3 space-y-3 text-[16px] leading-relaxed">
              <p>
                That&apos;s what led me to the Rengini Method — developed in Israel over <strong>20+ years of reading research</strong> — and
                to bring it to families in the USA and around the world. Baruch Hashem, every child can master Kriah, regardless of
                background or capability.
              </p>
            </Reveal>
            <Reveal anim="fadeInUp" delay={10} as="h4" className="mt-8 text-[24px] font-semibold">The results speak for themselves</Reveal>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {ABOUT_BADGES.map((b, i) => (
                <Reveal key={b} anim="fadeInUp" delay={i * 150}>
                  <div className="rs-card rs-card--edge-start rs-card--navy h-full px-6 py-5">
                    <svg viewBox="0 0 24 24" className="mb-2 h-7 w-7 text-[var(--rs-gold)]" aria-hidden="true">
                      <path fill="currentColor" d="M7 2h4l1 4 1-4h4l-3 7a6 6 0 1 1-4 0zm5 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 1.5 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" />
                    </svg>
                    <p className="text-[15px] leading-snug">{b}</p>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal anim="fadeIn" delay={100} className="mt-8">
              <a href="#contact" className="rs-btn rs-btn--gold rs-grow text-[17px]">Work with Malky <Arrow /></a>
            </Reveal>
          </div>
          <Reveal anim="fadeIn" delay={100} className="relative mx-auto w-full max-w-[450px]">
            <NinetyDays />
          </Reveal>
        </div>
      </section>

      {/* ═══ PROCESS — "Simple process, amazing results" ═════════════ */}
      <section id="process" className="rs-panel relative scroll-mt-20 overflow-hidden py-24 lg:py-32">
        <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-5 lg:grid-cols-[1fr_320px] lg:px-8">
          <div>
            <Reveal anim="slideInUp" as="h2" className="rs-h-light text-[34px] lg:text-[43px]">Thousands of children are already reading — now it&apos;s your turn!</Reveal>
            <Reveal anim="slideInUp" as="h3" className="rs-h-bold mt-2 text-[40px] lg:text-[52px]">Simple process. Amazing results.</Reveal>
            <div className="mt-10 grid gap-6 sm:grid-cols-3">
              {STEPS.map((s, i) => (
                <Reveal key={s.n} anim="fadeInRight" delay={i * 150}>
                  <div className="rs-card rs-card--edge-start h-full px-7 py-7">
                    <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--rs-navy)] text-[30px] font-bold text-white">{s.n}</span>
                    <h4 className="mt-3 text-[20px] font-extrabold leading-tight">{s.title}</h4>
                    <p className="mt-1 text-[14.5px] leading-snug">{s.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal anim="bounceInUp" className="mt-10">
              <a href="#contact" className="rs-btn rs-btn--gold rs-btn--lg rs-grow">Book your free consultation <Arrow /></a>
            </Reveal>
          </div>
          <Reveal anim="fadeIn" className="mx-auto w-full max-w-[320px]">
            <AutoVideo {...vid("Rochel Garfinkel")} heading={<>Read with ease <b>in 90 days.</b></>} />
          </Reveal>
        </div>
      </section>

      {/* ═══ PROGRAMS — "Want to help your child read? Here's how!" ══ */}
      <section id="programs" className="relative scroll-mt-20 bg-white py-24 lg:py-32">
        <div className="mx-auto grid max-w-[1240px] gap-12 px-5 lg:grid-cols-[230px_1fr] lg:items-center lg:px-8">
          <div>
            <Reveal anim="fadeInDown" as="h2" className="rs-h-bold text-[34px] leading-[1.1] lg:text-[37px]">
              Want to help your child read? <span className="rs-gold">Here&apos;s how!</span>
            </Reveal>
            <Reveal anim="fadeInUp" className="mt-4 text-[15px]">
              Two programs built for your child — and a free conversation to help you choose the right one.
            </Reveal>
          </div>
          <div className="grid gap-12 md:grid-cols-3 md:gap-8">
            {PROGRAMS.map((p, i) => (
              <Reveal key={p.kicker} anim="fadeIn" delay={i * 300}>
                <div className="rs-card rs-card--edge-end flex h-full flex-col px-8 pt-12 pb-8">
                  <CardBadge name={p.icon} side="left" />
                  <h3 className="rs-gold text-[26px] font-bold leading-tight">{p.kicker}</h3>
                  <h4 className="mt-2 text-[19px] font-extrabold leading-snug">{p.title}</h4>
                  <p className="mt-2 flex-1 text-[14.5px] leading-relaxed">{p.text}</p>
                  <a href="#contact" className="rs-btn rs-btn--navy rs-grow mt-6 self-start">{p.cta} <Arrow /></a>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ TESTIMONIALS — "The best proof? Their success stories!" ══ */}
      <section id="testimonials" className="relative scroll-mt-20 overflow-hidden bg-white pb-24">
        <div className="relative mx-auto max-w-[1240px] px-5 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_300px]">
          <div className="min-w-0">
          <div>
            <Reveal anim="fadeIn" as="h2" className="rs-h-light text-[34px] lg:text-[43px]">The Rengini Method changed the reading experience!</Reveal>
            <Reveal anim="fadeIn" as="h3" className="mt-1 text-[40px] font-extrabold leading-[1.08] lg:text-[50px]">
              The best proof? <span className="rs-gold block">Their success stories!</span>
            </Reveal>
          </div>

          <Reveal anim="fadeInUp" className="mt-10">
            <SlideCarousel perView={{ base: 1, md: 3, lg: 3 }} gap={18}>
              {PHONE_QUOTES.map((t, i) => (
                <div key={t.id} className="rs-phone aspect-[9/17]">
                  <div className="rs-phone__screen flex flex-col gap-2">
                    <div className="mb-1 flex items-center gap-2 border-b border-black/5 pb-2 text-[11px] font-bold text-[#1f2a33]">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--rs-gold)] text-[10px] text-white">{t.name[0]}</span>
                      {t.name} · {t.role}
                    </div>
                    <div className="rs-bubble rs-bubble--in self-start">{t.quote}</div>
                    <div className="rs-bubble self-end">{replyFor(t.id, i)}</div>
                  </div>
                </div>
              ))}
            </SlideCarousel>
          </Reveal>
          </div>
          <Reveal anim="fadeIn" className="mx-auto w-full max-w-[300px]">
            <AutoVideo {...vid("Bella B.")} heading={<>Every child <b>deserves to succeed.</b></>} />
          </Reveal>
          </div>

          <Reveal anim="fadeInUp" className="mt-10">
            <SlideCarousel perView={{ base: 1, md: 2, lg: 3 }} gap={14} dots>
              {VIDEOS.map((v) => (
                <VideoSlide key={v.id} youtubeId={v.youtubeId!} name={v.name} caption={v.caption} thumbnailUrl={v.thumbnailUrl} />
              ))}
            </SlideCarousel>
          </Reveal>
        </div>
      </section>

      {/* ═══ BENEFITS — "What makes the method revolutionary?" ═══════ */}
      <section className="rs-panel relative overflow-hidden py-24 lg:py-28">
        <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-5 lg:grid-cols-[1fr_300px] lg:px-8">
          <div className="min-w-0">
          <div className="relative">
            <Reveal anim="fadeIn" as="h2" className="rs-h-light text-[34px] lg:text-[43px]">The method that works — for your child and for you!</Reveal>
            <div className="rs-watermark -bottom-12 left-0 text-[48px] lg:text-[56px]" aria-hidden="true">What makes it revolutionary?</div>
          </div>
          <div className="mt-16 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {BENEFITS.map((b, i) => (
              <Reveal key={b.title} anim="fadeIn" delay={(i % 4) * 120}>
                <div className="rs-card rs-card--edge-start h-full px-6 py-7">
                  <span className="block h-10 w-10" aria-hidden="true">{LINE_ICONS[b.icon]}</span>
                  <h3 className="mt-3 text-[17px] font-extrabold leading-tight">{b.title}</h3>
                  <p className="mt-1.5 text-[14px] leading-snug">{b.text}</p>
                </div>
              </Reveal>
            ))}
            <Reveal anim="fadeIn" delay={240} className="sm:col-span-2">
              <div className="rs-card rs-card--edge-start flex h-full items-center gap-5 px-7 py-7">
                <Seal className="h-16 w-16 shrink-0" />
                <div>
                  <h3 className="text-[17px] font-extrabold leading-tight">A proven, research-backed method</h3>
                  <p className="mt-1.5 text-[14px] leading-snug">
                    Developed in Israel over 20+ years of research in Hebrew language acquisition — and now helping families
                    worldwide.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
          <Reveal anim="fadeInUp" className="mt-10">
            <a href="#contact" className="rs-btn rs-btn--gold rs-btn--lg rs-grow">Want to see how it works? Click here!</a>
          </Reveal>
          </div>
          <Reveal anim="fadeIn" className="mx-auto w-full max-w-[300px]">
            <AutoVideo {...vid("Avi Heyman")} />
          </Reveal>
        </div>
      </section>

      {/* ═══ STATS STRIP — bounceIn counters ═════════════════════════ */}
      <section className="bg-white py-20">
        <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-x-6 gap-y-10 px-5 md:grid-cols-3 lg:grid-cols-6 lg:px-8">
          {STATS.map((s) => (
            <Reveal key={s.title} anim="bounceIn">
              <Counter to={s.to} suffix={s.suffix} className="rs-counter-num block text-[40px]" />
              <h3 className="mt-3 text-[17px] font-extrabold leading-tight">{s.title}</h3>
              <p className="mt-1 text-[14px] leading-snug">{s.text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ═══ GUIDE — "Not sure where to start? We'll guide you!" ═════ */}
      <section className="relative overflow-hidden bg-white pb-24">
        <MotionFx axis="y" speed={1} className="pointer-events-none absolute -right-10 top-0 hidden w-[420px] text-[#f2f4f7] lg:block">
          <Gear className="w-full" />
        </MotionFx>
        <div className="relative mx-auto max-w-[1240px] px-5 lg:px-8">
          <Reveal anim="bounceIn" as="h2" className="rs-h-light text-[36px] lg:text-[46px]">Not sure where to start?</Reveal>
          <Reveal anim="fadeIn" as="h3" className="rs-gold text-[44px] font-extrabold leading-tight lg:text-[56px]">We&apos;ll guide you — for free!</Reveal>
          <div className="mt-16 grid gap-12 md:grid-cols-3 md:gap-8 lg:max-w-[85%]">
            {PATHS.map((p, i) => (
              <Reveal key={p.title} anim="fadeIn" delay={i === 0 ? 0 : i === 1 ? 400 : 800}>
                <div className="rs-card rs-card--edge-end flex h-full flex-col px-8 pt-12 pb-8">
                  <CardBadge name={p.icon} side="left" />
                  <h3 className="rs-gold text-[24px] font-bold leading-tight">{p.title}</h3>
                  <p className="mt-2 flex-1 text-[15px]">{p.text}</p>
                  <a href={p.href} className="rs-btn rs-btn--navy rs-grow mt-6 self-start">{p.cta} <Arrow /></a>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ CONTACT ════════════════════════════════════════════════ */}
      <section id="contact" className="rs-panel relative scroll-mt-20 overflow-hidden py-24">
        <div className="relative mx-auto grid max-w-[1240px] items-end gap-10 px-5 lg:grid-cols-[1fr_300px] lg:px-8">
          <div>
            <Reveal anim="fadeInUp" as="h2" className="rs-gold text-[40px] font-extrabold leading-none lg:text-[50px]">Pick a time that suits you</Reveal>
            <Reveal anim="fadeInUp" delay={150} as="h3" className="rs-h-bold text-[34px] lg:text-[44px]">and get a free consultation with Malky — no commitment!</Reveal>
            <Reveal anim="fadeInUp" delay={300} as="p" className="rs-h-light mt-1 text-[24px] lg:text-[32px]">Together we&apos;ll get your child reading with confidence.</Reveal>
            <Reveal anim="fadeIn" delay={400} className="mt-8">
              <div
                className="rounded-[40px] bg-white p-6 shadow-[0_0_10px_rgba(0,0,0,0.1)] sm:p-8"
                style={{
                  "--bw-surface": "#fff",
                  "--bw-text": "#003566",
                  "--bw-muted": "#5b7395",
                  "--bw-border": "rgba(0,53,102,.25)",
                  "--bw-accent": "#bc970f",
                  "--bw-accent-text": "#fff",
                  "--bw-chip": "#f4f6f9",
                  "--bw-radius": "50px",
                } as React.CSSProperties}
              >
                <BookingWidget
                  inquiryType="PARENT"
                  source="home-booking"
                  className="bw-light"
                  submitLabel="Book my free consultation →"
                  fallback={<HomeContactForm />}
                />
              </div>
            </Reveal>
            <div className="mt-8 text-[18px] leading-snug">
              <div className="font-bold">Malky Shapiro,</div>
              <div>Founder &amp; International Director, Rengini Method</div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-8 gap-y-3 text-[18px]">
              <a href="tel:+13236275497" className="flex items-center gap-2"><span className="rs-gold">☎</span> 323-627-5497</a>
              <span className="flex items-center gap-2"><span className="rs-gold">◉</span> Serving families worldwide</span>
            </div>
          </div>
          <Reveal anim="fadeIn" className="mx-auto w-full max-w-[300px]">
            <AutoVideo {...vid("Malka Seewald")} heading={<>Every child <b>deserves to succeed.</b></>} />
          </Reveal>
        </div>
      </section>

      {/* ═══ FOOTER ═════════════════════════════════════════════════ */}
      <footer className="bg-[var(--rs-navy-deep)] py-3 text-center text-[14px] text-white/90">
        <a href="#" className="hover:underline">Accessibility</a>
        <span className="mx-3 opacity-50">|</span>
        <a href="#" className="hover:underline">Privacy policy</a>
        <span className="mx-3 opacity-50">|</span>
        <a href="#" className="hover:underline">Terms</a>
        <span className="mx-3 opacity-50">|</span>
        <span>© Malky Shapiro · Rengini Method</span>
      </footer>
    </div>
  );
}
