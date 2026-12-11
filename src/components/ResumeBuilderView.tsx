import { useState } from 'react';
import {
  Check,
  Download,
  FileCheck2,
  Loader2,
  Plus,
  Save,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { improveResumeTextWithAI } from '../lib/apiClient';
import { generateResumePDF } from '../lib/pdfExport';
import type {
  CertificationItem,
  EducationItem,
  ExperienceItem,
  ProjectItem,
  ResumeData,
  TemplateId,
} from '../types/resume';
import { ResumePreviewSheet } from './ResumePreviewSheet';

interface ResumeBuilderViewProps {
  initialResume: ResumeData;
  onSave: (resume: ResumeData) => Promise<ResumeData>;
  onAnalyze: (resume: ResumeData) => void;
}

type BuilderSection = 'personal' | 'education' | 'skills' | 'experience' | 'projects' | 'certifications';

const SECTIONS: Array<{ id: BuilderSection; label: string }> = [
  { id: 'personal', label: 'Personal & Summary' },
  { id: 'education', label: 'Education' },
  { id: 'skills', label: 'Skills' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'certifications', label: 'Certifications' },
];

export function ResumeBuilderView({ initialResume, onSave, onAnalyze }: ResumeBuilderViewProps) {
  const { getIdToken } = useAuth();
  const [resume, setResume] = useState<ResumeData>(initialResume);
  const [activeSection, setActiveSection] = useState<BuilderSection>('personal');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Skill input states
  const [techSkillInput, setTechSkillInput] = useState('');
  const [softSkillInput, setSoftSkillInput] = useState('');

  // AI writing states
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);
  const [bulletSuggestions, setBulletSuggestions] = useState<{
    key: string;
    options: string[];
    onApply: (text: string) => void;
  } | null>(null);
  const [suggestedSkills, setSuggestedSkills] = useState<{
    technicalSkills: string[];
    softSkills: string[];
  } | null>(null);

  const updatePersonal = (field: keyof ResumeData['personalInfo'], value: string) => {
    setResume((prev) => ({
      ...prev,
      personalInfo: { ...prev.personalInfo, [field]: value },
    }));
  };

  const buildContextSummary = () => {
    const eduText = resume.education.map((e) => `${e.degree} ${e.field} at ${e.institution}`).join('; ');
    const expText = resume.experience.map((e) => `${e.role} at ${e.company}`).join('; ');
    const projText = resume.projects.map((p) => `${p.name} (${p.techStack})`).join('; ');
    return [
      eduText ? `Education: ${eduText}` : '',
      resume.technicalSkills.length ? `Technical Skills: ${resume.technicalSkills.join(', ')}` : '',
      expText ? `Experience: ${expText}` : '',
      projText ? `Projects: ${projText}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleSave = async (): Promise<ResumeData | null> => {
    setErrorMsg(null);
    if (!resume.title.trim()) {
      setErrorMsg('Please provide a resume title before saving.');
      return null;
    }
    if (!resume.personalInfo.fullName.trim()) {
      setErrorMsg('Please enter your full name in Personal & Summary.');
      setActiveSection('personal');
      return null;
    }
    setSaving(true);
    try {
      const saved = await onSave(resume);
      setResume(saved);
      setSavedNotice('Saved to workspace');
      setTimeout(() => setSavedNotice(null), 2500);
      return saved;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save resume.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndAnalyze = async () => {
    const saved = await handleSave();
    if (saved) {
      onAnalyze(saved);
    }
  };

  const handleDraftSummaryWithAI = async () => {
    setErrorMsg(null);
    setAiLoadingKey('summary');
    try {
      const token = await getIdToken();
      const result = await improveResumeTextWithAI(
        {
          task: 'summary',
          targetRole: resume.personalInfo.targetRole || resume.title,
          context: buildContextSummary(),
          currentText: resume.personalInfo.summary,
        },
        token
      );
      if (result.improvedText) {
        updatePersonal('summary', result.improvedText);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to draft summary right now.');
    } finally {
      setAiLoadingKey(null);
    }
  };

  const handleSuggestSkillsWithAI = async () => {
    setErrorMsg(null);
    setAiLoadingKey('skills');
    try {
      const token = await getIdToken();
      const result = await improveResumeTextWithAI(
        {
          task: 'skills',
          targetRole: resume.personalInfo.targetRole || resume.title,
          context: buildContextSummary(),
        },
        token
      );
      setSuggestedSkills({
        technicalSkills: (result.technicalSkills ?? []).filter(
          (s) => !resume.technicalSkills.some((ex) => ex.toLowerCase() === s.toLowerCase())
        ),
        softSkills: (result.softSkills ?? []).filter(
          (s) => !resume.softSkills.some((ex) => ex.toLowerCase() === s.toLowerCase())
        ),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to recommend skills right now.');
    } finally {
      setAiLoadingKey(null);
    }
  };

  const handleImproveBullet = async (
    key: string,
    currentBullet: string,
    contextLabel: string,
    onApply: (text: string) => void
  ) => {
    setErrorMsg(null);
    if (!currentBullet.trim()) {
      setErrorMsg('Type a brief bullet point first so Haku AI can strengthen it.');
      return;
    }
    setAiLoadingKey(key);
    try {
      const token = await getIdToken();
      const result = await improveResumeTextWithAI(
        {
          task: 'bullet',
          targetRole: resume.personalInfo.targetRole || resume.title,
          context: contextLabel,
          currentText: currentBullet,
        },
        token
      );
      if (result.options && result.options.length > 0) {
        setBulletSuggestions({ key, options: result.options, onApply });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to improve bullet point.');
    } finally {
      setAiLoadingKey(null);
    }
  };

  // Helpers for dynamic arrays
  const addEducation = () => {
    const next: EducationItem = {
      id: `edu_${Date.now()}`,
      institution: '',
      degree: '',
      field: '',
      startYear: '',
      endYear: '',
      gpa: '',
    };
    setResume((p) => ({ ...p, education: [...p.education, next] }));
  };

  const addExperience = () => {
    const next: ExperienceItem = {
      id: `exp_${Date.now()}`,
      role: '',
      company: '',
      duration: '',
      location: '',
      bullets: [''],
    };
    setResume((p) => ({ ...p, experience: [...p.experience, next] }));
  };

  const addProject = () => {
    const next: ProjectItem = {
      id: `proj_${Date.now()}`,
      name: '',
      techStack: '',
      link: '',
      bullets: [''],
    };
    setResume((p) => ({ ...p, projects: [...p.projects, next] }));
  };

  const addCertification = () => {
    const next: CertificationItem = {
      id: `cert_${Date.now()}`,
      name: '',
      issuer: '',
      year: '',
    };
    setResume((p) => ({ ...p, certifications: [...p.certifications, next] }));
  };

  const addSkillsFromInput = (type: 'technicalSkills' | 'softSkills', raw: string) => {
    const items = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length === 0) return;
    setResume((prev) => {
      const existingLower = new Set(prev[type].map((s) => s.toLowerCase()));
      const additions = items.filter((item) => !existingLower.has(item.toLowerCase()));
      return { ...prev, [type]: [...prev[type], ...additions] };
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-medium text-slate-500 mb-1">Resume Title</label>
            <input
              type="text"
              value={resume.title}
              onChange={(e) => setResume((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Software Engineering Intern Resume"
              className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="sm:w-44 shrink-0">
            <label className="block text-xs font-medium text-slate-500 mb-1">Template Style</label>
            <select
              value={resume.template}
              onChange={(e) => setResume((p) => ({ ...p, template: e.target.value as TemplateId }))}
              className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="executive">Executive</option>
              <option value="modern">Modern Navy</option>
              <option value="minimal">Minimal Serif</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 mr-1">
              <Check className="w-3.5 h-3.5" />
              <span>{savedNotice}</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : 'Save Resume'}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveAndAnalyze}
            disabled={saving}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileCheck2 className="w-4 h-4" />
            <span>ATS Check</span>
          </button>
          <button
            type="button"
            onClick={() => generateResumePDF(resume)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Main Split: Form Editor + Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Section Switcher */}
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 overflow-x-auto">
            <div className="flex items-center gap-1 min-w-max">
              {SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSection(sec.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeSection === sec.id
                      ? 'bg-[#0B1120] text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {activeSection === 'personal' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                    <input
                      type="text"
                      value={resume.personalInfo.fullName}
                      onChange={(e) => updatePersonal('fullName', e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Target Role</label>
                    <input
                      type="text"
                      value={resume.personalInfo.targetRole}
                      onChange={(e) => updatePersonal('targetRole', e.target.value)}
                      placeholder="Full-Stack Developer"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={resume.personalInfo.email}
                      onChange={(e) => updatePersonal('email', e.target.value)}
                      placeholder="alex@university.edu"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                    <input
                      type="text"
                      value={resume.personalInfo.phone}
                      onChange={(e) => updatePersonal('phone', e.target.value)}
                      placeholder="+1 (555) 234-5678"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                    <input
                      type="text"
                      value={resume.personalInfo.location}
                      onChange={(e) => updatePersonal('location', e.target.value)}
                      placeholder="Seattle, WA"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">LinkedIn URL</label>
                    <input
                      type="text"
                      value={resume.personalInfo.linkedin}
                      onChange={(e) => updatePersonal('linkedin', e.target.value)}
                      placeholder="linkedin.com/in/alexrivera"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    GitHub / Portfolio Link
                  </label>
                  <input
                    type="text"
                    value={resume.personalInfo.portfolio}
                    onChange={(e) => updatePersonal('portfolio', e.target.value)}
                    placeholder="github.com/alexrivera"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-700">Professional Summary</label>
                    <button
                      type="button"
                      onClick={handleDraftSummaryWithAI}
                      disabled={aiLoadingKey === 'summary'}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-md transition-colors cursor-pointer"
                    >
                      {aiLoadingKey === 'summary' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                      )}
                      <span>{aiLoadingKey === 'summary' ? 'Drafting...' : 'Draft with AI'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={resume.personalInfo.summary}
                    onChange={(e) => updatePersonal('summary', e.target.value)}
                    placeholder="Summarize your degree, key technical strengths, and target career impact..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            )}

            {activeSection === 'education' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-600">
                    Add your degrees, university, expected graduation, and optional GPA.
                  </p>
                  <button
                    type="button"
                    onClick={addEducation}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Education</span>
                  </button>
                </div>

                {resume.education.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                    No education entries yet. Click "Add Education" to begin.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {resume.education.map((edu, idx) => (
                      <div key={edu.id} className="py-4 first:pt-0 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700">
                            Education Entry {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setResume((p) => ({
                                ...p,
                                education: p.education.filter((e) => e.id !== edu.id),
                              }))
                            }
                            className="text-xs text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            placeholder="Institution (e.g. State University)"
                            value={edu.institution}
                            onChange={(e) =>
                              setResume((p) => ({
                                ...p,
                                education: p.education.map((item) =>
                                  item.id === edu.id ? { ...item, institution: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            placeholder="Degree (e.g. B.S.)"
                            value={edu.degree}
                            onChange={(e) =>
                              setResume((p) => ({
                                ...p,
                                education: p.education.map((item) =>
                                  item.id === edu.id ? { ...item, degree: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            placeholder="Field of Study (e.g. Computer Science)"
                            value={edu.field}
                            onChange={(e) =>
                              setResume((p) => ({
                                ...p,
                                education: p.education.map((item) =>
                                  item.id === edu.id ? { ...item, field: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          />
                          <div className="grid grid-cols-3 gap-2">
                            <input
                              type="text"
                              placeholder="Start"
                              value={edu.startYear}
                              onChange={(e) =>
                                setResume((p) => ({
                                  ...p,
                                  education: p.education.map((item) =>
                                    item.id === edu.id ? { ...item, startYear: e.target.value } : item
                                  ),
                                }))
                              }
                              className="px-2.5 py-2 text-sm border border-slate-300 rounded-lg"
                            />
                            <input
                              type="text"
                              placeholder="End"
                              value={edu.endYear}
                              onChange={(e) =>
                                setResume((p) => ({
                                  ...p,
                                  education: p.education.map((item) =>
                                    item.id === edu.id ? { ...item, endYear: e.target.value } : item
                                  ),
                                }))
                              }
                              className="px-2.5 py-2 text-sm border border-slate-300 rounded-lg"
                            />
                            <input
                              type="text"
                              placeholder="GPA"
                              value={edu.gpa}
                              onChange={(e) =>
                                setResume((p) => ({
                                  ...p,
                                  education: p.education.map((item) =>
                                    item.id === edu.id ? { ...item, gpa: e.target.value } : item
                                  ),
                                }))
                              }
                              className="px-2.5 py-2 text-sm border border-slate-300 rounded-lg"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSection === 'skills' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-600">
                    Add comma-separated skills or request tailored suggestions for your target role.
                  </p>
                  <button
                    type="button"
                    onClick={handleSuggestSkillsWithAI}
                    disabled={aiLoadingKey === 'skills'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    {aiLoadingKey === 'skills' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    <span>{aiLoadingKey === 'skills' ? 'Thinking...' : 'Suggest Skills'}</span>
                  </button>
                </div>

                {suggestedSkills &&
                  (suggestedSkills.technicalSkills.length > 0 || suggestedSkills.softSkills.length > 0) && (
                    <div className="p-4 rounded-lg bg-indigo-50/60 border border-indigo-200 space-y-3">
                      <p className="text-xs font-semibold text-indigo-900">
                        AI Recommended Skills for {resume.personalInfo.targetRole || 'Your Role'} (click to add)
                      </p>
                      {suggestedSkills.technicalSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {suggestedSkills.technicalSkills.map((skill) => (
                            <button
                              key={skill}
                              type="button"
                              onClick={() => {
                                addSkillsFromInput('technicalSkills', skill);
                                setSuggestedSkills((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        technicalSkills: prev.technicalSkills.filter((s) => s !== skill),
                                      }
                                    : null
                                );
                              }}
                              className="px-2.5 py-1 text-xs font-medium bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-600 hover:text-white rounded-md transition-colors cursor-pointer"
                            >
                              + {skill}
                            </button>
                          ))}
                        </div>
                      )}
                      {suggestedSkills.softSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {suggestedSkills.softSkills.map((skill) => (
                            <button
                              key={skill}
                              type="button"
                              onClick={() => {
                                addSkillsFromInput('softSkills', skill);
                                setSuggestedSkills((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        softSkills: prev.softSkills.filter((s) => s !== skill),
                                      }
                                    : null
                                );
                              }}
                              className="px-2.5 py-1 text-xs font-medium bg-white border border-purple-200 text-purple-700 hover:bg-purple-600 hover:text-white rounded-md transition-colors cursor-pointer"
                            >
                              + {skill}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                {/* Technical Skills */}
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Technical Skills
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={techSkillInput}
                      onChange={(e) => setTechSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addSkillsFromInput('technicalSkills', techSkillInput);
                          setTechSkillInput('');
                        }
                      }}
                      placeholder="e.g. TypeScript, React, Python, SQL"
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        addSkillsFromInput('technicalSkills', techSkillInput);
                        setTechSkillInput('');
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1120] hover:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  {resume.technicalSkills.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {resume.technicalSkills.map((skill) => (
                        <button
                          key={skill}
                          type="button"
                          onClick={() =>
                            setResume((p) => ({
                              ...p,
                              technicalSkills: p.technicalSkills.filter((s) => s !== skill),
                            }))
                          }
                          title="Click to remove"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 rounded-md transition-colors cursor-pointer"
                        >
                          <span>{skill}</span>
                          <span aria-hidden="true">×</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Soft Skills */}
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Soft Skills &amp; Core Competencies
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={softSkillInput}
                      onChange={(e) => setSoftSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addSkillsFromInput('softSkills', softSkillInput);
                          setSoftSkillInput('');
                        }
                      }}
                      placeholder="e.g. Agile Collaboration, Technical Writing"
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        addSkillsFromInput('softSkills', softSkillInput);
                        setSoftSkillInput('');
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1120] hover:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  {resume.softSkills.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {resume.softSkills.map((skill) => (
                        <button
                          key={skill}
                          type="button"
                          onClick={() =>
                            setResume((p) => ({
                              ...p,
                              softSkills: p.softSkills.filter((s) => s !== skill),
                            }))
                          }
                          title="Click to remove"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 rounded-md transition-colors cursor-pointer"
                        >
                          <span>{skill}</span>
                          <span aria-hidden="true">×</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeSection === 'experience' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-600">
                    Include internships, part-time jobs, research, or teaching assistantships.
                  </p>
                  <button
                    type="button"
                    onClick={addExperience}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Experience</span>
                  </button>
                </div>

                {resume.experience.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                    No experience entries yet. Click "Add Experience" to add an internship or role.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {resume.experience.map((exp, idx) => (
                      <div key={exp.id} className="py-4 first:pt-0 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700">
                            Role {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setResume((p) => ({
                                ...p,
                                experience: p.experience.filter((item) => item.id !== exp.id),
                              }))
                            }
                            className="text-xs text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            placeholder="Job / Intern Title"
                            value={exp.role}
                            onChange={(e) =>
                              setResume((p) => ({
                                ...p,
                                experience: p.experience.map((item) =>
                                  item.id === exp.id ? { ...item, role: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            placeholder="Company / Organization"
                            value={exp.company}
                            onChange={(e) =>
                              setResume((p) => ({
                                ...p,
                                experience: p.experience.map((item) =>
                                  item.id === exp.id ? { ...item, company: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            placeholder="Duration (e.g. May 2025 - Aug 2025)"
                            value={exp.duration}
                            onChange={(e) =>
                              setResume((p) => ({
                                ...p,
                                experience: p.experience.map((item) =>
                                  item.id === exp.id ? { ...item, duration: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            placeholder="Location (e.g. Remote)"
                            value={exp.location}
                            onChange={(e) =>
                              setResume((p) => ({
                                ...p,
                                experience: p.experience.map((item) =>
                                  item.id === exp.id ? { ...item, location: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          />
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-600">Impact Bullet Points</span>
                            <button
                              type="button"
                              onClick={() =>
                                setResume((p) => ({
                                  ...p,
                                  experience: p.experience.map((item) =>
                                    item.id === exp.id
                                      ? { ...item, bullets: [...item.bullets, ''] }
                                      : item
                                  ),
                                }))
                              }
                              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                            >
                              + Add Bullet
                            </button>
                          </div>

                          {exp.bullets.map((bullet, bIdx) => {
                            const bKey = `exp_${exp.id}_${bIdx}`;
                            return (
                              <div key={bIdx} className="space-y-1.5">
                                <div className="flex items-start gap-2">
                                  <textarea
                                    rows={2}
                                    value={bullet}
                                    onChange={(e) =>
                                      setResume((p) => ({
                                        ...p,
                                        experience: p.experience.map((item) =>
                                          item.id === exp.id
                                            ? {
                                                ...item,
                                                bullets: item.bullets.map((b, i) =>
                                                  i === bIdx ? e.target.value : b
                                                ),
                                              }
                                            : item
                                        ),
                                      }))
                                    }
                                    placeholder="Describe what you built or achieved and its measurable impact..."
                                    className="flex-1 px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleImproveBullet(
                                        bKey,
                                        bullet,
                                        `${exp.role} at ${exp.company}`,
                                        (chosen) =>
                                          setResume((p) => ({
                                            ...p,
                                            experience: p.experience.map((item) =>
                                              item.id === exp.id
                                                ? {
                                                    ...item,
                                                    bullets: item.bullets.map((b, i) =>
                                                      i === bIdx ? chosen : b
                                                    ),
                                                  }
                                                : item
                                            ),
                                          }))
                                      )
                                    }
                                    disabled={aiLoadingKey === bKey}
                                    title="Improve bullet with AI"
                                    className="p-2 text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-lg shrink-0 cursor-pointer"
                                  >
                                    {aiLoadingKey === bKey ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                      <Wand2 className="w-4 h-4" />
                                    )}
                                  </button>
                                  {exp.bullets.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setResume((p) => ({
                                          ...p,
                                          experience: p.experience.map((item) =>
                                            item.id === exp.id
                                              ? {
                                                  ...item,
                                                  bullets: item.bullets.filter((_, i) => i !== bIdx),
                                                }
                                              : item
                                          ),
                                        }))
                                      }
                                      aria-label="Remove bullet"
                                      className="p-2 text-slate-400 hover:text-rose-600 rounded-lg shrink-0 cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>

                                {bulletSuggestions?.key === bKey && (
                                  <div className="p-3 rounded-lg bg-purple-50 border border-purple-200 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-semibold text-purple-900">
                                        AI Bullet Suggestions (click to apply)
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setBulletSuggestions(null)}
                                        className="text-xs text-purple-700 hover:underline cursor-pointer"
                                      >
                                        Dismiss
                                      </button>
                                    </div>
                                    {bulletSuggestions.options.map((opt, oIdx) => (
                                      <button
                                        key={oIdx}
                                        type="button"
                                        onClick={() => {
                                          bulletSuggestions.onApply(opt);
                                          setBulletSuggestions(null);
                                        }}
                                        className="w-full text-left p-2 text-xs text-slate-800 bg-white border border-purple-200 hover:border-purple-500 rounded-md transition-colors cursor-pointer"
                                      >
                                        {opt}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSection === 'projects' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-600">
                    Showcase academic, personal, or hackathon projects with technologies used.
                  </p>
                  <button
                    type="button"
                    onClick={addProject}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Project</span>
                  </button>
                </div>

                {resume.projects.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                    No projects added yet. Click "Add Project" to showcase your work.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {resume.projects.map((proj, idx) => (
                      <div key={proj.id} className="py-4 first:pt-0 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700">
                            Project {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setResume((p) => ({
                                ...p,
                                projects: p.projects.filter((item) => item.id !== proj.id),
                              }))
                            }
                            className="text-xs text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            placeholder="Project Name"
                            value={proj.name}
                            onChange={(e) =>
                              setResume((p) => ({
                                ...p,
                                projects: p.projects.map((item) =>
                                  item.id === proj.id ? { ...item, name: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            placeholder="Tech Stack (e.g. React, Python, PostgreSQL)"
                            value={proj.techStack}
                            onChange={(e) =>
                              setResume((p) => ({
                                ...p,
                                projects: p.projects.map((item) =>
                                  item.id === proj.id ? { ...item, techStack: e.target.value } : item
                                ),
                              }))
                            }
                            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          />
                        </div>

                        <input
                          type="text"
                          placeholder="Repository or Demo URL (optional)"
                          value={proj.link}
                          onChange={(e) =>
                            setResume((p) => ({
                              ...p,
                              projects: p.projects.map((item) =>
                                item.id === proj.id ? { ...item, link: e.target.value } : item
                              ),
                            }))
                          }
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-600">Project Highlights</span>
                            <button
                              type="button"
                              onClick={() =>
                                setResume((p) => ({
                                  ...p,
                                  projects: p.projects.map((item) =>
                                    item.id === proj.id
                                      ? { ...item, bullets: [...item.bullets, ''] }
                                      : item
                                  ),
                                }))
                              }
                              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                            >
                              + Add Bullet
                            </button>
                          </div>

                          {proj.bullets.map((bullet, bIdx) => {
                            const bKey = `proj_${proj.id}_${bIdx}`;
                            return (
                              <div key={bIdx} className="space-y-1.5">
                                <div className="flex items-start gap-2">
                                  <textarea
                                    rows={2}
                                    value={bullet}
                                    onChange={(e) =>
                                      setResume((p) => ({
                                        ...p,
                                        projects: p.projects.map((item) =>
                                          item.id === proj.id
                                            ? {
                                                ...item,
                                                bullets: item.bullets.map((b, i) =>
                                                  i === bIdx ? e.target.value : b
                                                ),
                                              }
                                            : item
                                        ),
                                      }))
                                    }
                                    placeholder="Explain architecture, problem solved, and measurable results..."
                                    className="flex-1 px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleImproveBullet(
                                        bKey,
                                        bullet,
                                        `Project: ${proj.name} (${proj.techStack})`,
                                        (chosen) =>
                                          setResume((p) => ({
                                            ...p,
                                            projects: p.projects.map((item) =>
                                              item.id === proj.id
                                                ? {
                                                    ...item,
                                                    bullets: item.bullets.map((b, i) =>
                                                      i === bIdx ? chosen : b
                                                    ),
                                                  }
                                                : item
                                            ),
                                          }))
                                      )
                                    }
                                    disabled={aiLoadingKey === bKey}
                                    title="Improve bullet with AI"
                                    className="p-2 text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-lg shrink-0 cursor-pointer"
                                  >
                                    {aiLoadingKey === bKey ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                      <Wand2 className="w-4 h-4" />
                                    )}
                                  </button>
                                  {proj.bullets.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setResume((p) => ({
                                          ...p,
                                          projects: p.projects.map((item) =>
                                            item.id === proj.id
                                              ? {
                                                  ...item,
                                                  bullets: item.bullets.filter((_, i) => i !== bIdx),
                                                }
                                              : item
                                          ),
                                        }))
                                      }
                                      aria-label="Remove bullet"
                                      className="p-2 text-slate-400 hover:text-rose-600 rounded-lg shrink-0 cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>

                                {bulletSuggestions?.key === bKey && (
                                  <div className="p-3 rounded-lg bg-purple-50 border border-purple-200 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-semibold text-purple-900">
                                        AI Bullet Suggestions (click to apply)
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setBulletSuggestions(null)}
                                        className="text-xs text-purple-700 hover:underline cursor-pointer"
                                      >
                                        Dismiss
                                      </button>
                                    </div>
                                    {bulletSuggestions.options.map((opt, oIdx) => (
                                      <button
                                        key={oIdx}
                                        type="button"
                                        onClick={() => {
                                          bulletSuggestions.onApply(opt);
                                          setBulletSuggestions(null);
                                        }}
                                        className="w-full text-left p-2 text-xs text-slate-800 bg-white border border-purple-200 hover:border-purple-500 rounded-md transition-colors cursor-pointer"
                                      >
                                        {opt}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSection === 'certifications' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-600">
                    Add relevant industry certifications, licenses, or verified online coursework.
                  </p>
                  <button
                    type="button"
                    onClick={addCertification}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Certification</span>
                  </button>
                </div>

                {resume.certifications.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                    No certifications added yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {resume.certifications.map((cert) => (
                      <div key={cert.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                        <input
                          type="text"
                          placeholder="Certification Name"
                          value={cert.name}
                          onChange={(e) =>
                            setResume((p) => ({
                              ...p,
                              certifications: p.certifications.map((c) =>
                                c.id === cert.id ? { ...c, name: e.target.value } : c
                              ),
                            }))
                          }
                          className="sm:col-span-5 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                        <input
                          type="text"
                          placeholder="Issuer (e.g. AWS)"
                          value={cert.issuer}
                          onChange={(e) =>
                            setResume((p) => ({
                              ...p,
                              certifications: p.certifications.map((c) =>
                                c.id === cert.id ? { ...c, issuer: e.target.value } : c
                              ),
                            }))
                          }
                          className="sm:col-span-4 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                        <input
                          type="text"
                          placeholder="Year"
                          value={cert.year}
                          onChange={(e) =>
                            setResume((p) => ({
                              ...p,
                              certifications: p.certifications.map((c) =>
                                c.id === cert.id ? { ...c, year: e.target.value } : c
                              ),
                            }))
                          }
                          className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setResume((p) => ({
                              ...p,
                              certifications: p.certifications.filter((c) => c.id !== cert.id),
                            }))
                          }
                          aria-label="Remove certification"
                          className="sm:col-span-1 p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Live Preview Pane */}
        <div className="xl:col-span-6 space-y-3 xl:sticky xl:top-20">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Live Resume Preview · {resume.template}
            </span>
            <span className="text-xs text-slate-500">ATS-readable single-column structure</span>
          </div>
          <ResumePreviewSheet resume={resume} />
        </div>
      </div>
    </div>
  );
}
