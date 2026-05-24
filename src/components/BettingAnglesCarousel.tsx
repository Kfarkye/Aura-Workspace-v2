import { useState } from 'react';
import { Pin, TrendingUp, ChevronRight, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface BettingAngle {
  title: string;
  description: string;
  edge: string;
  odds?: string;
  recommendation?: string;
  image_url?: string;
}

interface BettingAnglesListProps {
  data: string;
}

export function BettingAnglesCarousel({ data }: BettingAnglesListProps) {
  let parsedAngles: BettingAngle[] = [];
  try {
    parsedAngles = JSON.parse(data);
    if (!Array.isArray(parsedAngles)) parsedAngles = [];
  } catch (e) {
    return null;
  }

  if (parsedAngles.length === 0) return null;

  const [angles, setAngles] = useState<BettingAngle[]>(parsedAngles);
  const [pinned, setPinned] = useState<Record<number, boolean>>({});

  const togglePin = (idx: number) => {
    setPinned(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleDismiss = (idx: number) => {
    setAngles(prev => prev.filter((_, i) => i !== idx));
    setPinned(prev => {
        const newPinned = { ...prev };
        delete newPinned[idx];
        return newPinned; 
    });
  };

  const sortedIndices = angles.map((_, i) => i).sort((a, b) => {
      if (pinned[a] && !pinned[b]) return -1;
      if (!pinned[a] && pinned[b]) return 1;
      return a - b;
  });

  return (
    <div className="w-full my-8 font-sans">
        <div className="flex items-center justify-between mb-5 px-1">
            <div className="flex items-center gap-2">
                <div className="bg-[#EBEBF5]/5 p-1.5 rounded-full border border-white/5">
                    <Zap className="h-4 w-4 text-[#34C759]" fill="currentColor" />
                </div>
                <h3 className="text-[17px] font-semibold text-white tracking-tight">Sharp Angles</h3>
            </div>
        </div>
        
        <div className="flex flex-col gap-5">
            <AnimatePresence>
                {sortedIndices.map((idx) => {
                    const angle = angles[idx];
                    const isPinned = pinned[idx];
                    const edgeStr = angle.edge?.toLowerCase() || '';
                    const isHighEdge = edgeStr.includes('high') || edgeStr.includes('large');
                    const isMedEdge = edgeStr.includes('med');
                    
                    return (
                        <motion.div 
                            layout
                            key={angle.title + angle.odds}
                            initial={{ opacity: 0, scale: 0.98, y: 15 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, x: -100, scale: 0.95 }}
                            transition={{ duration: 0.5, type: "spring", bounce: 0.3 }}
                            drag="x"
                            dragConstraints={{ left: 0, right: 0 }}
                            dragElastic={0.15}
                            onDragEnd={(_, { offset }) => {
                                if (offset.x < -100 || offset.x > 100) {
                                    handleDismiss(idx);
                                }
                            }}
                            className={`w-full overflow-hidden rounded-[28px] relative group backdrop-blur-[40px] transition-all duration-500
                                ${isPinned 
                                    ? 'bg-[#1C1C1E]/90 border border-white/10 shadow-[0_12px_40px_rgb(0,0,0,0.4)] shadow-[#34C759]/5' 
                                    : 'bg-[#1C1C1E]/60 border border-white/[0.04] shadow-[0_8px_30px_rgb(0,0,0,0.2)]'
                                }`}
                        >
                            {/* Pin Button */}
                            <button 
                                onClick={() => togglePin(idx)}
                                className={`absolute top-4 right-4 p-2.5 rounded-full transition-all duration-300 z-10 backdrop-blur-md
                                    ${isPinned 
                                        ? 'bg-[#34C759] text-white shadow-[0_4px_12px_rgba(52,199,89,0.3)] scale-100' 
                                        : 'bg-white/5 text-white/40 hover:text-white hover:bg-white/10 scale-95 hover:scale-100'
                                    }`}
                            >
                                <Pin className="h-4 w-4" fill={isPinned ? 'currentColor' : 'none'} />
                            </button>

                            <div className="p-6 flex flex-col h-full relative z-10">
                                {/* Header section with optional image */}
                                <div className="flex items-start gap-4 pr-12 mb-4">
                                    {angle.image_url && (
                                        <div className="h-12 w-12 rounded-full overflow-hidden shrink-0 bg-white/5 border border-white/10 shadow-sm flex items-center justify-center">
                                            <img 
                                                src={angle.image_url} 
                                                alt={angle.title}
                                                className="w-full h-full object-cover"
                                                onError={(e) => {
                                                    (e.target as HTMLImageElement).style.display = 'none';
                                                }}
                                            />
                                        </div>
                                    )}
                                    <div className="flex flex-col justify-center">
                                        <h4 className="text-[19px] font-semibold text-white leading-snug tracking-tight">
                                            {angle.title}
                                        </h4>
                                    </div>
                                </div>

                                <p className="text-[15px] text-[#EBEBF5]/70 leading-[1.5] mb-6 font-normal">
                                    {angle.description}
                                </p>

                                <div className="flex flex-col gap-4 mt-auto">
                                    {/* Attributes Row */}
                                    <div className="flex items-center gap-2 flex-wrap">
                                        {angle.edge && (
                                           <div className={`flex items-center justify-center px-3.5 py-1.5 rounded-full backdrop-blur-md
                                                ${isHighEdge ? 'bg-[#34C759]/10 text-[#34C759] border border-[#34C759]/20' 
                                                : isMedEdge ? 'bg-[#FF9F0A]/10 text-[#FF9F0A] border border-[#FF9F0A]/20' 
                                                : 'bg-white/5 text-[#EBEBF5]/70 border border-white/5'}`}>
                                               <span className="text-[13px] font-medium tracking-tight">
                                                   Edge: {angle.edge}
                                               </span>
                                           </div>
                                        )}
                                        {angle.odds && (
                                            <div className="flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#2C2C2E]/80 border border-white/5 backdrop-blur-md shadow-inner text-white">
                                                <TrendingUp className="h-[14px] w-[14px] text-white/50" />
                                                <span className="text-[13px] font-medium">{angle.odds}</span>
                                            </div>
                                        )}
                                    </div>
                                    
                                    {/* Recommendation Block */}
                                    {angle.recommendation && (
                                        <div className="mt-2 flex items-center justify-between p-4 bg-gradient-to-r from-white/5 to-transparent rounded-[20px] border border-white/5 backdrop-blur-sm group-hover:border-white/10 transition-colors">
                                            <div className="flex flex-col gap-1.5">
                                                <span className="text-[11px] text-[#EBEBF5]/50 font-semibold tracking-wide uppercase">Recommendation</span>
                                                <span className="text-[16px] font-semibold text-[#34C759] leading-tight flex items-center gap-2">
                                                    {angle.recommendation}
                                                </span>
                                            </div>
                                            <ChevronRight className="h-5 w-5 text-white/20 group-hover:text-white/40 transition-colors" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    );
                })}
            </AnimatePresence>
            {angles.length > 0 && (
                <div className="text-center mt-2 opacity-40">
                    <span className="text-[12px] text-white shadow-sm font-medium tracking-tight">Swipe horizontally to dismiss</span>
                </div>
            )}
        </div>
    </div>
  );
}
