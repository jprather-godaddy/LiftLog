"use client";

import { useEffect, useMemo, useState } from "react";

type View = "dashboard" | "log" | "history" | "progress" | "coach" | "detail";

type WorkoutDay =
  | "Leg Day"
  | "Push Day"
  | "Pull Day"
  | "Chest Day"
  | "Back Day"
  | "Upper Day"
  | "Lower Day"
  | "Full Body";

type ExerciseEntry = {
  id: string;
  name: string;
  sets: string;
  reps: string;
  weight: string;
  notes: string;
};

type WorkoutSession = {
  id: string;
  date: string;
  dayType: WorkoutDay;
  daysPerWeek: number;
  exercises: ExerciseEntry[];
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const workoutDays: WorkoutDay[] = [
  "Leg Day",
  "Push Day",
  "Pull Day",
  "Chest Day",
  "Back Day",
  "Upper Day",
  "Lower Day",
  "Full Body",
];

const navItems: { view: View; label: string; icon: string }[] = [
  { view: "dashboard", label: "Dashboard", icon: "⌂" },
  { view: "log", label: "Log Workout", icon: "+" },
  { view: "history", label: "History", icon: "◴" },
  { view: "progress", label: "Progress", icon: "▥" },
  { view: "coach", label: "AI Coach", icon: "◉" },
];

function createBlankExercise(): ExerciseEntry {
  return {
    id: crypto.randomUUID(),
    name: "",
    sets: "",
    reps: "",
    weight: "",
    notes: "",
  };
}

function getIncrement(exerciseName: string) {
  const name = exerciseName.toLowerCase();

  const bigLifts = [
    "squat",
    "deadlift",
    "bench",
    "rdl",
    "row",
    "press",
    "hip thrust",
    "leg press",
  ];

  return bigLifts.some((lift) => name.includes(lift)) ? 5 : 2.5;
}

function getNextRecommendation(exercise: ExerciseEntry) {
  const sets = Number(exercise.sets) || 0;
  const reps = Number(exercise.reps) || 0;
  const weight = Number(exercise.weight) || 0;
  const increment = getIncrement(exercise.name);

  if (reps >= 12) {
    return {
      sets,
      reps: 8,
      weight: weight + increment,
      change: `+${increment} lbs`,
      label: "Reset + add weight",
    };
  }

  if (reps >= 10) {
    return {
      sets,
      reps: reps + 1,
      weight,
      change: "+1 rep",
      label: "Close to top range",
    };
  }

  return {
    sets,
    reps: reps + 2,
    weight,
    change: "+2 reps",
    label: "Build reps first",
  };
}

function getTotalSets(session: WorkoutSession) {
  return session.exercises.reduce(
    (total, exercise) => total + (Number(exercise.sets) || 0),
    0
  );
}

function getTotalVolume(session: WorkoutSession) {
  return session.exercises.reduce((total, exercise) => {
    const sets = Number(exercise.sets) || 0;
    const reps = Number(exercise.reps) || 0;
    const weight = Number(exercise.weight) || 0;

    return total + sets * reps * weight;
  }, 0);
}

function formatDate(dateString: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(dateString));
}

function getWeekLabel(dateString: string) {
  const date = new Date(dateString);
  const start = new Date(date);

  start.setDate(date.getDate() - date.getDay());

  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });

  return `Week of ${formatter.format(start)} - ${formatter.format(end)}`;
}

