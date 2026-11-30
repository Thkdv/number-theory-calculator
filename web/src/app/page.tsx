import Calculator from "@/components/Calculator";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { site } from "@/lib/site";

export default function Home() {
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6">
        <section className="pb-8 pt-12 sm:pb-10 sm:pt-16">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{site.title}</h1>
        </section>

        <Calculator />
      </main>
      <Footer />
    </>
  );
}
