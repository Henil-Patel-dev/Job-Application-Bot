import { Link } from "react-router-dom";
import { Robot, ArrowLeft } from "@phosphor-icons/react";
import Footer from "../components/Footer";

export default function Privacy() {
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
            <h1 className="text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
            <p className="text-sm text-slate-500 mt-1">Last updated: December 12, 2026</p>
          </div>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">1. Overview</h2>
            <p>
              AutoApply Job is a free, personal portfolio MVP for job matching and application tracking.
              This policy explains what data we collect, how it is processed, and how you can request deletion.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">2. Information We Collect</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Account details:</strong> Name, email address, and OAuth provider ID if you sign in with Google or GitHub.</li>
              <li><strong>Resumes &amp; Documents:</strong> PDF resumes and supplementary vault documents you upload, stored via Cloudinary and MongoDB.</li>
              <li><strong>Job &amp; Application Data:</strong> Saved preferences, match scores, application statuses, and Auto-Apply task logs.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">3. Third-Party AI &amp; Infrastructure</h2>
            <p>
              To extract resume skills, compute semantic match scores, and draft cover letters, extracted resume text
              and job descriptions are sent to the <strong>Google Gemini API</strong>. Uploaded files are hosted on{" "}
              <strong>Cloudinary</strong> and application metadata is stored in <strong>MongoDB</strong>.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">4. Browser Storage &amp; Cookies</h2>
            <p>
              AutoApply Job uses an <code className="px-1 py-0.5 bg-slate-100 rounded text-xs">httpOnly</code> session cookie
              strictly for authentication and <code className="px-1 py-0.5 bg-slate-100 rounded text-xs">localStorage</code>{" "}
              for basic profile display state. We do not use third-party advertising or tracking cookies.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">5. Data Deletion &amp; Contact</h2>
            <p>
              To request deletion of your account, uploaded resumes, or application history, email{" "}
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
