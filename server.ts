import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { handleSportsQuery } from './src/server/sharp-sports-handler';
import { AuraArtifact, AuraChatResponse } from './src/types/aura';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, onSnapshot, doc, updateDoc, getDocs, orderBy, limit, getDoc } from 'firebase/firestore';
import fs from 'fs';

import { handleWinProbabilityQuery } from './src/server/win-probability-handler';
import { handlePlayerPropQuery } from './src/server/player-prop-handler';
import { generateEditorialFeed } from './src/server/cron-feed-generator';

let firebaseConfig: any;
try {
    firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
} catch (e) {
    console.error("Provide firebase-applet-config.json");
}

const firebaseApp = firebaseConfig ? initializeApp(firebaseConfig) : null;
const db = firebaseApp ? getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId) : null;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }); // Ensure GEMINI_API_KEY is available

const sportsToolDeclaration = {
    name: "delegate_sports_query",
    description: "Fetches live or scheduled sports data for a specific team or league on a specific date.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            team: {
                type: Type.STRING,
                description: "Canonical team abbreviation or name, e.g., LAL, NYY, Lakers"
            },
            league: {
                type: Type.STRING,
                description: "Sports league, e.g., nba, nfl, mlb, nhl"
            },
            date: {
                type: Type.STRING,
                description: "Date in YYYYMMDD format. Extract exactly in this format based on user temporal request (e.g. today, yesterday)."
            },
            include_odds: {
                type: Type.BOOLEAN,
                description: "Set to true if the user explicitly asks for odds, lines, spread, moneyline, or betting information."
            }
        },
        required: ["league"] // League is generally required to avoid ambiguity
    }
};

const winProbabilityToolDeclaration = {
    name: "get_win_probability",
    description: "Fetches play-by-play win probability data for a specific live or finished game. Use this when the user asks for exact momentum shifts or win probability charts.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            team: {
                type: Type.STRING,
                description: "The sports team name or abbreviation to fetch the win probability chart for (e.g., Yankees, NYY)"
            },
            league: {
                type: Type.STRING,
                description: "Sports league, e.g., mlb, nba"
            }
        },
        required: ["team"]
    }
};

