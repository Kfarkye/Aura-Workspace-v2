import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useParams, Link } from 'react-router-dom';
import { Search, Send, ShieldCheck, Calendar as CalendarIcon, CloudFog, Loader2, AlertCircle, Link as LinkIcon, ArrowLeft } from 'lucide-react';
import { AuraArtifact, AuraChatMessage, AuraHistoryMessage } from './types/aura';
import { db } from './firebase';
import { collection, addDoc, onSnapshot, doc, serverTimestamp } from 'firebase/firestore';
import { SportsCalendar } from './components/SportsCalendar';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { WinProbabilityChart } from './components/WinProbabilityChart';
import { PlayerPropProgress } from './components/PlayerPropProgress';
import { MarkdownChart } from './components/MarkdownChart';
import { BettingAnglesCarousel } from './components/BettingAnglesCarousel';
import { EditorialCarousel } from './components/EditorialCarousel';
import { SEO } from './components/SEO';

function Navigation() {
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    return (
        <header className="px-6 py-5 border-b border-neutral-900/50 flex flex-col items-center justify-center bg-[#0a0a0a]/95 backdrop-blur-md top-0 z-50 sticky">
            <Link to="/" className="flex flex-col items-center group">
               <h1 className="text-3xl font-extrabold tracking-tighter text-white group-hover:text-neutral-200 transition-colors">AURA</h1>
            </Link>
            <div className="flex items-center gap-3 mt-1.5 text-[10px] font-medium text-neutral-500 tracking-widest uppercase">
                <span>{today}</span>
            </div>
        </header>
    );
}

function FeedItem({ item }: { item: any }) {
    const navigate = useNavigate();
    return (
        <div 
           onClick={() => navigate(`/story/${item.id}`)}
           className="w-full relative group cursor-pointer border-b border-neutral-900/70 pb-10 last:border-0"
        >
            {item.image_url && (
                <div className="w-full aspect-[21/9] sm:aspect-[16/9] overflow-hidden rounded-xl mb-5 relative bg-neutral-900 border border-neutral-800/50">
                    <img 
                        src={item.image_url} 
                        alt={item.headline}
                        className="w-full h-full object-cover transform group-hover:scale-[1.02] transition-transform duration-700"
                        onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                        }}
                    />
                </div>
            )}
            <div className="flex flex-col">
               <div className="flex items-center gap-3 mb-2.5">
                   <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-widest">{item.category}</span>
                   {item.priority === 'high_live' && (
                       <span className="text-[10px] font-bold text-red-500 uppercase tracking-widest flex items-center gap-1.5">
                           <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                           Live
                       </span>
                   )}
               </div>
               <h4 className="text-[26px] md:text-3xl font-bold text-neutral-100 leading-[1.15] mb-3 group-hover:text-neutral-300 transition-colors">
                   {item.headline}
               </h4>
               <p className="text-[15px] md:text-base font-serif text-neutral-400 leading-relaxed line-clamp-3">
                   {item.summary}
               </p>
               <div className="mt-4 flex items-center gap-2">
                   <span className="text-[11px] font-bold text-neutral-500 tracking-widest uppercase">Via {item.source}</span>
                   <span className="text-neutral-700 text-[10px]">•</span>
                   <span className="text-[11px] font-medium text-neutral-500">
                       {new Date(item.publishedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                   </span>
               </div>
            </div>
        </div>
    );
}

