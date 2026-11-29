// Everything the eye sees: the dusk pier, two vector-drawn fighters driven by
// their state machine, the HUD, hit sparks and the round banners. The canvas
// paints a fixed 1280x720 logical arena, scaled to the window.

import { FIELD, MAX_HP, PALETTE, STEP } from './config.js';
import { STATE_ATTACK, STATE_BLOCK, STATE_HIT, STATE_IDLE, STATE_JUMP, STATE_KO, STATE_WALK, STATE_WIN, attackData, attackPhase } from './fighter.js';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const ghostHp = [MAX_HP, MAX_HP];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
  }
  resize();
  window.addEventListener('resize', resize);

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(canvas.clientWidth / FIELD.width, canvas.clientHeight / FIELD.height) * dpr;
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  function line(x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function circle(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  function drawSky(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, 460);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, 470);
    // Low sun with a warm halo.
    const glow = ctx.createRadialGradient(640, 400, 10, 640, 400, 210);
    glow.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 217, 122, 0.55)');
    glow.addColorStop(1, 'rgba(255, 217, 122, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(380, 140, 520, 520);
    circle(640, 400, 58, PALETTE.sunCore);
    circle(640, 400, 44, PALETTE.sun);
    // Mountain ridges.
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, 470);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.lineTo(x, 470 - 60 - 70 * Math.abs(Math.sin(x * 0.006 + 1.7)));
    }
    ctx.lineTo(FIELD.width, 470);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, 470);
    for (let x = 0; x <= FIELD.width; x += 64) {
      ctx.lineTo(x, 470 - 26 - 44 * Math.abs(Math.sin(x * 0.009 + 0.4)));
    }
    ctx.lineTo(FIELD.width, 470);
    ctx.closePath();
    ctx.fill();
    // The sea, with slow shimmer lines.
    const sea = ctx.createLinearGradient(0, 470, 0, FIELD.groundY + 40);
    sea.addColorStop(0, PALETTE.seaLight);
    sea.addColorStop(1, PALETTE.sea);
    ctx.fillStyle = sea;
    ctx.fillRect(0, 470, FIELD.width, FIELD.groundY + 40 - 470);
    ctx.strokeStyle = 'rgba(255, 217, 122, 0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const y = 486 + i * 16;
      const wobble = Math.sin(t * 0.9 + i * 1.3) * 8;
      ctx.beginPath();
      ctx.moveTo(560 + wobble, y);
      ctx.lineTo(720 + wobble, y);
      ctx.stroke();
    }
    void t;
  }

  function drawPier(t) {
    // Wooden pier deck the fighters stand on.
    ctx.fillStyle = PALETTE.pier;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.pierTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    ctx.strokeStyle = PALETTE.pierEdge;
    ctx.lineWidth = 2;
    for (let x = 40; x < FIELD.width; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY + 10);
      ctx.lineTo(x - 14, FIELD.height);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY + 42);
    ctx.lineTo(FIELD.width, FIELD.groundY + 42);
    ctx.stroke();
    // Two torches at the deck's ends, flames flickering.
    for (const tx of [70, FIELD.width - 70]) {
      line(tx, FIELD.groundY - 78, tx, FIELD.groundY, 7, '#4a3220');
      circle(tx, FIELD.groundY - 82, 9, '#2c1c10');
      const flick = Math.sin(t * 9 + tx) * 3;
      ctx.fillStyle = '#ff7a2f';
      ctx.beginPath();
      ctx.moveTo(tx - 9, FIELD.groundY - 84);
      ctx.quadraticCurveTo(tx + flick, FIELD.groundY - 118, tx + 8, FIELD.groundY - 84);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath();
      ctx.moveTo(tx - 5, FIELD.groundY - 84);
      ctx.quadraticCurveTo(tx - flick, FIELD.groundY - 104, tx + 4, FIELD.groundY - 84);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawEmbers(world) {
    for (const ember of world.embers) {
      const alpha = 0.35 + 0.4 * Math.abs(Math.sin(world.phaseT * 1.4 + ember.phase));
      ctx.fillStyle = `rgba(255, ${150 + Math.floor(60 * alpha)}, 47, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ember.x, ember.y, ember.size, 0, TAU);
      ctx.fill();
    }
  }

  function drawShadow(fighter) {
    const squash = fighter.y === 0 ? 1 : Math.max(0.4, 1 - Math.abs(fighter.y) / 320);
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(fighter.x, FIELD.groundY + 8, 46 * squash, 9 * squash, 0, 0, TAU);
    ctx.fill();
  }

  /**
   * Draw one fighter. The pose is computed from the state machine: idle bob,
   * walk cycle, jump tuck, punch/kick extension by swing phase, block guard,
   * hit recoil, KO on the ground, win salute.
   */
  function drawFighter(fighter, t) {
    const c = fighter.def.colors;
    const fx = fighter.x;
    const feetY = FIELD.groundY - fighter.y;
    const dir = fighter.facing;
    const bob = fighter.state === STATE_IDLE ? Math.sin(t * 3 + fighter.x) * 2 : 0;
    const hipY = feetY - 78 + bob;
    const shoulderY = hipY - 52;
    const headY = shoulderY - 24;

    ctx.save();
    ctx.translate(fx, 0);
    ctx.scale(dir, 1);

    if (fighter.state === STATE_KO) {
      // Lying on the deck, on their back, one arm across the chest.
      ctx.translate(0, FIELD.groundY);
      ctx.rotate(dir * 0.06);
      line(-58, -8, -18, -8, 15, c.giDark);
      line(-18, -8, 8, -12, 15, c.gi);
      line(8, -12, 40, -16, 14, c.skin);
      circle(52, -20, 15, c.skin);
      line(38, -28, 66, -32, 4, c.band);
      line(-58, -8, -72, 4, 11, c.giDark);
      line(8, -12, 22, 6, 11, c.gi);
      ctx.restore();
      return;
    }

    let lean = 0;
    let crouch = 0;
    let frontArm = { angle: -0.5, extend: 0 };
    let backArm = { angle: 0.6, extend: 0 };
    let frontLeg = { angle: 0.25, bend: 0.3 };
    let backLeg = { angle: -0.3, bend: 0.4 };
    let guard = true;

    if (fighter.state === STATE_WALK) {
      const s = Math.sin(fighter.walkPhase);
      frontLeg = { angle: 0.25 + s * 0.45, bend: 0.3 + Math.max(0, -s) * 0.5 };
      backLeg = { angle: -0.3 - s * 0.45, bend: 0.4 + Math.max(0, s) * 0.5 };
      frontArm = { angle: -0.5 - s * 0.25, extend: 0 };
      backArm = { angle: 0.6 + s * 0.25, extend: 0 };
      lean = 0.08;
    } else if (fighter.state === STATE_JUMP) {
      frontLeg = { angle: 0.7, bend: 1.1 };
      backLeg = { angle: -0.5, bend: 1.3 };
      frontArm = { angle: -1.4, extend: 0 };
      backArm = { angle: -1.1, extend: 0 };
      lean = -0.06;
    } else if (fighter.state === STATE_ATTACK && fighter.attackKind) {
      const phase = attackPhase(fighter);
      const data = attackData(fighter, fighter.attackKind);
      const frame = Math.floor(fighter.attackT / STEP);
      const ext = phase === 'startup'
        ? 0.25 + 0.75 * (frame / Math.max(1, data.startup))
        : phase === 'active'
          ? 1
          : Math.max(0, 1 - (frame - data.startup - data.active) / Math.max(1, data.recovery));
      if (fighter.attackKind === 'light') {
        frontArm = { angle: -1.35, extend: ext };
        backArm = { angle: 0.9, extend: 0 };
        lean = 0.16 * ext;
      } else {
        frontLeg = { angle: -1.15, bend: 0.12 + (1 - ext) * 0.5 };
        backLeg = { angle: 0.35, bend: 0.9 };
        frontArm = { angle: -0.9, extend: 0 };
        backArm = { angle: 1.2, extend: 0 };
        lean = 0.22 * ext;
      }
    } else if (fighter.state === STATE_BLOCK) {
      crouch = 8;
      frontArm = { angle: -1.1, extend: 0.25 };
      backArm = { angle: -0.9, extend: 0.25 };
      frontLeg = { angle: 0.45, bend: 0.7 };
      backLeg = { angle: -0.45, bend: 0.8 };
      lean = -0.05;
    } else if (fighter.state === STATE_HIT) {
      lean = -0.28;
      frontArm = { angle: -1.8, extend: 0 };
      backArm = { angle: -1.4, extend: 0 };
      frontLeg = { angle: 0.1, bend: 0.2 };
      backLeg = { angle: -0.5, bend: 0.5 };
    } else if (fighter.state === STATE_WIN) {
      frontArm = { angle: -2.6, extend: 0 };
      backArm = { angle: 0.4, extend: 0 };
      lean = -0.08;
    }

    const hip = { x: 0, y: hipY + crouch };
    const shoulder = { x: lean * 40, y: shoulderY + crouch };
    const head = { x: lean * 52, y: headY + crouch };

    // Back leg, then back arm (darker), then torso, head, front leg, front arm.
    drawLeg(backLeg, hip, c.giDark, false);
    drawArm(backArm, shoulder, c.giDark, false);
    line(hip.x, hip.y, shoulder.x, shoulder.y, 26, c.gi);
    line(hip.x - 2, hip.y + 2, hip.x + 14, hip.y + 2, 8, c.belt);
    // Chest emblem: a flame for Raka, a wave for Nara.
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(shoulder.x + 2, shoulder.y + 12, 5, 0, TAU);
    ctx.fill();
    drawLeg(frontLeg, hip, c.gi, true);
    drawArm(frontArm, shoulder, c.skin, true);
    // Head with hair and headband; the band's ties flutter behind.
    circle(head.x, head.y, 15, c.skin);
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.arc(head.x, head.y - 3, 15, Math.PI, TAU);
    ctx.fill();
    line(head.x - 14, head.y - 8, head.x + 14, head.y - 8, 5, c.band);
    const flutter = Math.sin(t * 6 + fighter.x) * 4;
    line(head.x - 14, head.y - 8, head.x - 30, head.y - 2 + flutter, 3, c.band);
    // Eye, always looking toward the opponent.
    circle(head.x + 7, head.y - 1, 2, '#1c1210');
    ctx.restore();

    function drawLeg(leg, hipPoint, color, front) {
      const thighLen = 40;
      const shinLen = 38;
      const kneeX = hipPoint.x + Math.sin(leg.angle) * thighLen;
      const kneeY = hipPoint.y + Math.cos(leg.angle) * thighLen;
      const footAngle = leg.angle - leg.bend;
      const footX = kneeX + Math.sin(footAngle) * shinLen;
      const footY = Math.min(kneeY + Math.cos(footAngle) * shinLen, feetY);
      line(hipPoint.x, hipPoint.y, kneeX, kneeY, front ? 13 : 11, color);
      line(kneeX, kneeY, footX, footY, front ? 11 : 9, color);
      line(footX, footY, footX + 12, footY, 6, '#241812');
    }

    function drawArm(arm, shoulderPoint, color, front) {
      const upperLen = 30;
      const foreLen = 26 + arm.extend * 26;
      const elbowX = shoulderPoint.x + Math.sin(arm.angle) * upperLen;
      const elbowY = shoulderPoint.y + Math.cos(arm.angle) * upperLen;
      const handAngle = arm.angle - 0.25 - arm.extend * 0.1;
      const handX = elbowX + Math.sin(handAngle) * foreLen;
      const handY = elbowY + Math.cos(handAngle) * foreLen;
      line(shoulderPoint.x, shoulderPoint.y, elbowX, elbowY, front ? 11 : 9, color);
      line(elbowX, elbowY, handX, handY, front ? 9 : 8, front ? c.skin : color);
      circle(handX, handY, 5, front ? c.skin : color);
      if (fighter.state === STATE_ATTACK && fighter.attackKind === 'light' && front) {
        // The striking fist carries a small ember glow.
        ctx.fillStyle = 'rgba(255, 122, 47, 0.5)';
        ctx.beginPath();
        ctx.arc(handX, handY, 10 + arm.extend * 4, 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawSparks(world) {
    for (const spark of world.sparks) {
      const left = 1 - spark.t / spark.life;
      ctx.globalAlpha = left;
      ctx.fillStyle = spark.color;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, spark.size * left + 1, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const puff of world.dust) {
      const left = 1 - puff.t / puff.life;
      ctx.globalAlpha = left * 0.5;
      ctx.fillStyle = '#d8c3a5';
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function healthBar(x, y, width, hp, ghost, alignRight) {
    ctx.fillStyle = PALETTE.hudBack;
    ctx.fillRect(x - 3, y - 3, width + 6, 26);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 3, width + 6, 26);
    ctx.fillStyle = PALETTE.hpEmpty;
    ctx.fillRect(x, y, width, 20);
    const ghostW = (ghost / MAX_HP) * width;
    const hpW = (hp / MAX_HP) * width;
    ctx.fillStyle = PALETTE.hpGhost;
    if (alignRight) ctx.fillRect(x + width - ghostW, y, ghostW, 20);
    else ctx.fillRect(x, y, ghostW, 20);
    const color = hp > 50 ? PALETTE.hpFull : hp > 25 ? PALETTE.hpMid : PALETTE.hpLow;
    ctx.fillStyle = color;
    if (alignRight) ctx.fillRect(x + width - hpW, y, hpW, 20);
    else ctx.fillRect(x, y, hpW, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x, y, width, 6);
  }

  function drawHud(world) {
    const [a, b] = world.fighters;
    for (let i = 0; i < 2; i += 1) {
      const fighter = world.fighters[i];
      const target = fighter.hp;
      ghostHp[i] += (target - ghostHp[i]) * 0.06;
      if (Math.abs(ghostHp[i] - target) < 0.3) ghostHp[i] = target;
    }
    ctx.textBaseline = 'alphabetic';
    // Names and round pips.
    ctx.font = `700 26px ${'system-ui, sans-serif'}`;
    ctx.fillStyle = a.def.colors.accent;
    ctx.textAlign = 'left';
    ctx.fillText(`${a.def.name} — ${a.def.title}`, 40, 44);
    ctx.fillStyle = b.def.colors.accent;
    ctx.textAlign = 'right';
    ctx.fillText(`${b.def.name} — ${b.def.title}`, FIELD.width - 40, 44);
    for (let i = 0; i < 2; i += 1) {
      for (let p = 0; p < 2; p += 1) {
        const won = world.fighters[i].roundsWon > p;
        const px = i === 0 ? 44 + p * 26 : FIELD.width - 44 - p * 26;
        circle(px, 62, 8, won ? '#ffd23d' : 'rgba(255,255,255,0.25)');
        ctx.strokeStyle = PALETTE.hudBorder;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, 62, 8, 0, TAU);
        ctx.stroke();
      }
    }
    // Health bars.
    healthBar(40, 78, 480, a.hp, ghostHp[0], false);
    healthBar(FIELD.width - 520, 78, 480, b.hp, ghostHp[1], true);
    // Timer.
    circle(FIELD.width / 2, 92, 34, PALETTE.hudBack);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, 92, 34, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = world.timer <= 10 ? PALETTE.ko : PALETTE.text;
    ctx.font = `800 30px ${'system-ui, sans-serif'}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(world.timer)), FIELD.width / 2, 103);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${'system-ui, sans-serif'}`;
    ctx.fillText(`ROUND ${world.round}`, FIELD.width / 2, 142);
  }

  function banner(text, sub, color, scale) {
    ctx.save();
    ctx.translate(FIELD.width / 2, 300);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.font = `900 84px ${'"Arial Black", sans-serif'}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20, 8, 8, 0.85)';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    if (sub) {
      ctx.font = `700 26px ${'system-ui, sans-serif'}`;
      ctx.lineWidth = 6;
      ctx.strokeText(sub, 0, 52);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(sub, 0, 52);
    }
    ctx.restore();
  }

  function drawBanners(world, screen) {
    if (screen === 'paused') {
      banner('PAUSED', 'Press P to keep fighting', PALETTE.text, 0.7);
      return;
    }
    if (screen === 'intro') {
      banner(`ROUND ${world.round}`, 'Press ENTER to fight', PALETTE.text, 0.7);
    } else if (screen === 'fightStart') {
      banner('FIGHT!', null, PALETTE.sun, 1);
    } else if (screen === 'ko') {
      banner('K.O.!', world.roundWinner === 0 ? 'RAKA takes the round' : 'NARA takes the round', PALETTE.ko, 1);
    } else if (screen === 'timeUp') {
      banner('TIME UP', world.roundWinner === 0 ? 'RAKA takes the round' : 'NARA takes the round', PALETTE.text, 0.8);
    } else if (screen === 'matchEnd') {
      const winner = world.fighters[world.matchWinner];
      banner(`${winner.def.name} WINS`, 'the match — press ENTER to play again', winner.def.colors.accent, 0.85);
    }
    if (screen === 'intro' || screen === 'fightStart') {
      ctx.font = `600 15px ${'system-ui, sans-serif'}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('P1  A/D move · W jump · S block · F light · G heavy        P2  ←/→ move · ↑ jump · ↓ block · , light · . heavy        R restart round', FIELD.width / 2, FIELD.height - 18);
    }
  }

  function draw(world, screen) {
    const t = world.phaseT + performance.now() / 1000;
    fit();
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.save();
    if (world.shake > 0) {
      const s = world.shake;
      ctx.translate(Math.sin(t * 91) * s, Math.cos(t * 113) * s * 0.7);
    }
    drawSky(t);
    drawPier(t);
    drawEmbers(world);
    for (const fighter of world.fighters) drawShadow(fighter);
    // The further fighter paints first so the nearer one overlaps.
    const order = [...world.fighters].sort((p, q) => p.y - q.y);
    for (const fighter of order) drawFighter(fighter, t);
    drawSparks(world);
    ctx.restore();
    drawHud(world);
    drawBanners(world, screen);
  }

  return { draw, resize };
}
