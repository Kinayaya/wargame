(function () {
  window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('map-canvas');
    const engine = new window.GameEngine();

    let ui = null;
    const renderer = new window.MapRenderer(canvas, engine, {
      onHover: (provId) => ui && ui.onMapHover(provId),
      onSelect: (provId) => ui && ui.onMapSelect(provId),
      onRightClick: (provId) => ui && ui.onMapRightClick(provId)
    });

    ui = new window.WarRoomUI(engine, renderer);

    engine.on('update', () => {
      ui.refreshAll(true);
    });

    engine.on('tick', () => {
      const isDay = engine.state && (engine.state.hour % 24 === 0);
      ui.refreshAll(isDay);
      if (isDay && (engine.state.hour % (24 * 30) === 0)) {
        try {
          localStorage.setItem('ih2026_autosave', JSON.stringify({
            meta: {
              countryName: engine.state.countries[engine.state.playerCode].name + ' (自動)',
              date: engine.getDateInfo().text
            },
            state: engine.state
          }));
        } catch (e) { /* ignore quota */ }
      }
    });

    engine.on('gameover', ({ victorCode }) => {
      const v = engine.state.countries[victorCode];
      ui.toast(`戰局結束：您的國家已向 ${v ? v.name : victorCode} 投降！可讀取存檔或開啟新戰局。`, 'alert');
    });

    window.addEventListener('resize', () => {
      renderer.resize();
    });

    // Real-time game loop (speeds 1..5 -> ms per hour)
    const speedMs = [Infinity, 700, 350, 160, 70, 22];
    let lastTime = performance.now();
    let accum = 0;

    function frame(now) {
      const dt = Math.min(200, now - lastTime);
      lastTime = now;

      if (engine.state && engine.state.speed > 0 && !engine.state.pendingPeace) {
        const interval = speedMs[engine.state.speed] || 350;
        accum += dt;
        let steps = 0;
        while (accum >= interval && steps < 6) {
          accum -= interval;
          engine.stepHour();
          steps++;
        }
      } else {
        accum = 0;
      }

      renderer.render();
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  });
})();
