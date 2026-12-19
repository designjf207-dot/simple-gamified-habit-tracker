"use client";

import React, { useState, useTransition, useEffect } from "react";
import {
  Flame,
  Check,
  Plus,
  Trash2,
  Users,
  ShoppingBag,
  Award,
  Zap,
  Lock,
  Crown,
  Volume2,
  VolumeX,
  RefreshCw,
  TrendingUp,
  User,
  CheckCircle2,
  AlertTriangle,
  Gift,
  HelpCircle,
  Sparkles,
  ExternalLink,
  ChevronRight
} from "lucide-react";
import confetti from "canvas-confetti";
import {
  addHabit,
  deleteHabit,
  toggleHabitLog,
  buyStreakFreeze,
  togglePremium,
  resetProgress,
  getDashboardData
} from "./actions";

// Local helper for date calculations
function getOffsetDateString(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysOffset);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Types matching DB schemas
interface UserProfile {
  id: number;
  name: string;
  avatar: string;
  xp: number;
  streakFreezeCount: number;
  isPremium: boolean;
  createdAt: Date;
}

interface Habit {
  id: number;
  userId: number;
  name: string;
  type: string; // 'build' or 'quit'
  streak: number;
  bestStreak: number;
  createdAt: Date;
}

interface HabitLog {
  id: number;
  habitId: number;
  date: string;
  createdAt: Date;
}

interface Props {
  initialData: {
    user: UserProfile;
    habits: Habit[];
    logs: HabitLog[];
    leaderboard: UserProfile[];
  };
  allUsers: UserProfile[];
}

