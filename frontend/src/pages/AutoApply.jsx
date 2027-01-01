import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { FloppyDisk, Play, Spinner, Link as LinkIcon, CheckCircle, Copy, RocketLaunch } from "@phosphor-icons/react";
import { getMyProfile, updateMyProfile } from "../services/userService";
import { getAutoApplyQueue, runAutoApply, enqueueAutoApplyTask, getAutoApplyTasks, cancelAutoApplyTask, resumeAutoApplyTask } from "../services/applicationService";
import { Link } from "react-router-dom";
import SavedAnswers from "../components/SavedAnswers";
import { changedAnswers } from "../utils/answers";

// A task that already clicked submit may have gone through; the API asks for explicit
// confirmation before re-queuing it so a retry cannot silently create a duplicate.
async function resumeWithConfirm(taskId, payload) {
  try {
    return await resumeAutoApplyTask(taskId, payload);
  } catch (err) {
    if (err.data?.requiresConfirmation && window.confirm(`${err.message}\n\nRetry anyway?`)) {
      return resumeAutoApplyTask(taskId, { ...payload, confirmResubmit: true });
    }
    throw err;
  }
}

export default function AutoApply() {
  const navigate = useNavigate();
  const [active, setActive] = useState(false);
  const [mode, setMode] = useState("semi-auto");
  const [maxPerDay, setMaxPerDay] = useState(20);
  const [minMatchScore, setMinMatchScore] = useState(75);
  const [salaryPreference, setSalaryPreference] = useState(true);
  const [locationPreference, setLocationPreference] = useState(true);
  const [generateCoverLetters, setGenerateCoverLetters] = useState(true);
  const [notifications, setNotifications] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [queueLoading, setQueueLoading] = useState(false);
  const [queue, setQueue] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [runningAgent, setRunningAgent] = useState(false);
  
  const [selectedJob, setSelectedJob] = useState(null);
  const [applying, setApplying] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', linkedin: '' });
  
  const [userData, setUserData] = useState(null);
  
  const [expandedLogs, setExpandedLogs] = useState({});
  const toggleLogs = (id) => setExpandedLogs(prev => ({ ...prev, [id]: !prev[id] }));

  const [banner, setBanner] = useState(null);
  const [pollUntil, setPollUntil] = useState(0);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editFields, setEditFields] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [remember, setRemember] = useState(true);
  const [newField, setNewField] = useState({ label: '', value: '' });
  const [resumingTaskId, setResumingTaskId] = useState(null);
  const autoOpenedRef = useRef(new Set());

  useEffect(() => {
    Promise.all([
      getMyProfile(),
      getAutoApplyTasks().catch(() => [])
    ])
      .then(([data, tasksData]) => {
        setUserData(data);
        setTasks(tasksData);
        if (data.autoApply) {
          setAnswers(data.autoApply.answers ?? []);
          setActive(data.autoApply.active ?? false);
          setMode(data.autoApply.mode ?? "semi-auto");
          setMaxPerDay(data.autoApply.maxPerDay ?? 20);
          setMinMatchScore(data.autoApply.minMatchScore ?? 75);
          setSalaryPreference(data.autoApply.salaryPreference ?? true);
          setLocationPreference(data.autoApply.locationPreference ?? true);
          setGenerateCoverLetters(data.autoApply.generateCoverLetters ?? true);
          setNotifications(data.autoApply.notifications ?? true);
        }
      })
      .catch((err) => {
        console.error(err);
        localStorage.removeItem("isLoggedIn");
        navigate("/login");
      })
      .finally(() => setLoading(false));
  }, []);

  // Subscribe to SSE stream for real-time task status updates
  useEffect(() => {
    const API = import.meta.env.VITE_API_URL;
    const es = new EventSource(`${API}/auto-apply/stream`, { withCredentials: true });
    es.onmessage = (e) => {
      try {
        const { type, taskId, status, log, screenshotUrl, filledFields } = JSON.parse(e.data);
        if (type === 'task_created') {
          getAutoApplyTasks().then(setTasks).catch(console.error);
          return;
        }
        if (!taskId) return;
        setTasks(prev => prev.map(t => {
          if (t._id !== taskId) return t;
          const newLogs = [...(t.logs || [])];
          if (log) {
            newLogs.push({ message: log, timestamp: new Date().toISOString() });
          }
          return {
            ...t,
            status,
            logs: newLogs,
            ...(screenshotUrl ? { screenshotUrl } : {}),
            ...(Array.isArray(filledFields) ? { filledFields } : {}),
          };
        }));
      } catch (_) { /* malformed — ignore */ }
    };
    return () => es.close();
  }, []);


  // Poll fallback while tasks are active or right after Run Auto-Apply
  useEffect(() => {
    const hasActiveTasks = tasks.some(t => ['Queued', 'Applying'].includes(t.status));
    if (!hasActiveTasks && Date.now() >= pollUntil) return;
    const timer = setInterval(() => {
      getAutoApplyTasks().then(setTasks).catch(console.error);
      if (!tasks.some(t => ['Queued', 'Applying'].includes(t.status)) && Date.now() >= pollUntil) {
        setPollUntil(0);
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [tasks, pollUntil]);

  // Remove jobs from Candidate Queue once they have an active/submitted task
  useEffect(() => {
    if (!queue.length || !tasks.length) return;
    const activeJobIds = new Set(
      tasks
        .filter(t => ['Queued', 'Applying', 'User Action Required', 'Submitted'].includes(t.status))
        .map(t => String(t.job?._id || t.job))
    );
    if (queue.some(j => activeJobIds.has(String(j._id)))) {
      setQueue(prev => prev.filter(j => !activeJobIds.has(String(j._id))));
    }
  }, [tasks]);

  const persistAutoApplySettings = () =>
    updateMyProfile({
      autoApply: {
        active,
        mode,
        maxPerDay,
        minMatchScore,
        salaryPreference,
        locationPreference,
        generateCoverLetters,
        notifications,
      },
    });

  const handleSave = async () => {
    try {
      setSaving(true);
      await persistAutoApplySettings();
      setBanner({ type: 'success', text: 'Automation settings saved.' });
    } catch (err) {
      setBanner({ type: 'error', text: 'Failed to save: ' + err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadQueue = async () => {
    if (!active) {
      return setBanner({ type: 'error', text: 'Please activate the autonomous agent first.' });
    }
    try {
      setQueueLoading(true);
      await persistAutoApplySettings();
      const res = await getAutoApplyQueue();
      setQueue(res);
      setBanner({ type: 'info', text: `Found ${res.length} matching candidate job${res.length === 1 ? '' : 's'}.` });
    } catch (err) {
      setBanner({ type: 'error', text: 'Failed to load queue: ' + err.message });
    } finally {
      setQueueLoading(false);
    }
  };

  const handleRunAgent = async () => {
    if (!active) {
      return setBanner({ type: 'error', text: 'Please activate the autonomous agent first.' });
    }
    try {
      setRunningAgent(true);
      await persistAutoApplySettings();
      const res = await runAutoApply();
      setPollUntil(Date.now() + 15000);
      setBanner({ type: 'success', text: res.message || 'Auto-Apply Agent started — tasks will appear below automatically.' });
      getAutoApplyTasks().then(setTasks).catch(console.error);
    } catch (err) {
      setBanner({ type: 'error', text: 'Failed to start agent: ' + err.message });
    } finally {
      setRunningAgent(false);
    }
  };
  
  const handleCopy = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
  };
  
  const handleMarkAsApplied = async () => {
    try {
      setApplying(true);
      await enqueueAutoApplyTask(selectedJob._id);
      setBanner({ type: 'success', text: 'Task enqueued for auto application.' });
      setQueue(queue.filter(j => j._id !== selectedJob._id));
      setSelectedJob(null);
      const updatedTasks = await getAutoApplyTasks();
      setTasks(updatedTasks);
    } catch (err) {
      setBanner({ type: 'error', text: 'Failed to enqueue task: ' + err.message });
    } finally {
      setApplying(false);
    }
  };

  const openEditDrawer = (task) => {
    if (editingTaskId === task._id) {
      setEditingTaskId(null);
      return;
    }
    setEditingTaskId(task._id);
    const isMissing = (f) => Boolean(f.required) && !String(f.value || '').trim();
    const sorted = [...(task.filledFields || [])].sort((a, b) => Number(isMissing(b)) - Number(isMissing(a)));
    setEditFields(sorted.map(f => ({
      label: f.label,
      value: f.value || '',
      required: Boolean(f.required),
      fieldType: f.fieldType || 'text',
      options: Array.isArray(f.options) ? f.options : [],
    })));
    setNewField({ label: '', value: '' });
  };

  useEffect(() => {
    for (const id of Array.from(autoOpenedRef.current)) {
      const t = tasks.find(x => x._id === id);
      if (!t || t.status !== 'User Action Required') autoOpenedRef.current.delete(id);
    }
    if (editingTaskId) return;
    const first = tasks.find(
      t => t.status === 'User Action Required'
        && !autoOpenedRef.current.has(t._id)
        && (t.filledFields || []).some(f => f.required && !String(f.value || '').trim())
    );
    if (first) {
      autoOpenedRef.current.add(first._id);
      openEditDrawer(first);
    }
  }, [tasks, editingTaskId]);

  const handleSaveAndResume = async (taskId, modeOverride) => {
    try {
      setResumingTaskId(taskId);
      const combined = [...editFields];
      if (newField.label.trim()) {
        combined.push({ label: newField.label.trim(), value: newField.value });
      }
      const original = tasks.find((t) => t._id === taskId)?.filledFields;
      const toRemember = remember ? changedAnswers(original, combined) : [];
      await resumeWithConfirm(taskId, { fieldOverrides: combined, modeOverride, remember: toRemember });
      if (toRemember.length) {
        getMyProfile().then((u) => setAnswers(u.autoApply?.answers ?? [])).catch(() => {});
      }
      setEditingTaskId(null);
      setTasks(prev => prev.map(t => (
        t._id === taskId
          ? {
              ...t,
              status: 'Queued',
              filledFields: combined,
              logs: [...(t.logs || []), { message: 'Re-queued with edited form fields...', timestamp: new Date().toISOString() }],
            }
          : t
      )));
      setPollUntil(Date.now() + 15000);
      setBanner({ type: 'success', text: modeOverride === 'fully-auto' ? 'Task re-queued to submit with your edits.' : 'Task re-queued to re-fill in semi-auto mode.' });
    } catch (err) {
      setBanner({ type: 'error', text: 'Failed to update task: ' + err.message });
    } finally {
      setResumingTaskId(null);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading settings...</div>;
  }

  return (
    <div className="max-w-5xl mx-auto pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Auto Apply Agent</h1>
          <p className="text-slate-500 mt-2">
            Configure preferences and review candidate jobs before applying.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-medium text-sm">Autonomous Job Agent</span>
          <label className="relative inline-flex cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={() => setActive(!active)}
              className="peer sr-only"
            />
            <div className="w-12 h-7 bg-slate-300 rounded-full peer-checked:bg-indigo-600 transition" />
            <div className="absolute left-1 top-1 w-5 h-5 bg-white rounded-full transition peer-checked:translate-x-5" />
          </label>
          <span className={`text-sm font-semibold ${active ? "text-green-600" : "text-slate-400"}`}>
            {active ? "Active" : "Paused"}
          </span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-7 mt-7 mb-8">
        {banner && (
          <div className={`mb-5 px-4 py-3 rounded-xl text-sm flex items-center justify-between border ${
            banner.type === 'error'
              ? 'bg-red-50 text-red-700 border-red-200'
              : banner.type === 'success'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-indigo-50 text-indigo-700 border-indigo-200'
          }`}>
            <span>{banner.text}</span>
            <button onClick={() => setBanner(null)} className="text-xs font-semibold opacity-70 hover:opacity-100 ml-4">Dismiss</button>
          </div>
        )}
        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <label className="text-sm font-semibold text-slate-700">Maximum applications/day</label>
            <input
              type="number"
              value={maxPerDay}
              onChange={(e) => setMaxPerDay(Number(e.target.value))}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 mt-2 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            />
          </div>
          <div>
            <label className="text-sm font-semibold text-slate-700">Minimum AI Match Score</label>
            <input
              type="number"
              value={minMatchScore}
              onChange={(e) => setMinMatchScore(Number(e.target.value))}
              min="50"
              max="100"
              className="w-full border border-slate-200 rounded-xl px-4 py-3 mt-2 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            />
          </div>
        </div>

        <div className="mt-7">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Automation Mode</h3>
          <div className="grid sm:grid-cols-2 gap-3 mb-6">
            <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${mode === 'semi-auto' ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 hover:border-slate-300'}`}>
              <input type="radio" name="autoApplyMode" value="semi-auto" checked={mode === 'semi-auto'} onChange={() => setMode('semi-auto')} className="mt-0.5 text-indigo-600 focus:ring-indigo-600" />
              <div>
                <p className="text-sm font-medium text-slate-800">Semi-Auto</p>
                <p className="text-xs text-slate-500">Fill form & pause before submit for review</p>
              </div>
            </label>
            <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${mode === 'fully-auto' ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 hover:border-slate-300'}`}>
              <input type="radio" name="autoApplyMode" value="fully-auto" checked={mode === 'fully-auto'} onChange={() => setMode('fully-auto')} className="mt-0.5 text-indigo-600 focus:ring-indigo-600" />
              <div>
                <p className="text-sm font-medium text-slate-800">Fully-Auto</p>
                <p className="text-xs text-slate-500">Fill form & submit automatically</p>
              </div>
            </label>
          </div>

          <h3 className="text-sm font-semibold text-slate-700 mb-3">Application Preferences</h3>
          <div className="space-y-3">
            <label className="flex items-center gap-3 text-sm text-slate-600">
              <input type="checkbox" checked={salaryPreference} onChange={(e) => setSalaryPreference(e.target.checked)} className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-600" />
              Salary preference
            </label>
            <label className="flex items-center gap-3 text-sm text-slate-600">
              <input type="checkbox" checked={locationPreference} onChange={(e) => setLocationPreference(e.target.checked)} className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-600" />
              Location preference
            </label>
            <label className="flex items-center gap-3 text-sm text-slate-600">
              <input type="checkbox" checked={generateCoverLetters} onChange={(e) => setGenerateCoverLetters(e.target.checked)} className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-600" />
              Generate cover letters
            </label>
            <label className="flex items-center gap-3 text-sm text-slate-600">
              <input type="checkbox" checked={notifications} onChange={(e) => setNotifications(e.target.checked)} className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-600" />
              Application notifications
            </label>
          </div>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center mt-8 pt-6 border-t border-slate-100 gap-4">
          <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
            <button
              onClick={handleLoadQueue}
              disabled={queueLoading || !active}
              className="w-full sm:w-auto bg-green-100 text-green-700 px-6 py-3 rounded-xl flex items-center justify-center gap-2 font-medium hover:bg-green-200 transition disabled:opacity-50"
            >
              {queueLoading ? <Spinner className="animate-spin" size={18} /> : <Play size={18} weight="fill" />}
              Find Jobs for Me
            </button>
            <button
              onClick={handleRunAgent}
              disabled={runningAgent || !active}
              className="w-full sm:w-auto bg-slate-900 text-white px-6 py-3 rounded-xl flex items-center justify-center gap-2 font-medium hover:bg-slate-800 transition shadow-lg shadow-slate-900/20 disabled:opacity-50"
            >
              {runningAgent ? <Spinner className="animate-spin" size={18} /> : <RocketLaunch size={18} weight="fill" />}
              Run Auto-Apply
            </button>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full md:w-auto bg-indigo-600 text-white px-6 py-3 rounded-xl flex items-center justify-center gap-2 font-medium hover:bg-indigo-700 transition disabled:opacity-70"
          >
            {saving ? <Spinner className="animate-spin" size={18} /> : <FloppyDisk size={18} weight="fill" />}
            Save Settings
          </button>
        </div>
      </div>
      
      <SavedAnswers answers={answers} onChange={setAnswers} />

      {/* TASK STATUS PANEL */}
      {tasks.length > 0 && (
        <div className="mt-8">
          <h2 className="text-2xl font-bold mb-4">My Application Tasks</h2>
          <div className="space-y-3">
            {tasks.map(task => {
              const statusColors = {
                'Queued': 'bg-slate-100 text-slate-600',
                'Applying': 'bg-blue-100 text-blue-700',
                'Submitted': 'bg-green-100 text-green-700',
                'Failed': 'bg-red-100 text-red-700',
                'User Action Required': 'bg-amber-100 text-amber-700',
              };
              const badge = statusColors[task.status] || 'bg-slate-100 text-slate-600';
              const latestLog = task.logs?.length > 0 ? task.logs[task.logs.length - 1] : null;
              const missingReqCount = (task.filledFields || []).filter(f => f.required && !String(f.value || '').trim()).length;
              
              return (
                <div key={task._id} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-base text-slate-900">{task.job?.title || 'Unknown Job'}</h3>
                        {task.job?.source && (
                          <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full capitalize ${['greenhouse', 'lever'].includes(task.job.source) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                            {task.job.source}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-500 text-sm mt-0.5">{task.job?.company} • {task.job?.location}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {task.status === 'User Action Required' && missingReqCount > 0 && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-50 text-red-600">
                          {missingReqCount} required missing
                        </span>
                      )}
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${badge}`}>{task.status}</span>
                    </div>
                  </div>
                  
                  {/* Action Row & Inline Live Status */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mt-5 pt-4 border-t border-slate-100 gap-4">
                    <div className="flex items-center gap-3 overflow-hidden w-full sm:w-auto">
                      {['Queued', 'Applying'].includes(task.status) && (
                        <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse shrink-0" />
                      )}
                      <span className="text-sm text-slate-500 truncate max-w-xs md:max-w-md italic" title={latestLog?.message || 'Waiting for agent to initialize...'}>
                        {latestLog ? latestLog.message : 'Waiting for agent to initialize...'}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      {task.screenshotUrl && (
                        <a
                          href={`${import.meta.env.VITE_API_URL}/auto-apply/task/${task._id}/screenshot?v=${encodeURIComponent(task.screenshotUrl)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-indigo-600 hover:text-indigo-800 font-medium transition-colors"
                        >
                          {task.status === 'User Action Required' ? 'View Filled Form ↗' : 'View Receipt ↗'}
                        </a>
                      )}
                      {task.status === 'User Action Required' && task.job?.sourceUrl && (
                        <a
                          href={task.job.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-slate-600 hover:text-slate-900 font-medium transition-colors"
                        >
                          Open Form ↗
                        </a>
                      )}
                      {task.status === 'User Action Required' && task.filledFields?.length > 0 && (
                        <button
                          onClick={() => openEditDrawer(task)}
                          className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold transition-colors"
                        >
                          {editingTaskId === task._id ? 'Close Editor' : 'Edit Fields'}
                        </button>
                      )}
                      {task.status === 'User Action Required' && (
                        <button
                          onClick={async () => {
                            try {
                              await resumeWithConfirm(task._id);
                              setTasks(prev => prev.map(t => t._id === task._id ? { ...t, status: 'Queued' } : t));
                              setPollUntil(Date.now() + 15000);
                            } catch (err) {
                              setBanner({ type: 'error', text: 'Resume failed: ' + err.message });
                            }
                          }}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
                        >
                          Resume
                        </button>
                      )}
                      {['Queued', 'Applying', 'User Action Required'].includes(task.status) && (
                        <button
                          onClick={async () => {
                            try {
                              await cancelAutoApplyTask(task._id);
                              setTasks(prev => prev.map(t => t._id === task._id ? { ...t, isCancelled: true, status: 'Failed' } : t));
                            } catch (err) {
                              setBanner({ type: 'error', text: 'Cancel failed: ' + err.message });
                            }
                          }}
                          className="text-xs text-red-500 hover:text-red-700 font-medium transition-colors"
                        >
                          Cancel
                        </button>
                      )}
                      <button 
                        onClick={() => toggleLogs(task._id)}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-1 select-none bg-slate-50 hover:bg-slate-100 px-3 py-1.5 rounded-lg"
                      >
                        {expandedLogs[task._id] ? 'Hide Timeline' : 'View Timeline'}
                      </button>
                    </div>
                  </div>
                  
                  {/* Inline Edit Filled Form Drawer */}
                  {editingTaskId === task._id && task.status === 'User Action Required' && (
                    <div className="mt-4 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-slate-700">Edit Filled Form Fields</p>
                        {task.screenshotUrl && (
                          <a
                            href={`${import.meta.env.VITE_API_URL}/auto-apply/task/${task._id}/screenshot?v=${encodeURIComponent(task.screenshotUrl)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-indigo-600 hover:underline font-medium"
                          >
                            Compare Screenshot ↗
                          </a>
                        )}
                      </div>
                      <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                        {editFields.map((field, idx) => {
                          const isMissing = field.required && !String(field.value || '').trim();
                          return (
                            <div key={idx}>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                {field.label}
                                {field.required && <span className="text-red-500 ml-1">*</span>}
                              </label>
                              {field.fieldType === 'file' ? (
                                <p className={`px-3 py-2 text-xs rounded-lg border ${isMissing ? 'bg-red-50 border-red-200 text-red-600' : 'bg-white border-slate-200 text-slate-600'}`}>
                                  {field.value || 'No resume PDF attached — upload one on the Resume page.'}
                                </p>
                              ) : field.options?.length > 0 ? (
                                <select
                                  value={field.value}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setEditFields(prev => prev.map((f, i) => (i === idx ? { ...f, value: val } : f)));
                                  }}
                                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:border-indigo-400 outline-none ${isMissing ? 'border-red-300 bg-red-50/40' : 'border-slate-200'}`}
                                >
                                  <option value="">Select an option...</option>
                                  {field.options.map((opt) => (
                                    <option key={opt} value={opt}>{opt}</option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  value={field.value}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setEditFields(prev => prev.map((f, i) => (i === idx ? { ...f, value: val } : f)));
                                  }}
                                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:border-indigo-400 outline-none ${isMissing ? 'border-red-300 bg-red-50/40' : 'border-slate-200'}`}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <div className="pt-2 border-t border-slate-200 grid sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="Add field label / question"
                          value={newField.label}
                          onChange={(e) => setNewField(prev => ({ ...prev, label: e.target.value }))}
                          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-400 outline-none"
                        />
                        <input
                          type="text"
                          placeholder="Value"
                          value={newField.value}
                          onChange={(e) => setNewField(prev => ({ ...prev, value: e.target.value }))}
                          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-400 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newField.label.trim()) return;
                            setEditFields(prev => [...prev, { label: newField.label.trim(), value: newField.value }]);
                            setNewField({ label: '', value: '' });
                          }}
                          className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100"
                        >
                          + Add Field
                        </button>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-slate-600">
                        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                        Remember my edits for the same questions next time
                      </label>
                      <div className="flex flex-wrap gap-2 pt-2">
                        <button
                          disabled={resumingTaskId === task._id}
                          onClick={() => handleSaveAndResume(task._id, 'semi-auto')}
                          className="px-4 py-2 text-xs font-semibold rounded-lg border border-indigo-600 text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
                        >
                          Save & Re-Fill (Semi-Auto)
                        </button>
                        <button
                          disabled={resumingTaskId === task._id || editFields.some(f => f.required && f.fieldType !== 'file' && !String(f.value || '').trim())}
                          onClick={() => handleSaveAndResume(task._id, 'fully-auto')}
                          className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          Save & Submit
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Soft Timeline Accordion */}
                  <div 
                    className={`grid transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      expandedLogs[task._id] ? "grid-rows-[1fr] opacity-100 mt-4" : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="bg-slate-50 rounded-xl p-5 border border-slate-100 max-h-[250px] overflow-y-auto">
                        <div className="flex flex-col relative ml-2">
                          {/* Vertical line connecting dots */}
                          <div className="absolute left-[7px] top-3 bottom-3 w-px bg-slate-200"></div>
                          
                          {task.logs?.length > 0 ? (
                            task.logs.map((l, i) => {
                              const isLatest = i === task.logs.length - 1;
                              const isPulsing = isLatest && ['Queued', 'Applying'].includes(task.status);
                              return (
                                <div key={i} className="flex gap-4 relative z-10 mb-4 last:mb-0 items-start">
                                  <div className={`w-4 h-4 rounded-full border-[3px] border-slate-50 shrink-0 mt-0.5 ${
                                    isPulsing ? 'bg-indigo-500 ring-2 ring-indigo-200 animate-pulse' : 'bg-slate-300'
                                  }`} />
                                  <div className="flex flex-col pt-0.5">
                                    <span className={`text-[13px] ${isLatest ? 'text-slate-900 font-semibold' : 'text-slate-600'}`}>
                                      {l.message}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-medium tracking-wide mt-0.5">
                                      {new Date(l.timestamp).toLocaleTimeString([], { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                    </span>
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            <div className="flex gap-4 relative z-10">
                              <div className="w-4 h-4 rounded-full border-[3px] border-slate-50 shrink-0 mt-0.5 bg-slate-200" />
                              <span className="text-sm text-slate-500 italic pt-0.5">Waiting for task start...</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CANDIDATE QUEUE */}
      {queue.length > 0 && (
        <div className="mt-8">
          <h2 className="text-2xl font-bold mb-4">Candidate Queue</h2>
          <div className="space-y-4">
            {queue.map(job => (
              <div key={job._id} className="bg-white border rounded-2xl p-5 flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-lg">{job.title}</h3>
                    {job.source && (
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full capitalize ${['greenhouse', 'lever'].includes(job.source) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                        {job.source}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500 text-sm mt-1">{job.company} • {job.location}</p>
                  <span className="inline-block mt-3 px-3 py-1 bg-green-50 text-green-700 rounded-full text-xs font-semibold">
                    Match: {job.matchScore}%
                  </span>
                </div>
                <button 
                  onClick={() => {
                    setSelectedJob(job);
                    setFormData({
                      name: userData?.name || '',
                      email: userData?.email || '',
                      phone: userData?.phone || '',
                      linkedin: 'https://linkedin.com/in/example'
                    });
                  }}
                  className="px-5 py-2.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-xl font-medium transition"
                >
                  Review & Apply
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {/* PRE-FILL MODAL */}
      {selectedJob && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto flex flex-col shadow-2xl">
            <div className="p-6 border-b flex justify-between items-center sticky top-0 bg-white">
              <div>
                <h3 className="text-xl font-bold">Apply to {selectedJob.company}</h3>
                <p className="text-sm text-slate-500">{selectedJob.title}</p>
              </div>
              <button onClick={() => setSelectedJob(null)} className="text-slate-400 hover:text-slate-700">Close</button>
            </div>
            
            <div className="p-6 space-y-5">
              <div className="bg-amber-50 border border-amber-100 text-amber-800 p-4 rounded-xl text-sm leading-relaxed">
                <strong>Quick-Copy &amp; Auto-Apply:</strong> Copy your profile details below to fill out the form manually, or click <strong>Mark as Applied</strong> to enqueue this job for the Auto-Apply worker.
              </div>
              
              <div className="flex gap-4 items-center">
                <a href={selectedJob.sourceUrl || '#'} target="_blank" rel="noreferrer" 
                   className="bg-slate-900 text-white px-5 py-3 rounded-xl font-medium inline-flex items-center gap-2 hover:bg-slate-800">
                   Open Application Form ↗
                </a>
                <span className="text-sm text-slate-500">Opens in new tab</span>
              </div>
              
              <hr />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Full Name</label>
                  <div className="flex gap-2">
                    <input value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="w-full border rounded-lg px-3 py-2 bg-slate-50 text-sm focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 outline-none" />
                    <button onClick={() => handleCopy(formData.name)} className="p-2 border rounded-lg hover:bg-slate-100 text-slate-500"><Copy size={18} weight="bold"/></button>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Email</label>
                  <div className="flex gap-2">
                    <input value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} className="w-full border rounded-lg px-3 py-2 bg-slate-50 text-sm focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 outline-none" />
                    <button onClick={() => handleCopy(formData.email)} className="p-2 border rounded-lg hover:bg-slate-100 text-slate-500"><Copy size={18} weight="bold"/></button>
                  </div>
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">Phone</label>
                  <div className="flex gap-2">
                    <input value={formData.phone} onChange={(e) => setFormData({...formData, phone: e.target.value})} className="w-full border rounded-lg px-3 py-2 bg-slate-50 text-sm focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 outline-none" />
                    <button onClick={() => handleCopy(formData.phone)} className="p-2 border rounded-lg hover:bg-slate-100 text-slate-500"><Copy size={18} weight="bold"/></button>
                  </div>
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">LinkedIn / Portfolio</label>
                  <div className="flex gap-2">
                    <input value={formData.linkedin} onChange={(e) => setFormData({...formData, linkedin: e.target.value})} className="w-full border rounded-lg px-3 py-2 bg-slate-50 text-sm focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 outline-none" />
                    <button onClick={() => handleCopy(formData.linkedin)} className="p-2 border rounded-lg hover:bg-slate-100 text-slate-500"><Copy size={18} weight="bold"/></button>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl mt-4">
                <div>
                  <h4 className="font-semibold text-sm">Cover Letter Generator</h4>
                  <p className="text-xs text-slate-500">Go to the AI Cover Letter tool to draft a letter for this specific job.</p>
                </div>
                <Link to={`/cover-letter?jobId=${selectedJob._id}`} className="text-indigo-600 font-medium text-sm flex items-center gap-1 hover:underline">
                  <LinkIcon size={16} weight="bold"/> Open Generator
                </Link>
              </div>
            </div>
            
            <div className="p-6 border-t bg-slate-50 mt-auto flex justify-end gap-3 sticky bottom-0">
              <button 
                onClick={() => setSelectedJob(null)}
                className="px-5 py-2.5 rounded-xl font-medium text-slate-600 hover:bg-slate-200 transition"
              >
                Cancel
              </button>
              <button 
                onClick={handleMarkAsApplied}
                disabled={applying}
                className="px-5 py-2.5 rounded-xl font-medium bg-green-600 text-white hover:bg-green-700 transition flex items-center gap-2 disabled:opacity-70"
              >
                {applying ? <Spinner className="animate-spin" size={18}/> : <CheckCircle size={20} weight="fill"/>}
                Mark as Applied
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
