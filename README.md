# Haku AI Resume Assistant
https://aistudio.google.com/apps/342e00c0-2492-42cd-ad65-5d607ca3dd78?showAssistant=true&showCode=true
Haku AI Resume Assistant is a full-stack AI-powered career workspace designed to help students, fresh graduates, and job seekers build structured resumes, extract and audit existing PDF/DOCX resumes, evaluate ATS compatibility, match resumes against job descriptions, and export clean PDFs.

## Key Features

1. **User Authentication & Personal Dashboard**
   - Secure Google Sign-In powered by Firebase Authentication.
   - Persistent user profiles, saved resumes, latest ATS score overview, and recent audit activity stored in Cloud Firestore.

2. **AI Resume Builder**
   - Guided multi-section editor covering personal details, summary, education, technical & soft skills, experience/internships, projects, and certifications.
   - Built-in AI writing assistant to draft summaries, recommend role-specific skills, and strengthen bullet points with measurable impact.
   - Live side-by-side preview across 3 clean templates.

3. **AI Resume Analyzer & ATS Checker**
   - Upload `.pdf` or `.docx` resumes (up to 5 MB) for server-side text extraction (`unpdf` and `mammoth`) and structured parsing.
   - Indicative ATS compatibility score (`0–100`) with section breakdowns (`Formatting`, `Impact`, `Keywords`, `Clarity`), missing-section detection, keyword analysis, and prioritized improvement suggestions.
   - Import extracted resumes directly into the Resume Builder.

4. **Job Description Matcher**
   - Compare any saved or pasted resume against a target job description to surface matching skills, skill gaps, missing keywords, and role-tailored summary/bullet upgrades.

5. **Templates & PDF Export**
   - Switch between **Executive Navy**, **Modern Header**, and **Minimal Academic** templates and download selectable-text, ATS-readable PDFs generated via `jsPDF`.

## Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, `jsPDF`
- **Backend Server**: Express (`server.ts`) with Vite middleware in development and static serving in production
- **AI Engine**: Google `@google/genai` SDK (`gemini-4-hydrogen`) invoked exclusively server-side with structured JSON schemas
- **Document Parsing**: `multer` + `unpdf` (PDF) + `mammoth` (DOCX)
- **Database & Auth**: Firebase Authentication + Cloud Firestore with strict schema and ownership security rules (`firestore.rules`)

## Environment Variables

Configure the following environment variables (see `.env.example`):

- `GEMINI_API_KEY`: Required for server-side Gemini AI resume parsing, ATS analysis, JD matching, and writing assistance.
- `APP_URL`: Hosted application URL.

## Setup & Execution

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment**:
   Ensure `GEMINI_API_KEY` is set in your environment / Secrets panel and `firebase-applet-config.json` is configured.

3. **Start development server** (runs Express + Vite on port `3000`):
   ```bash
   npm run dev
   ```

4. **Type-check & build for production**:
   ```bash
   npm run lint
   npm run build
   npm start
   ```

5. **Lint Firestore Security Rules**:
   ```bash
   npx eslint firestore.rules
   ```
