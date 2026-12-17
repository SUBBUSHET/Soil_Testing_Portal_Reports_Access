(function () {
  class AgriScenePlayer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.running = false;
      this.rafId = null;
      this.time = 0;
      this.lastTs = 0;

      this.clouds = Array.from({ length: 6 }, (_, i) => ({
        x: (i * 0.22) % 1.2 - 0.1,
        y: 0.08 + (i % 3) * 0.06,
        scale: 0.7 + (i % 3) * 0.35,
        speed: 0.008 + (i % 4) * 0.003,
      }));

      this.birds = Array.from({ length: 7 }, (_, i) => ({
        x: 0.15 + i * 0.09,
        y: 0.14 + Math.sin(i) * 0.05,
        speed: 0.018 + (i % 3) * 0.005,
        flapOffset: i * 1.1,
        size: 5 + (i % 3) * 2,
      }));

      this.motes = Array.from({ length: 34 }, (_, i) => ({
        x: Math.random(),
        y: 0.35 + Math.random() * 0.6,
        r: 1.2 + (i % 3) * 0.9,
        vx: 0.006 + Math.random() * 0.01,
        vy: -0.004 - Math.random() * 0.006,
        alpha: 0.25 + Math.random() * 0.45,
      }));

      this.waterDrops = Array.from({ length: 36 }, (_, i) => ({
        phase: (i / 36) * Math.PI * 2,
        side: i % 2 === 0 ? -1 : 1,
        dist: 0.3 + Math.random() * 0.7,
      }));

      this.smokePuffs = [];
      this.tractorX = -0.15;
      this.walkerX = 0.1;

      this.handleResize = this.resize.bind(this);
      window.addEventListener('resize', this.handleResize);
      this.resize();
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.w = w;
      this.h = h;
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTs = performance.now();
      const loop = (ts) => {
        if (!this.running) return;
        const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
        this.lastTs = ts;
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    update(dt) {
      this.time += dt;

      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x > 1.2) c.x = -0.25;
      }

      for (const b of this.birds) {
        b.x += b.speed * dt;
        b.y += Math.sin(this.time * 1.5 + b.flapOffset) * 0.004 * dt;
        if (b.x > 1.1) b.x = -0.1;
      }

      for (const m of this.motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x > 1.05) m.x = -0.05;
        if (m.y < 0.3) m.y = 0.98;
      }

      this.tractorX += 0.038 * dt;
      if (this.tractorX > 1.15) this.tractorX = -0.18;

      if (Math.random() < dt * 7) {
        this.smokePuffs.push({
          x: this.tractorX * this.w + 34,
          y: this.h * 0.565 - 42,
          r: 3.5,
          alpha: 0.48,
          vx: -14 - Math.random() * 10,
          vy: -18 - Math.random() * 10,
        });
      }
      for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
        const p = this.smokePuffs[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += 10 * dt;
        p.alpha -= 0.35 * dt;
        if (p.alpha <= 0) this.smokePuffs.splice(i, 1);
      }

      this.walkerX += 0.025 * dt;
      if (this.walkerX > 1.08) this.walkerX = -0.08;
    }

    render() {
      const { ctx, w, h, time } = this;
      ctx.clearRect(0, 0, w, h);

      this.drawSkyAndSun(ctx, w, h, time);
      this.drawClouds(ctx, w, h);
      this.drawMountainsAndHills(ctx, w, h);
      this.drawFarmsteadAndWindmill(ctx, w, h, time);
      this.drawBirds(ctx, w, h, time);
      this.drawFields(ctx, w, h, time);
      this.drawTractor(ctx, w, h, time);
      this.drawSprinklerAndFarmer(ctx, w, h, time);
      this.drawPlantingFarmer(ctx, w * 0.22, h * 0.72, 1.0, time, 0);
      this.drawHoeingFarmer(ctx, w * 0.74, h * 0.71, 1.02, time);
      this.drawPlantingFarmer(ctx, w * 0.42, h * 0.80, 1.16, time, 1.8);
      this.drawWalkingFarmer(ctx, this.walkerX * w, h * 0.86, 1.24, time);
      this.drawForegroundCrops(ctx, w, h, time);
      this.drawPollenMotes(ctx, w, h);
    }

    drawSkyAndSun(ctx, w, h, time) {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
      sky.addColorStop(0, '#1e4d6b');
      sky.addColorStop(0.42, '#4a8f8c');
      sky.addColorStop(0.78, '#e8b968');
      sky.addColorStop(1, '#fbe39b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.6);

      const sunX = w * 0.78;
      const sunY = h * 0.22;
      const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.max(w, h) * 0.36);
      glow.addColorStop(0, 'rgba(255, 248, 200, 0.95)');
      glow.addColorStop(0.18, 'rgba(255, 224, 130, 0.52)');
      glow.addColorStop(0.5, 'rgba(255, 190, 90, 0.16)');
      glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h * 0.65);

      ctx.save();
      ctx.translate(sunX, sunY);
      ctx.rotate(time * 0.04);
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        const beamGrad = ctx.createLinearGradient(0, 0, 0, Math.max(w, h) * 0.32);
        beamGrad.addColorStop(0, 'rgba(255, 243, 185, 0.14)');
        beamGrad.addColorStop(1, 'rgba(255, 243, 185, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(12, 0);
        ctx.lineTo(44, Math.max(w, h) * 0.32);
        ctx.lineTo(-44, Math.max(w, h) * 0.32);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    drawClouds(ctx, w, h) {
      for (const c of this.clouds) {
        const cx = c.x * w;
        const cy = c.y * h;
        const s = c.scale;
        ctx.fillStyle = 'rgba(255, 248, 234, 0.45)';
        ctx.beginPath();
        ctx.arc(cx, cy, 24 * s, 0, Math.PI * 2);
        ctx.arc(cx + 22 * s, cy - 8 * s, 28 * s, 0, Math.PI * 2);
        ctx.arc(cx + 48 * s, cy - 2 * s, 22 * s, 0, Math.PI * 2);
        ctx.arc(cx + 24 * s, cy + 8 * s, 22 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawMountainsAndHills(ctx, w, h) {
      // Far mountain ridge
      ctx.fillStyle = '#366066';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.48);
      for (let x = 0; x <= w + 40; x += 40) {
        const y = h * 0.39 + Math.sin(x * 0.004) * 28 + Math.cos(x * 0.009) * 14;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h * 0.56);
      ctx.lineTo(0, h * 0.56);
      ctx.closePath();
      ctx.fill();

      // Mid green rolling hills
      const hillGrad = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.58);
      hillGrad.addColorStop(0, '#3a6f47');
      hillGrad.addColorStop(1, '#265334');
      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      for (let x = 0; x <= w + 30; x += 30) {
        const y = h * 0.47 + Math.sin(x * 0.0055 + 1.4) * 20 + Math.cos(x * 0.011) * 8;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h * 0.62);
      ctx.lineTo(0, h * 0.62);
      ctx.closePath();
      ctx.fill();
    }

    drawFarmsteadAndWindmill(ctx, w, h, time) {
      const fx = w * 0.14;
      const fy = h * 0.49;

      // Barn body
      ctx.fillStyle = '#8b3a2b';
      ctx.fillRect(fx, fy - 30, 56, 30);
      // Barn roof
      ctx.fillStyle = '#4e271c';
      ctx.beginPath();
      ctx.moveTo(fx - 5, fy - 30);
      ctx.lineTo(fx + 28, fy - 52);
      ctx.lineTo(fx + 61, fy - 30);
      ctx.closePath();
      ctx.fill();
      // Barn door
      ctx.fillStyle = '#f3d9b1';
      ctx.fillRect(fx + 20, fy - 18, 16, 18);

      // Silo
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(fx + 62, fy - 42, 16, 42);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(fx + 70, fy - 42, 8, Math.PI, 0);
      ctx.fill();

      // Trees around farmstead
      for (const offset of [-22, 92, 112]) {
        ctx.fillStyle = '#4a3222';
        ctx.fillRect(fx + offset - 2, fy - 16, 4, 16);
        ctx.fillStyle = '#2d5a34';
        ctx.beginPath();
        ctx.arc(fx + offset, fy - 24, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      // Windmill
      const wx = w * 0.87;
      const wy = h * 0.5;
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wx - 12, wy);
      ctx.lineTo(wx - 2, wy - 62);
      ctx.lineTo(wx + 2, wy - 62);
      ctx.lineTo(wx + 12, wy);
      ctx.stroke();

      ctx.save();
      ctx.translate(wx, wy - 60);
      ctx.rotate(time * 0.9);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -24);
        ctx.stroke();
        ctx.fillStyle = 'rgba(241, 245, 249, 0.8)';
        ctx.fillRect(1, -23, 5, 16);
      }
      ctx.restore();
    }

    drawBirds(ctx, w, h, time) {
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.72)';
      ctx.lineWidth = 1.6;
      for (const b of this.birds) {
        const bx = b.x * w;
        const by = b.y * h;
        const wing = Math.sin(time * 7 + b.flapOffset) * 4;
        ctx.beginPath();
        ctx.moveTo(bx - b.size, by + wing);
        ctx.quadraticCurveTo(bx - b.size * 0.4, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + b.size * 0.4, by - 4, bx + b.size, by + wing);
        ctx.stroke();
      }
    }

    drawFields(ctx, w, h, time) {
      // Upper golden wheat terrace
      const wheatGrad = ctx.createLinearGradient(0, h * 0.5, 0, h * 0.62);
      wheatGrad.addColorStop(0, '#c89e3c');
      wheatGrad.addColorStop(1, '#9d7624');
      ctx.fillStyle = wheatGrad;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.51);
      for (let x = 0; x <= w + 30; x += 30) {
        ctx.lineTo(x, h * 0.51 + Math.sin(x * 0.004) * 8);
      }
      ctx.lineTo(w, h * 0.63);
      ctx.lineTo(0, h * 0.63);
      ctx.closePath();
      ctx.fill();

      // Swaying wheat stalks
      ctx.strokeStyle = 'rgba(245, 210, 108, 0.55)';
      ctx.lineWidth = 1.4;
      for (let x = 8; x < w; x += 14) {
        const sway = Math.sin(time * 2.4 + x * 0.03) * 4;
        const baseY = h * 0.56 + Math.sin(x * 0.01) * 5;
        ctx.beginPath();
        ctx.moveTo(x, baseY);
        ctx.lineTo(x + sway, baseY - 14);
        ctx.stroke();
      }

      // Main verdant agricultural valley
      const valleyGrad = ctx.createLinearGradient(0, h * 0.58, 0, h);
      valleyGrad.addColorStop(0, '#3e7d32');
      valleyGrad.addColorStop(0.35, '#2e6a29');
      valleyGrad.addColorStop(0.75, '#1f4f22');
      valleyGrad.addColorStop(1, '#143618');
      ctx.fillStyle = valleyGrad;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.58);
      for (let x = 0; x <= w + 30; x += 30) {
        ctx.lineTo(x, h * 0.58 + Math.cos(x * 0.0035) * 8);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Plowed soil furrows & lush crop rows in perspective
      const rows = 9;
      for (let r = 0; r < rows; r++) {
        const t = r / (rows - 1);
        const yBase = h * (0.62 + t * 0.34);
        ctx.strokeStyle = r % 2 === 0 ? 'rgba(72, 52, 32, 0.68)' : 'rgba(92, 164, 68, 0.45)';
        ctx.lineWidth = 4 + t * 8;
        ctx.beginPath();
        ctx.moveTo(0, yBase - 6);
        ctx.quadraticCurveTo(w * 0.5, yBase + 10, w, yBase - 4);
        ctx.stroke();

        // Crop tufts along the row
        const spacing = 22 + t * 14;
        for (let x = 10; x < w; x += spacing) {
          const sway = Math.sin(time * 2.2 + x * 0.04 + r) * (2 + t * 3);
          const py = yBase + Math.sin((x / w) * Math.PI) * 8;
          ctx.fillStyle = r % 2 === 0 ? '#5ea844' : '#73bf4d';
          ctx.beginPath();
          ctx.ellipse(x + sway * 0.5, py - 5 - t * 4, 4 + t * 3, 7 + t * 5, sway * 0.04, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Dirt farm pathway in foreground
      ctx.fillStyle = '#6b4f35';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.87);
      ctx.quadraticCurveTo(w * 0.5, h * 0.89, w, h * 0.85);
      ctx.lineTo(w, h * 0.90);
      ctx.quadraticCurveTo(w * 0.5, h * 0.94, 0, h * 0.92);
      ctx.closePath();
      ctx.fill();
    }

    drawTractor(ctx, w, h, time) {
      const x = this.tractorX * w;
      const y = h * 0.565 + Math.sin(time * 12) * 0.8;

      // Smoke puffs
      for (const p of this.smokePuffs) {
        ctx.fillStyle = `rgba(226, 232, 240, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(x, y);

      // Cultivator / plow attachment behind tractor
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-26, -6);
      ctx.lineTo(-4, -8);
      ctx.moveTo(-26, -6);
      ctx.lineTo(-32, 4);
      ctx.moveTo(-18, -6);
      ctx.lineTo(-22, 4);
      ctx.stroke();

      // Tractor body
      ctx.fillStyle = '#c83e2b';
      ctx.fillRect(-6, -24, 44, 18);
      // Cabin
      ctx.fillStyle = '#9b2c1e';
      ctx.fillRect(-4, -40, 22, 18);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(0, -37, 14, 11);
      // Exhaust pipe
      ctx.fillStyle = '#334155';
      ctx.fillRect(32, -40, 4, 18);

      // Rear large wheel
      this.drawWheel(ctx, 2, -2, 13, time * 5);
      // Front wheel
      this.drawWheel(ctx, 32, 2, 8, time * 8);

      ctx.restore();
    }

    drawWheel(ctx, wx, wy, radius, angle) {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.48, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(angle);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.7, 0);
      ctx.lineTo(radius * 0.7, 0);
      ctx.moveTo(0, -radius * 0.7);
      ctx.lineTo(0, radius * 0.7);
      ctx.stroke();
      ctx.restore();
    }

    drawSprinklerAndFarmer(ctx, w, h, time) {
      const sx = w * 0.56;
      const sy = h * 0.67;

      // Sprinkler pipe
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy - 24);
      ctx.stroke();

      // Animated water arcs
      for (const drop of this.waterDrops) {
        const prog = ((time * 1.1 + drop.phase) % 1);
        const dx = sx + drop.side * prog * 48 * drop.dist;
        const dy = (sy - 24) - Math.sin(prog * Math.PI) * 28 + prog * 26;
        ctx.fillStyle = `rgba(186, 230, 253, ${0.85 * (1 - prog)})`;
        ctx.beginPath();
        ctx.arc(dx, dy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawFarmerHeadAndHat(ctx, x, y, shirtColor, hatColor = '#e4c174') {
      // Head
      ctx.fillStyle = '#b67952';
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Straw sun hat
      ctx.fillStyle = hatColor;
      ctx.beginPath();
      ctx.ellipse(x, y - 4, 11, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y - 5, 5.5, Math.PI, 0);
      ctx.fill();
    }

    drawPlantingFarmer(ctx, x, y, scale, time, phaseOffset) {
      const cycle = Math.sin(time * 2.1 + phaseOffset);
      const bend = (cycle + 1) * 0.5; // 0 = upright, 1 = bent planting

      ctx.save();
      ctx.translate(x + Math.sin(time * 0.4 + phaseOffset) * 14, y);
      ctx.scale(scale, scale);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 13, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -14);
      ctx.lineTo(-6, 0);
      ctx.moveTo(4, -14);
      ctx.lineTo(6, 0);
      ctx.stroke();

      // Torso bending forward smoothly
      const hipX = 0;
      const hipY = -14;
      const shoulderX = 10 * bend;
      const shoulderY = -30 + 11 * bend;

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(shoulderX, shoulderY);
      ctx.stroke();

      // Planting arm reaching toward soil
      ctx.strokeStyle = '#b67952';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(shoulderX + 1, shoulderY + 2);
      ctx.lineTo(shoulderX + 8 + bend * 4, shoulderY + 12 + bend * 6);
      ctx.stroke();

      // Green seedling in hand
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(shoulderX + 10 + bend * 4, shoulderY + 14 + bend * 6, 3, 0, Math.PI * 2);
      ctx.fill();

      this.drawFarmerHeadAndHat(ctx, shoulderX + 3, shoulderY - 7, '#f8fafc');
      ctx.restore();
    }

    drawHoeingFarmer(ctx, x, y, scale, time) {
      const swing = Math.sin(time * 3.0);

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs
      ctx.strokeStyle = '#1e3a5f';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, -15);
      ctx.lineTo(-8, 0);
      ctx.moveTo(5, -15);
      ctx.lineTo(7, 0);
      ctx.stroke();

      // Torso
      const tilt = swing * 4;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(-tilt, -32);
      ctx.stroke();

      // Arms + Hoe tool
      const handX = -tilt - 7;
      const handY = -24 + swing * 5;
      ctx.strokeStyle = '#b67952';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-tilt, -29);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      // Wooden handle + iron blade
      const tipX = -18;
      const tipY = -4 + swing * 8;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(handX + 6, handY - 6);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX + 5, tipY + 4);
      ctx.stroke();

      this.drawFarmerHeadAndHat(ctx, -tilt - 1, -39, '#fb923c');
      ctx.restore();
    }

    drawWalkingFarmer(ctx, x, y, scale, time) {
      const stride = Math.sin(time * 4.5);

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Striding legs
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(stride * 8, 0);
      ctx.moveTo(0, -15);
      ctx.lineTo(-stride * 8, 0);
      ctx.stroke();

      // Torso
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(1, -33);
      ctx.stroke();

      // Arm holding woven harvest basket on shoulder/hip
      ctx.strokeStyle = '#b67952';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(2, -29);
      ctx.lineTo(9, -22);
      ctx.stroke();

      // Harvest basket with fresh green/red produce
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(4, -22);
      ctx.lineTo(20, -22);
      ctx.lineTo(17, -12);
      ctx.lineTo(7, -12);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(10, -23, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(15, -23, 3, 0, Math.PI * 2);
      ctx.fill();

      this.drawFarmerHeadAndHat(ctx, 1, -40, '#38bdf8');
      ctx.restore();
    }

    drawForegroundCrops(ctx, w, h, time) {
      for (let x = 0; x < w + 20; x += 26) {
        const sway = Math.sin(time * 2 + x * 0.03) * 5;
        ctx.fillStyle = '#183f1d';
        ctx.beginPath();
        ctx.moveTo(x - 6, h);
        ctx.quadraticCurveTo(x + sway, h - 42, x + sway * 1.4, h - 54);
        ctx.quadraticCurveTo(x + 6 + sway, h - 38, x + 8, h);
        ctx.fill();

        ctx.fillStyle = '#2d6a32';
        ctx.beginPath();
        ctx.moveTo(x + 4, h);
        ctx.quadraticCurveTo(x + 10 + sway, h - 32, x + 12 + sway * 1.2, h - 42);
        ctx.quadraticCurveTo(x + 16 + sway, h - 28, x + 18, h);
        ctx.fill();
      }
    }

    drawPollenMotes(ctx, w, h) {
      for (const m of this.motes) {
        ctx.fillStyle = `rgba(254, 240, 138, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  window.AgriScenePlayer = AgriScenePlayer;
})();
