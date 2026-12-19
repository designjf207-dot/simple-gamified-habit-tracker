"use server";

import { db } from "@/db";
import { users, habits, habitLogs } from "@/db/schema";
import { eq, and, inArray, desc, sql } from "drizzle-orm";
import { seedDatabase } from "@/db/seed";

// Helper to get formatted date string for relative days offset
export async function getOffsetDateStringAction(daysOffset: number): Promise<string> {
  const date = new Date();
  date.setDate(date.getDate() - daysOffset);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Local helper inside server side
function getOffsetDateString(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysOffset);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Recalculates streak and bestStreak for a habit based on its active logs
async function recalculateStreak(habitId: number) {
  const logs = await db.select().from(habitLogs).where(eq(habitLogs.habitId, habitId));
  const dates = logs.map((l) => l.date);

  const uniqueDates = Array.from(new Set(dates)).sort();
  if (uniqueDates.length === 0) {
    await db
      .update(habits)
      .set({ streak: 0, bestStreak: 0 })
      .where(eq(habits.id, habitId));
    return { streak: 0, bestStreak: 0 };
  }

  // 1. Current streak calculation
  const datesSet = new Set(uniqueDates);
  let currentStreak = 0;
  const todayStr = getOffsetDateString(0);
  const yesterdayStr = getOffsetDateString(1);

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
        currentStreak++;
        offset++;
      } else {
        break;
      }
    }
  }

  // 2. Best streak calculation (longest consecutive run of days)
  let maxStreak = 0;
  let currentConsecutive = 0;

  // Convert dates to UTC timestamps to calculate difference in days
  const parsedDates = uniqueDates
    .map((d) => {
      const [y, m, day] = d.split("-").map(Number);
      return Date.UTC(y, m - 1, day);
    })
    .sort((a, b) => a - b);

  const msInDay = 24 * 60 * 60 * 1000;

  if (parsedDates.length > 0) {
    maxStreak = 1;
    currentConsecutive = 1;
    for (let i = 1; i < parsedDates.length; i++) {
      const diff = (parsedDates[i] - parsedDates[i - 1]) / msInDay;
      const diffDays = Math.round(diff);
      if (diffDays === 1) {
        currentConsecutive++;
      } else if (diffDays > 1) {
        if (currentConsecutive > maxStreak) {
          maxStreak = currentConsecutive;
        }
        currentConsecutive = 1;
      }
    }
    if (currentConsecutive > maxStreak) {
      maxStreak = currentConsecutive;
    }
  }

  // Save back to DB
  await db
    .update(habits)
    .set({ streak: currentStreak, bestStreak: maxStreak })
    .where(eq(habits.id, habitId));

  return { streak: currentStreak, bestStreak: maxStreak };
}

// Ensure database is seeded and fetch all users
export async function getUsers() {
  await seedDatabase();
  const allUsers = await db.select().from(users).orderBy(desc(users.xp));
  return allUsers;
}

// Get full dashboard data for a single user
export async function getDashboardData(userId: number) {
  // Ensure seeded
  await seedDatabase();

  // Fetch target user
  const userList = await db.select().from(users).where(eq(users.id, userId));
  if (userList.length === 0) {
    // Return first user or default if not found
    const fallbackUsers = await db.select().from(users).limit(1);
    if (fallbackUsers.length === 0) {
      throw new Error("No users found");
    }
    userId = fallbackUsers[0].id;
  }

  const currentUser = userList[0] || (await db.select().from(users).limit(1))[0];

  // Fetch habits for this user
  const userHabits = await db.select().from(habits).where(eq(habits.userId, currentUser.id));

  // Fetch logs for all habits of this user
  let logs: Array<typeof habitLogs.$inferSelect> = [];
  if (userHabits.length > 0) {
    const habitIds = userHabits.map((h) => h.id);
    logs = await db.select().from(habitLogs).where(inArray(habitLogs.habitId, habitIds));
  }

  // Global leaderboard
  const leaderboard = await db.select().from(users).orderBy(desc(users.xp));

  return {
    user: currentUser,
    habits: userHabits,
    logs: logs,
    leaderboard: leaderboard,
  };
}

// Add a new habit
export async function addHabit(userId: number, name: string, type: "build" | "quit") {
  if (!name || name.trim() === "") {
    return { error: "اسم العادة مطلوب!" };
  }

  // Fetch user to check Premium status
  const userResult = await db.select().from(users).where(eq(users.id, userId));
  if (userResult.length === 0) {
    return { error: "المستخدم غير موجود" };
  }
  const user = userResult[0];

  // If free user, count habits (limit is 5)
  if (!user.isPremium) {
    const userHabits = await db.select().from(habits).where(eq(habits.userId, userId));
    if (userHabits.length >= 5) {
      return {
        error: "الحد الأقصى للمشترك المجاني هو ٥ عادات! قم بالترقية للنسخة المدفوعة لتتبع عادات لا حصر لها 🌟",
        limitReached: true,
      };
    }
  }

  // Insert habit
  const [newHabit] = await db
    .insert(habits)
    .values({
      userId: userId,
      name: name.trim(),
      type: type,
      streak: 0,
      bestStreak: 0,
    })
    .returning();

  return { success: true, habit: newHabit };
}

