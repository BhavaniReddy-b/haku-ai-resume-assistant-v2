import type { AnalysisMode, AnalysisReport, ResumeData } from '../types/resume';

export interface ExtractResponse {
  rawText: string;
  fileName: string;
  structured: {
    personalInfo: ResumeData['personalInfo'];
    education: Array<Omit<ResumeData['education'][number], 'id'>>;
    technicalSkills: string[];
    softSkills: string[];
    experience: Array<Omit<ResumeData['experience'][number], 'id'>>;
    projects: Array<Omit<ResumeData['projects'][number], 'id'>>;
    certifications: Array<Omit<ResumeData['certifications'][number], 'id'>>;
  } | null;
  aiWarning?: string;
}

export type AnalyzeResponse = Omit<
  AnalysisReport,
  'id' | 'ownerId' | 'resumeId' | 'resumeTitle' | 'analysisType' | 'targetRole' | 'jobDescriptionSnippet' | 'createdAt'
>;

export async function checkApiHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    return { ok: false, aiConfigured: false };
  }
  return res.json();
}

export async function extractResumeFile(file: File, token: string): Promise<ExtractResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/resume/extract', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to extract resume text.');
  }
  return data as ExtractResponse;
}

export async function analyzeResumeWithAI(
  params: {
    resumeData?: Partial<ResumeData>;
    rawText?: string;
    targetRole: string;
    jobDescription?: string;
    mode: AnalysisMode;
  },
  token: string
): Promise<AnalyzeResponse> {
  const res = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'AI resume analysis failed.');
  }
  return data as AnalyzeResponse;
}

export async function improveResumeTextWithAI(
  params: {
    task: 'summary' | 'bullet' | 'skills';
    targetRole: string;
    context?: string;
    currentText?: string;
  },
  token: string
): Promise<{
  improvedText?: string;
  options?: string[];
  technicalSkills?: string[];
  softSkills?: string[];
}> {
  const res = await fetch('/api/ai/improve-text', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'AI writing assistant request failed.');
  }
  return data;
}
