import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { AnalysisReport, ResumeData, TemplateId, UserProfile } from '../types/resume';

function clampString(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function clampStringArray(arr: unknown, maxItems: number, maxItemLen = 100): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxItemLen));
}

function sanitizeResumePayload(uid: string, input: Partial<ResumeData>) {
  const p = input.personalInfo ?? {
    fullName: '',
    email: '',
    phone: '',
    location: '',
    linkedin: '',
    portfolio: '',
    targetRole: '',
    summary: '',
  };

  return {
    ownerId: uid,
    title: clampString(input.title, 120) || 'Untitled Resume',
    template: (['executive', 'modern', 'minimal'].includes(String(input.template))
      ? input.template
      : 'executive') as TemplateId,
    sourceType: input.sourceType === 'uploaded' ? 'uploaded' : 'builder',
    personalInfo: {
      fullName: clampString(p.fullName, 120),
      email: clampString(p.email, 200),
      phone: clampString(p.phone, 40),
      location: clampString(p.location, 120),
      linkedin: clampString(p.linkedin, 300),
      portfolio: clampString(p.portfolio, 300),
      targetRole: clampString(p.targetRole, 120),
      summary: clampString(p.summary, 2000),
    },
    education: (Array.isArray(input.education) ? input.education : []).slice(0, 10).map((e, idx) => ({
      id: clampString(e.id, 64) || `edu_${idx + 1}`,
      institution: clampString(e.institution, 160),
      degree: clampString(e.degree, 120),
      field: clampString(e.field, 120),
      startYear: clampString(e.startYear, 20),
      endYear: clampString(e.endYear, 20),
      gpa: clampString(e.gpa, 20),
    })),
    technicalSkills: clampStringArray(input.technicalSkills, 40, 80),
    softSkills: clampStringArray(input.softSkills, 25, 80),
    experience: (Array.isArray(input.experience) ? input.experience : []).slice(0, 15).map((ex, idx) => ({
      id: clampString(ex.id, 64) || `exp_${idx + 1}`,
      role: clampString(ex.role, 120),
      company: clampString(ex.company, 140),
      duration: clampString(ex.duration, 80),
      location: clampString(ex.location, 100),
      bullets: clampStringArray(ex.bullets, 10, 400),
    })),
    projects: (Array.isArray(input.projects) ? input.projects : []).slice(0, 15).map((pr, idx) => ({
      id: clampString(pr.id, 64) || `proj_${idx + 1}`,
      name: clampString(pr.name, 140),
      techStack: clampString(pr.techStack, 200),
      link: clampString(pr.link, 300),
      bullets: clampStringArray(pr.bullets, 8, 400),
    })),
    certifications: (Array.isArray(input.certifications) ? input.certifications : [])
      .slice(0, 15)
      .map((ce, idx) => ({
        id: clampString(ce.id, 64) || `cert_${idx + 1}`,
        name: clampString(ce.name, 160),
        issuer: clampString(ce.issuer, 140),
        year: clampString(ce.year, 20),
      })),
    rawText: clampString(input.rawText, 30000),
    latestAtsScore:
      typeof input.latestAtsScore === 'number' && input.latestAtsScore >= -1 && input.latestAtsScore <= 100
        ? Math.round(input.latestAtsScore)
        : -1,
  };
}

