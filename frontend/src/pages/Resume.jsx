import { useRef, useState, useEffect } from "react";
import { UploadSimple, FilePdf, Sparkle, CheckCircle, WarningCircle, MagicWand } from "@phosphor-icons/react";
import { uploadResume, getMyResume, updateResumeSkills } from "../services/resumeService";
import { updateMyProfile } from "../services/userService";

export default function Resume() {
  const fileInputRef = useRef(null);
  const [resumeName, setResumeName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [detectedSkills, setDetectedSkills] = useState([]);
  const [skillInput, setSkillInput] = useState("");
  const [savingSkills, setSavingSkills] = useState(false);
  const [extractedText, setExtractedText] = useState("");
  const [extractedProfile, setExtractedProfile] = useState(null);
  
  const score = detectedSkills.length > 0 ? Math.min(100, detectedSkills.length * 5) : 0;
  const circumference = 2 * Math.PI * 40;
  const offset = circumference - (score / 100) * circumference;

  const analysis = [
    ["Skills Detected", detectedSkills.length > 0 ? detectedSkills.length.toString() : "—"],
    ["ATS Friendly", detectedSkills.length > 0 ? "Yes" : "Upload resume"],
    ["Text Extracted", extractedText.length > 0 ? "Yes" : "No"],
    ["Profile Auto-fill", extractedProfile ? "Available" : "—"],
  ];

  useEffect(() => {
    const fetchResume = async () => {
      try {
        const data = await getMyResume();
        if (data && data._id) {
          setResumeName(data.fileUrl ? data.fileUrl.split('/').pop() : "Uploaded Resume");
          if (data.skills) setDetectedSkills(data.skills);
          if (data.extractedText) setExtractedText(data.extractedText);
        }
      } catch (err) {
        console.error("Failed to load resume", err);
      }
    };
    fetchResume();
  }, []);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf || file.size > 5 * 1024 * 1024) {
      setError("Choose a PDF file smaller than 5MB.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const data = await uploadResume(file);
      setResumeName(file.name);
      if (data.skills) setDetectedSkills(data.skills);
      if (data.extractedText) setExtractedText(data.extractedText);
      if (data.extractedProfile) setExtractedProfile(data.extractedProfile);
    } catch (err) {
      setError(err.message || "Failed to upload resume.");
    } finally {
      setLoading(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      // Create a mock event to reuse handleFile
      handleFile({ target: { files: [e.dataTransfer.files[0]] } });
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Resume Vault
        </h1>
        <p className="text-slate-500 mt-1.5 text-sm">
          Upload your resume and let our AI engine analyze it for semantic matches.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mt-6">
        
        {/* Main Content Area */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Upload Zone */}
          <div 
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            className={`
              relative overflow-hidden group
              bg-white border-2 border-dashed ${error ? 'border-red-300 bg-red-50/30' : 'border-indigo-200 hover:border-indigo-400 hover:bg-indigo-50/30'}
              rounded-2xl p-10 text-center transition-all duration-300
            `}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-white/50 to-transparent pointer-events-none" />
            
            <div className="relative z-10 flex flex-col items-center justify-center">
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-5 shadow-sm transition-transform duration-300 group-hover:-translate-y-1 ${error ? 'bg-red-100 text-red-600' : 'bg-indigo-100 text-indigo-600'}`}>
                {error ? <WarningCircle size={32} weight="fill" /> : <UploadSimple size={32} weight="bold" />}
              </div>

              <h2 className="text-lg font-semibold text-slate-900">
                Drag & drop your resume here
              </h2>
              <p className="text-sm text-slate-500 mt-1 mb-6">
                PDF only (max 5MB)
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                onChange={handleFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 transition shadow-sm shadow-indigo-600/20 disabled:opacity-50 flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Parsing Document...
                  </>
                ) : (
                  <>Browse Files</>
                )}
              </button>

              {resumeName && !error && (
                <div className="mt-5 flex items-center justify-center gap-2 text-sm font-medium text-emerald-700 bg-emerald-50 px-4 py-2 rounded-full border border-emerald-100">
                  <FilePdf size={18} weight="fill" className="text-emerald-500" />
                  {resumeName}
                </div>
              )}
              {error && (
                <p className="text-sm font-medium text-red-600 mt-4 bg-red-50 px-4 py-2 rounded-lg inline-block">
                  {error}
                </p>
              )}
            </div>
          </div>

          {/* Profile Auto-fill Suggestion */}
          {extractedProfile && (
            <div className="bg-indigo-600 border border-indigo-500 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden animate-in slide-in-from-bottom-4 duration-500">
              <div className="absolute top-0 right-0 -mr-16 -mt-16 text-white/10">
                <MagicWand size={140} weight="fill" />
              </div>
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkle size={20} weight="fill" className="text-indigo-200" />
                  <h3 className="font-semibold text-lg text-white">Profile Details Found</h3>
                </div>
                <p className="text-sm text-indigo-100 mb-5 max-w-xl leading-relaxed">
                  We extracted the following details from your resume. Would you like to update your profile with them for better auto-apply accuracy?
                </p>
                
                <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-5 mb-5 grid sm:grid-cols-2 gap-4">
                  <div>
                    <span className="block text-xs uppercase tracking-wider text-indigo-200 font-semibold mb-1">Name</span>
                    <span className="font-medium">{extractedProfile.name || '—'}</span>
                  </div>
                  <div>
                    <span className="block text-xs uppercase tracking-wider text-indigo-200 font-semibold mb-1">Phone</span>
                    <span className="font-medium">{extractedProfile.phone || '—'}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="block text-xs uppercase tracking-wider text-indigo-200 font-semibold mb-1">Location</span>
                    <span className="font-medium">{extractedProfile.location || '—'}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="block text-xs uppercase tracking-wider text-indigo-200 font-semibold mb-1">Headline</span>
                    <span className="font-medium">{extractedProfile.headline || '—'}</span>
                  </div>
                </div>
                
                <div className="flex gap-3">
                  <button
                    onClick={async () => {
                      try {
                        await updateMyProfile(extractedProfile);
                        setExtractedProfile(null);
                      } catch (err) {
                        alert("Failed to update profile: " + err.message);
                      }
                    }}
                    className="bg-white text-indigo-700 px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-50 transition shadow-sm"
                  >
                    Apply to Profile
                  </button>
                  <button
                    onClick={() => setExtractedProfile(null)}
                    className="bg-indigo-700/50 text-white border border-indigo-400 px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 transition"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Detected Skills (editable) */}
          <div className="bg-white border border-slate-200/60 shadow-sm rounded-2xl p-6 space-y-4">
            <h3 className="font-semibold text-slate-900 text-lg flex items-center gap-2">
              <CheckCircle size={20} className="text-indigo-600" weight="fill" />
              Detected Skills Vector
            </h3>

            {detectedSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {detectedSkills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    disabled={savingSkills}
                    title="Click to remove"
                    onClick={async () => {
                      const next = detectedSkills.filter((s) => s !== skill);
                      setSavingSkills(true);
                      try {
                        await updateResumeSkills(next);
                        setDetectedSkills(next);
                      } catch (e) {
                        setError(e.message);
                      } finally {
                        setSavingSkills(false);
                      }
                    }}
                    className="text-xs font-semibold bg-indigo-50 border border-indigo-100 text-indigo-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 px-3 py-1.5 rounded-full transition-colors"
                  >
                    {skill} ×
                  </button>
                ))}
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-5 text-center">
                <p className="text-sm text-slate-500 font-medium">No skills mapped.</p>
                <p className="text-xs text-slate-400 mt-1">Upload a resume to extract your skill taxonomy.</p>
              </div>
            )}

            {resumeName && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const val = skillInput.trim();
                  if (!val || detectedSkills.some((s) => s.toLowerCase() === val.toLowerCase())) return;
                  const next = [...detectedSkills, val];
                  setSavingSkills(true);
                  try {
                    await updateResumeSkills(next);
                    setDetectedSkills(next);
                    setSkillInput("");
                  } catch (err) {
                    setError(err.message);
                  } finally {
                    setSavingSkills(false);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  placeholder="Add missing skill (e.g. FastAPI, PostgreSQL)"
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none"
                />
                <button
                  type="submit"
                  disabled={savingSkills}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  Add
                </button>
              </form>
            )}
          </div>

          {/* Extracted Text */}
          <div className="bg-white border border-slate-200/60 shadow-sm rounded-2xl p-6">
            <h3 className="font-semibold text-slate-900 text-lg mb-4 flex items-center gap-2">
              <Sparkle size={20} className="text-indigo-600" weight="fill" />
              Extracted Semantic Data
            </h3>

            {extractedText ? (
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-5">
                <p className="text-sm text-slate-600 leading-relaxed font-mono text-[13px]">
                  {extractedText.substring(0, 500)}
                  {extractedText.length > 500 && (
                    <span className="text-slate-400">... [truncated for preview]</span>
                  )}
                </p>
              </div>
            ) : (
               <div className="bg-slate-50 border border-slate-100 rounded-xl p-5 text-center">
                <p className="text-sm text-slate-500 font-medium">No text data available.</p>
              </div>
            )}
          </div>

        </div>

        {/* Sidebar / Stats */}
        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200/60 shadow-sm rounded-2xl p-6 sticky top-6">
            <h3 className="font-semibold text-lg text-slate-900 mb-6">
              AI Analysis Health
            </h3>

            <div className="flex flex-col items-center pb-6 border-b border-slate-100 mb-6">
              <div className="relative w-32 h-32 mb-4">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 90 90">
                  <circle
                    cx="45"
                    cy="45"
                    r="40"
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth="8"
                  />
                  <circle
                    cx="45"
                    cy="45"
                    r="40"
                    fill="none"
                    stroke="#4f46e5"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    style={{ transition: "stroke-dashoffset 1s ease-in-out" }}
                  />
                </svg>

                <div className="absolute inset-0 flex items-center justify-center flex-col">
                  <span className="text-3xl font-bold tracking-tight text-slate-800" style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
                    {score}%
                  </span>
                </div>
              </div>

              <div className="text-center">
                <p className="text-sm font-bold text-indigo-600 uppercase tracking-wide">
                  Match Readiness
                </p>
                <p className="text-xs text-slate-400 mt-1">Based on extracted skills</p>
              </div>
            </div>

            <div className="space-y-4">
              {analysis.map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between items-center"
                >
                  <span className="text-sm font-medium text-slate-500">
                    {label}
                  </span>
                  <span className="text-sm font-semibold text-slate-900">
                    {value}
                  </span>
                </div>
              ))}
            </div>
            
            <div className="mt-8 bg-indigo-50 rounded-xl p-4 border border-indigo-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-800 mb-2">How this works</h4>
              <p className="text-xs text-indigo-700/80 leading-relaxed">
                Your PDF text and extracted skills are matched against job requirements, with Google Gemini providing semantic scoring and profile auto-fill when needed.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
