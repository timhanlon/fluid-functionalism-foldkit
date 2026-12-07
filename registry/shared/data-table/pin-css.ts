export const PIN_CSS = `
@keyframes ff-fade-on {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes ff-ride {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(calc(-1 * var(--ff-scroll-y, 0px)));
  }
}
@keyframes ff-fade-off {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
@keyframes ff-pin-on {
  from {
    --ff-pin-l: 0;
  }
  to {
    --ff-pin-l: 1;
  }
}
@keyframes ff-pin-off {
  from {
    --ff-pin-r: 1;
  }
  to {
    --ff-pin-r: 0;
  }
}
@layer components {
  [data-ff-table] {
    --ff-fade: 48px;
    --ff-inset-l: 0px;
    --ff-inset-r: 0px;
    --ff-head: 0px;
  }
  [data-ff-table] [data-slot='scroll-area-viewport'][data-scroll-held] {
    overflow: hidden !important;
  }
  [data-ff-table] tr[data-raised-editor] {
    z-index: 30 !important;
  }
  /* A cell's text field being typed in (cell-text.ts): no row lights up,
     and the boxes and grips the highlight would reveal stay out of sight. */
  [data-ff-table][data-text-editing] [data-slot='fluid-hover-highlight'],
  [data-ff-table][data-text-editing] [data-part='hover-band'],
  [data-ff-table][data-text-editing] [data-part='bottom-hover'],
  [data-ff-table][data-text-editing] [data-part='marker-band'],
  [data-ff-table][data-text-editing] tbody td[data-column='select'] [role='checkbox'][aria-checked='false'],
  [data-ff-table][data-text-editing] tbody [data-row-handle] {
    visibility: hidden;
  }
  .ff-fade-l,
  .ff-fade-r {
    opacity: 0;
  }
  @supports (timeline-scope: --ff-table-x) {
    [data-ff-table] [data-slot='scroll-area'] {
      timeline-scope: --ff-table-x, --ff-table-y;
    }
    [data-ff-table] [data-slot='scroll-area-viewport'] {
      scroll-timeline:
        --ff-table-x inline,
        --ff-table-y block;
    }
    .ff-ride {
      animation: ff-ride linear both;
      animation-timeline: --ff-table-y;
    }
    .ff-fade-l {
      animation: ff-fade-on linear both;
      animation-timeline: --ff-table-x;
      animation-range: 0 var(--ff-fade, 48px);
    }
    .ff-fade-r {
      animation: ff-fade-off linear both;
      animation-timeline: --ff-table-x;
      animation-range: calc(100% - var(--ff-fade, 48px)) 100%;
    }
  }

  @supports (animation-timeline: scroll()) {
    [data-ff-table] table {
      animation:
        ff-pin-on linear both,
        ff-pin-off linear both;
      animation-timeline: scroll(nearest inline), scroll(nearest inline);
      animation-range:
        0px 2px,
        calc(100% - 2px) 100%;
    }
    [data-ff-table] .ff-pin-l {
      --ff-pin: var(--ff-pin-l, 0);
    }
    [data-ff-table] .ff-pin-r {
      --ff-pin: var(--ff-pin-r, 0);
    }
  }
}
`;
