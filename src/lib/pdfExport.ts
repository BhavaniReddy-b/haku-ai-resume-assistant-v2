import { jsPDF } from 'jspdf';
import type { ResumeData, TemplateId } from '../types/resume';

interface Palette {
  primary: [number, number, number];
  accent: [number, number, number];
  text: [number, number, number];
  muted: [number, number, number];
  rule: [number, number, number];
  headerBg?: [number, number, number];
}

const PALETTES: Record<TemplateId, Palette> = {
  executive: {
    primary: [15, 23, 42], // Deep navy
    accent: [79, 70, 229], // Indigo
    text: [30, 41, 59],
    muted: [100, 116, 139],
    rule: [203, 213, 225],
  },
  modern: {
    primary: [11, 17, 32],
    accent: [109, 40, 217], // Royal purple
    text: [30, 41, 59],
    muted: [71, 85, 105],
    rule: [226, 232, 240],
    headerBg: [15, 23, 42],
  },
  minimal: {
    primary: [17, 24, 39],
    accent: [51, 65, 85],
    text: [31, 41, 55],
    muted: [107, 114, 128],
    rule: [229, 231, 235],
  },
};

export function generateResumePDF(resume: ResumeData, overrideTemplate?: TemplateId): void {
  const template = overrideTemplate || resume.template || 'executive';
  const palette = PALETTES[template];
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 46;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const p = resume.personalInfo;
  const contactParts = [p.email, p.phone, p.location, p.linkedin, p.portfolio]
    .map((s) => s.trim())
    .filter(Boolean);

  // Header Rendering by Template
  if (template === 'modern' && palette.headerBg) {
    doc.setFillColor(...palette.headerBg);
    doc.rect(0, 0, pageWidth, 102, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text(p.fullName || resume.title || 'Candidate Name', margin, 44);

    if (p.targetRole) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(199, 210, 254);
      doc.text(p.targetRole, margin, 62);
    }

    if (contactParts.length > 0) {
      doc.setFontSize(9);
      doc.setTextColor(226, 232, 240);
      const contactLines = doc.splitTextToSize(contactParts.join('  •  '), contentWidth) as string[];
      doc.text(contactLines, margin, 80);
    }
    y = 124;
  } else if (template === 'executive') {
    doc.setTextColor(...palette.primary);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text(p.fullName || resume.title || 'Candidate Name', margin, y + 6);
    y += 22;

    if (p.targetRole) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...palette.accent);
      doc.text(p.targetRole, margin, y);
      y += 15;
    }

    if (contactParts.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...palette.muted);
      const contactLines = doc.splitTextToSize(contactParts.join('  |  '), contentWidth) as string[];
      doc.text(contactLines, margin, y);
      y += contactLines.length * 12 + 6;
    }

    doc.setDrawColor(...palette.accent);
    doc.setLineWidth(1.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;
  } else {
    // Minimal centered header
    doc.setTextColor(...palette.primary);
    doc.setFont('times', 'bold');
    doc.setFontSize(21);
    doc.text(p.fullName || resume.title || 'Candidate Name', pageWidth / 2, y + 6, { align: 'center' });
    y += 22;

    if (p.targetRole) {
      doc.setFont('times', 'italic');
      doc.setFontSize(11);
      doc.setTextColor(...palette.muted);
      doc.text(p.targetRole, pageWidth / 2, y, { align: 'center' });
      y += 15;
    }

    if (contactParts.length > 0) {
      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...palette.muted);
      const contactLines = doc.splitTextToSize(contactParts.join('  ·  '), contentWidth) as string[];
      doc.text(contactLines, pageWidth / 2, y, { align: 'center' });
      y += contactLines.length * 12 + 8;
    }

    doc.setDrawColor(...palette.rule);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;
  }

  const fontFamily = template === 'minimal' ? 'times' : 'helvetica';

  const drawSectionHeading = (title: string) => {
    ensureSpace(34);
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...(template === 'minimal' ? palette.primary : palette.accent));
    doc.text(title.toUpperCase(), margin, y);
    y += 5;
    doc.setDrawColor(...palette.rule);
    doc.setLineWidth(0.6);
    doc.line(margin, y, pageWidth - margin, y);
    y += 13;
  };

  const drawParagraph = (text: string, fontSize = 10, color: [number, number, number] = palette.text) => {
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, contentWidth) as string[];
    for (const line of lines) {
      ensureSpace(14);
      doc.text(line, margin, y);
      y += 13.5;
    }
  };

  // Professional Summary
  if (p.summary.trim()) {
    drawSectionHeading('Professional Summary');
    drawParagraph(p.summary.trim());
    y += 8;
  }

  // Education
  if (resume.education.length > 0) {
    drawSectionHeading('Education');
    for (const edu of resume.education) {
      ensureSpace(32);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...palette.primary);
      const degreeLine = [edu.degree, edu.field].filter(Boolean).join(' in ');
      doc.text(degreeLine || edu.institution, margin, y);

      const dateStr = [edu.startYear, edu.endYear].filter(Boolean).join(' - ');
      if (dateStr) {
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(...palette.muted);
        doc.text(dateStr, pageWidth - margin, y, { align: 'right' });
      }
      y += 13;

      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...palette.text);
      const instLine = [edu.institution, edu.gpa ? `GPA: ${edu.gpa}` : ''].filter(Boolean).join('  ·  ');
      if (instLine) {
        doc.text(instLine, margin, y);
        y += 14;
      }
    }
    y += 6;
  }

  // Skills
  if (resume.technicalSkills.length > 0 || resume.softSkills.length > 0) {
    drawSectionHeading('Skills');
    if (resume.technicalSkills.length > 0) {
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...palette.primary);
      const label = 'Technical: ';
      doc.text(label, margin, y);
      const labelW = doc.getTextWidth(label);
      doc.setFont(fontFamily, 'normal');
      doc.setTextColor(...palette.text);
      const skillLines = doc.splitTextToSize(resume.technicalSkills.join(', '), contentWidth - labelW) as string[];
      skillLines.forEach((line, idx) => {
        ensureSpace(14);
        doc.text(line, idx === 0 ? margin + labelW : margin, y);
        y += 13.5;
      });
    }
    if (resume.softSkills.length > 0) {
      ensureSpace(16);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...palette.primary);
      const label = 'Core Competencies: ';
      doc.text(label, margin, y);
      const labelW = doc.getTextWidth(label);
      doc.setFont(fontFamily, 'normal');
      doc.setTextColor(...palette.text);
      const softLines = doc.splitTextToSize(resume.softSkills.join(', '), contentWidth - labelW) as string[];
      softLines.forEach((line, idx) => {
        ensureSpace(14);
        doc.text(line, idx === 0 ? margin + labelW : margin, y);
        y += 13.5;
      });
    }
    y += 8;
  }

  // Experience & Internships
  if (resume.experience.length > 0) {
    drawSectionHeading('Experience & Internships');
    for (const exp of resume.experience) {
      ensureSpace(38);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...palette.primary);
      doc.text(exp.role || 'Role', margin, y);

      if (exp.duration) {
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(...palette.muted);
        doc.text(exp.duration, pageWidth - margin, y, { align: 'right' });
      }
      y += 13;

      const subLine = [exp.company, exp.location].filter(Boolean).join('  ·  ');
      if (subLine) {
        doc.setFont(fontFamily, 'italic');
        doc.setFontSize(9.5);
        doc.setTextColor(...palette.muted);
        doc.text(subLine, margin, y);
        y += 14;
      }

      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(9.8);
      doc.setTextColor(...palette.text);
      for (const bullet of exp.bullets) {
        if (!bullet.trim()) continue;
        const lines = doc.splitTextToSize(bullet.trim(), contentWidth - 14) as string[];
        lines.forEach((line, idx) => {
          ensureSpace(14);
          if (idx === 0) {
            doc.text('•', margin + 2, y);
          }
          doc.text(line, margin + 14, y);
          y += 13;
        });
      }
      y += 6;
    }
  }

  // Projects
  if (resume.projects.length > 0) {
    drawSectionHeading('Projects');
    for (const proj of resume.projects) {
      ensureSpace(34);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...palette.primary);
      doc.text(proj.name || 'Project', margin, y);

      if (proj.techStack) {
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(9);
        doc.setTextColor(...palette.muted);
        doc.text(proj.techStack, pageWidth - margin, y, { align: 'right' });
      }
      y += 13;

      if (proj.link) {
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(9);
        doc.setTextColor(...palette.accent);
        doc.text(proj.link, margin, y);
        y += 12;
      }

      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(9.8);
      doc.setTextColor(...palette.text);
      for (const bullet of proj.bullets) {
        if (!bullet.trim()) continue;
        const lines = doc.splitTextToSize(bullet.trim(), contentWidth - 14) as string[];
        lines.forEach((line, idx) => {
          ensureSpace(14);
          if (idx === 0) {
            doc.text('•', margin + 2, y);
          }
          doc.text(line, margin + 14, y);
          y += 13;
        });
      }
      y += 6;
    }
  }

  // Certifications
  if (resume.certifications.length > 0) {
    drawSectionHeading('Certifications');
    for (const cert of resume.certifications) {
      ensureSpace(18);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9.8);
      doc.setTextColor(...palette.primary);
      doc.text(cert.name, margin, y);
      const rightText = [cert.issuer, cert.year].filter(Boolean).join(' · ');
      if (rightText) {
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(...palette.muted);
        doc.text(rightText, pageWidth - margin, y, { align: 'right' });
      }
      y += 14;
    }
  }

  const safeName = (p.fullName || resume.title || 'haku-resume')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  doc.save(`${safeName || 'resume'}-${template}.pdf`);
}
