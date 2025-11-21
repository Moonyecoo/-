
import { GoogleGenAI, Type } from "@google/genai";
import { GameLevel, OptionPayload, ArtStyle, BilingualText, PageData, StoryPagePlan } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper to translate initial keyword
export const translateStartWord = async (word: string): Promise<BilingualText> => {
  const prompt = `
    Translate the word "${word}" into English and Chinese (Simplified). 
    Return JSON format with keys "en" and "zh". 
    If the word is already English, keep "en" as is and provide "zh".
    If the word is Chinese, keep "zh" as is and provide "en".
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            en: { type: Type.STRING },
            zh: { type: Type.STRING },
          },
          required: ["en", "zh"]
        },
      },
    });
    
    const text = response.text;
    if (!text) throw new Error("No translation text returned");
    return JSON.parse(text) as BilingualText;
  } catch (error) {
    console.error("Translation Error:", error);
    return { en: word, zh: word }; // Fallback
  }
};

// NEW: Helper to pre-generate the full 10-page story plan
export const generateStoryPlan = async (keyword: string): Promise<StoryPagePlan[]> => {
  const prompt = `
    You are a professional children's book author.
    Task: Write a complete, cohesive, and creative story about "${keyword}".
    Constraints:
    1. The story must be exactly 10 pages long.
    2. Total story length should be around 300-500 words.
    3. The story must have a clear beginning, middle, and end.
    4. Return a JSON array of 10 objects.
    
    For each page object, provide:
    - "pageNumber": Integer (1-10)
    - "title": Short title for the scene (English & Chinese).
    - "plot": A detailed summary of what happens on this page (English & Chinese). This will guide the writing process.
    - "keySubject": The main noun/subject of this specific page (English & Chinese).
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              pageNumber: { type: Type.INTEGER },
              title: { 
                type: Type.OBJECT,
                properties: { en: { type: Type.STRING }, zh: { type: Type.STRING } },
                required: ["en", "zh"]
              },
              plot: { 
                type: Type.OBJECT,
                properties: { en: { type: Type.STRING }, zh: { type: Type.STRING } },
                required: ["en", "zh"]
              },
              keySubject: { 
                type: Type.OBJECT,
                properties: { en: { type: Type.STRING }, zh: { type: Type.STRING } },
                required: ["en", "zh"]
              },
            },
            required: ["pageNumber", "title", "plot", "keySubject"]
          },
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("No story plan returned");
    return JSON.parse(text) as StoryPagePlan[];
  } catch (error) {
    console.error("Story Plan Error:", error);
    // Fallback plan
    return Array.from({ length: 10 }, (_, i) => ({
      pageNumber: i + 1,
      title: { en: `Chapter ${i + 1}`, zh: `第 ${i + 1} 章` },
      plot: { en: "The adventure continues...", zh: "冒险继续..." },
      keySubject: { en: keyword, zh: keyword }
    }));
  }
};

// Helper to format history for context
const formatHistory = (history: PageData[]): string => {
  if (history.length === 0) return "No previous story.";
  return history.map((page, i) => `Page ${i + 1}: ${page.sentence.en}`).join("\n");
};

// Helper to get prompt instruction based on level
const getPromptForLevel = (
  level: GameLevel, 
  currentSentence: string, 
  keyword: string, 
  history: PageData[],
  currentPlan?: StoryPagePlan
): string => {
  const planContext = currentPlan 
    ? `Target Plot for THIS Page: "${currentPlan.plot.en}". \nKey Subject: "${currentPlan.keySubject.en}".\nEnsure the options guide the user to fulfill this plot.` 
    : "Continue the story logically.";

  switch (level) {
    case GameLevel.Start: // Level 0 -> Choosing Keyword for NEW Page
      return `
        We are starting Page ${currentPlan?.pageNumber || 'Next'} of the story.
        ${planContext}
        Previous Story Context:
        ${formatHistory(history)}
        
        Task: Suggest 3 options for the main Subject/Keyword of this page. 
        They should be based on the 'Key Subject' (${currentPlan?.keySubject.en}) or closely related variations.
        Question: "Who or what is the focus of this scene?"
      `;
    case GameLevel.Noun: // Level 1 -> Choosing Adjective
      return `
        ${planContext}
        Current word: "${keyword}". 
        Task: Describe it to fit the scene. Provide 3 adjective phrases + quantifier (e.g., "A brave", "The lonely").
        Question: "What kind of ${keyword} is it?"
      `;
    case GameLevel.Adjective: // Level 2 -> Choosing Location
      return `
        ${planContext}
        Current sentence: "${currentSentence}". 
        Task: Set the scene. Provide 3 locations that match the plot.
        Question: "Where is this happening?"
      `;
    case GameLevel.Location: // Level 3 -> Choosing Action
      return `
        ${planContext}
        Current sentence: "${currentSentence}". 
        Task: What happens? Provide 3 actions that drive the plot forward.
        Question: "What is it doing?"
      `;
    case GameLevel.Action: // Level 4 -> Choosing Time/Atmosphere
      return `
        ${planContext}
        Current sentence: "${currentSentence}". 
        Task: Add atmosphere or time. Provide 3 options.
        Question: "When is this or what is the vibe?"
      `;
    case GameLevel.Time: // Level 5 -> Choosing Rhetoric/Ending
      return `
        ${planContext}
        Current sentence: "${currentSentence}". 
        Task: Finish this page's text. Provide 3 rhetorical endings, emotions, or transitions to the next page.
        Question: "How does this scene feel or end?"
      `;
    default:
      return "";
  }
};

