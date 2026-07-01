import { Routes, Route } from "react-router-dom";
import AppShell from "./components/layout/AppShell";
import DashboardPage from "./pages/DashboardPage";
import TopicPage from "./pages/TopicPage";
import LearningPage from "./pages/LearningPage";
import KnowledgeGraphPage from "./pages/KnowledgeGraphPage";
import FlashcardPage from "./pages/FlashcardPage";
import NotebookPage from "./pages/NotebookPage";
import ReviewPage from "./pages/ReviewPage";
import SettingsPage from "./pages/SettingsPage";
import LintPage from "./pages/LintPage";
import IngestPage from "./pages/IngestPage";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/topics/:topicId" element={<TopicPage />} />
        <Route path="/learn/:topicId" element={<LearningPage />} />
        <Route path="/graph/:topicId" element={<KnowledgeGraphPage />} />
        <Route path="/flashcards/:topicId" element={<FlashcardPage />} />
        <Route path="/notebook/:topicId" element={<NotebookPage />} />
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/review/:sessionId" element={<ReviewPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/lint" element={<LintPage />} />
        <Route path="/topics/:topicId/ingest" element={<IngestPage />} />
      </Routes>
    </AppShell>
  );
}
