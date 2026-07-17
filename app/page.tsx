"use client";

import { useEffect, useMemo, useRef, useState } from "react";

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
  { view: "dashboard", label: "Home", icon: "⌂" },
  { view: "log", label: "Log", icon: "+" },
  { view: "history", label: "History", icon: "◴" },
  { view: "progress", label: "Progress", icon: "▥" },
  { view: "coach", label: "Coach", icon: "◉" },
];

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createBlankExercise(): ExerciseEntry {
  return {
    id: makeId(),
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

function getNextRecommendation(exercise: ExerciseEntry, previousCount: number) {
  const sets = Number(exercise.sets) || 0;
  const reps = Number(exercise.reps) || 0;
  const weight = Number(exercise.weight) || 0;
  const increment = getIncrement(exercise.name);

  if (previousCount === 0) {
    return {
      sets,
      reps,
      weight,
      change: "Repeat once",
      label: "Build consistency first",
    };
  }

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

function getPreviousCount(
  exercise: ExerciseEntry,
  currentSessionId: string,
  dayType: WorkoutDay,
  sessions: WorkoutSession[]
): number {
  const name = exercise.name.toLowerCase().trim();
  return sessions.filter(
    (s) =>
      s.id !== currentSessionId &&
      s.dayType === dayType &&
      s.exercises.some(
        (e) =>
          e.name.toLowerCase().trim() === name &&
          e.sets === exercise.sets &&
          e.reps === exercise.reps &&
          e.weight === exercise.weight
      )
  ).length;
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
  return `Week of ${formatter.format(start)} – ${formatter.format(end)}`;
}

export default function Home() {
  const [activeView, setActiveView] = useState<View>("log");
  const [selectedDay, setSelectedDay] = useState<WorkoutDay>("Leg Day");
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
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
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("liftlog-sessions");
    if (saved) setSessions(JSON.parse(saved));
  }, []);

  useEffect(() => {
    localStorage.setItem("liftlog-sessions", JSON.stringify(sessions));
  }, [sessions]);

  const latestSession = sessions[0];

  const selectedSession = useMemo(() => {
    if (!selectedSessionId) return latestSession || null;
    return (
      sessions.find((session) => session.id === selectedSessionId) || null
    );
  }, [selectedSessionId, sessions, latestSession]);

  const sessionsByWeek = useMemo(() => {
    return sessions.reduce<Record<string, WorkoutSession[]>>(
      (groups, session) => {
        const week = getWeekLabel(session.date);
        if (!groups[week]) groups[week] = [];
        groups[week].push(session);
        return groups;
      },
      {}
    );
  }, [sessions]);

  function updateExercise(
    id: string,
    field: keyof ExerciseEntry,
    value: string
  ) {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === id ? { ...ex, [field]: value } : ex))
    );
  }

  function addExercise() {
    setExercises((prev) => [...prev, createBlankExercise()]);
  }

  function removeExercise(id: string) {
    setExercises((prev) => prev.filter((ex) => ex.id !== id));
  }

  function saveWorkout() {
    const cleanedExercises = exercises.filter((ex) => ex.name.trim());
    if (cleanedExercises.length === 0) return;
    const session: WorkoutSession = {
      id: makeId(),
      date: new Date().toISOString(),
      dayType: selectedDay,
      daysPerWeek: 3,
      exercises: cleanedExercises,
    };
    setSessions((prev) => [session, ...prev]);
    setExercises([]);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  }

  async function handleSendChat(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const userMessage: ChatMessage = { role: "user", content: chatInput };
    const updatedMessages = [...chatMessages, userMessage];
    setChatMessages(updatedMessages);
    setChatInput("");
    setIsChatLoading(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages, workouts: sessions }),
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
    <div className="flex min-h-screen justify-center bg-[#060D1A] md:items-center md:py-8">
      <div className="relative flex h-screen w-full max-w-[430px] flex-col bg-[#0B1220] md:h-[780px] md:overflow-hidden md:rounded-[2.5rem] md:border md:border-[#374151] md:shadow-2xl">
        <AppHeader />

        {activeView === "coach" ? (
          <CoachScreen
            chatMessages={chatMessages}
            chatInput={chatInput}
            setChatInput={setChatInput}
            handleSendChat={handleSendChat}
            isChatLoading={isChatLoading}
          />
        ) : (
          <div className="no-scrollbar flex-1 overflow-y-auto">
            <div className="space-y-4 p-4 pb-6">
              {activeView === "dashboard" && (
                <DashboardScreen
                  latestSession={latestSession}
                  sessions={sessions}
                  setActiveView={setActiveView}
                />
              )}
              {activeView === "log" && (
                <LogWorkoutScreen
                  selectedDay={selectedDay}
                  setSelectedDay={setSelectedDay}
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
              {activeView === "progress" && (
                <ProgressScreen
                  latestSession={latestSession}
                  sessions={sessions}
                />
              )}
            </div>
          </div>
        )}

        {savedToast && (
          <div className="absolute bottom-20 left-4 right-4 z-50 flex items-center gap-3 rounded-2xl border border-[#374151] bg-[#1A2535] px-4 py-3 shadow-xl">
            <span className="text-green-400 text-base">✓</span>
            <p className="text-sm font-semibold text-white">Workout saved to your history!</p>
          </div>
        )}

        <BottomNav activeView={activeView} setActiveView={setActiveView} />
      </div>
    </div>
  );
}

