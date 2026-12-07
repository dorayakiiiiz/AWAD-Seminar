import { computePosition, autoUpdate, offset, flip, shift } from '@floating-ui/dom';

/**
 * Baseline implementation:
 * Uses @floating-ui/dom for dynamic popover positioning (offset, flip, shift, autoUpdate)
 * and JavaScript event listeners for popover toggle, light-dismiss (click-outside & Escape),
 * mutual exclusion (auto popover behavior), and component state styling classes.
 */

const cards = Array.from(document.querySelectorAll('.service-card'));
let activeEntry = null;

function closeActivePopover() {
  if (!activeEntry) return;
  const { card, trigger, panel, cleanup } = activeEntry;
  if (cleanup) cleanup();
  panel.hidden = true;
  trigger.setAttribute('aria-expanded', 'false');
  card.classList.remove('is-open');
  activeEntry = null;
}

function openPopover(card, trigger, panel) {
  if (activeEntry && activeEntry.panel === panel) {
    closeActivePopover();
    return;
  }

  closeActivePopover();

  panel.hidden = false;
  trigger.setAttribute('aria-expanded', 'true');
  card.classList.add('is-open');

  const updatePosition = () => {
    computePosition(trigger, panel, {
      placement: 'bottom',
      strategy: 'fixed',
      middleware: [offset(8), flip(), shift({ padding: 12 })],
    }).then(({ x, y }) => {
      Object.assign(panel.style, {
        left: `${Math.round(x)}px`,
        top: `${Math.round(y)}px`,
      });
    });
  };

  const cleanup = autoUpdate(trigger, panel, updatePosition);
  activeEntry = { card, trigger, panel, cleanup };
}

for (const card of cards) {
  const trigger = card.querySelector('.card-trigger');
  const panel = card.querySelector('.card-popover');
  const priorityInput = card.querySelector('.priority-input');

  if (trigger && panel) {
    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      openPopover(card, trigger, panel);
    });
  }

  if (priorityInput) {
    priorityInput.addEventListener('change', () => {
      card.classList.toggle('is-priority', priorityInput.checked);
    });
  }
}

document.addEventListener('click', (event) => {
  if (!activeEntry) return;
  const target = event.target;
  if (
    target instanceof Node &&
    !activeEntry.panel.contains(target) &&
    !activeEntry.trigger.contains(target)
  ) {
    closeActivePopover();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && activeEntry) {
    const triggerToFocus = activeEntry.trigger;
    closeActivePopover();
    triggerToFocus.focus();
  }
});
