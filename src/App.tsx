import { useState, useEffect, useCallback, useRef } from 'react';
import type { User } from 'firebase/auth';
import { Navbar } from './components/Navbar';
import { ChatSidebar } from './components/ChatSidebar';
import { DrawioViewer } from './components/DrawioViewer';
import { PrecisionArchitectureCanvas } from './components/PrecisionArchitectureCanvas';
import { XmlEditorModal } from './components/XmlEditorModal';
import { ProviderSettingsModal } from './components/ProviderSettingsModal';
import { TemplateGallery } from './components/TemplateGallery';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { HistoryDrawerModal } from './components/HistoryDrawerModal';
import { CloudDiagramsModal } from './components/CloudDiagramsModal';
import { WelcomePage } from './components/WelcomePage';
import { DocumentUploadModal } from './components/DocumentUploadModal';
import { PricingModal } from './components/PricingModal';
import { UpgradePromptModal } from './components/UpgradePromptModal';
import { SupportModal } from './components/SupportModal';
import { AcademicTikzModal } from './components/AcademicTikzModal';
import { MermaidImportModal } from './components/MermaidImportModal';
import { LivingSimulatorModal } from './components/LivingSimulatorModal';
import { IacExportModal } from './components/IacExportModal';
import { SecurityThreatModal } from './components/SecurityThreatModal';
import { ArchitectureDiffModal } from './components/ArchitectureDiffModal';
import { VectorCanvasModal } from './components/VectorCanvasModal';
import { WhiteboardUploadModal } from './components/WhiteboardUploadModal';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { AccountManagementModal, type AccountTab } from './components/AccountManagementModal';
import { applyElkLayoutToXml } from './services/elkLayoutEngine';
import { applyStrictAcademicGraphLayout } from './services/layoutEngine';
import {
  resolveUserEntitlement,
  type UserEntitlementRecord,
  type PlanType
} from './services/entitlementService';
import type { ChatMessage, LLMConfig, SampleTemplate, UserPreferences, DiagramHistoryItem, ColorPalette, DiagramComplexity } from './types';
import { generateDiagramXml } from './services/llmService';
import { repairAndValidateXml, applyColorPalette, downloadDrawioFile, downloadXmlFile, generateDrawioUrl, cleanAssistantChatResponse } from './services/xmlParser';
import { exportDiagramToTikz } from './services/academicExporter';
import { exportDiagramToSvg, downloadSvgFile } from './services/vectorExporter';
import { generateAgentDiagramWalkthrough } from './services/agentWalkthroughService';
import { subscribeToAuth } from './services/authService';
import {
  saveDiagramToCloud,
  fetchUserDiagrams,
  updateDiagramTitle,
  saveChatHistoryToCloud,
  fetchChatHistoryFromCloud,
  saveDiagramHistoryToCloud,
  fetchDiagramHistoryFromCloud,
  clearDiagramHistoryInCloud
} from './services/cloudSyncService';
import { decodeDiagramFromUrl, clearDiagramFromUrl } from './services/shareService';
import { buildDocumentToDiagramPrompt } from './services/promptTemplates';
import type { ParsedDocument, DiagramIntent } from './services/documentParser';
import { multiplayerClient, type CollaboratorPeer } from './services/socketClient';
import { PanelRightOpen, Undo2, Redo2 } from 'lucide-react';

const DEFAULT_CONFIG: LLMConfig = {
  provider: 'groq',
  baseUrl: 'https://api.groq.com/openai/v1',
  apiKey: '',        // Users enter their own key via Settings
  model: 'llama-3.3-70b-versatile',
  temperature: 0.1
};

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  fontSize: 'medium'
};

