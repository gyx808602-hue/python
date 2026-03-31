import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateLessonContent(topicTitle: string, phaseTitle: string) {
  const prompt = `你是一个资深的 Python 编程导师。请为初学者编写一份关于 "${phaseTitle}" 阶段中 "${topicTitle}" 的详细教程。
  要求：
  1. 循序渐进，通俗易懂，语气鼓励。
  2. 包含核心概念解释。
  3. 提供清晰、有注释的 Python 代码示例。
  4. 包含常见的易错点或最佳实践。
  5. 使用 Markdown 格式输出。不要包含最外层的 \`\`\`markdown 标签，直接输出内容。`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: prompt,
    });
    return response.text || "生成内容失败，请重试。";
  } catch (error) {
    console.error("Error generating lesson content:", error);
    return "抱歉，生成课程内容时发生错误。请稍后重试。";
  }
}

export async function askTutor(topic: string, history: {role: 'user' | 'model', text: string}[]) {
  const contents = history.map(msg => ({
    role: msg.role,
    parts: [{ text: msg.text }]
  }));

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: contents,
      config: {
        systemInstruction: `你是一个友好的 Python 编程导师。当前学生正在学习的主题是：${topic}。请针对学生的问题给出专业、耐心、易懂的解答。如果包含代码，请使用 Markdown 格式。`
      }
    });
    return response.text || "抱歉，我无法回答这个问题。";
  } catch (error) {
    console.error("Error asking tutor:", error);
    return "抱歉，与导师通信时发生错误。请稍后重试。";
  }
}