export default function Home() {
  const [activeView, setActiveView] = useState<View>("log");

  const [selectedDay, setSelectedDay] = useState<WorkoutDay>("Leg Day");
  const [daysPerWeek, setDaysPerWeek] = useState(3);

  const [exercises, setExercises] = useState<ExerciseEntry[]>([
    {
      id: crypto.randomUUID(),
      name: "Barbell Back Squat",
      sets: "3",
      reps: "8",
      weight: "135",
      notes: "Felt strong",
    },
    {
      id: crypto.randomUUID(),
      name: "Romanian Deadlift",
      sets: "3",
      reps: "10",
      weight: "65",
      notes: "Hamstring stretch",
    },
    {
      id: crypto.randomUUID(),
      name: "Leg Press Machine",
      sets: "3",
      reps: "12",
      weight: "140",
      notes: "Controlled reps",
    },
  ]);

  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null
  );

  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hi, I am your AI Coach. Ask me about form, soreness, programming, or recovery.",
    },
  ]);
  const [isChatLoading, setIsChatLoading] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("liftlog-sessions");

    if (saved) {
      setSessions(JSON.parse(saved));
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("liftlog-sessions", JSON.stringify(sessions));
  }, [sessions]);

  const latestSession = sessions[0];

  const selectedSession = useMemo(() => {
    if (!selectedSessionId) return latestSession || null;
    return sessions.find((session) => session.id === selectedSessionId) || null;
  }, [selectedSessionId, sessions, latestSession]);

  const sessionsByWeek = useMemo(() => {
    return sessions.reduce<Record<string, WorkoutSession[]>>((groups, session) => {
      const week = getWeekLabel(session.date);

      if (!groups[week]) {
        groups[week] = [];
      }

      groups[week].push(session);
      return groups;
    }, {});
  }, [sessions]);

  function updateExercise(
    id: string,
    field: keyof ExerciseEntry,
    value: string
  ) {
    setExercises((prev) =>
      prev.map((exercise) =>
        exercise.id === id ? { ...exercise, [field]: value } : exercise
      )
    );
  }

  function addExercise() {
    setExercises((prev) => [...prev, createBlankExercise()]);
  }

  function removeExercise(id: string) {
    setExercises((prev) => prev.filter((exercise) => exercise.id !== id));
  }

  function saveWorkout() {
    const cleanedExercises = exercises.filter((exercise) =>
      exercise.name.trim()
    );

    if (cleanedExercises.length === 0) return;

    const session: WorkoutSession = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      dayType: selectedDay,
      daysPerWeek,
      exercises: cleanedExercises,
    };

    setSessions((prev) => [session, ...prev]);
    setSelectedSessionId(session.id);
    setActiveView("dashboard");
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();

    if (!chatInput.trim()) return;

    const userMessage: ChatMessage = {
      role: "user",
      content: chatInput,
    };

    const updatedMessages = [...chatMessages, userMessage];

    setChatMessages(updatedMessages);
    setChatInput("");
    setIsChatLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: updatedMessages,
          workouts: sessions,
        }),
      });

      const data = await response.json();

      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.message || "Sorry, I could not generate a response.",
        },
      ]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "The AI coach is not connected yet, but the workout tracker still works.",
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  }

  return (
  <main className="min-h-screen bg-[#0B1220] pb-28 text-[#F9FAFB]">
    <div className="mx-auto max-w-[1500px] px-6 py-8">
      <section className="space-y-6">
          <MobileHeader />

          {activeView === "dashboard" && (
            <DashboardScreen
              latestSession={latestSession}
              setActiveView={setActiveView}
            />
          )}

          {activeView === "log" && (
            <LogWorkoutScreen
              selectedDay={selectedDay}
              setSelectedDay={setSelectedDay}
              daysPerWeek={daysPerWeek}
              setDaysPerWeek={setDaysPerWeek}
              exercises={exercises}
              updateExercise={updateExercise}
              addExercise={addExercise}
              removeExercise={removeExercise}
              saveWorkout={saveWorkout}
            />
          )}

          {activeView === "history" && (
            <HistoryScreen
              sessions={sessions}
              sessionsByWeek={sessionsByWeek}
              setSelectedSessionId={setSelectedSessionId}
              setActiveView={setActiveView}
            />
          )}

          {activeView === "detail" && (
            <WorkoutDetailScreen
              session={selectedSession}
              setActiveView={setActiveView}
            />
          )}

          {activeView === "progress" && <ProgressScreen />}

          {activeView === "coach" && (
            <CoachScreen
              chatMessages={chatMessages}
              chatInput={chatInput}
              setChatInput={setChatInput}
              handleSendChat={handleSendChat}
              isChatLoading={isChatLoading}
            />
          )}
        </section>
      </div>

      <BottomNav activeView={activeView} setActiveView={setActiveView} />
    </main>
  );
}

