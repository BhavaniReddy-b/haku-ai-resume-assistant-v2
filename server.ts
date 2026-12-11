import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { ResumeData } from './src/types/resume.ts';

const PORT = 3000;
const app = express();

// Load Firebase projectId safely for ID token verification (requires no IAM)
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const rawCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    if (rawCfg.projectId && rawCfg.projectId !== 'remixed-project-id') {
      firebaseProjectId = rawCfg.projectId;
    }
  }
} catch (err) {
  console.error('Failed to read firebase-applet-config.json:', err);
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;
const adminAuth = adminApp ? getAuth(adminApp) : null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.use(express.json({ limit: '1mb' }));

interface AuthenticatedRequest extends Request {
  uid?: string;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!adminAuth) {
    res.status(503).json({
      error: 'Authentication service is not configured on the server.',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to access AI resume features.' });
    return;
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'A verified email account is required.' });
      return;
    }
    req.uid = decoded.uid;
    next();
  } catch {
    res.status(401).json({ error: 'Your session expired or is invalid. Please sign in again.' });
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
});

function formatResumeAsText(resume: Partial<ResumeData>): string {
  const parts: string[] = [];
  const p = resume.personalInfo;
  if (p) {
    if (p.fullName) parts.push(`Name: ${p.fullName}`);
    if (p.targetRole) parts.push(`Target Role: ${p.targetRole}`);
    const contact = [p.email, p.phone, p.location, p.linkedin, p.portfolio].filter(Boolean).join(' | ');
    if (contact) parts.push(`Contact: ${contact}`);
    if (p.summary) parts.push(`\nPROFESSIONAL SUMMARY\n${p.summary}`);
  }
  if (resume.education && resume.education.length > 0) {
    parts.push('\nEDUCATION');
    for (const edu of resume.education) {
      parts.push(
        `${edu.degree} in ${edu.field} — ${edu.institution} (${edu.startYear} - ${edu.endYear})${edu.gpa ? ` | GPA: ${edu.gpa}` : ''}`
      );
    }
  }
  if (resume.technicalSkills && resume.technicalSkills.length > 0) {
    parts.push(`\nTECHNICAL SKILLS\n${resume.technicalSkills.join(', ')}`);
  }
  if (resume.softSkills && resume.softSkills.length > 0) {
    parts.push(`\nSOFT SKILLS\n${resume.softSkills.join(', ')}`);
  }
  if (resume.experience && resume.experience.length > 0) {
    parts.push('\nEXPERIENCE & INTERNSHIPS');
    for (const exp of resume.experience) {
      parts.push(`${exp.role} at ${exp.company} (${exp.duration}${exp.location ? `, ${exp.location}` : ''})`);
      for (const b of exp.bullets) {
        if (b.trim()) parts.push(`• ${b.trim()}`);
      }
    }
  }
  if (resume.projects && resume.projects.length > 0) {
    parts.push('\nPROJECTS');
    for (const proj of resume.projects) {
      parts.push(`${proj.name}${proj.techStack ? ` [${proj.techStack}]` : ''}${proj.link ? ` (${proj.link})` : ''}`);
      for (const b of proj.bullets) {
        if (b.trim()) parts.push(`• ${b.trim()}`);
      }
    }
  }
  if (resume.certifications && resume.certifications.length > 0) {
    parts.push('\nCERTIFICATIONS');
    for (const cert of resume.certifications) {
      parts.push(`${cert.name} — ${cert.issuer} (${cert.year})`);
    }
  }
  return parts.join('\n').trim() || (resume.rawText ?? '').trim();
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403') || msg.includes('401')) {
    return {
      status: 503,
      message: 'AI service authentication failed. Please check the GEMINI_API_KEY configuration in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'AI service rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 502,
    message: 'AI analysis service is temporarily unavailable. Please try again shortly.',
  };
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  const ai = getGeminiClient();
  res.json({
    ok: true,
    aiConfigured: Boolean(ai),
  });
});

