import { Link } from "react-router-dom";
import { Robot } from "@phosphor-icons/react";

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-400 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6 mb-8 border-b border-slate-800 pb-8">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-500 text-white flex items-center justify-center rounded-lg">
              <Robot weight="fill" size={20} />
            </div>
            <span className="font-bold text-lg text-white">AutoApply Job</span>
          </Link>
          <div className="flex flex-wrap justify-center gap-6 text-sm">
            <Link to="/" className="hover:text-white transition-colors">Home</Link>
            <a href="/#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="/#faq" className="hover:text-white transition-colors">FAQ</a>
            <a href="mailto:support@autoapplyjob.app" className="hover:text-white transition-colors">Contact</a>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-sm">
          <p>© {new Date().getFullYear()} AutoApply Job. Free portfolio MVP.</p>
          <div className="flex gap-6">
            <Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-white transition-colors">Terms &amp; Conditions</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