// Delete habit
export async function deleteHabit(habitId: number) {
  await db.delete(habits).where(eq(habits.id, habitId));
  return { success: true };
}

// Toggle habit log for a specific date
export async function toggleHabitLog(habitId: number, date: string, userId: number) {
  // Check if log already exists
  const existingLog = await db
    .select()
    .from(habitLogs)
    .where(and(eq(habitLogs.habitId, habitId), eq(habitLogs.date, date)));

  let xpChange = 0;

  if (existingLog.length > 0) {
    // Delete log
    await db
      .delete(habitLogs)
      .where(and(eq(habitLogs.habitId, habitId), eq(habitLogs.date, date)));
    xpChange = -10; // Lose 10 XP on unchecking
  } else {
    // Insert log
    await db.insert(habitLogs).values({
      habitId: habitId,
      date: date,
    });
    xpChange = 10; // Gain 10 XP on checking!
  }

  // Recalculate streak for this habit
  const { streak, bestStreak } = await recalculateStreak(habitId);

  // Update user XP
  const userResult = await db.select().from(users).where(eq(users.id, userId));
  let finalXp = 0;
  if (userResult.length > 0) {
    const user = userResult[0];
    finalXp = Math.max(0, user.xp + xpChange);
    await db.update(users).set({ xp: finalXp }).where(eq(users.id, userId));
  }

  return { success: true, streak, bestStreak, xpChange, newXp: finalXp };
}

// Buy Streak Freeze with XP
export async function buyStreakFreeze(userId: number) {
  const userResult = await db.select().from(users).where(eq(users.id, userId));
  if (userResult.length === 0) {
    return { error: "المستخدم غير موجود" };
  }

  const user = userResult[0];
  if (user.xp < 100) {
    return { error: "رصيدك من نقاط الخبرة (XP) أقل من ١٠٠ نقطة! استمر في تتبع عاداتك لتجميع المزيد 💪" };
  }

  const updatedUser = await db
    .update(users)
    .set({
      xp: user.xp - 100,
      streakFreezeCount: user.streakFreezeCount + 1,
    })
    .where(eq(users.id, userId))
    .returning();

  return { success: true, user: updatedUser[0] };
}

// Toggle Premium status
export async function togglePremium(userId: number) {
  const userResult = await db.select().from(users).where(eq(users.id, userId));
  if (userResult.length === 0) {
    return { error: "المستخدم غير موجود" };
  }

  const user = userResult[0];
  const updatedUser = await db
    .update(users)
    .set({
      isPremium: !user.isPremium,
    })
    .where(eq(users.id, userId))
    .returning();

  return { success: true, user: updatedUser[0] };
}

// Reset/reseed user data
export async function resetProgress(userId: number) {
  // Delete all habits for this user (which cascades to logs)
  await db.delete(habits).where(eq(habits.userId, userId));

  // Reset XP and streak freezes
  await db
    .update(users)
    .set({
      xp: 10,
      streakFreezeCount: 1,
      isPremium: false,
    })
    .where(eq(users.id, userId));

  // Create standard initial habits
  const [h1] = await db
    .insert(habits)
    .values({
      userId: userId,
      name: "شرب ٣ لتر ماء 💧",
      type: "build",
      streak: 1,
      bestStreak: 1,
    })
    .returning();

  const [h2] = await db
    .insert(habits)
    .values({
      userId: userId,
      name: "قراءة ١٠ صفحات من كتاب 📖",
      type: "build",
      streak: 0,
      bestStreak: 0,
    })
    .returning();

  const [h3] = await db
    .insert(habits)
    .values({
      userId: userId,
      name: "تجنب الوجبات السريعة 🍔",
      type: "quit",
      streak: 2,
      bestStreak: 2,
    })
    .returning();

  // Log initial habits
  await db.insert(habitLogs).values({ habitId: h1.id, date: getOffsetDateString(0) });
  await db.insert(habitLogs).values({ habitId: h3.id, date: getOffsetDateString(0) });
  await db.insert(habitLogs).values({ habitId: h3.id, date: getOffsetDateString(1) });

  // Recalculate
  await recalculateStreak(h1.id);
  await recalculateStreak(h2.id);
  await recalculateStreak(h3.id);

  return { success: true };
}