export async function syncUserProfile(user: User): Promise<UserProfile> {
  const ref = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const profileData = {
        uid: user.uid,
        displayName: clampString(user.displayName, 100) || 'Haku User',
        email: clampString(user.email, 200),
        photoURL: clampString(user.photoURL, 500),
        targetRole: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, profileData);
      return {
        uid: profileData.uid,
        displayName: profileData.displayName,
        email: profileData.email,
        photoURL: profileData.photoURL,
        targetRole: '',
      };
    }
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserTargetRole(uid: string, targetRole: string): Promise<void> {
  const ref = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    await updateDoc(ref, {
      targetRole: clampString(targetRole, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function getTimestampMillis(ts: unknown): number {
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function fetchUserResumes(uid: string): Promise<ResumeData[]> {
  const path = 'resumes';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        ...(d.data() as ResumeData),
        id: d.id,
      }))
      .sort((a, b) => getTimestampMillis(b.updatedAt) - getTimestampMillis(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveResume(uid: string, resume: Partial<ResumeData>): Promise<string> {
  const payload = sanitizeResumePayload(uid, resume);
  if (resume.id) {
    const path = `resumes/${resume.id}`;
    try {
      const ref = doc(db, 'resumes', resume.id);
      await updateDoc(ref, {
        title: payload.title,
        template: payload.template,
        personalInfo: payload.personalInfo,
        education: payload.education,
        technicalSkills: payload.technicalSkills,
        softSkills: payload.softSkills,
        experience: payload.experience,
        projects: payload.projects,
        certifications: payload.certifications,
        rawText: payload.rawText,
        updatedAt: serverTimestamp(),
      });
      return resume.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const ref = doc(collection(db, 'resumes'));
    const path = `resumes/${ref.id}`;
    try {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return ref.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function updateResumeTemplate(uid: string, resumeId: string, template: TemplateId): Promise<void> {
  const path = `resumes/${resumeId}`;
  try {
    await updateDoc(doc(db, 'resumes', resumeId), {
      template,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateResumeScore(resumeId: string, score: number): Promise<void> {
  const path = `resumes/${resumeId}`;
  try {
    await updateDoc(doc(db, 'resumes', resumeId), {
      latestAtsScore: Math.max(0, Math.min(100, Math.round(score))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteResume(resumeId: string): Promise<void> {
  const path = `resumes/${resumeId}`;
  try {
    await deleteDoc(doc(db, 'resumes', resumeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserAnalyses(uid: string): Promise<AnalysisReport[]> {
  const path = 'analyses';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        ...(d.data() as AnalysisReport),
        id: d.id,
      }))
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAnalysisReport(
  uid: string,
  report: Omit<AnalysisReport, 'id' | 'ownerId' | 'createdAt'>
): Promise<string> {
  const ref = doc(collection(db, 'analyses'));
  const path = `analyses/${ref.id}`;

  const clampNum = (n: unknown) =>
    typeof n === 'number' && !Number.isNaN(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;

  const payload = {
    ownerId: uid,
    resumeId: clampString(report.resumeId, 128),
    resumeTitle: clampString(report.resumeTitle, 120) || 'Resume Audit',
    analysisType: report.analysisType === 'jd_match' ? 'jd_match' : 'ats_audit',
    targetRole: clampString(report.targetRole, 120),
    atsScore: clampNum(report.atsScore),
    overallVerdict: clampString(report.overallVerdict, 600),
    sectionScores: {
      formatting: clampNum(report.sectionScores?.formatting),
      impact: clampNum(report.sectionScores?.impact),
      keywords: clampNum(report.sectionScores?.keywords),
      clarity: clampNum(report.sectionScores?.clarity),
    },
    presentSections: clampStringArray(report.presentSections, 15, 80),
    missingSections: clampStringArray(report.missingSections, 15, 80),
    foundKeywords: clampStringArray(report.foundKeywords, 40, 80),
    missingKeywords: clampStringArray(report.missingKeywords, 40, 80),
    matchingSkills: clampStringArray(report.matchingSkills, 40, 80),
    missingSkills: clampStringArray(report.missingSkills, 40, 80),
    suggestions: (Array.isArray(report.suggestions) ? report.suggestions : []).slice(0, 15).map((s) => ({
      category: clampString(s.category, 80),
      priority: ['high', 'medium', 'low'].includes(s.priority) ? s.priority : 'medium',
      issue: clampString(s.issue, 300),
      recommendation: clampString(s.recommendation, 500),
    })),
    improvedSummary: clampString(report.improvedSummary, 2000),
    improvedBullets: (Array.isArray(report.improvedBullets) ? report.improvedBullets : [])
      .slice(0, 10)
      .map((b) => ({
        original: clampString(b.original, 500),
        improved: clampString(b.improved, 500),
      })),
    jobDescriptionSnippet: clampString(report.jobDescriptionSnippet, 1500),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAnalysisReport(analysisId: string): Promise<void> {
  const path = `analyses/${analysisId}`;
  try {
    await deleteDoc(doc(db, 'analyses', analysisId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
