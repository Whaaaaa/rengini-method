export default function FeaturedTestimonials() {
  return (
    <section
      id="featured-testimonials"
      className="px-6 py-20"
      style={{ background: "linear-gradient(135deg, var(--brand-navy-deep) 0%, var(--brand-navy) 100%)" }}
    >
      <div className="mx-auto max-w-4xl space-y-16">
        <div className="text-center">
          <span
            className="inline-block rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-widest"
            style={{ background: "var(--brand-gold)", color: "var(--brand-navy-deep)" }}
          >
            In their words
          </span>
        </div>

        {/* Parent testimonial */}
        <figure className="text-center">
          <p
            className="mx-auto max-w-2xl text-base font-semibold italic leading-relaxed md:text-lg"
            style={{ color: "rgba(255,255,255,0.75)" }}
          >
            At her first consultation, this mother told us: &ldquo;I don&rsquo;t think my son will be
            able to read, but I want to make sure I did everything for him.&rdquo;
            Today, she wrote us this, with tears:
          </p>
          <blockquote
            className="mt-8 text-3xl font-black leading-tight text-white md:text-5xl md:leading-tight"
          >
            &ldquo;Malky, I can&rsquo;t believe my son is reading accurately, with beautiful flow and
            confidently. It brings tears to my eyes.
            <span className="mt-6 block" style={{ color: "var(--brand-gold-soft)" }}>
              Thank you so much! I&rsquo;m blown away at the accuracy!! BH! Thank you so much for
              your unbelievable commitment and loyalty!&rdquo;
            </span>
          </blockquote>
          <figcaption
            className="mt-6 text-sm font-black uppercase tracking-widest"
            style={{ color: "var(--brand-teal)" }}
          >
            — Parent
          </figcaption>
        </figure>

        <div className="divider-gold mx-auto" />

        {/* Kriah specialist testimonial */}
        <figure className="text-center">
          <p
            className="mx-auto max-w-2xl text-base font-semibold italic leading-relaxed md:text-lg"
            style={{ color: "rgba(255,255,255,0.75)" }}
          >
            A Kriah specialist with 15 years of experience, after completing the teacher training
            and applying the method with several of her students, said:
          </p>
          <blockquote
            className="mt-8 text-3xl font-black leading-tight text-white md:text-5xl md:leading-tight"
          >
            &ldquo;The Rengini Method by Malky Shapiro is the only method I&rsquo;m using now,
            because I see the most efficient results. I&rsquo;m not using anything else right
            now.&rdquo;
          </blockquote>
          <figcaption
            className="mt-6 text-sm font-black uppercase tracking-widest"
            style={{ color: "var(--brand-teal)" }}
          >
            — Kriah Specialist, 15 years of experience
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
