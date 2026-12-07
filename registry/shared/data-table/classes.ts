import * as tableStyle from '../table/classes';
import { cn } from '../../../src/lib/utils';

export const scrollClasses = (fill: boolean, pinned: boolean) =>
  cn(
    tableStyle.root,
    'overflow-auto isolate',
    'scroll-fade-x',
    'overscroll-x-none',
    // Only where the rows scroll inside the box: a table that doesn't
    // scroll up and down must still hand the wheel on to the page.
    fill && 'overscroll-y-none',
    pinned &&
      '[mask-image:linear-gradient(to_right,#000_var(--pin-l),rgba(0,0,0,var(--sf-start))_var(--pin-l),#000_calc(var(--pin-l)+var(--scroll-fade-size)),#000_calc(100%-var(--pin-r)-var(--scroll-fade-size)),rgba(0,0,0,var(--sf-end))_calc(100%-var(--pin-r)),#000_calc(100%-var(--pin-r)))]! [-webkit-mask-image:linear-gradient(to_right,#000_var(--pin-l),rgba(0,0,0,var(--sf-start))_var(--pin-l),#000_calc(var(--pin-l)+var(--scroll-fade-size)),#000_calc(100%-var(--pin-r)-var(--scroll-fade-size)),rgba(0,0,0,var(--sf-end))_calc(100%-var(--pin-r)),#000_calc(100%-var(--pin-r)))]!',
  );

// Opaque fills read `--surface`, the colour of the surface the table sits on
// (set by SidebarInset, Dialog and `surfaceClasses`), and fall back to the page.
export const bottomFade =
  'absolute inset-x-0 bottom-0 h-(--ff-fade,48px) opacity-0 transition-opacity duration-80 group-data-more-below/scroll:opacity-100';
export const fadeGradient =
  'absolute inset-0 bg-linear-to-t from-[var(--surface,var(--background))] to-transparent';
export const fadeHairline = 'absolute inset-x-0 bottom-0 h-px bg-foreground/[0.08]';
export const ghost =
  'group/ghost pointer-events-none fixed z-[var(--z-popover,60)] overflow-hidden opacity-80 [&[popover]]:m-0 [&[popover]]:border-0 [&[popover]]:bg-transparent [&[popover]]:p-0 [&[popover]]:text-inherit';
export const rowCopy = 'absolute inset-0';
export const dragBlock =
  'absolute inset-x-0 overflow-hidden bg-[var(--surface,var(--background))] after:pointer-events-none after:absolute after:inset-0 after:z-10 after:bg-active rounded-lg group-data-[radius=pill]/ghost:rounded-full group-data-[radius=sharp]/ghost:rounded-[1px]';
export const dragCount =
  'absolute right-2 bottom-2 z-20 bg-foreground px-1.5 text-background tabular-nums text-[length:var(--fs-caption)] leading-[var(--lh-caption)] rounded-full group-data-[radius=sharp]/ghost:rounded-[1px]';
export const dropLine = (kind: 'row' | 'column') =>
  cn(
    'pointer-events-none fixed z-[var(--z-popover,60)]',
    kind === 'row' ? 'h-px' : 'w-px',
    'bg-[var(--fluid-accent,#6B97FF)]',
  );
export const tree = 'flex min-w-0 gap-1 items-center [[data-align=top]_&]:items-start';
export const expanderSlot = 'flex shrink-0 items-center [[data-align=top]_&]:h-[1lh]';
export const expanderSpace = 'w-6 shrink-0 h-6 [[data-align=top]_&]:h-[1lh]';
export const treeValue =
  'min-w-0 flex-1 [[data-lines="1"]_&]:truncate [[data-lines="2"]_&]:[&>span]:line-clamp-2';
export const expanderChevron =
  'flex transition-transform duration-160 ease-[cubic-bezier(0.22,1,0.36,1)] data-[expanded=true]:rotate-90 motion-reduce:transition-none';
export const treeGuide = (part: string, chevron: boolean, grouped: boolean) =>
  cn(
    'pointer-events-none absolute w-px bg-border left-[calc(var(--expander-pl)+11.5px)]',
    part === 'above'
      ? [
          'top-0',
          chevron
            ? 'bottom-[calc(50%+18px)] [[data-align=top]_&]:bottom-auto [[data-align=top]_&]:h-[max(0px,calc(var(--table-cell-py)+0.5lh-18px))]'
            : grouped
              ? '-bottom-px'
              : 'bottom-2',
        ]
      : [
          '-bottom-px',
          'top-[calc(50%+18px)] [[data-align=top]_&]:top-[calc(var(--table-cell-py)+0.5lh+18px)]',
        ],
  );
