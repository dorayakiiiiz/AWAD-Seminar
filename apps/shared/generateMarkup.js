/**
 * Shared deterministic generator for 200 interactive dashboard components.
 * Both `baseline` and `change` receive the exact same DOM structure, text,
 * order, and data-testid hooks. The ONLY markup difference is the native
 * `popover` / `popovertarget` attributes and anchor-name CSS custom properties
 * required by the native CSS version.
 */

const CATEGORIES = ['API Gateway', 'Auth Service', 'Cache Node', 'Worker Pool', 'DB Replica'];
const REGIONS = ['ap-southeast-1', 'us-east-1', 'eu-central-1', 'ap-northeast-1'];

export function createComponentData(count = 200) {
  return Array.from({ length: count }, (_, idx) => {
    const id = idx + 1;
    const category = CATEGORIES[idx % CATEGORIES.length];
    const region = REGIONS[idx % REGIONS.length];
    const latencyMs = 12 + ((idx * 17) % 88);
    const errorRate = (((idx * 7) % 19) / 10).toFixed(1);
    return {
      id,
      title: `${category} #${String(id).padStart(3, '0')}`,
      region,
      latencyMs,
      errorRate,
    };
  });
}

export function renderComponentsHtml(mode, count = 200) {
  if (!['baseline', 'change', 'change-nosq', 'change-noanchor'].includes(mode)) {
    throw new Error(`Unsupported mode: ${mode}`);
  }

  const items = createComponentData(count);
  // Ablation probes share the native-popover markup of 'change'; 'change-noanchor' drops the anchor wiring.
  const isNative = mode.startsWith('change');
  const useAnchor = mode !== 'change-noanchor';

  return items
    .map((item) => {
      const panelId = `popover-${item.id}`;
      const triggerAttrs =
        isNative
          ? `type="button" class="card-trigger" popovertarget="${panelId}"${useAnchor ? ` style="anchor-name: --anchor-${item.id};"` : ''}`
          : `type="button" class="card-trigger" aria-expanded="false" aria-controls="${panelId}"`;

      const panelAttrs =
        isNative
          ? `id="${panelId}" class="card-popover" popover="auto"${useAnchor ? ` style="position-anchor: --anchor-${item.id};"` : ''}`
          : `id="${panelId}" class="card-popover" role="dialog" hidden`;

      return `
      <article class="service-card" data-card-id="${item.id}" data-testid="card-${item.id}">
        <header class="card-header">
          <div class="card-title-group">
            <h2 class="card-title">${item.title}</h2>
            <span class="card-region">${item.region}</span>
          </div>
          <span class="status-badge" data-testid="badge-${item.id}">Normal</span>
        </header>

        <div class="card-metrics">
          <div class="metric-box">
            <span class="metric-label">p95</span>
            <strong class="metric-value">${item.latencyMs} ms</strong>
          </div>
          <div class="metric-box">
            <span class="metric-label">Errors</span>
            <strong class="metric-value">${item.errorRate}%</strong>
          </div>
        </div>

        <footer class="card-actions">
          <label class="priority-toggle">
            <input
              type="checkbox"
              class="priority-input"
              data-card-id="${item.id}"
              data-testid="priority-${item.id}"
            />
            <span>Flag Priority</span>
          </label>

          <button
            ${triggerAttrs}
            data-card-id="${item.id}"
            data-testid="trigger-${item.id}"
          >
            Inspect
          </button>
        </footer>

        <div ${panelAttrs} data-card-id="${item.id}" data-testid="panel-${item.id}">
          <div class="popover-header">
            <strong>${item.title}</strong>
            <span class="popover-state-pill">Active</span>
          </div>
          <p class="popover-body">
            Region <code>${item.region}</code> · p95 latency <strong>${item.latencyMs} ms</strong> ·
            error rate <strong>${item.errorRate}%</strong>.
          </p>
          <div class="popover-footer">
            <span class="popover-hint">Press Esc or click outside to dismiss</span>
          </div>
        </div>
      </article>`;
    })
    .join('\n');
}
