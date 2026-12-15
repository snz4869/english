import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Flame,
  Home,
  Layers,
  MessageCircle,
  Mic,
  Palette,
  Settings,
  Sparkles,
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
  AppTheme,
  Conversation,
  GrammarLesson,
  PhraseItem,
  QuickExchange,
  SpeakingPrompt,
  Story,
} from './types/content';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Today', shortLabel: 'Today', icon: Home },
  { id: 'conversations', label: 'Dialogues', shortLabel: 'Dialogues', icon: MessageCircle },
  { id: 'stories', label: 'Stories', shortLabel: 'Stories', icon: BookOpen },
  { id: 'phrases', label: 'Phrases', shortLabel: 'Phrases', icon: Layers },
  { id: 'grammar', label: 'Grammar', shortLabel: 'Grammar', icon: Sparkles },
  { id: 'speaking', label: 'Drills', shortLabel: 'Drills', icon: Mic },
];

const THEME_LABELS: Record<AppTheme, string> = {
  arcade: 'Studio',
  midnight: 'Obsidian',
  sunset: 'Paper',
  ocean: 'Nordic',
};

const AppShell: React.FC = () => {
  const { progress, cycleTheme } = useApp();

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
    <div className="min-h-screen flex flex-col pb-16 md:pb-8">
      {/* Sleek Frosted Top Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor:
            progress.preferences.theme === 'midnight'
              ? 'rgba(11, 15, 20, 0.85)'
              : 'rgba(255, 255, 255, 0.85)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 h-14 flex items-center justify-between gap-2">
          {/* Minimal Brand */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2 cursor-pointer group shrink-0"
          >
            <div
              className="h-7 w-7 rounded-lg flex items-center justify-center text-white font-bold text-xs tracking-tight"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              SF
            </div>
            <span className="font-bold text-sm tracking-tight">SpeakFlow</span>
          </button>

          {/* Desktop Clean Segmented Nav */}
          <nav className="hidden md:flex items-center gap-0.5 rounded-lg p-0.5" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateTo(id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    boxShadow: active ? '0 1px 2px rgba(15, 23, 42, 0.06)' : undefined,
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Compact Right Metrics & Controls */}
          <div className="flex items-center gap-1.5">
            <div
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="Today's XP"
            >
              <Zap className="h-3 w-3" style={{ color: 'var(--accent)' }} />
              {progress.dailyXp || 0}
            </div>

            <div
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="Daily speaking streak"
            >
              <Flame className="h-3 w-3" style={{ color: 'var(--amber-bright)' }} />
              {progress.streakDays}d
            </div>

            <button
              type="button"
              onClick={cycleTheme}
              className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="Switch theme (Studio / Obsidian / Paper / Nordic)"
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{THEME_LABELS[progress.preferences.theme]}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-1.5 rounded-lg border cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="Settings, Voice & Backup"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6">
        {loading ? (
          <div className="surface-card rounded-xl p-10 text-center space-y-2.5">
            <div
              className="h-6 w-6 rounded-full border-2 border-t-transparent animate-spin mx-auto"
              style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }}
            />
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Loading studio content...
            </p>
          </div>
        ) : loadError ? (
          <div className="surface-card rounded-xl p-8 text-center space-y-1.5">
            <p className="text-sm font-semibold" style={{ color: 'var(--rose)' }}>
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

      {/* Sleek Frosted Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md px-1 py-1 grid grid-cols-6 gap-0.5"
        style={{
          backgroundColor:
            progress.preferences.theme === 'midnight'
              ? 'rgba(11, 15, 20, 0.92)'
              : 'rgba(255, 255, 255, 0.92)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {NAV_ITEMS.map(({ id, shortLabel, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigateTo(id)}
              className="flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--bg-accent-soft)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              <Icon className="h-4 w-4 mb-0.5" />
              <span className="truncate max-w-full">{shortLabel}</span>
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
