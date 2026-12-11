import { useState, useRef } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileUp,
  Loader2,
  Pencil,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { analyzeResumeWithAI, extractResumeFile } from '../lib/apiClient';
import type { AnalysisReport, ResumeData } from '../types/resume';

interface AnalyzerViewProps {
  resumes: ResumeData[];
  initialSelectedResumeId?: string;
  initialReport?: AnalysisReport | null;
  onReportCreated: (report: Omit<AnalysisReport, 'id' | 'ownerId' | 'createdAt'>, resumeId?: string) => Promise<AnalysisReport>;
  onImportToBuilder: (resume: ResumeData) => void;
  onApplySummaryToResume?: (resumeId: string, summary: string) => Promise<void>;
}

type InputSource = 'upload' | 'saved' | 'paste';

export function AnalyzerView({
  resumes,
  initialSelectedResumeId,
  initialReport,
  onReportCreated,
  onImportToBuilder,
  onApplySummaryToResume,
}: AnalyzerViewProps) {
  const { user, profile, getIdToken } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [source, setSource] = useState<InputSource>(initialSelectedResumeId ? 'saved' : 'upload');
  const [selectedResumeId, setSelectedResumeId] = useState<string>(
    initialSelectedResumeId || resumes[0]?.id || ''
  );
  const [pastedText, setPastedText] = useState('');
  const [targetRole, setTargetRole] = useState(profile?.targetRole || '');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [parsedResumeDraft, setParsedResumeDraft] = useState<ResumeData | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(initialReport ?? null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [appliedSummary, setAppliedSummary] = useState(false);

  const selectedResume = resumes.find((r) => r.id === selectedResumeId) ?? null;

  const handleFileSelected = async (file: File) => {
    setErrorMsg(null);
    setWarningMsg(null);
    setExtracting(true);
    try {
      const token = await getIdToken();
      const result = await extractResumeFile(file, token);
      setUploadedFileName(result.fileName);
      setExtractedText(result.rawText);
      if (result.aiWarning) {
        setWarningMsg(result.aiWarning);
      }

      if (result.structured && user) {
        const s = result.structured;
        setParsedResumeDraft({
          ownerId: user.uid,
          title: result.fileName.replace(/\.(pdf|docx)$/i, '') || 'Uploaded Resume',
          template: 'executive',
          sourceType: 'uploaded',
          personalInfo: s.personalInfo,
          education: s.education.map((e, i) => ({ ...e, id: `edu_${i + 1}` })),
          technicalSkills: s.technicalSkills,
          softSkills: s.softSkills,
          experience: s.experience.map((e, i) => ({ ...e, id: `exp_${i + 1}` })),
          projects: s.projects.map((p, i) => ({ ...p, id: `proj_${i + 1}` })),
          certifications: s.certifications.map((c, i) => ({ ...c, id: `cert_${i + 1}` })),
          rawText: result.rawText,
          latestAtsScore: -1,
        });
        if (!targetRole && s.personalInfo.targetRole) {
          setTargetRole(s.personalInfo.targetRole);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to extract text from file.');
    } finally {
      setExtracting(false);
    }
  };

  const handleRunAnalysis = async () => {
    setErrorMsg(null);
    setAppliedSummary(false);

    let payloadResumeData: Partial<ResumeData> | undefined;
    let payloadRawText = '';
    let resumeIdForSave = '';
    let resumeTitleForSave = 'Uploaded Resume';

    if (source === 'upload') {
      if (!extractedText.trim()) {
        setErrorMsg('Please upload a PDF or DOCX resume first.');
        return;
      }
      payloadRawText = extractedText;
      resumeTitleForSave = uploadedFileName.replace(/\.(pdf|docx)$/i, '') || 'Uploaded Resume';
    } else if (source === 'saved') {
      if (!selectedResume) {
        setErrorMsg('Please select a saved resume from your workspace.');
        return;
      }
      payloadResumeData = selectedResume;
      payloadRawText = selectedResume.rawText;
      resumeIdForSave = selectedResume.id || '';
      resumeTitleForSave = selectedResume.title;
    } else {
      if (pastedText.trim().length < 40) {
        setErrorMsg('Please paste at least 40 characters of resume text to analyze.');
        return;
      }
      payloadRawText = pastedText.trim();
      resumeTitleForSave = 'Pasted Resume Draft';
    }

    setAnalyzing(true);
    try {
      const token = await getIdToken();
      const effectiveRole =
        targetRole.trim() ||
        selectedResume?.personalInfo.targetRole ||
        profile?.targetRole ||
        'Entry-Level / Graduate Candidate';

      const aiResult = await analyzeResumeWithAI(
        {
          resumeData: payloadResumeData,
          rawText: payloadRawText,
          targetRole: effectiveRole,
          mode: 'ats_audit',
        },
        token
      );

      const savedReport = await onReportCreated(
        {
          resumeId: resumeIdForSave,
          resumeTitle: resumeTitleForSave,
          analysisType: 'ats_audit',
          targetRole: effectiveRole,
          jobDescriptionSnippet: '',
          ...aiResult,
        },
        resumeIdForSave || undefined
      );
      setReport(savedReport);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Input & Upload Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              AI Resume Analyzer &amp; ATS Checker
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Upload a PDF or DOCX resume, select a saved draft, or paste resume text to receive an honest ATS score and section-by-section improvements.
            </p>
          </div>

          {/* Segmented Source Control */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            {(
              [
                ['upload', 'Upload File'],
                ['saved', 'Saved Resume'],
                ['paste', 'Paste Text'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSource(id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  source === id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {source === 'upload' && (
          <div className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelected(f);
              }}
            />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) handleFileSelected(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-indigo-500 bg-slate-50/70 hover:bg-indigo-50/30 rounded-xl p-7 text-center transition-colors cursor-pointer"
            >
              {extracting ? (
                <div className="flex flex-col items-center gap-2 text-indigo-700">
                  <Loader2 className="w-7 h-7 animate-spin" />
                  <p className="text-sm font-semibold">Extracting and parsing resume text...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <FileUp className="w-7 h-7 text-indigo-600" />
                  <p className="text-sm font-semibold text-slate-900">
                    {uploadedFileName
                      ? `Loaded: ${uploadedFileName}`
                      : 'Drop your PDF or DOCX resume here, or click to browse'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Supports text-based PDF and DOCX files up to 5 MB
                  </p>
                </div>
              )}
            </div>

            {extractedText && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Extracted Content Preview ({extractedText.length.toLocaleString()} characters)
                  </span>
                  {parsedResumeDraft && (
                    <button
                      type="button"
                      onClick={() => onImportToBuilder(parsedResumeDraft)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Open in Resume Builder</span>
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-600 font-mono whitespace-pre-wrap max-h-36 overflow-y-auto leading-relaxed">
                  {extractedText.slice(0, 1400)}
                  {extractedText.length > 1400 ? '\n...' : ''}
                </p>
              </div>
            )}
          </div>
        )}

        {source === 'saved' && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Select Saved Resume
            </label>
            {resumes.length === 0 ? (
              <p className="text-sm text-slate-500 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                You have no saved resumes yet. Upload a PDF/DOCX file or create one in the Resume Builder.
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
        )}

        {source === 'paste' && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Paste Resume Content
            </label>
            <textarea
              rows={7}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste the full text of your resume here..."
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-end gap-4 pt-2 border-t border-slate-100">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Target Job Title (helps calibrate keyword &amp; skill checks)
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Data Analyst Intern, Frontend Engineer, Product Associate"
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={analyzing || extracting}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing with Haku AI...</span>
              </>
            ) : (
              <>
                <FileCheck2 className="w-4 h-4" />
                <span>Run ATS &amp; Quality Audit</span>
              </>
            )}
          </button>
        </div>

        {warningMsg && (
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{warningMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Analysis Report Output */}
      {report && (
        <div className="space-y-6">
          {/* Score & Breakdown */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-indigo-600 mb-1">
                  ATS Audit Report · {report.resumeTitle} · {report.targetRole}
                </p>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Indicative ATS Compatibility Score
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{report.overallVerdict}</p>
              </div>

              <div className="flex items-baseline gap-2 shrink-0 bg-slate-50 border border-slate-200 rounded-xl px-6 py-4">
                <span className="font-mono text-4xl font-bold text-slate-900 tabular-nums">
                  {report.atsScore}
                </span>
                <span className="font-mono text-sm text-slate-500">/ 100</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-5">
              {(
                [
                  ['Formatting & Structure', report.sectionScores.formatting],
                  ['Quantifiable Impact', report.sectionScores.impact],
                  ['Keyword Coverage', report.sectionScores.keywords],
                  ['Clarity & Brevity', report.sectionScores.clarity],
                ] as const
              ).map(([label, score]) => (
                <div key={label}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-600 font-medium">{label}</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">{score}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Sections & Keywords */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h4 className="font-display text-base font-bold text-slate-900">Resume Section Audit</h4>

              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Detected Sections</span>
                </p>
                {report.presentSections.length > 0 ? (
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {report.presentSections.join(' · ')}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">None clearly identified.</p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-rose-700 mb-2 flex items-center gap-1.5">
                  <XCircle className="w-4 h-4" />
                  <span>Missing or Weak Sections</span>
                </p>
                {report.missingSections.length > 0 ? (
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {report.missingSections.join(' · ')}
                  </p>
                ) : (
                  <p className="text-xs text-emerald-700">All standard sections are present.</p>
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h4 className="font-display text-base font-bold text-slate-900">ATS Keyword Analysis</h4>

              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-2">
                  Relevant Keywords Found ({report.foundKeywords.length})
                </p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {report.foundKeywords.length > 0
                    ? report.foundKeywords.join(', ')
                    : 'No strong role-specific keywords detected yet.'}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-amber-700 mb-2">
                  Recommended Missing Keywords ({report.missingKeywords.length})
                </p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {report.missingKeywords.length > 0
                    ? report.missingKeywords.join(', ')
                    : 'Strong keyword alignment for this role.'}
                </p>
              </div>
            </div>
          </section>

          {/* Actionable Suggestions */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h4 className="font-display text-base font-bold text-slate-900">
              Prioritized Improvement Plan
            </h4>
            <div className="divide-y divide-slate-100">
              {report.suggestions.map((s, idx) => (
                <div key={idx} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-500">
                      {s.category} ·{' '}
                      <span
                        className={
                          s.priority === 'high'
                            ? 'text-rose-700'
                            : s.priority === 'medium'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }
                      >
                        {s.priority.toUpperCase()} PRIORITY
                      </span>
                    </p>
                    <p className="text-sm font-semibold text-slate-900">{s.issue}</p>
                    <p className="text-sm text-slate-600 leading-relaxed">{s.recommendation}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* AI Upgraded Summary & Bullet Points */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-base font-bold text-slate-900">
                  Suggested Summary
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText('summary', report.improvedSummary)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                  >
                    {copiedKey === 'summary' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'summary' ? 'Copied' : 'Copy'}</span>
                  </button>
                  {report.resumeId && onApplySummaryToResume && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onApplySummaryToResume(report.resumeId, report.improvedSummary);
                        setAppliedSummary(true);
                      }}
                      className="px-2.5 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md cursor-pointer"
                    >
                      {appliedSummary ? 'Applied' : 'Apply to Resume'}
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {report.improvedSummary}
              </p>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h4 className="font-display text-base font-bold text-slate-900">
                Upgraded Bullet Points
              </h4>
              {report.improvedBullets.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Add experience or project bullet points to receive targeted line-by-line rewrites.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {report.improvedBullets.map((item, idx) => (
                    <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                      <p className="text-xs text-slate-500">
                        <strong className="font-semibold text-slate-700">Original: </strong>
                        {item.original}
                      </p>
                      <div className="flex items-start justify-between gap-3 bg-indigo-50/50 border border-indigo-100 rounded-lg p-3">
                        <p className="text-sm text-slate-900 leading-relaxed">{item.improved}</p>
                        <button
                          type="button"
                          onClick={() => copyText(`b_${idx}`, item.improved)}
                          className="p-1.5 text-indigo-700 hover:bg-indigo-100 rounded shrink-0 cursor-pointer"
                          title="Copy improved bullet"
                        >
                          {copiedKey === `b_${idx}` ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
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
