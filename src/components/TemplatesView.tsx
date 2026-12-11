import { useState } from 'react';
import { Check, Download, Printer } from 'lucide-react';
import { generateResumePDF } from '../lib/pdfExport';
import type { ResumeData, TemplateId } from '../types/resume';
import { ResumePreviewSheet } from './ResumePreviewSheet';

interface TemplatesViewProps {
  resumes: ResumeData[];
  onSaveTemplate: (resumeId: string, template: TemplateId) => Promise<void>;
  onCreateResume: () => void;
}

const TEMPLATES: Array<{ id: TemplateId; name: string; description: string }> = [
  {
    id: 'executive',
    name: 'Executive Navy',
    description: 'Clean indigo rule accents and structured hierarchy ideal for engineering and business roles.',
  },
  {
    id: 'modern',
    name: 'Modern Header',
    description: 'Bold dark-navy header banner with crisp white typography and balanced single-column readability.',
  },
  {
    id: 'minimal',
    name: 'Minimal Academic',
    description: 'Classic centered serif styling suited for internships, research positions, and traditional industries.',
  },
];

export function TemplatesView({ resumes, onSaveTemplate, onCreateResume }: TemplatesViewProps) {
  const [selectedResumeId, setSelectedResumeId] = useState(resumes[0]?.id || '');
  const selectedResume = resumes.find((r) => r.id === selectedResumeId) ?? resumes[0] ?? null;
  const [activeTemplate, setActiveTemplate] = useState<TemplateId>(
    selectedResume?.template || 'executive'
  );
  const [savedFlag, setSavedFlag] = useState(false);

  const handleSelectResume = (id: string) => {
    setSelectedResumeId(id);
    const found = resumes.find((r) => r.id === id);
    if (found) {
      setActiveTemplate(found.template);
    }
  };

  const handleSavePreference = async (tpl: TemplateId) => {
    setActiveTemplate(tpl);
    if (selectedResume?.id) {
      await onSaveTemplate(selectedResume.id, tpl);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2000);
    }
  };

  if (!selectedResume) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h2 className="font-display text-lg font-bold text-slate-900">
          No Resumes Ready to Export
        </h2>
        <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
          Create a resume in the Resume Builder first, then preview templates and download clean PDFs here.
        </p>
        <button
          type="button"
          onClick={onCreateResume}
          className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
        >
          Open Resume Builder
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1">
          <div className="sm:w-72">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Select Resume to Export
            </label>
            <select
              value={selectedResume.id}
              onChange={(e) => handleSelectResume(e.target.value)}
              className="w-full px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </div>

          {savedFlag && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 sm:mt-5">
              <Check className="w-3.5 h-3.5" />
              <span>Template saved</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={() => generateResumePDF(selectedResume, activeTemplate)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-3 no-print">
          {TEMPLATES.map((tpl) => {
            const isActive = activeTemplate === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSavePreference(tpl.id)}
                className={`w-full text-left p-5 rounded-xl border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-50/60 border-indigo-500'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-bold text-slate-900">{tpl.name}</p>
                  {isActive && (
                    <span className="text-xs font-semibold text-indigo-700">Selected</span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{tpl.description}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8">
          <ResumePreviewSheet resume={selectedResume} templateOverride={activeTemplate} />
        </div>
      </div>
    </div>
  );
}