const plane =
  'pointer-events-none absolute top-[var(--view-top,0px)] left-[var(--view-left,0px)] w-[var(--view-width,100%)] h-[var(--view-height,100%)] overflow-hidden [clip-path:inset(var(--ff-head,0px)_0_0_0)]';
export const frozenParts = {
  'fade-plane': cn(plane, '-z-[1]'),
  'pin-plane': cn(plane, 'z-[11]'),
  ride: 'ff-ride absolute inset-0',
  'selection-fades': '',
  'hover-band': 'absolute inset-x-0 top-0 opacity-0',
  'pin-clip':
    'absolute inset-y-0 overflow-hidden data-[side=left]:left-0 data-[side=left]:w-(--pin-l) data-[side=right]:right-0 data-[side=right]:w-(--pin-r)',
  'pin-mirror': 'absolute left-0 top-0 h-0',
  'pin-hover':
    'absolute inset-y-0 bg-hover data-[side=left]:left-0 data-[side=left]:w-(--pin-l) data-[side=left]:rounded-l-[var(--data-table-head-radius)] data-[side=right]:right-0 data-[side=right]:w-(--pin-r) data-[side=right]:rounded-r-[var(--data-table-head-radius)]',
  // The box and grip the highlight carries, over frozen leading columns
  // (whose opaque cells hide the highlight's own): a band that follows the
  // highlight, its host as wide as the left frozen columns.
  'marker-band': 'absolute inset-0 [clip-path:inset(var(--ff-head,0px)_0_0_0)]',
  'marker-host':
    'absolute inset-y-0 left-(--ff-inset-l,0px) w-[calc(var(--pin-l,0px)-var(--ff-inset-l,0px))] overflow-hidden',
  // The selection and hover fills again over the bottom scroll fade,
  // between the frozen columns: only the rows' content fades, a selected or
  // hovered row keeps its fill. Masked by the fade's own gradient, so the
  // copy comes in as the fill under the fade goes out.
  'bottom-fills':
    'absolute inset-0 opacity-0 transition-opacity duration-80 group-data-more-below/scroll:opacity-100 [clip-path:inset(0_var(--pin-r,0px)_0_var(--pin-l,0px))] [mask-image:linear-gradient(to_top,black,transparent)] [mask-position:bottom] [mask-repeat:no-repeat] [mask-size:100%_var(--ff-fade,48px)]',
  'bottom-runs': '',
  'bottom-run': 'absolute inset-x-0 bg-[var(--active)]',
  'bottom-hover': 'absolute inset-x-0 top-0 bg-hover opacity-0',
  'fade-band':
    'absolute w-(--ff-fade,48px) opacity-0 data-[side=left]:left-(--pin-l,0px) data-[side=left]:bg-linear-to-r data-[side=right]:right-(--pin-r,0px) data-[side=right]:bg-linear-to-l from-active to-transparent [[data-part=hover-band]_&]:inset-y-0 [[data-part=hover-band]_&]:from-hover',
};
export const root =
  'group/data-table relative flex min-w-0 flex-col gap-2 text-[length:var(--fs-body)] leading-[var(--lh-body)] data-[size=compact]:text-[length:var(--fs-body-compact)] data-[size=compact]:leading-[var(--lh-body-compact)] data-[fill=true]:h-full data-[fill=true]:min-h-0 [--data-table-head-radius:8px] data-[radius=pill]:[--data-table-head-radius:20px] data-[radius=sharp]:[--data-table-head-radius:1px]';
export const frameClasses = (fill: boolean) =>
  cn('group/pin isolate w-full', fill && 'group/scroll min-h-0 flex-1');
export const element =
  'table-fixed min-w-max border-separate border-spacing-0 [&_td[data-column=select]]:touch-none [&_[data-column=select]+[data-column]]:pl-2 [&_tr[data-row-dragging]]:opacity-40! [&[data-measuring]_:is(th,td)]:w-auto! [&[data-measuring]_:is(th,td)]:max-w-none! [&[data-measuring]_*]:whitespace-nowrap! group-data-[fill=true]/data-table:[&>thead]:sticky group-data-[fill=true]/data-table:[&>thead]:top-0 group-data-[fill=true]/data-table:[&>thead]:z-30';