function CanonicalEntityPage() {
    const { id } = useParams();
    const [story, setStory] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        window.scrollTo(0, 0);
        // We fetch the single story. Since we don't have a single story endpoint right now, we can fetch all and filter.
        // In a real app we'd fetch just this doc (or the doc from firestore). We have the '/api/feed' endpoint which returns recently published feed.
        fetch('/api/feed').then(r => r.json()).then(d => {
            const found = (d.cards || []).find((c: any) => c.id === id);
            setStory(found);
            setLoading(false);
        }).catch(e => {
            console.error(e);
            setLoading(false);
        });
    }, [id]);

    if (loading) {
       return <div className="p-8 text-center text-neutral-400 animate-pulse">Loading story context...</div>;
    }
    
    if (!story) {
        return <div className="p-8 text-center text-neutral-400">Story not found. It may have expired from the feed.</div>;
    }

    return (
        <div className="max-w-3xl mx-auto w-full p-6 animate-in fade-in slide-in-from-bottom-8 duration-500 pt-10 pb-40">
            <SEO title={`${story.headline} | Aura`} canonicalPath={`/story/${story.id}`} />
            
            <Link to="/" className="inline-flex items-center gap-2 text-neutral-500 hover:text-neutral-300 transition-colors mb-6 text-sm font-medium">
               <ArrowLeft className="h-4 w-4" /> Back to Front Page
            </Link>

            <div className="flex gap-3 items-center mb-6">
                 {story.priority === 'high_live' && (
                    <div className="inline-flex items-center gap-1.5">
                       <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
                       <span className="text-[11px] font-bold text-red-500 uppercase tracking-widest">Live Updates</span>
                    </div>
                 )}
                 {story.priority === 'high_live' && <span className="text-neutral-700 text-[10px]">•</span>}
                <span className="text-[11px] font-bold text-neutral-300 uppercase tracking-widest">{story.category}</span>
                <span className="text-neutral-700 text-[10px]">•</span>
                <span className="text-[11px] font-medium text-neutral-500 uppercase tracking-widest">
                    {new Date(story.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
            </div>

            <h1 className="text-3xl md:text-[40px] font-bold tracking-tight text-white leading-[1.1] mb-8">
                {story.headline}
            </h1>

            {story.image_url && (
                <div className="w-full aspect-[21/9] sm:aspect-[16/9] rounded-xl overflow-hidden mb-10 border border-neutral-800/50 relative bg-neutral-900">
                    <img 
                        src={story.image_url} 
                        className="w-full h-full object-cover" 
                        alt={story.headline} 
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                </div>
            )}

            <div className="prose prose-invert max-w-none text-neutral-300 text-[17px] md:text-[19px] font-serif leading-relaxed mt-4 space-y-6">
                {(story.editorial_copy || story.ai_analysis || story.summary).split('\n').filter((p: string) => p.trim() !== '').map((p: string, i: number) => (
                   <p key={i}>{p}</p>
                 ))}
                 
                 {story.betting_angle && (
                     <div className="bg-[#131110] border border-amber-900/30 rounded-xl p-5 my-8">
                         <div className="text-[11px] font-bold text-amber-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                            <span className="w-1 h-1 bg-amber-500 rounded-full" />
                            Betting Angle
                         </div>
                         <p className="text-amber-100/80 text-[15px] font-sans leading-relaxed">
                             {story.betting_angle}
                         </p>
                     </div>
                 )}

                 {story.factual_claims && story.factual_claims.length > 0 && (
                     <div className="text-[12px] font-sans font-medium text-neutral-500 pt-6 mt-8 border-t border-neutral-900 border-dashed">
                         <span className="text-neutral-600">Reporting sources evaluated:</span> {Array.from(new Set(story.factual_claims.map((c: any) => c.source_entity))).join(', ')}
                     </div>
                 )}
            </div>

            <div className="mt-12 pt-8 border-t border-neutral-900 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-full bg-neutral-900 flex items-center justify-center text-neutral-300 font-bold text-lg border border-neutral-800">A</div>
                    <div>
                        <div className="text-[13px] font-bold tracking-widest uppercase text-neutral-200">Aura Editorial</div>
                        <div className="text-[11px] text-neutral-500 uppercase tracking-widest mt-1">
                            Published via Structured Feed
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function HomeFeed() {
  const [feed, setFeed] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/feed').then(r => r.json()).then(d => {
       setFeed(d.cards || []);
       setLoading(false);
    }).catch(e => {
       console.error("Failed to load feed", e);
       setLoading(false);
    });
  }, []);

  if (loading) {
     return (
       <div className="w-full max-w-2xl px-4 animate-pulse flex flex-col gap-8 font-sans">
        {[1,2,3].map(i => (
            <div key={i} className="h-64 bg-neutral-900/30 rounded-xl w-full border border-neutral-800/30" />
        ))}
       </div>
     );
  }

  if (feed.length === 0) {
      return (
         <div className="text-neutral-500 text-sm mt-12 text-center">
             The feed is currently empty.
         </div>
      );
  }

  return (
      <div className="w-full max-w-2xl flex flex-col gap-10 mx-auto mt-4 px-2">
         {feed.map((item, idx) => (
             <FeedItem key={item.id || idx} item={item} />
         ))}
      </div>
  );
}

