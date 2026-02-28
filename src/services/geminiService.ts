import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function identifyFood(base64Image: string) {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Image,
          },
        },
        {
          text: "Identify the food in this image. Provide the name, estimated calories per cup, and a brief description. Return as JSON.",
        },
      ],
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          caloriesPerCup: { type: Type.NUMBER },
          description: { type: Type.STRING },
        },
        required: ["name", "caloriesPerCup", "description"],
      },
    },
  });

  return JSON.parse(response.text || "{}");
}

export async function generateMealPlan(userData: any, nearbyOptions: string[]) {
  const prompt = `
    Generate a daily meal plan for a student with the following profile:
    - Goals: ${userData.goals}
    - Dietary Restrictions: ${userData.dietary_restrictions}
    - School: ${userData.school}
    - Nearby Food Options: ${nearbyOptions.join(", ")}

    Include Breakfast, Lunch, and Dinner. For each meal, provide a food item, estimated calories, and why it fits their goals.
    Use "cups" for measurements where applicable.
    Return as JSON.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          meals: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, description: "Breakfast, Lunch, or Dinner" },
                item: { type: Type.STRING },
                calories: { type: Type.NUMBER },
                reason: { type: Type.STRING },
                measurement: { type: Type.STRING, description: "e.g. 1.5 cups" }
              },
              required: ["type", "item", "calories", "reason", "measurement"]
            }
          }
        },
        required: ["meals"]
      },
    },
  });

  return JSON.parse(response.text || "{}");
}