const playerPropToolDeclaration = {
    name: "get_player_props",
    description: "Fetches live player statistics and fuses them with betting prop lines (over/under) for star players in a specific game.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            team: {
                type: Type.STRING,
                description: "The sports team name or abbreviation to fetch player performance props for (e.g., Yankees, NYY)"
            },
            league: {
                type: Type.STRING,
                description: "Sports league, e.g., mlb, nba"
            }
        },
        required: ["team"]
    }
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'live', engine: 'AURA_CORE' });
  });

  async function processIntent(message: string, history: any[]): Promise<AuraArtifact[]> {
      const chat = ai.chats.create({
          model: "gemini-3.5-flash", 
          history: history ? history.map((h: any) => ({ role: h.role, parts: [{ text: h.content }] })) : undefined,
          config: {
              systemInstruction: `You are a specialized Sports and Betting Orchestrator Assistant. You help users find live and historical sports data, matchups, scores, and team details. 
If they ask a normal conversational question, answer it helpfully! 
When the user asks for sports data you MUST extract parameters in canonical format and trigger the appropriate tool.
If a temporal context is clearly provided in the query (like "yesterday", "last week", or a specific date), parse it to YYYYMMDD format exactly. If no temporal context is provided (e.g., "How did the Knicks do?", "Lakers score", "today"), DO NOT provide a date parameter at all. Let the tool default to live data.

When the user asks for sharp analysis or betting angles, YOU MUST output the analysis using a JSON code block with the language "bettingangles". USE Google Search to find real, vivid high-resolution player headshots or team logos (e.g. ESPN CDN links like https://a.espncdn.com/i/headshots/nba/players/full/1966.png) to include in the payload.
Example:
\`\`\`bettingangles
[
  {
    "title": "Alcaraz Rest Disadvantage",
    "description": "Playing 3 days in a row...",
    "edge": "High",
    "odds": "+120",
    "recommendation": "Fade Alcaraz",
    "image_url": "https://a.espncdn.com/i/headshots/tennis/players/full/300366.png"
  }
]
\`\`\`

When the user asks for an editorial front page, trending storylines, or top sports news, YOU MUST use the Google Search tool to find the top trending sports news across leagues. Output the news using a JSON code block with the language "editorial". USE Google Search to find real, vivid high-resolution images for each story.
Example:
\`\`\`editorial
[
  {
    "headline": "Knicks Hold Commanding 2-0 Lead Over Pacers",
    "summary": "Jalen Brunson's heroic performance despite injury scares fuels the Knicks to a gritty win...",
    "category": "NBA Playoffs",
    "image_url": "https://a.espncdn.com/i/headshots/nba/players/full/3934672.png",
    "source": "ESPN"
  }
]
\`\`\`

Current Date Context: ${new Date().toISOString().split('T')[0].replace(/-/g, '')}`,
              tools: [{ functionDeclarations: [sportsToolDeclaration, winProbabilityToolDeclaration, playerPropToolDeclaration] }, { googleSearch: {} }],
              toolConfig: { includeServerSideToolInvocations: true },
              temperature: 0.7
          }
      });

      const response = await chat.sendMessage({ message });
      let emitArtifacts: AuraArtifact[] = [];

      if (response.functionCalls && response.functionCalls.length > 0) {
          for (const call of response.functionCalls) {
              console.log(`[AURA] Tool Triggered: ${call.name} with params `, call.args);
              if (call.name === "delegate_sports_query") {
                   const artifact = await handleSportsQuery(call.args as any);
                   emitArtifacts.push(artifact);
              } else if (call.name === "get_win_probability") {
                   const artifact = await handleWinProbabilityQuery(call.args as any);
                   emitArtifacts.push(artifact);
              } else if (call.name === "get_player_props") {
                   const artifact = await handlePlayerPropQuery(call.args as any);
                   emitArtifacts.push(artifact);
              }
          }
      }

      if (emitArtifacts.length === 0) {
          let chunks: any[] = [];
          if (response.candidates?.[0]?.groundingMetadata?.groundingChunks) {
              chunks = response.candidates[0].groundingMetadata.groundingChunks.filter((c: any) => c.web).map((c: any) => c.web);
          }
          const text = (response.text && response.text.trim()) ? response.text : "I couldn't match your request to a specific verifiable action, but I'm here to help.";
          emitArtifacts.push({
              id: `sys_${Date.now()}`,
              type: 'SYSTEM_MESSAGE',
              resolution_state: 'CONVERSATIONAL',
              context_summary: text,
              data: {
                  groundingLinks: chunks
              }
          });
      }
      return emitArtifacts;
  }

  app.post('/api/cron/trigger-feed-publish', async (req, res) => {
      try {
          // This should ideally be protected by IAM/service account tokens
          await generateEditorialFeed(db);
          res.json({ status: 'success' });
      } catch (e: any) {
          console.error('[CRON_ERR]', e);
          res.status(500).json({ error: e.message });
      }
  });

  app.get('/api/feed', async (req, res) => {
      try {
          if (!db) {
              return res.json({ cards: [] });
          }
          const q = query(collection(db, "feed_cards"), orderBy("publishedAt", "desc"), limit(20));
          const snapshot = await getDocs(q);
          const cards: any[] = [];
          snapshot.forEach(docSnap => {
               // publishedAt is a timestamp, let's normalize it to ISO or millis
               const data = docSnap.data() as any;
               cards.push({ id: docSnap.id, ...data, publishedAt: data.publishedAt ? data.publishedAt.toMillis() : Date.now() });
          });
          
          // Now here we sort: Live First -> Breaking -> Trending -> Evergreen
          cards.sort((a,b) => {
               const priorityScore = (p: string) => {
                   if (p === 'high_live') return 4;
                   if (p === 'breaking') return 3;
                   if (p === 'trending') return 2;
                   return 1; // evergreen
               };
               const scoreA = priorityScore(a.priority);
               const scoreB = priorityScore(b.priority);
               if (scoreA !== scoreB) {
                   return scoreB - scoreA;
               }
               return b.publishedAt - a.publishedAt;
          });

          res.json({ cards });
      } catch (e: any) {
          console.error('[FEED_ERR]', e);
          res.status(500).json({ error: e.message });
      }
  });

  app.post('/api/chat', async (req, res) => {
      try {
          const { message, history } = req.body;
          if (!message) return res.status(400).json({ error: "Message required" });
          console.log(`[AURA] Processing intent REST: "${message}"`);
          const emitArtifacts = await processIntent(message, history);
          res.json({ artifacts: emitArtifacts });
      } catch (e: any) {
          console.error('[CHAT_ROUTE_ERR]', e);
          res.status(500).json({
              artifacts: [{
                  id: `err_${Date.now()}`,
                  type: 'SYSTEM_MESSAGE',
                  resolution_state: 'GROUNDING_FAULT',
                  context_summary: e.message || "Internal Engine Error"
              }]
          });
      }
  });

  app.get('/sitemap.xml', async (req, res) => {
      try {
          if (!db) {
              return res.status(500).send('Database not initialized');
          }
          const q = query(collection(db, "feed_cards"), orderBy("publishedAt", "desc"), limit(100));
          const snapshot = await getDocs(q);
          const urls: string[] = [];
          
          const domain = `https://${req.get('host')}`;
          
          const categoryCounts: Record<string, number> = {};

          snapshot.forEach(docSnap => {
              const data = docSnap.data();
              if (data.category) {
                  const cat = data.category.toLowerCase().trim();
                  categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
              }
              urls.push(`${domain}/story/${data.slug || docSnap.id}`);
          });

          // Add category hubs to sitemap if >= 5 stories
          for (const [cat, count] of Object.entries(categoryCounts)) {
              if (count >= 5) {
                  urls.push(`${domain}/category/${encodeURIComponent(cat)}`);
              }
          }

          const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    <url>
        <loc>${domain}/</loc>
        <priority>1.0</priority>
    </url>
${urls.map(url => `    <url>
        <loc>${url}</loc>
        <priority>0.8</priority>
    </url>`).join('\n')}
</urlset>`;

          res.header('Content-Type', 'application/xml');
          res.send(xml);
      } catch (e: any) {
          console.error('[SITEMAP_ERR]', e);
          res.status(500).send('Error generating sitemap');
      }
  });

  app.get('/robots.txt', (req, res) => {
      const domain = `https://${req.get('host')}`;
      const txt = `User-agent: *
Allow: /

Sitemap: ${domain}/sitemap.xml`;
      res.header('Content-Type', 'text/plain');
      res.send(txt);
  });

  if (db) {
     console.log("[AURA] Listening to Firestore `queries` collection for polling jobs...");
     const q = query(collection(db, "queries"), where("status", "==", "pending"));
     onSnapshot(q, (snapshot) => {
         snapshot.docChanges().forEach(async (change) => {
             if (change.type === "added") {
                 const docData = change.doc.data();
                 console.log(`[AURA] Processing intent DB Polling: "${docData.message}"`);
                 const docRef = doc(db, "queries", change.doc.id);
                 try {
                     await updateDoc(docRef, { status: "processing" });
                     const artifacts = await processIntent(docData.message, docData.history || []);
                     await updateDoc(docRef, { status: "completed", response: { artifacts }, updatedAt: Date.now() });
                 } catch (e: any) {
                     console.error('[DB_POLLING_ERR]', e);
                     await updateDoc(docRef, { status: "error", error: e.message });
                 }
             }
         });
     });
  }

  let vite: any;
  if (process.env.NODE_ENV !== 'production') {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
  }

  app.get('/story/:id', async (req, res, next) => {
    try {
      const userAgent = req.get('user-agent') || '';
      console.log(`[STORY_ROUTE] User-Agent: ${userAgent}`);
      
      // Detect social crawlers and bots. If it's a regular browser, skip to the fast SPA path.
      const isBot = /bot|facebookexternalhit|twitterbot|slackbot|discordbot|linkedinbot|embedly|whatsapp|skypeuripreview|telegrambot/i.test(userAgent);

      console.log(`[STORY_ROUTE] isBot: ${isBot}`);

      if (!isBot) {
        return next();
      }

      const storyId = req.params.id;
      let storyData: any = null;
      
      console.log(`[STORY_ROUTE] Fetching story ID: ${storyId}`);

      if (db) {
        // Try to find it by ID first
        let docSnap = await getDoc(doc(db, 'feed_cards', storyId));
        if (docSnap.exists()) {
          storyData = docSnap.data();
          if (storyData.slug && storyId !== storyData.slug) {
              console.log(`[STORY_ROUTE] Redirecting ID to Slug: ${storyData.slug}`);
              return res.redirect(301, `/story/${storyData.slug}`);
          }
          console.log(`[STORY_ROUTE] Story found by ID! Headline: ${storyData.headline}`);
        } else {
          // Fallback to checking if the provided param is a slug
          const q = query(collection(db, 'feed_cards'), where('slug', '==', storyId), limit(1));
          const querySnap = await getDocs(q);
          if (!querySnap.empty) {
            storyData = querySnap.docs[0].data();
            console.log(`[STORY_ROUTE] Story found by Slug! Headline: ${storyData.headline}`);
          } else {
            console.log(`[STORY_ROUTE] Story NOT found`);
          }
        }
      }

      // If the document doesn't exist, fail gracefully to the default SPA
      if (!storyData) {
        res.setHeader('X-Story-Found', 'no');
        return next();
      }

      res.setHeader('X-Story-Found', 'yes');
      let template = '';
      if (process.env.NODE_ENV !== 'production') {
        template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
      } else {
        template = fs.readFileSync(path.resolve(process.cwd(), 'dist/index.html'), 'utf-8');
      }

      const jsonLd = {
          "@context": "https://schema.org",
          "@type": "NewsArticle",
          "headline": storyData.headline,
          "image": storyData.image_url ? [storyData.image_url] : [],
          "datePublished": storyData.publishedAt?.toDate ? storyData.publishedAt.toDate().toISOString() : new Date(storyData.publishedAt || Date.now()).toISOString(),
          "description": storyData.summary,
          "publisher": {
              "@type": "Organization",
              "name": "Aura",
              "logo": {
                  "@type": "ImageObject",
                  "url": `https://${req.get('host')}/logo.png`
              }
          },
          "sourceOrganization": storyData.source ? {
              "@type": "Organization",
              "name": storyData.source
          } : undefined,
          "citation": storyData.factual_claims && storyData.factual_claims.length > 0 ? storyData.factual_claims.map((claim: any) => claim.source_entity || claim.source_url) : undefined
      };

      const ogTags = `
        <title>${storyData.headline} | Aura</title>
        <meta property="og:title" content="${storyData.headline}" />
        <meta property="og:description" content="${storyData.summary}" />
        <meta property="og:image" content="${storyData.image_url || 'https://aura.com/default-share.jpg'}" />
        <meta property="og:url" content="https://${req.get('host')}/story/${storyId}" />
        <meta property="og:type" content="article" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="${storyData.headline}" />
        <meta name="twitter:description" content="${storyData.summary}" />
        <meta name="twitter:image" content="${storyData.image_url || 'https://aura.com/default-share.jpg'}" />
        <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
      `;

      // We might have a <title> tag already in index.html, so replacing the end of </head> is safest for meta tags.
      // We can just append them right before </head>
      const html = template.replace('</head>', `${ogTags}\n</head>`);
      res.status(200).set({ 'Content-Type': 'text/html' }).end(html);

    } catch (e: any) {
      console.error('[OG_INJECT_ERR]', e);
      res.status(500).send(`Error: ${e.message}`);
    }
  });

  app.get('/category/:category', async (req, res, next) => {
    try {
      const userAgent = req.get('user-agent') || '';
      const isBot = /bot|facebookexternalhit|twitterbot|slackbot|discordbot|linkedinbot|embedly|whatsapp|skypeuripreview|telegrambot/i.test(userAgent);

      if (!isBot) return next();

      const category = decodeURIComponent(req.params.category).toLowerCase().trim();
      let stories: any[] = [];

      if (db) {
          // Note: Firestore text queries are case sensitive, we should ideally normalize it.
          // Since we save category as-is, we will just query order descending and filter in memory since limit is small.
          // This is a fast prototyping approach. In a structured app, save a lowercase 'category_slug' field.
          const q = query(collection(db, 'feed_cards'), orderBy('publishedAt', 'desc'), limit(100));
          const querySnap = await getDocs(q);
          
          querySnap.forEach(d => {
             const data = d.data();
             if (data.category && data.category.toLowerCase().trim() === category) {
                 stories.push(data);
             }
          });
      }

      let template = '';
      if (process.env.NODE_ENV !== 'production') {
        template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
      } else {
        template = fs.readFileSync(path.resolve(process.cwd(), 'dist/index.html'), 'utf-8');
      }

      if (stories.length < 5) {
          // Thin content risk: do not index.
          const noIndexTag = '<meta name="robots" content="noindex">';
          const html = template.replace('</head>', `${noIndexTag}\n</head>`);
          return res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      }

      // We have >= 5 stories, build hub!
      const capitalizedCategory = category.charAt(0).toUpperCase() + category.slice(1);
      
      const jsonLd = {
          "@context": "https://schema.org",
          "@type": "ItemList",
          "itemListElement": stories.map((story, index) => ({
              "@type": "ListItem",
              "position": index + 1,
              "url": `https://${req.get('host')}/story/${story.slug || story.id}`,
              "item": {
                  "@type": "NewsArticle",
                  "headline": story.headline,
                  "url": `https://${req.get('host')}/story/${story.slug || story.id}`
              }
          }))
      };

      const ogTags = `
        <title>Latest ${capitalizedCategory} News & Updates | Aura</title>
        <meta property="og:title" content="Latest ${capitalizedCategory} News & Updates" />
        <meta property="og:description" content="Get the latest breaking ${capitalizedCategory} stories, updates, and AI-verified editorial coverage." />
        <meta name="twitter:card" content="summary" />
        <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
      `;

      const html = template.replace('</head>', `${ogTags}\n</head>`);
      res.status(200).set({ 'Content-Type': 'text/html' }).end(html);

    } catch (e) {
      console.error('[CATEGORY_INJECT_ERR]', e);
      next();
    }
  });

  // Vite middleware for SPA fallback in development
  if (process.env.NODE_ENV !== 'production') {
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AURA] Enterprise Orchestrator online at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((e) => {
    console.error('Fatal Initialization Error:', e);
});