function FeatureItem({
  icon,
  title,
  text,
}: {
  icon: string;
  title: string;
  text: string;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F97316]/40 text-[#F97316]">
        {icon}
      </div>

      <div>
        <h3 className="font-bold">{title}</h3>
        <p className="mt-1 text-sm text-[#D1D5DB]">{text}</p>
      </div>
    </div>
  );
}

function MobileHeader() {
  return (
    <header className="lg:hidden">
      <div className="flex items-center gap-3">
        <BarbellIcon small />

        <div>
          <h1 className="text-3xl font-black">
            LIFT<span className="text-[#F97316]">LOG</span>
          </h1>
          <p className="text-sm text-[#D1D5DB]">Track. Progress. Overload.</p>
        </div>
      </div>
    </header>
  );
}

function DashboardScreen({
  latestSession,
  setActiveView,
}: {
  latestSession?: WorkoutSession;
  setActiveView: (view: View) => void;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr_420px]">
      <DashboardFeaturePanel />
      <AppCard>
        {!latestSession ? (
          <EmptyState
            eyebrow="Dashboard"
            title="Start by logging your first workout"
            text="Choose a workout day, add your exercises, then LiftLog will calculate your next-session progression."
            button="Log Workout"
            onClick={() => setActiveView("log")}
          />
        ) : (
          <WorkoutBuilder session={latestSession} />
        )}
      </AppCard>

      <div className="space-y-6">
        <LatestWorkoutCard session={latestSession} />

        <AppCard>
          <h2 className="mb-4 text-2xl font-bold">Smart Overload</h2>

          {!latestSession ? (
            <p className="text-[#D1D5DB]">
              Save a workout to see next-session recommendations.
            </p>
          ) : (
            <RecommendationList session={latestSession} />
          )}
        </AppCard>

        <AppCard>
          <h2 className="mb-3 text-2xl font-bold">How It Works</h2>
          <ol className="space-y-2 text-[#D1D5DB]">
            <li>1. Choose a workout day.</li>
            <li>2. Add exercises, sets, reps, weight, and notes.</li>
            <li>3. Save the workout.</li>
            <li>4. Review automatic next-session recommendations.</li>
            <li>5. Open history to view full workout details.</li>
          </ol>
        </AppCard>
      </div>
    </div>
  );
}

function DashboardFeaturePanel() {
  return (
    <AppCard>
      <div className="mb-8">
        <div className="mb-6">
  <div className="mb-1 flex items-center gap-3">
    <BarbellIcon />
    <h1 className="whitespace-nowrap text-4xl font-black tracking-tight">
      LIFT<span className="text-[#F97316]">LOG</span>
    </h1>
  </div>

  <p className="whitespace-nowrap text-lg text-[#D1D5DB]">
    Track. Progress. Overload.
  </p>
</div>

        <p className="mt-4 text-sm leading-6 text-[#D1D5DB]">
          A cleaner way to log workouts, organize training days, and calculate
          your next progression without using scattered notes.
        </p>
      </div>

      <div className="space-y-6">
        <FeatureItem
          icon="↗"
          title="Smart Overload"
          text="Get personalized rep and weight recommendations every week."
        />
        <FeatureItem
          icon="▣"
          title="All-in-One Logging"
          text="Log workouts, add notes, and track everything in one place."
        />
        <FeatureItem
          icon="▥"
          title="History & Insights"
          text="Stay consistent and see your progress over time."
        />
        <FeatureItem
          icon="◉"
          title="AI Coach"
          text="Ask questions about form, pain, or programming."
        />
      </div>
    </AppCard>
  );
}

