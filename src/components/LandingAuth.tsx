import { ArrowRight, CheckCircle2, FileSearch, FileText, Layers, Target } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LandingAuth() {
  const { signInWithGoogle, signingIn, authError } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar: strict 3-zone contract */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a href="#top" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-8 h-8 rounded-lg bg-[#0B1120] text-white flex items-center justify-center font-display font-bold text-sm tracking-tight">
              H
            </span>
            <span className="font-display font-bold text-lg tracking-tight text-slate-900">
              Haku AI
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#builder" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Builder
            </a>
            <a href="#analyzer" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              ATS Checker
            </a>
            <a href="#matcher" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              JD Matcher
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={signingIn}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {signingIn ? 'Connecting...' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <main id="top" className="flex-1">
        <section className="bg-gradient-to-b from-[#0B1120] via-[#111C38] to-[#1E1B4B] text-white border-b border-slate-800">
          <div className="max-w-6xl mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-sm font-medium text-sky-300 mb-3">
                Built for students, fresh graduates, and active job seekers
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.12] text-white max-w-2xl [text-wrap:balance]">
                Build ATS-ready resumes and close skill gaps before you apply
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                Haku AI Resume Assistant helps you craft structured resumes, parse existing PDF or DOCX files, check compatibility against Applicant Tracking Systems, and tailor every bullet point to real job descriptions.
              </p>

              {authError && (
                <div className="mt-5 p-3.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-200 text-sm max-w-xl">
                  {authError}
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-slate-900 bg-white rounded-lg hover:bg-sky-50 disabled:opacity-60 transition-colors shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
                  <ArrowRight className="w-4 h-4 text-indigo-600" />
                </button>
                <a
                  href="#workflow"
                  className="px-5 py-3 text-sm font-medium text-sky-100 border border-white/20 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Capabilities
                </a>
              </div>

              <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                <span>PDF &amp; DOCX extraction</span>
                <span aria-hidden="true">·</span>
                <span>Role-specific ATS scoring</span>
                <span aria-hidden="true">·</span>
                <span>3 clean PDF export templates</span>
              </div>
            </div>

            {/* Right Structural Preview */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="flex-1 bg-white text-slate-900 rounded-xl border border-slate-200 shadow-xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                    <div>
                      <p className="text-xs font-medium text-indigo-600">Workspace Overview</p>
                      <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                        Complete Resume Pipeline
                      </h2>
                    </div>
                    <FileSearch className="w-5 h-5 text-indigo-600" />
                  </div>

                  <div className="divide-y divide-slate-100 mt-2">
                    <div className="py-3.5 flex items-start gap-3">
                      <FileText className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Guided Resume Builder</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Structure education, technical &amp; soft skills, internships, projects, and certifications.
                        </p>
                      </div>
                    </div>

                    <div className="py-3.5 flex items-start gap-3">
                      <CheckCircle2 className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">ATS Compatibility Audit</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Upload PDF or DOCX resumes to surface missing sections, weak verbs, and keyword gaps.
                        </p>
                      </div>
                    </div>

                    <div className="py-3.5 flex items-start gap-3">
                      <Target className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Job Description Matcher</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Compare your resume line-by-line against any posting to uncover matching and missing skills.
                        </p>
                      </div>
                    </div>

                    <div className="py-3.5 flex items-start gap-3">
                      <Layers className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Multi-Template PDF Export</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Switch between Executive, Modern, and Minimal layouts and download crisp vector PDFs.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Saved securely to your personal workspace</span>
                  <span className="font-medium text-indigo-600">Google Sign-In</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Sections */}
        <section id="workflow" className="max-w-6xl mx-auto px-6 py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              From blank page to shortlist-ready application
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
              Every tool inside Haku AI connects together so your edits, audits, and job tailoring stay synchronized.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div id="builder" className="bg-white border border-slate-200 rounded-xl p-6">
              <p className="text-xs font-semibold text-indigo-600 mb-2">01. Create or Import</p>
              <h3 className="font-display text-lg font-bold text-slate-900">Structured Resume Builder</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Start from scratch with guided sections for students and graduates, or upload an existing PDF or DOCX file to auto-populate every field.
              </p>
            </div>

            <div id="analyzer" className="bg-white border border-slate-200 rounded-xl p-6">
              <p className="text-xs font-semibold text-indigo-600 mb-2">02. Audit &amp; Refine</p>
              <h3 className="font-display text-lg font-bold text-slate-900">AI Analyzer &amp; ATS Checker</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Receive an indicative ATS score across formatting, impact, keywords, and clarity, alongside concrete rewrites for summaries and bullet points.
              </p>
            </div>

            <div id="matcher" className="bg-white border border-slate-200 rounded-xl p-6">
              <p className="text-xs font-semibold text-indigo-600 mb-2">03. Tailor &amp; Download</p>
              <h3 className="font-display text-lg font-bold text-slate-900">JD Matcher &amp; PDF Export</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Paste a target job description to pinpoint skill gaps, apply recommended improvements in one click, and export an ATS-readable PDF.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>Haku AI Resume Assistant</span>
          <span>Built for students, graduates, and job seekers</span>
        </div>
      </footer>
    </div>
  );
}
