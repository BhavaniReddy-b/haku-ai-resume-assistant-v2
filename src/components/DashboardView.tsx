import { useState } from 'react';
import {
  ArrowRight,
  Download,
  FileCheck2,
  FilePlus2,
  FileText,
  Pencil,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import type { AnalysisReport, ResumeData } from '../types/resume';
import { generateResumePDF } from '../lib/pdfExport';
import type { WorkspaceTab } from './AppShell';

interface DashboardViewProps {
  resumes: ResumeData[];
  analyses: AnalysisReport[];
  loading: boolean;
  onNavigate: (tab: WorkspaceTab) => void;
  onCreateResume: () => void;
  onEditResume: (resume: ResumeData) => void;
  onAnalyzeResume: (resume?: ResumeData) => void;
  onDeleteResume: (resumeId: string) => Promise<void>;
  onSelectAnalysis: (report: AnalysisReport) => void;
}

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  return 'Recently';
}

function getScoreTone(score: number): { label: string; color: string; bar: string } {
  if (score >= 80) {
    return { label: 'Strong ATS Fit', color: 'text-emerald-700', bar: 'bg-emerald-600' };
  }
  if (score >= 60) {
    return { label: 'Needs Refinement', color: 'text-amber-700', bar: 'bg-amber-500' };
  }
  return { label: 'Major Gaps Found', color: 'text-rose-700', bar: 'bg-rose-600' };
}