function ChatInterface() {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<AuraChatMessage[]>([]);

  const handleQuery = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim()) return;
    
    const history: AuraHistoryMessage[] = [];
    for (const m of messages) {
       if (m.role === 'user' && m.content) {
           history.push({ role: 'user', content: m.content });
       } else if (m.role === 'model' && m.artifacts) {
           const sysMsg = m.artifacts.find(a => a.type === 'SYSTEM_MESSAGE')?.context_summary;
           if (sysMsg) {
               history.push({ role: 'model', content: sysMsg });
           } else {
               const sports = m.artifacts.find(a => a.type === 'SPORTS_ARTIFACT');
               if (sports && sports.data) {
                   history.push({ role: 'model', content: JSON.stringify(sports.data) });
               }
           }
       }
    }

    const newUserMsg: AuraChatMessage = {
        id: `user_${Date.now()}`,
        role: 'user',
        content: prompt
    };

    setMessages(prev => [...prev, newUserMsg]);
    setLoading(true);
    const currentPrompt = prompt;
    setPrompt('');
    
    try {
        const queryRef = await addDoc(collection(db, "queries"), {
            status: "pending",
            message: currentPrompt,
            history: history,
            createdAt: serverTimestamp()
        });

        // Setup real-time polling to Firestore db for this specific query
        const unsubscribe = onSnapshot(doc(db, "queries", queryRef.id), (snapshot) => {
            if (snapshot.exists()) {
                const data = snapshot.data();
                if (data.status === "completed") {
                    setMessages(prev => [
                        ...prev,
                        { id: `mod_${Date.now()}`, role: 'model', artifacts: data.response?.artifacts || [] }
                    ]);
                    setLoading(false);
                    unsubscribe();
                } else if (data.status === "error") {
                    setMessages(prev => [...prev, {
                        id: `err_${Date.now()}`,
                        role: 'model',
                        artifacts: [{
                            id: `err_${Date.now()}`,
                            type: 'SYSTEM_MESSAGE',
                            resolution_state: 'GROUNDING_FAULT',
                            context_summary: data.error || "Failed to process query via AURA Engine."
                        }]
                    }]);
                    setLoading(false);
                    unsubscribe();
                }
            }
        }, (error) => {
            console.error("Firebase Polling Error", error);
            setLoading(false);
        });

    } catch(e) {
        console.error(e);
        setMessages(prev => [...prev, {
            id: `err_${Date.now()}`,
            role: 'model',
            artifacts: [{
                id: `err_${Date.now()}`,
                type: 'SYSTEM_MESSAGE',
                resolution_state: 'GROUNDING_FAULT',
                context_summary: "Network error occurred."
            }]
        }]);
        setLoading(false);
    }
  }

  const renderArtifact = (artifact: AuraArtifact) => {
      if (artifact.resolution_state === 'GROUNDING_FAULT') {
          return (
             <div key={artifact.id} className="bg-red-950/20 border border-red-900/40 rounded-xl p-5 mb-4 text-center">
                 <AlertCircle className="h-8 w-8 text-red-500 mx-auto mb-3" />
                 <div className="text-sm font-semibold text-red-400">GROUNDING FAULT</div>
                 <div className="text-xs text-red-300/80 mt-1">{artifact.context_summary}</div>
             </div>
          );
      }

      if (artifact.resolution_state === 'NO_GAMES_SCHEDULED') {
          return (
             <div key={artifact.id} className="bg-neutral-900/50 border border-neutral-800 border-dashed rounded-xl p-8 mb-4 text-center text-neutral-400">
                 <CalendarIcon className="h-8 w-8 text-neutral-600 mx-auto mb-3" />
                 <div className="text-sm font-semibold text-neutral-300">No Events Found</div>
                 <div className="text-xs text-neutral-500 mt-1">{artifact.context_summary}</div>
             </div>
          );
      }

      if (artifact.resolution_state === 'OFF_SEASON') {
           return (
             <div key={artifact.id} className="bg-neutral-900/50 border border-neutral-800 border-dashed rounded-xl p-8 mb-4 text-center text-neutral-400">
                 <CloudFog className="h-8 w-8 text-neutral-600 mx-auto mb-3" />
                 <div className="text-sm font-semibold text-neutral-300">Off-Season</div>
                 <div className="text-xs text-neutral-500 mt-1">{artifact.context_summary}</div>
             </div>
          );
      }

      if ((artifact.type === 'SPORTS_ARTIFACT' || artifact.type === 'WAGERING_ARTIFACT') && artifact.resolution_state === 'LIVE_DATA') {
          const d = artifact.data;
          let gamesArr = [];
          let leagueContext = undefined;
          
          if (Array.isArray(d)) {
              gamesArr = d;
          } else if (d && d.events) {
              gamesArr = d.events;
              leagueContext = d.league_context;
          } else {
              gamesArr = [d];
          }

          return <SportsCalendar key={artifact.id} games={gamesArr} leagueContext={leagueContext} />;
      }
      
      if (artifact.type === 'WIN_PROBABILITY_ARTIFACT' && artifact.resolution_state === 'LIVE_DATA') {
          return <WinProbabilityChart key={artifact.id} data={artifact.data} />;
      }

      if (artifact.type === 'PLAYER_PROP_ARTIFACT' && artifact.resolution_state === 'LIVE_DATA') {
          return <PlayerPropProgress key={artifact.id} data={artifact.data} />;
      }

      if (artifact.type === 'TRUST_GATE_RECEIPT' && artifact.resolution_state === 'DEPLOYED') {
           return (
                  <div key={artifact.id} className="bg-blue-950/20 border border-blue-900/40 rounded-xl p-5 mb-4 relative overflow-hidden">
                      <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-sm font-semibold text-blue-400 font-mono flex items-center gap-2">
                           <ShieldCheck className="h-4 w-4" /> Trust Gate Security Receipt
                        </h4>
                        {artifact.data.verified && (
                            <span className="px-2 py-0.5 bg-blue-900/30 text-blue-300 text-[10px] uppercase font-mono tracking-wider rounded border border-blue-800">Verified</span>
                        )}
                      </div>
                      <div className="space-y-3">
                          <div className="flex justify-between items-center text-sm border-b border-blue-900/30 pb-2">
                              <span className="text-neutral-400">Deployment Status</span>
                              <span className="text-neutral-200 font-mono">{artifact.data.status}</span>
                          </div>
                          <div className="flex justify-between items-center text-sm border-b border-blue-900/30 pb-2">
                              <span className="text-neutral-400">Target Architecture</span>
                              <span className="text-neutral-200 text-xs">Google Cloud Run</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                              <span className="text-neutral-400">Live Endpoint</span>
                              <a href="#" className="text-blue-400 hover:text-blue-300 font-mono text-xs">{artifact.data.url}</a>
                          </div>
                      </div>
                  </div>
              );
      }

      if (artifact.type === 'SYSTEM_MESSAGE' && artifact.resolution_state === 'CONVERSATIONAL') {
          return (
              <div key={artifact.id} className="bg-transparent mb-6 flex flex-col gap-3 w-full">
                  <div className="text-[16px] text-white/90 leading-[1.65] font-sans antialiased font-normal">
                      <Markdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          p: ({node, ...props}) => <p className="mb-4 last:mb-0 text-[#EBEBF5]/90" {...props} />,
                          h1: ({node, ...props}) => <h1 className="text-[22px] font-semibold tracking-tight text-white mt-6 mb-4" {...props} />,
                          h2: ({node, ...props}) => <h2 className="text-[19px] font-semibold tracking-tight text-white mt-5 mb-3" {...props} />,
                          h3: ({node, ...props}) => <h3 className="text-[17px] font-medium tracking-tight text-white mt-4 mb-2 flex items-center gap-2" {...props} />,
                          ul: ({node, ...props}) => <ul className="list-disc pl-5 mt-2 mb-4 space-y-2 text-[#EBEBF5]/90" {...props} />,
                          ol: ({node, ...props}) => <ol className="list-decimal pl-5 mt-2 mb-4 space-y-2 text-[#EBEBF5]/90" {...props} />,
                          li: ({node, ...props}) => <li className="" {...props} />,
                          strong: ({node, ...props}) => <strong className="font-semibold text-white" {...props} />,
                          a: ({node, ...props}) => <a className="text-emerald-400 hover:text-emerald-300 decoration-emerald-400/30 hover:decoration-emerald-400 underline underline-offset-4 transition-colors duration-200" {...props} />,
                          table: ({node, ...props}) => <div className="w-full overflow-x-auto my-5 rounded-[16px] border border-white/10 bg-white/[0.02]"><table className="w-full text-left border-collapse text-[14px]" {...props} /></div>,
                          thead: ({node, ...props}) => <thead className="bg-white/[0.04] border-b border-white/10" {...props} />,
                          th: ({node, ...props}) => <th className="px-4 py-3 font-medium text-white/70 whitespace-nowrap" {...props} />,
                          td: ({node, ...props}) => <td className="px-4 py-3 border-b border-white/5 text-white/90" {...props} />,
                          code: ({node, className, children, ...props}: any) => {
                           const match = /language-(\w+)/.exec(className || '');
                           const isChart = match && match[1] === 'chart';
                           const isBettingAngles = match && match[1] === 'bettingangles';
                           const isEditorial = match && match[1] === 'editorial';
                           if (isChart) {
                               return <MarkdownChart data={String(children).replace(/\n$/, '')} />;
                           }
                           if (isBettingAngles) {
                               return <BettingAnglesCarousel data={String(children).replace(/\n$/, '')} />;
                           }
                           if (isEditorial) {
                               return <EditorialCarousel data={String(children).replace(/\n$/, '')} />;
                           }
                           return <code className={`text-emerald-300 bg-[#34C759]/10 px-1.5 py-0.5 rounded-md text-[13.5px] font-mono border border-[#34C759]/20 shadow-sm ${className || ''}`} {...props}>{children}</code>;
                         },
                         pre: ({node, children, ...props}: any) => {
                             const hasCustomComponent = node?.children?.some((child: any) => 
                                child.tagName === 'code' && 
                                child.properties?.className?.some((cls: string) => 
                                    cls.includes('language-chart') || cls.includes('language-bettingangles') || cls.includes('language-editorial')
                                )
                             );
                             if (hasCustomComponent) {
                                 return <div className="my-6 w-full">{children}</div>;
                             }
                             return <pre className="bg-[#1C1C1E] p-4 rounded-[16px] overflow-x-auto border border-white/5 my-4 text-[13px] leading-relaxed shadow-sm" {...props}>{children}</pre>
                         }
                       }}
                     >
                         {artifact.context_summary}
                     </Markdown>
                 </div>
                 {artifact.data?.groundingLinks && artifact.data.groundingLinks.length > 0 && (
                     <div className="flex flex-col gap-2 mt-2 pt-3 border-t border-neutral-800">
                         <div className="text-[11px] font-semibold text-white/40 uppercase tracking-widest pl-1">Sources</div>
                         <div className="flex flex-wrap gap-2">
                             {artifact.data.groundingLinks.map((link: any, idx: number) => (
                                 <a key={idx} href={link.uri} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1C1C1E] hover:bg-white/10 text-white/80 hover:text-white border border-white/10 hover:border-white/20 rounded-full text-[13px] transition-colors">
                                     <LinkIcon className="h-3 w-3" />
                                     <span className="truncate max-w-[200px]">{link.title}</span>
                                 </a>
                             ))}
                         </div>
                     </div>
                 )}
             </div>
          );
      }

      return (
           <div key={artifact.id} className="bg-neutral-900 p-4 rounded-xl mb-4 border border-neutral-800">
               <div className="text-sm text-neutral-200">{artifact.context_summary}</div>
           </div>
      );
  };

  return (
    <>
      <SEO title="Aura | Top Stories & Sports Intelligence" canonicalPath="/" />
      <main className="flex-1 overflow-y-auto p-6 max-w-3xl mx-auto w-full flex flex-col pt-6 pb-40 relative z-10">
          {messages.length === 0 && !loading && (
              <div className="flex flex-col items-center justify-center h-full mt-2">
                  <HomeFeed />
              </div>
          )}

          {messages.length > 0 && (
              <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                 {messages.map((msg, idx) => (
                     <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                         {msg.role === 'user' ? (
                             <div className="bg-emerald-900/30 border border-emerald-800/40 text-emerald-100 px-5 py-3 rounded-2xl max-w-[85%] rounded-br-sm shadow-sm">
                                 {msg.content}
                             </div>
                         ) : (
                             <div className="w-full flex flex-col items-start max-w-full">
                                 {msg.artifacts?.map(renderArtifact)}
                                 
                                 {(idx === messages.length - 1 && !loading) && msg.artifacts?.some(a => a.type === 'SPORTS_ARTIFACT') && (
                                     <div className="flex gap-2 mt-4 ml-1 flex-wrap">
                                        <button onClick={() => setPrompt("When is their next game?")} className="px-3 py-1.5 text-xs text-neutral-400 bg-neutral-900 hover:bg-neutral-800 hover:text-emerald-400 rounded-full border border-neutral-800 transition-colors">When is their next game?</button>
                                        <button onClick={() => setPrompt("How is their season going?")} className="px-3 py-1.5 text-xs text-neutral-400 bg-neutral-900 hover:bg-neutral-800 hover:text-emerald-400 rounded-full border border-neutral-800 transition-colors">How is their season going?</button>
                                        <button onClick={() => setPrompt("Show me current standings")} className="px-3 py-1.5 text-xs text-neutral-400 bg-neutral-900 hover:bg-neutral-800 hover:text-emerald-400 rounded-full border border-neutral-800 transition-colors">Show me current standings</button>
                                     </div>
                                 )}
                             </div>
                         )}
                     </div>
                 ))}
              </div>
          )}
          
          {loading && (
              <div className="flex items-center justify-center mt-12 gap-3 text-emerald-500 font-mono text-xs animate-in fade-in">
                 <Loader2 className="h-4 w-4 animate-spin"/>
                 <span>Synthesizing Context &amp; Executing Trust invariant checks...</span>
              </div>
          )}
      </main>

      <div className="fixed bottom-0 w-full p-6 pt-12 pb-8 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/90 to-transparent pointer-events-none z-50">
         <form onSubmit={handleQuery} className="max-w-xl mx-auto relative flex items-center bg-neutral-900/80 backdrop-blur-xl rounded-full border border-neutral-700/80 shadow-[0_8px_30px_rgb(0,0,0,0.4)] overflow-hidden focus-within:border-emerald-500/50 transition-all focus-within:ring-2 focus-within:ring-emerald-500/20 pointer-events-auto">
            <div className="pl-5 pr-2 text-neutral-400">
                <Search className="h-4 w-4" />
            </div>
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask Aura anything about sports..."
              className="flex-1 bg-transparent border-none outline-none py-3.5 text-sm text-neutral-100 placeholder:text-neutral-500 font-medium"
              disabled={loading}
            />
            <div className="pr-2">
                <button 
                  disabled={loading || !prompt.trim()}
                  type="submit" 
                  className="bg-emerald-600 disabled:opacity-0 disabled:w-0 disabled:p-0 hover:bg-emerald-500 text-white p-2 w-8 h-8 rounded-full transition-all active:scale-95 flex items-center justify-center cursor-pointer mr-1"
                >
                    <Send className="h-3.5 w-3.5" />
                </button>
            </div>
         </form>
      </div>
    </>
  );
}