export const generateStoryOptions = async (
  level: GameLevel,
  currentSentence: string,
  keyword: string,
  history: PageData[] = [],
  currentPlan?: StoryPagePlan // New Parameter
): Promise<OptionPayload> => {
  if (level >= GameLevel.Finished) {
    return { options: [], question: { en: "Story complete!", zh: "故事完成！" } };
  }

  const promptInstruction = getPromptForLevel(level, currentSentence, keyword, history, currentPlan);
  
  const prompt = `
    You are a creative writing assistant for children. 
    Context: We are writing a 10-page storybook.
    ${promptInstruction}
    
    Return JSON format with:
    - "options": Array of 3 objects. Each object must have "en" (English text) and "zh" (Chinese Simplified translation). 
       Max 8 words per option (allow slightly longer phrases for better story flow).
    - "question": Object with "en" and "zh" versions of a short, encouraging question.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            options: {
              type: Type.ARRAY,
              items: { 
                type: Type.OBJECT,
                properties: {
                  en: { type: Type.STRING },
                  zh: { type: Type.STRING }
                },
                required: ["en", "zh"]
              },
            },
            question: { 
              type: Type.OBJECT,
              properties: {
                  en: { type: Type.STRING },
                  zh: { type: Type.STRING }
              },
              required: ["en", "zh"]
            },
          },
          required: ["options", "question"]
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("No text returned");
    return JSON.parse(text) as OptionPayload;

  } catch (error) {
    console.error("Text Gen Error:", error);
    // Fallback
    return {
      options: [
        { en: "Option A", zh: "选项 A" },
        { en: "Option B", zh: "选项 B" },
        { en: "Option C", zh: "选项 C" }
      ],
      question: { en: "What next?", zh: "接下来？" },
    };
  }
};

const getStylePrompt = (style: ArtStyle): string => {
  switch (style) {
    case 'Watercolor': return "soft watercolor painting style, pastel colors, dreamy texture, artistic, white paper background texture";
    case 'Crayon': return "child's crayon drawing style, textured, rough wax lines, playful, on paper texture";
    case '3D Clay': return "3D claymation style, plasticine texture, miniature photography feel, soft lighting, cute";
    case 'Pixel Art': return "pixel art style, 8-bit, retro game aesthetic, vibrant colors, clean lines";
    case 'Cartoon':
    default:
      return "cute cartoon style, vibrant colors, flat design, simple shapes, vector art aesthetic";
  }
};

export const generateStoryImage = async (
  sentence: string, 
  style: ArtStyle,
  referenceImageBase64?: string | null
): Promise<string | null> => {
  const styleDesc = getStylePrompt(style);
  
  const parts: any[] = [];

  if (referenceImageBase64) {
    const base64Data = referenceImageBase64.split(',')[1];
    parts.push({
      inlineData: {
        mimeType: 'image/png',
        data: base64Data
      }
    });
    parts.push({
      text: `Generate a new storybook illustration page.
      Scene Description: "${sentence}".
      Style: ${styleDesc}.
      IMPORTANT: Keep the MAIN CHARACTER (appearance, colors, features) EXACTLY the same as the provided reference image. 
      The reference image defines the protagonist. Place them in the new context described.`
    });
  } else {
    parts.push({
      text: `Children's book illustration. 
      Subject: ${sentence}.
      Style: ${styleDesc}.
      Design constraint: Create a clear, iconic character design. The character should be the main focus.`
    });
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: { parts },
      config: {
        imageConfig: {
            aspectRatio: "1:1",
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
    }
    return null;
  } catch (error) {
    console.error("Image Gen Error:", error);
    return null; 
  }
};
