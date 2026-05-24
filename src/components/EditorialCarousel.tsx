import { motion, AnimatePresence } from 'framer-motion';
import { Flame, ArrowRight, TrendingUp } from 'lucide-react';

interface EditorialArticle {
  headline: string;
  summary: string;
  category: string;
  image_url?: string;
  source?: string;
}

interface EditorialCarouselProps {
  data: string;
}

export function EditorialCarousel({ data }: EditorialCarouselProps) {
  let parsedArticles: EditorialArticle[] = [];
  try {
    parsedArticles = JSON.parse(data);
    if (!Array.isArray(parsedArticles)) parsedArticles = [];
  } catch (e) {
    return null;
  }

  if (parsedArticles.length === 0) return null;

  return (
    <div className="w-full my-8 font-sans">
        <div className="flex items-center justify-between mb-5 px-1">
            <div className="flex items-center gap-2">
                <div className="bg-[#FF3B30]/10 p-1.5 rounded-full border border-[#FF3B30]/20">
                    <Flame className="h-4 w-4 text-[#FF3B30]" fill="currentColor" />
                </div>
                <h3 className="text-[17px] font-semibold text-white tracking-tight">Trending Storylines</h3>
            </div>
        </div>
        
        <div className="flex flex-col gap-5">
            <AnimatePresence>
                {parsedArticles.map((article, idx) => (
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.98, y: 15 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ duration: 0.5, delay: idx * 0.1, type: "spring", bounce: 0.3 }}
                        key={idx}
                        className="w-full overflow-hidden rounded-[28px] relative group backdrop-blur-[40px] bg-[#1C1C1E]/80 border border-white/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.2)] transition-all duration-500 hover:bg-[#1C1C1E]/90 hover:border-white/10"
                    >
                        {article.image_url && (
                             <div className="h-40 w-full overflow-hidden relative">
                                 <div className="absolute inset-0 bg-gradient-to-t from-[#1C1C1E]/90 via-[#1C1C1E]/40 to-transparent z-10 pointer-events-none" />
                                 <img 
                                     src={article.image_url} 
                                     alt={article.headline}
                                     className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
                                     onError={(e) => {
                                         (e.target as HTMLImageElement).style.display = 'none';
                                     }}
                                 />
                                 <div className="absolute top-4 left-4 z-20 flex items-center gap-1.5 px-3 py-1 bg-black/50 backdrop-blur-md rounded-full border border-white/10">
                                    <TrendingUp className="h-3 w-3 text-[#FF3B30]" />
                                    <span className="text-[11px] font-semibold text-white uppercase tracking-wider">{article.category}</span>
                                 </div>
                             </div>
                        )}
                        
                        <div className={`p-6 flex flex-col relative z-20 ${article.image_url ? '-mt-10' : ''}`}>
                            {!article.image_url && article.category && (
                                <div className="mb-3 inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 backdrop-blur-md rounded-full border border-white/5 self-start">
                                    <TrendingUp className="h-3 w-3 text-[#FF3B30]" />
                                    <span className="text-[11px] font-semibold text-white uppercase tracking-wider">{article.category}</span>
                                </div>
                            )}
                            
                            <h4 className="text-[20px] font-semibold text-white leading-[1.3] tracking-tight mb-3">
                                {article.headline}
                            </h4>

                            <p className="text-[15px] text-[#EBEBF5]/70 leading-[1.6] mb-5 font-normal">
                                {article.summary}
                            </p>

                            {article.source && (
                                <div className="mt-auto flex items-center justify-between pt-4 border-t border-white/5">
                                    <span className="text-[12px] font-medium text-white/50 tracking-wide uppercase">{article.source}</span>
                                    <ArrowRight className="h-4 w-4 text-white/30 group-hover:text-white/70 transition-colors" />
                                </div>
                            )}
                        </div>
                    </motion.div>
                ))}
            </AnimatePresence>
        </div>
    </div>
  );
}