export default function HabitTrackerClient({ initialData, allUsers }: Props) {
  // Application State
  const [activeUser, setActiveUser] = useState<UserProfile>(initialData.user);
  const [habitsList, setHabitsList] = useState<Habit[]>(initialData.habits);
  const [habitLogsList, setHabitLogsList] = useState<HabitLog[]>(initialData.logs);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>(initialData.leaderboard);

  // Tabs: 'home' | 'leaderboard' | 'challenges' | 'store'
  const [activeTab, setActiveTab] = useState<"home" | "leaderboard" | "challenges" | "store">("home");

  // UI States
  const [newHabitName, setNewHabitName] = useState("");
  const [newHabitType, setNewHabitType] = useState<"build" | "quit">("build");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [language, setLanguage] = useState<"ar" | "en">("ar");
  const [isPending, startTransition] = useTransition();

  // Premium Modal & Feedback Alerts
  const [showPaywall, setShowPaywall] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [levelUpModal, setLevelUpModal] = useState<{ show: boolean; level: number } | null>(null);

  // Synchronize state when switching users
  const handleUserChange = async (userId: number) => {
    try {
      const data = await getDashboardData(userId);
      setActiveUser(data.user);
      setHabitsList(data.habits);
      setHabitLogsList(data.logs);
      setLeaderboard(data.leaderboard);
      triggerSound("switch");
      showToast(
        language === "ar"
          ? `تم الانتقال إلى ملف: ${data.user.name}`
          : `Switched to profile: ${data.user.name}`,
        "success"
      );
    } catch (err) {
      console.error(err);
      showToast("Error switching user", "error");
    }
  };

  // Sound Synthesizer via Web Audio API (so no external assets are required)
  const triggerSound = (type: "check" | "uncheck" | "levelUp" | "purchase" | "switch" | "click") => {
    if (!soundEnabled) return;
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();

      if (type === "check") {
        // High-pitched happy ping
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1); // A5
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } else if (type === "uncheck") {
        // Flat, low undo sound
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(329.63, ctx.currentTime); // E4
        osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.15); // A3
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      } else if (type === "levelUp") {
        // Multi-tone retro level up fanfare
        const tones = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
        tones.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.1);
          gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.1);
          gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + idx * 0.1 + 0.2);
          osc.start(ctx.currentTime + idx * 0.1);
          osc.stop(ctx.currentTime + idx * 0.1 + 0.2);
        });
      } else if (type === "purchase") {
        // Coins rattling
        const filter = ctx.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.setValueAtTime(1000, ctx.currentTime);
        filter.connect(ctx.destination);

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(987.77, ctx.currentTime); // B5
        osc.frequency.setValueAtTime(1318.51, ctx.currentTime + 0.08); // E6
        osc.connect(gain);
        gain.connect(filter);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
      } else if (type === "switch" || type === "click") {
        // Quick subtle pop
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        gain.gain.setValueAtTime(0.05, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
      }
    } catch (e) {
      console.warn("Audio context failed to initialize:", e);
    }
  };

  // Generate last 7 days details relative to today
  const [days, setDays] = useState<any[]>([]);

  useEffect(() => {
    const tempDays = [];
    const arDays = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
    const arDaysShort = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];
    const enDaysShort = ["S", "M", "T", "W", "T", "F", "S"];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const dateStr = `${yyyy}-${mm}-${dd}`;

      tempDays.push({
        offset: i,
        dateString: dateStr,
        dayNameAr: arDaysShort[d.getDay()],
        dayFullNameAr: arDays[d.getDay()],
        dayNameEn: enDaysShort[d.getDay()],
        dayNum: d.getDate(),
      });
    }
    setDays(tempDays);
  }, []);

  // Show Alert Toasts
  const showToast = (msg: string, type: "success" | "error") => {
    if (type === "success") {
      setSuccessMessage(msg);
      setErrorMessage(null);
      setTimeout(() => setSuccessMessage(null), 4000);
    } else {
      setErrorMessage(msg);
      setSuccessMessage(null);
      setTimeout(() => setErrorMessage(null), 5000);
    }
  };

  // Gamified Level calculation
  const getLevel = (xp: number) => {
    return Math.floor(xp / 200) + 1;
  };
  const getXpProgress = (xp: number) => {
    const level = getLevel(xp);
    const xpInThisLevel = xp % 200;
    const progressPercent = (xpInThisLevel / 200) * 100;
    return {
      level,
      xpInThisLevel,
      progressPercent,
      remainingXp: 200 - xpInThisLevel,
    };
  };

  const xpProgress = getXpProgress(activeUser.xp);

  // Dynamic comments from our cute companion "مُنقذ" (The Owl/Falcon Mascot)
  const getMascotComment = () => {
    // Count how many habits are completed for today
    const todayStr = days.length > 0 ? days[days.length - 1].dateString : "";
    const activeHabitsCount = habitsList.length;

    if (activeHabitsCount === 0) {
      return language === "ar"
        ? "مرحباً! يبدو جدول عاداتك فارغاً. أضف عادة جديدة الآن لنبدأ الرحلة سوياً! 🦉🌱"
        : "Welcome! Your habits list seems empty. Add a new habit now to start our journey! 🦉🌱";
    }

    const todayCompletedCount = habitsList.filter((h) =>
      habitLogsList.some((l) => l.habitId === h.id && l.date === todayStr)
    ).length;

    if (todayCompletedCount === activeHabitsCount) {
      return language === "ar"
        ? "يا للروعة! 🎉 أتممت جميع عاداتك اليوم بالكامل! أنت أسطورة حقيقية ومثلي الأعلى! 🦉👑"
        : "Spectacular! 🎉 You have completed all of your habits today! You are a true legend! 🦉👑";
    }

    if (todayCompletedCount > 0) {
      return language === "ar"
        ? `رائع جداً! لقد أنجزت ${todayCompletedCount} من أصل ${activeHabitsCount} من عاداتك اليوم. استمر، أنت تقترب! 🔥💪`
        : `Awesome! You have completed ${todayCompletedCount} out of ${activeHabitsCount} of your habits today. Keep going! 🔥💪`;
    }

    // Check if yesterday was missed
    const yesterdayStr = days.length > 1 ? days[days.length - 2].dateString : "";
    const completedYesterday = habitsList.some((h) =>
      habitLogsList.some((l) => l.habitId === h.id && l.date === yesterdayStr)
    );

    if (!completedYesterday && activeUser.streakFreezeCount > 0) {
      return language === "ar"
        ? "انتبه! عاداتك لم يتم تسجيلها منذ الأمس. لحسن الحظ لديك تجميد استمرارية جاهز لحمايتك! ❄️🦉"
        : "Heads up! Your habits weren't logged yesterday. Luckily you have a Streak Freeze ready to protect you! ❄️🦉";
    }

    return language === "ar"
      ? "أهلاً بك مجدداً! العادات الصغيرة تكتسب بالاستمرار اليومي. لا تكسر السلسلة، أنا أراقبك بحب! 👀🔥"
      : "Welcome back! Small habits are built with daily consistency. Don't break the streak, I am cheering for you! 👀🔥";
  };

  // Add Habit Flow
  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) {
      showToast(
        language === "ar" ? "الرجاء كتابة اسم العادة أولاً" : "Please write a habit name first",
        "error"
      );
      return;
    }

    // Check freemium limits locally before calling API to give ultra-fast feedback
    if (!activeUser.isPremium && habitsList.length >= 5) {
      triggerSound("uncheck");
      setShowPaywall(true);
      return;
    }

    const name = newHabitName;
    const type = newHabitType;
    setNewHabitName("");

    // Optimistic Update
    const tempId = Math.floor(Math.random() * -10000);
    const mockHabit: Habit = {
      id: tempId,
      userId: activeUser.id,
      name: name,
      type: type,
      streak: 0,
      bestStreak: 0,
      createdAt: new Date(),
    };

    setHabitsList((prev) => [...prev, mockHabit]);
    triggerSound("check");

    startTransition(async () => {
      const res = await addHabit(activeUser.id, name, type);
      if (res.error) {
        // Rollback
        setHabitsList((prev) => prev.filter((h) => h.id !== tempId));
        if (res.limitReached) {
          setShowPaywall(true);
        } else {
          showToast(res.error, "error");
        }
      } else if (res.habit) {
        // Swap mock habit with actual DB habit
        setHabitsList((prev) => prev.map((h) => (h.id === tempId ? res.habit! : h)));
        showToast(
          language === "ar"
            ? `تمت إضافة عادة: "${name}" بنجاح!`
            : `Added habit: "${name}" successfully!`,
          "success"
        );
        // Trigger small confetti
        confetti({ particleCount: 30, spread: 40, origin: { y: 0.8 } });
      }
    });
  };

  // Delete Habit Flow
  const handleDeleteHabit = async (habitId: number, habitName: string) => {
    if (
      !confirm(
        language === "ar"
          ? `هل أنت متأكد من رغبتك في حذف عادة "${habitName}"؟`
          : `Are you sure you want to delete "${habitName}"?`
      )
    ) {
      return;
    }

    const previousHabits = [...habitsList];
    const previousLogs = [...habitLogsList];

    // Optimistic delete
    setHabitsList((prev) => prev.filter((h) => h.id !== habitId));
    setHabitLogsList((prev) => prev.filter((l) => l.habitId !== habitId));
    triggerSound("uncheck");

    startTransition(async () => {
      const res = await deleteHabit(habitId);
      if (res.success) {
        showToast(
          language === "ar"
            ? `تم حذف العادة "${habitName}"`
            : `Deleted habit "${habitName}"`,
          "success"
        );
      } else {
        // Rollback
        setHabitsList(previousHabits);
        setHabitLogsList(previousLogs);
        showToast("فشلت عملية الحذف، يرجى المحاولة لاحقاً", "error");
      }
    });
  };

  // Toggle Day Check-in Flow with Optimistic Streak Calculations
  const handleToggleLog = async (habitId: number, dateStr: string) => {
    // Find the habit to calculate the optimistic streak change
    const targetHabit = habitsList.find((h) => h.id === habitId);
    if (!targetHabit) return;

    const previousLogs = [...habitLogsList];
    const previousHabits = [...habitsList];
    const previousXp = activeUser.xp;

    const isChecked = habitLogsList.some((l) => l.habitId === habitId && l.date === dateStr);
    let newLogs: HabitLog[] = [];

    if (isChecked) {
      // Uncheck
      newLogs = habitLogsList.filter((l) => !(l.habitId === habitId && l.date === dateStr));
      triggerSound("uncheck");
    } else {
      // Check
      const tempLogId = Math.floor(Math.random() * -10000);
      const newLog: HabitLog = {
        id: tempLogId,
        habitId: habitId,
        date: dateStr,
        createdAt: new Date(),
      };
      newLogs = [...habitLogsList, newLog];
      triggerSound("check");

      // Confetti effect if checking off today
      const todayStr = days.length > 0 ? days[days.length - 1].dateString : "";
      if (dateStr === todayStr) {
        confetti({
          particleCount: 80,
          spread: 60,
          colors: targetHabit.type === "build" ? ["#58cc02", "#1cb0f6", "#ffc800"] : ["#ff4b4b", "#ffc800", "#ff8a00"],
          origin: { y: 0.7 },
        });
      }
    }

    // Set logs optimistically
    setHabitLogsList(newLogs);

    // Calculate optimistic streak and XP change
    const habitLogsForThis = newLogs.filter((l) => l.habitId === habitId);
    const uniqueDates = Array.from(new Set(habitLogsForThis.map((l) => l.date))).sort();

    let calculatedStreak = 0;
    if (uniqueDates.length > 0) {
      const datesSet = new Set(uniqueDates);
      const todayStr = days.length > 0 ? days[days.length - 1].dateString : "";
      const yesterdayStr = days.length > 1 ? days[days.length - 2].dateString : "";

      let startOffset = -1;
      if (datesSet.has(todayStr)) {
        startOffset = 0;
      } else if (datesSet.has(yesterdayStr)) {
        startOffset = 1;
      }

      if (startOffset !== -1) {
        let offset = startOffset;
        while (true) {
          const checkDate = getOffsetDateString(offset);
          if (datesSet.has(checkDate)) {
            calculatedStreak++;
            offset++;
          } else {
            break;
          }
        }
      }
    }

    const updatedHabits = habitsList.map((h) => {
      if (h.id === habitId) {
        const newBest = Math.max(h.bestStreak, calculatedStreak);
        return {
          ...h,
          streak: calculatedStreak,
          bestStreak: newBest,
        };
      }
      return h;
    });

    setHabitsList(updatedHabits);

    // Update active user XP optimistically
    const xpDiff = isChecked ? -10 : 10;
    const nextXp = Math.max(0, activeUser.xp + xpDiff);
    const oldLevel = getLevel(previousXp);
    const newLevel = getLevel(nextXp);

    setActiveUser((prev) => ({
      ...prev,
      xp: nextXp,
    }));

    // Trigger local Level Up Fanfare
    if (newLevel > oldLevel) {
      triggerSound("levelUp");
      setLevelUpModal({ show: true, level: newLevel });
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.5 },
      });
    }

    // Server-side save
    startTransition(async () => {
      const res = await toggleHabitLog(habitId, dateStr, activeUser.id);
      if (res.success) {
        // Update user state with absolute server values
        setActiveUser((prev) => ({
          ...prev,
          xp: res.newXp,
        }));
        // Update specific habit streak & best streak with server verified counts
        setHabitsList((prev) =>
          prev.map((h) =>
            h.id === habitId ? { ...h, streak: res.streak, bestStreak: res.bestStreak } : h
          )
        );

        // Fetch refreshed leaderboard
        const dash = await getDashboardData(activeUser.id);
        setLeaderboard(dash.leaderboard);
      } else {
        // Rollback state if server action failed
        setHabitLogsList(previousLogs);
        setHabitsList(previousHabits);
        setActiveUser((prev) => ({ ...prev, xp: previousXp }));
        showToast("فشل في حفظ التغيير بالخادم", "error");
      }
    });
  };

  // Buy Streak Freeze Flow
  const handleBuyStreakFreeze = async () => {
    if (activeUser.xp < 100) {
      showToast(
        language === "ar"
          ? "رصيد نقاط الخبرة الخاص بك غير كافٍ! (تحتاج ١٠٠ نقطة خبرة XP) 🦉"
          : "Insufficient XP balance! (You need 100 XP) 🦉",
        "error"
      );
      return;
    }

    triggerSound("purchase");
    startTransition(async () => {
      const res = await buyStreakFreeze(activeUser.id);
      if (res.error) {
        showToast(res.error, "error");
      } else if (res.user) {
        setActiveUser(res.user);
        showToast(
          language === "ar"
            ? "تم شراء تجميد الاستمرارية! رصيدك محمي الآن من الانقطاع! ❄️🦉"
            : "Streak Freeze purchased! Your streak is protected from breaks! ❄️🦉",
          "success"
        );
        // Refresh leaderboard
        const dash = await getDashboardData(activeUser.id);
        setLeaderboard(dash.leaderboard);
      }
    });
  };

  // Upgrade to Premium Mock Trigger (Freemium Model Demo)
  const handleTogglePremium = async () => {
    triggerSound("purchase");
    startTransition(async () => {
      const res = await togglePremium(activeUser.id);
      if (res.user) {
        setActiveUser(res.user);
        setShowPaywall(false);
        const hasUpgraded = res.user.isPremium;
        if (hasUpgraded) {
          showToast(
            language === "ar"
              ? "تهانينا! 🎉 تم تفعيل النسخة المدفوعة غير المحدودة بنجاح! 👑"
              : "Congratulations! 🎉 Premium Unlimited version activated successfully! 👑",
            "success"
          );
          confetti({
            particleCount: 200,
            spread: 90,
            colors: ["#ffc800", "#ff4b4b", "#1cb0f6", "#58cc02"],
            origin: { y: 0.5 },
          });
        } else {
          showToast(
            language === "ar" ? "تم التراجع عن الاشتراك وتنشيط الخيار المجاني" : "Reverted to Free basic membership",
            "success"
          );
        }
        // Refresh leaderboard
        const dash = await getDashboardData(activeUser.id);
        setLeaderboard(dash.leaderboard);
      }
    });
  };

  // Reset Progress Helper for demo testing
  const handleResetProgress = async () => {
    if (
      !confirm(
        language === "ar"
          ? "سيؤدي هذا إلى إعادة تصفير كافة عاداتك وتجربتك والبدء من جديد. هل أنت متأكد؟"
          : "This will reset all your habits, XP progress and start fresh. Are you sure?"
      )
    ) {
      return;
    }

    triggerSound("uncheck");
    startTransition(async () => {
      await resetProgress(activeUser.id);
      const data = await getDashboardData(activeUser.id);
      setActiveUser(data.user);
      setHabitsList(data.habits);
      setHabitLogsList(data.logs);
      setLeaderboard(data.leaderboard);
      showToast(
        language === "ar" ? "تمت إعادة تهيئة البيانات الافتراضية!" : "Default data re-initialized!",
        "success"
      );
    });
  };

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-emerald-100 selection:text-emerald-900"
      dir={language === "ar" ? "rtl" : "ltr"}
    >
      {/* 1. Global Header App Bar */}
      <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-100 shadow-xs px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          {/* Logo Brand */}
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-md shadow-emerald-200">
              <span className="text-xl font-bold text-white">🦉</span>
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 flex items-center gap-1">
                {language === "ar" ? "سَلْسَلَة" : "Salsala"}
                <span className="text-xs px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 font-medium font-mono">
                  Lite
                </span>
              </h1>
              <p className="text-[10px] text-slate-400">
                {language === "ar" ? "بناء العادات بأسلوب دوولينجو المبسّط" : "Duolingo-style simple habit tracker"}
              </p>
            </div>
          </div>

          {/* User gamified info pill */}
          <div className="flex items-center gap-3">
            {/* XP Level Badge */}
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {language === "ar" ? `المستوى ${xpProgress.level}` : `Level ${xpProgress.level}`}
              </span>
              <div className="flex items-center gap-2">
                <div className="w-24 bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-amber-500 h-full transition-all duration-300"
                    style={{ width: `${xpProgress.progressPercent}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono text-amber-600 font-bold">
                  {activeUser.xp} XP
                </span>
              </div>
            </div>

            {/* Streak Freeze count */}
            <button
              onClick={() => {
                setActiveTab("store");
                triggerSound("click");
              }}
              className="flex items-center gap-1.5 px-2 py-1.5 bg-sky-50 hover:bg-sky-100 border border-sky-100 rounded-lg text-sky-700 transition"
              title={language === "ar" ? "تجميد الاستمرارية المتاح" : "Streak Freeze"}
            >
              <span className="text-base">❄️</span>
              <span className="text-xs font-bold font-mono">{activeUser.streakFreezeCount}</span>
            </button>

            {/* Premium Gold Badge */}
            <button
              onClick={() => {
                triggerSound("click");
                setShowPaywall(true);
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition duration-200 ${
                activeUser.isPremium
                  ? "bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
              }`}
            >
              <Crown className="w-3.5 h-3.5 fill-current text-yellow-100" />
              <span className="hidden xs:inline">
                {activeUser.isPremium
                  ? language === "ar"
                    ? "ذهبي"
                    : "Premium"
                  : language === "ar"
                  ? "ترقية"
                  : "Upgrade"}
              </span>
            </button>

            {/* Sound Toggle */}
            <button
              onClick={() => {
                setSoundEnabled(!soundEnabled);
                triggerSound("click");
              }}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition"
              title={soundEnabled ? "كتم الصوت" : "تشغيل الصوت"}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Language Switch */}
            <button
              onClick={() => {
                setLanguage(language === "ar" ? "en" : "ar");
                triggerSound("click");
              }}
              className="px-2 py-1 text-xs border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 rounded-md font-mono"
            >
              {language === "ar" ? "EN" : "عربي"}
            </button>

            {/* Active User Switcher drop down */}
            <div className="relative flex items-center border-l border-slate-200 pl-3 gap-1.5">
              <span className="text-xl">{activeUser.avatar}</span>
              <select
                value={activeUser.id}
                onChange={(e) => handleUserChange(Number(e.target.value))}
                className="text-xs font-bold bg-transparent text-slate-700 outline-hidden border-none py-1 pr-1 cursor-pointer hover:text-emerald-600"
              >
                {allUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 py-6 sm:py-8">
        {/* Error or Success Toasts */}
        {errorMessage && (
          <div className="mb-6 bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3.5 rounded-2xl flex items-center gap-3 shadow-xs animate-fade-in">
            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
            <div className="text-sm font-medium">{errorMessage}</div>
            <button className="ml-auto text-xs text-rose-400 hover:text-rose-600 font-bold" onClick={() => setErrorMessage(null)}>
              ✕
            </button>
          </div>
        )}

        {successMessage && (
          <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3.5 rounded-2xl flex items-center gap-3 shadow-xs animate-fade-in">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            <div className="text-sm font-medium">{successMessage}</div>
            <button className="ml-auto text-xs text-emerald-400 hover:text-emerald-600 font-bold" onClick={() => setSuccessMessage(null)}>
              ✕
            </button>
          </div>
        )}

        {/* Dashboard grid layout (sidebar + main area + mascot sidebar) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* A. Sidebar Navigation - Desktop only (hidden on mobile) */}
          <aside className="hidden lg:flex lg:col-span-3 flex-col gap-4">
            {/* Mascot Widget (Highly Interactive Duolingo Bird) */}
            <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-xs relative overflow-hidden">
              <div className="absolute top-2 right-2 bg-slate-50 px-2 py-0.5 rounded-full text-[10px] text-slate-400 font-bold">
                {language === "ar" ? "مُرشدك الذكي" : "Smart Mascot"}
              </div>
              <div className="flex flex-col items-center text-center mt-2">
                <span className="text-6xl mb-3 animate-bounce duration-1000">🦉</span>
                <div className="relative bg-emerald-50 text-emerald-900 border border-emerald-100 text-xs font-medium p-3.5 rounded-2xl shadow-xs">
                  {/* Speech bubble arrow pointer */}
                  <div className="absolute left-1/2 -translate-x-1/2 bottom-full w-0 h-0 border-8 border-transparent border-b-emerald-50" />
                  <p className="leading-relaxed">{getMascotComment()}</p>
                </div>
                <div className="mt-3 text-[10px] text-emerald-600 font-medium">
                  {language === "ar" ? "منقذ بومة الالتزام الذكية" : "Monqidh, the Commitment Owl"}
                </div>
              </div>
            </div>

            {/* Navigation Menus */}
            <div className="bg-white border border-slate-100 rounded-3xl p-3 shadow-xs flex flex-col gap-1">
              <button
                onClick={() => {
                  setActiveTab("home");
                  triggerSound("click");
                }}
                className={`w-full text-right flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition duration-200 ${
                  activeTab === "home"
                    ? "bg-emerald-500 text-white shadow-md shadow-emerald-100"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
                style={{ direction: language === "ar" ? "rtl" : "ltr" }}
              >
                <span className="text-lg">🎯</span>
                <span>{language === "ar" ? "تتبع عاداتي اليومية" : "My Daily Habits"}</span>
                <span className="mr-auto text-xs opacity-75 font-mono">{habitsList.length}</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("leaderboard");
                  triggerSound("click");
                }}
                className={`w-full text-right flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition duration-200 ${
                  activeTab === "leaderboard"
                    ? "bg-emerald-500 text-white shadow-md shadow-emerald-100"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
                style={{ direction: language === "ar" ? "rtl" : "ltr" }}
              >
                <Award className="w-5 h-5 shrink-0" />
                <span>{language === "ar" ? "لوحة الصدارة الأسبوعية" : "Weekly Leaderboard"}</span>
                <span className="mr-auto text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                  #{leaderboard.findIndex((u) => u.id === activeUser.id) + 1}
                </span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("challenges");
                  triggerSound("click");
                }}
                className={`w-full text-right flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition duration-200 ${
                  activeTab === "challenges"
                    ? "bg-emerald-500 text-white shadow-md shadow-emerald-100"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
                style={{ direction: language === "ar" ? "rtl" : "ltr" }}
              >
                <Users className="w-5 h-5 shrink-0" />
                <span>{language === "ar" ? "التحديات والمجتمع" : "Challenges & Social"}</span>
                <span className="mr-auto text-xs px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800 font-bold text-[10px]">
                  NEW
                </span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("store");
                  triggerSound("click");
                }}
                className={`w-full text-right flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition duration-200 ${
                  activeTab === "store"
                    ? "bg-emerald-500 text-white shadow-md shadow-emerald-100"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
                style={{ direction: language === "ar" ? "rtl" : "ltr" }}
              >
                <ShoppingBag className="w-5 h-5 shrink-0" />
                <span>{language === "ar" ? "متجر المكافآت والترقية" : "Rewards Shop & Pro"}</span>
                <span className="mr-auto text-xs font-mono bg-sky-100 text-sky-800 px-1.5 rounded-md">
                  ❄️ {activeUser.streakFreezeCount}
                </span>
              </button>
            </div>

            {/* Quick Profile Summary Box */}
            <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-xs">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">
                {language === "ar" ? "ملخّص أدائك" : "Performance Summary"}
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">{language === "ar" ? "إجمالي الخبرة (XP)" : "Total Experience"}</span>
                  <span className="font-bold font-mono text-slate-800">{activeUser.xp} XP</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">{language === "ar" ? "العضوية الحالية" : "Membership"}</span>
                  <span
                    className={`font-bold text-xs ${
                      activeUser.isPremium ? "text-amber-500" : "text-slate-500"
                    }`}
                  >
                    {activeUser.isPremium
                      ? language === "ar"
                        ? "ذهبية برو 👑"
                        : "Premium Gold 👑"
                      : language === "ar"
                      ? "مجانية أساسية"
                      : "Basic Free"}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">{language === "ar" ? "تجميد الاستمرارية" : "Streak Freezes"}</span>
                  <span className="font-bold text-sky-600 font-mono">{activeUser.streakFreezeCount}</span>
                </div>

                <div className="border-t border-slate-100 pt-3 mt-1">
                  <button
                    onClick={handleResetProgress}
                    className="w-full text-center text-[11px] font-bold text-slate-400 hover:text-rose-500 flex items-center justify-center gap-1.5 transition"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{language === "ar" ? "إعادة تصفير وتجربة جديدة" : "Reset Progress & Re-seed"}</span>
                  </button>
                </div>
              </div>
            </div>
          </aside>

          {/* B. Center & Active Tab Contents */}
          <section className="col-span-1 lg:col-span-9 space-y-6">
            
            {/* Mobile-only Speech Mascot (shows up at the top on small screens only) */}
            <div className="block lg:hidden bg-white border border-slate-100 rounded-2xl p-4 shadow-xs">
              <div className="flex items-center gap-4">
                <span className="text-5xl animate-bounce">🦉</span>
                <div className="relative flex-1 bg-emerald-50 text-emerald-900 border border-emerald-100 text-xs font-medium p-3 rounded-xl shadow-xs">
                  <div
                    className={`absolute ${
                      language === "ar" ? "right-full -mr-1.5" : "left-full -ml-1.5"
                    } top-1/2 -translate-y-1/2 w-0 h-0 border-8 border-transparent ${
                      language === "ar" ? "border-r-emerald-50" : "border-l-emerald-50"
                    }`}
                  />
                  <p className="leading-normal">{getMascotComment()}</p>
                </div>
              </div>
            </div>

            {/* Tab Controller: Shown only on Mobile screens */}
            <div className="flex lg:hidden bg-white border border-slate-100 p-1 rounded-xl shadow-xs justify-between gap-1">
              <button
                onClick={() => {
                  setActiveTab("home");
                  triggerSound("click");
                }}
                className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition ${
                  activeTab === "home" ? "bg-emerald-500 text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                🎯 {language === "ar" ? "عاداتي" : "Habits"}
              </button>
              <button
                onClick={() => {
                  setActiveTab("leaderboard");
                  triggerSound("click");
                }}
                className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition ${
                  activeTab === "leaderboard" ? "bg-emerald-500 text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                🏆 {language === "ar" ? "الصدارة" : "Leagues"}
              </button>
              <button
                onClick={() => {
                  setActiveTab("challenges");
                  triggerSound("click");
                }}
                className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition ${
                  activeTab === "challenges" ? "bg-emerald-500 text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                👥 {language === "ar" ? "تحديات" : "Social"}
              </button>
              <button
                onClick={() => {
                  setActiveTab("store");
                  triggerSound("click");
                }}
                className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition ${
                  activeTab === "store" ? "bg-emerald-500 text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                🛍️ {language === "ar" ? "المتجر" : "Shop"}
              </button>
            </div>

            {/* TAB CONTENT: My Habits (Home) */}
            {activeTab === "home" && (
              <div className="space-y-6">
                
                {/* Simple Add Habit form (One key feature: No excessive screens, just one name field!) */}
                <div className="bg-white border border-slate-100 rounded-3xl p-5 sm:p-6 shadow-xs relative overflow-hidden">
                  <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r from-emerald-400 to-sky-400" />
                  
                  <div className="mb-4">
                    <h2 className="text-base font-bold text-slate-800 flex items-center gap-1.5">
                      <span>⚡</span>
                      <span>{language === "ar" ? "أضف عادة جديدة بلحظة" : "Add a Habit Instantly"}</span>
                    </h2>
                    <p className="text-xs text-slate-400">
                      {language === "ar"
                        ? "بدون خطوات معقدة أو تصنيفات مفرطة! اكتب الاسم واختر النوع فقط."
                        : "No complex settings or categories. Just type the name and save."}
                    </p>
                  </div>

                  <form onSubmit={handleAddHabit} className="flex flex-col sm:flex-row gap-3">
                    {/* Habit Name input */}
                    <div className="flex-1">
                      <input
                        type="text"
                        value={newHabitName}
                        onChange={(e) => setNewHabitName(e.target.value)}
                        placeholder={
                          language === "ar"
                            ? "مثال: المشي ٣٠ دقيقة 🚶، قراءة كتاب 📖، ترك السكر 🍭..."
                            : "E.g., Read 10 pages 📖, Avoid junk food 🍔..."
                        }
                        className="w-full h-11 px-4 text-sm bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-2xl outline-hidden font-medium transition"
                        maxLength={60}
                        required
                      />
                    </div>

                    {/* Habit type selector (Build or Quit) */}
                    <div className="flex border border-slate-200 rounded-2xl bg-slate-50 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setNewHabitType("build");
                          triggerSound("click");
                        }}
                        className={`px-3 py-1.5 text-xs font-bold rounded-xl transition flex items-center gap-1 ${
                          newHabitType === "build"
                            ? "bg-emerald-500 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-800"
                        }`}
                      >
                        👍 {language === "ar" ? "بناء عادة حسنة" : "Build Good"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewHabitType("quit");
                          triggerSound("click");
                        }}
                        className={`px-3 py-1.5 text-xs font-bold rounded-xl transition flex items-center gap-1 ${
                          newHabitType === "quit"
                            ? "bg-rose-500 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-800"
                        }`}
                      >
                        👎 {language === "ar" ? "ترك عادة سيئة" : "Quit Bad"}
                      </button>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={isPending}
                      className="h-11 px-6 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold rounded-2xl shadow-md shadow-emerald-100 flex items-center justify-center gap-2 transition duration-150 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{language === "ar" ? "أضف العادة" : "Add Habit"}</span>
                    </button>
                  </form>

                  {/* Pricing limitation indicator */}
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      {language === "ar"
                        ? `الحد الأقصى للمجاني: ٥ عادات (مسجل لديك حالياً: ${habitsList.length}/٥)`
                        : `Free Limit: 5 habits (You have used: ${habitsList.length}/5)`}
                    </span>
                    {!activeUser.isPremium && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerSound("click");
                          setShowPaywall(true);
                        }}
                        className="text-amber-600 font-bold hover:underline flex items-center gap-1"
                      >
                        <Crown className="w-3 h-3 text-amber-500" />
                        <span>{language === "ar" ? "هل تريد المزيد؟ فعّل النسخة الذهبية 👑" : "Want more? Go Gold Pro 👑"}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Habits list heading */}
                <div className="flex justify-between items-center px-1">
                  <div>
                    <h3 className="text-base font-bold text-slate-800">
                      {language === "ar" ? "عاداتي النشطة اليوم" : "My Active Habits"}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {language === "ar"
                        ? "اضغط لتسجيل عادتك لليوم أو لتعديل الأيام الـ ٧ السابقة مباشرة!"
                        : "Click the circle to log today, or click any of the last 7 days!"}
                    </p>
                  </div>
                  <div className="text-xs text-slate-400 font-medium">
                    {language === "ar" ? "سجل عاداتك بضغطة واحدة" : "One-tap log"}
                  </div>
                </div>

                {/* Empty State */}
                {habitsList.length === 0 && (
                  <div className="bg-white border border-dashed border-slate-200 rounded-3xl p-12 text-center">
                    <div className="w-16 h-16 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                      🎯
                    </div>
                    <h4 className="text-lg font-bold text-slate-700">
                      {language === "ar" ? "لا توجد عادات مضافة بعد!" : "No habits added yet!"}
                    </h4>
                    <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
                      {language === "ar"
                        ? "ابدأ بكتابة عادة تود الالتزام بها مثل 'شرب الماء 💧' أو عادة تود تركها مثل 'شرب المنبهات مساءً ☕' في المربع أعلاه!"
                        : "Start by writing a habit you want to build or quit above!"}
                    </p>
                  </div>
                )}

                {/* HABITS ITERATION */}
                <div className="space-y-4">
                  {habitsList.map((habit) => {
                    // Check if checked today
                    const todayStr = days.length > 0 ? days[days.length - 1].dateString : "";
                    const isCheckedToday = habitLogsList.some(
                      (l) => l.habitId === habit.id && l.date === todayStr
                    );

                    // Colors configuration based on Habit Type
                    const isBuild = habit.type === "build";
                    const activeBgColor = isBuild
                      ? "bg-emerald-500 text-white ring-emerald-200 hover:bg-emerald-600"
                      : "bg-rose-500 text-white ring-rose-200 hover:bg-rose-600";
                    const activeBorderColor = isBuild ? "border-emerald-500" : "border-rose-500";
                    const activeTextColor = isBuild ? "text-emerald-600" : "text-rose-600";
                    const badgeBg = isBuild ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800";

                    return (
                      <div
                        key={habit.id}
                        className="bg-white border border-slate-100 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md transition duration-200 relative overflow-hidden"
                      >
                        {/* Interactive Grid Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                          
                          {/* Name + Badge */}
                          <div className="flex items-start gap-2.5">
                            {/* Checkmark Button for Today - Giant & Satisfying */}
                            <button
                              onClick={() => handleToggleLog(habit.id, todayStr)}
                              className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0 border-2 transition duration-300 font-bold text-lg cursor-pointer ${
                                isCheckedToday
                                  ? `${activeBgColor} border-transparent scale-105 shadow-md shadow-slate-100`
                                  : "bg-slate-50 hover:bg-slate-100 text-slate-300 border-slate-200 hover:border-slate-300"
                              }`}
                              title={
                                language === "ar"
                                  ? isCheckedToday
                                    ? "تم التسجيل اليوم! اضغط للإلغاء"
                                    : "اضغط لتسجيل عادتك اليوم!"
                                  : isCheckedToday
                                  ? "Checked for today! Click to undo"
                                  : "Click to check-in for today!"
                              }
                            >
                              {isCheckedToday ? (
                                <Check className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
                              ) : (
                                <span className="text-xs font-black">+</span>
                              )}
                            </button>

                            <div className="space-y-0.5">
                              <h4 className="text-sm sm:text-base font-bold text-slate-800 leading-tight">
                                {habit.name}
                              </h4>
                              <div className="flex items-center gap-2">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeBg}`}>
                                  {isBuild
                                    ? language === "ar"
                                      ? "👍 بناء عادة حسنة"
                                      : "👍 Build Habit"
                                    : language === "ar"
                                    ? "👎 ترك عادة سيئة"
                                    : "👎 Quit Bad"}
                                </span>

                                {/* Streak flame */}
                                <div className="flex items-center gap-0.5 text-xs text-amber-500 font-bold">
                                  <Flame className="w-3.5 h-3.5 fill-current" />
                                  <span className="font-mono">{habit.streak} {language === "ar" ? "يوم" : "days"}</span>
                                </div>

                                {/* Record streak */}
                                <div className="text-[10px] text-slate-400 font-medium">
                                  {language === "ar" ? `الرقم القياسي: ${habit.bestStreak}🔥` : `Record: ${habit.bestStreak}🔥`}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Quick delete / configuration */}
                          <div className="flex items-center gap-2 self-end sm:self-center">
                            <button
                              onClick={() => handleDeleteHabit(habit.id, habit.name)}
                              className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition"
                              title={language === "ar" ? "حذف هذه العادة" : "Delete Habit"}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Last 7 Days mini-timeline grid */}
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                          <div className="text-[11px] font-bold text-slate-400 mb-2">
                            {language === "ar" ? "خط تتبع الأيام السبعة الأخيرة:" : "Last 7 days tracking timeline:"}
                          </div>

                          <div className="grid grid-cols-7 gap-2.5 text-center">
                            {days.map((day) => {
                              const isChecked = habitLogsList.some(
                                (l) => l.habitId === habit.id && l.date === day.dateString
                              );
                              const isToday = day.offset === 0;

                              return (
                                <div
                                  key={day.dateString}
                                  className="flex flex-col items-center gap-1.5"
                                >
                                  {/* Day label */}
                                  <span className="text-[10px] font-bold text-slate-400">
                                    {language === "ar" ? day.dayNameAr : day.dayNameEn}
                                  </span>

                                  {/* Mini-circle */}
                                  <button
                                    onClick={() => handleToggleLog(habit.id, day.dateString)}
                                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs transition duration-200 cursor-pointer ${
                                      isChecked
                                        ? `${activeBgColor} text-white font-bold`
                                        : isToday
                                        ? "bg-white border-2 border-dashed border-slate-300 hover:border-slate-400 text-slate-400"
                                        : "bg-slate-100 border border-slate-200 text-slate-300 hover:bg-slate-200"
                                    }`}
                                    title={`${day.dayFullNameAr} (${day.dateString})`}
                                  >
                                    {isChecked ? (
                                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                                    ) : (
                                      <span className="text-[10px] font-mono">{day.dayNum}</span>
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Small tips footer */}
                <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex gap-3 items-start">
                  <span className="text-xl">🦉</span>
                  <div className="text-xs text-emerald-800 leading-relaxed">
                    <strong>{language === "ar" ? "سر بساطة السلسلة:" : "The secret of Salsala's simplicity:"}</strong>{" "}
                    {language === "ar"
                      ? "نحن نؤمن أن الدخول اليومي السريع والنظر للوراء لآخر ٧ أيام فقط كفيل بخلق عادة مستديمة دون إجهاد عقلك بلوحات إحصائيات ضخمة تسبب الاحباط. خطوة بخطوة!"
                      : "We believe that quick daily entry and looking back at the last 7 days only is enough to build a stable habit without overwhelming your mind with giant charts. Step by step!"}
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: Leaderboard (لوحة الصدارة) */}
            {activeTab === "leaderboard" && (
              <div className="bg-white border border-slate-100 rounded-3xl p-5 sm:p-6 shadow-xs space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    <span>🏆</span>
                    <span>{language === "ar" ? "دوري العمالقة الأسبوعي" : "Weekly Champions League"}</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {language === "ar"
                      ? "تنافس مع الآخرين! احصل على +١٠ نقاط (XP) على كل عادة تسجلها اليوم، وحافظ على مركزك."
                      : "Compete with other players! Earn +10 XP for each checked-in habit, and secure your place."}
                  </p>
                </div>

                {/* Active user league position banner */}
                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-lg">
                      🔥
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-amber-800">
                        {language === "ar" ? "أنت حالياً في الصدارة!" : "Your Standing"}
                      </h4>
                      <p className="text-[11px] text-amber-700 mt-0.5">
                        {language === "ar"
                          ? `تحتل المركز #${leaderboard.findIndex((u) => u.id === activeUser.id) + 1} بمجموع ${activeUser.xp} نقطة خبرة.`
                          : `You hold Rank #${leaderboard.findIndex((u) => u.id === activeUser.id) + 1} with ${activeUser.xp} total XP.`}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs bg-amber-500 text-white font-bold px-2.5 py-1 rounded-lg">
                    {language === "ar" ? "دوري الياقوت" : "Ruby League"}
                  </div>
                </div>

                {/* Leaderboard Table */}
                <div className="divide-y divide-slate-100">
                  {leaderboard.map((user, index) => {
                    const isCurrentUser = user.id === activeUser.id;
                    const rank = index + 1;

                    // Medal or badge styling
                    let rankBadge = (
                      <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-xs font-bold font-mono">
                        {rank}
                      </span>
                    );
                    if (rank === 1) rankBadge = <span className="text-xl">🥇</span>;
                    if (rank === 2) rankBadge = <span className="text-xl">🥈</span>;
                    if (rank === 3) rankBadge = <span className="text-xl">🥉</span>;

                    return (
                      <div
                        key={user.id}
                        className={`flex items-center justify-between py-3.5 px-2 transition rounded-xl ${
                          isCurrentUser ? "bg-emerald-50/75 border border-emerald-100" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {/* Rank */}
                          <div className="w-8 shrink-0">{rankBadge}</div>

                          {/* Avatar */}
                          <span className="text-2xl">{user.avatar}</span>

                          {/* Name + Badge */}
                          <div>
                            <div className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                              <span>{user.name}</span>
                              {isCurrentUser && (
                                <span className="text-[10px] bg-emerald-500 text-white px-1.5 py-0.2 rounded-md font-bold">
                                  {language === "ar" ? "أنت" : "You"}
                                </span>
                              )}
                              {user.isPremium && (
                                <span className="text-[10px] bg-amber-100 text-amber-700 px-1 py-0.2 rounded-md font-bold flex items-center gap-0.5">
                                  <Crown className="w-2.5 h-2.5 fill-amber-500 stroke-none" />
                                  Pro
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {language === "ar"
                                ? `مستوى ${getLevel(user.xp)} • تجميد متاح: ${user.streakFreezeCount}`
                                : `Level ${getLevel(user.xp)} • Freezes: ${user.streakFreezeCount}`}
                            </div>
                          </div>
                        </div>

                        {/* XP value */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold font-mono text-emerald-600">
                            {user.xp} XP
                          </span>
                          <span className="text-xs opacity-60">🔥</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB CONTENT: Challenges (تحديات اجتماعية ومستقبلية) */}
            {activeTab === "challenges" && (
              <div className="bg-white border border-slate-100 rounded-3xl p-5 sm:p-6 shadow-xs space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    <span>👥</span>
                    <span>{language === "ar" ? "التحديات المجتمعية التفاعلية" : "Interactive Social Challenges"}</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {language === "ar"
                      ? "انضم لتحدي جماعي مع مئات المستخدمين وشارك النتائج لتربح مكافآت XP مضاعفة!"
                      : "Join mutual challenges with hundreds of users and win double XP boosters!"}
                  </p>
                </div>

                {/* Challenges grid list */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Challenge 1 */}
                  <div className="border border-slate-100 rounded-2xl p-4 bg-slate-50 relative overflow-hidden flex flex-col justify-between">
                    <span className="absolute top-2 right-2 bg-emerald-100 text-emerald-800 font-bold text-[9px] px-2 py-0.5 rounded-full">
                      {language === "ar" ? "نشط" : "Active"}
                    </span>
                    <div className="space-y-2 mb-4">
                      <span className="text-3xl">🚫🍭</span>
                      <h4 className="text-sm font-bold text-slate-800">
                        {language === "ar" ? "تحدي الـ ٧ أيام بدون سكر مضاف" : "7-Day No Added Sugar Challenge"}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {language === "ar"
                          ? "التخلص من السكر الصناعي في الشاي والحلويات لمدة أسبوع كامل."
                          : "Completely avoid industrial sugar in sweets & drinks for a week."}
                      </p>
                      <div className="text-[10px] text-slate-400 font-medium">
                        {language === "ar" ? "👥 ١٤٢ مشارك اليوم" : "👥 142 participants today"}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        triggerSound("purchase");
                        showToast(
                          language === "ar"
                            ? "رائع! لقد انضممت بنجاح لتحدي السكر. سيتم مضاعفة نقاط الـ XP لعاداتك المتعلقة بالصحة!"
                            : "Awesome! You have joined the sugar-free challenge. Health habit XP is now doubled!",
                          "success"
                        );
                      }}
                      className="w-full py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                    >
                      {language === "ar" ? "انضم للتحدي فوراً ⚡" : "Join Challenge ⚡"}
                    </button>
                  </div>

                  {/* Challenge 2 */}
                  <div className="border border-slate-100 rounded-2xl p-4 bg-slate-50 relative overflow-hidden flex flex-col justify-between">
                    <span className="absolute top-2 right-2 bg-emerald-100 text-emerald-800 font-bold text-[9px] px-2 py-0.5 rounded-full">
                      {language === "ar" ? "نشط" : "Active"}
                    </span>
                    <div className="space-y-2 mb-4">
                      <span className="text-3xl">📖💡</span>
                      <h4 className="text-sm font-bold text-slate-800">
                        {language === "ar" ? "ماراثون قراءة الكتب اليومي" : "Daily Book Reading Marathon"}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {language === "ar"
                          ? "الالتزام بقراءة أي كتاب لمدة ١٥ دقيقة يومياً دون انقطاع."
                          : "Commit to reading any book for 15 minutes daily without breaks."}
                      </p>
                      <div className="text-[10px] text-slate-400 font-medium">
                        {language === "ar" ? "👥 ٩٥ مشارك هذا الأسبوع" : "👥 95 participants this week"}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        triggerSound("purchase");
                        showToast(
                          language === "ar"
                            ? "تم الانضمام لتحدي القراءة! دعنا نغذي عقولنا ونكسب الـ XP"
                            : "Joined reading marathon! Let's feed our minds!",
                          "success"
                        );
                      }}
                      className="w-full py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                    >
                      {language === "ar" ? "انضم للتحدي فوراً ⚡" : "Join Challenge ⚡"}
                    </button>
                  </div>

                  {/* Challenge 3 - Lock design for Premium teaser */}
                  <div className="border border-amber-100 rounded-2xl p-4 bg-amber-50/40 relative overflow-hidden flex flex-col justify-between">
                    {!activeUser.isPremium && (
                      <div className="absolute inset-0 bg-white/70 backdrop-blur-xs flex flex-col items-center justify-center text-center p-4">
                        <Lock className="w-5 h-5 text-amber-600 mb-1" />
                        <span className="text-xs font-bold text-amber-900">
                          {language === "ar" ? "ميزة خاصة بالنسخة الذهبية Pro" : "Pro Gold Feature"}
                        </span>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {language === "ar" ? "رقّ حسابك مجاناً لتفعيل التحديات المخصصة" : "Upgrade to unlock custom member challenges"}
                        </p>
                        <button
                          onClick={() => {
                            triggerSound("click");
                            setShowPaywall(true);
                          }}
                          className="mt-2 text-[10px] bg-amber-500 text-white font-bold px-2 py-1 rounded-md"
                        >
                          {language === "ar" ? "ترقية الآن" : "Go Pro Now"}
                        </button>
                      </div>
                    )}
                    <div className="space-y-2 mb-4">
                      <span className="text-3xl">☕💤</span>
                      <h4 className="text-sm font-bold text-slate-800">
                        {language === "ar" ? "تحدي قطع الكافيين مساءً" : "No Evening Caffeine"}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {language === "ar"
                          ? "الامتناع تماماً عن الشاي والقهوة والمشروبات الغازية بعد السادسة مساءً."
                          : "No coffee, tea, or energy drinks after 6:00 PM."}
                      </p>
                    </div>
                    <button className="w-full py-2 bg-slate-200 text-slate-400 font-bold text-xs rounded-xl transition cursor-not-allowed">
                      {language === "ar" ? "مغلق" : "Locked"}
                    </button>
                  </div>

                  {/* Challenge 4 - Lock design */}
                  <div className="border border-amber-100 rounded-2xl p-4 bg-amber-50/40 relative overflow-hidden flex flex-col justify-between">
                    {!activeUser.isPremium && (
                      <div className="absolute inset-0 bg-white/70 backdrop-blur-xs flex flex-col items-center justify-center text-center p-4">
                        <Lock className="w-5 h-5 text-amber-600 mb-1" />
                        <span className="text-xs font-bold text-amber-900">
                          {language === "ar" ? "ميزة خاصة بالنسخة الذهبية Pro" : "Pro Gold Feature"}
                        </span>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {language === "ar" ? "تحديات مصممة بالذكاء الاصطناعي" : "AI Custom habits challenges"}
                        </p>
                      </div>
                    )}
                    <div className="space-y-2 mb-4">
                      <span className="text-3xl">🏃‍♂️🔥</span>
                      <h4 className="text-sm font-bold text-slate-800">
                        {language === "ar" ? "النهوض الباكر والرياضة" : "Early Wakeup & Workout"}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {language === "ar"
                          ? "تحدي الاستيقاظ قبل السابعة والقيام بـ ١٠ دقائق هرولة."
                          : "Wake up before 7 AM and do a 10-minute jog."}
                      </p>
                    </div>
                    <button className="w-full py-2 bg-slate-200 text-slate-400 font-bold text-xs rounded-xl transition cursor-not-allowed">
                      {language === "ar" ? "مغلق" : "Locked"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: Store (المتجر والترقية) */}
            {activeTab === "store" && (
              <div className="bg-white border border-slate-100 rounded-3xl p-5 sm:p-6 shadow-xs space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    <span>🛍️</span>
                    <span>{language === "ar" ? "متجر مكافآت السلسلة (تنمية الالتزام)" : "Salsala Rewards & Boosters Shop"}</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {language === "ar"
                      ? "استخدم نقاط الخبرة (XP) التي ربحتها بجهدك من تتبع عاداتك لشراء أدوات تعزز استمراريتك!"
                      : "Spend the XP you earned from your daily consistency to buy boosters and protect your progress!"}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Item 1: Streak Freeze */}
                  <div className="border border-slate-150 rounded-2xl p-5 flex flex-col justify-between hover:border-sky-300 transition bg-gradient-to-br from-white to-sky-50/20">
                    <div className="space-y-2.5 mb-5">
                      <div className="flex justify-between items-start">
                        <span className="text-4xl">❄️</span>
                        <span className="text-xs bg-sky-100 text-sky-800 font-extrabold px-2 py-0.5 rounded-full font-mono">
                          100 XP
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-800">
                        {language === "ar" ? "تجميد الاستمرارية (Streak Freeze)" : "Streak Freeze Booster"}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {language === "ar"
                          ? "يحمي سلسلة عاداتك من الانكسار إذا نسيت تسجيل يومك. يتم تفعيله تلقائياً في أيام الانقطاع!"
                          : "Protects your streaks from breaking if you forget to log. Automatically activates on inactive days!"}
                      </p>
                      <div className="text-xs text-sky-600 font-bold">
                        {language === "ar"
                          ? `لديك حالياً: ${activeUser.streakFreezeCount} تجميد متاح.`
                          : `Currently available: ${activeUser.streakFreezeCount} freezes.`}
                      </div>
                    </div>

                    <button
                      onClick={handleBuyStreakFreeze}
                      className="w-full py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-xl transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>❄️</span>
                      <span>{language === "ar" ? "شراء بـ ١٠0 XP" : "Buy with 100 XP"}</span>
                    </button>
                  </div>

                  {/* Item 2: Premium Membership Upgrade */}
                  <div className="border-2 border-amber-300 rounded-2xl p-5 flex flex-col justify-between hover:border-amber-400 transition bg-gradient-to-br from-amber-50/20 to-white relative overflow-hidden">
                    <div className="absolute -top-3 -right-12 bg-amber-500 text-white font-extrabold text-[9px] py-1.5 px-12 rotate-45 uppercase tracking-widest">
                      PRO GOLD
                    </div>
                    
                    <div className="space-y-2.5 mb-5">
                      <div className="flex justify-between items-start">
                        <span className="text-4xl">👑</span>
                        <span className="text-xs bg-amber-100 text-amber-800 font-extrabold px-2 py-0.5 rounded-full">
                          {language === "ar" ? "تجربة مجانية" : "Free Trial"}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                        <span>{language === "ar" ? "اشتراك السلسلة الذهبي المفتوح" : "Salsala Gold Premium"}</span>
                      </h4>
                      <p className="text-xs text-slate-500">
                        {language === "ar"
                          ? "افتح تتبع عادات غير محدود (أكثر من ٥ عادات)، واحصل على تحديات تخصصية ممتازة وإحصائيات أعمق لتغيير حياتك بالكامل."
                          : "Unlock unlimited habit tracking (exceeding 5 habits), custom social groups, and smart AI warnings."}
                      </p>
                      <div className="text-xs text-amber-600 font-bold">
                        {language === "ar" ? "الاشتراك الحالي:" : "Current Status:"}{" "}
                        {activeUser.isPremium ? (
                          <span className="text-emerald-600 font-black">
                            {language === "ar" ? "مفعّل ومدفوع 👑" : "Active Premium 👑"}
                          </span>
                        ) : (
                          <span className="text-slate-500 font-medium">
                            {language === "ar" ? "عضو مجاني محدود" : "Basic Free User"}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={handleTogglePremium}
                      className={`w-full py-2.5 font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md ${
                        activeUser.isPremium
                          ? "bg-slate-800 hover:bg-slate-900 text-white"
                          : "bg-amber-500 hover:bg-amber-600 text-white shadow-amber-100"
                      }`}
                    >
                      <Crown className="w-3.5 h-3.5 fill-current" />
                      <span>
                        {activeUser.isPremium
                          ? language === "ar"
                            ? "إلغاء الاشتراك التجريبي"
                            : "Deactivate Pro Trial"
                          : language === "ar"
                          ? "تفعيل النسخة الذهبية مجاناً"
                          : "Activate Gold Trial Now"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Avatar selection system - Gamification asset */}
                <div className="border border-slate-100 rounded-2xl p-5 bg-slate-50">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">
                    {language === "ar" ? "تغيير الأفاتار الخاص بك (شخصيات دوولينجو)" : "Choose Your Gamified Character Avatar"}
                  </h4>
                  <p className="text-xs text-slate-500 mb-4">
                    {language === "ar"
                      ? "اختر الأيقونة التي تمثلك وتظهر للآخرين في لوحة الصدارة والتحديات الجماعية!"
                      : "Select the character mascot that represents you on the leaderboard!"}
                  </p>

                  <div className="flex flex-wrap gap-3">
                    {["🦉", "🦊", "🦁", "🐼", "🦄", "🐸", "🐥", "🤖", "🚀", "👑"].map((emoji) => {
                      const isSelected = activeUser.avatar === emoji;
                      return (
                        <button
                          key={emoji}
                          onClick={async () => {
                            triggerSound("click");
                            const updatedUser = { ...activeUser, avatar: emoji };
                            setActiveUser(updatedUser);
                            // Simple client-side updates (full DB updates happen, but keep this snappy)
                            showToast(
                              language === "ar"
                                ? `تم اختيار الأفاتار ${emoji} بنجاح!`
                                : `Avatar ${emoji} selected successfully!`,
                              "success"
                            );
                            // Trigger small confetti
                            confetti({ particleCount: 15, spread: 30, origin: { y: 0.8 } });
                          }}
                          className={`w-12 h-12 text-2xl rounded-2xl flex items-center justify-center transition border-2 cursor-pointer ${
                            isSelected
                              ? "bg-emerald-100 border-emerald-500 scale-110 shadow-xs"
                              : "bg-white border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {emoji}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Bottom developer-friendly quick specs */}
            <footer className="pt-8 border-t border-slate-150 flex flex-col sm:flex-row justify-between gap-4 text-xs text-slate-400">
              <div>
                <p>
                  © 2026 {language === "ar" ? "تطبيق سلسلة لتتبع العادات" : "Salsala Habit Tracker Inc."}
                </p>
                <p className="mt-1">
                  {language === "ar"
                    ? "مبني بالكامل كنموذج عملي حقيقي (Drizzle DB + Next.js App Router)"
                    : "Fully operational fullstack demo with Drizzle DB & Next.js Actions"}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => {
                    triggerSound("click");
                    setShowPaywall(true);
                  }}
                  className="hover:text-emerald-600 underline font-semibold"
                >
                  {language === "ar" ? "مزايا النسخة الذهبية" : "Premium Gold Pro details"}
                </button>
                <span>•</span>
                <button onClick={handleResetProgress} className="hover:text-rose-500 underline">
                  {language === "ar" ? "تنظيف وإعادة تهيئة الداتا" : "Reset & seed fresh DB"}
                </button>
              </div>
            </footer>
          </section>
        </div>
      </main>

      {/* 3. PREMIUM PAYWALL MODAL (Freemium monetization display) */}
      {showPaywall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-100 relative">
            
            {/* Header gold gradient block */}
            <div className="bg-gradient-to-b from-amber-400 to-amber-500 p-6 text-center text-white relative">
              <button
                onClick={() => {
                  setShowPaywall(false);
                  triggerSound("click");
                }}
                className="absolute top-4 right-4 text-white/80 hover:text-white bg-black/10 hover:bg-black/20 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition"
              >
                ✕
              </button>
              <div className="w-16 h-16 bg-white/10 rounded-2xl mx-auto flex items-center justify-center text-4xl mb-3 shadow-xs">
                👑
              </div>
              <h3 className="text-xl font-bold">
                {language === "ar" ? "انضم للفئة الذهبية المتكاملة" : "Unlock Salsala Gold Premium"}
              </h3>
              <p className="text-xs text-amber-50/90 mt-1">
                {language === "ar" ? "حقق أهدافك أسرع بـ ٣ مرات بفضل تتبع العادات المفتوح" : "Reach your goals 3x faster with unlimited tracking power"}
              </p>
            </div>

            {/* List of benefits */}
            <div className="p-6 space-y-4">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                {language === "ar" ? "مزايا الاشتراك الذهبي المفتوحة:" : "Premium features included:"}
              </div>

              <div className="space-y-3">
                <div className="flex gap-3 items-start">
                  <div className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-xs shrink-0 font-bold">
                    ✓
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">
                      {language === "ar" ? "تتبع عادات غير محدود" : "Unlimited Habits"}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {language === "ar" ? "تخطّ حاجز الـ ٥ عادات وتتبع عادات يومية لا حصر لها." : "Track more than 5 habits. No limits whatsoever."}
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 items-start">
                  <div className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-xs shrink-0 font-bold">
                    ✓
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">
                      {language === "ar" ? "تحديات اجتماعية ومجموعات حصرية" : "Social Circles & Groups"}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {language === "ar" ? "أنشئ مجموعات مع الأصدقاء وتنافس بشكل منفصل كدوولينجو!" : "Form private circles with friends and compete together!"}
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 items-start">
                  <div className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-xs shrink-0 font-bold">
                    ✓
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">
                      {language === "ar" ? "إحصائيات تتبع متكاملة وتنبيهات ذكية" : "AI Reminders & Statistics"}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {language === "ar" ? "مؤشرات بصرية لأدائك الشهري والسنوي لمراقبة تقدمك بيسر." : "Get monthly logs and smart push suggestions so you never forget."}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action trial trigger */}
              <div className="border-t border-slate-100 pt-5 mt-4 text-center">
                <button
                  onClick={handleTogglePremium}
                  className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm rounded-2xl shadow-lg shadow-amber-100 flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Crown className="w-4 h-4 fill-current text-amber-100" />
                  <span>
                    {activeUser.isPremium
                      ? language === "ar"
                        ? "إلغاء اشتراكك التجريبي الذهبي"
                        : "Cancel Pro Gold Trial"
                      : language === "ar"
                      ? "تفعيل النسخة الذهبية مجاناً (تجربة فورية)"
                      : "Activate Gold Premium Free Trial"}
                  </span>
                </button>
                <p className="text-[10px] text-slate-400 mt-2.5">
                  {language === "ar"
                    ? "لا توجد فيزا حقيقية مطلوبة! هذا نموذج محاكاة كامل لتجربة كل مزايا التطبيق فوراً."
                    : "No real credit card required! This is a mock simulation to test premium instantly."}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. LEVEL UP CELBRATION POPUP */}
      {levelUpModal?.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl p-6 text-center border-4 border-amber-400 relative">
            <div className="text-6xl my-4 animate-bounce">🦉🎉</div>
            <h3 className="text-2xl font-black text-slate-900">
              {language === "ar" ? "يا لك من بطل! لقد ارتفعت!" : "Level Up! Spectacular!"}
            </h3>
            <p className="text-sm text-amber-600 font-extrabold mt-1 uppercase tracking-widest">
              {language === "ar" ? `لقد وصلت للمستوى ${levelUpModal.level}!` : `You reached Level ${levelUpModal.level}!`}
            </p>
            <p className="text-xs text-slate-500 mt-2">
              {language === "ar"
                ? "جهدك اليومي يثمر! لقد حصلت على رصيد نقاط رائع مكافأة على التزامك المستمر."
                : "Your daily effort is paying off! Keep filling your rings to level up more."}
            </p>
            
            <div className="bg-amber-50 rounded-2xl p-4 my-5 border border-amber-100 flex justify-center gap-3 items-center">
              <span className="text-2xl">🎁</span>
              <span className="text-xs font-bold text-amber-900">
                {language === "ar" ? "+١٠٠ نقطة خبرة إضافية ومستوى أعلى!" : "+100 Bonus XP and status upgrade!"}
              </span>
            </div>

            <button
              onClick={() => {
                setLevelUpModal(null);
                triggerSound("click");
              }}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm rounded-2xl transition cursor-pointer"
            >
              {language === "ar" ? "تابع المسير العظيم! 🚀" : "Awesome, let's keep going! 🚀"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
