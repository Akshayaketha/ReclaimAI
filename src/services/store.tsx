import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
  testConnection,
} from '../firebase';
import {
  DEMO_AGENT_LOGS,
  DEMO_MATCHES,
  DEMO_NOTIFICATIONS,
  DEMO_ORCHESTRATION_RUN,
  DEMO_REPORTS,
} from '../data/demoData';
import {
  AgentExecutionStatus,
  AgentId,
  AgentLogItem,
  AgentTraceStep,
  AppView,
  CampusReport,
  ConfirmDialogOptions,
  MatchPriority,
  MatchRecord,
  MatchStatus,
  NewReportInput,
  NotificationItem,
  OrchestrationRun,
  OrchestrationTimelineEvent,
  ReportStatus,
  ToastItem,
  UserProfile,
  VerificationAttempt,
} from '../types';
import {
  createDemoSession,
  fetchAuthStatus,
  orchestrateHandoverUpdate,
  orchestrateIntakeStream,
  OrchestrationStreamEvent,
  orchestrateVerificationStream,
  setApiAuthTokenProvider,
  uploadItemImage,
} from './api';

const LOCAL_STORAGE_KEY = 'reclaim_ai_workspace_v4';
const DEMO_JUDGE_EMAIL = 'akshaya@northgate.edu';

const VIEW_TO_PATH: Record<AppView, string> = {
  landing: '/',
  login: '/login',
  signup: '/signup',
  'forgot-password': '/forgot-password',
  dashboard: '/dashboard',
  'lost-items': '/lost-items',
  'found-items': '/found-items',
  'report-lost': '/report-lost',
  'report-found': '/report-found',
  matching: '/matches',
  verification: '/verification',
  recovery: '/recovery',
  activity: '/agent-center',
  history: '/activity',
  notifications: '/notifications',
  settings: '/settings',
  admin: '/admin',
};

const PATH_TO_VIEW: Record<string, AppView> = Object.entries(VIEW_TO_PATH).reduce(
  (acc, [v, p]) => {
    acc[p] = v as AppView;
    return acc;
  },
  {} as Record<string, AppView>
);

const PUBLIC_VIEWS = new Set<AppView>(['landing', 'login', 'signup', 'forgot-password']);
const AUTH_ONLY_GUEST_VIEWS = new Set<AppView>(['login', 'signup', 'forgot-password']);

function resolveInitialViewFromLocation(): { initialView: AppView; pendingProtected: AppView | null } {
  if (typeof window === 'undefined') {
    return { initialView: 'landing', pendingProtected: null };
  }
  const path = window.location.pathname || '/';
  const matched = PATH_TO_VIEW[path];
  if (!matched) {
    return { initialView: 'landing', pendingProtected: null };
  }
  if (!PUBLIC_VIEWS.has(matched)) {
    return { initialView: matched, pendingProtected: matched };
  }
  return { initialView: matched, pendingProtected: null };
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const message = err instanceof Error ? err.message : String(err);

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable it in Firebase Console → Authentication → Sign-in method, or use Google Sign-In / Judge Demo Mode below.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email address or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 8 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in window was closed before completing authentication.';
    case 'auth/network-request-failed':
      return 'Network connection error while contacting authentication service.';
    default:
      return message || 'Authentication request failed. Please try again.';
  }
}

function resolvePriority(confidence: number, explicit?: MatchPriority): MatchPriority {
  if (explicit === 'high' || explicit === 'possible' || explicit === 'low') return explicit;
  if (confidence >= 80) return 'high';
  if (confidence >= 60) return 'possible';
  return 'low';
}

function priorityDisplayLabel(priority: MatchPriority): string {
  if (priority === 'high') return 'High priority match';
  if (priority === 'possible') return 'Possible match';
  return 'Low priority, keep searching';
}

const DEFAULT_AGENT_STATUSES: Record<AgentId, AgentExecutionStatus> = {
  image_intelligence: 'completed',
  description_analyst: 'completed',
  match_detective: 'completed',
  ownership_verification: 'completed',
  recovery_coordinator: 'completed',
};

interface LocalWorkspaceState {
  reports: CampusReport[];
  matches: MatchRecord[];
  notifications: NotificationItem[];
  agentLogs: AgentLogItem[];
  orchestrationRuns: OrchestrationRun[];
}

function getInitialDemoWorkspace(): LocalWorkspaceState {
  return {
    reports: DEMO_REPORTS,
    matches: DEMO_MATCHES,
    notifications: DEMO_NOTIFICATIONS,
    agentLogs: DEMO_AGENT_LOGS,
    orchestrationRuns: [DEMO_ORCHESTRATION_RUN],
  };
}

function loadLocalWorkspace(): LocalWorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return getInitialDemoWorkspace();
    const parsed = JSON.parse(raw) as LocalWorkspaceState;
    if (!Array.isArray(parsed.reports) || !Array.isArray(parsed.matches)) {
      return getInitialDemoWorkspace();
    }
    return {
      reports: parsed.reports,
      matches: parsed.matches,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : DEMO_NOTIFICATIONS,
      agentLogs: Array.isArray(parsed.agentLogs) ? parsed.agentLogs : DEMO_AGENT_LOGS,
      orchestrationRuns: Array.isArray(parsed.orchestrationRuns)
        ? parsed.orchestrationRuns
        : [DEMO_ORCHESTRATION_RUN],
    };
  } catch {
    return getInitialDemoWorkspace();
  }
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function stepsToStatusMap(steps: AgentTraceStep[]): Record<AgentId, AgentExecutionStatus> {
  const map: Record<AgentId, AgentExecutionStatus> = {
    image_intelligence: 'idle',
    description_analyst: 'idle',
    match_detective: 'idle',
    ownership_verification: 'idle',
    recovery_coordinator: 'idle',
  };
  for (const s of steps) {
    map[s.agentId] = s.status;
  }
  return map;
}

interface DemoSessionState {
  token: string;
  expiresAt: number;
  profile: UserProfile;
}

interface SignUpPayload {
  fullName: string;
  email: string;
  password: string;
  institution: string;
  studentId?: string;
}

