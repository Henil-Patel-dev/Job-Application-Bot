import { Link } from "react-router-dom";
import { Robot, ArrowLeft } from "@phosphor-icons/react";
import Footer from "../components/Footer";

export default function Terms() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 text-white flex items-center justify-center rounded-lg">
              <Robot weight="fill" size={20} />
            </div>
            <span className="font-bold text-lg text-slate-900">AutoApply Job</span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft size={16} /> Back to Home
          </Link>
        </div>
      </nav>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-sm space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-1">Legal</p>
            <h1 className="text-3xl font-extrabold text-slate-900">Terms &amp; Conditions</h1>
            <p className="text-sm text-slate-500 mt-1">Last updated: December 12, 2026</p>
          </div>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">1. Free Portfolio MVP</h2>
            <p>
              AutoApply Job is provided free of charge as a personal portfolio MVP, on an &ldquo;as-is&rdquo; and
              &ldquo;as-available&rdquo; basis without warranties or uptime guarantees.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">2. Auto-Apply &amp; User Responsibility</h2>
            <p>
              When you enable Auto-Apply or submit applications through AutoApply Job, you remain solely responsible
              for the accuracy of your resume, profile details, and compliance with any third-party job board or
              applicant tracking system (ATS) terms of service.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">3. AI-Generated Scores &amp; Content</h2>
            <p>
              Match scores, skill extractions, and AI-drafted cover letters are assistive estimates only. They do
              not guarantee interview callbacks, job offers, or factual perfection — always review generated content
              before submitting.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">4. Acceptable Use</h2>
            <p>
              You agree not to abuse API endpoints, attempt unauthorized access to other users&apos; data, or use the
              platform for spam or unlawful scraping.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">5. Contact</h2>
            <p>
              Questions about these terms? Reach out at{" "}
              <a href="mailto:support@autoapplyjob.app" className="text-indigo-600 font-medium hover:underline">
                support@autoapplyjob.app
              </a>.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