function TeamCanonicalPage() {
    const { slug } = useParams();
    return (
        <div className="max-w-3xl mx-auto w-full p-6 pt-10">
            <SEO title={`${slug?.toUpperCase()} | Aura Team View`} canonicalPath={`/team/${slug}`} />
            <Link to="/" className="inline-flex items-center gap-2 text-neutral-500 hover:text-neutral-300 transition-colors mb-6 text-sm font-medium">
               <ArrowLeft className="h-4 w-4" /> Back to Front Page
            </Link>
            <h1 className="text-2xl font-bold text-white mb-4">Team: {slug}</h1>
            <div className="text-neutral-400">Team context will be dynamically rendered here. All variant filters point to this canonical base.</div>
        </div>
    );
}

function GameCanonicalPage() {
    const { id } = useParams();
    return (
        <div className="max-w-3xl mx-auto w-full p-6 pt-10">
            <SEO title={`Game Overview | Aura`} canonicalPath={`/game/${id}`} />
            <Link to="/" className="inline-flex items-center gap-2 text-neutral-500 hover:text-neutral-300 transition-colors mb-6 text-sm font-medium">
               <ArrowLeft className="h-4 w-4" /> Back to Front Page
            </Link>
            <h1 className="text-2xl font-bold text-white mb-4">Game Matchup: {id}</h1>
            <div className="text-neutral-400">Game context and live score state will be rendered here.</div>
        </div>
    );
}

