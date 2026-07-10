import OpenAI from "openai";
import { NextResponse } from "next/server";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { messages, workouts } = body;

    const workoutContext =
      workouts && workouts.length > 0
        ? JSON.stringify(workouts.slice(0, 5), null, 2)
        : "No workouts logged yet.";

    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input: [
        {
          role: "system",
          content: `
You are an AI gym coach inside a progressive overload workout app.

Your job:
- Give concise, practical lifting advice.
- Help with form, programming, soreness, exercise selection, and progressive overload.
- Use the user's recent workout history when helpful.
- Do not diagnose injuries.
- If the user mentions sharp pain, numbness, tingling, severe pain, pain after an accident, or pain that does not improve, recommend stopping the movement and seeing a qualified medical professional.
- Keep answers friendly, clear, and useful.

Recent workout history:
${workoutContext}
          `,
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
        message: "The AI coach is unavailable. Check your API key or server logs.",
      },
      { status: 500 }
    );
  }
}