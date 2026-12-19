import { db } from "./index";
import { users, habits, habitLogs } from "./schema";
import { sql } from "drizzle-orm";

function getOffsetDateString(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysOffset);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export async function seedDatabase() {
  // Check if users table is already populated
  const usersCountResult = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  const count = usersCountResult[0]?.count || 0;

  if (count > 0) {
    console.log("Database already seeded.");
    return;
  }

  console.log("Seeding database with realistic Duolingo-style habit data...");

  // 1. Insert Users
  // User 1: The current logged-in user (Youssef)
  const [user1] = await db.insert(users).values({
    name: "يوسف الملتزم 🦉",
    avatar: "🦉",
    xp: 240,
    streakFreezeCount: 2,
    isPremium: false,
  }).returning();

  // User 2: A top performer on the leaderboard
  const [user2] = await db.insert(users).values({
    name: "رانية المتفائلة ✨",
    avatar: "🦊",
    xp: 1840,
    streakFreezeCount: 3,
    isPremium: true,
  }).returning();

  // User 3: Another active tracker
  const [user3] = await db.insert(users).values({
    name: "سعد المتحدي 🔥",
    avatar: "🦁",
    xp: 590,
    streakFreezeCount: 1,
    isPremium: false,
  }).returning();

  // User 4: Cute buddy
  const [user4] = await db.insert(users).values({
    name: "نورا الهادئة 🌸",
    avatar: "🐼",
    xp: 920,
    streakFreezeCount: 0,
    isPremium: true,
  }).returning();

  // 2. Insert Habits for User 1 (Youssef)
  // Good habit: Reading
  const [habit1] = await db.insert(habits).values({
    userId: user1.id,
    name: "قراءة ١٠ صفحات من كتاب 📖",
    type: "build",
    streak: 5,
    bestStreak: 12,
  }).returning();

  // Good habit: Drinking water
  const [habit2] = await db.insert(habits).values({
    userId: user1.id,
    name: "شرب ٣ لتر ماء 💧",
    type: "build",
    streak: 3,
    bestStreak: 8,
  }).returning();

  // Good habit: Early sleep
  const [habit3] = await db.insert(habits).values({
    userId: user1.id,
    name: "النوم قبل ١١ مساءً 😴",
    type: "build",
    streak: 0,
    bestStreak: 4,
  }).returning();

  // Bad habit to quit: Fast food
  const [habit4] = await db.insert(habits).values({
    userId: user1.id,
    name: "تجنب الوجبات السريعة 🍔",
    type: "quit",
    streak: 6,
    bestStreak: 15,
  }).returning();

  // Bad habit to quit: Scrolling social media
  const [habit5] = await db.insert(habits).values({
    userId: user1.id,
    name: "تقليل تصفح وسائل التواصل 📱",
    type: "quit",
    streak: 1,
    bestStreak: 5,
  }).returning();

  // 3. Insert Logs for User 1's habits
  // Habit 1 (Reading) is completed today (offset 0), and 4 days prior
  for (let i = 0; i < 5; i++) {
    await db.insert(habitLogs).values({
      habitId: habit1.id,
      date: getOffsetDateString(i),
    });
  }

  // Habit 2 (Water) is completed for yesterday (offset 1), and 2 days before
  for (let i = 1; i <= 3; i++) {
    await db.insert(habitLogs).values({
      habitId: habit2.id,
      date: getOffsetDateString(i),
    });
  }

  // Habit 3 (Early sleep) was completed 3 and 4 days ago
  await db.insert(habitLogs).values({ habitId: habit3.id, date: getOffsetDateString(3) });
  await db.insert(habitLogs).values({ habitId: habit3.id, date: getOffsetDateString(4) });

  // Habit 4 (Quit junk food) is avoided successfully for 6 days (including today)
  for (let i = 0; i < 6; i++) {
    await db.insert(habitLogs).values({
      habitId: habit4.id,
      date: getOffsetDateString(i),
    });
  }

  // Habit 5 (Quit scrolling) was avoided yesterday (offset 1) but not today
  await db.insert(habitLogs).values({
    habitId: habit5.id,
    date: getOffsetDateString(1),
  });


  // 4. Insert Habits and Logs for User 2 (Rania) - top streak
  const [raniaHabit1] = await db.insert(habits).values({
    userId: user2.id,
    name: "تمارين رياضية صباحية 🏃‍♀️",
    type: "build",
    streak: 21,
    bestStreak: 30,
  }).returning();

  const [raniaHabit2] = await db.insert(habits).values({
    userId: user2.id,
    name: "برمجة لمدة ساعة 💻",
    type: "build",
    streak: 15,
    bestStreak: 15,
  }).returning();

  for (let i = 0; i < 15; i++) {
    await db.insert(habitLogs).values({ habitId: raniaHabit1.id, date: getOffsetDateString(i) });
    await db.insert(habitLogs).values({ habitId: raniaHabit2.id, date: getOffsetDateString(i) });
  }

  // 5. Insert Habits for User 3 (Saad)
  const [saadHabit1] = await db.insert(habits).values({
    userId: user3.id,
    name: "حفظ آية من القرآن 🕌",
    type: "build",
    streak: 8,
    bestStreak: 10,
  }).returning();
  
  for (let i = 0; i < 8; i++) {
    await db.insert(habitLogs).values({ habitId: saadHabit1.id, date: getOffsetDateString(i) });
  }

  // 6. Insert Habits for User 4 (Nora)
  const [noraHabit1] = await db.insert(habits).values({
    userId: user4.id,
    name: "التأمل الهادئ ١٠ دقائق 🧘‍♀️",
    type: "build",
    streak: 11,
    bestStreak: 12,
  }).returning();

  for (let i = 0; i < 11; i++) {
    await db.insert(habitLogs).values({ habitId: noraHabit1.id, date: getOffsetDateString(i) });
  }

  console.log("Database seeded successfully!");
}
