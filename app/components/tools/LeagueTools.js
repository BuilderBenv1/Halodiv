'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../lib/supabase'
import { divisionInfo, SEASON_CONFIG, getTotalWeeks, getSeasonLabel, resolveCurrentSeason } from '../../../lib/constants'
import { SITE } from '../../../lib/site'
import SeasonManager from '../admin/SeasonManager'
import TeamManager from '../admin/TeamManager'
import PlayerManager from '../admin/PlayerManager'
import FixtureManager from '../admin/FixtureManager'
import SignupManager from '../admin/SignupManager'
import ContentManager from '../admin/ContentManager'

const CURRENT_SEASON = 6

// Tell the server-rendered pages their data changed (result uploaded, team
// edited, season switched) so visitors are not shown a stale cached copy.
async function refreshPublicPages() {
  try { await fetch('/api/revalidate', { method: 'POST' }) } catch {}
}

// The interactive league tools: result submission, season signup and the
// admin panel. Everything public and read-only is server-rendered elsewhere.
export default function LeagueTools({ view }) {
  const router = useRouter()
  const [teams, setTeams] = useState([])
  const [pendingSubmissions, setPendingSubmissions] = useState([])
  const [seasons, setSeasons] = useState([])
  const [selectedSeason, setSelectedSeason] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    let cancelled = false
    supabase.from('seasons').select('*').order('season').then(({ data }) => {
      if (cancelled) return
      const list = data || []
      setSeasons(list)
      setSelectedSeason(prev => prev ?? resolveCurrentSeason(list) ?? CURRENT_SEASON)
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (selectedSeason == null) return
    fetchData()
  }, [selectedSeason])

  const fetchData = async ({ spinner = true } = {}) => {
    if (spinner) setLoading(true)
    const [teamsRes, submissionsRes, seasonsRes] = await Promise.all([
      supabase.from('teams').select('*').eq('season', selectedSeason).order('division').order('name'),
      supabase.from('match_submissions').select('*').eq('status', 'pending').order('created_at', { ascending: false }),
      supabase.from('seasons').select('*').order('season'),
    ])
    if (teamsRes.data) setTeams(teamsRes.data)
    if (submissionsRes.data) setPendingSubmissions(submissionsRes.data)
    if (seasonsRes.data && seasonsRes.data.length) setSeasons(seasonsRes.data)
    if (spinner) setLoading(false)
  }

  // Refresh without the spinner so the tool that triggered it stays mounted
  // and can show its own success message.
  const refreshData = async () => {
    await fetchData({ spinner: false })
    await refreshPublicPages()
    router.refresh()
  }

  const getTeamName = (teamId) => teams.find(t => t.id === teamId)?.name || 'Unknown'

  if (loading || selectedSeason == null) {
    return <div className="py-16 text-center font-display text-sm uppercase tracking-[0.12em] text-scan">Loading…</div>
  }

  const seasonOptions = seasons.length
    ? seasons.map(s => ({ num: s.season, label: s.label }))
    : Object.entries(SEASON_CONFIG).map(([num, cfg]) => ({ num: Number(num), label: cfg.label }))

  return (
    <div className="text-white">
      {view === 'admin' && (
        <div className="mb-6 flex items-center justify-end gap-3">
          <label htmlFor="tool-season" className="text-sm text-gray-400">Working on</label>
          <select
            id="tool-season"
            value={selectedSeason}
            onChange={(e) => setSelectedSeason(Number(e.target.value))}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-gray-300 focus:outline-none focus:border-cyan-500"
          >
            {seasonOptions.map(s => <option key={s.num} value={s.num}>{s.label}</option>)}
          </select>
        </div>
      )}

      {view === 'submit' && (
        <SubmitResultForm teams={teams} onSubmitSuccess={refreshData} season={selectedSeason} seasons={seasons} />
      )}

      {view === 'signup' && (
        <SignupForm currentSeason={seasons.find(s => s.is_current)?.season ?? CURRENT_SEASON} />
      )}

      {view === 'contact' && <ContactForm />}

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

// Contact form (opens the visitor's email client with the message filled in)
function ContactForm() {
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
    window.location.href = `mailto:${SITE.email}?subject=${subject}&body=${body}`

    setSending(false)
    setSent(true)
    setTimeout(() => setSent(false), 3000)
  }

  return (
      <div className="bg-gradient-to-b from-white/5 to-transparent rounded-xl border border-white/10 p-6">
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
  )
}

function seriesFormat(team1Maps, team2Maps) {
  return Math.max(team1Maps ?? 0, team2Maps ?? 0) === 4 ? 'Bo7' : 'Bo5'
}

// Fills in player stats for games that were recorded while Leaf was blocking.
// Games are keyed by their Leaf id, so this works after the fact from the
// admin panel as well as straight after a submit.
async function backfillMatchStats(matchId) {
  const { data: games } = await supabase
    .from('games')
    .select('id, halo_game_id')
    .eq('match_id', matchId)
    .not('halo_game_id', 'is', null)

  const ids = (games || []).map(g => g.halo_game_id).filter(id => /^[a-f0-9-]{36}$/.test(id))
  if (!ids.length) return 0

  const res = await fetch('/api/leaf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gameIds: ids }),
  })
  if (!res.ok) return 0
  const data = await res.json()

  let inserted = 0
  for (const entry of data.games || []) {
    if (!entry.teams) continue
    const game = (games || []).find(g => g.halo_game_id === entry.gameId)
    if (!game) continue
    const rows = entry.teams.flatMap(team => team.players.map(p => ({
      game_id: game.id,
      match_id: matchId,
      player_gamertag: p.gamertag,
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      damage: p.damage || 0,
      damage_taken: p.damageTaken || 0,
      shots_fired: p.shotsFired || 0,
      shots_landed: p.shotsLanded || 0,
    })))
    if (!rows.length) continue
    const { error } = await supabase.from('player_stats').insert(rows)
    if (!error) inserted += rows.length
  }
  return inserted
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
  const [loginError, setLoginError] = useState(null)
  const [loginBusy, setLoginBusy] = useState(false)
  const [disputedSubmissions, setDisputedSubmissions] = useState([])

  useEffect(() => {
    fetchDisputed()
    // Stay signed in across page loads while the sign-in cookie is valid.
    fetch('/api/admin/session').then(r => r.json()).then(d => { if (d.admin) setIsAdmin(true) }).catch(() => {})
  }, [])

  const fetchDisputed = async () => {
    const { data } = await supabase
      .from('match_submissions')
      .select('*')
      .eq('status', 'disputed')
      .order('created_at', { ascending: false })

    if (data) setDisputedSubmissions(data)
  }

  // The password is checked on the server, so it is never in the page code.
  const handleLogin = async (e) => {
    e.preventDefault()
    setLoginError(null)
    setLoginBusy(true)
    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminKey }),
      })
      const data = await res.json()
      if (data.admin) { setIsAdmin(true); setAdminKey('') }
      else setLoginError(data.error || 'That password is not right.')
    } catch {
      setLoginError('Could not reach the server. Try again.')
    }
    setLoginBusy(false)
  }

  const handleLogout = async () => {
    try { await fetch('/api/admin/session', { method: 'DELETE' }) } catch {}
    setIsAdmin(false)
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
              aria-label="Admin password"
              autoComplete="current-password"
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-cyan-500"
            />
            {loginError && <div role="alert" className="p-3 bg-red-500/20 text-red-400 rounded-lg text-sm">{loginError}</div>}
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-lg font-bold disabled:opacity-50"
            >
              {loginBusy ? 'Checking…' : 'Login'}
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
          onClick={handleLogout}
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

      <ContentManager />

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
  const [fetchingId, setFetchingId] = useState(null)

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

  const fetchStats = async (matchId) => {
    setFetchingId(matchId)
    const filled = await backfillMatchStats(matchId)
    setFetchingId(null)
    if (filled > 0) {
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
                      <button onClick={() => fetchStats(match.id)} disabled={fetchingId === match.id} className="px-3 py-1 bg-white/10 rounded text-sm font-semibold hover:bg-white/20 disabled:opacity-50">
                        {fetchingId === match.id ? 'Fetching…' : 'Fetch stats'}
                      </button>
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
            onChange={(e) => { setDivision(Number(e.target.value)); setTeam1Id(''); setTeam2Id('') }}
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

      // Resolve the fixture before anything else, so the week and division come
      // from the schedule rather than whichever week the form opened on. Two
      // teams can meet more than once, so an unplayed fixture wins and the
      // earliest week is the fallback.
      let fixture = null
      if (matchedTeam0 && matchedTeam1) {
        const a = matchedTeam0.id
        const b = matchedTeam1.id
        const { data: pairFixtures } = await supabase
          .from('fixtures')
          .select('id, week, division, team1_id, team2_id, match_id')
          .eq('season', season)
          .or(`and(team1_id.eq.${a},team2_id.eq.${b}),and(team1_id.eq.${b},team2_id.eq.${a})`)
          .order('week')
        if (pairFixtures && pairFixtures.length) {
          fixture = pairFixtures.find(f => !f.match_id) || pairFixtures[0]
        }
      }

      // Leaf could not tell us who the losing team was (a sweep, with no game
      // pages to read). Suggest the opponent from the fixture instead of
      // leaving it blank; the captain still has to confirm it.
      let opponentFromFixture = false
      if (matchedTeam0 && !matchedTeam1 && (data.team1Gamertags || []).length === 0) {
        const { data: weekFixtures } = await supabase
          .from('fixtures')
          .select('id, week, division, team1_id, team2_id, match_id')
          .eq('season', season)
          .eq('week', week)
          .or(`team1_id.eq.${matchedTeam0.id},team2_id.eq.${matchedTeam0.id}`)
        if (weekFixtures && weekFixtures.length === 1) {
          fixture = weekFixtures[0]
          const otherId = fixture.team1_id === matchedTeam0.id ? fixture.team2_id : fixture.team1_id
          matchedTeam1 = teams.find(t => t.id === otherId) || null
          opponentFromFixture = !!matchedTeam1
        }
      }

      // The schedule decides the week and division when there is a fixture.
      if (fixture) {
        setWeek(fixture.week)
        setDivision(fixture.division)
        setDetectedDivision(fixture.division)
      } else if (matchedTeam0 && matchedTeam1 && matchedTeam0.division === matchedTeam1.division) {
        setDetectedDivision(matchedTeam0.division)
        setDivision(matchedTeam0.division)
      }

      setPreview({
        ...data,
        matchedTeam0,
        matchedTeam1,
        opponentFromFixture,
        fixture,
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

    // A fixture pins the week and division, so a re-upload cannot land on a
    // different week and leave a second copy of the same series behind.
    const uploadWeek = preview.fixture ? preview.fixture.week : week
    const uploadDivision = preview.fixture
      ? preview.fixture.division
      : (division || detectedDivision || preview.matchedTeam0.division)

    if (!uploadDivision) {
      setError('Could not determine division. Please select manually.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      console.log('Starting upload for division', uploadDivision, 'week', uploadWeek)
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
        .eq('week', uploadWeek)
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
          week: uploadWeek,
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

      // Point the scheduled fixture at this match so the next upload updates it
      // instead of creating another copy.
      if (preview.fixture) {
        const { error: fixtureError } = await supabase
          .from('fixtures')
          .update({ match_id: match.id })
          .eq('id', preview.fixture.id)
        if (fixtureError) console.warn('Could not link fixture:', fixtureError)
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

        const playerStats = (game.players || []).map(p => {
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
            damage: p.damage || 0,
            damage_taken: p.damageTaken || 0,
            shots_fired: p.shotsFired || 0,
            shots_landed: p.shotsLanded || 0,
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
      const newMatchId = match.id
      const deferred = !!preview.deferStats
      setSuccess(
        deferred
          ? `Uploaded ${preview.games.length} games. Player stats are still pending.`
          : `Uploaded ${preview.games.length} games from Leaf scrim!`
      )
      setPreview(null)
      setScrimUrl('')
      onSuccess()

      if (deferred) {
        const filled = await backfillMatchStats(newMatchId)
        if (filled > 0) {
          setSuccess(`Uploaded ${preview.games.length} games and filled in stats for ${filled} players.`)
          onSuccess()
        }
      }
    } catch (err) {
      console.error('Upload failed:', err)
      setError('Failed to upload: ' + err.message)
    }

    setLoading(false)
  }

  const effectiveDivision = division || detectedDivision
  const teamsForDropdown = effectiveDivision ? teams.filter(t => t.division === effectiveDivision) : teams

  return (
    <div className="bg-gradient-to-b from-green-500/10 to-transparent border border-green-500/20 rounded-xl overflow-hidden">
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

            {preview.fixture && (
              <div className="text-xs bg-green-500/10 border border-green-500/30 text-green-300 rounded p-2">
                Week {preview.fixture.week}, Division {preview.fixture.division} taken from the scheduled fixture. This upload updates that match rather than creating a new one.
              </div>
            )}

            {preview.statsUnavailable && (
              <div className="text-xs bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 rounded p-2">
                Leaf is not sharing per-player stats for this scrim, so only the map results will be recorded. Please check both teams below are correct before uploading.
              </div>
            )}
            {preview.statsPartial && (
              <div className="text-xs bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 rounded p-2">
                Leaf is only sharing per-player stats for some of these games. The games it blocked will be recorded as results only.
              </div>
            )}
            {preview.deferStats && (
              <div className="text-xs bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 rounded p-2">
                Leaf blocked every game page for this scrim, so only the results can be recorded now. The game IDs are saved — use Fetch stats on the match in the admin panel once Leaf is letting requests through.
              </div>
            )}
            {!preview.statsUnavailable && preview.games.some(g => g.players?.length > 0) && (
              <div className="text-xs bg-white/5 border border-white/10 text-gray-400 rounded p-2">
                Kills, deaths, assists and accuracy are exact. Damage per game is estimated from each player&apos;s series total.
              </div>
            )}
            {preview.opponentFromFixture && (
              <div className="text-xs bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 rounded p-2">
                Leaf does not show who the losing team was, so Team B has been filled in from the Week {week} fixture. Check it is right, and change it if this was a different opponent.
              </div>
            )}
            {!preview.matchedTeam1 && (preview.team1Gamertags || []).length === 0 && (
              <div className="text-xs bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 rounded p-2">
                Leaf does not show who the losing team was. Pick Team B yourself below.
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
                    setPreview({...preview, matchedTeam1: team || null, opponentFromFixture: false})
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
                    <span className={g.isTie ? 'text-gray-300' : (g.teamAWon ? 'text-green-400' : '')}>{g.team0Score}</span>
                    <span className="mx-1">-</span>
                    <span className={g.isTie ? 'text-gray-300' : (!g.teamAWon ? 'text-green-400' : '')}>{g.team1Score}</span>
                    <span className="ml-2 text-gray-600">{g.isTie ? 'tie' : (g.teamAWon ? 'A' : 'B')}</span>
                    {!(g.players?.length) && <span className="ml-2 text-yellow-500/70">result only</span>}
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