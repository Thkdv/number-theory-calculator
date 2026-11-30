import Calculator from "@/components/Calculator";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { site } from "@/lib/site";

export default function Home() {
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6">
        <section className="pb-10 pt-14 sm:pt-20">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.18em] text-accent">
            Number theory · Step by step
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{site.title}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            Pick a tool, enter your numbers, and get the answer with the complete working: every division,
            substitution and check.
          </p>
        </section>

        <Calculator />
      </main>
      <Footer />
    </>
  );
}
