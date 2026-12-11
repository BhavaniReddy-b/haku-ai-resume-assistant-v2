import type { ResumeData, TemplateId } from '../types/resume';

interface ResumePreviewSheetProps {
  resume: ResumeData;
  templateOverride?: TemplateId;
}

export function ResumePreviewSheet({ resume, templateOverride }: ResumePreviewSheetProps) {
  const template = templateOverride || resume.template || 'executive';
  const p = resume.personalInfo;
  const contactItems = [p.email, p.phone, p.location, p.linkedin, p.portfolio]
    .map((s) => s.trim())
    .filter(Boolean);

  const isModern = template === 'modern';
  const isMinimal = template === 'minimal';

  return (
    <div
      className={`bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden text-slate-800 ${
        isMinimal ? 'font-serif' : ''
      }`}
    >
      {/* Header */}
      {isModern ? (
        <div className="bg-[#0F172A] text-white px-7 py-6">
          <h3 className="font-display text-2xl font-bold tracking-tight">
            {p.fullName || resume.title || 'Your Full Name'}
          </h3>
          {p.targetRole && (
            <p className="text-sm text-indigo-200 font-medium mt-0.5">{p.targetRole}</p>
          )}
          {contactItems.length > 0 && (
            <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">
              {contactItems.join('  ·  ')}
            </p>
          )}
        </div>
      ) : isMinimal ? (
        <div className="px-7 pt-7 pb-4 border-b border-slate-200 text-center">
          <h3 className="text-2xl font-bold text-slate-900 tracking-tight">
            {p.fullName || resume.title || 'Your Full Name'}
          </h3>
          {p.targetRole && (
            <p className="text-sm italic text-slate-600 mt-0.5">{p.targetRole}</p>
          )}
          {contactItems.length > 0 && (
            <p className="text-xs text-slate-500 mt-2">{contactItems.join('  ·  ')}</p>
          )}
        </div>
      ) : (
        <div className="px-7 pt-7 pb-4 border-b-2 border-indigo-600">
          <h3 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {p.fullName || resume.title || 'Your Full Name'}
          </h3>
          {p.targetRole && (
            <p className="text-sm font-semibold text-indigo-600 mt-0.5">{p.targetRole}</p>
          )}
          {contactItems.length > 0 && (
            <p className="text-xs text-slate-500 mt-2">{contactItems.join('  |  ')}</p>
          )}
        </div>
      )}

      {/* Body */}
      <div className="px-7 py-6 space-y-5 text-[13px] leading-relaxed">
        {p.summary.trim() && (
          <section>
            <h4
              className={`text-[11px] font-bold tracking-wider uppercase pb-1 border-b border-slate-200 mb-2 ${
                isMinimal ? 'text-slate-900' : 'text-indigo-700'
              }`}
            >
              Professional Summary
            </h4>
            <p className="text-slate-700 whitespace-pre-line">{p.summary}</p>
          </section>
        )}

        {resume.education.length > 0 && (
          <section>
            <h4
              className={`text-[11px] font-bold tracking-wider uppercase pb-1 border-b border-slate-200 mb-2.5 ${
                isMinimal ? 'text-slate-900' : 'text-indigo-700'
              }`}
            >
              Education
            </h4>
            <div className="space-y-2.5">
              {resume.education.map((edu) => (
                <div key={edu.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold text-slate-900">
                      {[edu.degree, edu.field].filter(Boolean).join(' in ') || 'Degree'}
                    </p>
                    <span className="text-xs text-slate-500 shrink-0 tabular-nums">
                      {[edu.startYear, edu.endYear].filter(Boolean).join(' - ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {[edu.institution, edu.gpa ? `GPA: ${edu.gpa}` : ''].filter(Boolean).join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {(resume.technicalSkills.length > 0 || resume.softSkills.length > 0) && (
          <section>
            <h4
              className={`text-[11px] font-bold tracking-wider uppercase pb-1 border-b border-slate-200 mb-2 ${
                isMinimal ? 'text-slate-900' : 'text-indigo-700'
              }`}
            >
              Skills
            </h4>
            {resume.technicalSkills.length > 0 && (
              <p className="text-slate-700">
                <strong className="font-semibold text-slate-900">Technical: </strong>
                {resume.technicalSkills.join(', ')}
              </p>
            )}
            {resume.softSkills.length > 0 && (
              <p className="text-slate-700 mt-1">
                <strong className="font-semibold text-slate-900">Core Competencies: </strong>
                {resume.softSkills.join(', ')}
              </p>
            )}
          </section>
        )}

        {resume.experience.length > 0 && (
          <section>
            <h4
              className={`text-[11px] font-bold tracking-wider uppercase pb-1 border-b border-slate-200 mb-2.5 ${
                isMinimal ? 'text-slate-900' : 'text-indigo-700'
              }`}
            >
              Experience &amp; Internships
            </h4>
            <div className="space-y-3.5">
              {resume.experience.map((exp) => (
                <div key={exp.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold text-slate-900">{exp.role || 'Role'}</p>
                    <span className="text-xs text-slate-500 shrink-0">{exp.duration}</span>
                  </div>
                  {(exp.company || exp.location) && (
                    <p className="text-xs italic text-slate-600 mb-1">
                      {[exp.company, exp.location].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {exp.bullets
                      .filter((b) => b.trim())
                      .map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {resume.projects.length > 0 && (
          <section>
            <h4
              className={`text-[11px] font-bold tracking-wider uppercase pb-1 border-b border-slate-200 mb-2.5 ${
                isMinimal ? 'text-slate-900' : 'text-indigo-700'
              }`}
            >
              Projects
            </h4>
            <div className="space-y-3">
              {resume.projects.map((proj) => (
                <div key={proj.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold text-slate-900">{proj.name || 'Project'}</p>
                    {proj.techStack && (
                      <span className="text-xs text-slate-500 shrink-0">{proj.techStack}</span>
                    )}
                  </div>
                  {proj.link && <p className="text-xs text-indigo-600 mb-1">{proj.link}</p>}
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {proj.bullets
                      .filter((b) => b.trim())
                      .map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {resume.certifications.length > 0 && (
          <section>
            <h4
              className={`text-[11px] font-bold tracking-wider uppercase pb-1 border-b border-slate-200 mb-2 ${
                isMinimal ? 'text-slate-900' : 'text-indigo-700'
              }`}
            >
              Certifications
            </h4>
            <div className="space-y-1.5">
              {resume.certifications.map((cert) => (
                <div key={cert.id} className="flex items-baseline justify-between gap-3">
                  <span className="font-medium text-slate-900">{cert.name}</span>
                  <span className="text-xs text-slate-500 shrink-0">
                    {[cert.issuer, cert.year].filter(Boolean).join(' · ')}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {!p.summary.trim() &&
          resume.education.length === 0 &&
          resume.technicalSkills.length === 0 &&
          resume.experience.length === 0 &&
          resume.projects.length === 0 && (
            <p className="text-xs text-slate-400 italic py-6 text-center">
              Start entering your resume details on the left to see a live preview here.
            </p>
          )}
      </div>
    </div>
  );
}
