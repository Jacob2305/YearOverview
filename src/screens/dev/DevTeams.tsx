// /dev/teams — playground for team logic with fake players. No Firebase.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { teamsConfig } from '../../config/teams.config';
import {
  addToSmallestTeam, makeTeams, membersOf, movePlayer, passHolder, removePlayer,
  shuffleIntoTeams, startRoundHolders, teamCountFor, unassigned,
  type Assignments, type TeamInfo, type TeamPlayer, type Turns,
} from '../../core/teams';

const FAKE_NAMES = [
  'Ava', 'Ben', 'Chloe', 'Daniel', 'Esther', 'Felix', 'Grace', 'Henry', 'Iris', 'Jonah', 'Kai', 'Lydia',
  'Micah', 'Nora', 'Owen', 'Phoebe', 'Quinn', 'Ruth', 'Silas', 'Tess', 'Uri', 'Vera', 'Wes', 'Zoe',
];

let nextId = 1;
function fakePlayer(): TeamPlayer {
  const n = nextId++;
  return { id: `p${n}`, name: FAKE_NAMES[(n - 1) % FAKE_NAMES.length] + (n > FAKE_NAMES.length ? n : ''), joinedAt: n, connected: true };
}

export function DevTeams() {
  const [players, setPlayers] = useState<TeamPlayer[]>(() => Array.from({ length: 10 }, fakePlayer));
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [assign, setAssign] = useState<Assignments>({});
  const [turns, setTurns] = useState<Turns>({});
  const [holders, setHolders] = useState<Record<string, string>>({});
  const [passed, setPassed] = useState<Record<string, string[]>>({});
  const [round, setRound] = useState(0);
  const [log, setLog] = useState<string[]>([]);

  const say = (msg: string) => setLog((l) => [msg, ...l].slice(0, 40));
  const nameOf = (id?: string) => players.find((p) => p.id === id)?.name ?? '—';
  const membersByTeam = () => Object.fromEntries(teams.map((t) => [t.id, membersOf(assign, t.id, players)]));

  function autoShuffle() {
    const count = teamCountFor(players.length, teamsConfig.targetTeamSize, teamsConfig.minTeamSize);
    const t = makeTeams(count, teamsConfig.teams);
    setTeams(t);
    setAssign(shuffleIntoTeams(players.map((p) => p.id), t));
    setHolders({});
    say(`Shuffled ${players.length} players into ${count} teams`);
  }

  function addPlayer() {
    const p = fakePlayer();
    setPlayers((list) => [...list, p]);
    if (teams.length) setAssign((a) => addToSmallestTeam(a, p.id, teams));
    say(`${p.name} joined${teams.length ? ' (put on smallest team)' : ''}`);
  }

  function leave(id: string) {
    setPlayers((list) => list.filter((p) => p.id !== id));
    setAssign((a) => removePlayer(a, id));
    say(`${nameOf(id)} left`);
  }

  function toggleConnected(id: string) {
    setPlayers((list) => list.map((p) => (p.id === id ? { ...p, connected: !p.connected } : p)));
  }

  function nextRound() {
    const r = startRoundHolders(membersByTeam(), turns, round);
    setHolders(r.holders);
    setTurns(r.turns);
    setPassed({});
    setRound(round + 1);
    say(`Round ${round + 1}: ` + teams.map((t) => `${t.symbol} ${nameOf(r.holders[t.id])}`).join(', '));
  }

  function pass(teamId: string) {
    const current = holders[teamId];
    if (!current) return;
    const r = passHolder({
      members: membersOf(assign, teamId, players),
      turns,
      current,
      passedThisRound: passed[teamId] ?? [],
      seq: round - 1,
      passCountsAsTurn: teamsConfig.rotation.passCountsAsTurn,
    });
    setHolders({ ...holders, [teamId]: r.holder });
    setTurns(r.turns);
    setPassed({ ...passed, [teamId]: r.passedThisRound });
    say(`${nameOf(current)} passed to ${nameOf(r.holder)}`);
  }

  const loose = unassigned(assign, players);

  return (
    <div style={{ padding: 16, maxWidth: 1200, margin: '0 auto' }}>
      <Link to="/dev">← Dev</Link>
      <h1>👥 Teams playground</h1>
      <p className="muted">
        Target size {teamsConfig.targetTeamSize}, min {teamsConfig.minTeamSize}. Pass counts as a turn:{' '}
        {String(teamsConfig.rotation.passCountsAsTurn)}. Nothing here touches Firebase.
      </p>

      <div className="row" style={{ marginBottom: 16 }}>
        <button onClick={autoShuffle}>🔀 Auto-shuffle</button>
        <button className="secondary" onClick={addPlayer}>➕ Add player</button>
        <button className="secondary" onClick={() => { for (let i = 0; i < 5; i++) addPlayer(); }}>➕ Add 5</button>
        <button className="secondary" disabled={!teams.length} onClick={nextRound}>▶ Next round (pick holders)</button>
        <span>Round: <strong>{round}</strong> · Players: <strong>{players.length}</strong></span>
      </div>

      {loose.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <strong>No team yet:</strong> {loose.map((p) => p.name).join(', ')}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
        {teams.map((t) => {
          const members = membersOf(assign, t.id, players);
          return (
            <div key={t.id} className="card" style={{ borderColor: t.color, borderWidth: 5 }}>
              <h3>{t.symbol} {t.name} <span className="muted">({members.length})</span></h3>
              {members.length === 0 && <div className="muted">Empty team: skipped in rounds</div>}
              {members.map((p) => (
                <div key={p.id} className="row" style={{ gap: 6, marginBottom: 6, opacity: p.connected ? 1 : 0.5 }}>
                  <span style={{ flex: 1 }}>
                    {holders[t.id] === p.id && '📱 '}
                    <strong>{p.name}</strong>{' '}
                    <span className="muted">×{turns[p.id]?.count ?? 0}</span>
                    {!p.connected && ' (offline)'}
                  </span>
                  <select
                    value={t.id}
                    aria-label={`Move ${p.name}`}
                    onChange={(e) => { setAssign(movePlayer(assign, p.id, e.target.value)); say(`Moved ${p.name}`); }}
                  >
                    {teams.map((o) => <option key={o.id} value={o.id}>{o.symbol} {o.name}</option>)}
                  </select>
                  <button className="secondary" title="Toggle connected" onClick={() => toggleConnected(p.id)}>{p.connected ? '📶' : '🚫'}</button>
                  <button className="secondary" title="Leave" onClick={() => leave(p.id)}>✕</button>
                </div>
              ))}
              {holders[t.id] && <button className="secondary" onClick={() => pass(t.id)}>🔄 Pass to next person</button>}
            </div>
          );
        })}
      </div>

      <h3 style={{ marginTop: 24 }}>Log</h3>
      <div className="card" style={{ fontSize: 16, maxHeight: 300, overflow: 'auto' }}>
        {log.length ? log.map((l, i) => <div key={i}>{l}</div>) : <span className="muted">Shuffle, then press Next round.</span>}
      </div>
    </div>
  );
}