function AppHeader() {
  return (
    <header className="flex shrink-0 items-center gap-2.5 border-b border-[#1F2937] px-4 py-3">
      <BarbellIcon small />
      <h1 className="text-xl font-black tracking-tight">
        LIFT<span className="text-[#F97316]">LOG</span>
      </h1>
    </header>
  );
}

function DashboardScreen({
  latestSession,
  sessions,
  setActiveView,
}: {
  latestSession?: WorkoutSession;
  sessions: WorkoutSession[];
  setActiveView: (view: View) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-[#D1D5DB]">
          Track. Progress. Overload.
        </p>
        <p className="mt-0.5 text-xs text-[#6B7280]">
          Log your lifts and get smart progression advice every session.
        </p>
      </div>

      <button
        onClick={() => setActiveView("log")}
        className="w-full rounded-2xl bg-[#F97316] py-4 text-base font-black text-white transition hover:bg-[#EA580C] active:bg-[#C2410C]"
      >
        + Log Workout
      </button>

      <LatestWorkoutCard session={latestSession} />

      <div className="rounded-2xl border border-[#374151] bg-[#1F2937] p-4">
        <h2 className="mb-3 font-bold">Smart Overload</h2>
        {!latestSession ? (
          <p className="text-sm text-[#9CA3AF]">
            Save a workout to see next-session recommendations.
          </p>
        ) : (
          <RecommendationList session={latestSession} sessions={sessions} />
        )}
      </div>

      <div className="rounded-2xl border border-[#374151] bg-[#1F2937] p-4">
        <h2 className="mb-3 font-bold">How It Works</h2>
        <ol className="space-y-2 text-sm text-[#9CA3AF]">
          <li>1. Choose a workout day type.</li>
          <li>2. Add exercises with sets, reps, and weight.</li>
          <li>3. Save the workout.</li>
          <li>4. Review automatic next-session recommendations.</li>
        </ol>
      </div>
    </div>
  );
}

function LogWorkoutScreen({
  selectedDay,
  setSelectedDay,
  exercises,
  updateExercise,
  addExercise,
  removeExercise,
  saveWorkout,
}: {
  selectedDay: WorkoutDay;
  setSelectedDay: (day: WorkoutDay) => void;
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
    <div className="space-y-4">
      <h2 className="font-bold">Log Workout</h2>

      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">
          Workout Day
        </p>
        <div className="no-scrollbar flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {workoutDays.map((day) => (
            <button
              key={day}
              onClick={() => setSelectedDay(day)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold transition ${
                selectedDay === day
                  ? "border-[#F97316] bg-[#F97316] text-white"
                  : "border-[#374151] bg-[#111827] text-[#9CA3AF] hover:border-[#F97316]/50"
              }`}
            >
              {day}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="font-bold">Exercises</h3>
        <button
          onClick={addExercise}
          className="rounded-xl border border-[#F97316] px-3 py-1.5 text-sm font-bold text-[#FDBA74] hover:bg-[#F97316]/10"
        >
          + Add
        </button>
      </div>

      {exercises.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#374151] bg-[#1F2937] p-6 text-center">
          <p className="font-semibold text-[#D1D5DB]">
            No exercises added yet.
          </p>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Tap + Add to start logging this workout.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {exercises.map((exercise, index) => (
            <div
              key={exercise.id}
              className="rounded-2xl border border-[#374151] bg-[#1F2937] p-3"
            >
              <div className="mb-2.5 flex gap-2">
                <input
                  value={exercise.name}
                  onChange={(e) =>
                    updateExercise(exercise.id, "name", e.target.value)
                  }
                  placeholder={`Exercise ${index + 1}`}
                  className="w-full rounded-xl border border-[#374151] bg-[#111827] px-3 py-2.5 font-bold text-white outline-none focus:border-[#F97316]"
                />
                <button
                  onClick={() => removeExercise(exercise.id)}
                  className="rounded-xl border border-red-900/60 px-3 text-red-400 hover:bg-red-950/30"
                >
                  ×
                </button>
              </div>

              <div className="mb-2 grid grid-cols-3 gap-2">
                <InputField
                  label="Sets"
                  value={exercise.sets}
                  onChange={(v) => updateExercise(exercise.id, "sets", v)}
                  placeholder="3"
                />
                <InputField
                  label="Reps"
                  value={exercise.reps}
                  onChange={(v) => updateExercise(exercise.id, "reps", v)}
                  placeholder="8"
                />
                <InputField
                  label="Weight"
                  value={exercise.weight}
                  onChange={(v) => updateExercise(exercise.id, "weight", v)}
                  placeholder="135"
                />
              </div>

              <InputField
                label="Notes"
                value={exercise.notes}
                onChange={(v) => updateExercise(exercise.id, "notes", v)}
                placeholder="Felt strong"
              />
            </div>
          ))}
        </div>
      )}

      <button
        onClick={saveWorkout}
        className="w-full rounded-2xl bg-[#F97316] py-4 text-base font-black text-white transition hover:bg-[#EA580C]"
      >
        Save Workout
      </button>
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
    <div className="space-y-4">
      <h2 className="font-bold">Workout History</h2>

      {sessions.length === 0 ? (
        <EmptyState
          eyebrow="History"
          title="No workouts saved yet"
          text="Once you save workouts, they will appear here grouped by week."
          button="Log Workout"
          onClick={() => setActiveView("log")}
        />
      ) : (
        <div className="space-y-5">
          {Object.entries(sessionsByWeek).map(([week, weekSessions]) => (
            <div key={week} className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">
                {week}
              </p>

              {weekSessions.map((session) => (
                <button
                  key={session.id}
                  onClick={() => {
                    setSelectedSessionId(session.id);
                    setActiveView("detail");
                  }}
                  className="w-full rounded-2xl border border-[#374151] bg-[#1F2937] p-3.5 text-left transition hover:border-[#F97316]"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-[#9CA3AF]">
                        {formatDate(session.date)}
                      </p>
                      <p className="font-bold">{session.dayType}</p>
                    </div>
                    <p className="text-xs text-[#9CA3AF]">
                      {session.exercises.length} exercises
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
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
      <EmptyState
        eyebrow="Workout Detail"
        title="No workout selected"
        text="Open a workout from history to view details."
        button="Go to History"
        onClick={() => setActiveView("history")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <button
        onClick={() => setActiveView("history")}
        className="text-sm font-bold text-[#FDBA74]"
      >
        ← Back to History
      </button>

      <div>
        <h2 className="text-xl font-bold">{session.dayType}</h2>
        <p className="text-sm text-[#9CA3AF]">{formatDate(session.date)}</p>
      </div>

      <div className="space-y-3">
        {session.exercises.map((exercise) => (
          <div
            key={exercise.id}
            className="rounded-2xl border border-[#374151] bg-[#1F2937] p-4"
          >
            <p className="mb-3 font-bold">{exercise.name}</p>
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-xs text-[#9CA3AF]">Sets</p>
                <p className="font-semibold">{exercise.sets || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-[#9CA3AF]">Reps</p>
                <p className="font-semibold">{exercise.reps || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-[#9CA3AF]">Weight</p>
                <p className="font-semibold">
                  {exercise.weight ? `${exercise.weight} lbs` : "—"}
                </p>
              </div>
            </div>
            {exercise.notes && (
              <p className="mt-2.5 border-t border-[#374151] pt-2.5 text-xs text-[#9CA3AF]">
                {exercise.notes}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ProgressScreen({
  latestSession,
  sessions,
}: {
  latestSession?: WorkoutSession;
  sessions: WorkoutSession[];
}) {
  const [howOpen, setHowOpen] = useState(false);
  const [exOpen, setExOpen] = useState(false);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-bold">Progress</h2>
        <p className="mt-0.5 text-sm text-[#9CA3AF]">
          Your next steps based on your latest workout.
        </p>
      </div>

      {!latestSession ? (
        <EmptyState
          eyebrow="Progress"
          title="No workouts yet"
          text="Log a workout to see your next-session recommendations here."
          button="Log Workout"
          onClick={() => {}}
        />
      ) : (
        <>
          <div className="rounded-2xl border border-[#374151] bg-[#1F2937] px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">
              Latest Workout
            </p>
            <p className="mt-0.5 font-bold">{latestSession.dayType}</p>
            <p className="text-xs text-[#6B7280]">
              {formatDate(latestSession.date)}
            </p>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">
              Next Recommendations
            </p>
            <div className="space-y-2">
              {latestSession.exercises.map((exercise) => {
                const previousCount = getPreviousCount(
                  exercise,
                  latestSession.id,
                  latestSession.dayType,
                  sessions
                );
                const next = getNextRecommendation(exercise, previousCount);
                return (
                  <div
                    key={exercise.id}
                    className="rounded-2xl border border-[#374151] bg-[#1F2937] p-3.5"
                  >
                    <p className="mb-2 font-bold">{exercise.name}</p>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-[#9CA3AF]">Last</p>
                        <p className="text-sm">
                          {exercise.sets}x{exercise.reps} @{" "}
                          {exercise.weight} lbs
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-[#9CA3AF]">Next</p>
                        <p className="text-sm font-black text-[#F97316]">
                          {next.sets}x{next.reps} @ {next.weight} lbs
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between border-t border-[#374151] pt-2">
                      <span className="text-xs text-[#FDBA74]">
                        {next.change}
                      </span>
                      <span className="text-xs text-[#6B7280]">
                        {next.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      <button
        onClick={() => setHowOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-2xl border border-[#374151] bg-[#1F2937] px-4 py-3 text-left"
      >
        <span className="text-sm font-bold">How LiftLog Decides</span>
        <span className="text-sm text-[#F97316]">{howOpen ? "−" : "+"}</span>
      </button>
      {howOpen && (
        <div className="-mt-2 rounded-b-2xl border border-t-0 border-[#374151] bg-[#111827] px-4 pb-4 pt-3">
          <ul className="space-y-2 text-sm text-[#D1D5DB]">
            <li>
              <span className="font-bold text-white">Below 10 reps</span> —
              add 2 reps next session.
            </li>
            <li>
              <span className="font-bold text-white">10–11 reps</span> — add
              1 rep next session.
            </li>
            <li>
              <span className="font-bold text-white">12+ reps</span> — add
              weight and reset reps to 8.
            </li>
          </ul>
        </div>
      )}

      <button
        onClick={() => setExOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-2xl border border-[#374151] bg-[#1F2937] px-4 py-3 text-left"
      >
        <span className="text-sm font-bold">Example Timeline</span>
        <span className="text-sm text-[#F97316]">{exOpen ? "−" : "+"}</span>
      </button>
      {exOpen && (
        <div className="-mt-2 rounded-b-2xl border border-t-0 border-[#374151] bg-[#111827] px-4 pb-4 pt-3">
          <div className="space-y-2">
            {[
              ["Week 1", "3x8 @ 135 lbs", ""],
              ["Week 2", "3x10 @ 135 lbs", "+2 reps"],
              ["Week 3", "3x12 @ 135 lbs", "+1 rep"],
              ["Week 4", "3x8 @ 140 lbs", "+5 lbs"],
            ].map(([week, set, change]) => (
              <div
                key={week}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-[#9CA3AF]">{week}</span>
                <span className="font-semibold">{set}</span>
                {change ? (
                  <span className="text-xs text-[#FDBA74]">{change}</span>
                ) : (
                  <span className="text-xs text-[#374151]">—</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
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
  handleSendChat: (e: React.SyntheticEvent<HTMLFormElement>) => void;
  isChatLoading: boolean;
}) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden px-4 pb-4 pt-3">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="font-bold">AI Coach</h2>
        <span className="rounded bg-[#F97316]/20 px-1.5 py-0.5 text-xs font-bold text-[#FDBA74]">
          BETA
        </span>
        <p className="ml-1 text-xs text-[#6B7280]">
          Ask about form, pain, or programming
        </p>
      </div>

      <div className="no-scrollbar mb-3 min-h-0 flex-1 overflow-y-auto rounded-2xl border border-[#374151] bg-[#111827] p-3">
        <div className="space-y-3">
          {chatMessages.map((message, index) => (
            <div
              key={index}
              className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${
                message.role === "user"
                  ? "ml-auto bg-[#F97316] text-white"
                  : "mr-auto bg-[#1F2937] text-[#F9FAFB]"
              }`}
            >
              {message.content}
            </div>
          ))}

          {isChatLoading && (
            <div className="mr-auto max-w-[80%] rounded-2xl bg-[#1F2937] px-4 py-3 text-sm text-[#9CA3AF]">
              Thinking...
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      <form onSubmit={handleSendChat} className="flex gap-2">
        <input
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder="Ask about form, pain, or programming..."
          className="flex-1 rounded-2xl border border-[#374151] bg-[#111827] px-4 py-3 text-sm text-white outline-none focus:border-[#F97316]"
        />
        <button
          type="submit"
          className="rounded-2xl bg-[#F97316] px-5 py-3 font-black text-white hover:bg-[#EA580C]"
        >
          ↑
        </button>
      </form>
    </div>
  );
}

