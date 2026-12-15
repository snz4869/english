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
  icon: React.ComponentType<{ className?: string }>;
  activeBg: string;
  activeColor: string;
  activeBorder: string;
}[] = [
  {
    id: 'home',
    label: 'Today',
    icon: Home,
    activeBg: 'var(--bg-accent-soft)',
    activeColor: 'var(--accent-dark)',
    activeBorder: 'var(--accent)',
  },
  {
    id: 'conversations',
    label: 'Dialogues',
    icon: MessageCircle,
    activeBg: 'var(--bg-sky-soft)',
    activeColor: 'var(--sky-dark)',
    activeBorder: 'var(--sky)',
  },
  {
    id: 'stories',
    label: 'Stories',
    icon: BookOpen,
    activeBg: 'var(--bg-violet-soft)',
    activeColor: 'var(--violet)',
    activeBorder: 'var(--violet)',
  },
  {
    id: 'phrases',
    label: '1,200+ Chunks',
    icon: Layers,
    activeBg: 'var(--bg-amber-soft)',
    activeColor: 'var(--amber)',
    activeBorder: 'var(--amber-bright)',
  },
  {
    id: 'grammar',
    label: 'Spoken Lab',
    icon: Sparkles,
    activeBg: 'var(--bg-violet-soft)',
    activeColor: 'var(--violet)',
    activeBorder: 'var(--violet)',
  },
  {
    id: 'speaking',
    label: 'Speak & Drills',
    icon: Mic,
    activeBg: 'var(--bg-rose-soft)',
    activeColor: 'var(--rose)',
    activeBorder: 'var(--rose)',
  },
];

const THEME_LABELS: Record<AppTheme, string> = {
  arcade: 'Arcade Pop',
  midnight: 'Midnight',
  sunset: 'Sunset',
  ocean: 'Ocean',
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
    <div className="min-h-screen flex flex-col pb-20 md:pb-10">
      {/* Vibrant Sticky Top HUD */}
      <header
        className="sticky top-0 z-30 border-b-2 backdrop-blur-md"
        style={{
          backgroundColor:
            progress.preferences.theme === 'midnight'
              ? 'rgba(19, 31, 36, 0.92)'
              : 'rgba(255, 255, 255, 0.92)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Playful Brand Logo */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div
              className="h-10 w-10 rounded-2xl flex items-center justify-center text-white font-display font-black text-base shadow-sm transition-transform group-hover:scale-105"
              style={{
                background: 'var(--hero-gradient)',
                borderBottom: '3px solid rgba(0,0,0,0.2)',
              }}
            >
              SF
            </div>
            <div className="text-left">
              <div className="font-display font-black text-lg leading-none tracking-tight">
                SpeakFlow
              </div>
              <div
                className="text-[10px] font-bold uppercase tracking-wider mt-0.5"
                style={{ color: 'var(--sky)' }}
              >
                Fluency Studio
              </div>
            </div>
          </button>

          {/* Desktop Color-Coded Nav */}
          <nav className="hidden md:flex items-center gap-1.5">
            {NAV_ITEMS.map(({ id, label, icon: Icon, activeBg, activeColor, activeBorder }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateTo(id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? activeBg : 'transparent',
                    color: active ? activeColor : 'var(--text-secondary)',
                    border: active ? `2px solid ${activeBorder}` : '2px solid transparent',
                  }}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Gamified HUD Right Controls */}
          <div className="flex items-center gap-1.5">
            <div
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
              style={{
                backgroundColor: 'var(--bg-sky-soft)',
                color: 'var(--sky-dark)',
                borderColor: 'var(--sky)',
              }}
              title="Today's XP"
            >
              <Zap className="h-3.5 w-3.5 fill-current" />
              {progress.dailyXp || 0} XP
            </div>

            <div
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2"
              style={{
                backgroundColor: 'var(--bg-amber-soft)',
                color: 'var(--amber)',
                borderColor: 'var(--amber-bright)',
              }}
              title="Daily speaking streak"
            >
              <Flame className="h-3.5 w-3.5 fill-current" />
              {progress.streakDays}d
            </div>

            <button
              type="button"
              onClick={cycleTheme}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-violet-soft)',
                borderColor: 'var(--violet)',
                color: 'var(--violet)',
              }}
              title="Switch color theme (Arcade Pop / Midnight / Sunset / Ocean)"
            >
              <Palette className="h-4 w-4" />
              <span className="hidden lg:inline">{THEME_LABELS[progress.preferences.theme]}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-xl border-2 cursor-pointer hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="Themes, Voice, Speed & Backup"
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
              className="h-9 w-9 rounded-full border-4 border-t-transparent animate-spin mx-auto"
              style={{ borderColor: 'var(--sky)', borderTopColor: 'transparent' }}
            />
            <p className="text-sm font-bold">
              Loading your 1,150+ conversations &amp; interactive fluency studio...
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
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t-2 px-1 py-1.5 grid grid-cols-6 gap-0.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon, activeColor, activeBg }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigateTo(id)}
              className="flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-extrabold cursor-pointer"
              style={{
                backgroundColor: active ? activeBg : 'transparent',
                color: active ? activeColor : 'var(--text-muted)',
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