// Extract text from uploaded PDF or DOCX and optionally structure it with Gemini
app.post('/api/resume/extract', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  upload.single('file')(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      const msg = uploadErr instanceof Error ? uploadErr.message : 'File upload failed.';
      res.status(400).json({ error: msg.includes('File too large') ? 'File size exceeds the 5 MB limit.' : msg });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a PDF or DOCX resume file to upload.' });
      return;
    }

    const ext = path.extname(file.originalname).toLowerCase();
    const isPdf = ext === '.pdf' || file.mimetype === 'application/pdf';
    const isDocx =
      ext === '.docx' ||
      file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    if (!isPdf && !isDocx) {
      res.status(400).json({ error: 'Unsupported file format. Please upload a .pdf or .docx resume.' });
      return;
    }

    // Validate magic bytes
    if (isPdf && file.buffer.subarray(0, 4).toString('ascii') !== '%PDF') {
      res.status(400).json({ error: 'The uploaded file does not appear to be a valid PDF document.' });
      return;
    }
    if (isDocx && (file.buffer[0] !== 0x50 || file.buffer[1] !== 0x4b)) {
      res.status(400).json({ error: 'The uploaded file does not appear to be a valid DOCX document.' });
      return;
    }

    let extractedText = '';
    try {
      if (isPdf) {
        const result = await extractText(new Uint8Array(file.buffer), { mergePages: true });
        extractedText = (result.text ?? '').replace(/\r\n/g, '\n').trim();
      } else {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        extractedText = (result.value ?? '').replace(/\r\n/g, '\n').trim();
      }
    } catch {
      res.status(422).json({
        error: 'Unable to read text from this document. Ensure it is not password-protected or corrupted.',
      });
      return;
    }

    if (extractedText.length < 40) {
      res.status(422).json({
        error:
          'Very little readable text was found in this file. If this is a scanned image PDF, please upload a text-based PDF or DOCX.',
      });
      return;
    }

    const trimmedText = extractedText.slice(0, 28000);

    // Try structuring with Gemini if available; if AI unavailable, still return rawText cleanly with warning flag
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        rawText: trimmedText,
        fileName: file.originalname,
        structured: null,
        aiWarning: 'AI structuring is unavailable because the Gemini API key is not configured.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Parse the following extracted resume text into structured JSON fields. Only extract facts that actually appear in the resume text. Leave missing fields as empty strings or empty arrays.\n\nRESUME TEXT:\n${trimmedText}`,
        config: {
          systemInstruction:
            'You are a precise resume parser. Extract structured resume fields strictly from the provided text without inventing facts.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              personalInfo: {
                type: Type.OBJECT,
                properties: {
                  fullName: { type: Type.STRING },
                  email: { type: Type.STRING },
                  phone: { type: Type.STRING },
                  location: { type: Type.STRING },
                  linkedin: { type: Type.STRING },
                  portfolio: { type: Type.STRING },
                  targetRole: { type: Type.STRING },
                  summary: { type: Type.STRING },
                },
                required: ['fullName', 'email', 'phone', 'location', 'linkedin', 'portfolio', 'targetRole', 'summary'],
              },
              education: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    institution: { type: Type.STRING },
                    degree: { type: Type.STRING },
                    field: { type: Type.STRING },
                    startYear: { type: Type.STRING },
                    endYear: { type: Type.STRING },
                    gpa: { type: Type.STRING },
                  },
                  required: ['institution', 'degree', 'field', 'startYear', 'endYear', 'gpa'],
                },
              },
              technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              experience: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    role: { type: Type.STRING },
                    company: { type: Type.STRING },
                    duration: { type: Type.STRING },
                    location: { type: Type.STRING },
                    bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['role', 'company', 'duration', 'location', 'bullets'],
                },
              },
              projects: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    techStack: { type: Type.STRING },
                    link: { type: Type.STRING },
                    bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['name', 'techStack', 'link', 'bullets'],
                },
              },
              certifications: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    issuer: { type: Type.STRING },
                    year: { type: Type.STRING },
                  },
                  required: ['name', 'issuer', 'year'],
                },
              },
            },
            required: [
              'personalInfo',
              'education',
              'technicalSkills',
              'softSkills',
              'experience',
              'projects',
              'certifications',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        rawText: trimmedText,
        fileName: file.originalname,
        structured: parsed,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.json({
        rawText: trimmedText,
        fileName: file.originalname,
        structured: null,
        aiWarning: mapped.message,
      });
    }
  });
});

