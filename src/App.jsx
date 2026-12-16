import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Clock,
  Flame,
  Zap,
  CheckCircle2,
  Circle,
  Trash2,
  Edit3,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Sparkles,
  Sun,
  Moon,
  X,
  Trophy,
  ListTodo,
  AlertCircle,
  RotateCcw,
  Swords,
  ListOrdered,
  Check,
  Smartphone,
  Share,
  MoreVertical,
  Download
} from 'lucide-react';

// Sample tasks across High, Medium, and Low priorities so within-tier ranking can be tested immediately
const INITIAL_SAMPLE_TASKS = [
  {
    id: 'sample-1',
    title: 'Reply to urgent client proposal email',
    duration: 15,
    priority: 'high',
    tierOrder: 0,
    completed: false,
    createdAt: Date.now() - 500000,
  },
  {
    id: 'sample-2',
    title: 'Finalize Q1 budget presentation slides',
    duration: 60,
    priority: 'high',
    tierOrder: 1,
    completed: false,
    createdAt: Date.now() - 400000,
  },
  {
    id: 'sample-3',
    title: 'Order groceries & meal prep essentials',
    duration: 20,
    priority: 'medium',
    tierOrder: 0,
    completed: false,
    createdAt: Date.now() - 300000,
  },
  {
    id: 'sample-4',
    title: 'Schedule annual dental checkup',
    duration: 10,
    priority: 'medium',
    tierOrder: 1,
    completed: false,
    createdAt: Date.now() - 200000,
  },
  {
    id: 'sample-5',
    title: 'Organize phone photo albums',
    duration: 30,
    priority: 'low',
    tierOrder: 0,
    completed: false,
    createdAt: Date.now() - 100000,
  },
  {
    id: 'sample-6',
    title: 'Clean out unused mobile apps',
    duration: 15,
    priority: 'low',
    tierOrder: 1,
    completed: false,
    createdAt: Date.now() - 50000,
  }
];

const PRIORITY_CONFIG = {
  high: {
    label: 'High Priority',
    shortLabel: 'High',
    weight: 3,
    description: 'Urgent & critical action items',
    color: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-50 dark:bg-rose-950/50',
    border: 'border-rose-200 dark:border-rose-800/70',
    activeRing: 'ring-2 ring-rose-500 border-rose-500',
    dot: 'bg-rose-500',
    icon: Flame,
  },
  medium: {
    label: 'Medium Priority',
    shortLabel: 'Medium',
    weight: 2,
    description: 'Important tasks to tackle today',
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    border: 'border-amber-200 dark:border-amber-800/70',
    activeRing: 'ring-2 ring-amber-500 border-amber-500',
    dot: 'bg-amber-500',
    icon: Zap,
  },
  low: {
    label: 'Low Priority',
    shortLabel: 'Low',
    weight: 1,
    description: 'Nice to do when time permits',
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-950/50',
    border: 'border-emerald-200 dark:border-emerald-800/70',
    activeRing: 'ring-2 ring-emerald-500 border-emerald-500',
    dot: 'bg-emerald-500',
    icon: Sparkles,
  },
};

const QUICK_DURATIONS = [
  { label: '5m', minutes: 5 },
  { label: '15m', minutes: 15 },
  { label: '30m', minutes: 30 },
  { label: '45m', minutes: 45 },
  { label: '1h', minutes: 60 },
  { label: '2h', minutes: 120 },
];

