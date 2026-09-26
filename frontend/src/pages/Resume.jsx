import { useRef, useState, useEffect } from "react";
import { Upload, Sparkles } from "lucide-react";
import { uploadResume, getMyResume } from "../services/resumeService";
import { updateMyProfile } from "../services/userService";

export default function Resume() {
  const fileInputRef = useRef(null);
  const [resumeName, setResumeName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [detectedSkills, setDetectedSkills] = useState([]);
  const [extractedText, setExtractedText] = useState("");
  const [extractedProfile, setExtractedProfile] = useState(null);
  const score = detectedSkills.length > 0 ? Math.min(100, detectedSkills.length * 5) : 0;
  const circumference = 2 * Math.PI * 40;
  const offset = circumference - (score / 100) * circumference;

  const analysis = [
    ["Skills Detected", detectedSkills.length.toString()],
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

    if (file.type !== "application/pdf" || file.size > 5 * 1024 * 1024) {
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

  return (
    <div className="max-w-6xl mx-auto">

      <h1 className="text-3xl font-bold">
        Resume
      </h1>

      <p className="text-slate-500 mt-2">
        Upload your resume and let our AI analyze it for better matches.
      </p>

      <div className="grid lg:grid-cols-3 gap-5 mt-7">

        <div className="lg:col-span-2 space-y-5">

          <div className="bg-white border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-blue-300 transition">
            <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
              <Upload size={26} />
            </div>

            <h2 className="text-lg font-bold mt-4">
              Drag &amp; drop your resume here
            </h2>

            <p className="text-sm text-slate-500 mt-1">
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
              className="bg-blue-600 text-white px-6 py-2.5 rounded-xl mt-5 font-medium hover:bg-blue-700 transition disabled:opacity-50"
            >
              {loading ? "Uploading..." : "Choose File"}
            </button>

            {resumeName && <p className="text-sm text-green-600 mt-3">Uploaded: {resumeName}</p>}
            {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
          </div>

          {extractedProfile && (
            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-6">
              <h3 className="font-bold text-lg text-indigo-900 mb-2">Profile Details Found</h3>
              <p className="text-sm text-indigo-700 mb-4">We extracted the following details from your resume. Would you like to update your profile with them?</p>
              <div className="text-sm space-y-1 mb-4 text-indigo-800 bg-white p-4 rounded-xl border border-indigo-100">
                <p><strong>Name:</strong> {extractedProfile.name}</p>
                <p><strong>Phone:</strong> {extractedProfile.phone}</p>
                <p><strong>Location:</strong> {extractedProfile.location}</p>
                <p><strong>Headline:</strong> {extractedProfile.headline}</p>
                <p><strong>About:</strong> {extractedProfile.about}</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={async () => {
                    try {
                      await updateMyProfile(extractedProfile);
                      alert("Profile updated successfully!");
                      setExtractedProfile(null);
                    } catch (err) {
                      alert("Failed to update profile: " + err.message);
                    }
                  }}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition"
                >
                  Update Profile
                </button>
                <button
                  onClick={() => setExtractedProfile(null)}
                  className="bg-white text-indigo-600 border border-indigo-200 px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-50 transition"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h3 className="font-bold text-lg mb-4">
              Detected Skills
            </h3>

            {detectedSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {detectedSkills.map((skill) => (
                  <span
                    key={skill}
                    className="text-xs font-medium bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No skills detected yet.</p>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles size={18} className="text-blue-600" />

              <h3 className="font-bold text-lg">
                Extracted Text Preview
              </h3>
            </div>

            <p className="text-sm text-slate-600 leading-7">
              {extractedText 
                ? extractedText.substring(0, 300) + (extractedText.length > 300 ? "..." : "")
                : "Upload a resume to see extracted text."}
            </p>
          </div>

        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 h-fit">
          <h3 className="font-bold text-lg mb-1">
            AI Resume Analysis
          </h3>

          <div className="flex flex-col items-center py-4">
            <div className="relative w-28 h-28">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 90 90">
                <circle
                  cx="45"
                  cy="45"
                  r="40"
                  fill="none"
                  stroke="#eef2f7"
                  strokeWidth="7"
                />
                <circle
                  cx="45"
                  cy="45"
                  r="40"
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={offset}
                />
              </svg>

              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold text-slate-800">
                  {score}%
                </span>
              </div>
            </div>

            <p className="text-sm font-medium text-blue-600 mt-3">
              Resume Score
            </p>
          </div>

          <div className="space-y-3 mt-2">
            {analysis.map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between items-center text-sm border-t border-slate-100 pt-3 first:border-t-0 first:pt-0"
              >
                <span className="text-slate-500">
                  {label}
                </span>

                <span className="font-semibold text-slate-800">
                  {value}
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
