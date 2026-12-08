'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { supabase } from '../lib/supabase'
import { divisionInfo, SEASON_CONFIG, getTotalWeeks, getSeasonLabel, resolveCurrentSeason } from '../lib/constants'
import SeasonManager from './components/admin/SeasonManager'
import TeamManager from './components/admin/TeamManager'
import PlayerManager from './components/admin/PlayerManager'
import FixtureManager from './components/admin/FixtureManager'
import SignupManager from './components/admin/SignupManager'

const CURRENT_SEASON = 4

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-900 flex items-center justify-center"><div className="text-cyan-400 text-xl">Loading...</div></div>}>
      <HomeContent />
    </Suspense>
  )
}

function HomeContent() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const [view, setView] = useState(searchParams.get('view') || 'standings')
  const [selectedDivision, setSelectedDivision] = useState(Number(searchParams.get('division')) || 1)
  const [teams, setTeams] = useState([])
  const [standings, setStandings] = useState([])
  const [matches, setMatches] = useState([])
  const [pendingSubmissions, setPendingSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [selectedTeam, setSelectedTeam] = useState(null)
  const [selectedSeason, setSelectedSeason] = useState(Number(searchParams.get('season')) || CURRENT_SEASON)
  const [initialTeamId] = useState(searchParams.get('team'))
  const [initialSeasonParam] = useState(searchParams.get('season'))
  const [seasons, setSeasons] = useState([])
  const [seasonSynced, setSeasonSynced] = useState(false)

  // Follow the admin-set current season once the DB list loads, unless the
  // URL pinned a specific season. CURRENT_SEASON is only the pre-load default.
  useEffect(() => {
    if (seasonSynced || initialSeasonParam || seasons.length === 0) return
    setSeasonSynced(true)
    const current = resolveCurrentSeason(seasons)
    if (current && current !== selectedSeason) setSelectedSeason(current)
  }, [seasons])

  // Sync state to URL
  useEffect(() => {
    const params = new URLSearchParams()
    const defaultSeason = resolveCurrentSeason(seasons) ?? CURRENT_SEASON
    if (view !== 'standings') params.set('view', view)
    if (selectedDivision !== 1) params.set('division', selectedDivision)
    if (selectedSeason !== defaultSeason) params.set('season', selectedSeason)
    if (selectedTeam) params.set('team', selectedTeam.id)
    const qs = params.toString()
    router.replace(qs ? `/?${qs}` : '/', { scroll: false })
  }, [view, selectedDivision, selectedSeason, selectedTeam, seasons])

  // Fetch data on mount and when season changes
  useEffect(() => {
    fetchData()
  }, [selectedSeason])

  const fetchData = async ({ spinner = true } = {}) => {
    if (spinner) setLoading(true)

    const [teamsRes, standingsRes, matchesRes, submissionsRes, seasonsRes] = await Promise.all([
      supabase.from('teams').select('*').eq('season', selectedSeason).order('division').order('name'),
      supabase.from('standings').select('*').eq('season', selectedSeason),
      supabase.from('matches').select('*').eq('season', selectedSeason).order('created_at', { ascending: false }),
      supabase.from('match_submissions').select('*').eq('status', 'pending').order('created_at', { ascending: false }),
      supabase.from('seasons').select('*').order('season'),
    ])

    if (teamsRes.data) {
      setTeams(teamsRes.data)
      // Restore selected team from URL on initial load
      if (initialTeamId && !selectedTeam) {
        const team = teamsRes.data.find(t => t.id === initialTeamId)
        if (team) setSelectedTeam(team)
      }
    }
    if (standingsRes.data) setStandings(standingsRes.data)
    if (matchesRes.data) setMatches(matchesRes.data)
    if (submissionsRes.data) setPendingSubmissions(submissionsRes.data)
    if (seasonsRes.data && seasonsRes.data.length) setSeasons(seasonsRes.data)

    if (spinner) setLoading(false)
  }

  // Refresh data without the full-page spinner, so a component that triggered
  // the refresh (e.g. a stats upload) stays mounted and can show its own
  // success message instead of being unmounted by the loading screen.
  const refreshData = () => fetchData({ spinner: false })

  const getTeamName = (teamId) => {
    const team = teams.find(t => t.id === teamId)
    return team?.name || 'Unknown'
  }

  const getDivisionStandings = (divisionId) => {
    const divStandings = standings.filter(s => s.division === divisionId)
    const divTeams = teams.filter(t => t.division === divisionId)
    // Merge in teams that have no standings entry (no matches yet)
    const standingsIds = new Set(divStandings.map(s => s.id))
    const merged = [
      ...divStandings,
      ...divTeams.filter(t => !standingsIds.has(t.id)).map(t => ({
        id: t.id, name: t.name, division: t.division, players: t.players,
        wins: 0, losses: 0, maps_won: 0, maps_lost: 0, map_diff: 0,
      })),
    ]
    return merged.sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins
      return b.map_diff - a.map_diff
    })
  }

  const getDivisionMatches = (divisionId) => {
    return matches.filter(m => m.division === divisionId)
  }

  const divisions = [...new Set(teams.map(t => t.division))].sort((a, b) => a - b)
  const seasonLabel = getSeasonLabel(seasons, selectedSeason)
  const seasonWeeks = getTotalWeeks(seasons, selectedSeason)

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] text-white flex items-center justify-center">
        <div className="text-cyan-400 text-xl">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white font-sans">
      {/* Header */}
      <header className="relative overflow-hidden border-b border-cyan-500/20">
        <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-transparent to-purple-500/10" />
        <div className="absolute inset-0 opacity-30" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M30 0L60 30L30 60L0 30Z' fill='none' stroke='%2306b6d4' stroke-width='0.5' opacity='0.3'/%3E%3C/svg%3E")`
        }} />
        
        <div className="relative max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center gap-4">
            <img
              src="/logo.png"
              alt="HDC Logo"
              className="w-20 h-20 rounded-full"
            />
            <div className="flex-1">
              <h1 className="text-3xl font-black tracking-tight bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                HALO DIVISIONAL CHAMPIONSHIP
              </h1>
              <p className="text-cyan-500/60 text-sm tracking-widest uppercase">{seasonLabel} • {seasonWeeks} Week Cycle</p>
            </div>
            <a
              href="https://www.twitch.tv/halodivchampionship"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-1.5 bg-[#9146FF]/20 border border-[#9146FF]/40 rounded-lg text-sm font-semibold text-[#bf94ff] hover:bg-[#9146FF]/30 transition-colors"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
              </svg>
              <span className="hidden sm:inline">Twitch</span>
            </a>
            <select
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(Number(e.target.value))}
              className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-gray-300 hover:border-cyan-500/50 focus:outline-none focus:border-cyan-500"
            >
              {(seasons.length
                ? seasons.map(s => ({ num: s.season, label: s.label }))
                : Object.entries(SEASON_CONFIG).map(([num, cfg]) => ({ num: Number(num), label: cfg.label }))
              ).map(s => (
                <option key={s.num} value={s.num}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="border-b border-cyan-500/20 bg-black/40 backdrop-blur sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex gap-1 overflow-x-auto">
            {[
              { id: 'standings', label: 'Standings' },
              { id: 'fixtures', label: 'Fixtures' },
              { id: 'leaderboards', label: 'Leaderboards' },
              { id: 'submit', label: 'Submit Result' },
              { id: 'getinvolved', label: 'Get Involved' },
              { id: 'admin', label: 'Admin' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setView(tab.id)}
                className={`px-6 py-4 text-sm font-semibold tracking-wide transition-all relative whitespace-nowrap
                  ${view === tab.id 
                    ? 'text-cyan-400' 
                    : 'text-gray-500 hover:text-gray-300'}`}
              >
                {tab.label}
                {view === tab.id && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-400 to-blue-500" />
                )}
                {tab.id === 'admin' && pendingSubmissions.length > 0 && (
                  <span className="ml-2 px-2 py-0.5 bg-red-500 text-white text-xs rounded-full">
                    {pendingSubmissions.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        {view === 'standings' && !selectedTeam && (
          <StandingsView
            selectedDivision={selectedDivision}
            setSelectedDivision={setSelectedDivision}
            standings={getDivisionStandings(selectedDivision)}
            matches={getDivisionMatches(selectedDivision)}
            getTeamName={getTeamName}
            onTeamClick={setSelectedTeam}
            divisions={divisions}
          />
        )}

        {view === 'standings' && selectedTeam && (
          <TeamView
            team={selectedTeam}
            matches={matches}
            getTeamName={getTeamName}
            onBack={() => setSelectedTeam(null)}
            season={selectedSeason}
          />
        )}

        {view === 'submit' && (
          <SubmitResultForm
            teams={teams}
            onSubmitSuccess={refreshData}
            season={selectedSeason}
            seasons={seasons}
          />
        )}

        {view === 'fixtures' && (
          <FixturesView
            selectedDivision={selectedDivision}
            setSelectedDivision={setSelectedDivision}
            teams={teams}
            getTeamName={getTeamName}
            season={selectedSeason}
            seasons={seasons}
          />
        )}

        {view === 'leaderboards' && (
          <LeaderboardsView
            selectedDivision={selectedDivision}
            setSelectedDivision={setSelectedDivision}
            season={selectedSeason}
            divisions={divisions}
          />
        )}

        {view === 'getinvolved' && (
          <GetInvolvedView currentSeason={seasons.find(s => s.is_current)?.season ?? CURRENT_SEASON} />
        )}

        {view === 'admin' && (
          <AdminPanel
            isAdmin={isAdmin}
            setIsAdmin={setIsAdmin}
            pendingSubmissions={pendingSubmissions}
            teams={teams}
            getTeamName={getTeamName}
            onDataChange={refreshData}
            season={selectedSeason}
            seasons={seasons}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 mt-16">
        <div className="max-w-6xl mx-auto px-4 py-10">
          {/* Sponsors */}
          <div className="flex items-center justify-center gap-8 mb-8">
            <span className="text-xs text-gray-600 uppercase tracking-wider">Sponsored by</span>
            <a href="https://punthub.co.uk" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors font-semibold">
              PuntHub.co.uk
            </a>
            <a href="https://xcloudbot.co.uk" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors font-semibold">
              xCloudBot.co.uk
            </a>
            <a href="https://www.automation-agency.co.uk/" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors font-semibold">
              Automation-Agency.co.uk
            </a>
            <a href="https://www.ai-guys.co.uk/" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors font-semibold">
              AI-Guys.co.uk
            </a>
          </div>

          {/* Get Involved */}
          <div className="bg-white/5 rounded-xl p-6 mb-8">
            <h3 className="text-lg font-bold text-center mb-4">Get Involved</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center text-sm">
              <div>
                <div className="text-gray-400 mb-1">Join the Community</div>
                <a href="https://discord.gg/UJRCRR63" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:text-cyan-300">
                  Discord Server
                </a>
              </div>
              <div>
                <div className="text-gray-400 mb-1">Sponsorship & Collaboration</div>
                <a href="mailto:EuropeanhaloDL@gmail.com" className="text-cyan-400 hover:text-cyan-300">
                  EuropeanhaloDL@gmail.com
                </a>
              </div>
              <div>
                <div className="text-gray-400 mb-1">Contact</div>
                <span className="text-gray-300">Phoenix (foinika) on Discord</span>
              </div>
            </div>
          </div>

          {/* Copyright */}
          <div className="text-center text-gray-600 text-sm">
            Halo Divisional Championship • {seasonLabel}
          </div>
        </div>
      </footer>
    </div>
  )
}

// Season signup form (solo / duo / trio / full team of 4)
function SignupForm({ currentSeason }) {
  const SIZE_OPTIONS = [
    { size: 1, label: 'Solo' },
    { size: 2, label: 'Duo' },
    { size: 3, label: 'Trio' },
    { size: 4, label: 'Full team' },
  ]
  const [size, setSize] = useState(1)
  const [gamertags, setGamertags] = useState(['', '', '', ''])
  const [teamName, setTeamName] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const setTag = (i, value) => {
    const next = [...gamertags]
    next[i] = value
    setGamertags(next)
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    const tags = gamertags.slice(0, size).map(t => t.trim())
    if (tags.some(t => !t)) {
      setError(size === 1 ? 'Please enter your gamertag' : `Please fill in all ${size} gamertags`)
      return
    }
    setBusy(true)
    const { error } = await supabase.from('signups').insert({
      season: currentSeason || null,
      group_size: size,
      team_name: size === 4 && teamName.trim() ? teamName.trim() : null,
      gamertags: tags,
    })
    setBusy(false)
    if (error) { setError(error.message); return }
    setDone(true)
    setGamertags(['', '', '', ''])
    setTeamName('')
  }

  if (done) {
    return (
      <div className="bg-gradient-to-b from-white/10 to-white/5 rounded-xl p-6 border border-green-500/30 text-center space-y-3">
        <div className="text-3xl">✅</div>
        <h2 className="text-2xl font-bold text-green-400">You&apos;re signed up!</h2>
        <p className="text-gray-400">
          The admins will sort teams before the season starts — keep an eye on the Discord server for announcements.
        </p>
        <button onClick={() => setDone(false)} className="px-5 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-semibold transition-colors">
          Submit another signup
        </button>
      </div>
    )
  }

  return (
    <div className="bg-gradient-to-b from-white/10 to-white/5 rounded-xl p-6 border border-cyan-500/30">
      <h2 className="text-2xl font-bold mb-1">Sign Up to Play</h2>
      <p className="text-gray-400 mb-6">
        Enter as a solo, duo, or trio and we&apos;ll place you in a team — or bring a full team of 4.
      </p>
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="p-3 bg-red-500/20 text-red-400 rounded-lg text-sm">{error}</div>}

        <div>
          <label className="block text-sm font-semibold text-gray-400 mb-2">How many of you are signing up?</label>
          <div className="grid grid-cols-4 gap-2">
            {SIZE_OPTIONS.map(opt => (
              <button
                key={opt.size}
                type="button"
                onClick={() => setSize(opt.size)}
                className={`py-2.5 rounded-lg text-sm font-semibold transition-all border
                  ${size === opt.size
                    ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50'
                    : 'bg-black/40 text-gray-500 border-white/10 hover:text-gray-300'}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {size === 4 && (
          <input
            value={teamName}
            onChange={e => setTeamName(e.target.value)}
            className="w-full px-4 py-2.5 bg-[#1a1a2e] border border-white/10 rounded-lg focus:border-cyan-500/50 focus:outline-none"
            placeholder="Team name (optional)"
          />
        )}

        <div className="grid md:grid-cols-2 gap-3">
          {Array.from({ length: size }, (_, i) => (
            <input
              key={i}
              value={gamertags[i]}
              onChange={e => setTag(i, e.target.value)}
              className="w-full px-4 py-2.5 bg-[#1a1a2e] border border-white/10 rounded-lg focus:border-cyan-500/50 focus:outline-none"
              placeholder={size === 1 ? 'Your gamertag' : `Gamertag ${i + 1}`}
            />
          ))}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 rounded-lg font-bold transition-all disabled:opacity-50"
        >
          {busy ? 'Signing up…' : 'Sign Up'}
        </button>
      </form>
    </div>
  )
}

// Get Involved View Component
function GetInvolvedView({ currentSeason }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: 'general',
    message: ''
  })
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSending(true)
    
    // Create mailto link with form data
    const subject = encodeURIComponent(`[HDC ${formData.subject}] from ${formData.name}`)
    const body = encodeURIComponent(`Name: ${formData.name}\nEmail: ${formData.email}\nSubject: ${formData.subject}\n\nMessage:\n${formData.message}`)
    window.location.href = `mailto:EuropeanhaloDL@gmail.com?subject=${subject}&body=${body}`
    
    setSending(false)
    setSent(true)
    setTimeout(() => setSent(false), 3000)
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Hero Section */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
          Get Involved
        </h1>
        <p className="text-gray-400 text-lg">
          Join the Halo Divisional Championship community
        </p>
      </div>

      {/* Season Signup */}
      <SignupForm currentSeason={currentSeason} />

      {/* Options Grid */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Join as Player */}
        <div className="bg-gradient-to-b from-white/10 to-white/5 rounded-xl p-6 border border-white/10">
          <div className="text-3xl mb-4">🎮</div>
          <h3 className="text-xl font-bold mb-2">Play in the League</h3>
          <p className="text-gray-400 mb-4">
            Join our Discord server to register for the next season. All skill levels welcome across four divisions.
          </p>
          <a 
            href="https://discord.gg/UJRCRR63" 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[#5865F2] hover:bg-[#4752C4] text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
            </svg>
            Join Discord
          </a>
        </div>

        {/* Sponsor/Partner */}
        <div className="bg-gradient-to-b from-white/10 to-white/5 rounded-xl p-6 border border-white/10">
          <div className="text-3xl mb-4">🤝</div>
          <h3 className="text-xl font-bold mb-2">Sponsor or Partner</h3>
          <p className="text-gray-400 mb-4">
            Interested in sponsoring the league or partnering with us? We'd love to hear from you.
          </p>
          <a 
            href="mailto:EuropeanhaloDL@gmail.com?subject=Sponsorship Inquiry"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white px-5 py-2.5 rounded-lg font-semibold transition-all"
          >
            Contact Us
          </a>
        </div>

        {/* Stream/Content */}
        <div className="bg-gradient-to-b from-white/10 to-white/5 rounded-xl p-6 border border-white/10">
          <div className="text-3xl mb-4">📺</div>
          <h3 className="text-xl font-bold mb-2">Stream or Create Content</h3>
          <p className="text-gray-400 mb-4">
            Interested in casting matches or creating content around the league? Get in touch!
          </p>
          <a 
            href="mailto:EuropeanhaloDL@gmail.com?subject=Content Creator Inquiry"
            className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
          >
            Get in Touch
          </a>
        </div>

        {/* Volunteer */}
        <div className="bg-gradient-to-b from-white/10 to-white/5 rounded-xl p-6 border border-white/10">
          <div className="text-3xl mb-4">⚙️</div>
          <h3 className="text-xl font-bold mb-2">Help Run the League</h3>
          <p className="text-gray-400 mb-4">
            We're always looking for admins, moderators, and volunteers to help run events.
          </p>
          <a 
            href="mailto:EuropeanhaloDL@gmail.com?subject=Volunteer Inquiry"
            className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-5 py-2.5 rounded-lg font-semibold transition-colors"
          >
            Volunteer
          </a>
        </div>
      </div>

      {/* Contact Form */}
      <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 p-6">
        <h2 className="text-2xl font-bold mb-6">Send us a Message</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Your Name</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500"
                placeholder="John Spartan"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Your Email</label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500"
                placeholder="spartan@email.com"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Subject</label>
            <select
              value={formData.subject}
              onChange={(e) => setFormData({...formData, subject: e.target.value})}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="general">General Inquiry</option>
              <option value="sponsorship">Sponsorship</option>
              <option value="partnership">Partnership</option>
              <option value="content">Content Creation</option>
              <option value="volunteer">Volunteering</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Message</label>
            <textarea
              required
              rows={5}
              value={formData.message}
              onChange={(e) => setFormData({...formData, message: e.target.value})}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 resize-none"
              placeholder="Tell us what you're interested in..."
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white px-8 py-3 rounded-lg font-semibold transition-all disabled:opacity-50"
          >
            {sending ? 'Opening email...' : sent ? '✓ Email client opened!' : 'Send Message'}
          </button>
        </form>
      </div>

      {/* Direct Contact */}
      <div className="text-center text-gray-400">
        <p>Or reach out directly:</p>
        <div className="flex items-center justify-center gap-6 mt-3">
          <a href="mailto:EuropeanhaloDL@gmail.com" className="text-cyan-400 hover:text-cyan-300">
            EuropeanhaloDL@gmail.com
          </a>
          <span className="text-gray-600">•</span>
          <span>Phoenix (foinika) on Discord</span>
        </div>
      </div>
    </div>
  )
}

// Standings View Component
function StandingsView({ selectedDivision, setSelectedDivision, standings, matches, getTeamName, onTeamClick, divisions }) {
  return (
    <div className="space-y-8">
      {/* Division Tabs */}
      <div className="flex gap-2 flex-wrap">
        {divisions.map(div => (
          <button
            key={div}
            onClick={() => setSelectedDivision(div)}
            className={`px-5 py-2.5 rounded-lg font-semibold text-sm transition-all
              ${selectedDivision === div
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'}`}
          >
            {divisionInfo[div]?.name || `Division ${div}`}
          </button>
        ))}
      </div>

      {/* Standings Table */}
      <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
        <div className="p-6 border-b border-white/10">
          <h2 className="text-xl font-bold flex items-center gap-3">
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: divisionInfo[selectedDivision]?.color || '#4A90A4' }}
            />
            {divisionInfo[selectedDivision]?.name || `Division ${selectedDivision}`}
          </h2>
          <p className="text-gray-500 text-sm mt-1">
            Bo5 / Bo7 series • Map differential tiebreaker
          </p>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-gray-500 border-b border-white/10">
                <th className="text-left py-4 px-6 w-12">#</th>
                <th className="text-left py-4 px-6">Team</th>
                <th className="text-center py-4 px-4">P</th>
                <th className="text-center py-4 px-4">W</th>
                <th className="text-center py-4 px-4">L</th>
                <th className="text-center py-4 px-4">MW</th>
                <th className="text-center py-4 px-4">ML</th>
                <th className="text-center py-4 px-4">+/-</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((team, idx) => (
                <tr 
                  key={team.id}
                  className="border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer"
                  onClick={() => onTeamClick(team)}
                >
                  <td className="py-4 px-6">
                    <span className={`font-bold text-lg ${idx === 0 ? 'text-yellow-400' : idx === 1 ? 'text-gray-300' : idx === 2 ? 'text-amber-600' : 'text-gray-600'}`}>
                      {idx + 1}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <div className="font-semibold">{team.name}</div>
                    <div className="text-xs text-gray-500 leading-relaxed">
                      {Array.isArray(team.players) ? team.players.map((player, i) => (
                        <div key={i}>{player}</div>
                      )) : ''}
                    </div>
                  </td>
                  <td className="text-center py-4 px-4 text-gray-400">{team.wins + team.losses}</td>
                  <td className="text-center py-4 px-4 text-white">{team.wins}</td>
                  <td className="text-center py-4 px-4 text-white">{team.losses}</td>
                  <td className="text-center py-4 px-4 text-gray-400">{team.maps_won}</td>
                  <td className="text-center py-4 px-4 text-gray-400">{team.maps_lost}</td>
                  <td className="text-center py-4 px-4">
                    <span className={`font-bold ${team.map_diff > 0 ? 'text-green-400' : team.map_diff < 0 ? 'text-red-400' : 'text-gray-500'}`}>
                      {team.map_diff > 0 ? '+' : ''}{team.map_diff}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Results */}
      <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
        <div className="p-6 border-b border-white/10">
          <h2 className="text-xl font-bold">Recent Results</h2>
        </div>
        <div className="p-6">
          {matches.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No confirmed matches yet</p>
          ) : (
            <div className="space-y-3">
              {matches.filter(m => !(m.team1_maps === 0 && m.team2_maps === 0)).slice(0, 10).map(match => (
                <div key={match.id} className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
                  <div className="flex-1 text-right font-semibold">{getTeamName(match.team1_id)}</div>
                  <div className="px-6 py-2 mx-4 bg-black/40 rounded-lg font-mono font-bold">
                    <span className={match.team1_maps > match.team2_maps ? 'text-green-400' : 'text-gray-400'}>{match.team1_maps}</span>
                    <span className="text-gray-600 mx-2">-</span>
                    <span className={match.team2_maps > match.team1_maps ? 'text-green-400' : 'text-gray-400'}>{match.team2_maps}</span>
                  </div>
                  <div className="flex-1 font-semibold">{getTeamName(match.team2_id)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Team View Component
function TeamView({ team, matches, getTeamName, onBack, season }) {
  const [rosterStats, setRosterStats] = useState([])
  const [expandedMatch, setExpandedMatch] = useState(null)
  const [matchGames, setMatchGames] = useState({})
  const [loading, setLoading] = useState(true)

  const teamMatches = matches.filter(m => 
    m.team1_id === team.id || m.team2_id === team.id
  )

  useEffect(() => {
    fetchRosterStats()
  }, [team.id])

  const fetchRosterStats = async () => {
    setLoading(true)
    
    // Get all player stats for this team
    const { data: stats } = await supabase
      .from('player_stats')
      .select('*')
      .eq('team_id', team.id)
      .eq('season', season)
    
    if (stats && stats.length > 0) {
      // Aggregate by player
      const playerMap = {}
      stats.forEach(s => {
        const gt = s.player_gamertag
        if (!playerMap[gt]) {
          playerMap[gt] = {
            gamertag: gt,
            games: 0,
            kills: 0,
            deaths: 0,
            assists: 0,
            damage: 0,
            damageTaken: 0,
          }
        }
        playerMap[gt].games++
        playerMap[gt].kills += s.kills || 0
        playerMap[gt].deaths += s.deaths || 0
        playerMap[gt].assists += s.assists || 0
        playerMap[gt].damage += s.damage || 0
        playerMap[gt].damageTaken += s.damage_taken || 0
      })
      
      const roster = Object.values(playerMap).map(p => ({
        ...p,
        kd: p.deaths > 0 ? (p.kills / p.deaths).toFixed(2) : p.kills.toFixed(2),
        kda: p.deaths > 0 ? ((p.kills + p.assists) / p.deaths).toFixed(2) : (p.kills + p.assists).toFixed(2),
        avgDamage: p.games > 0 ? Math.round(p.damage / p.games) : 0,
        damageDiff: p.damage - p.damageTaken,
      }))
      
      roster.sort((a, b) => b.damageDiff - a.damageDiff)
      setRosterStats(roster)
    }
    
    setLoading(false)
  }

  const fetchMatchGames = async (matchId) => {
    if (matchGames[matchId]) {
      setExpandedMatch(expandedMatch === matchId ? null : matchId)
      return
    }
    
    const { data: games } = await supabase
      .from('games')
      .select('*')
      .eq('match_id', matchId)
      .order('game_number')
    
    const { data: stats } = await supabase
      .from('player_stats')
      .select('*')
      .eq('match_id', matchId)
    
    setMatchGames(prev => ({
      ...prev,
      [matchId]: { games: games || [], stats: stats || [] }
    }))
    setExpandedMatch(matchId)
  }

  return (
    <div className="space-y-6">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
      >
        ← Back to standings
      </button>
      
      {/* Team Header */}
      <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
        <div className="p-6 border-b border-white/10">
          <h2 className="text-2xl font-bold">{team.name}</h2>
          <p className="text-gray-500 text-sm mt-1">Division {team.division}</p>
        </div>
        
        {/* Roster Stats */}
        <div className="p-6">
          <h3 className="text-lg font-semibold mb-4">Roster Stats</h3>
          {loading ? (
            <p className="text-gray-500 text-center py-4">Loading...</p>
          ) : rosterStats.length === 0 ? (
            <div className="text-gray-500 text-center py-4">
              <p>No stats recorded yet</p>
              <div className="flex flex-wrap gap-2 justify-center mt-2">
                {Array.isArray(team.players) && team.players.map((player, idx) => (
                  <span key={idx} className="text-sm bg-white/5 px-3 py-1 rounded">{player}</span>
                ))}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs uppercase tracking-wider text-gray-500 border-b border-white/10">
                    <th className="text-left py-3 px-2">Player</th>
                    <th className="text-center py-3 px-2">Games</th>
                    <th className="text-center py-3 px-2">K</th>
                    <th className="text-center py-3 px-2">D</th>
                    <th className="text-center py-3 px-2">A</th>
                    <th className="text-center py-3 px-2">K/D</th>
                    <th className="text-center py-3 px-2">Avg Dmg</th>
                    <th className="text-center py-3 px-2">Dmg +/-</th>
                  </tr>
                </thead>
                <tbody>
                  {rosterStats.map((player, idx) => (
                    <tr key={player.gamertag} className="border-b border-white/5">
                      <td className="py-3 px-2 font-medium">{player.gamertag}</td>
                      <td className="text-center py-3 px-2 text-gray-400">{player.games}</td>
                      <td className="text-center py-3 px-2 text-green-400">{player.kills}</td>
                      <td className="text-center py-3 px-2 text-red-400">{player.deaths}</td>
                      <td className="text-center py-3 px-2 text-gray-400">{player.assists}</td>
                      <td className="text-center py-3 px-2 font-mono">{player.kd}</td>
                      <td className="text-center py-3 px-2 text-gray-400">{player.avgDamage.toLocaleString()}</td>
                      <td className={`text-center py-3 px-2 font-bold ${player.damageDiff > 0 ? 'text-green-400' : player.damageDiff < 0 ? 'text-red-400' : 'text-gray-500'}`}>
                        {player.damageDiff > 0 ? '+' : ''}{player.damageDiff.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Match History */}
      <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
        <div className="p-6 border-b border-white/10">
          <h3 className="text-lg font-semibold">Match History</h3>
        </div>
        <div className="p-6">
          {teamMatches.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No matches played yet</p>
          ) : (
            <div className="space-y-3">
              {teamMatches.map(match => {
                const isTeam1 = match.team1_id === team.id
                const teamMaps = isTeam1 ? match.team1_maps : match.team2_maps
                const oppMaps = isTeam1 ? match.team2_maps : match.team1_maps
                const oppName = getTeamName(isTeam1 ? match.team2_id : match.team1_id)
                const isScheduled = teamMaps === 0 && oppMaps === 0
                const won = teamMaps > oppMaps
                const isExpanded = expandedMatch === match.id
                const matchData = matchGames[match.id]
                
                return (
                  <div key={match.id} className="rounded-lg overflow-hidden">
                    <div 
                      onClick={() => !isScheduled && fetchMatchGames(match.id)}
                      className={`flex items-center justify-between p-4 ${isScheduled ? '' : 'cursor-pointer'} transition-colors ${isScheduled ? 'bg-white/5 hover:bg-white/10' : won ? 'bg-green-500/10 hover:bg-green-500/20' : 'bg-red-500/10 hover:bg-red-500/20'}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`font-bold ${isScheduled ? 'text-yellow-400' : won ? 'text-green-400' : 'text-red-400'}`}>
                          {isScheduled ? '—' : won ? 'W' : 'L'}
                        </span>
                        <span className="text-gray-400">vs {oppName}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="font-mono font-bold">
                          {isScheduled ? 'vs' : `${teamMaps} - ${oppMaps}`}
                        </div>
                        <div className="text-sm text-gray-500">Week {match.week}</div>
                        {!isScheduled && <span className="text-gray-500">{isExpanded ? '▼' : '▶'}</span>}
                      </div>
                    </div>
                    
                    {/* Expanded Match Details */}
                    {isExpanded && matchData && (
                      <div className="bg-black/40 p-4 space-y-4">
                        {matchData.games.length === 0 ? (
                          <p className="text-gray-500 text-sm">No game details available</p>
                        ) : (
                          matchData.games.map(game => {
                            const gameStats = matchData.stats.filter(s => s.game_id === game.id)
                            const teamStats = gameStats.filter(s => s.team_id === team.id)
                            const oppStats = gameStats.filter(s => s.team_id !== team.id)
                            const teamWon = game.winner_team_id === team.id
                            
                            return (
                              <div key={game.id} className="bg-white/5 rounded-lg p-3">
                                <div className="flex items-center justify-between mb-3">
                                  <div className="flex items-center gap-2">
                                    <span className={`text-xs font-bold px-2 py-1 rounded ${teamWon ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                                      {teamWon ? 'WIN' : 'LOSS'}
                                    </span>
                                    <span className="font-semibold">{game.game_variant}</span>
                                    <span className="text-gray-500">on {game.map}</span>
                                  </div>
                                  <span className="text-sm text-gray-500">{game.duration}</span>
                                </div>
                                
                                {teamStats.length > 0 && (
                                  <div className="grid grid-cols-2 gap-4">
                                    {/* Team Stats */}
                                    <div>
                                      <div className="text-xs text-gray-500 mb-2">{team.name}</div>
                                      <div className="space-y-1">
                                        {teamStats.sort((a, b) => (b.damage - b.damage_taken) - (a.damage - a.damage_taken)).map(s => (
                                          <div key={s.id} className="flex justify-between text-xs">
                                            <span className="truncate">{s.player_gamertag}</span>
                                            <span className="font-mono text-gray-400">
                                              {s.kills}/{s.deaths}/{s.assists}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                    
                                    {/* Opponent Stats */}
                                    <div>
                                      <div className="text-xs text-gray-500 mb-2">{oppName}</div>
                                      <div className="space-y-1">
                                        {oppStats.sort((a, b) => (b.damage - b.damage_taken) - (a.damage - a.damage_taken)).map(s => (
                                          <div key={s.id} className="flex justify-between text-xs">
                                            <span className="truncate">{s.player_gamertag}</span>
                                            <span className="font-mono text-gray-400">
                                              {s.kills}/{s.deaths}/{s.assists}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )
                          })
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function seriesFormat(team1Maps, team2Maps) {
  return Math.max(team1Maps ?? 0, team2Maps ?? 0) === 4 ? 'Bo7' : 'Bo5'
}

// Submit Result Form Component
// Helper function to calculate current week and available weeks
function getWeekInfo(season = CURRENT_SEASON, seasons = []) {
  const row = seasons.find(s => s.season === season)
  const config = row
    ? { startDate: row.start_date, totalWeeks: row.total_weeks }
    : (SEASON_CONFIG[season] || { startDate: new Date().toISOString(), totalWeeks: 5 })
  const WEEK_1_START = new Date(config.startDate)
  const WEEK_DURATION = 7 // 7 days per week cycle
  const OVERLAP_DAYS = 2 // Show previous week for 2 extra days
  const MAX_WEEKS = config.totalWeeks

  const now = new Date()
  const daysSinceStart = Math.floor((now - WEEK_1_START) / (1000 * 60 * 60 * 24))

  // Current week number (1-indexed)
  const currentWeek = Math.max(1, Math.min(MAX_WEEKS, Math.floor(daysSinceStart / WEEK_DURATION) + 1))

  // Days into current week
  const daysIntoWeek = daysSinceStart % WEEK_DURATION

  // Available weeks for submission
  const availableWeeks = [currentWeek]

  // If we're in the first OVERLAP_DAYS of a new week, also show previous week
  if (currentWeek > 1 && daysIntoWeek < OVERLAP_DAYS) {
    availableWeeks.unshift(currentWeek - 1)
  }

  return {
    currentWeek,
    availableWeeks: availableWeeks.filter(w => w >= 1 && w <= MAX_WEEKS),
    daysIntoWeek,
    totalWeeks: MAX_WEEKS,
  }
}

function SubmitResultForm({ teams, onSubmitSuccess, season, seasons }) {
  const weekInfo = getWeekInfo(season, seasons)
  
  return (
    <div className="max-w-xl mx-auto">
      <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden mb-6">
        <div className="p-6 border-b border-white/10">
          <h2 className="text-xl font-bold">Submit Match Result</h2>
          <p className="text-gray-500 text-sm mt-1">
            Paste your Leaf scrim link to import match stats
          </p>
        </div>
        <div className="p-6">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-gray-400">Current Week:</span>
            <span className="bg-cyan-500/20 text-cyan-400 px-2 py-1 rounded font-semibold">Week {weekInfo.currentWeek}</span>
            {weekInfo.availableWeeks.length > 1 && (
              <span className="text-gray-500 text-xs">(Week {weekInfo.availableWeeks[0]} still open for {2 - weekInfo.daysIntoWeek} more day{2 - weekInfo.daysIntoWeek !== 1 ? 's' : ''})</span>
            )}
          </div>
        </div>
      </div>

      <LeafStatsUpload teams={teams} onSuccess={onSubmitSuccess} availableWeeks={weekInfo.availableWeeks} defaultWeek={weekInfo.currentWeek} season={season} totalWeeks={weekInfo.totalWeeks} seasons={seasons} />
    </div>
  )
}

// Admin Panel Component
function AdminPanel({ isAdmin, setIsAdmin, pendingSubmissions, teams, getTeamName, onDataChange, season, seasons }) {
  const [adminKey, setAdminKey] = useState('')
  const [disputedSubmissions, setDisputedSubmissions] = useState([])

  useEffect(() => {
    fetchDisputed()
  }, [])

  const fetchDisputed = async () => {
    const { data } = await supabase
      .from('match_submissions')
      .select('*')
      .eq('status', 'disputed')
      .order('created_at', { ascending: false })
    
    if (data) setDisputedSubmissions(data)
  }

  const handleLogin = (e) => {
    e.preventDefault()
    if (adminKey === process.env.NEXT_PUBLIC_ADMIN_PASSWORD || adminKey === 'hdc2025') {
      setIsAdmin(true)
    }
  }

  const approveSubmission = async (submission) => {
    const sortedIds = [submission.team1_id, submission.team2_id].sort()
    const isTeam1First = submission.team1_id === sortedIds[0]
    
    const { error } = await supabase.from('matches').insert({
      division: submission.division,
      week: submission.week,
      team1_id: sortedIds[0],
      team2_id: sortedIds[1],
      team1_maps: isTeam1First ? submission.team1_maps : submission.team2_maps,
      team2_maps: isTeam1First ? submission.team2_maps : submission.team1_maps,
      admin_approved: true,
      season,
    })

    if (!error) {
      await supabase
        .from('match_submissions')
        .update({ status: 'resolved' })
        .eq('match_key', submission.match_key)
      
      onDataChange()
      fetchDisputed()
    }
  }

  const deleteSubmission = async (submission) => {
    await supabase
      .from('match_submissions')
      .delete()
      .eq('id', submission.id)
    
    onDataChange()
    fetchDisputed()
  }

  // Group disputed by match_key
  const groupedDisputed = disputedSubmissions.reduce((acc, sub) => {
    if (!acc[sub.match_key]) acc[sub.match_key] = []
    acc[sub.match_key].push(sub)
    return acc
  }, {})

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto">
        <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 p-6">
          <h2 className="text-xl font-bold mb-4">Admin Login</h2>
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="Admin password"
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-lg font-bold"
            >
              Login
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Admin Panel</h2>
        <button 
          onClick={() => setIsAdmin(false)}
          className="px-4 py-2 bg-white/10 rounded-lg text-sm hover:bg-white/20"
        >
          Logout
        </button>
      </div>

      {/* Disputed Results */}
      {Object.keys(groupedDisputed).length > 0 && (
        <div className="bg-gradient-to-b from-red-500/10 to-transparent rounded-xl border border-red-500/20 overflow-hidden">
          <div className="p-6 border-b border-red-500/20">
            <h3 className="text-lg font-bold text-red-400">⚠️ Disputed Results</h3>
            <p className="text-gray-500 text-sm">Teams submitted conflicting scores</p>
          </div>
          <div className="p-6 space-y-6">
            {Object.entries(groupedDisputed).map(([matchKey, submissions]) => (
              <div key={matchKey} className="bg-black/40 rounded-lg p-4 space-y-3">
                <div className="text-sm text-gray-400">
                  Week {submissions[0]?.week} • {getTeamName(submissions[0]?.team1_id)} vs {getTeamName(submissions[0]?.team2_id)}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {submissions.map(sub => (
                    <div key={sub.id} className="bg-white/5 p-3 rounded">
                      <div className="text-xs text-gray-500 mb-1">Submitted by: {sub.submitted_by}</div>
                      <div className="font-bold">{getTeamName(sub.team1_id)} {sub.team1_maps} - {sub.team2_maps} {getTeamName(sub.team2_id)}</div>
                      <button 
                        onClick={() => approveSubmission(sub)}
                        className="mt-2 w-full py-1.5 bg-green-500/20 text-green-400 rounded text-sm font-semibold hover:bg-green-500/30"
                      >
                        Use This Result
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pending Submissions */}
      <div className="bg-gradient-to-b from-yellow-500/10 to-transparent rounded-xl border border-yellow-500/20 overflow-hidden">
        <div className="p-6 border-b border-yellow-500/20">
          <h3 className="text-lg font-bold text-yellow-400">⏳ Awaiting Confirmation ({pendingSubmissions.length})</h3>
          <p className="text-gray-500 text-sm">One team has submitted, waiting for opponent</p>
        </div>
        <div className="p-6">
          {pendingSubmissions.length === 0 ? (
            <p className="text-gray-500 text-center py-4">No pending results</p>
          ) : (
            <div className="space-y-3">
              {pendingSubmissions.map(sub => (
                <div key={sub.id} className="bg-black/40 rounded-lg p-4 flex flex-wrap gap-4 justify-between items-center">
                  <div>
                    <div className="font-semibold">{getTeamName(sub.team1_id)} vs {getTeamName(sub.team2_id)}</div>
                    <div className="text-sm text-gray-500">
                      Week {sub.week} • Submitted by {sub.submitted_by}: {sub.team1_maps}-{sub.team2_maps}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => approveSubmission(sub)}
                      className="px-4 py-2 bg-green-500/20 text-green-400 rounded font-semibold hover:bg-green-500/30"
                    >
                      Force Approve
                    </button>
                    <button 
                      onClick={() => deleteSubmission(sub)}
                      className="px-4 py-2 bg-red-500/20 text-red-400 rounded font-semibold hover:bg-red-500/30"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SeasonManager seasons={seasons} onDataChange={onDataChange} />

      <TeamManager teams={teams} season={season} onDataChange={onDataChange} />

      <PlayerManager teams={teams} onDataChange={onDataChange} />

      <FixtureManager teams={teams} season={season} seasons={seasons} getTeamName={getTeamName} onDataChange={onDataChange} />

      {/* Season Signups */}
      <SignupManager />

      {/* Confirmed Matches - Admin can delete */}
      <AdminMatchList teams={teams} getTeamName={getTeamName} onDataChange={onDataChange} season={season} />

      {/* Stats Upload */}
      <AdminStatsUpload teams={teams} onSuccess={onDataChange} season={season} seasons={seasons} />

      {/* Leaf Stats Upload */}
      <LeafStatsUpload teams={teams} onSuccess={onDataChange} season={season} seasons={seasons} />

      {/* Quick Add */}
      <AdminQuickAdd teams={teams} onSuccess={onDataChange} season={season} seasons={seasons} />
    </div>
  )
}

// Admin Match List Component - for deleting confirmed matches
function AdminMatchList({ teams, getTeamName, onDataChange, season }) {
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)
  const [editMaps, setEditMaps] = useState({ team1: 0, team2: 0 })

  const startEdit = (match) => {
    setEditingId(match.id)
    setEditMaps({ team1: match.team1_maps, team2: match.team2_maps })
  }

  const saveEdit = async (matchId) => {
    const { error } = await supabase
      .from('matches')
      .update({ team1_maps: Number(editMaps.team1), team2_maps: Number(editMaps.team2) })
      .eq('id', matchId)
    if (!error) {
      setEditingId(null)
      fetchMatches()
      onDataChange()
    }
  }

  useEffect(() => {
    fetchMatches()
  }, [season])

  const fetchMatches = async () => {
    const { data } = await supabase
      .from('matches')
      .select('*')
      .eq('season', season)
      .order('created_at', { ascending: false })
      .limit(20)
    
    if (data) setMatches(data)
    setLoading(false)
  }

  const deleteMatch = async (matchId) => {
    if (!confirm('Are you sure you want to delete this match?')) return
    
    const { error } = await supabase
      .from('matches')
      .delete()
      .eq('id', matchId)
    
    if (!error) {
      fetchMatches()
      onDataChange()
    }
  }

  return (
    <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
      <div className="p-6 border-b border-white/10">
        <h3 className="text-lg font-bold">Confirmed Matches ({matches.length})</h3>
        <p className="text-gray-500 text-sm">Recent confirmed results - click delete to remove</p>
      </div>
      <div className="p-6">
        {loading ? (
          <p className="text-gray-500 text-center py-4">Loading...</p>
        ) : matches.length === 0 ? (
          <p className="text-gray-500 text-center py-4">No confirmed matches yet</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {matches.map(match => (
              <div key={match.id} className="bg-black/40 rounded-lg p-3 flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <span className="text-xs text-gray-500">W{match.week}</span>
                  <span className="font-semibold">{getTeamName(match.team1_id)}</span>
                  {editingId === match.id ? (
                    <div className="flex items-center gap-1">
                      <select value={editMaps.team1} onChange={(e) => setEditMaps({ ...editMaps, team1: Number(e.target.value) })} className="w-12 py-1 bg-[#1a1a2e] border border-white/10 rounded text-center text-white">
                        {[0,1,2,3,4].map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                      <span>-</span>
                      <select value={editMaps.team2} onChange={(e) => setEditMaps({ ...editMaps, team2: Number(e.target.value) })} className="w-12 py-1 bg-[#1a1a2e] border border-white/10 rounded text-center text-white">
                        {[0,1,2,3,4].map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                  ) : (
                    <span className="font-mono bg-white/10 px-2 py-1 rounded">
                      {match.team1_maps} - {match.team2_maps}
                    </span>
                  )}
                  <span className="font-semibold">{getTeamName(match.team2_id)}</span>
                  {editingId !== match.id && <span className="text-xs text-gray-500">{seriesFormat(match.team1_maps, match.team2_maps)}</span>}
                </div>
                <div className="flex gap-2">
                  {editingId === match.id ? (
                    <>
                      <button onClick={() => saveEdit(match.id)} className="px-3 py-1 bg-green-500/20 text-green-400 rounded text-sm font-semibold hover:bg-green-500/30">Save</button>
                      <button onClick={() => setEditingId(null)} className="px-3 py-1 bg-white/10 rounded text-sm">Cancel</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => startEdit(match)} className="px-3 py-1 bg-white/10 rounded text-sm font-semibold hover:bg-white/20">Edit</button>
                      <button onClick={() => deleteMatch(match.id)} className="px-3 py-1 bg-red-500/20 text-red-400 rounded text-sm font-semibold hover:bg-red-500/30">Delete</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Admin Quick Add Component
function AdminQuickAdd({ teams, onSuccess, season, seasons }) {
  const [division, setDivision] = useState(1)
  const [team1Id, setTeam1Id] = useState('')
  const [team2Id, setTeam2Id] = useState('')
  const [team1Maps, setTeam1Maps] = useState(3)
  const [team2Maps, setTeam2Maps] = useState(0)
  const [week, setWeek] = useState(1)

  const divisions = [...new Set(teams.map(t => t.division))].sort((a, b) => a - b)
  const divTeams = teams.filter(t => t.division === division)
  const totalWeeks = getTotalWeeks(seasons, season)

  const handleAdd = async () => {
    if (!team1Id || !team2Id || team1Id === team2Id) return

    const sortedIds = [team1Id, team2Id].sort()
    const isTeam1First = team1Id === sortedIds[0]

    const { error } = await supabase.from('matches').insert({
      division,
      week,
      team1_id: sortedIds[0],
      team2_id: sortedIds[1],
      team1_maps: isTeam1First ? team1Maps : team2Maps,
      team2_maps: isTeam1First ? team2Maps : team1Maps,
      admin_approved: true,
      season,
    })

    if (!error) {
      setTeam1Id('')
      setTeam2Id('')
      onSuccess()
    }
  }

  return (
    <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
      <div className="p-6 border-b border-white/10">
        <h3 className="text-lg font-bold">Quick Add Result</h3>
        <p className="text-gray-500 text-sm">Manually add a match result</p>
      </div>
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <select
            value={division}
            onChange={(e) => { setDivision(Number(e.target.value)); setTeam1Id(''); setTeam2Id(''); }}
            className="px-4 py-2 bg-[#1a1a2e] border border-white/10 rounded-lg text-white"
          >
            {divisions.map(div => (
              <option key={div} value={div}>{divisionInfo[div]?.name || `Division ${div}`}</option>
            ))}
          </select>
          <select
            value={week}
            onChange={(e) => setWeek(Number(e.target.value))}
            className="px-4 py-2 bg-[#1a1a2e] border border-white/10 rounded-lg text-white"
          >
            {Array.from({ length: totalWeeks }, (_, i) => i + 1).map(w => <option key={w} value={w}>Week {w}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-5 gap-2 items-center">
          <select 
            value={team1Id} 
            onChange={(e) => setTeam1Id(e.target.value)}
            className="col-span-2 px-4 py-2 bg-[#1a1a2e] border border-white/10 rounded-lg text-white"
          >
            <option value="">Team 1</option>
            {divTeams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <div className="flex items-center justify-center gap-1">
            <select value={team1Maps} onChange={(e) => setTeam1Maps(Number(e.target.value))} className="w-12 py-1 bg-[#1a1a2e] border border-white/10 rounded text-center text-white">
              {[0,1,2,3,4].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <span>-</span>
            <select value={team2Maps} onChange={(e) => setTeam2Maps(Number(e.target.value))} className="w-12 py-1 bg-[#1a1a2e] border border-white/10 rounded text-center text-white">
              {[0,1,2,3,4].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <select 
            value={team2Id} 
            onChange={(e) => setTeam2Id(e.target.value)}
            className="col-span-2 px-4 py-2 bg-[#1a1a2e] border border-white/10 rounded-lg text-white"
          >
            <option value="">Team 2</option>
            {divTeams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <button 
          onClick={handleAdd}
          className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-lg font-bold"
        >
          Add Result
        </button>
      </div>
    </div>
  )
}

// Admin Stats Upload Component
function AdminStatsUpload({ teams, onSuccess, season, seasons }) {
  const [file, setFile] = useState(null)
  const [division, setDivision] = useState(1)
  const [week, setWeek] = useState(1)
  const [parsing, setParsing] = useState(false)
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const divTeams = teams.filter(t => t.division === division)

  const parseFile = async (e) => {
    const selectedFile = e.target.files[0]
    if (!selectedFile) return
    
    setFile(selectedFile)
    setParsing(true)
    setError(null)
    setPreview(null)

    try {
      const XLSX = await import('xlsx')
      const data = await selectedFile.arrayBuffer()
      const workbook = XLSX.read(data)
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json(sheet)

      // Group by game
      const gamesMap = {}
      rows.forEach(row => {
        const gameId = row['Game Id']
        if (!gamesMap[gameId]) {
          gamesMap[gameId] = {
            gameId,
            variant: row['Game Variant'],
            map: row['Map'],
            duration: row['Duration'],
            team0Score: row['Team Zero Score'],
            team1Score: row['Team One Score'],
            winner: row['Winner'],
            team0Name: row['Team Zero'],
            team1Name: row['Team One'],
            players: []
          }
        }
        gamesMap[gameId].players.push({
          gamertag: row['Player'],
          haloTeam: row['Players Team'],
          kills: row['Kills'] || 0,
          deaths: row['Deaths'] || 0,
          assists: row['Assists'] || 0,
          damage: row['Damage'] || 0,
          damageTaken: row['Damage Taken'] || 0,
          headshots: row['Headshots'] || 0,
          shotsFired: row['Shots Fired'] || 0,
          shotsLanded: row['Shots Landed'] || 0,
        })
      })

      const games = Object.values(gamesMap)
      
      // Try to match teams by finding players in our database teams
      const allPlayers = games.flatMap(g => g.players)
      const team0Players = allPlayers.filter(p => p.haloTeam === games[0].team0Name)
      const team1Players = allPlayers.filter(p => p.haloTeam === games[0].team1Name)
      
      // Get unique gamertags per team
      const team0Gamertags = [...new Set(team0Players.map(p => p.gamertag))]
      const team1Gamertags = [...new Set(team1Players.map(p => p.gamertag))]

      // Fetch existing player_stats to help with matching
      const { data: existingStats } = await supabase
        .from('player_stats')
        .select('player_gamertag, team_id')
        .eq('season', season)
        .in('team_id', divTeams.map(t => t.id))
      
      // Build a map of gamertag -> team_id from historical data
      const gamertagToTeam = {}
      if (existingStats) {
        existingStats.forEach(stat => {
          gamertagToTeam[stat.player_gamertag.toLowerCase()] = stat.team_id
        })
      }

      // Match to league teams by gamertag - check both team.players array AND historical stats
      const findTeam = (gamertags) => {
        let bestMatch = null
        let bestMatchCount = 0
        
        for (const team of divTeams) {
          const teamPlayers = team.players || []
          let matchCount = 0
          
          for (const gt of gamertags) {
            const gtLower = gt.toLowerCase()
            
            // Check historical player_stats first
            if (gamertagToTeam[gtLower] === team.id) {
              matchCount++
              continue
            }
            
            // Fall back to team.players array
            const hasMatch = teamPlayers.some(tp => {
              const tpLower = tp.toLowerCase()
              return tpLower === gtLower || 
                     tpLower.includes(gtLower) || 
                     gtLower.includes(tpLower)
            })
            if (hasMatch) matchCount++
          }
          
          if (matchCount > bestMatchCount) {
            bestMatchCount = matchCount
            bestMatch = team
          }
        }
        
        return bestMatchCount >= 1 ? bestMatch : null
      }

      const matchedTeam0 = findTeam(team0Gamertags)
      const matchedTeam1 = findTeam(team1Gamertags)

      // Calculate series score using Winner column
      let team0Wins = 0, team1Wins = 0
      games.forEach(g => {
        if (g.winner === g.team0Name) team0Wins++
        else if (g.winner === g.team1Name) team1Wins++
      })

      setPreview({
        games,
        team0Name: games[0].team0Name,
        team1Name: games[0].team1Name,
        team0Gamertags,
        team1Gamertags,
        matchedTeam0,
        matchedTeam1,
        team0Wins,
        team1Wins,
      })
    } catch (err) {
      setError('Failed to parse file: ' + err.message)
    }
    
    setParsing(false)
  }

  const uploadStats = async () => {
    if (!preview || !preview.matchedTeam0 || !preview.matchedTeam1) {
      setError('Could not match both teams. Please check division selection.')
      return
    }

    setParsing(true)
    setError(null)

    try {
      // Sort team IDs for consistency
      const sortedIds = [preview.matchedTeam0.id, preview.matchedTeam1.id].sort()
      const isTeam0First = preview.matchedTeam0.id === sortedIds[0]

      // Check if match already exists for these teams this week
      const { data: existingMatches } = await supabase
        .from('matches')
        .select('id')
        .eq('season', season)
        .eq('division', division)
        .eq('week', week)
        .eq('team1_id', sortedIds[0])
        .eq('team2_id', sortedIds[1])
      
      let match
      
      if (existingMatches && existingMatches.length > 0) {
        // Use existing match - just add stats to it
        match = existingMatches[0]
        
        // Delete any existing games/stats for this match (in case of re-upload)
        await supabase.from('games').delete().eq('match_id', match.id)
      } else {
        // Create new match record
        const { data: newMatch, error: matchError } = await supabase.from('matches').insert({
          division,
          week,
          team1_id: sortedIds[0],
          team2_id: sortedIds[1],
          team1_maps: isTeam0First ? preview.team0Wins : preview.team1Wins,
          team2_maps: isTeam0First ? preview.team1Wins : preview.team0Wins,
          admin_approved: true,
          season,
        }).select().single()

        if (matchError) throw matchError
        match = newMatch
      }

      // Create game records
      for (let i = 0; i < preview.games.length; i++) {
        const game = preview.games[i]
        const gameWinner = game.team0Score > game.team1Score ? preview.matchedTeam0 : preview.matchedTeam1

        const { data: gameRecord, error: gameError } = await supabase.from('games').insert({
          match_id: match.id,
          game_number: i + 1,
          game_variant: game.variant,
          map: game.map,
          team1_score: isTeam0First ? game.team0Score : game.team1Score,
          team2_score: isTeam0First ? game.team1Score : game.team0Score,
          winner_team_id: gameWinner.id,
          duration: game.duration,
          halo_game_id: String(game.gameId),
          season,
        }).select().single()

        if (gameError) throw gameError

        // Create player stats for this game
        const playerStats = game.players.map(p => {
          const isTeam0Player = p.haloTeam === game.team0Name
          const playerTeam = isTeam0Player ? preview.matchedTeam0 : preview.matchedTeam1

          return {
            game_id: gameRecord.id,
            match_id: match.id,
            team_id: playerTeam.id,
            player_gamertag: p.gamertag,
            kills: p.kills,
            deaths: p.deaths,
            assists: p.assists,
            damage: p.damage,
            damage_taken: p.damageTaken,
            headshots: p.headshots,
            shots_fired: p.shotsFired,
            shots_landed: p.shotsLanded,
            season,
          }
        })

        const { error: statsError } = await supabase.from('player_stats').insert(playerStats)
        if (statsError) throw statsError
      }

      setSuccess(`Uploaded ${preview.games.length} games with player stats!`)
      setPreview(null)
      setFile(null)
      onSuccess()
    } catch (err) {
      setError('Failed to upload: ' + err.message)
    }

    setParsing(false)
  }

  return (
    <div className="bg-gradient-to-b from-purple-500/10 to-transparent rounded-xl border border-purple-500/20 overflow-hidden">
      <div className="p-6 border-b border-purple-500/20">
        <h3 className="text-lg font-bold text-purple-400">📊 Upload Stats</h3>
        <p className="text-gray-500 text-sm">Upload Halo Data Hive series export (.xlsx)</p>
      </div>
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <select
            value={division}
            onChange={(e) => setDivision(Number(e.target.value))}
            className="px-4 py-2 bg-[#1a1a2e] border border-white/10 rounded-lg text-white"
          >
            {[...new Set(teams.map(t => t.division))].sort((a, b) => a - b).map(div => (
              <option key={div} value={div}>{divisionInfo[div]?.name || `Division ${div}`}</option>
            ))}
          </select>
          <select
            value={week}
            onChange={(e) => setWeek(Number(e.target.value))}
            className="px-4 py-2 bg-[#1a1a2e] border border-white/10 rounded-lg text-white"
          >
            {Array.from({ length: getTotalWeeks(seasons, season) }, (_, i) => i + 1).map(w => <option key={w} value={w}>Week {w}</option>)}
          </select>
        </div>

        <div className="border-2 border-dashed border-white/20 rounded-lg p-6 text-center">
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={parseFile}
            className="hidden"
            id="stats-upload"
          />
          <label htmlFor="stats-upload" className="cursor-pointer">
            {file ? (
              <span className="text-purple-400">{file.name}</span>
            ) : (
              <span className="text-gray-500">Click to select .xlsx file</span>
            )}
          </label>
        </div>

        {parsing && <p className="text-gray-500 text-center">Parsing...</p>}

        {error && (
          <div className="p-3 bg-red-500/20 text-red-400 rounded-lg text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="p-3 bg-green-500/20 text-green-400 rounded-lg text-sm">
            {success}
          </div>
        )}

        {preview && (
          <div className="bg-black/40 rounded-lg p-4 space-y-4">
            <div className="text-sm font-semibold">Preview</div>
            
            {/* Team 0 (Left side) */}
            <div className="bg-white/5 rounded p-3 space-y-2">
              <div className="text-xs text-gray-500">Halo Team: {preview.team0Name}</div>
              <div className="text-xs text-gray-400">Players: {preview.team0Gamertags?.join(', ')}</div>
              <div className="flex items-center gap-2">
                <span className="text-sm">Match to:</span>
                <select
                  value={preview.matchedTeam0?.id || ''}
                  onChange={(e) => {
                    const team = divTeams.find(t => t.id === e.target.value)
                    setPreview({...preview, matchedTeam0: team || null})
                  }}
                  className="flex-1 px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm"
                >
                  <option value="">-- Select Team --</option>
                  {divTeams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                {preview.matchedTeam0 && <span className="text-green-400 text-sm">✓</span>}
              </div>
            </div>

            {/* Score */}
            <div className="flex items-center justify-center gap-4 py-2">
              <span className={`font-bold ${preview.team0Wins > preview.team1Wins ? 'text-green-400' : ''}`}>
                {preview.matchedTeam0?.name || '???'}
              </span>
              <div className="font-mono bg-white/10 px-4 py-2 rounded text-lg">
                <span className={preview.team0Wins > preview.team1Wins ? 'text-green-400' : ''}>{preview.team0Wins}</span>
                <span className="text-gray-500 mx-2">-</span>
                <span className={preview.team1Wins > preview.team0Wins ? 'text-green-400' : ''}>{preview.team1Wins}</span>
              </div>
              <span className={`font-bold ${preview.team1Wins > preview.team0Wins ? 'text-green-400' : ''}`}>
                {preview.matchedTeam1?.name || '???'}
              </span>
            </div>

            {/* Team 1 (Right side) */}
            <div className="bg-white/5 rounded p-3 space-y-2">
              <div className="text-xs text-gray-500">Halo Team: {preview.team1Name}</div>
              <div className="text-xs text-gray-400">Players: {preview.team1Gamertags?.join(', ')}</div>
              <div className="flex items-center gap-2">
                <span className="text-sm">Match to:</span>
                <select
                  value={preview.matchedTeam1?.id || ''}
                  onChange={(e) => {
                    const team = divTeams.find(t => t.id === e.target.value)
                    setPreview({...preview, matchedTeam1: team || null})
                  }}
                  className="flex-1 px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm"
                >
                  <option value="">-- Select Team --</option>
                  {divTeams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                {preview.matchedTeam1 && <span className="text-green-400 text-sm">✓</span>}
              </div>
            </div>

            <div className="text-xs text-gray-500 text-center">
              {preview.games.length} games • {preview.games.flatMap(g => g.players).length / preview.games.length} players per game
            </div>
            
            <button
              onClick={uploadStats}
              disabled={!preview.matchedTeam0 || !preview.matchedTeam1 || preview.matchedTeam0.id === preview.matchedTeam1.id || parsing}
              className="w-full py-3 bg-gradient-to-r from-purple-500 to-pink-600 rounded-lg font-bold disabled:opacity-50"
            >
              {parsing ? 'Uploading...' : 'Upload Stats'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// Leaf Scrim Import Component
function LeafStatsUpload({ teams, onSuccess, showDivisionSelect = true, availableWeeks, defaultWeek = 1, season = CURRENT_SEASON, totalWeeks, seasons }) {
  const effectiveTotalWeeks = totalWeeks || getTotalWeeks(seasons, season)
  const effectiveAvailableWeeks = availableWeeks || Array.from({ length: effectiveTotalWeeks }, (_, i) => i + 1)
  const [scrimUrl, setScrimUrl] = useState('')
  const [division, setDivision] = useState(null) // null = auto-detect
  const [week, setWeek] = useState(defaultWeek)
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [detectedDivision, setDetectedDivision] = useState(null)

  const divTeams = division ? teams.filter(t => t.division === division) : teams

  const fetchScrim = async () => {
    if (!scrimUrl.includes('leafapp.co/scrims/')) {
      setError('Please enter a valid Leaf scrim URL (e.g. https://leafapp.co/scrims/8440)')
      return
    }

    setLoading(true)
    setError(null)
    setPreview(null)
    setDetectedDivision(null)

    try {
      const response = await fetch('/api/leaf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scrimUrl })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch scrim')
      }

      // Try to auto-match teams across ALL divisions
      const { data: existingStats } = await supabase
        .from('player_stats')
        .select('player_gamertag, team_id')
        .eq('season', season)

      const gamertagToTeam = {}
      existingStats?.forEach(s => {
        if (!gamertagToTeam[s.player_gamertag.toLowerCase()]) {
          gamertagToTeam[s.player_gamertag.toLowerCase()] = s.team_id
        }
      })

      // Also check teams.players jsonb for ALL teams
      teams.forEach(team => {
        if (Array.isArray(team.players)) {
          team.players.forEach(p => {
            gamertagToTeam[p.toLowerCase()] = team.id
          })
        }
      })

      let matchedTeam0 = null
      let matchedTeam1 = null

      // Find team 0
      for (const gt of data.team0Gamertags) {
        const teamId = gamertagToTeam[gt.toLowerCase()]
        if (teamId) {
          matchedTeam0 = teams.find(t => t.id === teamId)
          if (matchedTeam0) break
        }
      }

      // Find team 1
      for (const gt of data.team1Gamertags) {
        const teamId = gamertagToTeam[gt.toLowerCase()]
        if (teamId) {
          matchedTeam1 = teams.find(t => t.id === teamId)
          if (matchedTeam1) break
        }
      }

      // Auto-detect division if both teams matched and in same division
      if (matchedTeam0 && matchedTeam1 && matchedTeam0.division === matchedTeam1.division) {
        setDetectedDivision(matchedTeam0.division)
        setDivision(matchedTeam0.division)
      }

      setPreview({
        ...data,
        matchedTeam0,
        matchedTeam1,
      })
    } catch (err) {
      setError(err.message)
    }

    setLoading(false)
  }

  const uploadStats = async () => {
    if (!preview || !preview.matchedTeam0 || !preview.matchedTeam1) {
      setError('Please select both teams')
      return
    }

    const uploadDivision = division || detectedDivision || preview.matchedTeam0.division

    if (!uploadDivision) {
      setError('Could not determine division. Please select manually.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      console.log('Starting upload for division', uploadDivision, 'week', week)
      console.log('Team 0:', preview.matchedTeam0.name, preview.matchedTeam0.id)
      console.log('Team 1:', preview.matchedTeam1.name, preview.matchedTeam1.id)

      // Check for existing match fixture (check BOTH team orders)
      const team0Id = preview.matchedTeam0.id
      const team1Id = preview.matchedTeam1.id
      
      const { data: existingMatches, error: findError } = await supabase
        .from('matches')
        .select('id, team1_id, team2_id, team1_maps, team2_maps')
        .eq('season', season)
        .eq('division', uploadDivision)
        .eq('week', week)
        .or(`and(team1_id.eq.${team0Id},team2_id.eq.${team1Id}),and(team1_id.eq.${team1Id},team2_id.eq.${team0Id})`)

      if (findError) {
        console.error('Error finding existing match:', findError)
        throw new Error('Failed to check for existing fixture: ' + findError.message)
      }
      
      console.log('Existing matches found:', existingMatches?.length || 0, existingMatches)

      let match
      let isTeam0First // true if matchedTeam0 is team1 in the fixture

      if (existingMatches && existingMatches.length > 0) {
        match = existingMatches[0]
        // Figure out which order the teams are in the fixture
        isTeam0First = match.team1_id === team0Id
        console.log('Updating existing match:', match.id, 'isTeam0First:', isTeam0First)
        
        // Delete existing stats
        const { error: deleteStatsError } = await supabase.from('player_stats').delete().eq('match_id', match.id)
        if (deleteStatsError) {
          console.warn('Error deleting player_stats (may be empty):', deleteStatsError)
        }
        
        const { error: deleteGamesError } = await supabase.from('games').delete().eq('match_id', match.id)
        if (deleteGamesError) {
          console.warn('Error deleting games (may be empty):', deleteGamesError)
        }
        
        // Update match scores
        const updateData = {
          team1_maps: isTeam0First ? preview.team0Wins : preview.team1Wins,
          team2_maps: isTeam0First ? preview.team1Wins : preview.team0Wins,
        }
        console.log('Updating match with:', updateData)
        
        const { error: updateError } = await supabase
          .from('matches')
          .update(updateData)
          .eq('id', match.id)
        
        if (updateError) {
          console.error('Error updating match:', updateError)
          throw new Error('Failed to update match scores: ' + updateError.message)
        }
        console.log('Match updated successfully')
      } else {
        console.log('No existing fixture found - creating new match')
        // When creating new, team0 is always team1
        isTeam0First = true
        const insertData = {
          division: uploadDivision,
          week,
          team1_id: team0Id,
          team2_id: team1Id,
          team1_maps: preview.team0Wins,
          team2_maps: preview.team1Wins,
          admin_approved: true,
          season,
        }
        console.log('Inserting new match:', insertData)
        
        const { data: newMatch, error: matchError } = await supabase.from('matches').insert(insertData).select().single()

        if (matchError) {
          console.error('Error inserting match:', matchError)
          throw matchError
        }
        match = newMatch
        console.log('New match created:', match.id)
      }

      // Create game records
      console.log('Creating', preview.games.length, 'game records')
      for (let i = 0; i < preview.games.length; i++) {
        const game = preview.games[i]
        const gameWinner = game.isTie
          ? null
          : (game.teamAWon ? preview.matchedTeam0 : preview.matchedTeam1)

        const gameData = {
          match_id: match.id,
          game_number: i + 1,
          game_variant: game.variant,
          map: game.map,
          team1_score: isTeam0First ? game.team0Score : game.team1Score,
          team2_score: isTeam0First ? game.team1Score : game.team0Score,
          winner_team_id: gameWinner ? gameWinner.id : null,
          duration: game.duration,
          halo_game_id: game.matchId,
          is_tie: !!game.isTie,
          season,
        }
        console.log(`Game ${i + 1}:`, gameData)
        
        const { data: gameRecord, error: gameError } = await supabase.from('games').insert(gameData).select().single()

        if (gameError) {
          console.error('Error inserting game:', gameError)
          throw gameError
        }

        const playerStats = game.players.map(p => {
          // Match player to team by gamertag, not by which side they were on in Leaf
          const gtLower = p.gamertag.toLowerCase()
          const team0Players = (preview.matchedTeam0?.players || []).map(pl => pl.toLowerCase())
          const team1Players = (preview.matchedTeam1?.players || []).map(pl => pl.toLowerCase())
          
          let playerTeam
          if (team0Players.some(tp => tp.includes(gtLower) || gtLower.includes(tp))) {
            playerTeam = preview.matchedTeam0
          } else if (team1Players.some(tp => tp.includes(gtLower) || gtLower.includes(tp))) {
            playerTeam = preview.matchedTeam1
          } else {
            // Fallback to haloTeam assignment if gamertag not found in rosters
            const isTeamAPlayer = p.haloTeam === 'TeamA'
            playerTeam = isTeamAPlayer ? preview.matchedTeam0 : preview.matchedTeam1
          }

          return {
            game_id: gameRecord.id,
            match_id: match.id,
            team_id: playerTeam.id,
            player_gamertag: p.gamertag,
            kills: p.kills,
            deaths: p.deaths,
            assists: p.assists,
            damage: p.damage,
            damage_taken: p.damageTaken,
            shots_fired: p.shotsFired,
            shots_landed: p.shotsLanded,
            season,
          }
        })

        // Leaf can block per-game stats; in that case only the results are recorded
        if (playerStats.length > 0) {
          console.log(`Inserting ${playerStats.length} player stats for game ${i + 1}`)
          const { error: statsError } = await supabase.from('player_stats').insert(playerStats)
          if (statsError) {
            console.error('Error inserting player stats:', statsError)
            throw statsError
          }
        }
      }

      console.log('Upload complete!')
      setSuccess(`Uploaded ${preview.games.length} games from Leaf scrim!`)
      setPreview(null)
      setScrimUrl('')
      onSuccess()
    } catch (err) {
      console.error('Upload failed:', err)
      setError('Failed to upload: ' + err.message)
    }

    setLoading(false)
  }

  const effectiveDivision = division || detectedDivision
  const teamsForDropdown = effectiveDivision ? teams.filter(t => t.division === effectiveDivision) : teams

  return (
    <div className="bg-gradient-to-b from-green-500/10 to-transparent rounded-xl border border-green-500/20 overflow-hidden">
      <div className="p-6 border-b border-green-500/20">
        <h3 className="text-lg font-bold text-green-400">🍃 Import from Leaf Scrim</h3>
        <p className="text-gray-500 text-sm">Paste a Leaf scrim URL to import all games automatically</p>
      </div>
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <select
            value={division || ''}
            onChange={(e) => setDivision(e.target.value ? Number(e.target.value) : null)}
            className="px-4 py-2 bg-[#1a1a2e] border border-white/10 rounded-lg text-white"
          >
            <option value="">Auto-detect Division</option>
            {[...new Set(teams.map(t => t.division))].sort((a, b) => a - b).map(div => (
              <option key={div} value={div}>{divisionInfo[div]?.name || `Division ${div}`}</option>
            ))}
          </select>
          <select
            value={week}
            onChange={(e) => setWeek(Number(e.target.value))}
            className="px-4 py-2 bg-[#1a1a2e] border border-white/10 rounded-lg text-white"
          >
            {Array.from({ length: effectiveTotalWeeks }, (_, i) => i + 1).map(w => <option key={w} value={w}>Week {w}{!effectiveAvailableWeeks.includes(w) ? ' (past)' : ''}</option>)}
          </select>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={scrimUrl}
            onChange={(e) => setScrimUrl(e.target.value)}
            placeholder="https://leafapp.co/scrims/8440"
            className="flex-1 px-4 py-2 bg-[#1a1a2e] border border-white/10 rounded-lg text-white placeholder-gray-500"
          />
          <button
            onClick={fetchScrim}
            disabled={loading || !scrimUrl}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-semibold disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Fetch'}
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-500/20 text-red-400 rounded-lg text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="p-3 bg-green-500/20 text-green-400 rounded-lg text-sm">
            {success}
          </div>
        )}

        {preview && (
          <div className="bg-black/40 rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Preview - Scrim #{preview.scrimId}</span>
              {detectedDivision && (
                <span className="text-xs bg-green-500/20 text-green-400 px-2 py-1 rounded">
                  Auto-detected: Division {detectedDivision}
                </span>
              )}
            </div>
            
            {preview.statsUnavailable && (
              <div className="text-xs bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 rounded p-2">
                Leaf is not sharing per-player stats for this scrim, so only the map results will be recorded. Please check both teams below are correct before uploading.
              </div>
            )}

            {/* Team A */}
            <div className="bg-white/5 rounded p-3 space-y-2">
              <div className="text-xs text-gray-400">Team A: {preview.team0Gamertags?.join(', ')}</div>
              <div className="flex items-center gap-2">
                <span className="text-sm">Match to:</span>
                <select
                  value={preview.matchedTeam0?.id || ''}
                  onChange={(e) => {
                    const team = teams.find(t => t.id === e.target.value)
                    setPreview({...preview, matchedTeam0: team || null})
                    if (team && !division) {
                      setDetectedDivision(team.division)
                    }
                  }}
                  className="flex-1 px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm"
                >
                  <option value="">-- Select Team --</option>
                  {teamsForDropdown.map(t => <option key={t.id} value={t.id}>{t.name} (Div {t.division})</option>)}
                </select>
                {preview.matchedTeam0 && <span className="text-green-400 text-sm">✓</span>}
              </div>
            </div>

            {/* Score */}
            <div className="flex items-center justify-center gap-4 py-2">
              <span className={`font-bold ${preview.team0Wins > preview.team1Wins ? 'text-green-400' : ''}`}>
                {preview.matchedTeam0?.name || '???'}
              </span>
              <div className="font-mono bg-white/10 px-4 py-2 rounded text-lg">
                <span className={preview.team0Wins > preview.team1Wins ? 'text-green-400' : ''}>{preview.team0Wins}</span>
                <span className="text-gray-500 mx-2">-</span>
                <span className={preview.team1Wins > preview.team0Wins ? 'text-green-400' : ''}>{preview.team1Wins}</span>
              </div>
              <span className={`font-bold ${preview.team1Wins > preview.team0Wins ? 'text-green-400' : ''}`}>
                {preview.matchedTeam1?.name || '???'}
              </span>
            </div>

            {/* Team B */}
            <div className="bg-white/5 rounded p-3 space-y-2">
              <div className="text-xs text-gray-400">Team B: {preview.team1Gamertags?.join(', ')}</div>
              <div className="flex items-center gap-2">
                <span className="text-sm">Match to:</span>
                <select
                  value={preview.matchedTeam1?.id || ''}
                  onChange={(e) => {
                    const team = teams.find(t => t.id === e.target.value)
                    setPreview({...preview, matchedTeam1: team || null})
                    if (team && !division) {
                      setDetectedDivision(team.division)
                    }
                  }}
                  className="flex-1 px-2 py-1 bg-[#1a1a2e] border border-white/10 rounded text-sm"
                >
                  <option value="">-- Select Team --</option>
                  {teamsForDropdown.map(t => <option key={t.id} value={t.id}>{t.name} (Div {t.division})</option>)}
                </select>
                {preview.matchedTeam1 && <span className="text-green-400 text-sm">✓</span>}
              </div>
            </div>

            {/* Games list */}
            <div className="text-xs text-gray-500 space-y-1">
              <div className="font-semibold text-gray-400">Games ({preview.games.length}):</div>
              {preview.games.map((g, i) => (
                <div key={i} className="flex justify-between">
                  <span>Game {i + 1}: {g.variant} on {g.map}</span>
                  <span>
                    <span className={g.teamAWon ? 'text-green-400' : ''}>{g.team0Score}</span>
                    <span className="mx-1">-</span>
                    <span className={!g.teamAWon ? 'text-green-400' : ''}>{g.team1Score}</span>
                    <span className="ml-2 text-gray-600">({g.teamAWon ? 'A' : 'B'})</span>
                  </span>
                </div>
              ))}
            </div>
            
            <button
              onClick={uploadStats}
              disabled={!preview.matchedTeam0 || !preview.matchedTeam1 || preview.matchedTeam0.id === preview.matchedTeam1.id || loading}
              className="w-full py-3 bg-gradient-to-r from-green-500 to-emerald-600 rounded-lg font-bold disabled:opacity-50"
            >
              {loading ? 'Uploading...' : 'Upload Stats'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// Fixtures View Component
function FixturesView({ selectedDivision, setSelectedDivision, teams, getTeamName, season, seasons }) {
  const [fixtures, setFixtures] = useState([])
  const [matches, setMatches] = useState([])
  const [selectedWeek, setSelectedWeek] = useState(1)
  const [expandedFixture, setExpandedFixture] = useState(null)
  const [loading, setLoading] = useState(true)
  const divisions = [...new Set(teams.map(t => t.division))].sort((a, b) => a - b)
  const totalWeeks = getTotalWeeks(seasons, season)

  useEffect(() => {
    fetchFixtures()
  }, [selectedDivision, season])

  const fetchFixtures = async () => {
    setLoading(true)
    const [fixturesRes, matchesRes] = await Promise.all([
      supabase
        .from('fixtures')
        .select('*')
        .eq('division', selectedDivision)
        .eq('season', season)
        .order('week')
        .order('created_at'),
      supabase
        .from('matches')
        .select('*')
        .eq('division', selectedDivision)
        .eq('season', season)
    ])
    
    if (fixturesRes.data) setFixtures(fixturesRes.data)
    if (matchesRes.data) setMatches(matchesRes.data)
    setLoading(false)
  }

  const getFixtureResult = (fixture) => {
    const match = matches.find(m =>
      ((m.team1_id === fixture.team1_id && m.team2_id === fixture.team2_id) ||
      (m.team1_id === fixture.team2_id && m.team2_id === fixture.team1_id)) &&
      m.week === fixture.week
    )
    if (match && match.team1_maps === 0 && match.team2_maps === 0) return null
    return match
  }

  const weekFixtures = fixtures.filter(f => f.week === selectedWeek)

  return (
    <div className="space-y-8">
      {/* Division Tabs */}
      <div className="flex gap-2 flex-wrap">
        {divisions.map(div => (
          <button
            key={div}
            onClick={() => setSelectedDivision(div)}
            className={`px-5 py-2.5 rounded-lg font-semibold text-sm transition-all
              ${selectedDivision === div
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'}`}
          >
            {divisionInfo[div]?.name || `Division ${div}`}
          </button>
        ))}
      </div>

      {/* Week Tabs */}
      <div className="flex gap-2">
        {Array.from({ length: totalWeeks }, (_, i) => i + 1).map(week => (
          <button
            key={week}
            onClick={() => setSelectedWeek(week)}
            className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all
              ${selectedWeek === week
                ? 'bg-white/20 text-white'
                : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
          >
            Week {week}
          </button>
        ))}
      </div>

      {/* Fixtures List */}
      <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
        <div className="p-6 border-b border-white/10">
          <h2 className="text-xl font-bold">{divisionInfo[selectedDivision]?.name || `Division ${selectedDivision}`} - Week {selectedWeek}</h2>
          <p className="text-gray-500 text-sm mt-1">
            {weekFixtures.length} fixtures scheduled
          </p>
        </div>
        
        <div className="p-6">
          {loading ? (
            <p className="text-gray-500 text-center py-8">Loading fixtures...</p>
          ) : weekFixtures.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No fixtures scheduled for this week</p>
          ) : (
            <div className="space-y-3">
              {weekFixtures.map((fixture, idx) => {
                const result = getFixtureResult(fixture)
                const isExpanded = expandedFixture === fixture.id
                
                // Check if match teams are in reverse order compared to fixture
                const isReversed = result && result.team1_id === fixture.team2_id
                const team1Score = result ? (isReversed ? result.team2_maps : result.team1_maps) : null
                const team2Score = result ? (isReversed ? result.team1_maps : result.team2_maps) : null
                
                return (
                  <div key={fixture.id} className="bg-black/40 rounded-lg overflow-hidden">
                    <div 
                      className="p-4 flex items-center justify-between cursor-pointer hover:bg-white/5"
                      onClick={() => setExpandedFixture(isExpanded ? null : fixture.id)}
                    >
                      <div className="flex items-center gap-4 flex-1">
                        <div className="flex-1 flex items-center justify-center gap-4">
                          <span className={`font-semibold text-right flex-1 ${result && team1Score > team2Score ? 'text-green-400' : ''}`}>
                            {getTeamName(fixture.team1_id)}
                          </span>
                          {result ? (
                            <span className="font-mono bg-white/10 px-3 py-1 rounded">
                              <span className={team1Score > team2Score ? 'text-green-400' : ''}>{team1Score}</span>
                              <span className="text-gray-500 mx-1">-</span>
                              <span className={team2Score > team1Score ? 'text-green-400' : ''}>{team2Score}</span>
                            </span>
                          ) : (
                            <span className="text-gray-500 text-sm px-3">vs</span>
                          )}
                          <span className={`font-semibold text-left flex-1 ${result && team2Score > team1Score ? 'text-green-400' : ''}`}>
                            {getTeamName(fixture.team2_id)}
                          </span>
                        </div>
                      </div>
                      <div className="ml-4">
                        {result ? (
                          <span className="text-green-400 text-xs">✓ Completed</span>
                        ) : (
                          <span className="text-yellow-400 text-xs">Scheduled</span>
                        )}
                      </div>
                    </div>
                    
                    {isExpanded && result && (
                      <FixtureDetails matchId={result.id} teams={teams} getTeamName={getTeamName} />
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Fixture Details Component (expanded view with game-by-game stats)
function FixtureDetails({ matchId, teams, getTeamName }) {
  const [games, setGames] = useState([])
  const [playerStats, setPlayerStats] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDetails()
  }, [matchId])

  const fetchDetails = async () => {
    const [gamesRes, statsRes] = await Promise.all([
      supabase.from('games').select('*').eq('match_id', matchId).order('game_number'),
      supabase.from('player_stats').select('*').eq('match_id', matchId)
    ])
    
    if (gamesRes.data) setGames(gamesRes.data)
    if (statsRes.data) setPlayerStats(statsRes.data)
    setLoading(false)
  }

  if (loading) {
    return <div className="p-4 text-gray-500 text-center">Loading details...</div>
  }

  if (games.length === 0) {
    return (
      <div className="p-4 border-t border-white/10 text-gray-500 text-center text-sm">
        No detailed stats available yet. Upload Halo Data Hive export in Admin panel.
      </div>
    )
  }

  // Group stats by game
  const statsByGame = games.map(game => ({
    game,
    stats: playerStats.filter(ps => ps.game_id === game.id)
  }))

  // Aggregate series stats
  const seriesStats = {}
  playerStats.forEach(ps => {
    if (!seriesStats[ps.player_gamertag]) {
      seriesStats[ps.player_gamertag] = {
        gamertag: ps.player_gamertag,
        team_id: ps.team_id,
        kills: 0, deaths: 0, assists: 0, damage: 0, damage_taken: 0
      }
    }
    seriesStats[ps.player_gamertag].kills += ps.kills || 0
    seriesStats[ps.player_gamertag].deaths += ps.deaths || 0
    seriesStats[ps.player_gamertag].assists += ps.assists || 0
    seriesStats[ps.player_gamertag].damage += ps.damage || 0
    seriesStats[ps.player_gamertag].damage_taken += ps.damage_taken || 0
  })

  return (
    <div className="border-t border-white/10">
      {/* Series Summary */}
      <div className="p-4 bg-white/5">
        <h4 className="text-sm font-semibold text-gray-400 mb-3">Series Stats</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-500 uppercase">
                <th className="text-left py-2">Player</th>
                <th className="text-center py-2">K</th>
                <th className="text-center py-2">D</th>
                <th className="text-center py-2">A</th>
                <th className="text-center py-2">K/D</th>
                <th className="text-center py-2">Dmg</th>
                <th className="text-center py-2">Taken</th>
                <th className="text-center py-2">+/-</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(seriesStats)
                .sort((a, b) => b.kills - a.kills)
                .map(player => {
                  const dmgDiff = player.damage - player.damage_taken
                  return (
                    <tr key={player.gamertag} className="border-t border-white/5">
                      <td className="py-2 font-medium">{player.gamertag}</td>
                      <td className="text-center text-green-400">{player.kills}</td>
                      <td className="text-center text-red-400">{player.deaths}</td>
                      <td className="text-center text-gray-400">{player.assists}</td>
                      <td className="text-center">{player.deaths > 0 ? (player.kills / player.deaths).toFixed(2) : player.kills}</td>
                      <td className="text-center text-gray-400">{player.damage.toLocaleString()}</td>
                      <td className="text-center text-gray-400">{player.damage_taken.toLocaleString()}</td>
                      <td className={`text-center font-semibold ${dmgDiff > 0 ? 'text-green-400' : dmgDiff < 0 ? 'text-red-400' : 'text-gray-500'}`}>
                        {dmgDiff > 0 ? '+' : ''}{dmgDiff.toLocaleString()}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Games */}
      {statsByGame.map(({ game, stats }) => (
        <div key={game.id} className="p-4 border-t border-white/10">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold">
              Game {game.game_number}: {game.game_variant} on {game.map}
            </h4>
            <span className="text-xs text-gray-500">{game.duration}</span>
          </div>
          {stats.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-500 uppercase">
                    <th className="text-left py-1">Player</th>
                    <th className="text-center py-1">K</th>
                    <th className="text-center py-1">D</th>
                    <th className="text-center py-1">A</th>
                    <th className="text-center py-1">Dmg</th>
                    <th className="text-center py-1">Taken</th>
                    <th className="text-center py-1">+/-</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.sort((a, b) => b.kills - a.kills).map(ps => {
                    const dmgDiff = (ps.damage || 0) - (ps.damage_taken || 0)
                    return (
                      <tr key={ps.id} className="border-t border-white/5">
                        <td className="py-1">{ps.player_gamertag}</td>
                        <td className="text-center text-green-400">{ps.kills}</td>
                        <td className="text-center text-red-400">{ps.deaths}</td>
                        <td className="text-center text-gray-400">{ps.assists}</td>
                        <td className="text-center text-gray-400">{ps.damage?.toLocaleString()}</td>
                        <td className="text-center text-gray-400">{ps.damage_taken?.toLocaleString()}</td>
                        <td className={`text-center font-semibold ${dmgDiff > 0 ? 'text-green-400' : dmgDiff < 0 ? 'text-red-400' : 'text-gray-500'}`}>
                          {dmgDiff > 0 ? '+' : ''}{dmgDiff.toLocaleString()}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-gray-500 text-xs">No player stats for this game</p>
          )}
        </div>
      ))}
    </div>
  )
}

// Leaderboards View Component
function LeaderboardsView({ selectedDivision, setSelectedDivision, season, divisions }) {
  const [leaderboard, setLeaderboard] = useState([])
  const [sortBy, setSortBy] = useState('overall_kd')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchLeaderboard()
  }, [selectedDivision, season])

  const fetchLeaderboard = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('division_leaderboards')
      .select('*')
      .eq('division', selectedDivision)
      .eq('season', season)
    
    if (data) setLeaderboard(data)
    setLoading(false)
  }

  const sortedLeaderboard = [...leaderboard].sort((a, b) => {
    if (sortBy === 'overall_kd') return (b.overall_kd || 0) - (a.overall_kd || 0)
    if (sortBy === 'total_kills') return (b.total_kills || 0) - (a.total_kills || 0)
    if (sortBy === 'total_damage') return (b.total_damage || 0) - (a.total_damage || 0)
    if (sortBy === 'total_damage_taken') return (a.total_damage_taken || 0) - (b.total_damage_taken || 0) // Lower is better
    if (sortBy === 'damage_diff') return (b.damage_diff || 0) - (a.damage_diff || 0)
    if (sortBy === 'avg_kills_per_game') return (b.avg_kills_per_game || 0) - (a.avg_kills_per_game || 0)
    if (sortBy === 'overall_accuracy') return (b.overall_accuracy || 0) - (a.overall_accuracy || 0)
    return 0
  })

  return (
    <div className="space-y-8">
      {/* Division Tabs */}
      <div className="flex gap-2 flex-wrap">
        {divisions.map(div => (
          <button
            key={div}
            onClick={() => setSelectedDivision(div)}
            className={`px-5 py-2.5 rounded-lg font-semibold text-sm transition-all
              ${selectedDivision === div
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'}`}
          >
            {divisionInfo[div]?.name || `Division ${div}`}
          </button>
        ))}
      </div>

      {/* Leaderboard Table */}
      <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 overflow-hidden">
        <div className="p-6 border-b border-white/10">
          <h2 className="text-xl font-bold">{divisionInfo[selectedDivision]?.name || `Division ${selectedDivision}`} Leaderboard</h2>
          <p className="text-gray-500 text-sm mt-1">
            Player stats aggregated across all matches
          </p>
        </div>
        
        <div className="p-6">
          {loading ? (
            <p className="text-gray-500 text-center py-8">Loading leaderboard...</p>
          ) : leaderboard.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No player stats recorded yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-xs uppercase tracking-wider text-gray-500 border-b border-white/10">
                    <th className="text-left py-4 px-2">#</th>
                    <th className="text-left py-4 px-2">Player</th>
                    <th className="text-left py-4 px-2">Team</th>
                    <th className="text-center py-4 px-2">Games</th>
                    <th 
                      className={`text-center py-4 px-2 cursor-pointer hover:text-cyan-400 ${sortBy === 'total_kills' ? 'text-cyan-400' : ''}`}
                      onClick={() => setSortBy('total_kills')}
                    >
                      Kills {sortBy === 'total_kills' && '▼'}
                    </th>
                    <th className="text-center py-4 px-2">Deaths</th>
                    <th className="text-center py-4 px-2">Assists</th>
                    <th 
                      className={`text-center py-4 px-2 cursor-pointer hover:text-cyan-400 ${sortBy === 'overall_kd' ? 'text-cyan-400' : ''}`}
                      onClick={() => setSortBy('overall_kd')}
                    >
                      K/D {sortBy === 'overall_kd' && '▼'}
                    </th>
                    <th 
                      className={`text-center py-4 px-2 cursor-pointer hover:text-cyan-400 ${sortBy === 'total_damage' ? 'text-cyan-400' : ''}`}
                      onClick={() => setSortBy('total_damage')}
                    >
                      Dmg {sortBy === 'total_damage' && '▼'}
                    </th>
                    <th 
                      className={`text-center py-4 px-2 cursor-pointer hover:text-cyan-400 ${sortBy === 'total_damage_taken' ? 'text-cyan-400' : ''}`}
                      onClick={() => setSortBy('total_damage_taken')}
                    >
                      Taken {sortBy === 'total_damage_taken' && '▲'}
                    </th>
                    <th 
                      className={`text-center py-4 px-2 cursor-pointer hover:text-cyan-400 ${sortBy === 'damage_diff' ? 'text-cyan-400' : ''}`}
                      onClick={() => setSortBy('damage_diff')}
                    >
                      +/- {sortBy === 'damage_diff' && '▼'}
                    </th>
                    <th 
                      className={`text-center py-4 px-2 cursor-pointer hover:text-cyan-400 ${sortBy === 'avg_kills_per_game' ? 'text-cyan-400' : ''}`}
                      onClick={() => setSortBy('avg_kills_per_game')}
                    >
                      Avg K {sortBy === 'avg_kills_per_game' && '▼'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sortedLeaderboard.map((player, idx) => (
                    <tr key={player.player_gamertag} className="border-b border-white/5 hover:bg-white/5">
                      <td className="py-3 px-2">
                        <span className={`font-bold ${idx === 0 ? 'text-yellow-400' : idx === 1 ? 'text-gray-400' : idx === 2 ? 'text-amber-600' : 'text-gray-600'}`}>
                          {idx + 1}
                        </span>
                      </td>
                      <td className="py-3 px-2 font-semibold">{player.player_gamertag}</td>
                      <td className="py-3 px-2 text-gray-400 text-sm">{player.team_name}</td>
                      <td className="py-3 px-2 text-center text-gray-400">{player.games_played}</td>
                      <td className="py-3 px-2 text-center text-green-400 font-semibold">{player.total_kills}</td>
                      <td className="py-3 px-2 text-center text-red-400">{player.total_deaths}</td>
                      <td className="py-3 px-2 text-center text-gray-400">{player.total_assists}</td>
                      <td className="py-3 px-2 text-center font-bold">{player.overall_kd?.toFixed(2)}</td>
                      <td className="py-3 px-2 text-center text-gray-400">{player.total_damage?.toLocaleString()}</td>
                      <td className="py-3 px-2 text-center text-gray-400">{player.total_damage_taken?.toLocaleString()}</td>
                      <td className="py-3 px-2 text-center">
                        <span className={`font-semibold ${(player.damage_diff || 0) > 0 ? 'text-green-400' : (player.damage_diff || 0) < 0 ? 'text-red-400' : 'text-gray-500'}`}>
                          {(player.damage_diff || 0) > 0 ? '+' : ''}{player.damage_diff?.toLocaleString()}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-center text-gray-400">{player.avg_kills_per_game?.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
