import { AuraArtifact } from '../types/aura';

interface SportsQueryParams {
    team?: string;
    league?: string;
    date?: string; // YYYYMMDD
    include_odds?: boolean;
}

export async function handleSportsQuery(params: SportsQueryParams): Promise<AuraArtifact> {
    const { team, league, date } = params;

    if (!league) {
        return {
            id: `err_${Date.now()}`,
            type: 'SPORTS_ARTIFACT',
            resolution_state: 'GROUNDING_FAULT',
            context_summary: "Couldn't determine which league you meant. Try naming the league (e.g., NBA, NFL)."
        };
    }

    const safeLeague = league.toLowerCase();
    
    // ESPN API format: https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard
    let sport = 'basketball';
    if (safeLeague === 'nfl') sport = 'football';
    if (safeLeague === 'mlb') sport = 'baseball';
    if (safeLeague === 'nhl') sport = 'hockey';

    try {
        let res: Response;
        let standingsData: any = null;

        const url = `https://site.api.espn.com/apis/site/v2/sports/${sport}/${safeLeague}/scoreboard${date ? `?dates=${date}` : ''}`;
        const standingsUrl = `https://site.api.espn.com/apis/v2/sports/${sport}/${safeLeague}/standings`;
        
        // Fetch parallel
        const responses = await Promise.allSettled([
            fetch(url),
            team ? fetch(standingsUrl).catch(() => null) : Promise.resolve(null)
        ]);

        const [scoreboardResult, standingsResult] = responses;

        if (scoreboardResult.status === 'fulfilled') {
             res = scoreboardResult.value;
             if (!res.ok) throw new Error(`ESPN API returned ${res.status}`);
        } else {
             throw new Error("Failed to fetch scoreboard");
        }

        if (standingsResult.status === 'fulfilled' && standingsResult.value) {
            const tempRes = standingsResult.value;
            if (tempRes && tempRes.ok) {
                 standingsData = await tempRes.json();
            }
        }

        const data = await res.json();

        if (!data.events || data.events.length === 0) {
            return {
                id: `evt_none_${Date.now()}`,
                type: 'SPORTS_ARTIFACT',
                resolution_state: 'NO_GAMES_SCHEDULED',
                context_summary: `No ${safeLeague.toUpperCase()} games scheduled${date ? ` on ${date}` : " live"}.`
            };
        }

        // Filter by team if requested
        let events = data.events;
        if (team) {
            const searchTeam = team.toLowerCase();
            events = events.filter((e: any) => {
                return e.competitions[0].competitors.some((c: any) => {
                    return c.team.abbreviation.toLowerCase() === searchTeam || 
                           c.team.name.toLowerCase().includes(searchTeam) ||
                           c.team.displayName.toLowerCase().includes(searchTeam);
                });
            });
        }

        if (events.length === 0) {
             return {
                id: `evt_none_team_${Date.now()}`,
                type: 'SPORTS_ARTIFACT',
                resolution_state: 'NO_GAMES_SCHEDULED',
                context_summary: `No matching games found for '${team}' in ${safeLeague.toUpperCase()}${date ? ` on ${date}` : " live"}.`
            };
        }

        const parsedEvents = await Promise.all(events.map(async (game: any) => {
            const comp = game.competitions[0];
            const homeCompetitor = comp.competitors.find((c: any) => c.homeAway === 'home');
            const awayCompetitor = comp.competitors.find((c: any) => c.homeAway === 'away');

            const homeScoreRaw = parseInt(homeCompetitor.score, 10);
            const awayScoreRaw = parseInt(awayCompetitor.score, 10);

            const isPreGame = comp.status.type.state === 'pre';

            const eventData: any = {
                game_id: game.id,
                status: comp.status.type.name,
                short_status: comp.status.type.shortDetail,
                start_time: game.date,
                venue: comp.venue?.fullName,
                home_team: {
                    id: homeCompetitor.team.id,
                    name: homeCompetitor.team.name,
                    abbreviation: homeCompetitor.team.abbreviation,
                    logo: homeCompetitor.team.logo,
                    ...(isPreGame ? {} : { score: isNaN(homeScoreRaw) ? undefined : homeScoreRaw })
                },
                away_team: {
                    id: awayCompetitor.team.id,
                    name: awayCompetitor.team.name,
                    abbreviation: awayCompetitor.team.abbreviation,
                    logo: awayCompetitor.team.logo,
                    ...(isPreGame ? {} : { score: isNaN(awayScoreRaw) ? undefined : awayScoreRaw })
                }
            };

            if (isPreGame) {
                try {
                     const fetchInjuries = async (teamId: string, teamAbbr: string) => {
                          const rosterRes = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${sport}/${safeLeague}/teams/${teamId}/roster`);
                          if (!rosterRes.ok) return null;
                          const rosterData = await rosterRes.json();
                          const injured: any[] = [];
                          rosterData.athletes.forEach((group: any) => {
                              group.items.forEach((athlete: any) => {
                                  let statusStr = '';
                                  if (athlete.injuries && athlete.injuries.length > 0) {
                                      statusStr = athlete.injuries[0].status || 'Out';
                                  } else if (athlete.status && athlete.status.id !== '1') {
                                      statusStr = athlete.status.name || 'Out';
                                  }
                                  
                                  if (statusStr && !statusStr.toLowerCase().includes('active')) {
                                       injured.push({
                                           id: athlete.id,
                                           name: athlete.fullName,
                                           position: athlete.position?.abbreviation || group.position,
                                           status: statusStr
                                       });
                                  }
                              });
                          });

                          // Only return if there are injured players, and optionally sort or limit if too many, but let's keep it simple for now.
                          if (injured.length > 0) {
                              return {
                                  teamAbbreviation: teamAbbr,
                                  players: injured
                              };
                          }
                          return null;
                     };

                     const [homeInjuries, awayInjuries] = await Promise.all([
                          fetchInjuries(eventData.home_team.id, eventData.home_team.abbreviation),
                          fetchInjuries(eventData.away_team.id, eventData.away_team.abbreviation)
                     ]);

                     const injuries = [];
                     if (homeInjuries) injuries.push(homeInjuries);
                     if (awayInjuries) injuries.push(awayInjuries);

                     if (injuries.length > 0) {
                          eventData.injuries = injuries;
                     }
                } catch (e) {
                    console.log('Error fetching injuries', e);
                }
            }

            return eventData;
        }));

        let leagueContext = undefined;
        if (standingsData && standingsData.children) {
            const searchTeam = team!.toLowerCase();
            let foundTeamEntry: any = null;
            let groupName = '';

            for (const conf of standingsData.children) {
                if (conf.standings && conf.standings.entries) {
                     const match = conf.standings.entries.find((e: any) => 
                         e.team.abbreviation.toLowerCase() === searchTeam || 
                         e.team.name.toLowerCase().includes(searchTeam) ||
                         e.team.displayName.toLowerCase().includes(searchTeam)
                     );
                     if (match) {
                          foundTeamEntry = match;
                          groupName = conf.name;
                          break;
                     }
                }
                
                // Sometimes standings are nested one level deeper (like divisions inside conferences/leagues)
                if (conf.children) {
                     for (const div of conf.children) {
                          if (div.standings && div.standings.entries) {
                              const match = div.standings.entries.find((e: any) => 
                                  e.team.abbreviation.toLowerCase() === searchTeam || 
                                  e.team.name.toLowerCase().includes(searchTeam) ||
                                  e.team.displayName.toLowerCase().includes(searchTeam)
                              );
                              if (match) {
                                   foundTeamEntry = match;
                                   groupName = div.name;
                                   break;
                              }
                          }
                     }
                }
                
                if (foundTeamEntry) break;
            }

            if (foundTeamEntry) {
                 const getStat = (name: string, fallback: string = '-') => {
                     const stat = foundTeamEntry.stats.find((s: any) => s.name === name);
                     return stat ? stat.displayValue : fallback;
                 };

                 leagueContext = {
                     teamAbbreviation: foundTeamEntry.team.abbreviation,
                     groupName: groupName,
                     gamesBack: getStat('gamesBehind'),
                     streak: getStat('streak'),
                     winPercent: getStat('winPercent'),
                     overallRecord: getStat('overall')
                 };
            }
        }

        return {
            id: `evt_${Date.now()}`,
            type: 'SPORTS_ARTIFACT',
            resolution_state: 'LIVE_DATA',
            data: {
                events: parsedEvents,
                league_context: leagueContext
            }
        };

    } catch (e: any) {
        console.error('[SPORTS_HANDLER_ERR]', e);
        return {
            id: `err_${Date.now()}`,
            type: 'SPORTS_ARTIFACT',
            resolution_state: 'GROUNDING_FAULT',
            context_summary: "A connection error occurred while querying the sports data source."
        };
    }
}
