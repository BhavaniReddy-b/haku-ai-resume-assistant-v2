export type TemplateId = 'executive' | 'modern' | 'minimal';

export type ResumeSourceType = 'builder' | 'uploaded';

export type AnalysisMode = 'ats_audit' | 'jd_match';

export interface PersonalInfo {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  portfolio: string;
  targetRole: string;
  summary: string;
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  field: string;
  startYear: string;
  endYear: string;
  gpa: string;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  duration: string;
  location: string;
  bullets: string[];
}

export interface ProjectItem {
  id: string;
  name: string;
  techStack: string;
  link: string;
  bullets: string[];
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  year: string;
}

export interface ResumeData {
  id?: string;
  ownerId: string;
  title: string;
  template: TemplateId;
  sourceType: ResumeSourceType;
  personalInfo: PersonalInfo;
  education: EducationItem[];
  technicalSkills: string[];
  softSkills: string[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
  rawText: string;
  latestAtsScore: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SectionScores {
  formatting: number;
  impact: number;
  keywords: number;
  clarity: number;
}

export interface AnalysisSuggestion {
  category: string;
  priority: 'high' | 'medium' | 'low';
  issue: string;
  recommendation: string;
}

export interface BulletImprovement {
  original: string;
  improved: string;
}

export interface AnalysisReport {
  id?: string;
  ownerId: string;
  resumeId: string;
  resumeTitle: string;
  analysisType: AnalysisMode;
  targetRole: string;
  atsScore: number;
  overallVerdict: string;
  sectionScores: SectionScores;
  presentSections: string[];
  missingSections: string[];
  foundKeywords: string[];
  missingKeywords: string[];
  matchingSkills: string[];
  missingSkills: string[];
  suggestions: AnalysisSuggestion[];
  improvedSummary: string;
  improvedBullets: BulletImprovement[];
  jobDescriptionSnippet: string;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  targetRole?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
