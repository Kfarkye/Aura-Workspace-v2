import { SportsData, LeagueContext } from '../types/aura';
import { CalendarDays, Trophy, TrendingUp, AlertTriangle } from 'lucide-react';

interface SportsCalendarProps {
  games: SportsData[];
  leagueContext?: LeagueContext;
}

export function SportsCalendar({ games, leagueContext }: SportsCalendarProps) {
  const getDayStr = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  const groupedGames = games.reduce((acc, game) => {
    const gameDate = new Date(game.start_time);
    const dayStr = getDayStr(gameDate);
    if (!acc[dayStr]) acc[dayStr] = [];
    acc[dayStr].push(game);
    return acc;
  }, {} as Record<string, SportsData[]>);

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
      {leagueContext && (
         <div className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-xl p-5 mb-1 relative group">
              <div className="flex items-center gap-2 mb-4">
                  <Trophy className="h-4 w-4 text-emerald-400" />
                  <h4 className="text-sm font-semibold text-neutral-200">Playoff Implications</h4>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-mono text-neutral-500 tracking-wider">Standing</span>
                      <span className="text-xl font-medium text-neutral-100 flex items-end gap-1">{leagueContext.teamAbbreviation} <span className="text-xs text-neutral-600 mb-1">{leagueContext.groupName}</span></span>
                  </div>
                  <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-mono text-neutral-500 tracking-wider">Seed</span>
                      <span className="text-xl font-medium text-emerald-400">#{leagueContext.seed}</span>
                  </div>
                  <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-mono text-neutral-500 tracking-wider">Games Back</span>
                      <span className="text-xl font-medium text-neutral-200">{leagueContext.gamesBack}</span>
                  </div>
                  <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-mono text-neutral-500 tracking-wider">Record</span>
                      <span className="text-xl font-medium text-neutral-200">{leagueContext.overallRecord} <span className="text-xs text-neutral-500 font-mono tracking-tighter">({leagueContext.winPercent})</span></span>
                  </div>
                  <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-mono text-neutral-500 tracking-wider">Streak</span>
                      <div className="flex items-center gap-1.5 mt-1 text-emerald-400 font-medium">
                         <TrendingUp className="h-4 w-4" />
                         <span>{leagueContext.streak}</span>
                      </div>
                  </div>
              </div>
         </div>
      )}

      {Object.entries(groupedGames).map(([dateLabel, dayGames]) => (
        <div key={dateLabel} className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl">
          <div className="bg-neutral-950/50 px-5 py-3 border-b border-neutral-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-emerald-500" />
              <h4 className="text-sm font-semibold text-neutral-200 tracking-wide uppercase">{dateLabel}</h4>
            </div>
            <span className="text-xs font-mono text-neutral-500">{dayGames.length} Event{dayGames.length !== 1 ? 's' : ''}</span>
          </div>
          
          <div className="flex flex-col divide-y divide-neutral-800/60">
            {dayGames.map((game) => {
               const gameDate = new Date(game.start_time);
               const timeString = gameDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
               const isFinal = game.status.includes('FINAL') || game.status.includes('FT') || game.status.includes('Completed');
               const isLive = game.status.includes('IN_PROGRESS') || game.status.includes('LIVE') || game.status.includes('Half');
               
               return (
                 <div key={game.game_id} className="p-4 hover:bg-neutral-800/30 transition-colors cursor-default relative group flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                       {/* Teams */}
                       <div className="flex flex-col gap-3 w-1/2">
                          {/* Away Team */}
                          <div className="flex items-center gap-3">
                             <div className="h-6 w-6 bg-neutral-950 rounded-full flex items-center justify-center overflow-hidden border border-neutral-800 shadow-sm shrink-0">
                               {game.away_team.logo ? (
                                  <img src={game.away_team.logo} alt={game.away_team.abbreviation} className="w-5 h-5 object-contain" />
                               ) : (
                                  <span className="text-[9px] font-bold text-neutral-400">{game.away_team.abbreviation}</span>
                               )}
                             </div>
                             <span className={`text-sm font-medium ${game.away_team.score !== undefined && game.away_team.score > (game.home_team.score || 0) ? 'text-white' : 'text-neutral-300'}`}>
                               {game.away_team.name}
                             </span>
                          </div>
                          
                          {/* Home Team */}
                          <div className="flex items-center gap-3">
                             <div className="h-6 w-6 bg-neutral-950 rounded-full flex items-center justify-center overflow-hidden border border-neutral-800 shadow-sm shrink-0">
                               {game.home_team.logo ? (
                                  <img src={game.home_team.logo} alt={game.home_team.abbreviation} className="w-5 h-5 object-contain" />
                               ) : (
                                  <span className="text-[9px] font-bold text-neutral-400">{game.home_team.abbreviation}</span>
                               )}
                             </div>
                             <span className={`text-sm font-medium ${game.home_team.score !== undefined && game.home_team.score > (game.away_team.score || 0) ? 'text-white' : 'text-neutral-300'}`}>
                               {game.home_team.name}
                             </span>
                          </div>
                       </div>
                       
                       {/* Scores or Time */}
                       <div className="flex gap-6 items-center">
                          {(game.away_team.score !== undefined || game.home_team.score !== undefined) ? (
                              <div className="flex flex-col gap-2 items-end justify-center min-w-[32px]">
                                 <span className={`text-sm font-mono ${game.away_team.score !== undefined && game.away_team.score > (game.home_team.score || 0) ? 'text-emerald-400 font-semibold' : 'text-neutral-200'}`}>{game.away_team.score ?? '-'}</span>
                                 <span className={`text-sm font-mono ${game.home_team.score !== undefined && game.home_team.score > (game.away_team.score || 0) ? 'text-emerald-400 font-semibold' : 'text-neutral-200'}`}>{game.home_team.score ?? '-'}</span>
                              </div>
                          ) : (
                              <div className="text-right">
                                  <div className="text-sm font-medium text-neutral-200 font-mono tracking-tight">{timeString}</div>
                              </div>
                          )}

                          {/* Status Badge */}
                          <div className="flex flex-col items-end w-24">
                              {isLive ? (
                                  <div className="flex items-center gap-1.5 px-2 py-0.5 bg-red-950/40 border border-red-900/50 rounded-full">
                                     <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></div>
                                     <span className="text-[10px] font-bold text-red-500 tracking-wider">LIVE</span>
                                  </div>
                              ) : isFinal ? (
                                  <span className="text-xs font-mono text-neutral-600 font-semibold uppercase">{game.short_status || 'FT'}</span>
                              ) : (
                                  <span className="text-xs font-mono text-neutral-500 font-medium uppercase">{game.short_status || 'SCHED'}</span>
                              )}
                          </div>
                       </div>
                    </div>
                    
                    {/* Injury Impact */}
                    {game.injuries && game.injuries.length > 0 && (
                       <div className="mt-2 bg-rose-950/20 border border-rose-900/30 rounded-xl p-3 flex flex-col gap-2 relative overflow-hidden">
                          <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-rose-500 to-rose-900" />
                          <div className="flex items-center gap-1.5 px-2 pb-2 border-b border-rose-950/50">
                              <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                              <span className="text-[10px] font-mono text-rose-400 uppercase tracking-widest font-semibold pb-0.5">Injury Impact</span>
                          </div>
                          <div className="flex flex-col gap-3 pl-2 pt-1">
                             {game.injuries.map(teamInjs => (
                                <div key={teamInjs.teamAbbreviation} className="flex gap-3">
                                    <span className="text-xs font-bold text-neutral-400 w-8 pt-0.5">{teamInjs.teamAbbreviation}</span>
                                    <div className="flex flex-wrap gap-2 flex-1">
                                        {teamInjs.players.slice(0, 5).map((p: any) => (
                                            <div key={p.id} className="flex items-center gap-1.5 bg-neutral-950/50 border border-rose-900/30 rounded-md px-2 py-1 shadow-sm">
                                               <span className="text-[10px] text-neutral-500 font-medium">{p.position}</span>
                                               <span className="text-[11px] text-neutral-300 font-medium">{p.name}</span>
                                               <span className="text-[9px] text-rose-500/90 uppercase font-mono tracking-tight font-semibold">{p.status}</span>
                                            </div>
                                        ))}
                                        {teamInjs.players.length > 5 && (
                                           <span className="text-[10px] text-neutral-500 self-center font-mono">+{teamInjs.players.length - 5} more</span>
                                        )}
                                    </div>
                                </div>
                             ))}
                          </div>
                       </div>
                    )}

                    {/* Embedded Odds UI */}
                    {(game as any).odds && (game as any).odds.length > 0 && (
                        <div className="pt-3 border-t border-neutral-800/50 grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">
                           {((game as any).odds).map((odd: any, idx: number) => (
                               <div key={idx} className="bg-neutral-900/50 p-2 rounded border border-neutral-800/80 flex flex-col gap-1 col-span-2 md:col-span-4">
                                   <div className="text-[10px] font-mono text-neutral-500 uppercase flex items-center justify-between">
                                       <span>{odd.provider} (Odds)</span>
                                   </div>
                                   <div className="flex items-center gap-4 text-xs mt-1">
                                       {odd.details && <span className="font-semibold text-emerald-400"><span className="text-neutral-500 font-mono text-[10px] mr-1">SPREAD</span>{odd.details}</span>}
                                       {odd.overUnder && <span className="font-semibold text-emerald-400"><span className="text-neutral-500 font-mono text-[10px] mr-1">O/U</span>{odd.overUnder}</span>}
                                       {odd.moneyline && <span className="font-semibold text-emerald-400"><span className="text-neutral-500 font-mono text-[10px] mr-1">ML</span>{odd.moneyline}</span>}
                                   </div>
                               </div>
                           ))}
                        </div>
                    )}
                 </div>
               );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
