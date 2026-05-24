import { PlayerPropArtifactData } from '../types/aura';
import { User } from 'lucide-react';

interface PlayerPropProgressProps {
    data: PlayerPropArtifactData;
}

export function PlayerPropProgress({ data }: PlayerPropProgressProps) {
    const { props } = data;

    return (
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl p-5 mb-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
             <div className="flex justify-between items-center mb-6 pb-4 border-b border-neutral-800/60">
                 <div className="flex items-center gap-2">
                     <User className="h-5 w-5 text-emerald-400" />
                     <h4 className="text-sm font-semibold text-neutral-200">Player Props (Live Tracker)</h4>
                 </div>
             </div>

             <div className="flex flex-col gap-5">
                 {props.map((prop, idx) => {
                     const isOver = prop.currentValue > prop.propLine;
                     const progressPct = Math.min((prop.currentValue / prop.propLine) * 100, 100);
                     const barColor = isOver ? 'bg-emerald-500' : 'bg-neutral-500';

                     return (
                         <div key={idx} className="flex flex-col gap-3">
                             <div className="flex justify-between items-center">
                                 <div className="flex items-center gap-3">
                                     <div className="w-10 h-10 rounded-full bg-neutral-800 overflow-hidden border border-neutral-700">
                                         {prop.headshot ? (
                                            <img src={prop.headshot} alt={prop.playerName} className="w-full h-full object-cover object-top" />
                                         ) : (
                                            <User className="w-full h-full p-2 text-neutral-500" />
                                         )}
                                     </div>
                                     <div className="flex flex-col">
                                         <span className="text-sm font-bold text-neutral-100">{prop.playerName}</span>
                                         <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-widest">{prop.teamAbbreviation} • {prop.statName}</span>
                                     </div>
                                 </div>
                                 
                                 <div className="flex flex-col items-end text-neutral-300 text-sm font-mono gap-1">
                                    <div className="flex gap-2">
                                        <div className="flex flex-col items-end bg-neutral-950 p-1.5 rounded-md border border-neutral-800">
                                            <span className="text-[9px] text-neutral-500">O {prop.propLine}</span>
                                            <span className="text-xs text-neutral-300">{prop.overPrice}</span>
                                        </div>
                                        <div className="flex flex-col items-end bg-neutral-950 p-1.5 rounded-md border border-neutral-800">
                                            <span className="text-[9px] text-neutral-500">U {prop.propLine}</span>
                                            <span className="text-xs text-neutral-300">{prop.underPrice}</span>
                                        </div>
                                    </div>
                                 </div>
                             </div>

                             <div className="flex items-center gap-3 w-full pl-[52px]">
                                 <div className="flex-1 bg-neutral-950 h-2.5 rounded-full overflow-hidden border border-neutral-800 shadow-inner relative">
                                     <div 
                                         className={`h-full ${barColor} transition-all duration-1000 ease-out`} 
                                         style={{ width: `${progressPct}%`, backgroundColor: isOver ? undefined : prop.teamColor }} 
                                     />
                                     {/* Threshold marker */}
                                     {prop.propLine > 0 && Math.floor((100 / prop.propLine) * prop.propLine) <= 100 && (
                                         <div className="absolute top-0 bottom-0 w-0.5 bg-neutral-300" style={{ left: '99%' }} />
                                     )}
                                 </div>
                                 <div className="w-16 text-right text-xs font-mono">
                                     <span className={isOver ? "text-emerald-400 font-bold" : "text-neutral-300"}>
                                         {prop.currentValue}
                                     </span>
                                     <span className="text-neutral-600"> / {prop.propLine}</span>
                                 </div>
                             </div>
                         </div>
                     );
                 })}
                 {props.length === 0 && (
                     <div className="text-center p-4 bg-neutral-950 border border-neutral-800 border-dashed rounded-xl text-neutral-500 text-xs">
                         No player props available for this event yet.
                     </div>
                 )}
             </div>
        </div>
    );
}