export function DashboardView({
  resumes,
  analyses,
  loading,
  onNavigate,
  onCreateResume,
  onEditResume,
  onAnalyzeResume,
  onDeleteResume,
  onSelectAnalysis,
}: DashboardViewProps) {
  const { user, profile, saveTargetRole } = useAuth();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [roleDraft, setRoleDraft] = useState(profile?.targetRole || '');
  const [editingRole, setEditingRole] = useState(false);
  const [savingRole, setSavingRole] = useState(false);

  const firstName = (profile?.displayName || user?.displayName || 'there').split(' ')[0];
  const latestAnalysis = analyses[0] ?? null;

  const handleSaveRole = async () => {
    setSavingRole(true);
    try {
      await saveTargetRole(roleDraft.trim());
      setEditingRole(false);
    } finally {
      setSavingRole(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome & Quick Actions Banner */}
      <section className="rounded-xl border border-slate-200 bg-gradient-to-br from-sky-50 via-indigo-50/50 to-white p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              Welcome back, {firstName}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              Create a structured resume, upload an existing PDF or DOCX for an instant ATS check, or match your skills against a target job description.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-600">
              {!editingRole ? (
                <>
                  <span>
                    Target role:{' '}
                    <strong className="font-semibold text-slate-900">
                      {profile?.targetRole || 'Not set yet'}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleDraft(profile?.targetRole || '');
                      setEditingRole(true);
                    }}
                    className="text-indigo-600 hover:text-indigo-700 font-medium underline underline-offset-2 cursor-pointer"
                  >
                    {profile?.targetRole ? 'Change' : 'Set target role'}
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={roleDraft}
                    onChange={(e) => setRoleDraft(e.target.value)}
                    placeholder="e.g. Junior Software Engineer"
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleSaveRole}
                    disabled={savingRole}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
                  >
                    {savingRole ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRole(false)}
                    className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onCreateResume}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Create Resume</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('analyzer')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-indigo-600" />
              <span>Upload Resume</span>
            </button>
            <button
              type="button"
              onClick={() => onAnalyzeResume(resumes[0])}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>Analyze Resume</span>
            </button>
          </div>
        </div>
      </section>

      {/* ATS Score Overview + Quick Stats */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">ATS Score Overview</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Indicative Applicant Tracking System compatibility from your latest AI audit
                </p>
              </div>
              {latestAnalysis && (
                <button
                  type="button"
                  onClick={() => onSelectAnalysis(latestAnalysis)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 whitespace-nowrap cursor-pointer"
                >
                  <span>Full Report</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {loading ? (
              <div className="py-8 space-y-3 animate-pulse">
                <div className="h-8 w-36 bg-slate-100 rounded" />
                <div className="h-4 w-full bg-slate-100 rounded" />
                <div className="h-4 w-4/5 bg-slate-100 rounded" />
              </div>
            ) : latestAnalysis ? (
              <div className="mt-5">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-4xl font-bold text-slate-900 tabular-nums">
                      {latestAnalysis.atsScore}
                    </span>
                    <span className="text-sm text-slate-500 font-mono">/ 100</span>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-semibold ${getScoreTone(latestAnalysis.atsScore).color}`}>
                      {getScoreTone(latestAnalysis.atsScore).label}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {latestAnalysis.resumeTitle} · {formatTimestamp(latestAnalysis.createdAt)}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-sm text-slate-600 leading-relaxed">
                  {latestAnalysis.overallVerdict}
                </p>

                <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
                  {(
                    [
                      ['Formatting', latestAnalysis.sectionScores.formatting],
                      ['Impact', latestAnalysis.sectionScores.impact],
                      ['Keywords', latestAnalysis.sectionScores.keywords],
                      ['Clarity', latestAnalysis.sectionScores.clarity],
                    ] as const
                  ).map(([label, val]) => (
                    <div key={label}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-600">{label}</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">{val}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-8">
                <p className="text-sm font-medium text-slate-800">No ATS analysis recorded yet</p>
                <p className="text-xs text-slate-500 mt-1 max-w-md leading-relaxed">
                  Upload a PDF or DOCX resume, or run an ATS check on a resume you build here to calculate your indicative score and keyword coverage.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('analyzer')}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B1120] hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Run First ATS Check</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Workspace Summary & JD Matcher Card */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">Workspace Summary</h3>
            <div className="mt-4 grid grid-cols-2 gap-4 pb-5 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Saved Resumes</p>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {loading ? '—' : resumes.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Completed Audits</p>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {loading ? '—' : analyses.length}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Target className="w-4 h-4 text-purple-600" />
                <span>Tailor to a Job Posting</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Applying for an internship or graduate role? Paste the job description to compare required skills and uncover missing keywords.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('matcher')}
            className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-purple-700 bg-purple-50 border border-purple-200 hover:bg-purple-100 rounded-lg transition-colors cursor-pointer"
          >
            <span>Open Job Description Matcher</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Saved Resumes */}
      <section className="bg-white border border-slate-200 rounded-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">Your Resumes</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Edit structured drafts, run ATS checks, or export clean PDFs
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateResume}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 whitespace-nowrap cursor-pointer"
          >
            + New Resume
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            <div className="h-10 bg-slate-100 rounded" />
            <div className="h-10 bg-slate-100 rounded" />
          </div>
        ) : resumes.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-slate-800">No resumes saved yet</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Start building your first professional resume or upload an existing PDF or DOCX document.
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onCreateResume}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
              >
                Create Resume
              </button>
              <button
                type="button"
                onClick={() => onNavigate('analyzer')}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Upload File
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {resumes.map((resume) => (
              <div
                key={resume.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{resume.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span>{resume.personalInfo.targetRole || 'General Role'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{resume.template} template</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {resume.latestAtsScore >= 0 ? (
                        <span className="font-mono text-slate-700 tabular-nums">
                          ATS {resume.latestAtsScore}/100
                        </span>
                      ) : (
                        'Not audited yet'
                      )}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Updated {formatTimestamp(resume.updatedAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditResume(resume)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAnalyzeResume(resume)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>Analyze</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => generateResumePDF(resume)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>

                  {confirmDeleteId === resume.id ? (
                    <div className="flex items-center gap-1.5 pl-1">
                      <button
                        type="button"
                        onClick={async () => {
                          if (resume.id) await onDeleteResume(resume.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(resume.id ?? null)}
                      aria-label={`Delete ${resume.title}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Resume Activity */}
      <section className="bg-white border border-slate-200 rounded-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">Recent Resume Activity</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              History of ATS compatibility audits and job description matches
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            <div className="h-9 bg-slate-100 rounded" />
            <div className="h-9 bg-slate-100 rounded" />
          </div>
        ) : analyses.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            Your ATS audits and job match evaluations will appear here once completed.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Resume</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Target Role</th>
                  <th className="py-3 px-4 text-right">ATS Score</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {analyses.slice(0, 8).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-6 font-medium text-slate-900 max-w-[220px] truncate">
                      {item.resumeTitle}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {item.analysisType === 'jd_match' ? 'JD Match' : 'ATS Audit'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[180px] truncate">
                      {item.targetRole || 'General'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {item.atsScore}/100
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatTimestamp(item.createdAt)}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectAnalysis(item)}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                      >
                        View Report
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
