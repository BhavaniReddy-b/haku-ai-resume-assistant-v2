import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingAuth } from './components/LandingAuth';
import { AppShell, type WorkspaceTab } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { ResumeBuilderView } from './components/ResumeBuilderView';
import { AnalyzerView } from './components/AnalyzerView';
import { MatcherView } from './components/MatcherView';
import { TemplatesView } from './components/TemplatesView';
import {
  deleteResume,
  fetchUserAnalyses,
  fetchUserResumes,
  saveAnalysisReport,
  saveResume,
  updateResumeScore,
  updateResumeTemplate,
} from './lib/firestoreService';
import type { AnalysisReport, ResumeData, TemplateId } from './types/resume';

function createEmptyResume(uid: string, defaultEmail = '', defaultName = '', targetRole = ''): ResumeData {
  return {
    ownerId: uid,
    title: targetRole ? `${targetRole} Resume` : 'New Professional Resume',
    template: 'executive',
    sourceType: 'builder',
    personalInfo: {
      fullName: defaultName,
      email: defaultEmail,
      phone: '',
      location: '',
      linkedin: '',
      portfolio: '',
      targetRole,
      summary: '',
    },
    education: [],
    technicalSkills: [],
    softSkills: [],
    experience: [],
    projects: [],
    certifications: [],
    rawText: '',
    latestAtsScore: -1,
  };
}

function WorkspaceApp() {
  const { user, profile, authReady } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [resumes, setResumes] = useState<ResumeData[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisReport[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [builderResume, setBuilderResume] = useState<ResumeData | null>(null);
  const [analyzerResumeId, setAnalyzerResumeId] = useState<string | undefined>(undefined);
  const [selectedReport, setSelectedReport] = useState<AnalysisReport | null>(null);

  const loadWorkspaceData = useCallback(async (uid: string) => {
    setLoadingData(true);
    try {
      const [loadedResumes, loadedAnalyses] = await Promise.all([
        fetchUserResumes(uid),
        fetchUserAnalyses(uid),
      ]);
      setResumes(loadedResumes);
      setAnalyses(loadedAnalyses);
    } catch (err) {
      console.error('Failed to load workspace data:', err);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user) {
      loadWorkspaceData(user.uid);
    } else if (authReady && !user) {
      setResumes([]);
      setAnalyses([]);
    }
  }, [authReady, user, loadWorkspaceData]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-slate-600 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          <span>Loading Haku AI Resume Assistant...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LandingAuth />;
  }

  const handleCreateNewResume = () => {
    setBuilderResume(
      createEmptyResume(
        user.uid,
        user.email || '',
        profile?.displayName || user.displayName || '',
        profile?.targetRole || ''
      )
    );
    setActiveTab('builder');
  };

  const handleEditResume = (resume: ResumeData) => {
    setBuilderResume(resume);
    setActiveTab('builder');
  };

  const handleSaveResume = async (resume: ResumeData): Promise<ResumeData> => {
    const savedId = await saveResume(user.uid, resume);
    const updated = await fetchUserResumes(user.uid);
    setResumes(updated);
    const matched = updated.find((r) => r.id === savedId) ?? { ...resume, id: savedId };
    setBuilderResume(matched);
    return matched;
  };

  const handleDeleteResume = async (resumeId: string) => {
    await deleteResume(resumeId);
    setResumes((prev) => prev.filter((r) => r.id !== resumeId));
  };

  const handleAnalyzeResume = (resume?: ResumeData) => {
    setAnalyzerResumeId(resume?.id);
    setSelectedReport(null);
    setActiveTab('analyzer');
  };

  const handleReportCreated = async (
    reportInput: Omit<AnalysisReport, 'id' | 'ownerId' | 'createdAt'>,
    resumeId?: string
  ): Promise<AnalysisReport> => {
    const reportId = await saveAnalysisReport(user.uid, reportInput);
    if (resumeId) {
      await updateResumeScore(resumeId, reportInput.atsScore);
    }
    await loadWorkspaceData(user.uid);
    const created: AnalysisReport = {
      ...reportInput,
      id: reportId,
      ownerId: user.uid,
      createdAt: new Date(),
    };
    return created;
  };

  const handleImportToBuilder = (draft: ResumeData) => {
    setBuilderResume(draft);
    setActiveTab('builder');
  };

  const handleApplySummaryToResume = async (resumeId: string, summary: string) => {
    const existing = resumes.find((r) => r.id === resumeId);
    if (!existing) return;
    await saveResume(user.uid, {
      ...existing,
      personalInfo: {
        ...existing.personalInfo,
        summary,
      },
    });
    const updated = await fetchUserResumes(user.uid);
    setResumes(updated);
  };

  const handleSelectAnalysis = (report: AnalysisReport) => {
    setSelectedReport(report);
    setActiveTab(report.analysisType === 'jd_match' ? 'matcher' : 'analyzer');
  };

  const handleSaveTemplate = async (resumeId: string, template: TemplateId) => {
    await updateResumeTemplate(user.uid, resumeId, template);
    setResumes((prev) => prev.map((r) => (r.id === resumeId ? { ...r, template } : r)));
  };

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onCreateNewResume={handleCreateNewResume}
    >
      {activeTab === 'dashboard' && (
        <DashboardView
          resumes={resumes}
          analyses={analyses}
          loading={loadingData}
          onNavigate={setActiveTab}
          onCreateResume={handleCreateNewResume}
          onEditResume={handleEditResume}
          onAnalyzeResume={handleAnalyzeResume}
          onDeleteResume={handleDeleteResume}
          onSelectAnalysis={handleSelectAnalysis}
        />
      )}

      {activeTab === 'builder' && (
        <ResumeBuilderView
          key={builderResume?.id || 'new'}
          initialResume={
            builderResume ||
            createEmptyResume(
              user.uid,
              user.email || '',
              profile?.displayName || user.displayName || '',
              profile?.targetRole || ''
            )
          }
          onSave={handleSaveResume}
          onAnalyze={handleAnalyzeResume}
        />
      )}

      {activeTab === 'analyzer' && (
        <AnalyzerView
          resumes={resumes}
          initialSelectedResumeId={analyzerResumeId}
          initialReport={selectedReport?.analysisType === 'ats_audit' ? selectedReport : null}
          onReportCreated={handleReportCreated}
          onImportToBuilder={handleImportToBuilder}
          onApplySummaryToResume={handleApplySummaryToResume}
        />
      )}

      {activeTab === 'matcher' && (
        <MatcherView
          resumes={resumes}
          initialReport={selectedReport}
          onReportCreated={handleReportCreated}
        />
      )}

      {activeTab === 'templates' && (
        <TemplatesView
          resumes={resumes}
          onSaveTemplate={handleSaveTemplate}
          onCreateResume={handleCreateNewResume}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
