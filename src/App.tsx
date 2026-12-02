import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { AppStateProvider } from './AppStateContext';
import { OJProvider } from './oj/ojContext';
import ProblemsPage from './oj/pages/ProblemsPage';
import ProblemPage from './oj/pages/ProblemPage';
import ContestsPage from './oj/pages/ContestsPage';
import ContestPage from './oj/pages/ContestPage';
import SubmissionsPage from './oj/pages/SubmissionsPage';
import SubmissionDetailPage from './oj/pages/SubmissionDetailPage';
import AdminPage from './oj/pages/AdminPage';
import { Navbar } from './components/Navbar';
import { LoadingScreen } from './components/LoadingScreen';
import { LandingPage } from './pages/LandingPage';
import { Topics } from './pages/Topics';
import { TopicDetail } from './pages/TopicDetail';
import { RoadmapPage } from './pages/RoadmapPage';
import { Certificates } from './pages/Certificates';
import { Dashboard } from './pages/Dashboard';
import { LearnHome } from './pages/LearnHome';
import { CoursePage } from './pages/CoursePage';
import { LessonPage } from './pages/LessonPage';
import { CertificateView } from './pages/CertificateView';
import { VerifyCertificate } from './pages/VerifyCertificate';
import { cn } from './lib/utils';

export default function App() {
  const location = useLocation();
  const isLandingPage = location.pathname === '/';
  const [isLoading, setIsLoading] = useState(true);

  return (
    <AppStateProvider>
      <OJProvider>
      <AnimatePresence mode="wait">
        {isLoading && <LoadingScreen key="loader" onComplete={() => setIsLoading(false)} />}
      </AnimatePresence>
      
      {!isLoading && (
        <div className="min-h-screen bg-white dark:bg-[#020617] text-slate-900 dark:text-slate-100 selection:bg-primary-500/30 selection:text-primary-900 dark:selection:bg-sky-500/30 dark:selection:text-sky-200 transition-colors duration-500 relative">
      {/* Subtle Grain Background */}
      <div className="fixed inset-0 -z-50 bg-blue-grain noise-overlay opacity-40" />
      <div className="fixed inset-0 -z-50 bg-[radial-gradient(circle_at_50%_0%,rgba(56,189,248,0.05),transparent_50%)]" />
      
      <Navbar />
      <main className={cn(
        "mx-auto w-full",
        isLandingPage ? "max-w-full" : "max-w-screen-2xl px-4 sm:px-6 lg:px-8"
      )}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/learn" element={<LearnHome />} />
          <Route path="/learn/:slug" element={<CoursePage />} />
          <Route path="/learn/:courseSlug/:lessonSlug" element={<LessonPage />} />
          <Route path="/topics" element={<Topics />} />
          <Route path="/topic/:slug" element={<TopicDetail />} />
          <Route path="/roadmap" element={<RoadmapPage />} />
          <Route path="/certificates" element={<Certificates />} />
          <Route path="/certificate/:id" element={<VerifyCertificate />} />
          <Route path="/certificates/:topicSlug" element={<CertificateView />} />
          <Route path="/dashboard" element={<Dashboard />} />
          {/* CODEPATH OJ */}
          <Route path="/oj" element={<ProblemsPage />} />
          <Route path="/problems" element={<ProblemsPage />} />
          <Route path="/problems/:id" element={<ProblemPage />} />
          <Route path="/contests" element={<ContestsPage />} />
          <Route path="/contests/:id" element={<ContestPage />} />
          <Route path="/submissions" element={<SubmissionsPage />} />
          <Route path="/submissions/:id" element={<SubmissionDetailPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </main>
      
      {!isLandingPage && (
        <footer className="mt-40 border-t border-slate-200 dark:border-slate-900 bg-slate-50/50 dark:bg-slate-950/50 py-24 relative overflow-hidden">
          <div className="absolute inset-0 -z-10 subtle-grid opacity-5" />
          <div className="mx-auto max-w-7xl px-8 text-center">
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-3 mb-10">
                 <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-primary-600 dark:bg-sky-400 text-white dark:text-slate-950 font-bold shadow-lg shadow-primary-600/20 dark:shadow-sky-500/20">CP</div>
                 <span className="text-xl font-bold tracking-tighter text-slate-900 dark:text-white">CodePath.</span>
              </div>
              
              <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto leading-relaxed font-medium">
                Practice coding problems and follow learning paths to become a better software engineer.
              </p>

              <div className="h-px w-20 bg-slate-200 dark:bg-slate-800 my-12" />
              
              <div className="flex flex-wrap justify-center gap-12">
                <div className="text-left">
                  <h4 className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400 dark:text-slate-500 mb-6 font-mono">Learning</h4>
                  <ul className="space-y-4">
                     <li><Link to="/topics" className="text-sm font-bold text-slate-600 dark:text-slate-500 hover:text-primary-600 dark:hover:text-sky-400 transition-colors">All Courses</Link></li>
                     <li><Link to="/roadmap" className="text-sm font-bold text-slate-600 dark:text-slate-500 hover:text-primary-600 dark:hover:text-sky-400 transition-colors">Your Path</Link></li>
                  </ul>
                </div>
                <div className="text-left">
                  <h4 className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400 dark:text-slate-500 mb-6 font-mono">My Account</h4>
                  <ul className="space-y-4">
                     <li><Link to="/dashboard" className="text-sm font-bold text-slate-600 dark:text-slate-500 hover:text-primary-600 dark:hover:text-sky-400 transition-colors">My Progress</Link></li>
                     <li><Link to="/certificates" className="text-sm font-bold text-slate-600 dark:text-slate-500 hover:text-primary-600 dark:hover:text-sky-400 transition-colors">My Certificates</Link></li>
                  </ul>
                </div>
              </div>

              <div className="mt-20 pt-10 border-t border-slate-200 dark:border-slate-800 w-full flex flex-col md:flex-row items-center justify-between gap-6">
                 <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-700 font-mono">© 2026 CodePath</span>
                 <div className="flex gap-8">
                   <a href="#" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-700 hover:text-primary-600 dark:hover:text-sky-400 transition-colors">Privacy</a>
                   <a href="#" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-700 hover:text-primary-600 dark:hover:text-sky-400 transition-colors">Terms</a>
                 </div>
              </div>
            </div>
          </div>
        </footer>
      )}
    </div>
      )}
      </OJProvider>
    </AppStateProvider>
  );
}