interface ReclaimContextValue {
  view: AppView;
  setView: (v: AppView) => void;
  selectedMatchId: string | null;
  setSelectedMatchId: (id: string | null) => void;
  user: User | null;
  userProfile: UserProfile | null;
  isAuthenticated: boolean;
  isDemoMode: boolean;
  firebaseAuthAvailable: boolean;
  demoEmailHint: string;
  authReady: boolean;
  firestoreConnected: boolean;
  loadingData: boolean;
  isAdminUser: boolean;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  reports: CampusReport[];
  matches: MatchRecord[];
  notifications: NotificationItem[];
  agentLogs: AgentLogItem[];
  agentStatuses: Record<AgentId, AgentExecutionStatus>;
  agentTasks: Partial<Record<AgentId, string>>;
  isOrchestrating: boolean;
  latestOrchestrationRun: OrchestrationRun | null;
  orchestrationRuns: OrchestrationRun[];
  unreadNotificationCount: number;
  stats: {
    totalReported: number;
    potentialMatches: number;
    successfulRecoveries: number;
    verifiedOwners: number;
    adminReviewQueue: number;
    lostCount: number;
    foundCount: number;
  };
  signInWithEmail: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signUpWithEmail: (payload: SignUpPayload) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithDemoAccount: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateUserProfile: (patch: {
    fullName: string;
    institution: string;
    studentId?: string;
  }) => Promise<void>;
  submitReport: (input: NewReportInput) => Promise<{
    report: CampusReport;
    createdMatches: MatchRecord[];
    run: OrchestrationRun;
    aiError?: string;
  }>;
  runManualMatchScan: (reportId: string) => Promise<{
    createdMatches: MatchRecord[];
    run?: OrchestrationRun;
    error?: string;
  }>;
  verifyMatchOwnership: (matchId: string, answers: string[]) => Promise<VerificationAttempt>;
  confirmRecoveryHandover: (matchId: string, handoverLocation?: string) => Promise<void>;
  updateMatchStatusAdmin: (matchId: string, status: MatchStatus) => Promise<void>;
  updateReportStatusAdmin: (reportId: string, status: ReportStatus) => Promise<void>;
  deleteReportAdmin: (reportId: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
  toasts: ToastItem[];
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  confirmDialog: ConfirmDialogOptions | null;
  requestConfirm: (options: ConfirmDialogOptions) => Promise<boolean>;
  resolveConfirm: (accepted: boolean) => void;
}

const ReclaimContext = createContext<ReclaimContextValue | null>(null);

export const ReclaimProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialRoute = useMemo(() => resolveInitialViewFromLocation(), []);
  const [view, setViewRaw] = useState<AppView>(initialRoute.initialView);
  const [redirectAfterAuth, setRedirectAfterAuth] = useState<AppView | null>(
    initialRoute.pendingProtected
  );
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [demoSession, setDemoSession] = useState<DemoSessionState | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseAuthAvailable, setFirebaseAuthAvailable] = useState<boolean>(isFirebaseConfigured);
  const [demoEmailHint, setDemoEmailHint] = useState<string>(DEMO_JUDGE_EMAIL);
  const [firestoreConnected, setFirestoreConnected] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogOptions | null>(null);
  const confirmResolverRef = useRef<((accepted: boolean) => void) | null>(null);

  const initialLocal = useMemo(() => loadLocalWorkspace(), []);
  const [reports, setReports] = useState<CampusReport[]>(initialLocal.reports);
  const [matches, setMatches] = useState<MatchRecord[]>(initialLocal.matches);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialLocal.notifications);
  const [agentLogs, setAgentLogs] = useState<AgentLogItem[]>(initialLocal.agentLogs);
  const [localSecrets, setLocalSecrets] = useState<Record<string, string>>({});
  const [orchestrationRuns, setOrchestrationRuns] = useState<OrchestrationRun[]>(
    initialLocal.orchestrationRuns
  );
  const [agentStatuses, setAgentStatuses] =
    useState<Record<AgentId, AgentExecutionStatus>>(DEFAULT_AGENT_STATUSES);
  const [agentTasks, setAgentTasks] = useState<Partial<Record<AgentId, string>>>({});
  const [isOrchestrating, setIsOrchestrating] = useState(false);

  const isAuthenticated = Boolean(user || demoSession);
  const isDemoMode = Boolean(!user && demoSession);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = makeId('toast');
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const requestConfirm = useCallback((options: ConfirmDialogOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmDialog(options);
    });
  }, []);

  const resolveConfirm = useCallback((accepted: boolean) => {
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmDialog(null);
    resolver?.(accepted);
  }, []);

  // Keep API auth header provider synced to current Firebase token or in-memory demo session token
  useEffect(() => {
    setApiAuthTokenProvider(async () => {
      if (auth.currentUser) {
        try {
          return await auth.currentUser.getIdToken();
        } catch {
          return null;
        }
      }
      if (demoSession && demoSession.expiresAt > Date.now()) {
        return demoSession.token;
      }
      return null;
    });
    return () => {
      setApiAuthTokenProvider(null);
    };
  }, [user, demoSession]);

  const updateBrowserUrl = useCallback((target: AppView) => {
    if (typeof window === 'undefined') return;
    const nextPath = VIEW_TO_PATH[target] || '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ view: target }, '', nextPath);
    }
  }, []);

  const setView = useCallback(
    (target: AppView) => {
      if (!PUBLIC_VIEWS.has(target) && !isAuthenticated) {
        setRedirectAfterAuth(target);
        setViewRaw('login');
        updateBrowserUrl('login');
        showToast({
          title: 'Sign in required',
          description: 'Please sign in to access the RECLAIM AI campus workspace.',
          variant: 'info',
        });
        return;
      }
      if (isAuthenticated && AUTH_ONLY_GUEST_VIEWS.has(target)) {
        setViewRaw('dashboard');
        updateBrowserUrl('dashboard');
        return;
      }
      setViewRaw(target);
      updateBrowserUrl(target);
    },
    [isAuthenticated, showToast, updateBrowserUrl]
  );

  // Sync browser back/forward button
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname || '/';
      const target = PATH_TO_VIEW[path] || 'landing';
      if (!PUBLIC_VIEWS.has(target) && !isAuthenticated) {
        setRedirectAfterAuth(target);
        setViewRaw('login');
      } else if (isAuthenticated && AUTH_ONLY_GUEST_VIEWS.has(target)) {
        setViewRaw('dashboard');
      } else {
        setViewRaw(target);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isAuthenticated]);

  // Enforce route protection once authReady settles
  useEffect(() => {
    if (!authReady) return;
    if (!isAuthenticated && !PUBLIC_VIEWS.has(view)) {
      setRedirectAfterAuth(view);
      setViewRaw('login');
      updateBrowserUrl('login');
    } else if (isAuthenticated && AUTH_ONLY_GUEST_VIEWS.has(view)) {
      const dest = redirectAfterAuth || 'dashboard';
      setRedirectAfterAuth(null);
      setViewRaw(dest);
      updateBrowserUrl(dest);
    }
  }, [authReady, isAuthenticated, view, redirectAfterAuth, updateBrowserUrl]);

  // Persist local public workspace when in demo mode (never persist private secrets in localStorage)
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(
          LOCAL_STORAGE_KEY,
          JSON.stringify({
            reports,
            matches,
            notifications,
            agentLogs,
            orchestrationRuns: orchestrationRuns.slice(0, 12),
          })
        );
      } catch {
        // ignore storage quota errors
      }
    }
  }, [user, reports, matches, notifications, agentLogs, orchestrationRuns]);

  // Boot connection test, server auth status, and Firebase auth listener
  useEffect(() => {
    testConnection().then((ok) => setFirestoreConnected(ok));
    fetchAuthStatus()
      .then((status) => {
        setFirebaseAuthAvailable(status.firebaseConfigured && isFirebaseConfigured);
        if (status.demoEmail) setDemoEmailHint(status.demoEmail);
      })
      .catch(() => {
        setFirebaseAuthAvailable(isFirebaseConfigured);
      });

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setDemoSession(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const isAdminUser = useMemo(() => {
    if (user) {
      return user.email?.toLowerCase() === 'akshuketha0408@gmail.com';
    }
    if (demoSession) {
      return true;
    }
    return false;
  }, [user, demoSession]);

  const loadOrCreateUserProfile = useCallback(async (firebaseUser: User): Promise<UserProfile> => {
    const profileRef = doc(db, 'users', firebaseUser.uid);
    const fallbackName =
      firebaseUser.displayName?.trim() ||
      (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Campus Member');
    try {
      const snap = await getDoc(profileRef);
      if (snap.exists()) {
        const data = snap.data() as Partial<UserProfile>;
        const resolved: UserProfile = {
          uid: firebaseUser.uid,
          fullName: data.fullName || fallbackName,
          email: data.email || firebaseUser.email || '',
          institution: data.institution || 'Northgate University',
          studentId: data.studentId || '',
          isDemo: false,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
        setUserProfile(resolved);
        return resolved;
      }

      const created: UserProfile = {
        uid: firebaseUser.uid,
        fullName: fallbackName,
        email: firebaseUser.email || '',
        institution: 'Northgate University',
        studentId: '',
        isDemo: false,
      };
      await setDoc(profileRef, {
        ...created,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setUserProfile(created);
      return created;
    } catch {
      const fallback: UserProfile = {
        uid: firebaseUser.uid,
        fullName: fallbackName,
        email: firebaseUser.email || '',
        institution: 'Northgate University',
        studentId: '',
        isDemo: false,
      };
      setUserProfile(fallback);
      return fallback;
    }
  }, []);

  const loadFirestoreWorkspace = useCallback(async (uid: string) => {
    setLoadingData(true);
    try {
      const reportsQ = query(
        collection(db, 'reports'),
        where('visibility', '==', 'campus'),
        orderBy('createdAt', 'desc'),
        limit(60)
      );
      let loadedReports: CampusReport[] = [];
      try {
        const snap = await getDocs(reportsQ);
        loadedReports = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as CampusReport),
            id: d.id,
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'reports');
      }

      const seededFlagKey = `reclaim_firestore_seeded_${uid}`;
      if (loadedReports.length === 0 && !localStorage.getItem(seededFlagKey)) {
        await seedFirestoreDemoForUser(uid);
        localStorage.setItem(seededFlagKey, 'true');
        const snapAfter = await getDocs(reportsQ);
        loadedReports = snapAfter.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as CampusReport),
            id: d.id,
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
      }

      setReports(loadedReports);

      const matchesRef = collection(db, 'matches');
      const [demoMatchesSnap, ownerMatchesSnap, finderMatchesSnap] = await Promise.all([
        getDocs(query(matchesRef, where('isDemo', '==', true), limit(30))),
        getDocs(query(matchesRef, where('ownerId', '==', uid), limit(30))),
        getDocs(query(matchesRef, where('finderId', '==', uid), limit(30))),
      ]);
      const matchMap = new Map<string, MatchRecord>();
      for (const snap of [demoMatchesSnap, ownerMatchesSnap, finderMatchesSnap]) {
        for (const d of snap.docs) {
          const data = d.data();
          matchMap.set(d.id, {
            ...(data as MatchRecord),
            id: d.id,
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          });
        }
      }
      setMatches(
        Array.from(matchMap.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );

      try {
        const notifSnap = await getDocs(
          query(
            collection(db, 'notifications'),
            where('userId', '==', uid),
            orderBy('createdAt', 'desc'),
            limit(40)
          )
        );
        setNotifications(
          notifSnap.docs.map((d) => {
            const data = d.data();
            return {
              ...(data as NotificationItem),
              id: d.id,
              createdAt: toIsoString(data.createdAt),
            };
          })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }

      try {
        const logsSnap = await getDocs(
          query(
            collection(db, 'agentLogs'),
            where('userId', '==', uid),
            orderBy('createdAt', 'desc'),
            limit(30)
          )
        );
        setAgentLogs(
          logsSnap.docs.map((d) => {
            const data = d.data();
            return {
              ...(data as AgentLogItem),
              id: d.id,
              createdAt: toIsoString(data.createdAt),
            };
          })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'agentLogs');
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user) {
      loadOrCreateUserProfile(user).catch(() => {});
      loadFirestoreWorkspace(user.uid).catch((err) => {
        console.error('Failed loading Firestore workspace:', err);
      });
    } else if (authReady && !user) {
      if (demoSession) {
        setUserProfile(demoSession.profile);
      } else {
        setUserProfile(null);
      }
      const local = loadLocalWorkspace();
      setReports(local.reports);
      setMatches(local.matches);
      setNotifications(local.notifications);
      setAgentLogs(local.agentLogs);
      setLocalSecrets({});
      setOrchestrationRuns(local.orchestrationRuns);
    }
  }, [authReady, user, demoSession, loadFirestoreWorkspace, loadOrCreateUserProfile]);

  async function seedFirestoreDemoForUser(uid: string) {
    const batch = writeBatch(db);

    for (const r of DEMO_REPORTS) {
      const ref = doc(db, 'reports', r.id);
      batch.set(ref, {
        ...r,
        reporterId: uid,
        visibility: 'campus',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const batch2 = writeBatch(db);
    for (const m of DEMO_MATCHES) {
      const mRef = doc(db, 'matches', m.id);
      batch2.set(mRef, {
        ...m,
        ownerId: uid,
        finderId: uid,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const n of DEMO_NOTIFICATIONS) {
      const nRef = doc(db, 'notifications', `${n.id}-${uid.slice(0, 6)}`);
      batch2.set(nRef, {
        ...n,
        id: `${n.id}-${uid.slice(0, 6)}`,
        userId: uid,
        createdAt: serverTimestamp(),
      });
    }

    for (const l of DEMO_AGENT_LOGS) {
      const lRef = doc(db, 'agentLogs', `${l.id}-${uid.slice(0, 6)}`);
      batch2.set(lRef, {
        ...l,
        id: `${l.id}-${uid.slice(0, 6)}`,
        userId: uid,
        createdAt: serverTimestamp(),
      });
    }

    await batch2.commit();
  }

  const completeAuthTransition = useCallback(
    (welcomeName: string) => {
      const dest = redirectAfterAuth || 'dashboard';
      setRedirectAfterAuth(null);
      setViewRaw(dest);
      updateBrowserUrl(dest);
      showToast({
        title: `Welcome, ${welcomeName.split(' ')[0] || 'back'}`,
        description: 'Signed in to RECLAIM AI workspace.',
        variant: 'success',
      });
    },
    [redirectAfterAuth, showToast, updateBrowserUrl]
  );

  const signInWithDemoAccount = useCallback(async () => {
    setAuthError(null);
    try {
      const session = await createDemoSession({ mode: 'quick' });
      const profile: UserProfile = {
        uid: session.profile.uid,
        fullName: session.profile.fullName,
        email: session.profile.email,
        institution: session.profile.institution,
        studentId: session.profile.studentId || '',
        isDemo: true,
      };
      setDemoSession({ token: session.token, expiresAt: session.expiresAt, profile });
      setUserProfile(profile);
      completeAuthTransition(profile.fullName);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start demo session.';
      setAuthError(msg);
      throw err;
    }
  }, [completeAuthTransition]);

  const signInWithEmail = useCallback(
    async (email: string, password: string, rememberMe = true) => {
      setAuthError(null);
      const trimmedEmail = email.trim().toLowerCase();

      // If user enters the published Judge Demo credentials, start the server-signed Demo session
      if (trimmedEmail === DEMO_JUDGE_EMAIL) {
        try {
          const session = await createDemoSession({
            mode: 'credentials',
            email: trimmedEmail,
            password,
          });
          const profile: UserProfile = {
            uid: session.profile.uid,
            fullName: session.profile.fullName,
            email: session.profile.email,
            institution: session.profile.institution,
            studentId: session.profile.studentId || '',
            isDemo: true,
          };
          setDemoSession({ token: session.token, expiresAt: session.expiresAt, profile });
          setUserProfile(profile);
          completeAuthTransition(profile.fullName);
          return;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Invalid demo account password.';
          setAuthError(msg);
          throw new Error(msg);
        }
      }

      if (!firebaseAuthAvailable) {
        const msg =
          'Firebase Email/Password auth is not configured in this environment. Use the Judge Demo Account below.';
        setAuthError(msg);
        throw new Error(msg);
      }

      try {
        await setPersistence(
          auth,
          rememberMe ? browserLocalPersistence : browserSessionPersistence
        );
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        const profile = await loadOrCreateUserProfile(cred.user);
        completeAuthTransition(profile.fullName);
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [firebaseAuthAvailable, loadOrCreateUserProfile, completeAuthTransition]
  );

  const signUpWithEmail = useCallback(
    async (payload: SignUpPayload) => {
      setAuthError(null);
      if (!firebaseAuthAvailable) {
        const msg =
          'Firebase Authentication is not configured here. You can still test the full platform via Judge Demo Mode on the login page.';
        setAuthError(msg);
        throw new Error(msg);
      }
      try {
        await setPersistence(auth, browserLocalPersistence);
        const cred = await createUserWithEmailAndPassword(
          auth,
          payload.email.trim().toLowerCase(),
          payload.password
        );
        await updateProfile(cred.user, { displayName: payload.fullName.trim() });

        const profile: UserProfile = {
          uid: cred.user.uid,
          fullName: payload.fullName.trim(),
          email: payload.email.trim().toLowerCase(),
          institution: payload.institution.trim(),
          studentId: payload.studentId?.trim() || '',
          isDemo: false,
        };

        await setDoc(doc(db, 'users', cred.user.uid), {
          ...profile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        setUserProfile(profile);
        completeAuthTransition(profile.fullName);
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [firebaseAuthAvailable, completeAuthTransition]
  );

  const sendPasswordReset = useCallback(
    async (email: string) => {
      setAuthError(null);
      if (!firebaseAuthAvailable) {
        const msg = 'Firebase Authentication is not configured in this environment.';
        setAuthError(msg);
        throw new Error(msg);
      }
      try {
        await sendPasswordResetEmail(auth, email.trim().toLowerCase());
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [firebaseAuthAvailable]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile = await loadOrCreateUserProfile(cred.user);
      completeAuthTransition(profile.fullName);
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, [loadOrCreateUserProfile, completeAuthTransition]);

  const signOutUser = useCallback(async () => {
    setRedirectAfterAuth(null);
    setDemoSession(null);
    setUserProfile(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
    setViewRaw('login');
    updateBrowserUrl('login');
    showToast({
      title: 'Signed out',
      description: 'Your session has been closed securely.',
      variant: 'info',
    });
  }, [showToast, updateBrowserUrl]);

  const updateUserProfile = useCallback(
    async (patch: { fullName: string; institution: string; studentId?: string }) => {
      const cleanName = patch.fullName.trim();
      const cleanInst = patch.institution.trim();
      const cleanId = patch.studentId?.trim() || '';

      if (user) {
        await updateProfile(user, { displayName: cleanName });
        await setDoc(
          doc(db, 'users', user.uid),
          {
            uid: user.uid,
            fullName: cleanName,
            email: user.email || userProfile?.email || '',
            institution: cleanInst,
            studentId: cleanId,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setUserProfile((prev) => ({
          uid: user.uid,
          email: prev?.email || user.email || '',
          fullName: cleanName,
          institution: cleanInst,
          studentId: cleanId,
          isDemo: false,
        }));
      } else if (demoSession) {
        const updatedProfile: UserProfile = {
          ...demoSession.profile,
          fullName: cleanName,
          institution: cleanInst,
          studentId: cleanId,
        };
        setDemoSession({ ...demoSession, profile: updatedProfile });
        setUserProfile(updatedProfile);
      }

      showToast({
        title: 'Profile updated',
        description: 'Your campus member details have been saved.',
        variant: 'success',
      });
    },
    [user, demoSession, userProfile, showToast]
  );

  const pushNotification = useCallback(
    async (notif: Omit<NotificationItem, 'id' | 'createdAt' | 'userId' | 'read'>) => {
      const id = makeId('notif');
      const nowIso = new Date().toISOString();
      const uid = user?.uid || demoSession?.profile.uid || 'demo-guest';
      const item: NotificationItem = {
        ...notif,
        id,
        userId: uid,
        read: false,
        createdAt: nowIso,
      };
      setNotifications((prev) => [item, ...prev]);

      if (user) {
        try {
          await setDoc(doc(db, 'notifications', id), {
            ...item,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
        }
      }
    },
    [user, demoSession]
  );

  const persistStepsToAgentLogs = useCallback(
    async (steps: AgentTraceStep[], confidence?: number) => {
      const uid = user?.uid || demoSession?.profile.uid || 'demo-guest';
      const nowIso = new Date().toISOString();
      const newLogs: AgentLogItem[] = steps
        .filter((s) => s.status !== 'idle' && s.durationMs > 0)
        .map((s) => {
          const normalizedStatus: 'completed' | 'skipped' | 'failed' =
            s.status === 'failed'
              ? 'failed'
              : s.status === 'skipped'
              ? 'skipped'
              : 'completed';
          return {
            id: makeId('log'),
            userId: uid,
            agentId: s.agentId,
            status: normalizedStatus,
            action: s.agentName,
            summary: s.summary.slice(0, 480),
            confidence: s.agentId === 'match_detective' ? confidence : undefined,
            durationMs: s.durationMs,
            createdAt: nowIso,
          };
        });

      if (newLogs.length === 0) return;
      setAgentLogs((prev) => [...newLogs.reverse(), ...prev].slice(0, 60));

      if (user) {
        try {
          const batch = writeBatch(db);
          for (const logItem of newLogs) {
            const payload: Record<string, unknown> = {
              id: logItem.id,
              userId: logItem.userId,
              agentId: logItem.agentId,
              status: logItem.status,
              action: logItem.action,
              summary: logItem.summary,
              durationMs: logItem.durationMs,
              createdAt: serverTimestamp(),
            };
            if (typeof logItem.confidence === 'number') {
              payload.confidence = logItem.confidence;
            }
            batch.set(doc(db, 'agentLogs', logItem.id), payload);
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'agentLogs');
        }
      }
    },
    [user, demoSession]
  );

  const executeIntakeOrchestration = useCallback(
    async (
      trigger: 'report_intake' | 'manual_scan',
      targetReport: CampusReport,
      allReports: CampusReport[],
      imageDataUrl?: string,
      privateDetails?: string
    ): Promise<{ createdMatches: MatchRecord[]; run: OrchestrationRun }> => {
      const oppositeType = targetReport.type === 'lost' ? 'found' : 'lost';
      const candidates = allReports.filter(
        (r) => r.type === oppositeType && r.status !== 'recovered' && r.id !== targetReport.id
      );

      setIsOrchestrating(true);
      let activeRunId = makeId('run-live');
      const initialTimestamp = new Date().toISOString();
      const initialEvent: OrchestrationTimelineEvent = {
        id: makeId('tl'),
        timestamp: initialTimestamp,
        status: 'info',
        message: `${targetReport.type === 'lost' ? 'Lost' : 'Found'} item report received for "${targetReport.itemName}".`,
      };

      const initialRun: OrchestrationRun = {
        runId: activeRunId,
        trigger,
        itemName: targetReport.itemName,
        createdAt: initialTimestamp,
        steps: [],
        timelineEvents: [initialEvent],
      };
      setOrchestrationRuns((prev) => [initialRun, ...prev].slice(0, 12));

      setAgentStatuses({
        image_intelligence: 'idle',
        description_analyst: 'idle',
        match_detective: 'idle',
        ownership_verification: 'idle',
        recovery_coordinator: 'idle',
      });
      setAgentTasks({
        image_intelligence:
          imageDataUrl || targetReport.imageUrl ? 'Queued for vision feature extraction' : 'No image supplied',
        description_analyst: 'Queued for text standardization',
        match_detective: candidates.length > 0 ? 'Waiting for extraction outputs' : 'No candidates to score',
        ownership_verification: 'Standing by for match scoring',
        recovery_coordinator: 'Standing by for routing',
      });

      const applyStreamProgress = (evt: OrchestrationStreamEvent<unknown>) => {
        if (evt.type === 'init') {
          const oldId = activeRunId;
          activeRunId = evt.runId;
          setOrchestrationRuns((prev) =>
            prev.map((r) =>
              r.runId === oldId ? { ...r, runId: evt.runId, createdAt: evt.createdAt } : r
            )
          );
          return;
        }
        if (evt.type === 'agent_status') {
          setAgentStatuses((prev) => ({ ...prev, [evt.agentId]: evt.status }));
          if (evt.task) {
            setAgentTasks((prev) => ({ ...prev, [evt.agentId]: evt.task }));
          }
          return;
        }
        if (evt.type === 'step') {
          setOrchestrationRuns((prev) =>
            prev.map((r) => {
              if (r.runId !== activeRunId) return r;
              const exists = r.steps.some((s) => s.agentId === evt.step.agentId);
              const nextSteps = exists
                ? r.steps.map((s) => (s.agentId === evt.step.agentId ? evt.step : s))
                : [...r.steps, evt.step];
              return { ...r, steps: nextSteps };
            })
          );
          return;
        }
        if (evt.type === 'timeline') {
          setOrchestrationRuns((prev) =>
            prev.map((r) => {
              if (r.runId !== activeRunId) return r;
              const existingEvents = r.timelineEvents || [];
              if (existingEvents.some((e) => e.id === evt.event.id)) return r;
              return { ...r, timelineEvents: [...existingEvents, evt.event] };
            })
          );
        }
      };

      const candidatePrivateDetailsMap: Record<string, string> = {};
      if (targetReport.type === 'found') {
        for (const c of candidates) {
          if (localSecrets[c.id]) {
            candidatePrivateDetailsMap[c.id] = localSecrets[c.id];
          } else if (user && c.reporterId === user.uid) {
            try {
              const snap = await getDoc(doc(db, 'reports', c.id, 'private', 'secret'));
              if (snap.exists() && typeof snap.data().privateDetails === 'string') {
                candidatePrivateDetailsMap[c.id] = snap.data().privateDetails;
              }
            } catch {
              // ignore restricted reads
            }
          }
        }
      }

      try {
        const res = await orchestrateIntakeStream(
          {
            trigger,
            report: targetReport,
            imageDataUrl,
            candidates,
            privateDetails,
            candidatePrivateDetailsMap:
              Object.keys(candidatePrivateDetailsMap).length > 0
                ? candidatePrivateDetailsMap
                : undefined,
          },
          applyStreamProgress
        );

        setAgentStatuses(stepsToStatusMap(res.steps));

        const run: OrchestrationRun = {
          runId: res.runId,
          trigger: res.trigger,
          itemName: targetReport.itemName,
          createdAt: initialTimestamp,
          steps: res.steps,
          timelineEvents: res.timelineEvents,
        };
        setOrchestrationRuns((prev) => {
          const filtered = prev.filter((r) => r.runId !== activeRunId && r.runId !== res.runId);
          return [run, ...filtered].slice(0, 12);
        });

        const createdMatches: MatchRecord[] = [];
        const nowIso = new Date().toISOString();

        for (const m of res.matches.slice(0, 3)) {
          const candidate = candidates.find((c) => c.id === m.candidateId);
          if (!candidate) continue;

          const lostReport = targetReport.type === 'lost' ? targetReport : candidate;
          const foundReport = targetReport.type === 'found' ? targetReport : candidate;

          const alreadyExists = matches.some(
            (existing) =>
              existing.lostReportId === lostReport.id && existing.foundReportId === foundReport.id
          );
          if (alreadyExists) continue;

          const matchId = makeId('match');
          const confidence = Math.max(0, Math.min(100, Math.round(m.confidence)));
          const matchPriority = resolvePriority(confidence, m.matchPriority);

          const newMatch: MatchRecord = {
            id: matchId,
            lostReportId: lostReport.id,
            foundReportId: foundReport.id,
            ownerId: lostReport.reporterId,
            finderId: foundReport.reporterId,
            confidence,
            matchPriority,
            weightsBreakdown: m.weightsBreakdown,
            matchingAttributes: (m.matchingAttributes || []).slice(0, 8),
            contradictions: (m.contradictions || []).slice(0, 6),
            aiExplanation: m.explanation,
            agentAnalysis: m.agentAnalysis,
            agentContributions: m.agentContributions,
            verificationQuestions: (m.verificationQuestions || []).slice(0, 4),
            status: 'pending',
            requiresAdminReview: false,
            handoverLocation: m.handoverLocation || 'Student Union — Security Desk Room 104',
            recoveryInstructions:
              m.recoveryInstructions ||
              'Bring your campus ID card to the designated handover desk after ownership verification and administrator approval.',
            isDemo: false,
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          createdMatches.push(newMatch);

          if (user) {
            try {
              await setDoc(doc(db, 'matches', matchId), {
                ...newMatch,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              if (confidence >= 60) {
                await Promise.all([
                  updateDoc(doc(db, 'reports', lostReport.id), {
                    status: 'matched',
                    updatedAt: serverTimestamp(),
                  }),
                  updateDoc(doc(db, 'reports', foundReport.id), {
                    status: 'matched',
                    updatedAt: serverTimestamp(),
                  }),
                ]);
              }
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, `matches/${matchId}`);
            }
          }
        }

        if (createdMatches.length > 0) {
          setMatches((prev) => [...createdMatches, ...prev]);
          const matchedIds = new Set<string>();
          createdMatches.forEach((m) => {
            if (m.confidence >= 60) {
              matchedIds.add(m.lostReportId);
              matchedIds.add(m.foundReportId);
            }
          });
          if (matchedIds.size > 0) {
            setReports((prev) =>
              prev.map((r) =>
                matchedIds.has(r.id) && r.status === 'open'
                  ? { ...r, status: 'matched', updatedAt: nowIso }
                  : r
              )
            );
          }

          const top = createdMatches[0];
          const topPriority = resolvePriority(top.confidence, top.matchPriority);
          const priorityTitle = `${priorityDisplayLabel(topPriority)} (${top.confidence}%)`;
          await pushNotification({
            title: res.recoverySummary?.notificationTitle || priorityTitle,
            message:
              createdMatches.length > 1
                ? `Ranked top ${createdMatches.length} candidates for ${targetReport.itemName} (lead: ${top.confidence}% · ${priorityDisplayLabel(topPriority)}). Ownership verification required.`
                : res.recoverySummary?.notificationMessage ||
                  `${targetReport.itemName} scored ${top.confidence}% (${priorityDisplayLabel(topPriority)}). Blind verification required.`,
            type: 'match',
            relatedMatchId: top.id,
          });
        }

        await persistStepsToAgentLogs(res.steps, createdMatches[0]?.confidence);
        return { createdMatches, run };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Orchestrator pipeline failed.';
        const failNow = new Date().toISOString();
        const failSteps: AgentTraceStep[] = [
          {
            agentId: 'image_intelligence',
            agentName: 'Image Intelligence Agent',
            role: 'Vision Feature Extraction',
            status: imageDataUrl ? 'failed' : 'skipped',
            startedAt: failNow,
            completedAt: failNow,
            durationMs: 0,
            summary: 'Aborted during orchestration failure.',
          },
          {
            agentId: 'description_analyst',
            agentName: 'Description Analyst Agent',
            role: 'Text Standardization',
            status: 'failed',
            startedAt: failNow,
            completedAt: failNow,
            durationMs: 0,
            summary: msg,
            error: msg,
          },
          {
            agentId: 'match_detective',
            agentName: 'Match Detective Agent',
            role: 'Weighted Matching',
            status: 'failed',
            startedAt: failNow,
            completedAt: failNow,
            durationMs: 0,
            summary: 'Did not complete due to upstream error.',
            error: msg,
          },
          {
            agentId: 'ownership_verification',
            agentName: 'Ownership Verification Agent',
            role: 'Question Design',
            status: 'skipped',
            startedAt: failNow,
            completedAt: failNow,
            durationMs: 0,
            summary: 'Skipped.',
          },
          {
            agentId: 'recovery_coordinator',
            agentName: 'Recovery Coordinator',
            role: 'Workflow Routing',
            status: 'skipped',
            startedAt: failNow,
            completedAt: failNow,
            durationMs: 0,
            summary: 'Skipped.',
          },
        ];
        setAgentStatuses(stepsToStatusMap(failSteps));
        const failedRun: OrchestrationRun = {
          runId: activeRunId,
          trigger,
          itemName: targetReport.itemName,
          createdAt: initialTimestamp,
          steps: failSteps,
          timelineEvents: [
            initialEvent,
            {
              id: makeId('tl-err'),
              timestamp: failNow,
              status: 'failed',
              message: `Orchestration pipeline failed: ${msg}`,
            },
          ],
        };
        setOrchestrationRuns((prev) => {
          const filtered = prev.filter((r) => r.runId !== activeRunId);
          return [failedRun, ...filtered].slice(0, 12);
        });
        throw err;
      } finally {
        setIsOrchestrating(false);
      }
    },
    [matches, localSecrets, user, pushNotification, persistStepsToAgentLogs]
  );

  const submitReport = useCallback(
    async (input: NewReportInput) => {
      const nowIso = new Date().toISOString();
      const reportId = makeId(input.type);
      const uid = user?.uid || demoSession?.profile.uid || 'demo-guest';
      const displayName = userProfile?.fullName || user?.displayName || demoSession?.profile.fullName;
      const reporterLabel = displayName
        ? `${displayName} · Campus Member`
        : 'Campus Student · Self-Reported';

      let finalImageUrl = input.imageUrl || '';
      if (input.imageDataUrl) {
        finalImageUrl = await uploadItemImage(input.imageDataUrl);
      }

      const newReport: CampusReport = {
        id: reportId,
        type: input.type,
        itemName: input.itemName.trim(),
        category: input.category,
        imageUrl: finalImageUrl || undefined,
        description: input.description.trim(),
        color: input.color.trim(),
        brand: input.brand.trim(),
        visibleFeatures: input.visibleFeatures.trim(),
        location: input.location,
        dateTime: input.dateTime,
        status: 'open',
        visibility: 'campus',
        reporterId: uid,
        reporterLabel,
        isDemo: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const nextReports = [newReport, ...reports];
      setReports(nextReports);

      if (input.type === 'lost' && input.privateDetails?.trim()) {
        setLocalSecrets((prev) => ({
          ...prev,
          [reportId]: input.privateDetails!.trim(),
        }));
      }

      if (user) {
        try {
          const docPayload: Record<string, unknown> = {
            ...newReport,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (!docPayload.imageUrl) delete docPayload.imageUrl;
          await setDoc(doc(db, 'reports', reportId), docPayload);

          if (input.type === 'lost' && input.privateDetails?.trim()) {
            await setDoc(doc(db, 'reports', reportId, 'private', 'secret'), {
              reportId,
              ownerId: user.uid,
              privateDetails: input.privateDetails.trim(),
              createdAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
        }
      }

      try {
        const res = await executeIntakeOrchestration(
          'report_intake',
          newReport,
          nextReports,
          input.imageDataUrl,
          input.privateDetails?.trim()
        );
        return {
          report: newReport,
          createdMatches: res.createdMatches,
          run: res.run,
        };
      } catch (err) {
        const aiError = err instanceof Error ? err.message : 'Multi-agent intake failed.';
        const fallbackRun: OrchestrationRun = {
          runId: makeId('run'),
          trigger: 'report_intake',
          itemName: newReport.itemName,
          createdAt: nowIso,
          steps: [],
        };
        return { report: newReport, createdMatches: [], run: fallbackRun, aiError };
      }
    },
    [user, demoSession, userProfile, reports, executeIntakeOrchestration]
  );

  const runManualMatchScan = useCallback(
    async (reportId: string) => {
      const target = reports.find((r) => r.id === reportId);
      if (!target) return { createdMatches: [], error: 'Report not found.' };
      try {
        let secret = localSecrets[reportId];
        if (!secret && user && target.reporterId === user.uid) {
          try {
            const secretSnap = await getDoc(doc(db, 'reports', reportId, 'private', 'secret'));
            if (secretSnap.exists()) {
              secret = secretSnap.data().privateDetails;
            }
          } catch {
            // ignore
          }
        }
        const res = await executeIntakeOrchestration(
          'manual_scan',
          target,
          reports,
          undefined,
          secret
        );
        return { createdMatches: res.createdMatches, run: res.run };
      } catch (err) {
        return {
          createdMatches: [],
          error: err instanceof Error ? err.message : 'AI scan failed.',
        };
      }
    },
    [reports, localSecrets, user, executeIntakeOrchestration]
  );

  const verifyMatchOwnership = useCallback(
    async (matchId: string, answers: string[]): Promise<VerificationAttempt> => {
      const match = matches.find((m) => m.id === matchId);
      if (!match) {
        throw new Error('Match record not found.');
      }
      const lostReport = reports.find((r) => r.id === match.lostReportId);
      const foundReport = reports.find((r) => r.id === match.foundReportId);

      let ownerPrivateDetails = localSecrets[match.lostReportId];
      if (!ownerPrivateDetails && user && match.ownerId === user.uid) {
        try {
          const snap = await getDoc(doc(db, 'reports', match.lostReportId, 'private', 'secret'));
          if (snap.exists()) {
            ownerPrivateDetails = snap.data().privateDetails;
          }
        } catch {
          // ignore
        }
      }

      setIsOrchestrating(true);
      let activeRunId = makeId('run-verify');
      const verifyStartIso = new Date().toISOString();
      const verifyItemName = lostReport?.itemName || foundReport?.itemName || 'Campus Item';
      const initialVerifyEvent: OrchestrationTimelineEvent = {
        id: makeId('tl'),
        timestamp: verifyStartIso,
        status: 'info',
        message: `Ownership verification started for "${verifyItemName}".`,
      };
      setOrchestrationRuns((prev) =>
        [
          {
            runId: activeRunId,
            trigger: 'ownership_verification' as const,
            itemName: verifyItemName,
            createdAt: verifyStartIso,
            steps: [],
            timelineEvents: [initialVerifyEvent],
          },
          ...prev,
        ].slice(0, 12)
      );

      setAgentStatuses({
        image_intelligence: 'completed',
        description_analyst: 'completed',
        match_detective: 'completed',
        ownership_verification: 'running',
        recovery_coordinator: 'idle',
      });
      setAgentTasks({
        ownership_verification: 'Evaluating claimant answers against private owner secret',
        recovery_coordinator: 'Awaiting verification verdict',
      });

      const applyVerifyProgress = (evt: OrchestrationStreamEvent<unknown>) => {
        if (evt.type === 'init') {
          const oldId = activeRunId;
          activeRunId = evt.runId;
          setOrchestrationRuns((prev) =>
            prev.map((r) =>
              r.runId === oldId ? { ...r, runId: evt.runId, createdAt: evt.createdAt } : r
            )
          );
          return;
        }
        if (evt.type === 'agent_status') {
          setAgentStatuses((prev) => ({ ...prev, [evt.agentId]: evt.status }));
          if (evt.task) {
            setAgentTasks((prev) => ({ ...prev, [evt.agentId]: evt.task }));
          }
          return;
        }
        if (evt.type === 'step') {
          setOrchestrationRuns((prev) =>
            prev.map((r) => {
              if (r.runId !== activeRunId) return r;
              const exists = r.steps.some((s) => s.agentId === evt.step.agentId);
              const nextSteps = exists
                ? r.steps.map((s) => (s.agentId === evt.step.agentId ? evt.step : s))
                : [...r.steps, evt.step];
              return { ...r, steps: nextSteps };
            })
          );
          return;
        }
        if (evt.type === 'timeline') {
          setOrchestrationRuns((prev) =>
            prev.map((r) => {
              if (r.runId !== activeRunId) return r;
              const existingEvents = r.timelineEvents || [];
              if (existingEvents.some((e) => e.id === evt.event.id)) return r;
              return { ...r, timelineEvents: [...existingEvents, evt.event] };
            })
          );
        }
      };

      try {
        const res = await orchestrateVerificationStream(
          {
            lostReportId: match.lostReportId,
            itemName: verifyItemName,
            foundLocation: foundReport?.location || match.handoverLocation,
            questions: match.verificationQuestions,
            answers,
            ownerPrivateDetails,
            foundPublicFeatures: foundReport?.visibleFeatures || foundReport?.description,
            matchConfidence: match.confidence,
          },
          applyVerifyProgress
        );

        setAgentStatuses(stepsToStatusMap(res.steps));
        const run: OrchestrationRun = {
          runId: res.runId,
          trigger: 'ownership_verification',
          itemName: verifyItemName,
          createdAt: verifyStartIso,
          steps: res.steps,
          timelineEvents: res.timelineEvents,
        };
        setOrchestrationRuns((prev) => {
          const filtered = prev.filter((r) => r.runId !== activeRunId && r.runId !== res.runId);
          return [run, ...filtered].slice(0, 12);
        });

        const attemptId = makeId('attempt');
        const nowIso = new Date().toISOString();
        const attempt: VerificationAttempt = {
          id: attemptId,
          matchId,
          claimantId: user?.uid || demoSession?.profile.uid || 'demo-guest',
          answers,
          passed: res.evaluation.passed,
          score: res.evaluation.score,
          requiresHumanAdminReview: res.evaluation.requiresHumanAdminReview,
          feedback: res.evaluation.feedback,
          createdAt: nowIso,
        };

        const nextStatus: MatchStatus = res.evaluation.passed ? 'verified' : 'pending';
        const needsHumanApproval = res.evaluation.passed
          ? true
          : res.evaluation.requiresHumanAdminReview;

        setMatches((prev) =>
          prev.map((m) =>
            m.id === matchId
              ? {
                  ...m,
                  status: nextStatus,
                  requiresAdminReview: needsHumanApproval,
                  verificationFeedback: res.evaluation.feedback,
                  handoverLocation: res.evaluation.passed
                    ? res.recoveryPlan.handoverLocation
                    : m.handoverLocation,
                  recoveryInstructions: res.evaluation.passed
                    ? res.recoveryPlan.handoverInstructions
                    : m.recoveryInstructions,
                  updatedAt: nowIso,
                }
              : m
          )
        );

        if (res.evaluation.passed) {
          setReports((prev) =>
            prev.map((r) =>
              r.id === match.lostReportId || r.id === match.foundReportId
                ? { ...r, status: 'verified', updatedAt: nowIso }
                : r
            )
          );
        }

        if (user) {
          try {
            await setDoc(doc(db, 'matches', matchId, 'attempts', attemptId), {
              ...attempt,
              createdAt: serverTimestamp(),
            });
            await updateDoc(doc(db, 'matches', matchId), {
              status: nextStatus,
              requiresAdminReview: needsHumanApproval,
              verificationFeedback: res.evaluation.feedback,
              ...(res.evaluation.passed
                ? {
                    handoverLocation: res.recoveryPlan.handoverLocation,
                    recoveryInstructions: res.recoveryPlan.handoverInstructions,
                  }
                : {}),
              updatedAt: serverTimestamp(),
            });
            if (res.evaluation.passed) {
              await Promise.all([
                updateDoc(doc(db, 'reports', match.lostReportId), {
                  status: 'verified',
                  updatedAt: serverTimestamp(),
                }),
                updateDoc(doc(db, 'reports', match.foundReportId), {
                  status: 'verified',
                  updatedAt: serverTimestamp(),
                }),
              ]);
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `matches/${matchId}`);
          }
        }

        await pushNotification({
          title: res.recoveryPlan.notificationTitle,
          message: res.recoveryPlan.notificationMessage,
          type: res.evaluation.passed ? 'verified' : 'system',
          relatedMatchId: matchId,
        });

        await persistStepsToAgentLogs(
          res.steps.filter((s) => s.durationMs > 0),
          res.evaluation.score
        );

        return attempt;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Verification orchestration failed.';
        const failNow = new Date().toISOString();
        setAgentStatuses((prev) => ({
          ...prev,
          ownership_verification: 'failed',
          recovery_coordinator: 'skipped',
        }));
        setOrchestrationRuns((prev) =>
          prev.map((r) =>
            r.runId === activeRunId
              ? {
                  ...r,
                  timelineEvents: [
                    ...(r.timelineEvents || []),
                    {
                      id: makeId('tl-ver-err'),
                      timestamp: failNow,
                      agentId: 'ownership_verification',
                      status: 'failed',
                      message: `Ownership Verification error: ${msg}`,
                    },
                  ],
                }
              : r
          )
        );
        throw err;
      } finally {
        setIsOrchestrating(false);
      }
    },
    [matches, reports, localSecrets, user, demoSession, pushNotification, persistStepsToAgentLogs]
  );

  const confirmRecoveryHandover = useCallback(
    async (matchId: string, handoverLocation?: string) => {
      const match = matches.find((m) => m.id === matchId);
      if (!match) return;
      const lostReport = reports.find((r) => r.id === match.lostReportId);
      const foundReport = reports.find((r) => r.id === match.foundReportId);
      const nowIso = new Date().toISOString();
      const nextLocation = handoverLocation?.trim() || match.handoverLocation;

      setIsOrchestrating(true);
      setAgentStatuses((prev) => ({ ...prev, recovery_coordinator: 'running' }));
      let coordinatorNote = `Handover confirmed at ${nextLocation}.`;
      try {
        const res = await orchestrateHandoverUpdate({
          stage: 'handover_confirmed',
          itemName: lostReport?.itemName || 'Matched Item',
          foundLocation: foundReport?.location || nextLocation,
          targetStatus: 'recovered',
          handoverLocationOverride: nextLocation,
        });
        coordinatorNote = res.recoveryPlan.activityLogEntry;
      } catch {
        // proceed gracefully with deterministic handover confirmation
      } finally {
        setAgentStatuses((prev) => ({ ...prev, recovery_coordinator: 'completed' }));
        setIsOrchestrating(false);
      }

      setMatches((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? {
                ...m,
                status: 'recovered',
                requiresAdminReview: false,
                handoverLocation: nextLocation,
                updatedAt: nowIso,
              }
            : m
        )
      );
      setReports((prev) =>
        prev.map((r) =>
          r.id === match.lostReportId || r.id === match.foundReportId
            ? { ...r, status: 'recovered', updatedAt: nowIso }
            : r
        )
      );

      if (user) {
        try {
          await updateDoc(doc(db, 'matches', matchId), {
            status: 'recovered',
            requiresAdminReview: false,
            handoverLocation: nextLocation,
            updatedAt: serverTimestamp(),
          });
          await Promise.all([
            updateDoc(doc(db, 'reports', match.lostReportId), {
              status: 'recovered',
              updatedAt: serverTimestamp(),
            }),
            updateDoc(doc(db, 'reports', match.foundReportId), {
              status: 'recovered',
              updatedAt: serverTimestamp(),
            }),
          ]);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `matches/${matchId}`);
        }
      }

      await pushNotification({
        title: 'Recovery handover confirmed',
        message: `${lostReport?.itemName || 'Item'} marked as recovered at ${nextLocation}.`,
        type: 'recovery',
        relatedMatchId: matchId,
      });

      const step: AgentTraceStep = {
        agentId: 'recovery_coordinator',
        agentName: 'Recovery Coordinator',
        role: 'Handover Completion',
        status: 'completed',
        startedAt: nowIso,
        completedAt: nowIso,
        durationMs: 220,
        summary: coordinatorNote,
      };
      const handoverRun: OrchestrationRun = {
        runId: makeId('run'),
        trigger: 'handover_update',
        itemName: lostReport?.itemName || 'Item',
        createdAt: nowIso,
        steps: [step],
        timelineEvents: [
          {
            id: makeId('tl-handover'),
            timestamp: nowIso,
            agentId: 'recovery_coordinator',
            status: 'completed',
            message: `Recovery Coordinator confirmed handover for ${lostReport?.itemName || 'item'} at ${nextLocation}.`,
            detail: coordinatorNote,
          },
        ],
      };
      setOrchestrationRuns((prev) => [handoverRun, ...prev].slice(0, 12));
      await persistStepsToAgentLogs([step], 100);
      showToast({
        title: 'Handover confirmed',
        description: `${lostReport?.itemName || 'Item'} is now marked as recovered.`,
        variant: 'success',
      });
    },
    [matches, reports, user, pushNotification, persistStepsToAgentLogs, showToast]
  );

  const updateMatchStatusAdmin = useCallback(
    async (matchId: string, status: MatchStatus) => {
      const match = matches.find((m) => m.id === matchId);
      if (!match) return;
      const nowIso = new Date().toISOString();
      setMatches((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? { ...m, status, requiresAdminReview: false, updatedAt: nowIso }
            : m
        )
      );

      const reportStatus: ReportStatus =
        status === 'recovered'
          ? 'recovered'
          : status === 'verified' || status === 'awaiting_handover'
          ? 'verified'
          : status === 'pending'
          ? 'matched'
          : 'open';

      setReports((prev) =>
        prev.map((r) =>
          r.id === match.lostReportId || r.id === match.foundReportId
            ? { ...r, status: reportStatus, updatedAt: nowIso }
            : r
        )
      );

      if (user) {
        try {
          await updateDoc(doc(db, 'matches', matchId), {
            status,
            requiresAdminReview: false,
            updatedAt: serverTimestamp(),
          });
          await Promise.all([
            updateDoc(doc(db, 'reports', match.lostReportId), {
              status: reportStatus,
              updatedAt: serverTimestamp(),
            }),
            updateDoc(doc(db, 'reports', match.foundReportId), {
              status: reportStatus,
              updatedAt: serverTimestamp(),
            }),
          ]);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `matches/${matchId}`);
        }
      }

      await pushNotification({
        title: `Admin updated match status to ${status.replace('_', ' ')}`,
        message: 'Human administrator review updated the match workflow status.',
        type:
          status === 'recovered'
            ? 'recovery'
            : status === 'verified' || status === 'awaiting_handover'
            ? 'verified'
            : 'system',
        relatedMatchId: matchId,
      });

      showToast({
        title: 'Status updated',
        description: `Match moved to ${status.replace('_', ' ')}.`,
        variant: 'success',
      });
    },
    [matches, user, pushNotification, showToast]
  );

  const updateReportStatusAdmin = useCallback(
    async (reportId: string, status: ReportStatus) => {
      const nowIso = new Date().toISOString();
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status, updatedAt: nowIso } : r))
      );

      if (user) {
        try {
          await updateDoc(doc(db, 'reports', reportId), {
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
        }
      }
    },
    [user]
  );

  const deleteReportAdmin = useCallback(
    async (reportId: string) => {
      const linkedMatches = matches.filter(
        (m) => m.lostReportId === reportId || m.foundReportId === reportId
      );
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      setMatches((prev) =>
        prev.filter((m) => m.lostReportId !== reportId && m.foundReportId !== reportId)
      );

      if (user) {
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'reports', reportId));
          for (const m of linkedMatches) {
            if (isAdminUser || m.ownerId === user.uid || m.finderId === user.uid) {
              batch.delete(doc(db, 'matches', m.id));
            }
          }
          await batch.commit();
          try {
            await deleteDoc(doc(db, 'reports', reportId, 'private', 'secret'));
          } catch {
            // private secret subdoc may not exist
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `reports/${reportId}`);
        }
      }

      showToast({
        title: 'Report removed',
        description: 'The report and linked match records have been removed.',
        variant: 'info',
      });
    },
    [user, matches, isAdminUser, showToast]
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
      if (user) {
        try {
          await updateDoc(doc(db, 'notifications', notificationId), { read: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
        }
      }
    },
    [user]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (user && unread.length > 0) {
      try {
        const batch = writeBatch(db);
        unread.forEach((n) => {
          batch.update(doc(db, 'notifications', n.id), { read: true });
        });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'notifications');
      }
    }
  }, [notifications, user]);

  const resetDemoData = useCallback(async () => {
    const fresh = getInitialDemoWorkspace();
    setAgentStatuses(DEFAULT_AGENT_STATUSES);
    setAgentTasks({});
    setLocalSecrets({});
    if (!user) {
      setReports(fresh.reports);
      setMatches(fresh.matches);
      setNotifications(fresh.notifications);
      setAgentLogs(fresh.agentLogs);
      setOrchestrationRuns(fresh.orchestrationRuns);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(fresh));
      showToast({
        title: 'Demo dataset restored',
        description: 'Campus demo reports and match pairs have been reset.',
        variant: 'success',
      });
      return;
    }

    setLoadingData(true);
    try {
      const batch = writeBatch(db);
      reports.forEach((r) => {
        if (isAdminUser || r.reporterId === user.uid) {
          batch.delete(doc(db, 'reports', r.id));
        }
      });
      matches.forEach((m) => {
        if (isAdminUser || m.ownerId === user.uid || m.finderId === user.uid) {
          batch.delete(doc(db, 'matches', m.id));
        }
      });
      notifications.forEach((n) => {
        if (n.userId === user.uid) {
          batch.delete(doc(db, 'notifications', n.id));
        }
      });
      agentLogs.forEach((l) => {
        if (l.userId === user.uid) {
          batch.delete(doc(db, 'agentLogs', l.id));
        }
      });
      await batch.commit();
      await seedFirestoreDemoForUser(user.uid);
      localStorage.setItem(`reclaim_firestore_seeded_${user.uid}`, 'true');
      setOrchestrationRuns(fresh.orchestrationRuns);
      await loadFirestoreWorkspace(user.uid);
      showToast({
        title: 'Workspace dataset restored',
        description: 'Campus demo reports and match pairs have been reset.',
        variant: 'success',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'resetDemoData');
    } finally {
      setLoadingData(false);
    }
  }, [user, isAdminUser, reports, matches, notifications, agentLogs, loadFirestoreWorkspace, showToast]);

  const stats = useMemo(() => {
    const totalReported = reports.length;
    const potentialMatches = matches.filter((m) => m.status === 'pending').length;
    const verifiedOwners = matches.filter(
      (m) =>
        m.status === 'verified' ||
        m.status === 'awaiting_handover' ||
        m.status === 'recovered'
    ).length;
    const successfulRecoveries = matches.filter((m) => m.status === 'recovered').length;
    const adminReviewQueue = matches.filter((m) => m.requiresAdminReview).length;
    const lostCount = reports.filter((r) => r.type === 'lost').length;
    const foundCount = reports.filter((r) => r.type === 'found').length;
    return {
      totalReported,
      potentialMatches,
      successfulRecoveries,
      verifiedOwners,
      adminReviewQueue,
      lostCount,
      foundCount,
    };
  }, [reports, matches]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const latestOrchestrationRun = orchestrationRuns[0] || null;

  const value: ReclaimContextValue = {
    view,
    setView,
    selectedMatchId,
    setSelectedMatchId,
    user,
    userProfile,
    isAuthenticated,
    isDemoMode,
    firebaseAuthAvailable,
    demoEmailHint,
    authReady,
    firestoreConnected,
    loadingData,
    isAdminUser,
    globalSearchQuery,
    setGlobalSearchQuery,
    reports,
    matches,
    notifications,
    agentLogs,
    agentStatuses,
    agentTasks,
    isOrchestrating,
    latestOrchestrationRun,
    orchestrationRuns,
    unreadNotificationCount,
    stats,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    signInWithGoogle,
    signInWithDemoAccount,
    signOutUser,
    updateUserProfile,
    submitReport,
    runManualMatchScan,
    verifyMatchOwnership,
    confirmRecoveryHandover,
    updateMatchStatusAdmin,
    updateReportStatusAdmin,
    deleteReportAdmin,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
    authError,
    clearAuthError: () => setAuthError(null),
    toasts,
    showToast,
    dismissToast,
    confirmDialog,
    requestConfirm,
    resolveConfirm,
  };

  return <ReclaimContext.Provider value={value}>{children}</ReclaimContext.Provider>;
};

export function useReclaim() {
  const ctx = useContext(ReclaimContext);
  if (!ctx) throw new Error('useReclaim must be used inside ReclaimProvider');
  return ctx;
}