function LogWorkoutScreen({
  selectedDay,
  setSelectedDay,
  daysPerWeek,
  setDaysPerWeek,
  exercises,
  updateExercise,
  addExercise,
  removeExercise,
  saveWorkout,
}: {
  selectedDay: WorkoutDay;
  setSelectedDay: (day: WorkoutDay) => void;
  daysPerWeek: number;
  setDaysPerWeek: (days: number) => void;
  exercises: ExerciseEntry[];
  updateExercise: (
    id: string,
    field: keyof ExerciseEntry,
    value: string
  ) => void;
  addExercise: () => void;
  removeExercise: (id: string) => void;
  saveWorkout: () => void;
}) {
  return (
    <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_420px]">
      <AppCard>
        <SectionHeader title="Log Workout" />

        <div className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl font-black">Build Today&apos;s Workout</h2>
            <p className="mt-1 text-[#D1D5DB]">
              Choose a workout day, then add each exercise you trained.
            </p>
          </div>

          <select
            value={daysPerWeek}
            onChange={(e) => setDaysPerWeek(Number(e.target.value))}
            className="rounded-xl border border-[#374151] bg-[#0B1220] px-4 py-3 text-white outline-none focus:border-[#F97316]"
          >
            {[1, 2, 3, 4, 5, 6].map((day) => (
              <option key={day} value={day}>
                {day} day{day > 1 ? "s" : ""}/week
              </option>
            ))}
          </select>
        </div>

        <p className="mb-3 text-sm font-bold text-[#D1D5DB]">
          Select Workout Day
        </p>

        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {workoutDays.map((day) => (
            <button
              key={day}
              onClick={() => setSelectedDay(day)}
              className={`rounded-2xl border px-4 py-4 text-sm font-bold transition ${
                selectedDay === day
                  ? "border-[#F97316] bg-[#F97316] text-white"
                  : "border-[#374151] bg-[#111827] text-[#D1D5DB] hover:border-[#F97316]"
              }`}
            >
              {day}
            </button>
          ))}
        </div>

        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-2xl font-bold">Exercises</h3>

          <button
            onClick={addExercise}
            className="rounded-xl border border-[#F97316] px-4 py-2 text-sm font-bold text-[#FDBA74] hover:bg-[#F97316] hover:text-white"
          >
            + Add Exercise
          </button>
        </div>

        <div className="space-y-4">
          {exercises.map((exercise, index) => (
            <div
              key={exercise.id}
              className="rounded-2xl border border-[#374151] bg-[#111827] p-4"
            >
              <div className="mb-3 flex gap-3">
                <input
                  value={exercise.name}
                  onChange={(e) =>
                    updateExercise(exercise.id, "name", e.target.value)
                  }
                  placeholder={`Exercise ${index + 1}`}
                  className="w-full rounded-xl border border-[#374151] bg-[#0B1220] px-4 py-3 font-bold text-white outline-none focus:border-[#F97316]"
                />

                <button
                  onClick={() => removeExercise(exercise.id)}
                  className="rounded-xl border border-red-900/60 px-4 text-red-400 hover:bg-red-950"
                >
                  ×
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-4">
                <InputField
                  label="Sets"
                  value={exercise.sets}
                  onChange={(value) =>
                    updateExercise(exercise.id, "sets", value)
                  }
                  placeholder="3"
                />

                <InputField
                  label="Reps"
                  value={exercise.reps}
                  onChange={(value) =>
                    updateExercise(exercise.id, "reps", value)
                  }
                  placeholder="8"
                />

                <InputField
                  label="Weight"
                  value={exercise.weight}
                  onChange={(value) =>
                    updateExercise(exercise.id, "weight", value)
                  }
                  placeholder="135"
                />

                <InputField
                  label="Notes"
                  value={exercise.notes}
                  onChange={(value) =>
                    updateExercise(exercise.id, "notes", value)
                  }
                  placeholder="Felt strong"
                />
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={saveWorkout}
          className="mt-5 w-full rounded-xl bg-[#F97316] px-5 py-4 font-black text-white hover:bg-[#EA580C]"
        >
          Save Workout
        </button>
      </AppCard>

      <AppCard>
        <SectionHeader title="Next Session Preview" />

        <CompactWorkoutPreview
          selectedDay={selectedDay}
          daysPerWeek={daysPerWeek}
          exercises={exercises}
        />
      </AppCard>
    </div>
  );
}

function CompactWorkoutPreview({
  selectedDay,
  daysPerWeek,
  exercises,
}: {
  selectedDay: WorkoutDay;
  daysPerWeek: number;
  exercises: ExerciseEntry[];
}) {
  const visibleExercises = exercises.filter((exercise) => exercise.name.trim());

  return (
    <div>
      <div className="mb-5">
        <h2 className="text-3xl font-black">{selectedDay}</h2>
        <p className="text-sm text-[#D1D5DB]">
          Training {daysPerWeek} day{daysPerWeek > 1 ? "s" : ""} per week
        </p>
      </div>

      {visibleExercises.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#374151] bg-[#111827] p-6 text-center text-[#D1D5DB]">
          Add exercises to preview your next-session plan.
        </p>
      ) : (
        <div className="space-y-3">
          {visibleExercises.map((exercise) => {
            const next = getNextRecommendation(exercise);

            return (
              <div
                key={exercise.id}
                className="rounded-2xl border border-[#374151] bg-[#111827] p-4"
              >
                <div className="mb-3">
                  <p className="font-bold">{exercise.name}</p>
                  <p className="text-sm text-[#D1D5DB]">
                    Last: {exercise.sets || "—"}x{exercise.reps || "—"} @{" "}
                    {exercise.weight || "—"} lbs
                  </p>
                </div>

                <div className="rounded-xl bg-[#0B1220] p-3">
                  <p className="text-xs font-bold uppercase text-[#D1D5DB]">
                    Next
                  </p>
                  <p className="text-lg font-black text-[#F97316]">
                    {next.sets}x{next.reps} @ {next.weight} lbs
                  </p>
                  <p className="text-xs text-[#FDBA74]">{next.change}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function WorkoutBuilder({ session }: { session: WorkoutSession }) {
  return (
    <div>
      <SectionHeader title="Workout Day Builder" />

      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold">{session.dayType}</h2>
          <p className="text-sm text-[#D1D5DB]">
            Training {session.daysPerWeek} day
            {session.daysPerWeek > 1 ? "s" : ""} per week
          </p>
        </div>

        <button className="rounded-xl border border-[#374151] px-4 py-2 text-sm text-[#D1D5DB]">
          Edit Day
        </button>
      </div>

      <div className="mb-5 grid grid-cols-3 gap-3">
        <StatCard label="Exercises" value={session.exercises.length} />
        <StatCard label="Total Sets" value={getTotalSets(session)} />
        <StatCard
          label="Est. Volume"
          value={`${getTotalVolume(session).toLocaleString()}`}
        />
      </div>

      <p className="mb-3 text-sm font-bold text-[#D1D5DB]">
        Your Plan & Next Session Recommendations
      </p>

      <div className="space-y-3">
        {session.exercises.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#374151] p-6 text-center text-[#D1D5DB]">
            Add exercises to see recommendations.
          </p>
        ) : (
          session.exercises.map((exercise) => {
            const next = getNextRecommendation(exercise);

            return (
              <div
                key={exercise.id}
                className="rounded-2xl border border-[#374151] bg-[#111827] p-4"
              >
                <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_1fr] md:items-center">
                  <div>
                    <p className="font-bold">{exercise.name}</p>
                    <p className="text-sm text-[#D1D5DB]">
                      {exercise.notes || "No notes"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#D1D5DB]">Last</p>
                    <p className="font-semibold">
                      {exercise.sets}x{exercise.reps} @ {exercise.weight} lbs
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#D1D5DB]">Next</p>
                    <p className="font-black text-[#F97316]">
                      {next.sets}x{next.reps} @ {next.weight} lbs
                    </p>
                    <p className="text-xs text-[#FDBA74]">{next.change}</p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function HistoryScreen({
  sessions,
  sessionsByWeek,
  setSelectedSessionId,
  setActiveView,
}: {
  sessions: WorkoutSession[];
  sessionsByWeek: Record<string, WorkoutSession[]>;
  setSelectedSessionId: (id: string) => void;
  setActiveView: (view: View) => void;
}) {
  return (
    <AppCard>
      <SectionHeader title="Workout History" />

      {sessions.length === 0 ? (
        <EmptyState
          eyebrow="History"
          title="No workouts saved yet"
          text="Once you save workouts, they will show up here grouped by week."
          button="Log Workout"
          onClick={() => setActiveView("log")}
        />
      ) : (
        <div className="space-y-5">
          {Object.entries(sessionsByWeek).map(([week, weekSessions]) => (
            <div
              key={week}
              className="rounded-2xl border border-[#374151] bg-[#111827] p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold">{week}</h3>
                <p className="text-sm font-bold text-green-400">
                  {weekSessions.length} completed
                </p>
              </div>

              <div className="space-y-2">
                {weekSessions.map((session) => (
                  <button
                    key={session.id}
                    onClick={() => {
                      setSelectedSessionId(session.id);
                      setActiveView("detail");
                    }}
                    className="w-full rounded-xl border border-[#374151] bg-[#1F2937] p-4 text-left transition hover:border-[#F97316]"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-[#D1D5DB]">
                          {formatDate(session.date)}
                        </p>
                        <p className="text-xl font-bold">{session.dayType}</p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm text-[#D1D5DB]">
                          {session.exercises.length} exercises
                        </p>
                        <p className="text-sm text-green-400">● Completed</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppCard>
  );
}

function WorkoutDetailScreen({
  session,
  setActiveView,
}: {
  session: WorkoutSession | null;
  setActiveView: (view: View) => void;
}) {
  if (!session) {
    return (
      <AppCard>
        <EmptyState
          eyebrow="Workout Detail"
          title="No workout selected"
          text="Open a workout from history first."
          button="Go to History"
          onClick={() => setActiveView("history")}
        />
      </AppCard>
    );
  }

  return (
    <AppCard>
      <div className="mb-5 flex items-center justify-between">
        <button
          onClick={() => setActiveView("history")}
          className="font-bold text-[#FDBA74]"
        >
          ← Back
        </button>

        <button className="rounded-xl border border-[#374151] px-4 py-2 text-sm text-[#D1D5DB]">
          Edit
        </button>
      </div>

      <SectionHeader title="Workout Detail" />

      <div className="mb-5">
        <h2 className="text-3xl font-bold">{session.dayType}</h2>
        <p className="text-[#D1D5DB]">{formatDate(session.date)}</p>
      </div>

      <div className="mb-5 grid grid-cols-3 gap-3">
        <StatCard label="Exercises" value={session.exercises.length} />
        <StatCard label="Total Sets" value={getTotalSets(session)} />
        <StatCard
          label="Est. Volume"
          value={`${getTotalVolume(session).toLocaleString()}`}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#374151]">
        <div className="grid grid-cols-[1.4fr_0.5fr_0.5fr_0.7fr_1fr] bg-[#111827] px-4 py-3 text-xs font-bold uppercase text-[#D1D5DB]">
          <p>Exercise</p>
          <p>Sets</p>
          <p>Reps</p>
          <p>Weight</p>
          <p>Notes</p>
        </div>

        {session.exercises.map((exercise) => (
          <div
            key={exercise.id}
            className="grid grid-cols-[1.4fr_0.5fr_0.5fr_0.7fr_1fr] border-t border-[#374151] px-4 py-4 text-sm"
          >
            <p className="font-bold">{exercise.name}</p>
            <p>{exercise.sets}</p>
            <p>{exercise.reps}</p>
            <p>{exercise.weight} lbs</p>
            <p className="text-[#D1D5DB]">{exercise.notes || "—"}</p>
          </div>
        ))}
      </div>
    </AppCard>
  );
}

function ProgressScreen() {
  return (
    <AppCard>
      <SectionHeader title="Progressive Overload" />

      <h2 className="mb-2 text-3xl font-bold">How Overload Works</h2>
      <p className="mb-6 max-w-2xl text-[#D1D5DB]">
        LiftLog checks your last workout and suggests whether to add reps, add
        weight, or reset reps after increasing weight.
      </p>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <RuleCard
          title="Add Reps"
          text="If you are below the top of your rep range, build reps first."
        />

        <RuleCard
          title="Add Weight"
          text="If you hit the top of the rep range, increase the load."
        />

        <RuleCard
          title="Reset Reps"
          text="After increasing weight, reset reps lower to keep progress realistic."
        />
      </div>

      <div className="rounded-2xl border border-[#374151] bg-[#111827] p-5">
        <h3 className="mb-4 text-xl font-bold">Example: Barbell Back Squat</h3>

        {[
          ["3x8 @ 135 lbs", "Room to grow", "3x10 @ 135 lbs", "+2 reps"],
          ["3x11 @ 135 lbs", "Close to top", "3x12 @ 135 lbs", "+1 rep"],
          ["3x12 @ 135 lbs", "Top range", "3x8 @ 140 lbs", "+5 lbs"],
        ].map(([last, status, next, change]) => (
          <div
            key={last}
            className="mb-3 grid gap-3 rounded-xl border border-[#374151] bg-[#1F2937] p-4 md:grid-cols-4"
          >
            <p>{last}</p>
            <p className="text-[#D1D5DB]">{status}</p>
            <p className="font-bold text-[#F97316]">{next}</p>
            <p className="text-[#FDBA74]">{change}</p>
          </div>
        ))}
      </div>
    </AppCard>
  );
}

function CoachScreen({
  chatMessages,
  chatInput,
  setChatInput,
  handleSendChat,
  isChatLoading,
}: {
  chatMessages: ChatMessage[];
  chatInput: string;
  setChatInput: (value: string) => void;
  handleSendChat: (e: React.FormEvent) => void;
  isChatLoading: boolean;
}) {
  return (
    <AppCard>
      <SectionHeader title="AI Coach" />

      <div className="mb-5">
        <h2 className="text-3xl font-bold">
          AI Coach{" "}
          <span className="rounded-md bg-[#F97316]/20 px-2 py-1 text-sm text-[#FDBA74]">
            BETA
          </span>
        </h2>
        <p className="mt-2 text-[#D1D5DB]">
          Ask questions about form, pain, programming, or recovery.
        </p>
      </div>

      <div className="mb-4 h-[480px] space-y-3 overflow-y-auto rounded-3xl border border-[#374151] bg-[#111827] p-4">
        {chatMessages.map((message, index) => (
          <div
            key={index}
            className={`max-w-[75%] rounded-2xl p-4 text-sm ${
              message.role === "user"
                ? "ml-auto bg-[#F97316] text-white"
                : "mr-auto bg-[#1F2937] text-[#F9FAFB]"
            }`}
          >
            {message.content}
          </div>
        ))}

        {isChatLoading && (
          <div className="mr-auto max-w-[75%] rounded-2xl bg-[#1F2937] p-4 text-sm text-[#D1D5DB]">
            Thinking...
          </div>
        )}
      </div>

      <form onSubmit={handleSendChat} className="flex gap-3">
        <input
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder="Ask: Why does my back hurt on RDLs?"
          className="flex-1 rounded-2xl border border-[#374151] bg-[#111827] px-4 py-4 text-white outline-none focus:border-[#F97316]"
        />

        <button className="rounded-2xl bg-[#F97316] px-6 py-4 font-black text-white hover:bg-[#EA580C]">
          Send
        </button>
      </form>
    </AppCard>
  );
}

function LatestWorkoutCard({ session }: { session?: WorkoutSession }) {
  return (
    <AppCard>
      <h2 className="mb-4 text-2xl font-bold">Latest Workout</h2>

      {!session ? (
        <p className="text-[#D1D5DB]">No workout saved yet.</p>
      ) : (
        <div>
          <p className="text-sm text-[#D1D5DB]">{formatDate(session.date)}</p>
          <p className="text-3xl font-bold">{session.dayType}</p>

          <div className="mt-5 grid grid-cols-3 gap-3">
            <StatCard label="Exercises" value={session.exercises.length} />
            <StatCard label="Sets" value={getTotalSets(session)} />
            <StatCard
              label="Volume"
              value={`${getTotalVolume(session).toLocaleString()}`}
            />
          </div>
        </div>
      )}
    </AppCard>
  );
}

function RecommendationList({ session }: { session: WorkoutSession }) {
  return (
    <div className="space-y-3">
      {session.exercises.map((exercise) => {
        const next = getNextRecommendation(exercise);

        return (
          <div
            key={exercise.id}
            className="rounded-2xl border border-[#374151] bg-[#111827] p-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-bold">{exercise.name}</p>
                <p className="text-sm text-[#D1D5DB]">
                  Last: {exercise.sets}x{exercise.reps} @ {exercise.weight} lbs
                </p>
              </div>

              <div className="text-right">
                <p className="font-black text-[#F97316]">
                  {next.sets}x{next.reps} @ {next.weight}
                </p>
                <p className="text-xs text-[#FDBA74]">{next.change}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function BottomNav({
  activeView,
  setActiveView,
}: {
  activeView: View;
  setActiveView: (view: View) => void;
}) {
  return (
    <nav className="fixed bottom-4 left-1/2 z-50 w-[calc(100%-32px)] max-w-5xl -translate-x-1/2 rounded-3xl border border-[#374151] bg-[#111827]/95 p-3 shadow-2xl backdrop-blur">
      <div className="grid grid-cols-5 gap-2">
        {navItems.map((item) => (
          <button
            key={item.view}
            onClick={() => setActiveView(item.view)}
            className={`flex flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold transition md:flex-row md:text-sm ${
              activeView === item.view
                ? "bg-[#F97316] text-white"
                : "text-[#D1D5DB] hover:bg-[#1F2937]"
            }`}
          >
            <span className="text-lg">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

function AppCard({ children }: { children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-[#374151] bg-[#1F2937] p-6 shadow-2xl">
      {children}
    </section>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <h2 className="text-sm font-black uppercase tracking-wide text-[#F9FAFB]">
        {title}
      </h2>
      <div className="h-px flex-1 bg-[#374151]" />
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-[#374151] bg-[#111827] p-4">
      <p className="text-xs text-[#D1D5DB]">{label}</p>
      <p className="font-black text-white">{value}</p>
    </div>
  );
}

function RuleCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-[#374151] bg-[#111827] p-5">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F97316] font-black text-white">
        +
      </div>
      <h3 className="mb-2 text-xl font-bold">{title}</h3>
      <p className="text-sm text-[#D1D5DB]">{text}</p>
    </div>
  );
}

function InputField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label>
      <span className="mb-1 block text-xs text-[#D1D5DB]">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[#374151] bg-[#0B1220] px-4 py-3 text-white outline-none focus:border-[#F97316]"
      />
    </label>
  );
}

function EmptyState({
  eyebrow,
  title,
  text,
  button,
  onClick,
}: {
  eyebrow: string;
  title: string;
  text: string;
  button: string;
  onClick: () => void;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-[#374151] bg-[#111827] p-8 text-center">
      <p className="mb-2 text-sm font-black uppercase tracking-[0.2em] text-[#F97316]">
        {eyebrow}
      </p>
      <h2 className="text-3xl font-black">{title}</h2>
      <p className="mx-auto mt-3 max-w-lg text-[#D1D5DB]">{text}</p>

      <button
        onClick={onClick}
        className="mt-6 rounded-2xl bg-[#F97316] px-5 py-3 font-black text-white hover:bg-[#EA580C]"
      >
        {button}
      </button>
    </div>
  );
}


function BarbellIcon({ small = false }: { small?: boolean }) {
  return (
    <div
      className={`flex items-center justify-center text-[#F97316] ${
        small ? "h-10 w-14" : "h-14 w-20"
      }`}
      aria-hidden="true"
    >
      <div className="flex items-center gap-1.5">
        <span
          className={`${
            small ? "h-7 w-1.5" : "h-10 w-2"
          } rounded-full bg-[#F97316]`}
        />
        <span
          className={`${
            small ? "h-5 w-1.5" : "h-7 w-2"
          } rounded-full bg-[#F97316]`}
        />
        <span
          className={`${
            small ? "h-1.5 w-6" : "h-2 w-8"
          } rounded-full bg-[#F97316]`}
        />
        <span
          className={`${
            small ? "h-5 w-1.5" : "h-7 w-2"
          } rounded-full bg-[#F97316]`}
        />
        <span
          className={`${
            small ? "h-7 w-1.5" : "h-10 w-2"
          } rounded-full bg-[#F97316]`}
        />
      </div>
    </div>
  );
}