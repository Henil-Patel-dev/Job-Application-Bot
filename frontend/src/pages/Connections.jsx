import { useState } from "react";
import { CircleNotch, ShieldCheck, Link as LinkIcon } from "@phosphor-icons/react";

export default function Connections() {
  const [showProxyModal, setShowProxyModal] = useState(false);
  const [proxyStatus, setProxyStatus] = useState("");
  const [ws, setWs] = useState(null);

  const startProxyLogin = () => {
    setShowProxyModal(true);
    setProxyStatus("Connecting to headless browser...");
    const socket = new WebSocket('ws://localhost:4000');
    
    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'status') {
        setProxyStatus(data.message);
      } else if (data.type === 'success') {
        setProxyStatus("Successfully logged in! Session cookies saved.");
        setTimeout(() => {
          setShowProxyModal(false);
          socket.close();
        }, 2000);
      }
    };
    
    socket.onopen = () => {
      socket.send(JSON.stringify({ action: 'start_login', platform: 'linkedin' }));
    };
    
    setWs(socket);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Connections</h1>
        <p className="text-slate-500 mt-1.5 text-sm">
          Link your external accounts securely to allow the autonomous agent to apply to jobs on your behalf.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* LinkedIn Connection Card */}
        <div className="bg-white border border-slate-200/60 shadow-sm rounded-2xl p-6 hover:shadow-md transition duration-200 group">
          <div className="flex items-start justify-between mb-6">
            <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-xl flex items-center justify-center font-bold text-xl shadow-sm group-hover:scale-105 transition-transform">
              in
            </div>
            <span className="px-3 py-1 bg-slate-100 text-slate-600 text-xs font-semibold rounded-full">
              Required
            </span>
          </div>
          <h3 className="font-semibold text-lg text-slate-900 mb-2">LinkedIn</h3>
          <p className="text-sm text-slate-500 mb-6 h-10">
            Connect your LinkedIn account via secure proxy to allow AI Auto Apply without triggering CAPTCHAs.
          </p>
          <button 
            onClick={startProxyLogin} 
            className="w-full py-2.5 bg-white border border-slate-200 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 text-slate-700 text-sm font-medium rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
          >
            <LinkIcon size={16} weight="bold" />
            Connect Account
          </button>
        </div>

        {/* Future Integrations */}
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-6 opacity-70">
          <div className="flex items-start justify-between mb-6">
            <div className="w-12 h-12 bg-slate-200 text-slate-500 rounded-xl flex items-center justify-center font-bold text-xl">
              G
            </div>
            <span className="px-3 py-1 bg-slate-200 text-slate-500 text-xs font-semibold rounded-full uppercase tracking-wider">
              Coming Soon
            </span>
          </div>
          <h3 className="font-semibold text-lg text-slate-900 mb-2">Glassdoor</h3>
          <p className="text-sm text-slate-500 mb-6 h-10">
            Automatically cross-reference company ratings and reviews for matched jobs.
          </p>
          <button 
            disabled
            className="w-full py-2.5 bg-slate-200 text-slate-400 text-sm font-medium rounded-xl cursor-not-allowed"
          >
            Not Available
          </button>
        </div>
      </div>

      {showProxyModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-slate-900">LinkedIn Proxy Connect</h2>
              <button onClick={() => { ws?.close(); setShowProxyModal(false); }} className="text-slate-400 hover:text-slate-600 transition bg-slate-100 hover:bg-slate-200 p-1.5 rounded-lg">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13 1L1 13M1 1L13 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>
            </div>
            
            <div className="aspect-video bg-slate-900 rounded-xl flex flex-col items-center justify-center text-slate-300 mb-6 relative overflow-hidden shadow-inner">
              <CircleNotch className="animate-spin mb-4 text-indigo-400" size={36} />
              <p className="font-mono text-xs tracking-tight">{proxyStatus}</p>
              
              <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-slate-950 to-transparent pointer-events-none"></div>
              <div className="absolute bottom-3 text-center w-full">
                <span className="text-[10px] uppercase tracking-wider font-semibold bg-black/60 text-slate-400 px-3 py-1 rounded-full backdrop-blur-md border border-white/10">
                  Remote Session Active
                </span>
              </div>
            </div>

            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3">
              <ShieldCheck size={20} className="text-indigo-600 shrink-0 mt-0.5" weight="fill" />
              <div>
                <h4 className="font-semibold text-indigo-900 text-sm mb-1">Secure Proxy Authentication</h4>
                <p className="text-xs text-indigo-700/80 leading-relaxed">
                  You are interacting with a remote headless browser. Your session cookies are encrypted and stored to bypass CAPTCHAs during auto-apply. We do not store your raw password.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