// Format minutes cleanly into "2h 15m", "45m", or "0m"
function formatDuration(totalMinutes) {
  if (!totalMinutes || totalMinutes <= 0) return '0m';
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export default function App() {
  // Theme state
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem('focusrank_theme');
      if (saved) return saved === 'dark';
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  // Tasks state persisted in localStorage
  const [tasks, setTasks] = useState(() => {
    try {
      const saved = localStorage.getItem('focusrank_tasks_v2');
      if (saved) return JSON.parse(saved);
      return INITIAL_SAMPLE_TASKS;
    } catch {
      return INITIAL_SAMPLE_TASKS;
    }
  });

  // Ranking mode: 'custom' (Default user rank within priority) | 'quickest' | 'smart' | 'longest'
  const [sortMode, setSortMode] = useState('custom');
  // Active filter tab: 'all' | 'high' | 'quick'
  const [activeFilter, setActiveFilter] = useState('all');
  // Collapsible completed section
  const [showCompleted, setShowCompleted] = useState(true);

  // Guided Modal Wizard State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [step, setStep] = useState(1); // 1: Title, 2: Duration, 3: Priority, 4: Within-Priority Rank
  const [editingTaskId, setEditingTaskId] = useState(null);

  // Form fields for guided entry
  const [titleInput, setTitleInput] = useState('');
  const [durationInput, setDurationInput] = useState(15);
  const [customMinutes, setCustomMinutes] = useState('');
  const [priorityInput, setPriorityInput] = useState('high');
  const [formError, setFormError] = useState('');

  // Step 4: Within-Priority Ranking State
  const [insertIndex, setInsertIndex] = useState(0); // 0 = top of selected priority tier
  const [rankSubMode, setRankSubMode] = useState('visual'); // 'visual' | 'compare'
  const [compareBounds, setCompareBounds] = useState({ low: 0, high: 0, done: false });

  // Subtle toast notification state
  const [toastMessage, setToastMessage] = useState(null);
  // Confirmation dialog state (replaces window.confirm)
  const [confirmClearModal, setConfirmClearModal] = useState(false);
  // Mobile Install / Home Screen Guide Modal & Native PWA Prompt
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [isStandaloneMode, setIsStandaloneMode] = useState(false);

  const titleInputRef = useRef(null);

  // Inject mobile web-app meta tags, custom app icon, and PWA manifest so "Add to Home Screen" creates a real full-screen phone app
  useEffect(() => {
    try {
      // Detect if already running as an installed home-screen app
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true;
      setIsStandaloneMode(standalone);

      // Generate a crisp SVG app icon data URL for iOS & Android home screens
      const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#4f46e5"/><stop offset="100%" stop-color="#7c3aed"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#g)"/><path d="M156 264l68 68 136-148" fill="none" stroke="#ffffff" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      const iconDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg)}`;

      const ensureTag = (selector, createFn) => {
        let el = document.querySelector(selector);
        if (!el) {
          el = createFn();
          document.head.appendChild(el);
        }
        return el;
      };

      // Ensure viewport-fit=cover is present so iOS removes the white safe-area strip at the top
      const viewportTag = ensureTag('meta[name="viewport"]', () => {
        const m = document.createElement('meta');
        m.name = 'viewport';
        return m;
      });
      viewportTag.content =
        'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';

      // Apple iOS Home Screen Web App Meta Tags
      const appleCapable = ensureTag('meta[name="apple-mobile-web-app-capable"]', () => {
        const m = document.createElement('meta');
        m.name = 'apple-mobile-web-app-capable';
        return m;
      });
      appleCapable.content = 'yes';

      const appleStatus = ensureTag('meta[name="apple-mobile-web-app-status-bar-style"]', () => {
        const m = document.createElement('meta');
        m.name = 'apple-mobile-web-app-status-bar-style';
        return m;
      });
      appleStatus.content = 'black-translucent';

      const appleTitle = ensureTag('meta[name="apple-mobile-web-app-title"]', () => {
        const m = document.createElement('meta');
        m.name = 'apple-mobile-web-app-title';
        return m;
      });
      appleTitle.content = 'FocusRank';

      const appleIcon = ensureTag('link[rel="apple-touch-icon"]', () => {
        const l = document.createElement('link');
        l.rel = 'apple-touch-icon';
        return l;
      });
      appleIcon.href = iconDataUrl;

      // Dynamic Web App Manifest for Android / Chrome Install
      const manifestObj = {
        name: 'FocusRank — Priority & Time To-Do',
        short_name: 'FocusRank',
        start_url: window.location.href,
        display: 'standalone',
        background_color: '#0f172a',
        theme_color: '#4f46e5',
        icons: [
          {
            src: iconDataUrl,
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      };
      const manifestBlob = new Blob([JSON.stringify(manifestObj)], {
        type: 'application/manifest+json',
      });
      const manifestUrl = URL.createObjectURL(manifestBlob);
      const manifestLink = ensureTag('link[rel="manifest"]', () => {
        const l = document.createElement('link');
        l.rel = 'manifest';
        return l;
      });
      manifestLink.href = manifestUrl;

      // Capture native Android/Chrome install prompt if supported
      const handleBeforeInstallPrompt = (e) => {
        e.preventDefault();
        setDeferredInstallPrompt(e);
      };
      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

      return () => {
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        URL.revokeObjectURL(manifestUrl);
      };
    } catch (err) {
      console.error('PWA setup note:', err);
    }
  }, []);

  // Trigger native Android/Chrome install prompt when available
  const handleNativeInstall = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      setDeferredInstallPrompt(null);
      setInstallModalOpen(false);
      triggerToast('Installing FocusRank on your phone!');
    }
  };

  // Save tasks to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('focusrank_tasks_v2', JSON.stringify(tasks));
    } catch (e) {
      console.error('Failed saving tasks:', e);
    }
  }, [tasks]);

  // Save theme and sync document/status-bar background color to eliminate any white top strip
  useEffect(() => {
    try {
      localStorage.setItem('focusrank_theme', darkMode ? 'dark' : 'light');
      const bgHex = darkMode ? '#0f172a' : '#f8fafc';
      document.documentElement.style.backgroundColor = bgHex;
      document.body.style.backgroundColor = bgHex;

      let themeMeta = document.querySelector('meta[name="theme-color"]');
      if (!themeMeta) {
        themeMeta = document.createElement('meta');
        themeMeta.name = 'theme-color';
        document.head.appendChild(themeMeta);
      }
      themeMeta.content = bgHex;
    } catch (e) {
      console.error('Failed saving theme:', e);
    }
  }, [darkMode]);

  // Focus input automatically when opening step 1
  useEffect(() => {
    if (isModalOpen && step === 1) {
      const timer = setTimeout(() => {
        titleInputRef.current?.focus();
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [isModalOpen, step]);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  // Helper to get ordered active tasks in a specific priority tier (excluding currently edited task if any)
  const getTierActiveTasks = (priorityKey, excludeId = null) => {
    return tasks
      .filter((t) => !t.completed && t.priority === priorityKey && t.id !== excludeId)
      .sort((a, b) => {
        const orderA = typeof a.tierOrder === 'number' ? a.tierOrder : 9999;
        const orderB = typeof b.tierOrder === 'number' ? b.tierOrder : 9999;
        if (orderA !== orderB) return orderA - orderB;
        return a.createdAt - b.createdAt;
      });
  };

  // Count active tasks per priority tier for Step 3 badges
  const tierCounts = useMemo(() => {
    return {
      high: getTierActiveTasks('high', editingTaskId).length,
      medium: getTierActiveTasks('medium', editingTaskId).length,
      low: getTierActiveTasks('low', editingTaskId).length,
    };
  }, [tasks, editingTaskId]);

  // Peer tasks in the currently selected priority tier for Step 4
  const currentTierPeers = useMemo(() => {
    return getTierActiveTasks(priorityInput, editingTaskId);
  }, [tasks, priorityInput, editingTaskId]);

  // Separate active and completed tasks, then rank active tasks
  const { rankedActiveTasks, completedTasks, stats } = useMemo(() => {
    const active = tasks.filter((t) => !t.completed);
    const completed = tasks
      .filter((t) => t.completed)
      .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));

    // Rank calculation
    const sortedActive = [...active].sort((a, b) => {
      const weightA = PRIORITY_CONFIG[a.priority]?.weight || 1;
      const weightB = PRIORITY_CONFIG[b.priority]?.weight || 1;

      if (sortMode === 'custom') {
        // Priority Tier first (High -> Medium -> Low), then user's custom relative tierOrder
        if (weightB !== weightA) return weightB - weightA;
        const orderA = typeof a.tierOrder === 'number' ? a.tierOrder : 9999;
        const orderB = typeof b.tierOrder === 'number' ? b.tierOrder : 9999;
        if (orderA !== orderB) return orderA - orderB;
        return a.createdAt - b.createdAt;
      } else if (sortMode === 'smart') {
        // Smart ROI Score: higher priority divided by sqrt of time favors impactful quick wins
        const scoreA = (weightA * 100) / Math.sqrt(Math.max(a.duration, 5));
        const scoreB = (weightB * 100) / Math.sqrt(Math.max(b.duration, 5));
        if (Math.abs(scoreB - scoreA) > 0.01) return scoreB - scoreA;
      } else {
        // Priority first (High > Medium > Low)
        if (weightB !== weightA) return weightB - weightA;
        // Duration tie-breaker
        if (sortMode === 'quickest') {
          if (a.duration !== b.duration) return a.duration - b.duration;
        } else if (sortMode === 'longest') {
          if (a.duration !== b.duration) return b.duration - a.duration;
        }
      }
      return a.createdAt - b.createdAt;
    });

    // Track per-tier position & counts so we can show tier rank and enable within-tier nudging
    const tierRunningCounts = { high: 0, medium: 0, low: 0 };
    const tierTotals = { high: 0, medium: 0, low: 0 };
    sortedActive.forEach((t) => {
      tierTotals[t.priority] = (tierTotals[t.priority] || 0) + 1;
    });

    // Attach overall rank (#1, #2, #3...) and within-tier metadata
    const withRank = sortedActive.map((task, idx) => {
      tierRunningCounts[task.priority] = (tierRunningCounts[task.priority] || 0) + 1;
      return {
        ...task,
        rank: idx + 1,
        tierPosition: tierRunningCounts[task.priority],
        tierTotal: tierTotals[task.priority],
      };
    });

    // Total time metrics
    const remainingMinutes = active.reduce((acc, t) => acc + (Number(t.duration) || 0), 0);
    const completedMinutes = completed.reduce((acc, t) => acc + (Number(t.duration) || 0), 0);
    const totalMinutes = remainingMinutes + completedMinutes;
    const progressPercent =
      tasks.length === 0 ? 0 : Math.round((completed.length / tasks.length) * 100);
    const timeProgressPercent =
      totalMinutes === 0 ? 0 : Math.round((completedMinutes / totalMinutes) * 100);

    return {
      rankedActiveTasks: withRank,
      completedTasks: completed,
      stats: {
        remainingMinutes,
        completedMinutes,
        totalMinutes,
        activeCount: active.length,
        completedCount: completed.length,
        totalCount: tasks.length,
        progressPercent,
        timeProgressPercent,
      },
    };
  }, [tasks, sortMode]);

  // Apply filter tabs to active tasks
  const filteredActiveTasks = useMemo(() => {
    if (activeFilter === 'high') {
      return rankedActiveTasks.filter((t) => t.priority === 'high');
    }
    if (activeFilter === 'quick') {
      return rankedActiveTasks.filter((t) => t.duration <= 15);
    }
    return rankedActiveTasks;
  }, [rankedActiveTasks, activeFilter]);

  // Estimate finish clock time
  const estimatedFinishTime = useMemo(() => {
    if (stats.remainingMinutes <= 0) return null;
    const finish = new Date(Date.now() + stats.remainingMinutes * 60000);
    return finish.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }, [stats.remainingMinutes]);

  // Open wizard to create a new task
  const openNewTaskWizard = () => {
    setEditingTaskId(null);
    setTitleInput('');
    setDurationInput(15);
    setCustomMinutes('');
    setPriorityInput('high');
    setInsertIndex(0);
    setRankSubMode('visual');
    setFormError('');
    setStep(1);
    setIsModalOpen(true);
  };

  // Open wizard to edit an existing task
  const openEditTaskWizard = (task) => {
    setEditingTaskId(task.id);
    setTitleInput(task.title);
    const isPreset = QUICK_DURATIONS.some((d) => d.minutes === task.duration);
    setDurationInput(task.duration);
    setCustomMinutes(isPreset ? '' : String(task.duration));
    setPriorityInput(task.priority);

    // Find current index inside its priority tier
    const peersWithSelf = getTierActiveTasks(task.priority, null);
    const existingIdx = peersWithSelf.findIndex((t) => t.id === task.id);
    setInsertIndex(existingIdx >= 0 ? existingIdx : 0);
    setRankSubMode('visual');
    setFormError('');
    setStep(1);
    setIsModalOpen(true);
  };

  // Enter Step 4 for a chosen priority level and initialize rank position & binary compare state
  const handleSelectPriorityAndRank = (chosenPriority) => {
    setPriorityInput(chosenPriority);
    const peers = getTierActiveTasks(chosenPriority, editingTaskId);

    // Determine sensible starting position
    let defaultIdx = peers.length;
    if (editingTaskId) {
      const origTask = tasks.find((t) => t.id === editingTaskId);
      if (origTask && origTask.priority === chosenPriority) {
        const fullTier = getTierActiveTasks(chosenPriority, null);
        const foundIdx = fullTier.findIndex((t) => t.id === editingTaskId);
        defaultIdx = foundIdx >= 0 ? foundIdx : peers.length;
      } else {
        defaultIdx = 0;
      }
    } else {
      defaultIdx = 0;
    }

    setInsertIndex(defaultIdx);
    setRankSubMode('visual');
    setCompareBounds({
      low: 0,
      high: peers.length,
      done: peers.length === 0,
    });
    setFormError('');
    setStep(4);
  };

  // Start / Restart 1-on-1 Quick Compare Binary Search Mode
  const startQuickCompare = () => {
    const peers = currentTierPeers;
    if (peers.length === 0) return;
    setRankSubMode('compare');
    setCompareBounds({
      low: 0,
      high: peers.length,
      done: false,
    });
  };

  // Handle user choice in 1-on-1 Quick Compare ("new" beats existing, or "existing" beats new)
  const handleCompareChoice = (winner) => {
    const { low, high } = compareBounds;
    const mid = Math.floor((low + high) / 2);
    let nextLow = low;
    let nextHigh = high;

    if (winner === 'new') {
      nextHigh = mid;
    } else {
      nextLow = mid + 1;
    }

    if (nextLow >= nextHigh) {
      setInsertIndex(nextLow);
      setCompareBounds({ low: nextLow, high: nextHigh, done: true });
    } else {
      setCompareBounds({ low: nextLow, high: nextHigh, done: false });
    }
  };

  // Advance through guided prompts
  const handleNextStep = () => {
    if (step === 1) {
      if (!titleInput.trim()) {
        setFormError('Please enter what you need to get done.');
        return;
      }
      setFormError('');
      setStep(2);
    } else if (step === 2) {
      const finalDuration = customMinutes ? parseInt(customMinutes, 10) : durationInput;
      if (!finalDuration || finalDuration <= 0 || finalDuration > 1440) {
        setFormError('Please enter a valid time between 1 and 1440 minutes.');
        return;
      }
      setDurationInput(finalDuration);
      setFormError('');
      setStep(3);
    } else if (step === 3) {
      handleSelectPriorityAndRank(priorityInput);
    }
  };

  // Finalize and save task with exact custom tierOrder inside the chosen priority level
  const handleSaveTask = () => {
    const chosenPriority = priorityInput;
    const finalDuration = customMinutes ? parseInt(customMinutes, 10) : durationInput;

    if (!titleInput.trim()) {
      setStep(1);
      setFormError('Please enter an action item.');
      return;
    }

    const peers = getTierActiveTasks(chosenPriority, editingTaskId);
    const clampedIndex = Math.max(0, Math.min(insertIndex, peers.length));

    const targetId =
      editingTaskId || 'task-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);

    // Build updated ordered IDs for this priority tier
    const orderedTierIds = peers.map((p) => p.id);
    orderedTierIds.splice(clampedIndex, 0, targetId);

    const tierOrderLookup = {};
    orderedTierIds.forEach((id, index) => {
      tierOrderLookup[id] = index;
    });

    if (editingTaskId) {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id === editingTaskId) {
            return {
              ...t,
              title: titleInput.trim(),
              duration: finalDuration || 15,
              priority: chosenPriority,
              tierOrder: tierOrderLookup[t.id],
            };
          }
          if (!t.completed && t.priority === chosenPriority && tierOrderLookup[t.id] !== undefined) {
            return {
              ...t,
              tierOrder: tierOrderLookup[t.id],
            };
          }
          return t;
        })
      );
      triggerToast(
        `Ranked #${clampedIndex + 1} in ${PRIORITY_CONFIG[chosenPriority].shortLabel} Priority`
      );
    } else {
      const newTask = {
        id: targetId,
        title: titleInput.trim(),
        duration: finalDuration || 15,
        priority: chosenPriority,
        tierOrder: tierOrderLookup[targetId],
        completed: false,
        createdAt: Date.now(),
      };
      setTasks((prev) => {
        const updated = prev.map((t) => {
          if (!t.completed && t.priority === chosenPriority && tierOrderLookup[t.id] !== undefined) {
            return { ...t, tierOrder: tierOrderLookup[t.id] };
          }
          return t;
        });
        return [...updated, newTask];
      });
      if (sortMode !== 'custom') {
        setSortMode('custom');
      }
      triggerToast(
        `Added at #${clampedIndex + 1} in ${PRIORITY_CONFIG[chosenPriority].shortLabel} Priority!`
      );
    }

    setIsModalOpen(false);
  };

  // Nudge an active task up or down within its priority tier directly from the main list
  const nudgeTaskInTier = (taskId, direction) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask || targetTask.completed) return;

    const tierTasks = getTierActiveTasks(targetTask.priority, null);
    const currentIdx = tierTasks.findIndex((t) => t.id === taskId);
    if (currentIdx === -1) return;

    const swapIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1;
    if (swapIdx < 0 || swapIdx >= tierTasks.length) return;

    const reordered = [...tierTasks];
    const [moved] = reordered.splice(currentIdx, 1);
    reordered.splice(swapIdx, 0, moved);

    const orderMap = {};
    reordered.forEach((t, idx) => {
      orderMap[t.id] = idx;
    });

    setTasks((prev) =>
      prev.map((t) => (orderMap[t.id] !== undefined ? { ...t, tierOrder: orderMap[t.id] } : t))
    );

    if (sortMode !== 'custom') {
      setSortMode('custom');
    }
  };

  // Toggle task completion
  const toggleTaskComplete = (id) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextCompleted = !t.completed;
        if (nextCompleted) {
          triggerToast(`Nice! Cleared ${formatDuration(t.duration)}`);
        }
        return {
          ...t,
          completed: nextCompleted,
          completedAt: nextCompleted ? Date.now() : null,
        };
      })
    );
  };

  // Delete single task
  const deleteTask = (id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    triggerToast('Task removed');
  };

  // Clear all completed tasks
  const clearCompletedTasks = () => {
    setTasks((prev) => prev.filter((t) => !t.completed));
    triggerToast('Cleared completed items');
  };

  // Clear entire list
  const clearAllTasks = () => {
    setTasks([]);
    setConfirmClearModal(false);
    triggerToast('All tasks cleared');
  };

  // Cycle sort mode
  const cycleSortMode = () => {
    const order = ['custom', 'quickest', 'smart', 'longest'];
    const next = order[(order.indexOf(sortMode) + 1) % order.length];
    setSortMode(next);
    const labels = {
      custom: 'Custom Priority Rank',
      quickest: 'Priority + Quick Wins',
      smart: 'Smart ROI Score',
      longest: 'Priority + Longest First',
    };
    triggerToast(`Sorting: ${labels[next]}`);
  };

  // Computed midpoint opponent for Step 4 1-on-1 Quick Compare mode
  const compareOpponentIndex = Math.floor((compareBounds.low + compareBounds.high) / 2);
  const compareOpponentTask =
    !compareBounds.done && currentTierPeers[compareOpponentIndex]
      ? currentTierPeers[compareOpponentIndex]
      : null;

  const effectivePreviewDuration = customMinutes
    ? parseInt(customMinutes, 10) || durationInput
    : durationInput;

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 sm:bg-slate-100 sm:dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex justify-center transition-colors duration-300 font-sans">
        {/* Phone App Shell Container */}
        <div className="w-full max-w-md min-h-screen bg-slate-50 dark:bg-slate-900 sm:shadow-2xl sm:border-x border-slate-200/80 dark:border-slate-800 flex flex-col relative pb-28">
          
          {/* Top App Header (extends seamlessly into iPhone status bar safe area) */}
          <header
            style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 1.25rem)' }}
            className="px-5 pb-3 flex items-center justify-between sticky top-0 z-20 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/25">
                <ListTodo className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
                  FocusRank
                </h1>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  Smart Priority &amp; Time Planner
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {!isStandaloneMode && (
                <button
                  onClick={() => setInstallModalOpen(true)}
                  aria-label="Put app on phone"
                  title="Put app on your phone"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-xs font-bold transition-colors"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Get on Phone</span>
                </button>
              )}
              {tasks.length > 0 && (
                <button
                  onClick={() => setConfirmClearModal(true)}
                  aria-label="Clear all tasks"
                  title="Clear all tasks"
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200/80 dark:border-slate-700/80 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setDarkMode(!darkMode)}
                aria-label="Toggle theme"
                className="p-2 rounded-xl bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </header>

          {/* Time Needed Dashboard & Filter Bar */}
          <section className="px-5 pt-2 pb-4 space-y-3.5">
            {/* Hero Time Remaining Card */}
            <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 p-5 text-white shadow-xl shadow-indigo-600/20 relative overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-100/90">
                    Total Time Needed
                  </span>
                  <div className="text-3xl font-extrabold tracking-tight mt-0.5">
                    {formatDuration(stats.remainingMinutes)}
                  </div>
                  <p className="text-xs text-indigo-100/90 mt-1">
                    {stats.activeCount === 0
                      ? 'All caught up for today!'
                      : `${stats.activeCount} active ${stats.activeCount === 1 ? 'task' : 'tasks'} remaining`}
                  </p>
                </div>

                {estimatedFinishTime && (
                  <div className="px-3 py-2 rounded-2xl bg-white/15 backdrop-blur-xs text-right shrink-0 border border-white/15">
                    <div className="text-[10px] uppercase font-bold tracking-wider text-indigo-100">
                      Est. Finish
                    </div>
                    <div className="text-sm font-extrabold mt-0.5 flex items-center justify-end gap-1">
                      <Clock className="w-3.5 h-3.5 text-indigo-200" />
                      {estimatedFinishTime}
                    </div>
                  </div>
                )}
              </div>

              {/* Cleared Time Progress Bar */}
              {stats.totalCount > 0 && (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-100 mb-1.5">
                    <span>
                      Cleared: {formatDuration(stats.completedMinutes)} ({stats.completedCount}/{stats.totalCount})
                    </span>
                    <span>{stats.timeProgressPercent}% time done</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-black/20 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                      style={{ width: `${stats.timeProgressPercent}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Filter Pills & Sort Mode Toggle */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { id: 'all', label: 'All Ranked' },
                  { id: 'high', label: 'High' },
                  { id: 'quick', label: '≤15m' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                      activeFilter === tab.id
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Sort Tie-breaker Toggle */}
              <button
                onClick={cycleSortMode}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 shrink-0 active:scale-95 transition-transform"
                title="Switch ranking view mode"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>
                  {sortMode === 'custom'
                    ? 'Custom Rank'
                    : sortMode === 'quickest'
                    ? 'Quick Wins'
                    : sortMode === 'smart'
                    ? 'Smart ROI'
                    : 'Longest First'}
                </span>
              </button>
            </div>
          </section>

          {/* Main Ranked Action Items List */}
          <main className="px-5 flex-1 space-y-3">
            {filteredActiveTasks.length === 0 ? (
              <div className="mt-4 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center mb-3">
                  <Trophy className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100">
                  {stats.activeCount === 0 ? 'Your action list is clear!' : 'No matching tasks'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto leading-relaxed">
                  {stats.activeCount === 0
                    ? 'Tap the + Add Action Item button below to get prompted for time, priority, and custom rank.'
                    : 'Try switching back to the "All Ranked" filter tab to view your remaining tasks.'}
                </p>
                {activeFilter !== 'all' && stats.activeCount > 0 && (
                  <button
                    onClick={() => setActiveFilter('all')}
                    className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                  >
                    Show All Tasks
                  </button>
                )}
              </div>
            ) : (
              filteredActiveTasks.map((task) => {
                const pConfig = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium;
                const PriorityIcon = pConfig.icon;
                const isTopRank = task.rank === 1;
                const canMoveUp = sortMode === 'custom' && task.tierPosition > 1;
                const canMoveDown = sortMode === 'custom' && task.tierPosition < task.tierTotal;

                return (
                  <div
                    key={task.id}
                    className={`group relative rounded-2xl bg-white dark:bg-slate-800/90 p-4 border transition-all duration-200 shadow-sm hover:shadow-md ${
                      isTopRank
                        ? 'border-indigo-300 dark:border-indigo-500/60 ring-1 ring-indigo-500/20'
                        : 'border-slate-200/80 dark:border-slate-700/80'
                    }`}
                  >
                    {/* Top Recommend Ribbon for #1 Ranked Task */}
                    {isTopRank && (
                      <div className="mb-2.5 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/80 px-2.5 py-0.5 rounded-full">
                          <Trophy className="w-3 h-3" /> #1 Top Priority Next Action
                        </span>
                      </div>
                    )}

                    <div className="flex items-start gap-3">
                      {/* Satisfying Complete Button */}
                      <button
                        onClick={() => toggleTaskComplete(task.id)}
                        aria-label={`Mark "${task.title}" complete`}
                        className="mt-0.5 text-slate-300 hover:text-emerald-500 dark:text-slate-600 dark:hover:text-emerald-400 active:scale-90 transition-all shrink-0"
                      >
                        <Circle className="w-6 h-6 stroke-[2.2]" />
                      </button>

                      {/* Task Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-[15px] text-slate-800 dark:text-slate-100 leading-snug break-words">
                            {task.title}
                          </p>

                          {/* Overall Rank Badge (#1, #2, #3...) */}
                          <span
                            className={`shrink-0 inline-flex items-center justify-center px-2.5 py-0.5 rounded-lg text-xs font-extrabold ${
                              isTopRank
                                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            #{task.rank}
                          </span>
                        </div>

                        {/* Metadata Badges: Priority (with tier rank) & Estimated Time */}
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {/* Priority Badge + Tier Sub-Rank */}
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${pConfig.bg} ${pConfig.color} ${pConfig.border}`}
                            >
                              <PriorityIcon className="w-3 h-3" />
                              {pConfig.shortLabel}
                              {task.tierTotal > 1 && (
                                <span className="opacity-75 font-bold ml-0.5">
                                  • {task.tierPosition}/{task.tierTotal}
                                </span>
                              )}
                            </span>

                            {/* Duration Badge */}
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-700/70 text-slate-700 dark:text-slate-300">
                              <Clock className="w-3 h-3 text-slate-400 dark:text-slate-400" />
                              {formatDuration(task.duration)}
                            </span>
                          </div>

                          {/* Within-Priority Reorder Nudges & Edit/Delete Actions */}
                          <div className="flex items-center gap-0.5">
                            {sortMode === 'custom' && task.tierTotal > 1 && (
                              <div className="flex items-center mr-1 bg-slate-100 dark:bg-slate-700/60 rounded-lg p-0.5">
                                <button
                                  onClick={() => nudgeTaskInTier(task.id, 'up')}
                                  disabled={!canMoveUp}
                                  title="Move up within priority"
                                  aria-label="Move up within priority"
                                  className={`p-1 rounded-md transition-colors ${
                                    canMoveUp
                                      ? 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-600 hover:text-indigo-600'
                                      : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                                  }`}
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => nudgeTaskInTier(task.id, 'down')}
                                  disabled={!canMoveDown}
                                  title="Move down within priority"
                                  aria-label="Move down within priority"
                                  className={`p-1 rounded-md transition-colors ${
                                    canMoveDown
                                      ? 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-600 hover:text-indigo-600'
                                      : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                                  }`}
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}

                            <button
                              onClick={() => openEditTaskWizard(task)}
                              aria-label="Edit & re-rank task"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => deleteTask(task.id)}
                              aria-label="Delete task"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Collapsible Completed Tasks Section */}
            {completedTasks.length > 0 && (
              <div className="pt-4">
                <div className="flex items-center justify-between px-1 mb-2">
                  <button
                    onClick={() => setShowCompleted(!showCompleted)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showCompleted ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                    Completed ({completedTasks.length}) • {formatDuration(stats.completedMinutes)}
                  </button>

                  <button
                    onClick={clearCompletedTasks}
                    className="text-xs font-medium text-rose-500 hover:text-rose-600 dark:text-rose-400"
                  >
                    Clear Done
                  </button>
                </div>

                {showCompleted && (
                  <div className="space-y-2">
                    {completedTasks.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-2xl bg-slate-100/80 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3 opacity-75"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            onClick={() => toggleTaskComplete(task.id)}
                            aria-label="Mark incomplete"
                            className="text-emerald-500 hover:text-emerald-600 shrink-0 active:scale-90 transition-transform"
                          >
                            <CheckCircle2 className="w-6 h-6" />
                          </button>
                          <div className="min-w-0">
                            <p className="text-sm font-medium line-through text-slate-500 dark:text-slate-400 truncate">
                              {task.title}
                            </p>
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">
                              {formatDuration(task.duration)} •{' '}
                              {PRIORITY_CONFIG[task.priority]?.shortLabel || 'Medium'}
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => deleteTask(task.id)}
                          aria-label="Delete completed task"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </main>

          {/* Floating Bottom Action Button Bar */}
          <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none flex justify-center">
            <div
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)' }}
              className="w-full max-w-md px-4 pt-4 bg-gradient-to-t from-slate-50 via-slate-50/90 to-transparent dark:from-slate-900 dark:via-slate-900/90"
            >
              <button
                onClick={openNewTaskWizard}
                className="pointer-events-auto w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-base shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
                Add Action Item
              </button>
            </div>
          </div>

          {/* Toast Feedback Pill */}
          {toastMessage && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
              <div className="px-4 py-2 rounded-full bg-slate-900/95 dark:bg-white/95 text-white dark:text-slate-900 text-xs font-semibold shadow-lg backdrop-blur-md flex items-center gap-2 animate-bounce">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 dark:text-indigo-600" />
                {toastMessage}
              </div>
            </div>
          )}

          {/* Confirm Clear All Modal */}
          {confirmClearModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
              <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Clear all tasks?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  This will remove all active and completed tasks from this device. This action cannot be undone.
                </p>
                <div className="mt-5 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setConfirmClearModal(false)}
                    className="flex-1 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={clearAllTasks}
                    className="flex-1 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm"
                  >
                    Clear All
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Guided 4-Step Prompt Bottom-Sheet Modal */}
          {isModalOpen && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
              <div
                style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.5rem)' }}
                className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border-t sm:border border-slate-200 dark:border-slate-800 animate-in slide-in-from-bottom duration-200"
              >
                {/* Modal Top Bar & Step Indicator */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {editingTaskId ? `Edit Action Item • Step ${step} of 4` : `Step ${step} of 4`}
                    </span>
                  </div>
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* 4-Step Progress Bars */}
                <div className="grid grid-cols-4 gap-2 mb-5">
                  {[1, 2, 3, 4].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        if (s < step) {
                          setFormError('');
                          setStep(s);
                        } else if (s > 1 && titleInput.trim()) {
                          setFormError('');
                          if (s === 4) {
                            handleSelectPriorityAndRank(priorityInput);
                          } else {
                            setStep(s);
                          }
                        }
                      }}
                      className={`h-1.5 rounded-full transition-all ${
                        s <= step
                          ? 'bg-indigo-600 dark:bg-indigo-500'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                  ))}
                </div>

                {/* STEP 1: Action Item Title */}
                {step === 1 && (
                  <div>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                      What is your action item?
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Write a clear, actionable task you want to accomplish.
                    </p>

                    <div className="mt-4">
                      <input
                        ref={titleInputRef}
                        type="text"
                        value={titleInput}
                        onChange={(e) => {
                          setTitleInput(e.target.value);
                          if (formError) setFormError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleNextStep();
                          }
                        }}
                        placeholder="e.g., Prepare client pitch deck..."
                        className="w-full px-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-base"
                      />
                    </div>
                  </div>
                )}

                {/* STEP 2: Prompt for How Long Task Will Take */}
                {step === 2 && (
                  <div>
                    <div className="mb-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 max-w-full truncate">
                      <span>Task:</span>
                      <strong className="truncate text-slate-900 dark:text-white">
                        {titleInput}
                      </strong>
                    </div>

                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                      How long will this take?
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Pick a quick time estimate or enter exact minutes.
                    </p>

                    {/* Quick Select Duration Chips */}
                    <div className="grid grid-cols-3 gap-2.5 mt-4">
                      {QUICK_DURATIONS.map((preset) => {
                        const isSelected =
                          !customMinutes && durationInput === preset.minutes;
                        return (
                          <button
                            key={preset.minutes}
                            type="button"
                            onClick={() => {
                              setDurationInput(preset.minutes);
                              setCustomMinutes('');
                              setFormError('');
                            }}
                            className={`py-3 px-4 rounded-2xl font-bold text-sm border transition-all active:scale-95 ${
                              isSelected
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-500/25'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom Minutes Input */}
                    <div className="mt-4">
                      <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                        Or custom duration (in minutes):
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="1"
                          max="1440"
                          value={customMinutes}
                          onChange={(e) => {
                            setCustomMinutes(e.target.value);
                            if (e.target.value) {
                              setDurationInput(parseInt(e.target.value, 10) || 15);
                            }
                            setFormError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleNextStep();
                            }
                          }}
                          placeholder="e.g., 25"
                          className="w-full px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                          mins
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 3: Prompt for Task Priority */}
                {step === 3 && (
                  <div>
                    <div className="mb-3 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-[70%] truncate">
                        {titleInput}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-xs font-bold text-indigo-600 dark:text-indigo-300">
                        <Clock className="w-3 h-3" />
                        {formatDuration(effectivePreviewDuration)}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                      Select a priority level
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Choose a tier—next you&apos;ll rank it against items in that priority.
                    </p>

                    <div className="space-y-2.5 mt-4">
                      {['high', 'medium', 'low'].map((pKey) => {
                        const cfg = PRIORITY_CONFIG[pKey];
                        const Icon = cfg.icon;
                        const isSelected = priorityInput === pKey;
                        const countInTier = tierCounts[pKey] || 0;

                        return (
                          <button
                            key={pKey}
                            type="button"
                            onClick={() => handleSelectPriorityAndRank(pKey)}
                            className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition-all active:scale-[0.99] ${
                              isSelected
                                ? `${cfg.bg} ${cfg.activeRing}`
                                : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cfg.bg} ${cfg.color} border ${cfg.border}`}
                              >
                                <Icon className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                                    {cfg.label}
                                  </span>
                                  <span
                                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.color} border ${cfg.border}`}
                                  >
                                    {countInTier} active
                                  </span>
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                  {cfg.description}
                                </div>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* STEP 4: Rank Within Selected Priority Level */}
                {step === 4 && (() => {
                  const pCfg = PRIORITY_CONFIG[priorityInput];
                  const PIcon = pCfg.icon;
                  const peers = currentTierPeers;
                  const clampedIdx = Math.max(0, Math.min(insertIndex, peers.length));

                  const combinedList = [...peers];
                  combinedList.splice(clampedIdx, 0, {
                    id: '__NEW_PREVIEW__',
                    title: titleInput.trim(),
                    duration: effectivePreviewDuration,
                    isNewPreview: true,
                  });

                  return (
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${pCfg.bg} ${pCfg.color} ${pCfg.border}`}
                        >
                          <PIcon className="w-3.5 h-3.5" />
                          {pCfg.label} Tier
                        </span>

                        {peers.length > 0 && (
                          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
                            <button
                              type="button"
                              onClick={() => setRankSubMode('visual')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                                rankSubMode === 'visual'
                                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              <ListOrdered className="w-3 h-3" />
                              List Order
                            </button>
                            <button
                              type="button"
                              onClick={startQuickCompare}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                                rankSubMode === 'compare'
                                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              <Swords className="w-3 h-3" />
                              1-on-1 Compare
                            </button>
                          </div>
                        )}
                      </div>

                      {peers.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-5 text-center">
                          <div
                            className={`w-11 h-11 rounded-2xl mx-auto flex items-center justify-center mb-2.5 ${pCfg.bg} ${pCfg.color} border ${pCfg.border}`}
                          >
                            <Trophy className="w-5 h-5" />
                          </div>
                          <h4 className="font-bold text-base text-slate-900 dark:text-white">
                            #1 in {pCfg.label}!
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            There are currently no other active tasks in {pCfg.shortLabel} priority, so{' '}
                            <strong className="text-slate-700 dark:text-slate-200">
                              &ldquo;{titleInput.trim()}&rdquo;
                            </strong>{' '}
                            will lead this tier.
                          </p>
                        </div>
                      ) : rankSubMode === 'compare' && !compareBounds.done && compareOpponentTask ? (
                        <div>
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                            Which task takes precedence?
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Tap the more important {pCfg.shortLabel.toLowerCase()}-priority item to pinpoint your rank.
                          </p>

                          <div className="mt-4 space-y-2.5">
                            <button
                              type="button"
                              onClick={() => handleCompareChoice('new')}
                              className="w-full p-4 rounded-2xl border-2 border-indigo-500/80 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/50 text-left transition-all active:scale-[0.98]"
                            >
                              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                                <span>New Task</span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {formatDuration(effectivePreviewDuration)}
                                </span>
                              </div>
                              <div className="font-bold text-sm text-slate-900 dark:text-white">
                                {titleInput.trim()}
                              </div>
                            </button>

                            <div className="flex items-center justify-center">
                              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                                VS
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleCompareChoice('existing')}
                              className="w-full p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 text-left transition-all active:scale-[0.98]"
                            >
                              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                                <span>
                                  Current #{compareOpponentIndex + 1} in {pCfg.shortLabel}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {formatDuration(compareOpponentTask.duration)}
                                </span>
                              </div>
                              <div className="font-bold text-sm text-slate-800 dark:text-slate-100">
                                {compareOpponentTask.title}
                              </div>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                                Rank within {pCfg.shortLabel} Priority
                              </h3>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {rankSubMode === 'compare' && compareBounds.done
                                  ? `Matched at #${clampedIdx + 1}! Fine-tune below or save.`
                                  : 'Tap any row or use arrows to position your task.'}
                              </p>
                            </div>
                          </div>

                          <div className="mt-3.5 space-y-2 max-h-60 overflow-y-auto pr-1">
                            {combinedList.map((item, idx) => {
                              if (item.isNewPreview) {
                                return (
                                  <div
                                    key="__NEW_PREVIEW__"
                                    className="rounded-2xl p-3.5 bg-indigo-600 text-white shadow-md shadow-indigo-600/25 flex items-center justify-between gap-2 transition-all"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center text-xs font-extrabold shrink-0">
                                        #{idx + 1}
                                      </span>
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-[10px] font-extrabold uppercase tracking-wider bg-white/20 px-1.5 py-0.5 rounded">
                                            {editingTaskId ? 'Moving' : 'New'}
                                          </span>
                                          <span className="text-[11px] text-indigo-100 font-medium">
                                            {formatDuration(item.duration)}
                                          </span>
                                        </div>
                                        <p className="font-bold text-sm truncate mt-0.5">
                                          {item.title}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        disabled={clampedIdx === 0}
                                        onClick={() => setInsertIndex(Math.max(0, clampedIdx - 1))}
                                        aria-label="Move higher in priority"
                                        className={`p-1.5 rounded-xl bg-white/15 hover:bg-white/25 transition-colors ${
                                          clampedIdx === 0 ? 'opacity-35 cursor-not-allowed' : ''
                                        }`}
                                      >
                                        <ChevronUp className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={clampedIdx === peers.length}
                                        onClick={() =>
                                          setInsertIndex(Math.min(peers.length, clampedIdx + 1))
                                        }
                                        aria-label="Move lower in priority"
                                        className={`p-1.5 rounded-xl bg-white/15 hover:bg-white/25 transition-colors ${
                                          clampedIdx === peers.length
                                            ? 'opacity-35 cursor-not-allowed'
                                            : ''
                                        }`}
                                      >
                                        <ChevronDown className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              }

                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => setInsertIndex(idx)}
                                  className="w-full rounded-2xl p-3 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 hover:border-indigo-400 dark:hover:border-indigo-500 flex items-center justify-between gap-2 text-left transition-all"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="w-6 h-6 rounded-lg bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center text-xs font-bold shrink-0">
                                      #{idx + 1}
                                    </span>
                                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                                      {item.title}
                                    </span>
                                  </div>
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 dark:text-slate-400 shrink-0">
                                    <Clock className="w-3 h-3" />
                                    {formatDuration(item.duration)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Validation Error Message */}
                {formError && (
                  <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Wizard Navigation Footer Buttons */}
                <div className="mt-6 flex items-center justify-between gap-3">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFormError('');
                        setStep(step - 1);
                      }}
                      className="px-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-sm flex items-center gap-1 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Back
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="px-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold text-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      Cancel
                    </button>
                  )}

                  {step < 4 ? (
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="flex-1 py-3.5 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/25 active:scale-[0.98] transition-all"
                    >
                      {step === 3 ? 'Next: Rank in Tier' : 'Continue'}
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSaveTask}
                      className="flex-1 py-3.5 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/25 active:scale-[0.98] transition-all"
                    >
                      <Check className="w-4 h-4 stroke-[2.5]" />
                      {editingTaskId ? 'Save Changes' : 'Save at This Rank'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Put App on Your Phone (Home Screen / PWA Install Guide Modal) */}
          {installModalOpen && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
              <div
                style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.5rem)' }}
                className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border-t sm:border border-slate-200 dark:border-slate-800"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/25">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                        Put FocusRank on Your Phone
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Install it as a full-screen home screen app
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setInstallModalOpen(false)}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* One-Tap Native Install Button (Android / Chrome when available) */}
                {deferredInstallPrompt && (
                  <button
                    type="button"
                    onClick={handleNativeInstall}
                    className="w-full mb-4 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold text-sm shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                  >
                    <Download className="w-4 h-4" />
                    Install FocusRank App Now
                  </button>
                )}

                <div className="space-y-3">
                  {/* Step 0: Opening outside preview frame */}
                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                      First: Open on Your Phone Browser
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Open this link directly in <strong>Safari</strong> (iPhone) or{' '}
                      <strong>Chrome</strong> (Android), or host this single file free on{' '}
                      <strong>Vercel</strong>, <strong>Netlify</strong>, or <strong>GitHub Pages</strong>{' '}
                      so your tasks stay saved permanently on your device.
                    </p>
                  </div>

                  {/* iPhone / iPad Instructions */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        iPhone / iPad (Safari)
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                        iOS
                      </span>
                    </div>
                    <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                          1
                        </span>
                        <span>
                          Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-indigo-600 dark:text-indigo-400" />{' '}
                          <strong>Share</strong> button at the bottom of Safari.
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                          2
                        </span>
                        <span>
                          Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                          3
                        </span>
                        <span>
                          Tap <strong>Add</strong>—FocusRank will launch full-screen like a native app!
                        </span>
                      </li>
                    </ol>
                  </div>

                  {/* Android Instructions */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        Android (Chrome)
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                        Android
                      </span>
                    </div>
                    <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                          1
                        </span>
                        <span>
                          Tap the <MoreVertical className="w-3.5 h-3.5 inline mx-0.5 text-emerald-600 dark:text-emerald-400" />{' '}
                          <strong>three-dots menu</strong> in the top-right of Chrome.
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                          2
                        </span>
                        <span>
                          Tap <strong>&ldquo;Add to Home screen&rdquo;</strong> or{' '}
                          <strong>&ldquo;Install app&rdquo;</strong>.
                        </span>
                      </li>
                    </ol>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setInstallModalOpen(false)}
                  className="mt-5 w-full py-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-sm"
                >
                  Got It
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
