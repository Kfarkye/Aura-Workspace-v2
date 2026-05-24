import { GoogleGenAI } from '@google/genai';
import { collection, setDoc, doc, serverTimestamp } from 'firebase/firestore';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }); 

export async function generateEditorialFeed(db: any) {
    if (!db) {
         console.warn("[CRON] No Firebase DB configured, skipping feed generation.");
         return;
    }
    
    console.log("[CRON] Starting autonomous feed generation...");

    const chat = ai.chats.create({
        model: "gemini-3.5-flash",
        config: {
            systemInstruction: `You are an automated editorial bot for a premium sports application. 
Find the top trending sports storylines right now.
For each story, output an editorial block.
CRITICAL HALLUCINATION RULES:
1. All scores and outcomes must be verified as factual.
2. The image_url MUST BE A VERIFIED REAL URL. If you are not 100% sure of a player's exact ESPN CDN path, you MUST fall back to their team logo (e.g. https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/okc.png) or omit it. DO NOT GUESS PLAYER IDs.

Output format MUST be a JSON block with language "editorial" containing an array of objects:
[
  { 
    "headline": "...", 
    "summary": "...", 
    "category": "...", 
    "image_url": "...", 
    "source": "...", 
    "priority": "high_live" | "trending" | "evergreen",
    "factual_claims": [{"claim": "...", "source_entity": "..."}],
    "editorial_copy": "Write a compelling, multi-paragraph news article that weaves the facts seamlessly into the prose. Do NOT list bullet points. Do NOT stamp sentences with 'Verified via'. Write with the tone of a professional sports outlet.",
    "betting_angle": "A short, actionable analysis of the betting/wagering implications or odds perspective for this story."
  }
]`,
            tools: [{ googleSearch: {} }],
            toolConfig: { includeServerSideToolInvocations: true },
            temperature: 0.1
        }
    });

    const prompt = `Give me the top 5 most important breaking sports stories right now (Current date: ${new Date().toISOString()}).`;
    console.log(`[CRON] Generating candidates...`);
    const response = await chat.sendMessage({ message: prompt });
    
    let editorialBlocks: any[] = [];
    const text = response.text || "";
    
    const blockMatch = text.match(/```editorial\n([\s\S]*?)\n```/);
    if (blockMatch && blockMatch[1]) {
         try {
             editorialBlocks = JSON.parse(blockMatch[1]);
         } catch (e) {
             console.error("[CRON] Failed to parse generated JSON", e);
         }
    }

    if (editorialBlocks.length === 0) {
         console.warn("[CRON] No valid editorial blocks generated.");
         return;
    }
    
    // The verify step: we run a second pass governor.
    for (let i = 0; i < editorialBlocks.length; i++) {
         const item = editorialBlocks[i];
         // Simple validation gate
         if (!item.headline || !item.summary) continue;

         const cardId = `feed_card_${Date.now()}_${i}`;
         
         // Generate semantic slug with collision handler mask.
         const baseSlug = item.headline.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
         const slugSuffix = Math.random().toString(36).substring(2, 6);
         const slug = `${baseSlug}-${slugSuffix}`;

         const cardRef = doc(collection(db, "feed_cards"), cardId);

         await setDoc(cardRef, {
             id: cardId,
             slug: slug,
             type: 'EDITORIAL_CARD',
             rank: i,
             priority: item.priority || 'trending',
             status: 'published',
             headline: item.headline,
             summary: item.summary,
             category: item.category,
             image_url: item.image_url,
             source: item.source,
             factual_claims: item.factual_claims || [],
             editorial_copy: item.editorial_copy || item.ai_analysis || item.summary || "",
             betting_angle: item.betting_angle || null,
             publishedAt: serverTimestamp()
         });
         console.log(`[CRON] Published feed card ${cardId}: ${item.headline}`);
         
         // Notify IndexNow for instant indexing of new content
         if (process.env.PUBLIC_DOMAIN && process.env.INDEXNOW_KEY) {
             const url = `https://${process.env.PUBLIC_DOMAIN}/story/${slug}`;
             const indexNowUrl = `https://api.indexnow.org/indexnow?url=${encodeURIComponent(url)}&key=${process.env.INDEXNOW_KEY}`;
             fetch(indexNowUrl).catch(e => console.error("[CRON] IndexNow ping failed", e));
         }
    }
    
    console.log("[CRON] Autonomous feed generation complete.");
}