// Analyze resume quality, ATS compatibility, and optional Job Description match
app.post('/api/ai/analyze', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'AI analysis service is currently unavailable because GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
    });
    return;
  }

  const body = req.body as {
    resumeData?: Partial<ResumeData>;
    rawText?: string;
    targetRole?: string;
    jobDescription?: string;
    mode?: 'ats_audit' | 'jd_match';
  };

  const mode = body.mode === 'jd_match' ? 'jd_match' : 'ats_audit';
  const targetRole = (body.targetRole ?? '').trim().slice(0, 120);
  const jobDescription = (body.jobDescription ?? '').trim().slice(0, 15000);
  const resumeText = (
    body.rawText?.trim() || (body.resumeData ? formatResumeAsText(body.resumeData) : '')
  ).slice(0, 28000);

  if (resumeText.length < 40) {
    res.status(400).json({
      error: 'Resume content is too short to analyze. Please add details or upload a complete resume.',
    });
    return;
  }

  if (mode === 'jd_match' && jobDescription.length < 30) {
    res.status(400).json({
      error: 'Please paste a job description (at least 30 characters) to run a Job Description Match.',
    });
    return;
  }

  const prompt =
    mode === 'jd_match'
      ? `Evaluate this candidate's resume against the target role and provided job description.
Target Role: ${targetRole || 'Not specified (infer from JD)'}

RESUME CONTENT:
${resumeText}

JOB DESCRIPTION:
${jobDescription}

Provide an honest, evidence-based ATS compatibility & job match audit. Score strictly from 0-100 based on actual skill/keyword coverage, quantifiable impact, formatting clarity, and completeness. Only list keywords and skills that truly appear or are missing.`
      : `Perform a thorough ATS compatibility and resume quality audit for this candidate.
Target Role: ${targetRole || 'Entry-level / Graduate role (infer best fit from resume)'}

RESUME CONTENT:
${resumeText}

Provide an honest, evidence-based ATS audit. Identify present vs. missing standard sections (Contact, Summary, Education, Skills, Experience/Internships, Projects, Certifications), relevant industry keywords found vs. missing for the target role, actionable improvements, an upgraded professional summary, and concrete bullet-point rewrites.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are Haku AI, a senior technical recruiter and ATS optimization specialist helping students, fresh graduates, and job seekers. Be specific, constructive, honest, and concise. Never fabricate experience the candidate does not have; when rewriting bullets, preserve truthfulness and use [X%] placeholders if metrics are missing.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            atsScore: { type: Type.INTEGER, description: 'Indicative ATS compatibility score from 0 to 100.' },
            overallVerdict: {
              type: Type.STRING,
              description: '2-3 sentence executive summary explaining the score and top priority fix.',
            },
            sectionScores: {
              type: Type.OBJECT,
              properties: {
                formatting: { type: Type.INTEGER },
                impact: { type: Type.INTEGER },
                keywords: { type: Type.INTEGER },
                clarity: { type: Type.INTEGER },
              },
              required: ['formatting', 'impact', 'keywords', 'clarity'],
            },
            presentSections: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingSections: { type: Type.ARRAY, items: { type: Type.STRING } },
            foundKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            matchingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                  issue: { type: Type.STRING },
                  recommendation: { type: Type.STRING },
                },
                required: ['category', 'priority', 'issue', 'recommendation'],
              },
            },
            improvedSummary: {
              type: Type.STRING,
              description: 'A strong, ATS-ready 3-4 sentence professional summary tailored to the candidate.',
            },
            improvedBullets: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  original: { type: Type.STRING },
                  improved: { type: Type.STRING },
                },
                required: ['original', 'improved'],
              },
            },
          },
          required: [
            'atsScore',
            'overallVerdict',
            'sectionScores',
            'presentSections',
            'missingSections',
            'foundKeywords',
            'missingKeywords',
            'matchingSkills',
            'missingSkills',
            'suggestions',
            'improvedSummary',
            'improvedBullets',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Targeted AI suggestions inside the Resume Builder
app.post('/api/ai/improve-text', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'AI writing assistant is unavailable because GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.',
    });
    return;
  }

  const body = req.body as {
    task?: 'summary' | 'bullet' | 'skills';
    targetRole?: string;
    context?: string;
    currentText?: string;
  };

  const task = body.task ?? 'summary';
  const targetRole = (body.targetRole ?? '').trim().slice(0, 120);
  const context = (body.context ?? '').trim().slice(0, 4000);
  const currentText = (body.currentText ?? '').trim().slice(0, 2000);

  try {
    if (task === 'skills') {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Target Role: ${targetRole || 'Software / Entry-Level Graduate'}\nCurrent Skills & Background:\n${context || currentText || 'Student / fresh graduate'}\n\nRecommend 8 relevant technical skills and 5 soft skills that strengthen an ATS-ready resume for this target role (excluding duplicates already clearly listed).`,
        config: {
          systemInstruction: 'Recommend realistic, high-value, role-specific resume skills for students and job seekers.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['technicalSkills', 'softSkills'],
          },
        },
      });
      res.json(JSON.parse((response.text ?? '{}').trim()));
      return;
    }

    if (task === 'bullet') {
      if (!currentText) {
        res.status(400).json({ error: 'Please enter a bullet point first so AI can improve it.' });
        return;
      }
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Target Role: ${targetRole || 'General'}\nContext: ${context}\nOriginal Bullet: ${currentText}\n\nRewrite this bullet point into 2 strong, ATS-friendly options starting with high-impact action verbs. Preserve truthfulness; use [X%] only if a metric is implied but unknown.`,
        config: {
          systemInstruction: 'You are an expert resume writer specializing in STAR/XYZ impact bullet points.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['options'],
          },
        },
      });
      res.json(JSON.parse((response.text ?? '{}').trim()));
      return;
    }

    // Default: summary
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Target Role: ${targetRole || 'Entry-level candidate'}\nBackground Context:\n${context}\nExisting Draft Summary: ${currentText || '(none yet)'}\n\nWrite a crisp, ATS-optimized 3-sentence professional summary tailored to the target role.`,
      config: {
        systemInstruction: 'Write concise, credible, third-person-implied (no "I/me/my") resume summaries.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            improvedText: { type: Type.STRING },
          },
          required: ['improvedText'],
        },
      },
    });
    res.json(JSON.parse((response.text ?? '{}').trim()));
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Haku AI Resume Assistant running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