export function App() {
  const [config, setConfig] = useState<LLMConfig>(() => {
    try {
      const saved = localStorage.getItem('diagramai_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.provider === 'groq') {
          if (!parsed.baseUrl || !parsed.baseUrl.includes('openai/v1')) {
            parsed.baseUrl = 'https://api.groq.com/openai/v1';
          }
          const isInvalid =
            !parsed.model ||
            parsed.model.includes('deepseek') ||
            parsed.model.includes('qwen') ||
            parsed.model.includes('gemma') ||
            parsed.model.includes('mixtral') ||
            parsed.model.includes('preview') ||
            parsed.model === 'llama3-8b-8192' ||
            parsed.model === 'llama3-70b-8192';
          if (isInvalid) {
            parsed.model = 'llama-3.3-70b-versatile';
          }
        }
        return parsed;
      }
      return DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  });

  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    try {
      const saved = localStorage.getItem('diagramai_preferences');
      if (saved) return JSON.parse(saved);
      return DEFAULT_PREFERENCES;
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem('diagramai_preferences');
    if (saved) {
      try {
        const p = JSON.parse(saved);
        if (p.theme === 'dark') return true;
        if (p.theme === 'light') return false;
      } catch {}
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Apply Theme & Font Size Scaling dynamically in real-time (Default: 12.5px compact vast 80% view)
  useEffect(() => {
    let px = 12.5;
    if (typeof preferences.fontSize === 'number') {
      px = preferences.fontSize;
    } else if (preferences.fontSize === 'small') {
      px = 11;
    } else if (preferences.fontSize === 'medium') {
      px = 12.5;
    } else if (preferences.fontSize === 'large') {
      px = 14;
    } else if (preferences.fontSize === 'xlarge') {
      px = 16;
    } else if (typeof preferences.fontSize === 'string') {
      const parsed = parseFloat(preferences.fontSize);
      if (!isNaN(parsed) && parsed >= 8 && parsed <= 40) px = parsed;
    }
    document.documentElement.style.fontSize = `${px}px`;

    const applyTheme = () => {
      const darkActive =
        preferences.theme === 'dark' ||
        (preferences.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

      setIsDark(darkActive);
      if (darkActive) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    };

    applyTheme();

    if (preferences.theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyTheme();
      media.addEventListener('change', listener);
      return () => media.removeEventListener('change', listener);
    }
  }, [preferences]);

  // Firebase Authentication & Cloud Sync States
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [cloudDiagramCount, setCloudDiagramCount] = useState<number>(0);
  const [syncStatus, setSyncStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Diagram & History States with Instant Persistence Across Refresh
  const [canvasMode, setCanvasMode] = useState<'precision' | 'drawio'>('precision');
  const [currentXml, setCurrentXml] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('diagramai_active_xml');
      return saved || '';
    } catch {
      return '';
    }
  });
  const [loadKey, setLoadKey] = useState<number>(1);
  const [diagramTitle, setDiagramTitle] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('diagramai_active_title');
      return saved || 'Untitled Diagram';
    } catch {
      return 'Untitled Diagram';
    }
  });
  const [historyStack, setHistoryStack] = useState<DiagramHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('diagramai_history_active');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      return [];
    } catch {
      return [];
    }
  });
  const [historyIndex, setHistoryIndex] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('diagramai_history_active');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.length - 1;
      }
      return -1;
    } catch {
      return -1;
    }
  });
  const lastCanvasDiffRef = useRef<string>('');

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem('diagramai_messages_active');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return [
        {
          id: 'welcome-1',
          role: 'assistant',
          content: `Welcome to **Diagram AI**.\n\nEnter any architecture or system prompt below (e.g. *"Design an e-commerce checkout flow"* or *"Microservices architecture for video streaming"*), upload a PDF/DOCX document, or pick a starter template from the top bar.`,
          timestamp: Date.now()
        }
      ];
    } catch {
      return [
        {
          id: 'welcome-1',
          role: 'assistant',
          content: `Welcome to **Diagram AI**.\n\nEnter any architecture or system prompt below (e.g. *"Design an e-commerce checkout flow"* or *"Microservices architecture for video streaming"*), upload a PDF/DOCX document, or pick a starter template from the top bar.`,
          timestamp: Date.now()
        }
      ];
    }
  });
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [documentToUpload, setDocumentToUpload] = useState<File | null>(null);

  // Continuously sync active workspace, chat messages, and diagram version history
  useEffect(() => {
    try {
      if (currentXml) {
        localStorage.setItem('diagramai_active_xml', currentXml);
      }
    } catch {}
  }, [currentXml]);

  useEffect(() => {
    try {
      if (diagramTitle) {
        localStorage.setItem('diagramai_active_title', diagramTitle);
      }
    } catch {}
  }, [diagramTitle]);

  useEffect(() => {
    saveChatHistoryToCloud(user ? user.uid : null, messages);
  }, [messages, user]);

  useEffect(() => {
    saveDiagramHistoryToCloud(user ? user.uid : null, historyStack);
  }, [historyStack, user]);

  // Decode shareable diagram from URL hash on mount
  useEffect(() => {
    const sharedXml = decodeDiagramFromUrl();
    if (sharedXml) {
      const repaired = repairAndValidateXml(sharedXml);
      setCurrentXml(repaired);
      setDiagramTitle('Shared Diagram');
      clearDiagramFromUrl();
    }
  }, []);

  // Auto-open Settings on first launch if no API key is saved
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('diagramai_config');
      if (!saved) return true;
      const parsed = JSON.parse(saved);
      return !parsed.apiKey;
    } catch {
      return true;
    }
  });

  // Sidebar Layout States
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('diagramai_sidebar_width');
      if (saved) {
        const val = parseInt(saved, 10);
        if (!isNaN(val) && val >= 260 && val <= 1200) return val;
      }
      return 350;
    } catch {
      return 350;
    }
  });
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Modals States
  const [isXmlEditorOpen, setIsXmlEditorOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isCloudModalOpen, setIsCloudModalOpen] = useState(false);
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [isAcademicTikzOpen, setIsAcademicTikzOpen] = useState(false);
  const [isMermaidModalOpen, setIsMermaidModalOpen] = useState(false);
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const [isIacModalOpen, setIsIacModalOpen] = useState(false);
  const [isThreatModalOpen, setIsThreatModalOpen] = useState(false);
  const [isVectorStudioOpen, setIsVectorStudioOpen] = useState(false);
  const [isWhiteboardModalOpen, setIsWhiteboardModalOpen] = useState(false);
  const [isDiffModalOpen, setIsDiffModalOpen] = useState(false);
  const [diffBaselineXml, setDiffBaselineXml] = useState<string>('');
  const [diffProposedXml, setDiffProposedXml] = useState<string>('');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signin');
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState<AccountTab>('profile');
  const [userEntitlement, setUserEntitlement] = useState<UserEntitlementRecord | null>(null);
  const [collaborators, setCollaborators] = useState<CollaboratorPeer[]>([]);
  const [collaboratorCursors, setCollaboratorCursors] = useState<Map<string, { id: string; name: string; color: string; x: number; y: number }>>(new Map());
  const [lockedFeatureModal, setLockedFeatureModal] = useState<{
    isOpen: boolean;
    featureName: string;
    requiredPlan: 'BASIC' | 'ENGINEER' | 'PREMIUM';
  }>({
    isOpen: false,
    featureName: '',
    requiredPlan: 'BASIC'
  });

  const currentPlan: PlanType = userEntitlement?.isExpired ? 'TRIAL_EXPIRED' : (userEntitlement?.plan || 'TRIAL');

  const refreshBackendEntitlement = useCallback(async (targetUser?: User | null) => {
    const u = targetUser !== undefined ? targetUser : user;
    try {
      const data = await resolveUserEntitlement(u);
      setUserEntitlement(data);
    } catch (err) {
      console.error('Failed to resolve user entitlement:', err);
    }
  }, [user]);

  useEffect(() => {
    refreshBackendEntitlement(user);
  }, [user, refreshBackendEntitlement]);

  // Periodic 30-second heartbeat check to strictly expire 24h trial in real-time
  useEffect(() => {
    const interval = setInterval(() => {
      if (userEntitlement?.trialExpiresAt && !userEntitlement.isPaid) {
        if (Date.now() >= userEntitlement.trialExpiresAt && !userEntitlement.isExpired) {
          setUserEntitlement((prev) =>
            prev ? { ...prev, plan: 'TRIAL_EXPIRED', isExpired: true, trialRemainingMs: 0 } : null
          );
        }
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [userEntitlement]);

  const previousUserIdRef = useRef<string | null>(null);

  // Subscribe to Firebase Auth State
  useEffect(() => {
    const unsubscribe = subscribeToAuth((currentUser) => {
      const prevUid = previousUserIdRef.current;
      const nextUid = currentUser ? currentUser.uid : null;

      setUser(currentUser);
      setIsAuthLoading(false); // Auth state resolved — stop showing loading screen

      if (currentUser) {
        // If switching between two different user accounts, load that user's chat and history
        if (prevUid && prevUid !== nextUid) {
          fetchChatHistoryFromCloud(currentUser.uid).then((msgs) => {
            if (msgs && msgs.length > 0) setMessages(msgs);
          });
          fetchDiagramHistoryFromCloud(currentUser.uid).then((hist) => {
            if (hist && hist.length > 0) {
              setHistoryStack(hist);
              setHistoryIndex(hist.length - 1);
            }
          });
        } else {
          // Same user or initial load: restore / sync chat and history from Firestore
          fetchChatHistoryFromCloud(currentUser.uid).then((msgs) => {
            if (msgs && msgs.length > 0) {
              setMessages((prev) => (prev.length <= 1 && prev[0]?.id?.startsWith('welcome') ? msgs : prev));
            }
          });
          fetchDiagramHistoryFromCloud(currentUser.uid).then((hist) => {
            if (hist && hist.length > 0) {
              setHistoryStack((prev) => (prev.length === 0 ? hist : prev));
              setHistoryIndex((prev) => (prev === -1 ? hist.length - 1 : prev));
            }
          });
        }

        previousUserIdRef.current = nextUid;
        refreshBackendEntitlement(currentUser);
        fetchUserDiagrams(currentUser.uid).then((list) => {
          setCloudDiagramCount(list.length);
        }).catch((err) => console.error('Failed to count cloud diagrams', err));
      } else {
        previousUserIdRef.current = null;
        setUserEntitlement(null);
        fetchUserDiagrams(null).then((list) => {
          setCloudDiagramCount(list.length);
        });
      }
    });
    return () => unsubscribe();
  }, [refreshBackendEntitlement]);

  // Real-time Multiplayer WebSockets & Live Presence
  useEffect(() => {
    multiplayerClient.connect();
    const sessionUser = user
      ? { id: user.uid, name: user.displayName || user.email?.split('@')[0] || 'Architect', avatar: user.photoURL || undefined }
      : { id: `guest-${Math.random().toString(36).substring(2, 7)}`, name: 'Guest Architect' };

    const activeRoomId = (diagramTitle ? diagramTitle.trim().toLowerCase().replace(/\s+/g, '-') : 'global-architecture-room');
    multiplayerClient.joinDiagram(activeRoomId, sessionUser);

    const unsubPeers = multiplayerClient.onPeersChange((peers) => {
      setCollaborators(peers);
    });

    const unsubCursors = multiplayerClient.onCursorChange((c) => {
      setCollaboratorCursors((prev) => {
        const next = new Map(prev);
        next.set(c.socketId, { id: c.socketId, name: c.name, color: c.color, x: c.x, y: c.y });
        return next;
      });
    });

    const unsubBroadcast = multiplayerClient.onDiagramBroadcast((data) => {
      if (data.xml && data.xml !== currentXml) {
        setCurrentXml(data.xml);
        setSyncStatus({ type: 'success', message: `${data.description}` });
        setTimeout(() => setSyncStatus(null), 3000);
      }
    });

    return () => {
      unsubPeers();
      unsubCursors();
      unsubBroadcast();
    };
  }, [user, diagramTitle, currentXml]);

  // Sync to Cloud Storage helper (Available for all users & tiers)
  const syncToCloud = useCallback(async (xml: string, title?: string, promptText?: string) => {
    if (!xml) return;
    try {
      setIsSyncing(true);
      const uid = user ? user.uid : null;
      const result = await saveDiagramToCloud(uid, {
        title: title || 'Untitled Diagram',
        xml,
        prompt: promptText || ''
      });
      const list = await fetchUserDiagrams(uid);
      setCloudDiagramCount(list.length);
      if (result.success) {
        setSyncStatus({ type: 'success', message: '✓ Saved to cloud' });
      }
    } catch (err: any) {
      console.error('Cloud auto-sync error:', err);
    } finally {
      setIsSyncing(false);
      // Auto-clear after 3 seconds
      setTimeout(() => setSyncStatus(null), 3000);
    }
  }, [user]);

  // Push a new version to history stack & auto-sync to cloud
  const pushHistorySnapshot = useCallback((xml: string, promptText: string, title?: string) => {
    if (!xml) return;
    const resolvedTitle = title || promptText.slice(0, 32) || 'Diagram Snapshot';
    const newItem: DiagramHistoryItem = {
      id: `hist-${Date.now()}`,
      timestamp: Date.now(),
      title: resolvedTitle,
      prompt: promptText,
      xml
    };

    setHistoryStack((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      return [...sliced, newItem];
    });
    setHistoryIndex((prev) => prev + 1);

    // Auto sync to cloud if authenticated
    syncToCloud(xml, resolvedTitle, promptText);
  }, [historyIndex, syncToCloud]);

  // Undo / Redo
  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      const target = historyStack[newIndex];
      if (target) {
        setHistoryIndex(newIndex);
        setCurrentXml(target.xml);
        setLoadKey((k) => k + 1);
        setDiagramTitle(target.title);
      }
    }
  }, [historyIndex, historyStack]);

  const handleRedo = useCallback(() => {
    if (historyIndex < historyStack.length - 1) {
      const newIndex = historyIndex + 1;
      const target = historyStack[newIndex];
      if (target) {
        setHistoryIndex(newIndex);
        setCurrentXml(target.xml);
        setLoadKey((k) => k + 1);
        setDiagramTitle(target.title);
      }
    }
  }, [historyIndex, historyStack]);

  const handleRestoreHistoryIndex = (index: number) => {
    const target = historyStack[index];
    if (target) {
      setHistoryIndex(index);
      setCurrentXml(target.xml);
      setLoadKey((k) => k + 1);
      setDiagramTitle(target.title);
      setIsHistoryOpen(false);
    }
  };

  const handleClearHistory = async () => {
    setHistoryStack([]);
    setHistoryIndex(-1);
    try {
      localStorage.setItem('diagramai_history_active', '[]');
      if (user?.uid) {
        localStorage.setItem(`diagramai_history_${user.uid}`, '[]');
      }
    } catch {}
    await clearDiagramHistoryInCloud(user ? user.uid : null);
  };

  // Color Theme Palette Application
  const handleApplyPalette = (palette: ColorPalette) => {
    if (!currentXml) return;
    const recolored = applyColorPalette(currentXml, palette);
    setCurrentXml(recolored);
    setLoadKey((k) => k + 1);
    pushHistorySnapshot(recolored, `Applied ${palette} theme palette`, diagramTitle);
  };

  const handleApplyPrecisionLayout = async (algorithm: 'layered' | 'orthogonal' | 'mrtree' | 'academic') => {
    if (!currentXml) return;
    try {
      let resultXml = currentXml;
      let desc = '';
      if (algorithm === 'academic') {
        resultXml = applyStrictAcademicGraphLayout(currentXml);
        desc = 'Academic Strict 8-Stage Layout';
      } else if (algorithm === 'mrtree') {
        const res = await applyElkLayoutToXml(currentXml, { algorithm: 'mrtree' });
        if (res.success) {
          resultXml = res.xml;
          desc = 'ELK Tree Hierarchy Layout';
        }
      } else if (algorithm === 'orthogonal') {
        const res = await applyElkLayoutToXml(currentXml, { algorithm: 'layered', edgeRouting: 'ORTHOGONAL' });
        if (res.success) {
          resultXml = res.xml;
          desc = 'ELK Orthogonal Architecture Layout';
        }
      } else {
        const res = await applyElkLayoutToXml(currentXml, { algorithm: 'layered' });
        if (res.success) {
          resultXml = res.xml;
          desc = 'ELK Layered (Sugiyama) Layout';
        }
      }

      const validated = repairAndValidateXml(resultXml);
      setCurrentXml(validated);
      setLoadKey((k) => k + 1);
      pushHistorySnapshot(validated, `Applied ${desc}`, diagramTitle);
      setSyncStatus({ type: 'success', message: `${desc} applied!` });
      setTimeout(() => setSyncStatus(null), 3000);
    } catch (err) {
      console.error('Failed to apply precision layout:', err);
      setSyncStatus({ type: 'error', message: 'Failed to compute layout.' });
      setTimeout(() => setSyncStatus(null), 3000);
    }
  };

  // Resize mouse events
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const minWidth = 260;
      const maxWidth = Math.min(1200, Math.floor(window.innerWidth * 0.75));
      const newWidth = Math.max(minWidth, Math.min(maxWidth, window.innerWidth - e.clientX));
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
        try {
          localStorage.setItem('diagramai_sidebar_width', sidebarWidth.toString());
        } catch (err) {
          console.error('Failed to save sidebar width', err);
        }
      }
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, sidebarWidth]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

      if (cmdOrCtrl && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      } else if (cmdOrCtrl && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (currentPlan === 'TRIAL' || currentPlan === 'TRIAL_EXPIRED') {
          setLockedFeatureModal({
            isOpen: true,
            featureName: 'Save & Export .drawio Diagrams',
            requiredPlan: 'BASIC'
          });
          return;
        }
        if (currentXml) {
          downloadDrawioFile(currentXml, `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.drawio`);
        }
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setIsHistoryOpen((prev) => !prev);
      } else if (cmdOrCtrl && e.key === ',') {
        e.preventDefault();
        setIsSettingsOpen((prev) => !prev);
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        // Undo if focus is not in an input/textarea
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          handleUndo();
        }
      } else if ((cmdOrCtrl && e.key.toLowerCase() === 'y') || (cmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'z')) {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          handleRedo();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [currentXml, diagramTitle, handleUndo, handleRedo]);

  const handleResetWidth = () => {
    setSidebarWidth(380);
    try {
      localStorage.setItem('diagramai_sidebar_width', '380');
    } catch {}
  };

  const saveConfig = (newConfig: LLMConfig) => {
    setConfig(newConfig);
    try {
      localStorage.setItem('diagramai_config', JSON.stringify(newConfig));
    } catch (e) {
      console.error('Failed to save config to localStorage', e);
    }
  };

  const savePreferences = (newPrefs: UserPreferences) => {
    setPreferences(newPrefs);
    try {
      localStorage.setItem('diagramai_preferences', JSON.stringify(newPrefs));
    } catch (e) {
      console.error('Failed to save preferences to localStorage', e);
    }
  };

  const handleOpenDiffReview = (baseline?: string, proposed?: string) => {
    const base = baseline || (historyStack.length > 1 ? historyStack[historyStack.length - 2].xml : currentXml);
    const prop = proposed || currentXml;
    setDiffBaselineXml(base);
    setDiffProposedXml(prop);
    setIsDiffModalOpen(true);
  };

  const handleSendMessage = async (prompt: string, complexity?: DiagramComplexity) => {
    if (!prompt.trim() || isGenerating) return;

    // Strict Dynamic Free Trial Expiration Check (24h single use per Gmail / device)
    const isDynamicallyExpired =
      currentPlan === 'TRIAL_EXPIRED' ||
      userEntitlement?.isExpired ||
      (userEntitlement?.trialExpiresAt && !userEntitlement.isPaid && Date.now() >= userEntitlement.trialExpiresAt);

    if (isDynamicallyExpired) {
      if (currentPlan !== 'TRIAL_EXPIRED') {
        setUserEntitlement((prev) =>
          prev ? { ...prev, plan: 'TRIAL_EXPIRED', isExpired: true, trialRemainingMs: 0 } : null
        );
      }
      setLockedFeatureModal({
        isOpen: true,
        featureName: 'AI Diagram Generator (24h Free Trial Expired)',
        requiredPlan: 'BASIC'
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `user-${Date.now()}`,
          role: 'user',
          content: prompt,
          timestamp: Date.now()
        },
        {
          id: `lock-${Date.now() + 1}`,
          role: 'assistant',
          content: `🔒 **24-Hour Free Trial Expired**: Your 24-hour free trial has ended for account **${user?.email || 'this device'}**.\n\nFree trials can only be activated once per Google Account / device. Please upgrade to **Basic (₹79/mo)**, **Engineer (₹99/mo)**, or **Premium (₹199/mo)** to continue generating diagrams.`,
          timestamp: Date.now() + 1,
          status: 'error'
        }
      ]);
      return;
    }

    // Strict Free Trial Provider Lock (Groq only)
    if (currentPlan === 'TRIAL' && config.provider !== 'groq' && config.provider !== 'mock') {
      setLockedFeatureModal({
        isOpen: true,
        featureName: `AI Provider (${config.provider.toUpperCase()})`,
        requiredPlan: 'BASIC'
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `user-${Date.now()}`,
          role: 'user',
          content: prompt,
          timestamp: Date.now()
        },
        {
          id: `lock-${Date.now() + 1}`,
          role: 'assistant',
          content: `🔒 **Provider Locked on Free Trial**: The Free Trial plan allows **Groq** only with your own Groq API key.\n\nTo use **Google**, **OpenRouter**, or other cloud AI models, please upgrade to the **Basic Plan (₹79/mo)**.`,
          timestamp: Date.now() + 1,
          status: 'error'
        }
      ]);
      return;
    }

    // Strict Basic Provider Lock (No Local Models)
    if (currentPlan === 'BASIC' && (config.provider === 'lmstudio' || config.provider === 'ollama')) {
      setLockedFeatureModal({
        isOpen: true,
        featureName: 'Local Models (LM Studio & Ollama)',
        requiredPlan: 'ENGINEER'
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `user-${Date.now()}`,
          role: 'user',
          content: prompt,
          timestamp: Date.now()
        },
        {
          id: `lock-${Date.now() + 1}`,
          role: 'assistant',
          content: `🔒 **Local Models Locked**: Connecting to local LLMs (LM Studio / Ollama) is exclusive to the **Engineer Plan (₹99/mo)**.\n\nPlease upgrade to the Engineer plan to run models locally.`,
          timestamp: Date.now() + 1,
          status: 'error'
        }
      ]);
      return;
    }

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: Date.now()
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsGenerating(true);

    try {
      const diffForLlm = lastCanvasDiffRef.current;
      lastCanvasDiffRef.current = '';

      const response = await generateDiagramXml(
        prompt,
        messages,
        config,
        currentXml || undefined,
        diffForLlm || undefined,
        complexity || 'enterprise'
      );

      if (response.xml) {
        const repaired = repairAndValidateXml(response.xml);
        setCurrentXml(repaired);
        setLoadKey((k) => k + 1);
        const newTitle = messages.length <= 1
          ? prompt.slice(0, 32) + (prompt.length > 32 ? '...' : '')
          : diagramTitle;
        setDiagramTitle(newTitle);

        pushHistorySnapshot(repaired, prompt, newTitle);

        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: generateAgentDiagramWalkthrough(prompt, repaired, response.textResponse),
          timestamp: Date.now(),
          xmlSnippet: repaired,
          status: 'success'
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: cleanAssistantChatResponse(response.textResponse) || 'No valid Draw.io XML block found in output. Try giving a more explicit description.',
          timestamp: Date.now(),
          status: 'error',
          errorMessage: 'No <mxGraphModel> XML found in output'
        };
        setMessages((prev) => [...prev, assistantMessage]);
      }
    } catch (err: any) {
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: `Could not reach AI provider: ${err.message}`,
        timestamp: Date.now(),
        status: 'error',
        errorMessage: err.message || 'Please verify your model connection.'
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleReconstructDiagram = async (prompt: string, targetMessageId?: string) => {
    if (!prompt.trim() || isGenerating) return;

    // Strict Dynamic Free Trial Expiration Check (24h single use per Gmail / device)
    const isDynamicallyExpired =
      currentPlan === 'TRIAL_EXPIRED' ||
      userEntitlement?.isExpired ||
      (userEntitlement?.trialExpiresAt && !userEntitlement.isPaid && Date.now() >= userEntitlement.trialExpiresAt);

    if (isDynamicallyExpired) {
      if (currentPlan !== 'TRIAL_EXPIRED') {
        setUserEntitlement((prev) =>
          prev ? { ...prev, plan: 'TRIAL_EXPIRED', isExpired: true, trialRemainingMs: 0 } : null
        );
      }
      setLockedFeatureModal({
        isOpen: true,
        featureName: 'AI Diagram Generator (24h Free Trial Expired)',
        requiredPlan: 'BASIC'
      });
      return;
    }

    // Strict Free Trial Provider Lock (Groq only)
    if (currentPlan === 'TRIAL' && config.provider !== 'groq' && config.provider !== 'mock') {
      setLockedFeatureModal({
        isOpen: true,
        featureName: `AI Provider (${config.provider.toUpperCase()})`,
        requiredPlan: 'BASIC'
      });
      return;
    }

    // Strict Basic Provider Lock (No Local Models)
    if (currentPlan === 'BASIC' && (config.provider === 'lmstudio' || config.provider === 'ollama')) {
      setLockedFeatureModal({
        isOpen: true,
        featureName: 'Local Models (LM Studio & Ollama)',
        requiredPlan: 'ENGINEER'
      });
      return;
    }

    // Add user re-trigger notice to chat
    const reconstructUserMsg: ChatMessage = {
      id: `user-reconstruct-${Date.now()}`,
      role: 'user',
      content: `🔄 Reconstruct from same prompt: "${prompt}"`,
      timestamp: Date.now()
    };
    setMessages((prev) => [...prev, reconstructUserMsg]);
    setIsGenerating(true);

    try {
      // Find history prior to this turn if targetMessageId is provided
      let historyToUse = messages;
      if (targetMessageId) {
        const targetIdx = messages.findIndex((m) => m.id === targetMessageId);
        if (targetIdx !== -1) {
          historyToUse = messages.slice(0, targetIdx);
        }
      }

      // Pass currentXml = undefined so model rebuilds clean diagram from scratch
      const response = await generateDiagramXml(
        prompt,
        historyToUse,
        config,
        undefined,
        undefined
      );

      if (response.xml) {
        const repaired = repairAndValidateXml(response.xml);
        setCurrentXml(repaired);
        setLoadKey((k) => k + 1);
        const newTitle = messages.length <= 2
          ? prompt.slice(0, 32) + (prompt.length > 32 ? '...' : '')
          : diagramTitle;
        setDiagramTitle(newTitle);

        pushHistorySnapshot(repaired, `Reconstructed: ${prompt.slice(0, 24)}...`, newTitle);

        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: `🔄 **Diagram Reconstructed from prompt**: "${prompt}"\n\n` + generateAgentDiagramWalkthrough(prompt, repaired, response.textResponse),
          timestamp: Date.now(),
          xmlSnippet: repaired,
          status: 'success'
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: cleanAssistantChatResponse(response.textResponse) || 'Could not reconstruct diagram. Try refining your architecture prompt.',
          timestamp: Date.now(),
          status: 'error',
          errorMessage: 'No <mxGraphModel> XML found in output'
        };
        setMessages((prev) => [...prev, assistantMessage]);
      }
    } catch (err: any) {
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: `Could not reconstruct diagram: ${err.message}`,
        timestamp: Date.now(),
        status: 'error',
        errorMessage: err.message || 'Please verify your model connection.'
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRestoreXml = (restoredXml: string) => {
    const repaired = repairAndValidateXml(restoredXml);
    setCurrentXml(repaired);
    setLoadKey((k) => k + 1);
    pushHistorySnapshot(repaired, 'Restored XML Diagram', diagramTitle);
  };

  const handleUndoToMessage = (messageId: string) => {
    const msgIndex = messages.findIndex((m) => m.id === messageId);
    if (msgIndex === -1) return;

    // Find the diagram XML corresponding to or preceding this message
    let targetXml = '';
    for (let i = msgIndex; i >= 0; i--) {
      if (messages[i].xmlSnippet) {
        targetXml = messages[i].xmlSnippet!;
        break;
      }
    }

    // Fallback to initial history snapshot if no earlier message had an xmlSnippet
    if (!targetXml && historyStack.length > 0) {
      targetXml = historyStack[0].xml;
    }

    if (targetXml) {
      const repaired = repairAndValidateXml(targetXml);
      setCurrentXml(repaired);
      setLoadKey((k) => k + 1);
      pushHistorySnapshot(repaired, `Reverted to message #${msgIndex + 1}`, diagramTitle);
    }

    // Rewind conversation history up to this exact message point
    const truncatedMessages = messages.slice(0, msgIndex + 1);
    setMessages(truncatedMessages);
    try {
      localStorage.setItem('diagramai_messages', JSON.stringify(truncatedMessages));
    } catch {}
    if (user) {
      saveChatHistoryToCloud(user.uid, truncatedMessages);
    }
  };

  const handleSelectTemplate = (template: SampleTemplate) => {
    const repaired = repairAndValidateXml(template.xml);
    setCurrentXml(repaired);
    setLoadKey((k) => k + 1);
    setDiagramTitle(template.title);
    pushHistorySnapshot(repaired, `Loaded template: ${template.title}`, template.title);
    setMessages([
      {
        id: `template-${Date.now()}`,
        role: 'assistant',
        content: `Loaded **${template.title}**.\n\nEnter a prompt to customize it or add new components.`,
        timestamp: Date.now(),
        xmlSnippet: repaired
      }
    ]);
  };

  const handleNewDiagram = () => {
    setCurrentXml('');
    setLoadKey((k) => k + 1);
    setDiagramTitle('Untitled Diagram');
    setMessages([]);
  };

  const handleSwitchToDemo = () => {
    const demoConfig: LLMConfig = {
      ...config,
      provider: 'mock'
    };
    saveConfig(demoConfig);
    setMessages((prev) => [
      ...prev,
      {
        id: `demo-${Date.now()}`,
        role: 'assistant',
        content: 'Switched to **Demo / Offline Mode**.',
        timestamp: Date.now()
      }
    ]);
  };

  const handleRenameTitle = (newTitle: string) => {
    setDiagramTitle(newTitle);
    if (user && currentXml) {
      // Sync title change to Firestore if current snapshot is saved
      const lastSnapshot = historyStack[historyIndex];
      if (lastSnapshot) {
        updateDiagramTitle(user.uid, lastSnapshot.id, newTitle);
      }
    }
  };

  const handleDocumentGenerate = async (parsedDoc: ParsedDocument, intent: DiagramIntent) => {
    if (!parsedDoc.text || isGenerating) return;

    if (currentPlan !== 'PREMIUM') {
      setLockedFeatureModal({
        isOpen: true,
        featureName: 'PDF & Document AI Summarizer',
        requiredPlan: 'PREMIUM'
      });
      return;
    }

    // Direct Codebase Ingestion Engine (Docker Compose, Kubernetes, Prisma ERD, OpenAPI)
    if (parsedDoc.codebaseResult?.xml) {
      const codeResult = parsedDoc.codebaseResult;
      const repaired = repairAndValidateXml(codeResult.xml);
      setCurrentXml(repaired);
      setLoadKey((k) => k + 1);
      const newTitle = `${parsedDoc.fileName.replace(/\.[^/.]+$/, '')} (${codeResult.category.toUpperCase()})`;
      setDiagramTitle(newTitle);
      pushHistorySnapshot(repaired, `Ingested ${parsedDoc.fileName}`, newTitle);

      const userMessage: ChatMessage = {
        id: `doc-user-${Date.now()}`,
        role: 'user',
        content: `📁 Ingested codebase configuration **${parsedDoc.fileName}** (${codeResult.category.toUpperCase()}) into live architecture diagram.`,
        timestamp: Date.now()
      };

      const assistantMessage: ChatMessage = {
        id: `doc-assistant-${Date.now() + 1}`,
        role: 'assistant',
        content: `✨ **Codebase Ingestion Complete!**\n\n${codeResult.summary}\n\n• **Components Mapped:** ${codeResult.nodesCount} nodes\n• **Connections / Dependencies:** ${codeResult.edgesCount} links\n\nThe diagram is now loaded on your canvas. You can manually drag or re-color components, or instruct me in chat to add services, scale tiers, or adjust routing!`,
        timestamp: Date.now() + 1,
        xmlSnippet: repaired,
        status: 'success'
      };

      setMessages((prev) => [...prev, userMessage, assistantMessage]);
      return;
    }

    const docPrompt = buildDocumentToDiagramPrompt(intent, parsedDoc.text, parsedDoc.fileName);
    const userDisplayMsg = `📄 Converted **${parsedDoc.fileName}** (${parsedDoc.wordCount.toLocaleString()} words) into a **${intent}** diagram.`;

    const userMessage: ChatMessage = {
      id: `doc-user-${Date.now()}`,
      role: 'user',
      content: userDisplayMsg,
      timestamp: Date.now()
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsGenerating(true);

    try {
      const response = await generateDiagramXml(
        docPrompt,
        messages,
        config,
        currentXml || undefined
      );

      if (response.xml) {
        const repaired = repairAndValidateXml(response.xml);
        setCurrentXml(repaired);
        setLoadKey((k) => k + 1);
        const newTitle = `${parsedDoc.fileName.replace(/\.[^/.]+$/, '')} (${intent})`;
        setDiagramTitle(newTitle);

        pushHistorySnapshot(repaired, `Generated from ${parsedDoc.fileName}`, newTitle);

        const assistantMessage: ChatMessage = {
          id: `doc-assistant-${Date.now()}`,
          role: 'assistant',
          content: generateAgentDiagramWalkthrough(parsedDoc.fileName, repaired, response.textResponse),
          timestamp: Date.now(),
          xmlSnippet: repaired,
          status: 'success'
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        const assistantMessage: ChatMessage = {
          id: `doc-assistant-${Date.now()}`,
          role: 'assistant',
          content: cleanAssistantChatResponse(response.textResponse) || 'Could not parse diagram from document text. Try a different diagram type.',
          timestamp: Date.now(),
          status: 'error'
        };
        setMessages((prev) => [...prev, assistantMessage]);
      }
    } catch (err: any) {
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: `Document diagram generation error: ${err.message}`,
        timestamp: Date.now(),
        status: 'error'
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImportFile = (file: File) => {
    const name = file.name.toLowerCase();

    if (name.endsWith('.pdf') || name.endsWith('.docx') || name.endsWith('.md') || name.endsWith('.markdown')) {
      if (currentPlan !== 'PREMIUM') {
        setLockedFeatureModal({
          isOpen: true,
          featureName: 'PDF & Document AI Summarizer',
          requiredPlan: 'PREMIUM'
        });
        return;
      }
      setDocumentToUpload(file);
      return;
    }

    if (currentPlan === 'TRIAL' || currentPlan === 'TRIAL_EXPIRED') {
      setLockedFeatureModal({
        isOpen: true,
        featureName: 'Project & Schema Import',
        requiredPlan: 'BASIC'
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (!text) return;

      if (file.name.endsWith('.drawio') || file.name.endsWith('.xml')) {
        const repaired = repairAndValidateXml(text);
        if (repaired) {
          setCurrentXml(repaired);
          setLoadKey((k) => k + 1);
          const tName = file.name.replace(/\.[^/.]+$/, '');
          setDiagramTitle(tName);
          pushHistorySnapshot(repaired, `Imported ${file.name}`, tName);
        }
      } else if (file.name.endsWith('.sql') || /CREATE\s+TABLE/i.test(text)) {
        handleSendMessage(`Convert this SQL schema into a database ERD diagram:\n\n${text}`);
      } else {
        if (currentPlan !== 'PREMIUM') {
          setLockedFeatureModal({
            isOpen: true,
            featureName: 'Document AI Summarizer',
            requiredPlan: 'PREMIUM'
          });
          return;
        }
        setDocumentToUpload(file);
      }
    };
    reader.readAsText(file);
  };

  // ── Auth Gate ──────────────────────────────────────────────
  // Show a full-screen spinner while Firebase resolves auth state
  if (isAuthLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 dark:bg-[#121214]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-zinc-800 flex items-center justify-center shadow-xl">
            <svg className="w-6 h-6 animate-spin text-indigo-500 dark:text-indigo-400" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-zinc-400">Loading Diagram AI Architecture...</span>
        </div>
      </div>
    );
  }

  // Show Welcome/Login page if user is not signed in
  if (!user) {
    return (
      <>
        <WelcomePage
          onOpenAuth={(mode) => {
            setAuthModalMode(mode || 'signup');
            setIsAuthModalOpen(true);
          }}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          initialMode={authModalMode}
          onClose={() => setIsAuthModalOpen(false)}
          onSuccess={() => {
            setIsAuthModalOpen(false);
          }}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-50 text-slate-800 dark:bg-black dark:text-[#f5f5f7] overflow-hidden select-none transition-colors">
      {/* Cloud Sync Status Toast */}
      {syncStatus && (
        <div
          className={`fixed top-4 right-4 z-[9999] px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium transition-all pointer-events-none ${
            syncStatus.type === 'success'
              ? 'bg-green-500 text-white'
              : 'bg-red-500 text-white'
          }`}
        >
          {syncStatus.message}
        </div>
      )}
      {/* Navbar */}
      <Navbar
        currentXml={currentXml}
        diagramTitle={diagramTitle}
        config={config}
        historyCount={historyStack.length}
        user={user}
        collaborators={collaborators}
        isSyncing={isSyncing}
        cloudDiagramCount={cloudDiagramCount}
        currentPlan={currentPlan}
        canvasMode={canvasMode}
        onToggleCanvasMode={setCanvasMode}
        onOpenPricing={() => setIsPricingOpen(true)}
        onOpenSupport={() => setIsSupportOpen(true)}
        onOpenAuth={(mode) => {
          setAuthModalMode(mode || 'signin');
          setIsAuthModalOpen(true);
        }}
        onOpenAccount={(tab) => {
          setAccountModalTab(tab || 'profile');
          setIsAccountModalOpen(true);
        }}
        onOpenAcademicTikz={() => setIsAcademicTikzOpen(true)}
        onOpenMermaidImport={() => setIsMermaidModalOpen(true)}
        onOpenSimulator={() => setIsSimulatorOpen(true)}
        onOpenIacExport={() => setIsIacModalOpen(true)}
        onOpenThreatModeling={() => setIsThreatModalOpen(true)}
        onOpenVectorStudio={() => setIsVectorStudioOpen(true)}
        onOpenWhiteboardRectifier={() => setIsWhiteboardModalOpen(true)}
        onOpenDiff={() => handleOpenDiffReview()}
        onApplyPrecisionLayout={handleApplyPrecisionLayout}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenXmlEditor={() => setIsXmlEditorOpen(true)}
        onOpenTemplates={() => setIsTemplatesOpen(true)}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenCloudDiagrams={() => setIsCloudModalOpen(true)}
        onApplyPalette={handleApplyPalette}
        onImportFile={handleImportFile}
        onRenameTitle={handleRenameTitle}
        onLockTrigger={(featureName, requiredPlan) => {
          setLockedFeatureModal({
            isOpen: true,
            featureName,
            requiredPlan
          });
        }}
      />

      {/* Main Workspace (Split View: Canvas on Left, Chat on Right) */}
      <div className="flex flex-1 h-[calc(100vh-3rem)] overflow-hidden relative bg-white dark:bg-black">
        {/* Floating Quick Undo/Redo Canvas Toolbar */}
        <div className="absolute left-4 bottom-4 z-30 flex items-center space-x-1 bg-white/90 dark:bg-[#1c1c1e]/90 backdrop-blur-xs p-1 rounded-lg border border-slate-200 dark:border-[#38383a] shadow-lg">
          <button
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className={`p-1.5 rounded text-xs transition ${
              historyIndex > 0
                ? 'text-slate-700 dark:text-[#f5f5f7] hover:bg-slate-100 dark:hover:bg-[#2c2c2e]'
                : 'text-slate-300 dark:text-neutral-600 cursor-not-allowed'
            }`}
            title="Undo diagram change (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>

          <button
            onClick={handleRedo}
            disabled={historyIndex >= historyStack.length - 1}
            className={`p-1.5 rounded text-xs transition ${
              historyIndex < historyStack.length - 1
                ? 'text-slate-700 dark:text-[#f5f5f7] hover:bg-slate-100 dark:hover:bg-[#2c2c2e]'
                : 'text-slate-300 dark:text-neutral-600 cursor-not-allowed'
            }`}
            title="Redo diagram change (Ctrl+Y)"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        {/* Left: Interactive Canvas (Precision Multi-Route Flow Canvas OR Draw.io Editor) */}
        <div className="flex-1 h-full bg-white dark:bg-black relative overflow-hidden min-w-0">
          {canvasMode === 'precision' ? (
            <PrecisionArchitectureCanvas
              xml={currentXml}
              diagramTitle={diagramTitle}
              isDark={isDark}
              onXmlUpdated={(updatedXml) => {
                setCurrentXml(updatedXml);
                multiplayerClient.broadcastDiagramUpdate(updatedXml, 'Canvas architecture updated');
              }}
              onSwitchToDrawio={() => setCanvasMode('drawio')}
              onDeepenArchitecture={() => {
                handleSendMessage(
                  'Deepen and expand this existing architecture into an enterprise-scale, high-complexity production system. Add Perimeter WAF/CDN, API Gateway with OAuth2, 4+ specialized microservices, Apache Kafka event streaming mesh with DLQs, Redis cluster cache, Database read-replicas with failover, S3 object storage, and Prometheus/Grafana observability. Wire all components with protocol/port-labeled orthogonal arrows.',
                  'enterprise'
                );
              }}
              collaboratorCursors={Array.from(collaboratorCursors.values())}
              onCursorMove={(x, y) => multiplayerClient.sendCursorMove(x, y)}
            />
          ) : (
            <DrawioViewer
              xml={currentXml}
              loadKey={loadKey}
              isDark={isDark}
              onXmlUpdated={(updatedXml) => {
                setCurrentXml(updatedXml);
              }}
              onCanvasEdited={(newXml, diffSummary) => {
                setCurrentXml(newXml);
                lastCanvasDiffRef.current = diffSummary;
              }}
            />
          )}
        </div>

        {/* Floating Expand Sidebar Button (when collapsed) */}
        {isSidebarCollapsed && (
          <button
            onClick={() => setIsSidebarCollapsed(false)}
            className="absolute right-3 top-3 z-30 flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700/70 shadow-lg text-xs font-medium transition animate-in fade-in zoom-in-95"
            title="Open Diagram AI Assistant (Ctrl+B)"
          >
            <PanelRightOpen className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
            <span>Assistant</span>
          </button>
        )}

        {/* Dragging Overlay to prevent iframe mouse interception */}
        {isDragging && (
          <div className="fixed inset-0 z-50 cursor-col-resize select-none" />
        )}

        {/* Right: AI Prompt & Chat Sidebar */}
        {!isSidebarCollapsed && (
          <>
            {/* Draggable Divider / Resizer */}
            <div
              onMouseDown={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDoubleClick={handleResetWidth}
              className={`w-1.5 hover:w-2 bg-slate-200/80 dark:bg-[#18181b] hover:bg-indigo-600 dark:hover:bg-indigo-600 transition-colors cursor-col-resize select-none flex items-center justify-center relative z-20 shrink-0 group ${
                isDragging ? 'bg-indigo-600 dark:bg-indigo-600' : ''
              }`}
              title="Drag to resize chatbot window • Double-click to reset width"
            >
              <div className="flex flex-col gap-1 items-center justify-center pointer-events-none">
                <div className="w-1 h-1 rounded-full bg-slate-400 dark:bg-zinc-600 group-hover:bg-white" />
                <div className="w-1 h-1 rounded-full bg-slate-400 dark:bg-zinc-600 group-hover:bg-white" />
                <div className="w-1 h-1 rounded-full bg-slate-400 dark:bg-zinc-600 group-hover:bg-white" />
              </div>
            </div>

            <ChatSidebar
              config={config}
              width={sidebarWidth}
              messages={messages}
              isGenerating={isGenerating}
              hasExistingXml={Boolean(currentXml)}
              currentPlan={currentPlan}
              onSendMessage={handleSendMessage}
              onReconstructDiagram={handleReconstructDiagram}
              onNewChat={handleNewDiagram}
              onSelectQuickPrompt={handleSendMessage}
              onRestoreXml={handleRestoreXml}
              onUndoToMessage={handleUndoToMessage}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onSwitchToDemo={handleSwitchToDemo}
              onToggleCollapse={() => setIsSidebarCollapsed(true)}
              onImportFile={handleImportFile}
              onDocumentUpload={(file) => setDocumentToUpload(file)}
              onLockTrigger={(featureName, requiredPlan) => {
                setLockedFeatureModal({
                  isOpen: true,
                  featureName,
                  requiredPlan
                });
              }}
            />
          </>
        )}
      </div>

      {/* Modals & Drawers */}
      <ProviderSettingsModal
        isOpen={isSettingsOpen}
        config={config}
        preferences={preferences}
        activePlan={currentPlan}
        cloudDiagramCount={cloudDiagramCount}
        onClose={() => setIsSettingsOpen(false)}
        onSaveConfig={saveConfig}
        onSavePreferences={savePreferences}
        onOpenXmlEditor={() => {
          setIsSettingsOpen(false);
          setIsXmlEditorOpen(true);
        }}
        onImportFile={(file) => {
          setIsSettingsOpen(false);
          handleImportFile(file);
        }}
        onOpenSupport={() => {
          setIsSettingsOpen(false);
          setIsSupportOpen(true);
        }}
        onOpenCloudDiagrams={() => {
          setIsSettingsOpen(false);
          setIsCloudModalOpen(true);
        }}
        onOpenPricing={() => {
          setIsSettingsOpen(false);
          setIsPricingOpen(true);
        }}
        onUpgradeRequired={(featureName, requiredPlan) => {
          setIsSettingsOpen(false);
          setLockedFeatureModal({
            isOpen: true,
            featureName,
            requiredPlan
          });
        }}
      />

      <XmlEditorModal
        isOpen={isXmlEditorOpen}
        xml={currentXml}
        activePlan={currentPlan}
        onLockTrigger={(featureName, requiredPlan) => {
          setLockedFeatureModal({
            isOpen: true,
            featureName,
            requiredPlan
          });
        }}
        onClose={() => setIsXmlEditorOpen(false)}
        onApplyXml={(newXml) => {
          setCurrentXml(newXml);
          pushHistorySnapshot(newXml, 'Manual XML Edit', diagramTitle);
        }}
      />

      <TemplateGallery
        isOpen={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
        onSelectTemplate={handleSelectTemplate}
      />

      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNewDiagram={handleNewDiagram}
        onOpenTemplates={() => setIsTemplatesOpen(true)}
        onOpenXmlEditor={() => setIsXmlEditorOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onDownloadDrawio={() => {
          if (currentPlan === 'TRIAL' || currentPlan === 'TRIAL_EXPIRED') {
            setLockedFeatureModal({
              isOpen: true,
              featureName: 'Export .drawio Diagrams',
              requiredPlan: 'BASIC'
            });
            return;
          }
          if (currentXml) downloadDrawioFile(currentXml, `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.drawio`);
        }}
        onDownloadXml={() => {
          if (currentPlan === 'TRIAL' || currentPlan === 'TRIAL_EXPIRED') {
            setLockedFeatureModal({
              isOpen: true,
              featureName: 'Export XML Diagrams',
              requiredPlan: 'BASIC'
            });
            return;
          }
          if (currentXml) downloadXmlFile(currentXml, `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.xml`);
        }}
        onDownloadSvg={() => {
          if (currentPlan === 'TRIAL' || currentPlan === 'TRIAL_EXPIRED') {
            setLockedFeatureModal({
              isOpen: true,
              featureName: 'Export Vector SVG',
              requiredPlan: 'BASIC'
            });
            return;
          }
          if (currentXml) {
            const svg = exportDiagramToSvg(currentXml, diagramTitle);
            downloadSvgFile(svg, `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.svg`);
          }
        }}
        onCopyLatex={async () => {
          if (!currentXml) return;
          if (currentPlan === 'TRIAL' || currentPlan === 'TRIAL_EXPIRED') {
            setLockedFeatureModal({
              isOpen: true,
              featureName: 'Export LaTeX / TikZ Code',
              requiredPlan: 'BASIC'
            });
            return;
          }
          try {
            const tikzCode = exportDiagramToTikz(currentXml, { theme: 'standard' });
            await navigator.clipboard.writeText(tikzCode);
            setSyncStatus({ type: 'success', message: 'Copied LaTeX TikZ code to clipboard!' });
            setTimeout(() => setSyncStatus(null), 3000);
          } catch (err) {
            console.error('Failed to copy LaTeX code:', err);
          }
        }}
        onDownloadLatex={() => {
          if (!currentXml) return;
          if (currentPlan === 'TRIAL' || currentPlan === 'TRIAL_EXPIRED') {
            setLockedFeatureModal({
              isOpen: true,
              featureName: 'Export LaTeX / TikZ Code',
              requiredPlan: 'BASIC'
            });
            return;
          }
          try {
            const tikzCode = exportDiagramToTikz(currentXml, { theme: 'standard' });
            const blob = new Blob([tikzCode], { type: 'text/x-tex;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const filename = `${diagramTitle.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.tex`;
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
          } catch (err) {
            console.error('Failed to download LaTeX file:', err);
          }
        }}
        onOpenAcademicTikz={() => setIsAcademicTikzOpen(true)}
        onOpenMermaidImport={() => setIsMermaidModalOpen(true)}
        onOpenSimulator={() => setIsSimulatorOpen(true)}
        onOpenIacExport={() => setIsIacModalOpen(true)}
        onOpenThreatModeling={() => setIsThreatModalOpen(true)}
        onOpenVectorStudio={() => setIsVectorStudioOpen(true)}
        onOpenWhiteboardRectifier={() => setIsWhiteboardModalOpen(true)}
        onOpenDiff={() => handleOpenDiffReview()}
        onApplyPrecisionLayout={handleApplyPrecisionLayout}
        onOpenExternal={() => {
          if (currentPlan === 'TRIAL' || currentPlan === 'TRIAL_EXPIRED') {
            setLockedFeatureModal({
              isOpen: true,
              featureName: 'Open in Draw.io Online',
              requiredPlan: 'BASIC'
            });
            return;
          }
          if (currentXml) {
            const url = generateDrawioUrl(currentXml);
            window.open(url, '_blank', 'noopener,noreferrer');
          }
        }}
        onApplyPalette={handleApplyPalette}
        onSelectTemplate={handleSelectTemplate}
        onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        onToggleCanvasMode={setCanvasMode}
      />

      <LivingSimulatorModal
        isOpen={isSimulatorOpen}
        onClose={() => setIsSimulatorOpen(false)}
        currentXml={currentXml}
        diagramTitle={diagramTitle}
      />

      <IacExportModal
        isOpen={isIacModalOpen}
        onClose={() => setIsIacModalOpen(false)}
        currentXml={currentXml}
        diagramTitle={diagramTitle}
        onApplyToCanvas={(repairedXml) => {
          const repaired = repairAndValidateXml(repairedXml);
          setCurrentXml(repaired);
        }}
      />

      <SecurityThreatModal
        isOpen={isThreatModalOpen}
        onClose={() => setIsThreatModalOpen(false)}
        currentXml={currentXml}
        diagramTitle={diagramTitle}
        onApplyFix={(repairedXml) => {
          const repaired = repairAndValidateXml(repairedXml);
          setCurrentXml(repaired);
        }}
      />

      <VectorCanvasModal
        isOpen={isVectorStudioOpen}
        onClose={() => setIsVectorStudioOpen(false)}
        currentXml={currentXml}
        diagramTitle={diagramTitle}
      />

      <ArchitectureDiffModal
        isOpen={isDiffModalOpen}
        onClose={() => setIsDiffModalOpen(false)}
        baselineXml={diffBaselineXml || currentXml}
        proposedXml={diffProposedXml || currentXml}
        onApprove={(approvedXml) => {
          const repaired = repairAndValidateXml(approvedXml);
          setCurrentXml(repaired);
          setLoadKey((k) => k + 1);
          pushHistorySnapshot(repaired, 'Merged Architecture Diff', diagramTitle);
          setIsDiffModalOpen(false);
          setSyncStatus({ type: 'success', message: 'Architecture diff merged successfully!' });
          setTimeout(() => setSyncStatus(null), 3000);
        }}
        onReject={() => {
          setIsDiffModalOpen(false);
        }}
      />

      {isWhiteboardModalOpen && (
        <WhiteboardUploadModal
          config={config}
          onClose={() => setIsWhiteboardModalOpen(false)}
          onApplyDiagram={(xml, title) => {
            const repaired = repairAndValidateXml(xml);
            setCurrentXml(repaired);
            setLoadKey((k) => k + 1);
            if (title) setDiagramTitle(title);
            pushHistorySnapshot(repaired, `Vectorized Whiteboard: ${title || 'Diagram'}`, title || diagramTitle);
            setMessages((prev) => [
              ...prev,
              {
                id: `whiteboard-${Date.now()}`,
                role: 'assistant',
                content: `Vectorized whiteboard sketch **${title || 'Diagram'}** into clean Draw.io architecture with ELK precision alignment.`,
                timestamp: Date.now(),
                xmlSnippet: repaired
              }
            ]);
          }}
        />
      )}

      <AcademicTikzModal
        isOpen={isAcademicTikzOpen}
        onClose={() => setIsAcademicTikzOpen(false)}
        currentXml={currentXml}
        diagramTitle={diagramTitle}
        currentPlan={currentPlan}
        onLockTrigger={(featureName, requiredPlan) => {
          setLockedFeatureModal({
            isOpen: true,
            featureName,
            requiredPlan
          });
        }}
      />

      <MermaidImportModal
        isOpen={isMermaidModalOpen}
        onClose={() => setIsMermaidModalOpen(false)}
        onImportDiagram={(xml, title) => {
          const repaired = repairAndValidateXml(xml);
          setCurrentXml(repaired);
          setLoadKey((k) => k + 1);
          if (title) setDiagramTitle(title);
          pushHistorySnapshot(repaired, `Imported Mermaid: ${title || 'Diagram'}`, title || diagramTitle);
          setMessages((prev) => [
            ...prev,
            {
              id: `mermaid-${Date.now()}`,
              role: 'assistant',
              content: `Compiled and rendered Mermaid architecture **${title || 'Diagram'}** with ELK precision layout into the canvas.`,
              timestamp: Date.now(),
              xmlSnippet: repaired
            }
          ]);
        }}
      />

      <HistoryDrawerModal
        isOpen={isHistoryOpen}
        history={historyStack}
        currentIndex={historyIndex}
        onClose={() => setIsHistoryOpen(false)}
        onRestoreIndex={handleRestoreHistoryIndex}
        onClearHistory={handleClearHistory}
      />

      <CloudDiagramsModal
        isOpen={isCloudModalOpen}
        userId={user ? user.uid : null}
        activePlan={currentPlan}
        onLockTrigger={(featureName, requiredPlan) => {
          setLockedFeatureModal({
            isOpen: true,
            featureName,
            requiredPlan
          });
        }}
        onClose={() => setIsCloudModalOpen(false)}
        onLoadDiagram={(xml, title) => {
          const repaired = repairAndValidateXml(xml);
          setCurrentXml(repaired);
          setLoadKey((k) => k + 1);
          setDiagramTitle(title);
          pushHistorySnapshot(repaired, `Loaded cloud diagram: ${title}`, title);
          setMessages((prev) => [
            ...prev,
            {
              id: `cloud-${Date.now()}`,
              role: 'assistant',
              content: `Opened cloud diagram **${title}** from Firestore.`,
              timestamp: Date.now(),
              xmlSnippet: repaired
            }
          ]);
        }}
      />

      {documentToUpload && (
        <DocumentUploadModal
          file={documentToUpload}
          onClose={() => setDocumentToUpload(null)}
          onGenerate={handleDocumentGenerate}
        />
      )}

      <PricingModal
        isOpen={isPricingOpen}
        onClose={() => setIsPricingOpen(false)}
        entitlement={userEntitlement}
        user={user}
        onRefreshEntitlement={refreshBackendEntitlement}
      />

      <UpgradePromptModal
        isOpen={lockedFeatureModal.isOpen}
        featureName={lockedFeatureModal.featureName}
        requiredPlan={lockedFeatureModal.requiredPlan}
        currentPlan={currentPlan}
        onClose={() => setLockedFeatureModal((prev) => ({ ...prev, isOpen: false }))}
        onOpenPricing={() => setIsPricingOpen(true)}
      />

      <SupportModal
        isOpen={isSupportOpen}
        currentPlan={currentPlan}
        userEmail={user?.email}
        onClose={() => setIsSupportOpen(false)}
        onOpenPricing={() => {
          setIsSupportOpen(false);
          setIsPricingOpen(true);
        }}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authModalMode}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => {
          setIsAuthModalOpen(false);
          refreshBackendEntitlement(user);
        }}
      />

      <AccountManagementModal
        isOpen={isAccountModalOpen}
        initialTab={accountModalTab}
        currentUser={user as any}
        onClose={() => setIsAccountModalOpen(false)}
        onOpenPricing={() => {
          setIsAccountModalOpen(false);
          setIsPricingOpen(true);
        }}
        onSignOut={() => setUser(null)}
      />
    </div>
  );
}

export default App;
