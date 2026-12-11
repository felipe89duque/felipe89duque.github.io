class PassiveAxonVisualization {
  constructor(timeCanvasId, spaceCanvasId) {
    this.animationFrame = null;
    this.isAnimating = false;
    this.linesLocked = false;
    this.runNumber = 0;
    this.timeChart = this.createTimeChart(timeCanvasId);
    this.spaceChart = this.createSpaceChart(spaceCanvasId);
    this.spaceTimeChart = this.createSpaceTimeChart('voltageSpaceTimeChart');
  }

  createTimeChart(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    return new Chart(canvas, {
      type: 'line',
      data: {
        datasets: [
          { label: 'x = 0', baseLabel: 'x = 0', data: [], borderColor: '#1f77b4', borderWidth: 2, pointRadius: 0, tension: 0.1 },
          { label: 'x = 0.25', baseLabel: 'x = 0.25', data: [], borderColor: '#ff7f0e', borderWidth: 2, pointRadius: 0, tension: 0.1 },
          { label: 'x = 0.5', baseLabel: 'x = 0.5', data: [], borderColor: '#2ca02c', borderWidth: 2, pointRadius: 0, tension: 0.1 },
          { label: 'x = 0.75', baseLabel: 'x = 0.75', data: [], borderColor: '#d62728', borderWidth: 2, pointRadius: 0, tension: 0.1 }
        ]
      },
      options: this.chartOptions('Time (ms)', 'Membrane voltage (mV)', 'Voltage-vs-Time'),
      plugins: [this.timeCursorPlugin()]
    });
  }

  createSpaceChart(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    return new Chart(canvas, {
      type: 'line',
      data: {
        datasets: [{
          label: 'Voltage at final time',
          baseLabel: 'Voltage profile',
          data: [],
          borderColor: '#1f77b4',
          backgroundColor: 'rgba(31, 119, 180, 0.12)',
          borderWidth: 3,
          pointRadius: 0,
          fill: true,
          tension: 0.12
        }]
      },
      options: this.chartOptions('Position along axon', 'Membrane voltage (mV)', 'Voltage-vs-Space'),
      plugins: [this.spaceMarkerPlugin()]
    });
  }

  createSpaceTimeChart(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    return new Chart(canvas, {
      type: 'line',
      data: {
        datasets: [{
          label: 'Voltage at 0.0 ms',
          baseLabel: 'Space-time voltage',
          data: [],
          borderColor: '#1f77b4',
          backgroundColor: 'rgba(31, 119, 180, 0.12)',
          borderWidth: 3,
          pointRadius: 0,
          fill: true,
          tension: 0.12
        }]
      },
      options: this.chartOptions('Position along axon', 'Membrane voltage (mV)', 'Voltage-vs-Space over time'),
      plugins: [this.spaceMarkerPlugin()]
    });
  }

  timeCursorPlugin() {
    return {
      id: 'passive-time-cursor',
      afterDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea || !scales.x || typeof chart.currentTime !== 'number') return;
        const x = scales.x.getPixelForValue(chart.currentTime);
        if (x < chartArea.left || x > chartArea.right) return;
        ctx.save();
        ctx.strokeStyle = '#1f77b4';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(x, chartArea.top);
        ctx.lineTo(x, chartArea.bottom);
        ctx.stroke();
        ctx.restore();
      }
    };
  }

  spaceMarkerPlugin() {
    const markers = [
      { position: 0, label: 'x = 0', color: '#1f77b4' },
      { position: 0.25, label: 'x = 0.25', color: '#ff7f0e' },
      { position: 0.5, label: 'x = 0.5', color: '#2ca02c' },
      { position: 0.75, label: 'x = 0.75', color: '#d62728' }
    ];

    return {
      id: 'passive-space-markers',
      afterDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea || !scales.x) return;

        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.font = '600 11px sans-serif';
        ctx.textAlign = 'center';
        markers.forEach(marker => {
          const x = scales.x.getPixelForValue(marker.position);
          ctx.strokeStyle = marker.color;
          ctx.fillStyle = marker.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x, chartArea.top);
          ctx.lineTo(x, chartArea.bottom);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillText(marker.label, x, chartArea.top + 14);
          ctx.setLineDash([5, 4]);
        });
        ctx.restore();
      }
    };
  }

  chartOptions(xTitle, yTitle, title) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        title: { display: false, text: title, font: { size: 14, weight: 'bold' } },
        legend: {
          display: true,
          position: 'top',
          labels: {
            generateLabels(chart) {
              const seen = new Set();
              return Chart.defaults.plugins.legend.labels.generateLabels(chart).filter(item => {
                const dataset = chart.data.datasets[item.datasetIndex];
                if (!dataset || dataset.showInLegend === false) return false;
                const key = dataset.baseLabel || dataset.label || `dataset-${item.datasetIndex}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
              });
            }
          }
        }
      },
      scales: {
        x: { type: 'linear', title: { display: true, text: xTitle } },
        y: { title: { display: true, text: yTitle } }
      }
    };
  }

  applyExpandedLayout(chart) {
    if (!chart || !chart.options || !chart.options.plugins) return;
    const expanded = document.body.classList.contains('chart-expanded');

    if (chart.options.plugins.legend) {
      chart.options.plugins.legend.position = 'top';
      chart.options.plugins.legend.align = 'center';
    }

    if (chart.options.plugins.title) {
      chart.options.plugins.title.display = !expanded;
      chart.options.plugins.title.position = 'top';
    }

    chart.update('none');
  }

  update(history) {
    this.lastHistory = history;
    this.runNumber += 1;
    [this.timeChart, this.spaceChart].forEach(chart => this.prepareChartForRun(chart));
    if (this.spaceTimeChart) {
      this.spaceTimeChart.data.datasets.forEach(dataset => { dataset.currentRun = true; });
    }
    if (this.timeChart) {
      history.electrodeVoltages.forEach((voltages, index) => {
        this.setCurrentRunData(this.timeChart, index, history.timestamps.map((time, point) => ({ x: time, y: voltages[point] })));
      });
      const timeValues = this.timeChart.data.datasets.flatMap((dataset) =>
        dataset.data.map((point) => point.y)
      );
      window.applyStaticYAxisRange?.(this.timeChart, 'y', -100, 0, timeValues);
      this.timeChart.update('none');
    }
    if (this.spaceChart) {
      this.setCurrentRunData(this.spaceChart, 0, history.positions.map((position, index) => ({
        x: position,
        y: history.spaceVoltage[index]
      })));
      const currentDataset = this.spaceChart.data.datasets.find(dataset => dataset.currentRun);
      if (currentDataset) {
        currentDataset.label = `${currentDataset.baseLabel} at ${history.timestamps[history.timestamps.length - 1].toFixed(1)} ms`;
        currentDataset.showInLegend = true;
      }
      const spaceValues = this.spaceChart.data.datasets.flatMap((dataset) =>
        dataset.data.map((point) => point.y)
      );
      window.applyStaticYAxisRange?.(this.spaceChart, 'y', -100, 50, spaceValues);
      this.spaceChart.update('none');
    }
    this.setSpaceTimeVoltageRange(history);
    this.startAnimation(history);
  }

  prepareChartForRun(chart) {
    if (!chart) return;
    chart.data.datasets.forEach(dataset => {
      if (typeof dataset.currentRun !== 'boolean') dataset.currentRun = true;
      if (typeof dataset.showInLegend !== 'boolean') dataset.showInLegend = true;
    });
    if (!this.linesLocked || this.runNumber === 1) return;
    chart.data.datasets.filter(dataset => dataset.currentRun).forEach(dataset => {
      chart.data.datasets.push({
        ...dataset,
        label: dataset.baseLabel || dataset.label,
        borderDash: [6, 4],
        borderWidth: Math.max(1, (dataset.borderWidth || 2) - 0.5),
        currentRun: false,
        data: [...dataset.data],
        showInLegend: false
      });
    });
    this.syncLegendEntries(chart);
  }

  setCurrentRunData(chart, index, data) {
    const currentDatasets = chart.data.datasets.filter(dataset => dataset.currentRun);
    const dataset = currentDatasets[index];
    if (!dataset) return;
    dataset.baseLabel = dataset.baseLabel || dataset.label;
    dataset.label = dataset.baseLabel;
    dataset.data = data;
    this.syncLegendEntries(chart);
  }

  syncLegendEntries(chart) {
    if (!chart || !chart.data || !chart.data.datasets) return;
    const seen = new Set();

    for (let i = chart.data.datasets.length - 1; i >= 0; i--) {
      const dataset = chart.data.datasets[i];
      const key = dataset.baseLabel || dataset.label || 'dataset-' + i;
      if (seen.has(key)) {
        dataset.showInLegend = false;
        continue;
      }
      seen.add(key);
      dataset.showInLegend = true;
    }
  }

  toggleLineLock() {
    this.linesLocked = !this.linesLocked;
    return this.linesLocked;
  }

  setSpaceTimeVoltageRange(history) {
    if (!this.spaceTimeChart || !history.spaceSnapshots || history.spaceSnapshots.length === 0) return;

    let minimum = Infinity;
    let maximum = -Infinity;
    history.spaceSnapshots.forEach(snapshot => {
      snapshot.forEach(voltage => {
        minimum = Math.min(minimum, voltage);
        maximum = Math.max(maximum, voltage);
      });
    });
    const span = Math.max(maximum - minimum, 1);
    const padding = span * 0.08;

    this.spaceTimeChart.options.scales.y.min = minimum - padding;
    this.spaceTimeChart.options.scales.y.max = maximum + padding;
  }

  startAnimation(history) {
    this.stopAnimation();
    if (!this.spaceTimeChart || !history.spaceSnapshots || history.spaceSnapshots.length === 0) return;

    this.isAnimating = true;
    const finalTime = history.timestamps[history.timestamps.length - 1];
    const playbackDuration = Math.max(3000, Math.min(10000, finalTime * 250));
    const startedAt = performance.now();

    const renderFrame = now => {
      if (!this.isAnimating) return;
      const elapsed = (now - startedAt) % playbackDuration;
      const progress = elapsed / playbackDuration;
      const frame = Math.min(
        history.timestamps.length - 1,
        history.spaceSnapshots.length - 1,
        Math.floor(progress * (history.spaceSnapshots.length - 1))
      );
      const time = history.timestamps[frame];
      const voltage = history.spaceSnapshots[frame] || history.spaceVoltage;
      if (!voltage || typeof time !== 'number') return;
      this.spaceTimeChart.data.datasets[0].data = history.positions.map((position, index) => ({ x: position, y: voltage[index] }));
      const currentDataset = this.spaceTimeChart.data.datasets.find(dataset => dataset.currentRun);
      if (currentDataset) {
        currentDataset.label = `${currentDataset.baseLabel || 'Voltage'} at ${time.toFixed(1)} ms`;
        currentDataset.showInLegend = true;
      }
      this.spaceTimeChart.update('none');
      this.timeChart.currentTime = time;
      this.timeChart.update('none');
      const clock = document.getElementById('space-time-clock');
      if (clock) clock.textContent = `Time: ${time.toFixed(1)} / ${finalTime.toFixed(1)} ms`;
      this.animationFrame = requestAnimationFrame(renderFrame);
    };

    renderFrame(performance.now());
  }

  stopAnimation() {
    this.isAnimating = false;
    if (this.animationFrame !== null) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  }

  toggleAnimation() {
    if (this.isAnimating) {
      this.stopAnimation();
      return false;
    }
    if (this.lastHistory) this.startAnimation(this.lastHistory);
    return this.isAnimating;
  }

  clear() {
    this.stopAnimation();
    this.lastHistory = null;
    this.runNumber = 0;
    [this.timeChart, this.spaceChart, this.spaceTimeChart].forEach(chart => {
      if (!chart) return;
      chart.data.datasets = chart.data.datasets.filter(dataset => dataset.currentRun !== false);
      chart.data.datasets.forEach(dataset => { dataset.data = []; });
      chart.update('none');
    });
  }

  resize() {
    [this.timeChart, this.spaceChart, this.spaceTimeChart].forEach(chart => {
      if (!chart) return;
      const expanded = document.body.classList.contains('chart-expanded');
      if (chart.options && chart.options.plugins && chart.options.plugins.legend) {
        chart.options.plugins.legend.position = 'top';
        chart.options.plugins.legend.align = 'center';
      }
      if (chart.options && chart.options.plugins && chart.options.plugins.title) {
        chart.options.plugins.title.display = !expanded;
        chart.options.plugins.title.position = 'top';
      }
      chart.resize();
    });
  }
}
