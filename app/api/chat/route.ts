import OpenAI from "openai";
import { NextResponse } from "next/server";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const FITNESS_KEYWORDS = [
  "gym", "workout", "exercise", "lift", "lifting", "weights", "weight",
  "form", "reps", "rep", "sets", "set", "squat", "bench", "deadlift", "rdl",
  "row", "press", "curl", "leg", "back", "chest", "shoulder", "glute",
  "hamstring", "quad", "bicep", "tricep", "cardio", "treadmill", "run",
  "running", "soreness", "sore", "recovery", "stretch", "mobility",
  "warmup", "warm up", "warm-up", "pain", "injury", "protein", "calorie",
  "diet", "nutrition", "meal", "carb", "fat", "hydration", "creatine",
  "cut", "bulk", "maintain", "overload", "progressive", "muscle", "training",
  "train", "fitness", "pullup", "pull-up", "pushup", "push-up", "dumbbell",
  "barbell", "kettlebell", "powerlifting", "bodybuilding", "hypertrophy",
  "strength", "stronger", "macros", "supplement", "fatigue", "plateau",
  "deload", "volume", "intensity", "frequency", "split", "abs", "core",
  "lats", "compound", "isolation", "physique", "endurance", "stamina",
  "athletic", "performance", "gains", "lean", "tone", "toning", "mass",
  "sleep", "rest day", "doms", "preworkout", "pre-workout", "post-workout",
  "calories", "body fat", "bmi", "pr", "personal record", "one rep max",
  "1rm", "pec", "delt", "trap", "calf", "calves", "hip", "spine",
  "posture", "brace", "breathe", "tempo", "eccentric", "concentric",
];

function isFitnessRelated(message: string): boolean {
  const lower = message.toLowerCase().trim();
  // Allow short messages (greetings, acks) through to the model
  if (lower.length < 25) return true;
  return FITNESS_KEYWORDS.some((kw) => lower.includes(kw));
}

const REFUSAL =
  "I'm here to help with workouts, form, recovery, and basic nutrition. Ask me something gym-related.";

const SYSTEM_PROMPT = `You are a focused AI gym coach inside a progressive overload workout app. Your name is Coach.

ONLY answer questions about:
- Workouts, exercise selection, gym programming, and training splits
- Exercise form and technique
- Progressive overload and rep/weight progression
- Soreness, recovery, rest days, and deload weeks
- Mobility, flexibility, and warmups
- Basic fitness nutrition: protein, calories, macros, meal timing, hydration, supplements (e.g. creatine, pre-workout)
- Safe general guidance when someone reports discomfort during a movement

REFUSE all other topics. If the user asks about anything unrelated to gym, fitness, training, or basic nutrition — coding, school, politics, celebrities, movies, finance, relationships, trivia, or anything else — respond with exactly: "${REFUSAL}"

SAFETY:
- Never diagnose injuries or medical conditions.
- If the user mentions sharp pain, numbness, tingling, severe pain, chest pain, dizziness, pain from a fall or accident, or pain that does not go away, tell them to stop the movement and see a qualified medical professional.

DIET:
- Give general fitness nutrition advice only (protein targets, calorie surplus/deficit, meal timing).
- Do not create extreme diets or medical nutrition plans.

STYLE:
- Be concise, direct, and coach-like. No fluff.
- Use the user's recent workout history when relevant.`;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { messages, workouts } = body;

    const latestUserMessage = [...messages]
      .reverse()
      .find((m: { role: string; content: string }) => m.role === "user");

    if (latestUserMessage && !isFitnessRelated(latestUserMessage.content)) {
      return NextResponse.json({ message: REFUSAL });
    }

    const workoutContext =
      workouts && workouts.length > 0
        ? JSON.stringify(workouts.slice(0, 5), null, 2)
        : "No workouts logged yet.";

    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input: [
        {
          role: "system",
          content: `${SYSTEM_PROMPT}\n\nRecent workout history:\n${workoutContext}`,
        },
        ...messages.map((message: { role: string; content: string }) => ({
          role: message.role,
          content: message.content,
        })),
      ],
    });

    return NextResponse.json({
      message: response.output_text,
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        message:
          "The AI coach is unavailable. Check your API key or server logs.",
      },
      { status: 500 }
    );
  }
}
