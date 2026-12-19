import { getUsers, getDashboardData } from "./actions";
import HabitTrackerClient from "./HabitTrackerClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  // 1. Fetch all seeded users (automatically seeds on first run)
  const allUsers = await getUsers();

  if (allUsers.length === 0) {
    return (
      <main className="min-h-screen grid place-items-center bg-slate-50 p-6 text-center">
        <div className="bg-white rounded-3xl p-8 max-w-md shadow-xs">
          <span className="text-5xl">🦉</span>
          <h2 className="text-xl font-bold mt-4 text-slate-800">جاري تهيئة تطبيق سَلْسَلَة...</h2>
          <p className="text-sm text-slate-500 mt-2">
            يرجى الانتظار قليلاً أثناء تشغيل قاعدة البيانات وتحميل العادات الافتراضية.
          </p>
        </div>
      </main>
    );
  }

  // 2. Default to the first user ("يوسف الملتزم 🦉") for a seamless starter experience
  const defaultUser = allUsers[0];
  const initialData = await getDashboardData(defaultUser.id);

  // 3. Render the client component with server data
  return <HabitTrackerClient initialData={initialData} allUsers={allUsers} />;
}
