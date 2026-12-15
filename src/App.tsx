import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Flame,
  Home,
  Layers,
  MessageCircle,
  Mic,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { SettingsModal } from './components/SettingsModal';
import { AppProvider, useApp } from './context/AppContext';
import {
  loadAllConversations,
  loadAllPhrases,
  loadAllQuickExchanges,
  loadAllStories,
  loadGrammarLessons,
  loadSpeakingPrompts,
} from './lib/dataLoader';
import { stopSpeaking } from './lib/speech';
import { ConversationsPage } from './pages/ConversationsPage';
import { GrammarLabPage } from './pages/GrammarLabPage';
import { HomePage, type NavTab } from './pages/HomePage';
import { PhraseBankPage } from './pages/PhraseBankPage';
import { SpeakingClubPage, type SpeakingSubTab } from './pages/SpeakingClubPage';
import { StoriesPage } from './pages/StoriesPage';
import type {
  Conversation,
  GrammarLesson,
  PhraseItem,
  QuickExchange,
  SpeakingPrompt,
  Story,
} from './types/content';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Today', icon: Home },
  { id: 'conversations', label: 'Dialogues', icon: MessageCircle },
  { id: 'stories', label: 'Stories', icon: BookOpen },
  { id: 'phrases', label: '1,200+ Chunks', icon: Layers },
  { id: 'grammar', label: 'Spoken Lab', icon: Sparkles },
  { id: 'speaking', label: 'Speak & Drills', icon: Mic },
];

const AppShell: React.FC = () => {
  const { progress, toggleTheme } = useApp();

  const [tab, setTab] = useState<NavTab>('home');
  const [deepItemId, setDeepItemId] = useState<string | undefined>(undefined);
  const [convSubTab, setConvSubTab] = useState<'full' | 'quick' | undefined>(undefined);
  const [speakSubTab, setSpeakSubTab] = useState<SpeakingSubTab | undefined>(undefined);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [quickExchanges, setQuickExchanges] = useState<QuickExchange[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [phrases, setPhrases] = useState<PhraseItem[]>([]);
  const [grammar, setGrammar] = useState<GrammarLesson[]>([]);
  const [prompts, setPrompts] = useState<SpeakingPrompt[]>([]);

  useEffect(() => {
    let alive = true;
    async function init() {
      try {
        const [c, q, s, p, g, pr] = await Promise.all([
          loadAllConversations(),
          loadAllQuickExchanges(),
          loadAllStories(),
          loadAllPhrases(),
          loadGrammarLessons(),
          loadSpeakingPrompts(),
        ]);
        if (!alive) return;
        setConversations(c);
        setQuickExchanges(q);
        setStories(s);
        setPhrases(p);
        setGrammar(g);
        setPrompts(pr);
      } catch (err) {
        if (!alive) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load content packs');
      } finally {
        if (alive) setLoading(false);
      }
    }
    void init();
    return () => {
      alive = false;
    };
  }, []);

  const navigateTo = (
    nextTab: NavTab,
    itemId?: string,
    subTab?: 'full' | 'quick' | SpeakingSubTab
  ) => {
    stopSpeaking();
    setTab(nextTab);
    setDeepItemId(itemId);
    if (nextTab === 'conversations') {
      setConvSubTab(subTab === 'quick' ? 'quick' : 'full');
    } else if (nextTab === 'speaking') {
      setSpeakSubTab(
        subTab === 'reflex' || subTab === 'monologue' || subTab === 'builder' || subTab === 'srs'
          ? subTab
          : undefined
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col pb-20 md:pb-8">
      {/* Top Navbar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor:
            progress.preferences.theme === 'dark'
              ? 'rgba(19, 19, 18, 0.88)'
              : 'rgba(250, 248, 245, 0.90)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center text-white font-extrabold text-sm shadow-xs"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              SF
            </div>
            <div className="text-left">
              <div className="font-extrabold text-base leading-none tracking-tight">
                SpeakFlow
              </div>
              <div className="text-[10px] font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Natural English Studio
              </div>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateTo(id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--bg-accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5">
            <div
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold"
              style={{ backgroundColor: 'var(--bg-accent-soft)', color: 'var(--accent)' }}
              title="Today's XP"
            >
              <Zap className="h-3.5 w-3.5" />
              {progress.dailyXp || 0} XP
            </div>

            <div
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold"
              style={{ backgroundColor: 'var(--bg-amber-soft)', color: 'var(--amber)' }}
              title="Daily speaking streak"
            >
              <Flame className="h-3.5 w-3.5" />
              {progress.streakDays}d
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border cursor-pointer hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="Toggle Light / Night mode"
            >
              {progress.preferences.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-xl border cursor-pointer hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="Voice, Speed & Backup Settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 sm:py-8">
        {loading ? (
          <div className="surface-card rounded-3xl p-12 text-center space-y-3">
            <div
              className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin mx-auto"
              style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }}
            />
            <p className="text-sm font-semibold">
              Loading your 1,150+ conversations &amp; speaking studio...
            </p>
          </div>
        ) : loadError ? (
          <div className="surface-card rounded-3xl p-10 text-center space-y-2">
            <p className="text-base font-bold" style={{ color: 'var(--rose)' }}>
              Could not load content library
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {loadError}
            </p>
          </div>
        ) : (
          <>
            {tab === 'home' && (
              <HomePage
                conversations={conversations}
                quickExchanges={quickExchanges}
                stories={stories}
                phrases={phrases}
                grammar={grammar}
                prompts={prompts}
                onNavigate={navigateTo}
              />
            )}
            {tab === 'conversations' && (
              <ConversationsPage
                conversations={conversations}
                quickExchanges={quickExchanges}
                initialId={deepItemId}
                initialSubTab={convSubTab}
              />
            )}
            {tab === 'stories' && (
              <StoriesPage stories={stories} initialId={deepItemId} />
            )}
            {tab === 'phrases' && <PhraseBankPage phrases={phrases} />}
            {tab === 'grammar' && (
              <GrammarLabPage lessons={grammar} initialId={deepItemId} />
            )}
            {tab === 'speaking' && (
              <SpeakingClubPage
                prompts={prompts}
                phrases={phrases}
                quickExchanges={quickExchanges}
                initialPromptId={deepItemId}
                initialSubTab={speakSubTab}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t px-1 py-1.5 grid grid-cols-6 gap-0.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigateTo(id)}
              className="flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-semibold cursor-pointer"
              style={{
                color: active ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              <Icon className="h-4 w-4 mb-0.5" />
              <span className="truncate max-w-full">{label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
