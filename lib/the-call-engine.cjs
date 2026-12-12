// Exact browser simulation from engine.js, exported for server-side replay.
module.exports = (() => {
  "use strict";
  const R = 1.45; // ball radius, inches
  const G = 32.174 * 12;
  const hitters = [
    ['Julian Vega', 72, 19], ['Eli Foster', 75, 24], ['Nico Cruz', 73, 35],
    ['Marcus Ward', 77, 44], ['Diego Lunares', 71, 28], ['Cameron Park', 74, 32],
    ['Drew Torres', 70, 17], ['Alex Hayes', 76, 48], ['Mateo Wells', 73, 10]
  ].map(([name,height,number]) => Object.freeze({name,height,number}));
  // Estimates from a Baseball Savant Statcast sample, 1–5 July 2025, MLB RHP.
  // Locations against RHB projected another 8.5" to the 2026 mid-plate plane.
  // Horizontal break >0 is to the umpire's right. IVB excludes gravity.
  // Speeds, release and dispersion tuned to one simulated starter.
  const arsenal = [
    // type, mph, rpm, horizontal break, IVB, typical x/z, 2-strike chase x/z
    ['4-Seam Fastball',95.6,2350,-8.4,16.7, 2,32.3, 2.4,36.2],
    ['Sinker',94.1,2200,-16.2,7.7, -1.7,28, -2.3,26.2],
    ['Slider',87.2,2460,5.2,2.4, 4.5,24.5, 7.4,21.5],
    ['Changeup',86.4,1810,-15.8,4.1, -0.1,22.4, -2.5,19.1],
    ['Curveball',80.6,2670,9.1,-11, 3.7,24.3, 3.1,22.2]
  ];
  function generator(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let x = Math.imul(s ^ (s >>> 15), s | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function zoneFor(height) {
    return {left:-8.5, right:8.5, bottom:height * 0.27, top:height * 0.535};
  }
  // Signed distance from the baseball edge to the closest point in a rectangle.
  // Includes corner grazes while rejecting a miss just beyond a rounded corner.
  function margin(x,z,zone) {
    const dx = Math.max(zone.left - x, x - zone.right);
    const dz = Math.max(zone.bottom - z, z - zone.top);
    const d = Math.hypot(Math.max(0,dx),Math.max(0,dz)) + Math.min(0,Math.max(dx,dz));
    const m = R - d;
    return Math.abs(m) < 1e-9 ? 0 : m;
  }
  // Constant-acceleration fit, matching Statcast's nine-parameter convention.
  // Solve for travel time while keeping total speed at release consistent with
  // the velocity components required to hit this location with this movement.
  function trajectory(release,x,z,mph,breakX,ivb,drag) {
    const speed = mph * 17.6;
    const dx = x - release.x - breakX;
    const dy = release.depth / (1 - drag / 2);
    let seconds = dy / speed;
    for (let k=0; k<4; k++) {
      const dz = z - release.z - ivb + G * seconds * seconds / 2;
      seconds = Math.hypot(dx,dy,dz) / speed;
    }
    const breakZ = ivb - G * seconds * seconds / 2;
    const position = t => ({
      x: release.x * (1-t) + x*t + breakX*t*(t-1),
      z: release.z * (1-t) + z*t + breakZ*t*(t-1),
      depth: release.depth*(1-t) - dy*drag*t*(1-t)/2
    });
    return {flightMs:seconds*1000, breakX, breakZ, position};
  }
  class PlateEngine {
    static radius = R;
    static zoneFor = zoneFor;
    static margin = margin;
    static strikeValue(ms) {
      return Math.max(50, Math.min(250, Math.round(250 - 200*ms/2000)));
    }
    constructor(seed = Math.random() * 4294967296) {
      this.seed = seed >>> 0;
      this.random = generator(this.seed);
      this.current = null;
      this.walkStreak = 0;
      this.state = {
        balls:0, strikes:0, outs:0, runs:0, points:0, bases:[false,false,false],
        batterIndex:0, batter:hitters[0], remaining:{SF:2,LAD:2}, history:[], done:false
      };
    }
    nextPitch() {
      const {balls,strikes,batter,history,done} = this.state;
      if (done) return null;
      if (this.current) return this.current;
      const rand = this.random;
      const normal = () => Math.sqrt(-2 * Math.log(1-rand())) * Math.cos(2*Math.PI*rand());
      const jitter = sd => Math.min(2.5,Math.max(-2.5,normal()))*sd;
      const chase = strikes === 2 && balls < 2;
      const behind = balls > strikes && balls >= 2;
      const opening = history.length === 0;
      const weights = chase ? [30,9,34,12,15] : behind ? [51,24,15,6,4] : [39,18,23,10,10];
      let choice = rand()*100, i = 0;
      while (i<weights.length-1 && (choice -= weights[i]) >= 0) i++;
      if (opening) i = rand() < 0.8 ? 0 : 1;
      const [type,speed,spin,h,v,baseX,baseZ,chaseX,chaseZ] = arsenal[i];
      const mph = Math.round((speed+jitter(i < 2 ? 1.22 : 1.44))*10)/10;
      const rpm = Math.round(spin+jitter(112));
      const release = {
        x: -23.4 + jitter(1.25),
        z: 71.4 + jitter(1.26),
        depth: 60.5*12 - 8.5 - (6.44+jitter(0.14))*12
      };
      const zone = zoneFor(batter.height);
      const mid = (zone.top + zone.bottom) / 2;
      // When behind, the pitcher attacks the zone. With two strikes he can
      // instead try to induce a chase high on a heater or low on a breaker.
      const attack = behind ? (balls===3 && strikes<2 ? 0.68 : 0.79) : 1;
      const targetX = (chase ? chaseX : baseX)*attack;
      const targetZ = mid + ((chase ? chaseZ : baseZ)-29.4)*attack;
      let x,z,edge;
      do {
        x = targetX + normal()*7.7*attack;
        z = targetZ + normal()*8.35*attack;
        edge = margin(x,z,zone);
        // Keep the demo inside the playable camera area. Start with a
        // readable first pitch, before introducing borderline decisions.
      } while (Math.abs(x)>20 || z<9 || z>51 || (opening && Math.abs(edge)<2.2));
      const path = trajectory(release,x,z,mph,h+jitter(1.7),v+jitter(1.55),
                              (i===4 ? 0.095 : 0.089)+jitter(0.004));
      this.current = {id:history.length+1,type,mph,rpm,release,x,z,zone,
                      strike:edge>=0,margin:edge,batter,...path};
      return this.current;
    }
    call(calledStrike, elapsedMs = 2000) {
      if (!this.current || this.state.done) return null;
      const s = this.state;
      const p = this.current;
      this.current = null;
      calledStrike = Boolean(calledStrike);
      const correct = calledStrike === p.strike;
      // Score the umpire's original ruling. ABS changes the count only.
      const late = calledStrike && elapsedMs >= 1500 && elapsedMs < 2000;
      const value = calledStrike ? PlateEngine.strikeValue(elapsedMs) : 50;
      const points = correct ? value : -value;
      s.points += points;
      const team = calledStrike ? 'LAD' : 'SF';
      let challenge = null;
      if (s.remaining[team]) {
        // Players estimate location. A decisive count makes them more willing
        // to spend a challenge, even on a call that will ultimately stand.
        const decisive = s.strikes === 2 || s.balls === 3;
        const signedError = calledStrike ? -p.margin : p.margin;
        const doubt = 1 / (1 + Math.exp(-(signedError - 0.45) / 0.74));
        const probability = doubt * (decisive ? 0.985 : 0.9) *
          (s.remaining[team]===1 && !decisive && signedError<1.5 ? 0.6 : 1);
        if (this.random() < probability) {
          const role = calledStrike ? 'Batter' : this.random() < 0.68 ? 'Catcher' : 'Pitcher';
          challenge = {team,role,overturned:!correct};
          if (correct) s.remaining[team]--;
        }
      }
      const finalStrike = challenge ? p.strike : calledStrike;
      const record = {pitch:p,calledStrike,correct,challenge,finalStrike,
                      points,late,elapsedMs:calledStrike ? elapsedMs : null,
                      result:null,runs:0,extraOut:false};
      if (finalStrike) s.strikes++;
      else s.balls++;
      if (s.strikes === 3 || s.balls === 4) {
        if (s.strikes===3) {
          record.result = 'Strikeout';
          this.walkStreak = 0;
          s.outs++;
        } else {
          record.result = 'Walk';
          if (s.bases.every(Boolean)) {
            s.runs++;
            record.runs = 1;
          } else {
            s.bases[s.bases.indexOf(false)] = true;
          }
          // An off-screen, first-pitch flyout follows consecutive walks.
          // No ball/strike decision on contact, so it cannot affect the grade.
          if (++this.walkStreak===2) {
            record.extraOut = true;
            s.outs++;
            this.walkStreak = 0;
          }
        }
        s.balls = s.strikes = 0;
        s.batterIndex = (s.batterIndex + (record.extraOut ? 2 : 1)) % hitters.length;
        s.batter = hitters[s.batterIndex];
        s.done = s.outs === 3;
      }
      s.history.push(record);
      return record;
    }
    grade() {
      const history = this.state.history;
      const total = history.length;
      const correct = history.filter(c=>c.correct).length;
      const accuracy = total ? Math.round(correct*100/total) : 0;
      const letter = !total ? '—' : accuracy===100 ? 'A+' : accuracy>=90 ? 'A' :
        accuracy>=80 ? 'B' : accuracy>=70 ? 'C' : accuracy>=60 ? 'D' : 'F';
      return {
        letter,accuracy,correct,total,points:this.state.points,
        missedStrikes:history.filter(c=>!c.correct && c.pitch.strike).length,
        missedBalls:history.filter(c=>!c.correct && !c.pitch.strike).length,
        overturned:history.filter(c=>c.challenge?.overturned).length,
        challenges:history.filter(c=>c.challenge).length
      };
    }
  }
  return PlateEngine;
})();