export const cell = cn(
  '[&[data-slot=table-head]]:text-muted-foreground [&[data-slot=table-cell]]:text-foreground relative [overflow-wrap:anywhere] align-middle group-data-[align=top]/data-table:align-top',
  '[--expander-pl:12px] group-data-[size=compact]/data-table:[--expander-pl:10px] [[data-column=select]+&]:[--expander-pl:8px] data-[tree]:overflow-visible!',
  'data-[pinned]:sticky data-[pinned]:z-[2] data-[pinned]:bg-[var(--surface,var(--background))] [&[data-slot=table-head][data-pinned]]:z-[4]',
  // Body cells clip their own text; a header's label clips itself, so the
  // header cell doesn't cut off the resize handle's half past its edge.
  '[&[data-slot=table-cell][data-lines="1"]]:truncate [&[data-slot=table-cell][data-lines="2"]]:overflow-hidden data-[lines=wrap]:whitespace-normal',
  // A one-line text editor cuts its own text short, and its raised field
  // shows past the cell, over its neighbours.
  'data-[text-editor]:overflow-visible!',
  'data-[pin-edge]:after:pointer-events-none data-[pin-edge]:after:absolute data-[pin-edge]:after:inset-y-0 data-[pin-edge]:after:w-px data-[pin-edge]:after:bg-foreground/[0.08] data-[pin-edge=left]:after:right-0 data-[pin-edge=left]:after:opacity-[var(--ff-pin,0)] data-[pin-edge=right]:after:left-0 data-[pin-edge=right]:after:opacity-[var(--ff-pin,0)]',
  'data-[column=actions]:[&>div]:flex data-[column=actions]:[&>div]:h-[1lh] data-[column=actions]:[&>div]:items-center data-[column=actions]:[&>div]:justify-end data-[column=actions]:px-1 data-[column=select]:pl-2 data-[column=select]:pr-1 data-[column=drag]:pl-1 data-[column=drag]:pr-0 data-[column=select]:border-b-transparent data-[column=drag]:border-b-transparent [[data-subrows-continue=true]>&]:border-b-transparent',
  'data-[column=select]:[&_[data-slot=checkbox-label]]:sr-only data-[column=select]:[&_[data-slot=checkbox-row]]:min-h-0 data-[column=select]:[&_[data-slot=checkbox-row]]:h-[1lh] data-[column=select]:[&_[data-slot=checkbox-row]]:p-0 data-[column=select]:[&_[data-slot=checkbox-row]]:gap-0',
  '[&_[data-slot=checkbox-item]]:opacity-0 data-[check-revealed=true]:[&_[data-slot=checkbox-item]]:opacity-100 [&_[data-slot=checkbox-item]:hover]:opacity-100 [[data-row-id]:focus-within_&_[data-slot=checkbox-item]]:opacity-100',
  '[&>[data-slot=input]]:h-[1lh] [&>[data-slot=input]]:min-h-0 [&>[data-slot=input]]:p-0 [&>[data-slot=input]]:border-0 [&>[data-slot=input]]:bg-transparent [&>[data-slot=input]]:shadow-none [&>[data-slot=input]:not(:focus)]:text-ellipsis',
  '[&>[data-slot=combobox-field]]:-my-(--table-cell-py) [&_[data-slot=combobox-chips]]:flex-nowrap [&_[data-slot=combobox-chips]]:overflow-hidden [&_[data-slot=combobox-input-wrapper]]:border-transparent [&_[data-slot=combobox-input-wrapper]]:bg-transparent [&_[data-slot=combobox-input-wrapper]]:shadow-none [&>[data-slot=select-field]]:-my-(--table-cell-py) [&_[data-slot=select-trigger]]:h-[calc(1lh+2*var(--table-cell-py))] [&_[data-slot=select-trigger]]:border-0 [&_[data-slot=select-trigger]]:p-0',
  '[[data-carried-check=false]_.is-active_&_[data-slot=checkbox-item]]:opacity-100 [:not([data-carry-box])>[data-table-root]_[data-slot=table-row].is-active>&[data-pinned]_[data-slot=checkbox-item]]:opacity-100 [[data-slot=table-row].is-active[data-selectable=false]_&_[data-slot=checkbox-item]]:opacity-100 [thead_tr:hover_&_[data-slot=checkbox-item]]:opacity-100 pointer-coarse:[&_[data-slot=checkbox-item]]:opacity-100',
  '[[data-context-open]>&]:bg-hover data-[dragged=true]:opacity-40',
);
export const toolbar = 'flex flex-wrap items-center justify-between gap-1 mb-1';
export const tools = 'contents';
/** The tools with a parent's own controls after them (upstream ToolsGroup). */
export const toolsGroup = 'flex min-w-0 flex-1 basis-72 items-center justify-end gap-1';
export const search =
  'relative block min-w-0 shrink w-56 max-w-full [&_[data-slot=input]]:pl-9 group-data-[size=compact]/data-table:[&_[data-slot=input]]:pl-7 [&_[data-slot=input]]:border-transparent [&_[data-slot=input]:focus]:bg-hover';
