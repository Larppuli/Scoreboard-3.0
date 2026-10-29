import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

export async function generateMonthlySummary(monthName: string, gameStats: unknown) {
  const prompt = `
    You are an entertaining sports journalist writing for a casual gaming league among friends.
    Write a fun, engaging 3-paragraph recap for the month of ${monthName}.

    Here is the raw match and standings data for the month:
    ${JSON.stringify(gameStats, null, 2)}

    Guidelines:
    - Highlight the monthly MVP (highest win rate / points earned).
    - Mention major upsets, win streaks, or notable rivalry moments.
    - End with a short hype sentence for the upcoming month.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });

  return response.text;
}