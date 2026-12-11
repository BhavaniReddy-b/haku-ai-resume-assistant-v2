import { useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Copy, Loader2, Target, XCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { analyzeResumeWithAI } from '../lib/apiClient';
import type { AnalysisReport, ResumeData } from '../types/resume';

interface MatcherViewProps {
  resumes: ResumeData[];
  initialReport?: AnalysisReport | null;
  onReportCreated: (
    report: Omit<AnalysisReport, 'id' | 'ownerId' | 'createdAt'>,
    resumeId?: string
  ) => Promise<AnalysisReport>;
}

export function MatcherView({ resumes, initialReport, onReportCreated }: MatcherViewProps) {
  const { profile, getIdToken } = useAuth();
  const [useSaved, setUseSaved] = useState(resumes.length > 0);
  const [selectedResumeId, setSelectedResumeId] = useState(resumes[0]?.id || '');
  const [pastedResume, setPastedResume] = useState('');
  const [targetRole, setTargetRole] = useState(profile?.targetRole || '');
  const [jobDescription, setJobDescription] = useState('');

  const [matching, setMatching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(
    initialReport?.analysisType === 'jd_match' ? initialReport : null
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedResume = resumes.find((r) => r.id === selectedResumeId) ?? null;

  const handleMatch = async () => {
    setErrorMsg(null);
    if (jobDescription.trim().length < 30) {
      setErrorMsg('Please paste a full job description (at least 30 characters).');
      return;
    }

    if (useSaved && !selectedResume) {
      setErrorMsg('Please select a saved resume or switch to pasting resume text.');
      return;
    }
    if (!useSaved && pastedResume.trim().length < 40) {
      setErrorMsg('Please paste at least 40 characters of your resume.');
      return;
    }

    setMatching(true);
    try {
      const token = await getIdToken();
      const effectiveRole =
        targetRole.trim() ||
        selectedResume?.personalInfo.targetRole ||
        'Role from Job Description';

      const aiResult = await analyzeResumeWithAI(
        {
          resumeData: useSaved && selectedResume ? selectedResume : undefined,
          rawText: useSaved && selectedResume ? selectedResume.rawText : pastedResume.trim(),
          targetRole: effectiveRole,
          jobDescription: jobDescription.trim(),
          mode: 'jd_match',
        },
        token
      );

      const savedReport = await onReportCreated(
        {
          resumeId: useSaved && selectedResume?.id ? selectedResume.id : '',
          resumeTitle: useSaved && selectedResume ? selectedResume.title : 'Pasted Resume',
          analysisType: 'jd_match',
          targetRole: effectiveRole,
          jobDescriptionSnippet: jobDescription.trim().slice(0, 1400),
          ...aiResult,
        },
        useSaved && selectedResume?.id ? selectedResume.id : undefined
      );
      setReport(savedReport);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to run job description match.');
    } finally {
      setMatching(false);
    }
  };

  const copyValue = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Job Description Matcher
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Compare your resume directly against a job posting to identify matching skills, skill gaps, and tailored edits.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setUseSaved(true)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                useSaved ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saved Resume
            </button>
            <button
              type="button"
              onClick={() => setUseSaved(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                !useSaved ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Paste Resume
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Target Role Title
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Junior Cloud Engineer"
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {useSaved ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Your Saved Resume
                </label>
                {resumes.length === 0 ? (
                  <p className="text-sm text-slate-500 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                    No saved resumes yet. Switch to "Paste Resume" or create one in the Builder.
                  </p>
                ) : (
                  <select
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({r.personalInfo.targetRole || 'General Role'})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Paste Your Resume Text
                </label>
                <textarea
                  rows={7}
                  value={pastedResume}
                  onChange={(e) => setPastedResume(e.target.value)}
                  placeholder="Paste your resume text here..."
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Job Description (paste responsibilities &amp; qualifications)
            </label>
            <textarea
              rows={9}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job posting description, required skills, and qualifications here..."
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex items-center justify-end pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleMatch}
            disabled={matching}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-purple-700 hover:bg-purple-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {matching ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Comparing Resume &amp; JD...</span>
              </>
            ) : (
              <>
                <Target className="w-4 h-4" />
                <span>Compare Resume to Job Description</span>
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {report && (
        <div className="space-y-6">
          {/* Score Header */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-purple-700 mb-1">
                Job Description Match · {report.resumeTitle} · {report.targetRole}
              </p>
              <h3 className="font-display text-xl font-bold text-slate-900">
                Role Alignment &amp; ATS Fit
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{report.overallVerdict}</p>
            </div>

            <div className="flex items-baseline gap-2 shrink-0 bg-purple-50/70 border border-purple-200 rounded-xl px-6 py-4">
              <span className="font-mono text-4xl font-bold text-slate-900 tabular-nums">
                {report.atsScore}
              </span>
              <span className="font-mono text-sm text-slate-500">/ 100</span>
            </div>
          </section>

          {/* Matching vs Missing Skills */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h4 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Matching Skills ({report.matchingSkills.length})</span>
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed">
                {report.matchingSkills.length > 0
                  ? report.matchingSkills.join(', ')
                  : 'No strong overlapping skills detected yet.'}
              </p>
              {report.foundKeywords.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-500 mb-1">Matching JD Keywords</p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {report.foundKeywords.join(', ')}
                  </p>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h4 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                <XCircle className="w-4 h-4 text-rose-600" />
                <span>Missing Skills &amp; Gaps ({report.missingSkills.length})</span>
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed">
                {report.missingSkills.length > 0
                  ? report.missingSkills.join(', ')
                  : 'Great coverage—no major required skills are missing.'}
              </p>
              {report.missingKeywords.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-500 mb-1">Missing JD Keywords</p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {report.missingKeywords.join(', ')}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Tailored Suggestions & Summary */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h4 className="font-display text-base font-bold text-slate-900">
                Tailored Action Items
              </h4>
              <div className="divide-y divide-slate-100">
                {report.suggestions.map((s, idx) => (
                  <div key={idx} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-xs font-semibold text-slate-500">
                      {s.category} · {s.priority.toUpperCase()}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 mt-0.5">{s.issue}</p>
                    <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">
                      {s.recommendation}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-base font-bold text-slate-900">
                  Role-Tailored Summary
                </h4>
                <button
                  type="button"
                  onClick={() => copyValue('jd_summary', report.improvedSummary)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                >
                  {copiedKey === 'jd_summary' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'jd_summary' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {report.improvedSummary}
              </p>

              {report.improvedBullets.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Tailored Bullet Point Upgrades
                  </p>
                  {report.improvedBullets.map((b, i) => (
                    <div key={i} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <p className="text-slate-500">Before: {b.original}</p>
                      <p className="text-slate-900 font-medium">After: {b.improved}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