export const searchIcon =
  'pointer-events-none absolute top-1/2 z-[1] -translate-y-1/2 text-muted-foreground left-2.5 size-4 stroke-[1.5] group-data-[size=compact]/data-table:left-[7px] group-data-[size=compact]/data-table:size-3.5';
export const title =
  "text-[length:var(--fs-display)] leading-[var(--lh-display)] [font-variation-settings:'wght'_550,'opsz'_18] text-foreground group-data-[size=compact]/data-table:text-[length:var(--fs-display-compact)] group-data-[size=compact]/data-table:leading-[var(--lh-display-compact)] data-[leading=select]:pl-7 data-[leading=drag]:pl-5 data-[leading=both]:pl-12";
export const heading =
  'in-[[data-measuring]]:w-max group/heading relative flex min-w-0 items-center justify-between gap-0.5 [&>*]:min-w-0 [&>*]:max-w-full';
export const headerTrigger =
  'in-[[data-measuring]]:w-max group/sort inline-flex max-w-full cursor-pointer items-center gap-1 rounded-[4px] align-top outline-none transition-colors duration-80 aria-expanded:text-foreground data-[sorted=true]:text-foreground after:pointer-events-none after:absolute after:inset-x-0 after:top-0 after:bottom-px after:hidden after:border after:border-[color:var(--focus-ring,#6B97FF)] focus-visible:after:block after:rounded-[var(--data-table-head-radius)]';
export const headerLabel = 'inline-flex min-w-0 max-w-full items-center gap-1 truncate align-top';
export const sortGlyph = 'grid size-3.5 shrink-0 text-foreground [&_svg]:size-3.5';
export const sortArrow =
  'col-start-1 row-start-1 flex transition-[opacity,scale,filter] duration-80 data-[sort=none]:opacity-0 data-[sort=none]:scale-60 data-[sort=none]:blur-[4px]';
export const resize =
  'group/resize absolute inset-y-0 -right-1 z-20 w-2 cursor-col-resize touch-none select-none outline-none in-[th:last-child]:right-0';
export const resizeLine =
  'absolute inset-y-0 left-[3px] w-px transition-colors duration-80 in-[th:last-child]:left-auto in-[th:last-child]:right-0 bg-transparent group-hover/resize:bg-[var(--fluid-accent,#6B97FF)] group-focus-visible/resize:bg-[var(--focus-ring,#6B97FF)] group-data-resizing/resize:bg-[var(--fluid-accent,#6B97FF)]';

export const columnHandle =
  'absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover/heading:opacity-100 focus-visible:opacity-100';
/** Foldkit's tooltip trigger around a leading column's box or grip: the
 * pointer's hover target and the bubble's anchor. */
export const leadingTip = 'flex w-max items-center';
export const rowHandle =
  'opacity-0 transition-opacity duration-80 hover:opacity-100 focus-visible:opacity-100 [[data-row-id]:hover_&]:opacity-100';
export const text =
  'block in-[[data-lines="1"]]:overflow-x-clip in-[[data-lines="1"]]:text-ellipsis in-[[data-lines="1"]]:whitespace-nowrap in-[[data-lines="2"]]:line-clamp-2 in-[[data-lines=wrap]]:whitespace-normal [overflow-wrap:anywhere]';
export const dateEditor =
  'flex min-w-0 items-center -my-(--table-cell-py) -mx-2 group-data-[size=compact]/data-table:-mx-1.5 [&>[data-slot=date-picker]]:min-w-0 [&>[data-slot=date-picker]]:flex-1';
