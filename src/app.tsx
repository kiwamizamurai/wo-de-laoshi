import { useHashRoute } from './router/useHashRoute';
import { Layout } from './components/Layout';
import { HomePage } from './features/home/HomePage';
import { FlashcardsPage } from './features/flashcards/FlashcardsPage';
import { GrammarPage } from './features/grammar/GrammarPage';
import { TranslatePage } from './features/translate/TranslatePage';
import { SentencesPage } from './features/sentences/SentencesPage';
import { ScenarioSelect } from './features/chat/ScenarioSelect';
import { ChatPage } from './features/chat/ChatPage';
import { SearchPage } from './features/search/SearchPage';

export function App() {
  const [path, navigate] = useHashRoute();

  let content: JSX.Element;
  if (path.startsWith('/flashcards')) {
    content = <FlashcardsPage />;
  } else if (path.startsWith('/grammar')) {
    content = <GrammarPage />;
  } else if (path.startsWith('/translate')) {
    content = <TranslatePage />;
  } else if (path.startsWith('/sentences')) {
    content = <SentencesPage />;
  } else if (path.startsWith('/search')) {
    content = <SearchPage onSelectScenario={(id) => navigate(`/chat/${id}`)} />;
  } else if (path.startsWith('/chat/')) {
    const scenarioId = path.slice('/chat/'.length);
    content = <ChatPage scenarioId={scenarioId} onExit={() => navigate('/chat')} />;
  } else if (path.startsWith('/chat')) {
    content = <ScenarioSelect onSelect={(id) => navigate(`/chat/${id}`)} />;
  } else {
    content = <HomePage />;
  }

  return (
    <Layout currentPath={path} onNavigate={navigate}>
      {content}
    </Layout>
  );
}