function CategoryHubPage() {
    const { category } = useParams();
    const [feed, setFeed] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        window.scrollTo(0, 0);
        fetch('/api/feed').then(r => r.json()).then(d => {
            const filtered = (d.cards || []).filter((c: any) => 
               c.category && category && c.category.toLowerCase() === decodeURIComponent(category).toLowerCase()
            );
            setFeed(filtered);
            setLoading(false);
        }).catch(e => {
            console.error(e);
            setLoading(false);
        });
    }, [category]);

    const displayCategory = category ? decodeURIComponent(category).charAt(0).toUpperCase() + decodeURIComponent(category).slice(1) : "";

    return (
        <div className="max-w-3xl mx-auto w-full p-6 animate-in fade-in pt-10 pb-40">
           <Link to="/" className="inline-flex items-center gap-2 text-neutral-500 hover:text-neutral-300 transition-colors mb-6 text-sm font-medium">
               <ArrowLeft className="h-4 w-4" /> Back to Front Page
           </Link>
           <h1 className="text-3xl font-bold mb-8">Latest in {displayCategory}</h1>
           
           {loading ? (
               <div className="text-neutral-400 animate-pulse">Loading {displayCategory} stories...</div>
           ) : feed.length === 0 ? (
               <div className="text-neutral-400">No stories found in this category.</div>
           ) : (
               <div className="space-y-6">
                   {feed.map(story => (
                       <Link key={story.id} to={`/story/${story.slug || story.id}`} className="block border border-[#222] bg-[#111] p-5 rounded-xl hover:border-emerald-500/50 transition-colors">
                           <h2 className="text-xl font-medium mb-2">{story.headline}</h2>
                           <p className="text-sm text-neutral-400 line-clamp-2">{story.summary}</p>
                           <div className="mt-4 text-xs text-neutral-500 font-mono">
                                {new Date(story.publishedAt).toLocaleDateString()}
                           </div>
                       </Link>
                   ))}
               </div>
           )}
        </div>
    );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#0a0a0a] text-neutral-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
          <Navigation />
          <Routes>
              <Route path="/" element={<ChatInterface />} />
              <Route path="/story/:id" element={<CanonicalEntityPage />} />
              <Route path="/team/:slug" element={<TeamCanonicalPage />} />
              <Route path="/game/:id" element={<GameCanonicalPage />} />
              <Route path="/category/:category" element={<CategoryHubPage />} />
          </Routes>
      </div>
    </BrowserRouter>
  );
}