export const numberEditor =
  '[&_[data-slot=combobox-input-wrapper]]:-mx-2.5 group-data-[size=compact]/data-table:[&_[data-slot=combobox-input-wrapper]]:-mx-2 tabular-nums';
export const dateEditorMeasured =
  dateEditor + ' [&_[data-slot=date-picker-trigger]>span]:min-w-(--ff-date-w)';
export const linkField = 'min-w-0 cursor-text';
export const link = 'underline decoration-foreground/30 underline-offset-2';
export const badgeSlot = 'flex h-[1lh] items-center';
export const tags =
  'flex min-w-0 items-center gap-1 h-[1lh] overflow-x-clip [mask-image:linear-gradient(to_right,black_calc(100%-16px),transparent)] in-[[data-lines=wrap]]:-my-0.5 in-[[data-lines=wrap]]:h-auto in-[[data-lines=wrap]]:flex-wrap in-[[data-lines=wrap]]:[mask-image:none]';
export const tag =
  'inline-flex h-6 shrink-0 items-center rounded-md bg-hover px-2 text-foreground text-[length:var(--fs-caption)] group-data-[size=compact]/data-table:h-5 group-data-[size=compact]/data-table:text-[length:var(--fs-caption-compact)] group-data-[radius=sharp]/data-table:rounded-[1px] group-data-[radius=pill]/data-table:rounded-full';
export const pagination =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 tabular-nums text-muted-foreground [&>span]:pl-2 [&>div]:flex [&>div]:flex-wrap [&>div]:items-center [&>div]:gap-x-4 [&>div]:gap-y-2 [&>div]:whitespace-nowrap [&_[data-slot=select-trigger]]:w-auto [&_[data-slot=select-trigger]]:min-w-0 [&_[data-slot=select-trigger]]:gap-1 [&_[data-slot=select-trigger]]:px-2';
export const pageSize = 'flex items-center gap-1';
export const pageNavigation = pageSize;
export const selection =
  'absolute z-[var(--z-sticky,30)] origin-bottom [transform:translate(-50%,-100%)] flex items-center whitespace-nowrap gap-1 p-1 pl-5 data-[size=compact]:pl-4.5 rounded-xl data-[radius=sharp]:rounded-[1px] data-[radius=pill]:rounded-full bg-[var(--bar-bg)] text-[var(--bar-fg)] shadow-[var(--shadow-3)] [&[popover]]:inset-auto [&[popover]]:m-0 [&[popover]]:overflow-visible [--foreground:var(--bar-fg)] [--background:var(--bar-bg)] [--hover:color-mix(in_oklab,var(--bar-fg)_12%,transparent)] [--active:color-mix(in_oklab,var(--bar-fg)_20%,transparent)] [--muted-foreground:color-mix(in_oklab,var(--bar-fg)_65%,transparent)]';
export const selectionCount = 'relative inline-flex justify-end tabular-nums text-foreground';
export const selectionDigits = 'relative inline-flex justify-end';
export const actionShortcut = 'ml-1';
export const skeletonSlot = 'flex h-[1lh] items-center';
export const skeleton =
  'block h-2.5 rounded-[3px] bg-hover group-data-[radius=pill]/data-table:rounded-full group-data-[radius=sharp]/data-table:rounded-[1px]';
export const marker =
  'absolute inset-y-0 flex items-center transition-opacity duration-80 data-[shown=false]:opacity-0 group-data-[align=top]/data-table:bottom-auto group-data-[align=top]/data-table:h-9 group-[[data-align=top][data-size=compact]]/data-table:h-7';
export const markerGrip =
  'left-1 w-4 justify-center text-muted-foreground [&>svg]:size-4 group-data-[size=compact]/data-table:[&>svg]:size-3.5';
export const markerBox =
  'size-4 rounded-[5px] border-[1.5px] border-border group-data-[size=compact]/data-table:size-3.5 group-data-[size=compact]/data-table:rounded-[4px] group-data-[radius=sharp]/data-table:rounded-none';

export const pinEdgeClass = (edge: string) => (edge === 'left' ? 'ff-pin-l' : 'ff-pin-r');
export const fadeEdgeClass = (edge: string) => (edge === 'left' ? 'ff-fade-l' : 'ff-fade-r');