function LatestWorkoutCard({ session }: { session?: WorkoutSession }) {
  return (
    <div className="rounded-2xl border border-[#374151] bg-[#1F2937] p-4">
      <h2 className="mb-3 font-bold">Latest Workout</h2>
      {!session ? (
        <p className="text-sm text-[#9CA3AF]">No workout saved yet.</p>
      ) : (
        <div>
          <p className="text-xs text-[#9CA3AF]">{formatDate(session.date)}</p>
          <p className="text-xl font-bold">{session.dayType}</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <StatCard label="Exercises" value={session.exercises.length} />
            <StatCard label="Sets" value={getTotalSets(session)} />
            <StatCard
              label="Volume"
              value={getTotalVolume(session).toLocaleString()}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function RecommendationList({
  session,
  sessions,
}: {
  session: WorkoutSession;
  sessions: WorkoutSession[];
}) {
  return (
    <div className="space-y-2">
      {session.exercises.map((exercise) => {
        const previousCount = getPreviousCount(
          exercise,
          session.id,
          session.dayType,
          sessions
        );
        const next = getNextRecommendation(exercise, previousCount);
        return (
          <div
            key={exercise.id}
            className="rounded-xl border border-[#374151] bg-[#111827] p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold">{exercise.name}</p>
                <p className="text-xs text-[#9CA3AF]">
                  Last: {exercise.sets}x{exercise.reps} @ {exercise.weight} lbs
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-black text-[#F97316]">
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
  const navView = activeView === "detail" ? "history" : activeView;

  return (
    <nav className="shrink-0 border-t border-[#1F2937] bg-[#0B1220] px-2 py-2">
      <div className="grid grid-cols-5 gap-1">
        {navItems.map((item) => (
          <button
            key={item.view}
            onClick={() => setActiveView(item.view)}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2 transition ${
              navView === item.view
                ? "text-[#F97316]"
                : "text-[#6B7280] hover:text-[#D1D5DB]"
            }`}
          >
            <span className="text-base">{item.icon}</span>
            <span className="text-[10px] font-bold">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

function StatCard({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-xl border border-[#374151] bg-[#111827] p-3">
      <p className="text-xs text-[#9CA3AF]">{label}</p>
      <p className="font-black text-white">{value}</p>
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
      <span className="mb-1 block text-xs text-[#9CA3AF]">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[#374151] bg-[#111827] px-3 py-2 text-sm text-white outline-none focus:border-[#F97316]"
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
    <div className="rounded-2xl border border-dashed border-[#374151] bg-[#1F2937] p-6 text-center">
      <p className="mb-1 text-xs font-black uppercase tracking-widest text-[#F97316]">
        {eyebrow}
      </p>
      <h2 className="text-lg font-black">{title}</h2>
      <p className="mx-auto mt-2 max-w-xs text-sm text-[#9CA3AF]">{text}</p>
      <button
        onClick={onClick}
        className="mt-4 rounded-2xl bg-[#F97316] px-5 py-2.5 text-sm font-black text-white hover:bg-[#EA580C]"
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
        small ? "h-8 w-12" : "h-14 w-20"
      }`}
      aria-hidden="true"
    >
      <div className="flex items-center gap-1">
        <span
          className={`${
            small ? "h-6 w-1.5" : "h-10 w-2"
          } rounded-full bg-[#F97316]`}
        />
        <span
          className={`${
            small ? "h-4 w-1.5" : "h-7 w-2"
          } rounded-full bg-[#F97316]`}
        />
        <span
          className={`${
            small ? "h-1 w-5" : "h-2 w-8"
          } rounded-full bg-[#F97316]`}
        />
        <span
          className={`${
            small ? "h-4 w-1.5" : "h-7 w-2"
          } rounded-full bg-[#F97316]`}
        />
        <span
          className={`${
            small ? "h-6 w-1.5" : "h-10 w-2"
          } rounded-full bg-[#F97316]`}
        />
      </div>
    </div>
  );
}
