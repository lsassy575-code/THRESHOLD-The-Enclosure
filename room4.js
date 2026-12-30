// room4.js — Seamless Room 04 module ("Overseer Floor 01")
// Isolated at (270, 34) — matches index.html (x > 250) and room1.js overseerPortalCam.
// Includes Main Lobby Door 04 at (28.0, 14.0) (north face of pillar MAP[4][7], facing -Z).
// Two-way live 3D portals between Room 4 and the Main Lobby using hollow 3-bar frames,
// synced door open/close state on both sides, synced winchCable, LIVE Supabase
// profile-based Experiment Results leaderboard (2-minute claim window, auto-wiped
// unclaimed runs, personal best tracking, and clickable expandable profile history).
window.initRoom4 = function (ctx) {
  const {
    scene,
    makeWoodTexture,
    playCreak,
    isMuted,
    getRoom1Stats,
    onSetLook,
    onExitToLobby
  } = ctx;

  function getAudioCtx() {
    return ctx.audioCtx;
  }

  // ---------------------------------------------------------------------------
  // Live Supabase Backend (profiles + attempt history + 2-min pending claim)
  // ---------------------------------------------------------------------------
  const SUPABASE_URL = 'https://wozxbzolmzkzrtdfkncr.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_m1omwxkwmaw3B0bDx0JFIA_ra9I-3CH';
  const SB_HEADERS = {
    'apikey': SUPABASE_KEY,
    'Content-Type': 'application/json'
  };

  let myProfile = null;
  try {
    myProfile = JSON.parse(localStorage.getItem('threshold_profile') || 'null');
  } catch (_) {}

  let myProfileId = myProfile && myProfile.id ? myProfile.id : null;
  let pendingRun = null; // { pending_id, edit_token, expires_at_ms }
  let lastLoggedRunKey = null;
  let isSubmittingScore = false;
  let liveStatusNote = '';
  let isFetchingBoard = false;

  // Expandable profile view state
  let expandedProfile = null; // { id, tag, rank, feeds, waitSec, attempts }
  let profileHistory = [];    // [{ run_id, feeds, wait_sec, shrank, created_at }]
  let isFetchingHistory = false;
  let currentSlice = [];      // rows currently visible on screen for click hit-testing

  const screenRaycaster = new THREE.Raycaster();
  const centerNDC = new THREE.Vector2(0, 0);

  function canClaimPending() {
    return !!(pendingRun && pendingRun.pending_id && pendingRun.edit_token && Date.now() < pendingRun.expires_at_ms);
  }

  async function submitLiveScore(feeds, waitSec, shrank) {
    const cleanFeeds = Math.max(0, Math.round(feeds));
    const cleanWait = Math.max(0, Math.round(waitSec));
    const runKey = `${cleanFeeds}:${cleanWait}:${!!shrank}`;

    if (isSubmittingScore || runKey === lastLoggedRunKey) return;
    isSubmittingScore = true;
    liveStatusNote = myProfile ? `LOGGING TO ${myProfile.tag}...` : 'HOLDING RUN — CLAIM TAG (2M)...';
    refreshLeaderboardScreen();

    try {
      // Case 1: Returning player with a claimed profile -> auto-log attempt
      if (myProfile && myProfile.id && myProfile.edit_token) {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_profile_run`, {
          method: 'POST',
          headers: SB_HEADERS,
          body: JSON.stringify({
            p_profile_id: myProfile.id,
            p_token: myProfile.edit_token,
            p_feeds: cleanFeeds,
            p_wait_sec: cleanWait,
            p_shrank: !!shrank
          })
        });
        if (!res.ok) {
          liveStatusNote = 'SAVE FAILED — RETRY LATER';
          refreshLeaderboardScreen();
          return;
        }
        const data = await res.json();
        if (data.ok) {
          lastLoggedRunKey = runKey;
          myProfileId = data.id;
          myProfile = { id: data.id, tag: data.tag, edit_token: data.edit_token };
          localStorage.setItem('threshold_profile', JSON.stringify(myProfile));
          pendingRun = null;
          liveStatusNote = data.status === 'NEW_BEST'
            ? `NEW BEST FOR ${data.tag}! (RUN #${data.attempts})`
            : `RUN #${data.attempts} LOGGED (BEST: ${formatDuration(data.best_wait_sec)})`;
          await loadLiveLeaderboard();
          return;
        }
        // If profile was wiped from DB, fall through to create a new pending run
        myProfile = null;
        myProfileId = null;
        localStorage.removeItem('threshold_profile');
      }

      // Case 2: New player -> temporary 2-minute pending run (auto-wiped if unclaimed)
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_pending_run`, {
        method: 'POST',
        headers: SB_HEADERS,
        body: JSON.stringify({
          p_feeds: cleanFeeds,
          p_wait_sec: cleanWait,
          p_shrank: !!shrank
        })
      });
      if (!res.ok) {
        liveStatusNote = 'SAVE FAILED — RETRY LATER';
        refreshLeaderboardScreen();
        return;
      }
      const saved = await res.json();
      lastLoggedRunKey = runKey;
      pendingRun = {
        pending_id: saved.pending_id,
        edit_token: saved.edit_token,
        expires_at_ms: saved.expires_at ? Date.parse(saved.expires_at) : Date.now() + 2 * 60 * 1000
      };
      liveStatusNote = 'UNCLAIMED — PRESS [SET TAG] TO SAVE PROFILE';
      await loadLiveLeaderboard();
    } catch (err) {
      console.warn('Score submit failed:', err);
      liveStatusNote = 'OFFLINE — COULD NOT SAVE';
      refreshLeaderboardScreen();
    } finally {
      isSubmittingScore = false;
    }
  }

  async function claimPendingWithTag(tag) {
    if (!canClaimPending()) return { ok: false, error: 'EXPIRED' };
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/claim_pending_run`, {
        method: 'POST',
        headers: SB_HEADERS,
        body: JSON.stringify({
          p_pending_id: pendingRun.pending_id,
          p_token: pendingRun.edit_token,
          p_tag: tag
        })
      });
      if (!res.ok) return { ok: false, error: 'HTTP_ERROR' };
      return await res.json();
    } catch {
      return { ok: false, error: 'OFFLINE' };
    }
  }

  async function loadLiveLeaderboard() {
    if (isFetchingBoard) return;
    isFetchingBoard = true;
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_leaderboard`, {
        method: 'POST',
        headers: SB_HEADERS,
        body: '{}'
      });
      if (!res.ok) {
        liveStatusNote = 'DB UNAVAILABLE';
        refreshLeaderboardScreen();
        return;
      }
      const rows = await res.json();
      leaderboard = rows.map((r, idx) => ({
        rank: idx + 1,
        profileId: r.id,
        id: r.tag || r.subject_code,
        feeds: r.feeds,
        waitSec: r.wait_sec,
        attempts: r.attempts || 1,
        note: r.shrank ? 'MINIMIZED' : (r.feeds === 0 ? 'NO FEED' : ''),
        isPlayer: myProfileId !== null && r.id === myProfileId
      }));
      const me = leaderboard.find(r => r.isPlayer);
      playerRank = me ? me.rank : 0;
      refreshLeaderboardScreen();
    } catch (err) {
      console.warn('Leaderboard fetch failed:', err);
      liveStatusNote = 'OFFLINE MODE';
      refreshLeaderboardScreen();
    } finally {
      isFetchingBoard = false;
    }
  }

  async function openProfileHistory(row) {
    expandedProfile = row;
    profileHistory = [];
    isFetchingHistory = true;
    refreshLeaderboardScreen();
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_profile_history`, {
        method: 'POST',
        headers: SB_HEADERS,
        body: JSON.stringify({ p_profile_id: row.profileId })
      });
      if (res.ok) {
        profileHistory = await res.json();
      }
    } catch (err) {
      console.warn('History fetch failed:', err);
    } finally {
      isFetchingHistory = false;
      refreshLeaderboardScreen();
    }
  }

  // ---------------------------------------------------------------------------
  // Constants & Room State
  // ---------------------------------------------------------------------------
  const ROOM4_CX = 270.0;
  const ROOM4_CZ = 34.0;
  const ROOM4_W = 11.0;
  const ROOM4_D = 11.0;
  const ROOM4_H = 3.8;
  const HATCH_R = 1.78;

  const R1_CX = 80.0;
  const R1_CZ = 34.0;

  const LOBBY_D4_X = 28.0;
  const LOBBY_D4_Z = 14.0;

  let playerInRoom4 = false;
  let activeCameraRef = null;
  let messageText = '';
  let messageTimer = 0;

  let assemblyState = 'idle'; // idle | pick | carry | enlarge | slide | done
  let assemblyTimer = 0;

  // Live Leaderboard state
  let viewPage = 0;
  let leaderboard = [];
  let playerRank = 0;
  let lastStats = { feedCount: 0, waitSeconds: 0, sheepShrank: false };

  // Tiny Door 04 + Laser Enlarger puzzle state
  let ropeWasVisible = false;
  let doorPhase = 'locked';
  let beamTimer = 0;
  let enlargedTimer = 0;
  let shrinkTimer = 0;
  let door4Scale = 0.22;

  let r4DoorOpen = false;
  let r4DoorAngle = 0;
  let r4DoorTargetAngle = 0;

  let lobbyDoorOpen = false;
  let lobbyDoorAngle = 0;
  let lobbyDoorTargetAngle = 0;

  const BEAM_DURATION = 2.0;
  const ENLARGED_DURATION = 22.0;
  const SHRINK_DURATION = 1.8;

  const interactables = [];

  // ---------------------------------------------------------------------------
  // SFX
  // ---------------------------------------------------------------------------
  function playConsoleBeep(freq = 520) {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.14);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 0.18);
  }

  function playLaserFire() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + BEAM_DURATION);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + BEAM_DURATION);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + BEAM_DURATION + 0.05);
  }

  function playShrinkDoorSfx() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + SHRINK_DURATION);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + SHRINK_DURATION);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + SHRINK_DURATION + 0.05);
  }

  function playEnlargeHum() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 2.35);
    osc2.frequency.setValueAtTime(220, now);
    osc2.frequency.exponentialRampToValueAtTime(840, now + 2.35);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
    osc.connect(g); osc2.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc2.start(now);
    osc.stop(now + 2.45); osc2.stop(now + 2.45);
  }

  let sheepBleatCooldown = 1.0;
  function playSheepBleat() {
    const audioCtx = getAudioCtx();
    if (!audioCtx || isMuted()) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;

    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    const g = audioCtx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    const baseFreq = 295 + Math.random() * 55;
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 0.85, now + 0.55);
    osc2.frequency.setValueAtTime(baseFreq * 1.98, now);
    osc2.frequency.exponentialRampToValueAtTime(baseFreq * 1.7, now + 0.55);

    lfo.frequency.value = 15.0;
    lfoGain.gain.value = 26;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    filter.type = 'bandpass';
    filter.frequency.value = 860;
    filter.Q.value = 1.9;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc1.connect(filter); osc2.connect(filter);
    filter.connect(g); g.connect(audioCtx.destination);
    osc1.start(now); osc2.start(now); lfo.start(now);
    osc1.stop(now + 0.64); osc2.stop(now + 0.64); lfo.stop(now + 0.64);
  }

  function formatDuration(sec) {
    if (sec >= 365 * 86400) return `${(sec / (365 * 86400)).toFixed(1)} YRS`;
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return m > 0 ? `${m}M ${String(s).padStart(2, '0')}S` : `${s}S`;
  }

  function formatShortDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    const hr = String(d.getHours()).padStart(2, '0');
    const mn = String(d.getMinutes()).padStart(2, '0');
    return `${mo}/${da} ${hr}:${mn}`;
  }

  // ---------------------------------------------------------------------------
  // Textures
  // ---------------------------------------------------------------------------
  function makeGridFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx2 = c.getContext('2d');
    ctx2.fillStyle = '#363b40'; ctx2.fillRect(0, 0, 256, 256);
    ctx2.strokeStyle = '#23272b'; ctx2.lineWidth = 4; ctx2.strokeRect(2, 2, 252, 252);
    ctx2.strokeStyle = 'rgba(200, 220, 235, 0.08)'; ctx2.lineWidth = 1;
    for (let i = 32; i < 256; i += 32) {
      ctx2.beginPath(); ctx2.moveTo(i, 0); ctx2.lineTo(i, 256); ctx2.stroke();
      ctx2.beginPath(); ctx2.moveTo(0, i); ctx2.lineTo(256, i); ctx2.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(5, 5);
    return tex;
  }

  function makeScreenTexture(title, line1, line2, accent = '#7af0ff') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx2 = c.getContext('2d');
    ctx2.fillStyle = '#0d161b'; ctx2.fillRect(0, 0, 512, 256);
    ctx2.strokeStyle = accent; ctx2.lineWidth = 6; ctx2.strokeRect(10, 10, 492, 236);
    ctx2.fillStyle = accent; ctx2.font = 'bold 28px Courier New, monospace'; ctx2.textAlign = 'center';
    ctx2.fillText(title, 256, 62);
    ctx2.fillStyle = '#d9f6fa'; ctx2.font = '23px Courier New, monospace';
    ctx2.fillText(line1, 256, 130); ctx2.fillText(line2, 256, 176);
    return new THREE.CanvasTexture(c);
  }

  function makeButtonTexture(label, bg = '#162026', fg = '#7af0ff') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const ctx2 = c.getContext('2d');
    ctx2.fillStyle = bg; ctx2.fillRect(0, 0, 512, 128);
    ctx2.strokeStyle = fg; ctx2.lineWidth = 8; ctx2.strokeRect(8, 8, 496, 112);
    ctx2.fillStyle = fg; ctx2.font = 'bold 38px Courier New, monospace';
    ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle';
    ctx2.fillText(label, 256, 66);
    return new THREE.CanvasTexture(c);
  }

  function makeLeaderboardTexture() {
    const c = document.createElement('canvas');
    c.width = 768; c.height = 384;
    const g = c.getContext('2d');

    g.fillStyle = '#0b1418'; g.fillRect(0, 0, 768, 384);
    g.strokeStyle = expandedProfile
      ? '#ffd166'
      : (doorPhase === 'aimed' ? '#52f2ff' : (doorPhase === 'enlarged' ? '#4de668' : (doorPhase === 'shrinking' ? '#ff594a' : '#7af0ff')));
    g.lineWidth = 6; g.strokeRect(10, 10, 748, 364);

    // ----- EXPANDED PROFILE HISTORY VIEW -----
    if (expandedProfile) {
      g.fillStyle = '#ffd166'; g.font = 'bold 26px Courier New, monospace'; g.textAlign = 'left';
      g.fillText(`PROFILE: ${expandedProfile.id}${expandedProfile.isPlayer ? ' (YOU)' : ''}  —  RANK #${expandedProfile.rank}`, 28, 46);

      g.fillStyle = '#7af0ff'; g.font = '18px Courier New, monospace';
      g.fillText(
        `BEST: ${formatDuration(expandedProfile.waitSec)}  |  FED ${expandedProfile.feeds}x  |  ATTEMPTS: ${expandedProfile.attempts}`,
        28, 78
      );

      g.fillStyle = 'rgba(255, 209, 102, 0.14)';
      g.fillRect(24, 92, 720, 28);
      g.fillStyle = '#8ecae6'; g.font = 'bold 15px Courier New, monospace';
      g.fillText('RUN', 36, 111);
      g.fillText('DATE / TIME', 120, 111);
      g.fillText('FEEDS', 340, 111);
      g.fillText('DURATION', 450, 111);
      g.fillText('NOTE', 605, 111);

      if (isFetchingHistory) {
        g.fillStyle = '#d9f6fa'; g.font = '18px Courier New, monospace'; g.textAlign = 'center';
        g.fillText('LOADING ATTEMPT HISTORY...', 384, 230);
      } else if (profileHistory.length === 0) {
        g.fillStyle = '#9ab3bd'; g.font = '18px Courier New, monospace'; g.textAlign = 'center';
        g.fillText('NO LOGGED RUNS FOUND.', 384, 230);
      } else {
        const recent = profileHistory.slice(0, 7);
        recent.forEach((run, i) => {
          const y = 148 + i * 28;
          const isBest = run.wait_sec === expandedProfile.waitSec && run.feeds === expandedProfile.feeds;
          if (isBest) {
            g.fillStyle = 'rgba(255, 209, 102, 0.16)';
            g.fillRect(24, y - 18, 720, 24);
            g.fillStyle = '#ffd166';
            g.font = 'bold 16px Courier New, monospace';
          } else {
            g.fillStyle = '#d9f6fa';
            g.font = '16px Courier New, monospace';
          }
          g.textAlign = 'left';
          g.fillText(`#${profileHistory.length - i}`, 36, y);
          g.fillText(formatShortDate(run.created_at), 120, y);
          g.fillText(`${run.feeds}x`, 340, y);
          g.fillText(formatDuration(run.wait_sec), 450, y);
          g.fillText(isBest ? 'BEST' : (run.shrank ? 'MINIMIZED' : '—'), 605, y);
        });
      }

      g.fillStyle = '#ffd166'; g.font = 'bold 15px Courier New, monospace'; g.textAlign = 'center';
      g.fillText('CLICK ANYWHERE ON SCREEN TO RETURN TO STANDINGS', 384, 360);
      return new THREE.CanvasTexture(c);
    }

    // ----- MAIN PROFILE STANDINGS VIEW -----
    const total = leaderboard.length;
    const rankLabel = playerRank > 0 ? `#${playerRank} / ${total}` : (total > 0 ? `UNCLAIMED (${total})` : '—');
    g.fillStyle = '#7af0ff'; g.font = 'bold 23px Courier New, monospace'; g.textAlign = 'left';
    const pageTitle = viewPage === 0
      ? `PROFILES — YOUR RANK: ${rankLabel}`
      : viewPage === 1
        ? `TOP PROFILES (1 – 7 OF ${total})`
        : `NEWEST / SHORTEST (END OF ${total})`;
    g.fillText(pageTitle, 28, 44);

    g.fillStyle = '#ffd166'; g.font = '18px Courier New, monospace';
    const shrinkTag = lastStats.sheepShrank ? '  |  [MINIMIZED]' : '';
    g.fillText(`YOUR RUN: FED ${lastStats.feedCount}x  |  WAIT ${formatDuration(lastStats.waitSeconds)}${shrinkTag}`, 28, 74);

    let statusLine = liveStatusNote || 'DOOR 04: WAITING FOR ROPE RETRACT';
    let statusColor = liveStatusNote ? '#ffd166' : '#9ab3bd';
    if (!liveStatusNote) {
      if (doorPhase === 'primed') {
        statusLine = 'ENLARGER: PRIMED — AIM LASER AT DOOR 04';
        statusColor = '#ffd166';
      } else if (doorPhase === 'aimed') {
        statusLine = 'LOCKED ON DOOR 04 — PRESS [FIRE / ACTIVATE] BELOW';
        statusColor = '#52f2ff';
      } else if (doorPhase === 'firing') {
        statusLine = 'ENLARGING DOOR 04... STAND BY';
        statusColor = '#52f2ff';
      } else if (doorPhase === 'enlarged') {
        statusLine = `DOOR 04 ACTIVE — ${Math.ceil(enlargedTimer)}S REMAINING`;
        statusColor = '#57f272';
      } else if (doorPhase === 'shrinking') {
        statusLine = 'DOOR 04 SEALED — SHRINKING...';
        statusColor = '#ff6b5c';
      }
    }
    g.fillStyle = 'rgba(0, 0, 0, 0.45)';
    g.fillRect(24, 86, 720, 30);
    g.fillStyle = statusColor; g.font = 'bold 17px Courier New, monospace';
    g.fillText(statusLine, 36, 107);

    g.fillStyle = '#8ecae6'; g.font = 'bold 15px Courier New, monospace';
    g.fillText('RANK', 28, 136);
    g.fillText('PROFILE', 110, 136);
    g.fillText('FEEDS', 290, 136);
    g.fillText('BEST', 395, 136);
    g.fillText('RUNS', 540, 136);
    g.fillText('NOTE', 625, 136);

    currentSlice = [];
    if (total === 0) {
      g.fillStyle = '#9ab3bd'; g.font = '18px Courier New, monospace'; g.textAlign = 'center';
      g.fillText(liveStatusNote || 'NO CLAIMED PROFILES YET — PRESS [SET TAG].', 384, 236);
    } else {
      let startIdx = 0;
      if (viewPage === 0) startIdx = playerRank > 0 ? Math.max(0, Math.min(Math.max(0, total - 7), playerRank - 4)) : 0;
      else if (viewPage === 1) startIdx = 0;
      else startIdx = Math.max(0, total - 7);

      currentSlice = leaderboard.slice(startIdx, startIdx + 7);
      currentSlice.forEach((row, i) => {
        const y = 166 + i * 26;
        if (row.isPlayer) {
          g.fillStyle = 'rgba(255, 209, 102, 0.2)'; g.fillRect(22, y - 18, 724, 24);
          g.fillStyle = '#ffd166'; g.font = 'bold 17px Courier New, monospace';
        } else {
          g.fillStyle = '#d9f6fa';
          g.font = '16px Courier New, monospace';
        }
        g.fillText(`#${row.rank}`, 28, y);
        g.fillText(row.isPlayer ? `${row.id} (YOU)` : row.id, 110, y);
        g.fillText(`${row.feeds}x`, 290, y);
        g.fillText(formatDuration(row.waitSec), 395, y);
        g.fillText(`${row.attempts}`, 540, y);
        g.fillText(row.note || '—', 625, y);
      });
    }

    g.fillStyle = 'rgba(122, 240, 255, 0.78)'; g.font = '14px Courier New, monospace'; g.textAlign = 'center';
    g.fillText('CLICK A ROW TO EXPAND PROFILE  •  CLICK HEADER TO CYCLE PAGES', 384, 362);

    return new THREE.CanvasTexture(c);
  }

  function buildMiniSheep(scale = 1.0) {
    const g = new THREE.Group();
    const wMat = new THREE.MeshStandardMaterial({ color: 0xe6e0cf, roughness: 0.96 });
    const sMat = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.9 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.72, 1.35), wMat); b.position.set(0, 0.85, 0);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.52), sMat); h.position.set(0, 1.12, -0.78);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.34), wMat); cap.position.set(0, 1.36, -0.7);
    [[-0.28, -0.42], [0.28, -0.42], [-0.28, 0.42], [0.28, 0.42]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), sMat);
      leg.position.set(lx, 0.275, lz); g.add(leg);
    });
    g.add(b, h, cap); g.scale.setScalar(scale); return g;
  }

  // ---------------------------------------------------------------------------
  // Room 4 Shell
  // ---------------------------------------------------------------------------
  const floorMat = new THREE.MeshStandardMaterial({ map: makeGridFloorTexture(), roughness: 0.72, metalness: 0.25 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xc2c9ce, roughness: 0.85, metalness: 0.08 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x9fa8af, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.45, metalness: 0.75 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xd4a42a, roughness: 0.65 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x9be9ff, transparent: true, opacity: 0.2, side: THREE.DoubleSide });
  const lobbyDoorWoodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#3f3526'), roughness: 0.9 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_W, ROOM4_D), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(ROOM4_CX, 0, ROOM4_CZ);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_W, ROOM4_D), ceilMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.set(ROOM4_CX, ROOM4_H, ROOM4_CZ);
  const wallN = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_W, ROOM4_H), wallMat);
  wallN.position.set(ROOM4_CX, ROOM4_H / 2, ROOM4_CZ - ROOM4_D / 2);
  const wallS = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_W, ROOM4_H), wallMat);
  wallS.rotation.y = Math.PI; wallS.position.set(ROOM4_CX, ROOM4_H / 2, ROOM4_CZ + ROOM4_D / 2);
  const wallW = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_D, ROOM4_H), wallMat);
  wallW.rotation.y = Math.PI / 2; wallW.position.set(ROOM4_CX - ROOM4_W / 2, ROOM4_H / 2, ROOM4_CZ);
  const wallE = new THREE.Mesh(new THREE.PlaneGeometry(ROOM4_D, ROOM4_H), wallMat);
  wallE.rotation.y = -Math.PI / 2; wallE.position.set(ROOM4_CX + ROOM4_W / 2, ROOM4_H / 2, ROOM4_CZ);
  scene.add(floor, ceil, wallN, wallS, wallW, wallE);

  const lightPanelMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff });
  [
    [ROOM4_CX - 2.6, ROOM4_CZ - 2.6], [ROOM4_CX + 2.6, ROOM4_CZ - 2.6],
    [ROOM4_CX - 2.6, ROOM4_CZ + 2.6], [ROOM4_CX + 2.6, ROOM4_CZ + 2.6]
  ].forEach(([lx, lz]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.7), lightPanelMat);
    p.rotation.x = Math.PI / 2; p.position.set(lx, ROOM4_H - 0.03, lz); scene.add(p);
  });

  const mainLight = new THREE.PointLight(0xdff4ff, 1.85, 22, 1.15);
  mainLight.position.set(ROOM4_CX, ROOM4_H - 0.4, ROOM4_CZ - 1.2);
  const fillLight = new THREE.PointLight(0xbfd8e8, 0.95, 18, 1.2);
  fillLight.position.set(ROOM4_CX, 2.2, ROOM4_CZ + 3.2);
  scene.add(mainLight, fillLight);

  // ---------------------------------------------------------------------------
  // Bird's-Eye Portal in the Center Floor -> Room 1
  // ---------------------------------------------------------------------------
  const birdEyeRT = new THREE.WebGLRenderTarget(512, 512);
  const birdEyeCam = new THREE.PerspectiveCamera(78, 1.0, 0.1, 20);
  birdEyeCam.position.set(R1_CX, 4.25, R1_CZ + 1.85);
  birdEyeCam.up.set(0, 1, 0);
  birdEyeCam.lookAt(R1_CX, 0.75, R1_CZ);

  const birdEyeRecess = new THREE.Mesh(
    new THREE.CircleGeometry(HATCH_R, 32),
    new THREE.MeshBasicMaterial({ map: birdEyeRT.texture, color: 0xffffff })
  );
  birdEyeRecess.rotation.x = -Math.PI / 2;
  birdEyeRecess.position.set(ROOM4_CX, 0.02, ROOM4_CZ);
  scene.add(birdEyeRecess);

  const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(HATCH_R + 0.1, 0.1, 10, 32), steelMat);
  rimOuter.rotation.x = Math.PI / 2; rimOuter.position.set(ROOM4_CX, 0.06, ROOM4_CZ);
  const hazardRing = new THREE.Mesh(new THREE.RingGeometry(HATCH_R + 0.16, HATCH_R + 0.42, 32), hazardMat);
  hazardRing.rotation.x = -Math.PI / 2; hazardRing.position.set(ROOM4_CX, 0.015, ROOM4_CZ);
  scene.add(rimOuter, hazardRing);

  const railPosts = 8;
  const railR = HATCH_R + 0.48;
  for (let i = 0; i < railPosts; i++) {
    const a = (i / railPosts) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.92, 8), steelMat);
    post.position.set(ROOM4_CX + Math.cos(a) * railR, 0.46, ROOM4_CZ + Math.sin(a) * railR);
    scene.add(post);
  }
  const topRail = new THREE.Mesh(new THREE.TorusGeometry(railR, 0.035, 8, 32), steelMat);
  topRail.rotation.x = Math.PI / 2; topRail.position.set(ROOM4_CX, 0.92, ROOM4_CZ);
  scene.add(topRail);

  const winchBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 5.2), steelMat);
  winchBar.position.set(ROOM4_CX, ROOM4_H - 0.18, ROOM4_CZ);
  const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.65, 14), steelMat);
  winchDrum.rotation.z = Math.PI / 2; winchDrum.position.set(ROOM4_CX, ROOM4_H - 0.55, ROOM4_CZ);
  const winchCable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 3.3, 8),
    new THREE.MeshBasicMaterial({ color: 0xd4be8a })
  );
  winchCable.position.set(ROOM4_CX, 1.65, ROOM4_CZ);
  winchCable.visible = false;
  scene.add(winchBar, winchDrum, winchCable);

  // ---------------------------------------------------------------------------
  // West Wall: Tiny Lamb Rack (3x3 glass cages)
  // ---------------------------------------------------------------------------
  const RACK_X = ROOM4_CX - 4.7;
  const RACK_Z = ROOM4_CZ - 0.8;
  const rackGroup = new THREE.Group();
  const rackBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 3.5), steelMat);
  rackBack.position.set(-0.32, 1.48, 0);
  rackGroup.add(rackBack);

  const cageSheep = [];
  const PICK_INDEX = 4;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const cy = 0.6 + row * 0.86;
      const cz = -1.05 + col * 1.05;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.92), steelMat);
      shelf.position.set(0, cy - 0.22, cz); rackGroup.add(shelf);
      const glassPane = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.82), glassMat);
      glassPane.position.set(0.02, cy + 0.12, cz); rackGroup.add(glassPane);
      const tiny = buildMiniSheep(0.2);
      tiny.position.set(0.02, cy - 0.19, cz); tiny.rotation.y = Math.PI / 2;
      rackGroup.add(tiny);
      cageSheep.push({ mesh: tiny, phase: Math.random() * Math.PI * 2 });
    }
  }
  rackGroup.position.set(RACK_X, 0, RACK_Z);
  scene.add(rackGroup);

  const rackLabelMat = new THREE.MeshBasicMaterial({
    map: makeScreenTexture('STOCK: MINI', '9 / 9 STAGED', 'STANDBY', '#7af0ff')
  });
  const rackLabel = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.55), rackLabelMat);
  rackLabel.rotation.y = Math.PI / 2; rackLabel.position.set(RACK_X - 0.22, 3.18, RACK_Z);
  scene.add(rackLabel);

  // ---------------------------------------------------------------------------
  // Laser Enlarger Pad + Aimable Turret & Cross-Room Beam
  // ---------------------------------------------------------------------------
  const PAD_X = ROOM4_CX - 3.65;
  const PAD_Z = ROOM4_CZ + 2.55;

  const enlargerPad = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.18, 20), steelMat);
  enlargerPad.position.set(PAD_X, 0.09, PAD_Z);
  enlargerPad.userData = { interact: 'aimEnlarger', room: 'room4' };
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.9, 24),
    new THREE.MeshBasicMaterial({ color: 0x35d6ff, side: THREE.DoubleSide })
  );
  padRing.rotation.x = -Math.PI / 2; padRing.position.set(PAD_X, 0.19, PAD_Z);

  const laserMount = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.32, 12), steelMat);
  laserMount.position.set(PAD_X, ROOM4_H - 0.24, PAD_Z);
  laserMount.userData = { interact: 'aimEnlarger', room: 'room4' };

  const laserBeamMat = new THREE.MeshBasicMaterial({
    color: 0x52f2ff, transparent: true, opacity: 0.0, side: THREE.DoubleSide
  });
  const laserBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.72, ROOM4_H - 0.5, 16, 1, true), laserBeamMat);
  laserBeam.position.set(PAD_X, (ROOM4_H - 0.5) / 2 + 0.18, PAD_Z);

  const DOOR4_X = ROOM4_CX + ROOM4_W / 2 - 0.08;
  const DOOR4_Z = ROOM4_CZ;
  const turretPos = new THREE.Vector3(PAD_X, ROOM4_H - 0.35, PAD_Z);
  const doorTarget = new THREE.Vector3(DOOR4_X, 0.28, DOOR4_Z);
  const beamDist = turretPos.distanceTo(doorTarget);

  const doorBeamMat = new THREE.MeshBasicMaterial({
    color: 0x52f2ff, transparent: true, opacity: 0.0, side: THREE.DoubleSide
  });
  const doorBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.06, beamDist, 14, 1, true), doorBeamMat);
  doorBeam.position.copy(turretPos).lerp(doorTarget, 0.5);
  doorBeam.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3().subVectors(doorTarget, turretPos).normalize()
  );

  const aimLineGeo = new THREE.BufferGeometry().setFromPoints([turretPos, doorTarget]);
  const aimLine = new THREE.Line(
    aimLineGeo,
    new THREE.LineBasicMaterial({ color: 0x52f2ff, transparent: true, opacity: 0.65 })
  );
  aimLine.visible = false;

  scene.add(enlargerPad, padRing, laserMount, laserBeam, doorBeam, aimLine);
  interactables.push(enlargerPad, laserMount);

  const armPivot = new THREE.Group();
  armPivot.position.set(ROOM4_CX - 3.65, 1.95, ROOM4_CZ + 0.85);
  const armBoom = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.8), steelMat); armBoom.position.set(0, 0, -0.85);
  const armDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 8), steelMat); armDrop.position.set(0, -0.38, -1.7);
  const armClaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), hazardMat); armClaw.position.set(0, -0.78, -1.7);
  armPivot.add(armBoom, armDrop, armClaw);
  scene.add(armPivot);

  const activeSpecimen = buildMiniSheep(0.2);
  activeSpecimen.visible = false;
  scene.add(activeSpecimen);

  // ---------------------------------------------------------------------------
  // South Wall: Waiting Area
  // ---------------------------------------------------------------------------
  const WAIT_Z = ROOM4_CZ + 4.35;
  const waitBayFloor = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.9), new THREE.MeshBasicMaterial({ color: 0x262c30 }));
  waitBayFloor.rotation.x = -Math.PI / 2; waitBayFloor.position.set(ROOM4_CX - 1.1, 0.02, WAIT_Z);
  const waitRail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.08), hazardMat);
  waitRail.position.set(ROOM4_CX - 1.1, 0.72, WAIT_Z - 0.92);
  const waitingSheep1 = buildMiniSheep(0.72);
  waitingSheep1.position.set(ROOM4_CX - 0.15, 0, WAIT_Z); waitingSheep1.rotation.y = Math.PI;
  scene.add(waitBayFloor, waitRail, waitingSheep1);

  // ---------------------------------------------------------------------------
  // North Wall: Live Profile Screen + FIRE / ACTIVATE + SET TAG
  // ---------------------------------------------------------------------------
  const screenMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.55, 0.14), steelMat);
  boardFrame.position.set(ROOM4_CX, 2.1, ROOM4_CZ - 4.9);
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.25), screenMat);
  screenMesh.position.set(ROOM4_CX, 2.1, ROOM4_CZ - 4.82);
  screenMesh.userData = { interact: 'resultsScreen', room: 'room4' };

  const fireBtnMat = new THREE.MeshBasicMaterial({
    map: makeButtonTexture('WAITING FOR ROPE', '#151c20', '#58717a')
  });
  const fireBtnHousing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.48, 0.14), steelMat);
  fireBtnHousing.position.set(ROOM4_CX - 1.15, 0.56, ROOM4_CZ - 4.84);
  const fireBtnFace = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 0.38), fireBtnMat);
  fireBtnFace.position.set(ROOM4_CX - 1.15, 0.56, ROOM4_CZ - 4.76);
  fireBtnFace.userData = { interact: 'fireEnlargerBtn', room: 'room4' };

  const tagBtnMat = new THREE.MeshBasicMaterial({
    map: makeButtonTexture('SET TAG', '#151c20', '#58717a')
  });
  const tagBtnHousing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.48, 0.14), steelMat);
  tagBtnHousing.position.set(ROOM4_CX + 1.15, 0.56, ROOM4_CZ - 4.84);
  const tagBtnFace = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 0.38), tagBtnMat);
  tagBtnFace.position.set(ROOM4_CX + 1.15, 0.56, ROOM4_CZ - 4.76);
  tagBtnFace.userData = { interact: 'setTagBtn', room: 'room4' };

  scene.add(boardFrame, screenMesh, fireBtnHousing, fireBtnFace, tagBtnHousing, tagBtnFace);
  interactables.push(screenMesh, fireBtnFace, tagBtnFace);

  let lastSecShown = -1;
  let lastTagSecShown = -1;
  function updateFireButtonUI() {
    if (fireBtnMat.map) fireBtnMat.map.dispose();
    if (doorPhase === 'aimed') {
      fireBtnMat.map = makeButtonTexture('FIRE / ACTIVATE', '#0b3842', '#52f2ff');
    } else if (doorPhase === 'firing') {
      fireBtnMat.map = makeButtonTexture('FIRING BEAM...', '#0f4752', '#ffffff');
    } else if (doorPhase === 'enlarged') {
      fireBtnMat.map = makeButtonTexture(`ACTIVE: ${Math.ceil(enlargedTimer)}S`, '#0f3818', '#57f272');
    } else if (doorPhase === 'shrinking') {
      fireBtnMat.map = makeButtonTexture('DOOR SHRINKING', '#3b1512', '#ff6b5c');
    } else if (doorPhase === 'primed') {
      fireBtnMat.map = makeButtonTexture('AIM LASER FIRST', '#2e2712', '#ffd166');
    } else {
      fireBtnMat.map = makeButtonTexture('WAITING FOR ROPE', '#151c20', '#58717a');
    }
    fireBtnMat.needsUpdate = true;
  }

  function updateTagButtonUI() {
    if (tagBtnMat.map) tagBtnMat.map.dispose();
    if (canClaimPending()) {
      const rem = Math.max(0, Math.ceil((pendingRun.expires_at_ms - Date.now()) / 1000));
      tagBtnMat.map = makeButtonTexture(`SET TAG (${rem}S)`, '#2e2712', '#ffd166');
    } else if (myProfile && myProfile.tag) {
      tagBtnMat.map = makeButtonTexture(`PROFILE: ${myProfile.tag}`, '#0f3818', '#57f272');
    } else {
      tagBtnMat.map = makeButtonTexture('TAG LOCKED', '#151c20', '#58717a');
    }
    tagBtnMat.needsUpdate = true;
  }

  function refreshLeaderboardScreen() {
    if (typeof getRoom1Stats === 'function') {
      const s = getRoom1Stats();
      if (s) lastStats = s;
    }
    if (screenMat.map) screenMat.map.dispose();
    screenMat.map = makeLeaderboardTexture();
    screenMat.needsUpdate = true;
    updateFireButtonUI();
    updateTagButtonUI();
  }

  // Initial load so the screen has live data even before entering Room 4
  loadLiveLeaderboard();

  // ---------------------------------------------------------------------------
  // Room 4 East Wall: Tiny Exit Door -> LIVE 3D PORTAL straight to Main Lobby
  // ---------------------------------------------------------------------------
  const lobbyPortalRT = new THREE.WebGLRenderTarget(256, 256);
  const lobbyPortalCam = new THREE.PerspectiveCamera(78, 1.32 / 2.32, 0.1, 45);
  lobbyPortalCam.position.set(LOBBY_D4_X, 1.45, LOBBY_D4_Z - 0.25);
  lobbyPortalCam.lookAt(LOBBY_D4_X, 1.35, LOBBY_D4_Z - 12.0);

  const r4DoorGroup = new THREE.Group();
  r4DoorGroup.position.set(DOOR4_X, 0, DOOR4_Z);
  r4DoorGroup.scale.setScalar(door4Scale);

  const lobbyRecess = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 2.32),
    new THREE.MeshBasicMaterial({ map: lobbyPortalRT.texture, color: 0xffffff })
  );
  lobbyRecess.rotation.y = -Math.PI / 2;
  lobbyRecess.position.set(-0.01, 1.16, 0);
  lobbyRecess.visible = false;

  const dfTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 1.56), steelMat);
  dfTop.position.set(0, 2.4, 0);
  const dfL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.12), steelMat);
  dfL.position.set(0, 1.24, -0.72);
  const dfR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.12), steelMat);
  dfR.position.set(0, 1.24, 0.72);

  const r4DoorPivot = new THREE.Group();
  r4DoorPivot.position.set(-0.06, 1.16, -0.66);
  const r4DoorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.32, 1.32), steelMat);
  r4DoorMesh.position.set(0, 0, 0.66);
  r4DoorMesh.userData = { interact: 'room4ExitDoor', room: 'room4' };
  r4DoorPivot.add(r4DoorMesh);

  const lockLightMat = new THREE.MeshBasicMaterial({ color: 0xd9382c });
  const lockLight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.42), lockLightMat);
  lockLight.position.set(-0.08, 2.6, 0);

  r4DoorGroup.add(lobbyRecess, dfTop, dfL, dfR, r4DoorPivot, lockLight);
  scene.add(r4DoorGroup);
  interactables.push(r4DoorMesh);

  // ---------------------------------------------------------------------------
  // Main Lobby Door 04 -> LIVE 3D PORTAL straight into Room 4 (Sheep Overseer)
  // ---------------------------------------------------------------------------
  const r4PortalRT = new THREE.WebGLRenderTarget(256, 256);
  const r4PortalCam = new THREE.PerspectiveCamera(78, 1.32 / 2.32, 0.1, 30);
  r4PortalCam.position.set(ROOM4_CX + 5.2, 1.5, ROOM4_CZ);
  r4PortalCam.lookAt(ROOM4_CX - 3.0, 1.25, ROOM4_CZ);

  const lobbyD4Group = new THREE.Group();
  lobbyD4Group.position.set(LOBBY_D4_X, 0, LOBBY_D4_Z - 0.03);
  lobbyD4Group.scale.setScalar(door4Scale);

  const r4Recess = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 2.32),
    new THREE.MeshBasicMaterial({ map: r4PortalRT.texture, color: 0xffffff })
  );
  r4Recess.rotation.y = Math.PI;
  r4Recess.position.set(0, 1.16, -0.02);
  r4Recess.visible = false;

  const lfTop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.16, 0.14), steelMat);
  lfTop.position.set(0, 2.4, -0.02);
  const lfL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.48, 0.14), steelMat);
  lfL.position.set(-0.72, 1.24, -0.02);
  const lfR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.48, 0.14), steelMat);
  lfR.position.set(0.72, 1.24, -0.02);

  const lobbyDoorPivot = new THREE.Group();
  lobbyDoorPivot.position.set(-0.66, 1.16, -0.07);
  const lobbyDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.32, 0.08), lobbyDoorWoodMat);
  lobbyDoorMesh.position.set(0.66, 0, 0);
  lobbyDoorMesh.userData = { interact: 'lobbyDoor4', room: 'room4' };
  const lobbyKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xb89b4d, metalness: 0.7, roughness: 0.3 })
  );
  lobbyKnob.position.set(1.12, -0.06, -0.07);
  lobbyKnob.userData = { interact: 'lobbyDoor4', room: 'room4' };
  lobbyDoorPivot.add(lobbyDoorMesh, lobbyKnob);

  const lobbyLight = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.06), lockLightMat);
  lobbyLight.position.set(0, 2.6, -0.05);

  lobbyD4Group.add(r4Recess, lfTop, lfL, lfR, lobbyDoorPivot, lobbyLight);
  scene.add(lobbyD4Group);
  interactables.push(lobbyDoorMesh, lobbyKnob);

  function syncBothDoorsScale(scale, enlarged) {
    door4Scale = scale;
    r4DoorGroup.scale.setScalar(scale);
    lobbyD4Group.scale.setScalar(scale);
    if (!enlarged && lobbyDoorOpen) {
      lobbyDoorOpen = false;
      lobbyDoorTargetAngle = 0;
    }
  }

  return {
    interactables,
    enter(camera) {
      activeCameraRef = camera;
      playerInRoom4 = true;
      expandedProfile = null;
      camera.position.set(ROOM4_CX + 1.8, 1.65, ROOM4_CZ + 2.8);

      const dx = PAD_X - camera.position.x;
      const dz = (PAD_Z - 0.5) - camera.position.z;
      const targetYaw = Math.atan2(-dx, -dz);
      if (typeof onSetLook === 'function') onSetLook(targetYaw, -0.06);

      if (assemblyState === 'idle') {
        assemblyState = 'pick';
        assemblyTimer = 0;
      }
      viewPage = 0;
      if (typeof getRoom1Stats === 'function') {
        const s = getRoom1Stats();
        if (s) lastStats = s;
      }
      submitLiveScore(lastStats.feedCount, lastStats.waitSeconds, !!lastStats.sheepShrank);
      loadLiveLeaderboard();
      messageText = myProfile
        ? `EXPERIMENT COMPLETE — LOGGING TO ${myProfile.tag}...`
        : 'EXPERIMENT COMPLETE — PRESS [SET TAG] TO CLAIM PROFILE!';
      messageTimer = 4.5;
      playConsoleBeep(660);
    },
    isDoorOpenAt(x, z) {
      return doorPhase === 'enlarged' && lobbyDoorOpen &&
        Math.abs(x - LOBBY_D4_X) < 0.75 &&
        Math.abs(z - LOBBY_D4_Z) < 1.2;
    },
    renderPortal(renderer) {
      const prevTarget = renderer.getRenderTarget();

      if (playerInRoom4) {
        birdEyeRecess.visible = false;
        renderer.setRenderTarget(birdEyeRT);
        renderer.clear();
        renderer.render(scene, birdEyeCam);
        birdEyeRecess.visible = true;

        if (doorPhase === 'enlarged' && (r4DoorOpen || Math.abs(r4DoorAngle) > 0.03)) {
          lobbyRecess.visible = false;
          renderer.setRenderTarget(lobbyPortalRT);
          renderer.clear();
          renderer.render(scene, lobbyPortalCam);
          lobbyRecess.visible = true;
        } else {
          lobbyRecess.visible = false;
        }
      } else if (lobbyDoorOpen || Math.abs(lobbyDoorAngle) > 0.03) {
        r4Recess.visible = false;
        renderer.setRenderTarget(r4PortalRT);
        renderer.clear();
        renderer.render(scene, r4PortalCam);
        r4Recess.visible = true;
      } else {
        r4Recess.visible = false;
      }

      renderer.setRenderTarget(prevTarget);
    },
    checkRoomCollision(x, z, radius) {
      const halfW = ROOM4_W / 2 - radius - 0.18;
      const halfD = ROOM4_D / 2 - radius - 0.18;
      if (Math.abs(x - ROOM4_CX) > halfW) return false;
      if (Math.abs(z - ROOM4_CZ) > halfD) return false;
      if (Math.hypot(x - ROOM4_CX, z - ROOM4_CZ) < railR + radius + 0.05) return false;
      if (x < ROOM4_CX - 3.9 && z > ROOM4_CZ - 2.7 && z < ROOM4_CZ + 1.2) return false;
      return true;
    },
    handleTransition(camera) {
      activeCameraRef = camera;

      // Room 4 -> Main Lobby (leaves lobby side already open)
      if (playerInRoom4 && doorPhase === 'enlarged' && r4DoorOpen &&
          camera.position.x > ROOM4_CX + ROOM4_W / 2 - 0.95 &&
          Math.abs(camera.position.z - ROOM4_CZ) < 0.78) {
        playerInRoom4 = false;
        lobbyDoorOpen = true;
        lobbyDoorTargetAngle = Math.PI * 0.68;
        lobbyDoorAngle = lobbyDoorTargetAngle;
        camera.position.x = LOBBY_D4_X;
        camera.position.z = LOBBY_D4_Z - 1.35;
        if (typeof onSetLook === 'function') onSetLook(0, 0);
        if (typeof onExitToLobby === 'function') onExitToLobby();
        return;
      }

      // Main Lobby Door 04 -> straight back into Room 4
      if (camera.position.x < 60 && doorPhase === 'enlarged' && lobbyDoorOpen &&
          Math.abs(camera.position.x - LOBBY_D4_X) < 0.72 &&
          camera.position.z < LOBBY_D4_Z + 0.4 && camera.position.z > LOBBY_D4_Z - 0.95) {
        playerInRoom4 = true;
        r4DoorOpen = true;
        r4DoorTargetAngle = -Math.PI * 0.68;
        r4DoorAngle = r4DoorTargetAngle;
        camera.position.x = ROOM4_CX + 4.2;
        camera.position.z = ROOM4_CZ;
        if (typeof onSetLook === 'function') onSetLook(Math.PI / 2, 0);
      }
    },
    triggerInteract(type) {
      if (type === 'aimEnlarger') {
        if (doorPhase === 'locked') {
          playConsoleBeep(240);
          messageText = 'WAIT FOR THE ROPE TO FINISH RETRACTING.';
          messageTimer = 2.6;
        } else if (doorPhase === 'shrinking') {
          playConsoleBeep(240);
          messageText = 'WAIT FOR DOOR 04 TO FINISH SHRINKING.';
          messageTimer = 2.4;
        } else if (doorPhase === 'primed') {
          doorPhase = 'aimed';
          aimLine.visible = true;
          playConsoleBeep(640);
          refreshLeaderboardScreen();
          messageText = 'ENLARGER AIMED AT DOOR 04 — PRESS [FIRE / ACTIVATE].';
          messageTimer = 3.8;
        } else if (doorPhase === 'aimed') {
          messageText = 'ALREADY AIMED — PRESS [FIRE / ACTIVATE] BELOW SCREEN.';
          messageTimer = 2.4;
        }
      } else if (type === 'fireEnlargerBtn') {
        if (doorPhase === 'aimed') {
          doorPhase = 'firing';
          beamTimer = 0;
          aimLine.visible = false;
          playLaserFire();
          refreshLeaderboardScreen();
          messageText = 'FIRING ENLARGER BEAM...';
          messageTimer = 2.2;
        } else if (doorPhase === 'primed') {
          playConsoleBeep(260);
          messageText = 'AIM THE LASER ENLARGER AT DOOR 04 FIRST.';
          messageTimer = 2.6;
        } else if (doorPhase === 'locked') {
          playConsoleBeep(240);
          messageText = 'WAITING FOR ROPE TO FINISH RETRACTING.';
          messageTimer = 2.6;
        }
      } else if (type === 'setTagBtn') {
        if (!canClaimPending()) {
          playConsoleBeep(240);
          messageText = myProfile
            ? `ALREADY LOGGED TO PROFILE ${myProfile.tag}.`
            : '2-MINUTE CLAIM WINDOW EXPIRED — RUN AUTO-WIPED.';
          messageTimer = 3.0;
          return;
        }
        if (document.exitPointerLock) document.exitPointerLock();
        const input = window.prompt('Claim your permanent profile (3 letters A-Z):', '');
        if (!input) return;
        const clean = input.trim().toUpperCase();
        if (!/^[A-Z]{3}$/.test(clean)) {
          playConsoleBeep(240);
          messageText = 'TAG MUST BE EXACTLY 3 LETTERS (A-Z).';
          messageTimer = 3.0;
          return;
        }
        claimPendingWithTag(clean).then((res) => {
          if (res && res.ok) {
            myProfile = { id: res.id, tag: res.tag, edit_token: res.edit_token };
            myProfileId = res.id;
            localStorage.setItem('threshold_profile', JSON.stringify(myProfile));
            pendingRun = null;
            liveStatusNote = `PROFILE ${res.tag} CLAIMED!`;
            playConsoleBeep(840);
            messageText = `PROFILE ${res.tag} SAVED — FUTURE RUNS LOG HERE!`;
            messageTimer = 3.5;
            loadLiveLeaderboard();
          } else {
            playConsoleBeep(240);
            const reason = res && res.error === 'TAG_TAKEN'
              ? `TAG "${clean}" ALREADY TAKEN — PICK ANOTHER.`
              : (res && res.error === 'EXPIRED'
                ? 'CLAIM WINDOW EXPIRED — RUN AUTO-WIPED.'
                : 'TAG REJECTED (BLOCKED OR INVALID).');
            messageText = reason;
            messageTimer = 3.4;
          }
        });
      } else if (type === 'resultsScreen') {
        // If viewing an expanded profile, clicking returns to standings
        if (expandedProfile) {
          expandedProfile = null;
          profileHistory = [];
          refreshLeaderboardScreen();
          playConsoleBeep(520);
          return;
        }

        // Raycast center crosshair against screenMesh to see which row was clicked
        if (activeCameraRef && currentSlice.length > 0) {
          screenRaycaster.setFromCamera(centerNDC, activeCameraRef);
          const hits = screenRaycaster.intersectObject(screenMesh, false);
          if (hits.length > 0 && hits[0].uv) {
            const cy = (1 - hits[0].uv.y) * 384;
            const rowIdx = Math.floor((cy - 148) / 26);
            if (cy >= 148 && rowIdx >= 0 && rowIdx < currentSlice.length) {
              playConsoleBeep(720);
              openProfileHistory(currentSlice[rowIdx]);
              return;
            }
          }
        }

        // Otherwise cycle page & refresh
        viewPage = (viewPage + 1) % 3;
        refreshLeaderboardScreen();
        loadLiveLeaderboard();
        playConsoleBeep(580);
      } else if (type === 'room4ExitDoor' || type === 'lobbyDoor4') {
        if (doorPhase !== 'enlarged') {
          playCreak(true);
          playConsoleBeep(260);
          messageText = type === 'lobbyDoor4'
            ? 'TOO SMALL TO ENTER — ENLARGE FROM ROOM 04.'
            : (doorPhase === 'locked'
              ? 'DOOR 04 TOO SMALL — WAIT FOR ROPE TO RETRACT.'
              : 'TOO SMALL! AIM ENLARGER & PRESS [FIRE / ACTIVATE].');
          messageTimer = 3.2;
          return;
        }
        const nextOpen = !(r4DoorOpen || lobbyDoorOpen);
        r4DoorOpen = nextOpen;
        lobbyDoorOpen = nextOpen;
        r4DoorTargetAngle = nextOpen ? -Math.PI * 0.68 : 0;
        lobbyDoorTargetAngle = nextOpen ? Math.PI * 0.68 : 0;
        playCreak(!nextOpen);
        if (nextOpen && type === 'room4ExitDoor') {
          messageText = 'STEP BACK INTO THE MAIN LOBBY BEFORE IT SHRINKS!';
          messageTimer = 3.2;
        }
      }
    },
    getPrompt(target) {
      if (messageTimer > 0) return messageText;
      if (target === 'aimEnlarger') {
        if (doorPhase === 'primed') return 'CLICK/TAP TO AIM LASER AT DOOR 04';
        if (doorPhase === 'locked') return 'ENLARGER CHARGING...';
        if (doorPhase === 'shrinking') return 'RESETTING ENLARGER...';
        return 'ENLARGER AIMED AT DOOR 04';
      }
      if (target === 'fireEnlargerBtn') {
        if (doorPhase === 'aimed') return 'CLICK/TAP TO FIRE ENLARGER BEAM';
        if (doorPhase === 'primed') return 'AIM LASER AT DOOR 04 FIRST';
        return 'ENLARGER STANDBY';
      }
      if (target === 'setTagBtn') {
        if (canClaimPending()) return 'CLICK/TAP TO CLAIM 3-LETTER PROFILE';
        if (myProfile && myProfile.tag) return `LOGGED AS ${myProfile.tag}`;
        return 'TAG CLAIM WINDOW LOCKED';
      }
      if (target === 'resultsScreen') {
        return expandedProfile
          ? 'CLICK/TAP TO RETURN TO STANDINGS'
          : 'CLICK A ROW FOR HISTORY / HEADER TO CYCLE';
      }
      if (target === 'room4ExitDoor') {
        return doorPhase === 'enlarged'
          ? (r4DoorOpen ? 'EXIT TO MAIN LOBBY' : 'CLICK/TAP TO OPEN DOOR 04')
          : 'DOOR 04 — TOO SMALL';
      }
      if (target === 'lobbyDoor4') {
        return doorPhase === 'enlarged'
          ? (lobbyDoorOpen ? 'ENTER ROOM 04' : 'CLICK/TAP TO OPEN DOOR 04')
          : 'DOOR 04 — TOO SMALL';
      }
      return '';
    },
    update(dt, tSec) {
      if (messageTimer > 0) messageTimer -= dt;

      // Update countdown on the SET TAG button once per second while pending window is open
      const tagSec = canClaimPending() ? Math.ceil((pendingRun.expires_at_ms - Date.now()) / 1000) : 0;
      if (tagSec !== lastTagSecShown) {
        lastTagSecShown = tagSec;
        if (pendingRun && tagSec === 0) {
          pendingRun = null;
          liveStatusNote = 'UNCLAIMED RUN AUTO-WIPED';
          refreshLeaderboardScreen();
        } else {
          updateTagButtonUI();
        }
      }

      if (typeof getRoom1Stats === 'function') {
        const s = getRoom1Stats();
        if (s) {
          const isVis = !!s.ropeVisible;
          if (isVis) ropeWasVisible = true;
          if (doorPhase === 'locked' && ((ropeWasVisible && !isVis) || (playerInRoom4 && !isVis && s.phase === 'alive'))) {
            doorPhase = 'primed';
            refreshLeaderboardScreen();
            playConsoleBeep(720);
            messageText = 'ENLARGER PRIMED — AIM IT AT DOOR 04!';
            messageTimer = 4.2;
          }
          winchCable.visible = isVis;
          if (winchCable.visible) {
            winchDrum.rotation.x = tSec * 0.2;
            const rise = Math.max(0, s.ropeY - 2.7);
            winchCable.position.y = 1.65 + rise * 0.85;
          }
        }
      }

      if (doorPhase === 'firing') {
        beamTimer += dt;
        const p = Math.min(1, beamTimer / BEAM_DURATION);
        doorBeamMat.opacity = 0.42 + Math.sin(tSec * 36) * 0.14;
        const s = 0.22 + p * 0.78;
        syncBothDoorsScale(s, false);
        lockLightMat.color.lerpColors(new THREE.Color(0xd9382c), new THREE.Color(0x38d94d), p);
        if (p >= 1) {
          doorBeamMat.opacity = 0;
          doorPhase = 'enlarged';
          enlargedTimer = ENLARGED_DURATION;
          syncBothDoorsScale(1.0, true);
          playConsoleBeep(840);
          refreshLeaderboardScreen();
          messageText = 'DOOR 04 UNLOCKED! EXIT TO MAIN LOBBY!';
          messageTimer = 4.0;
        }
      } else if (doorPhase === 'enlarged') {
        enlargedTimer -= dt;
        const sec = Math.ceil(enlargedTimer);
        if (sec !== lastSecShown) {
          lastSecShown = sec;
          refreshLeaderboardScreen();
        }
        if (enlargedTimer <= 0) {
          doorPhase = 'shrinking';
          shrinkTimer = 0;
          r4DoorOpen = false;
          r4DoorTargetAngle = 0;
          lobbyDoorOpen = false;
          lobbyDoorTargetAngle = 0;
          lockLightMat.color.setHex(0xd9382c);
          syncBothDoorsScale(1.0, false);
          playShrinkDoorSfx();
          refreshLeaderboardScreen();
          messageText = 'TIME UP — DOOR 04 LOCKED & SHRINKING...';
          messageTimer = 3.0;
        }
      } else if (doorPhase === 'shrinking') {
        shrinkTimer += dt;
        const p = Math.min(1, shrinkTimer / SHRINK_DURATION);
        const s = 1.0 - p * 0.78;
        syncBothDoorsScale(s, false);
        if (p >= 1) {
          doorPhase = 'primed';
          syncBothDoorsScale(0.22, false);
          refreshLeaderboardScreen();
          playCreak(true);
          messageText = 'DOOR 04 SHRANK — RE-AIM ENLARGER TO TRY AGAIN.';
          messageTimer = 3.5;
        }
      }

      r4DoorAngle += (r4DoorTargetAngle - r4DoorAngle) * Math.min(1, dt * 7);
      r4DoorPivot.rotation.y = r4DoorAngle;
      lobbyDoorAngle += (lobbyDoorTargetAngle - lobbyDoorAngle) * Math.min(1, dt * 7);
      lobbyDoorPivot.rotation.y = lobbyDoorAngle;

      for (let i = 0; i < cageSheep.length; i++) {
        const s = cageSheep[i];
        if (!s.mesh.visible) continue;
        s.mesh.rotation.y = Math.PI / 2 + Math.sin(tSec * 1.1 + s.phase) * 0.18;
      }
      waitingSheep1.rotation.y = Math.PI + Math.sin(tSec * 0.6) * 0.1;

      if (playerInRoom4 && activeCameraRef) {
        sheepBleatCooldown -= dt;
        const d1 = Math.hypot(activeCameraRef.position.x - waitingSheep1.position.x, activeCameraRef.position.z - waitingSheep1.position.z);
        const d2 = assemblyState === 'done'
          ? Math.hypot(activeCameraRef.position.x - activeSpecimen.position.x, activeCameraRef.position.z - activeSpecimen.position.z)
          : 999;
        if ((d1 < 3.8 || d2 < 3.8) && sheepBleatCooldown <= 0) {
          playSheepBleat();
          sheepBleatCooldown = 2.4 + Math.random() * 2.2;
        }
      }

      // One-shot tiny lamb assembly
      if (assemblyState !== 'idle' && assemblyState !== 'done') {
        assemblyTimer += dt;
        if (assemblyState === 'pick') {
          const p = Math.min(1, assemblyTimer / 1.8);
          armPivot.rotation.y = p * 0.55;
          if (p >= 1) {
            cageSheep[PICK_INDEX].mesh.visible = false;
            if (rackLabelMat.map) rackLabelMat.map.dispose();
            rackLabelMat.map = makeScreenTexture('STOCK: MINI', '8 / 9 STAGED', '1 DISPATCHED', '#ffd166');
            rackLabelMat.needsUpdate = true;
            assemblyState = 'carry';
            assemblyTimer = 0;
          }
        } else if (assemblyState === 'carry') {
          const p = Math.min(1, assemblyTimer / 2.0);
          armPivot.rotation.y = 0.55 + p * (Math.PI - 0.55);
          activeSpecimen.visible = true;
          activeSpecimen.scale.setScalar(0.2);
          const a = armPivot.rotation.y;
          activeSpecimen.position.set(
            armPivot.position.x - Math.sin(a) * 1.7,
            0.95 - p * 0.72,
            armPivot.position.z - Math.cos(a) * 1.7
          );
          if (p >= 1) {
            assemblyState = 'enlarge';
            assemblyTimer = 0;
            playEnlargeHum();
          }
        } else if (assemblyState === 'enlarge') {
          const p = Math.min(1, assemblyTimer / 2.4);
          armPivot.rotation.y = Math.PI;
          activeSpecimen.position.set(PAD_X, 0.19, PAD_Z);
          activeSpecimen.rotation.y = tSec * 1.2;
          activeSpecimen.scale.setScalar(0.2 + p * 0.52);
          laserBeamMat.opacity = 0.35 + Math.sin(tSec * 28) * 0.12;
          if (p >= 1) {
            laserBeamMat.opacity = 0;
            assemblyState = 'slide';
            assemblyTimer = 0;
          }
        } else if (assemblyState === 'slide') {
          const p = Math.min(1, assemblyTimer / 1.8);
          activeSpecimen.scale.setScalar(0.72);
          activeSpecimen.rotation.y = Math.PI;
          activeSpecimen.position.set(
            PAD_X + p * (ROOM4_CX - 1.65 - PAD_X),
            0.19 * (1 - p),
            PAD_Z + p * (WAIT_Z - PAD_Z)
          );
          if (p >= 1) {
            assemblyState = 'done';
            activeSpecimen.position.set(ROOM4_CX - 1.65, 0, WAIT_Z);
            armPivot.rotation.y = 0;
          }
        }
      } else if (assemblyState === 'done') {
        activeSpecimen.rotation.y = Math.PI + Math.cos(tSec * 0.5) * 0.1;
      }
    }
  };
};
