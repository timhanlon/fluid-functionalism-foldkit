export const panel = `group/playground relative w-full text-site-body text-foreground transition-opacity duration-150 data-[shown=false]:opacity-0 data-[shown=false]:pointer-events-none data-[placement=rail]:pt-8 data-[placement=inline]:-mx-2 data-[placement=inline]:w-auto [&_h3]:px-2 [&_h3]:pb-1 [&_h3]:pt-2 [&_h3]:text-site-body [&_h3]:text-foreground [&_h3]:[font-variation-settings:'wght'_550,'opsz'_18] [&_hr]:my-2 [&_hr]:mx-2 [&_hr]:h-px [&_hr]:shrink-0 [&_hr]:border-0 [&_hr]:bg-border`;
export const heading =
  'flex h-8 items-center justify-between pl-2 [&_h2]:text-site-caption [&_h2]:text-foreground';
export const hairline = 'mb-1 mx-2 h-px shrink-0 bg-border';
export const rows = 'relative flex flex-col [&_.play-row:hover]:bg-transparent';
export const field =
  'flex items-center justify-between pl-2 data-[disabled=true]:opacity-40 data-[disabled=true]:pointer-events-none [&>span]:text-site-body [&>span]:text-muted-foreground [&_[data-slot=select-trigger]]:relative [&_[data-slot=select-trigger]]:z-10 [&_[data-slot=select-trigger]]:min-w-0 [&_[data-slot=select-trigger]]:w-auto [&_[data-slot=select-trigger]]:px-2 [&_[data-slot=select-trigger]]:text-site-body [&_[data-slot=select-trigger]:hover]:bg-transparent';
export const switchRow =
  'play-row w-full min-h-7 flex-row-reverse justify-between px-2 [&_[data-slot=switch-label]]:mr-auto';
export const search =
  'flex h-8 items-center gap-2 pl-2 pr-0.5 text-muted-foreground focus-within:text-foreground group-data-[searchable=false]/playground:hidden [&_[data-slot=input]]:h-full [&_[data-slot=input]]:min-w-0 [&_[data-slot=input]]:w-0 [&_[data-slot=input]]:flex-1 [&_[data-slot=input]]:bg-transparent [&_[data-slot=input]]:text-site-body [&_[data-slot=input]]:text-foreground [&_[data-slot=input]]:outline-none [&_[data-slot=input]]:border-0 [&_[data-slot=input]]:shadow-none [&_[data-slot=input]]:p-0 pointer-coarse:[&_[data-slot=input]]:text-[16px]';
export const searchClear =
  'flex size-7 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:bg-hover hover:text-foreground outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)] rounded-lg group-data-[radius=pill]/playground:rounded-[20px] group-data-[radius=sharp]/playground:rounded-[1px]';
export const noMatches =
  'px-2 py-2 text-site-body text-muted-foreground group-data-[searchable=false]/playground:hidden group-data-[search-empty=false]/playground:hidden';
export const shuffle =
  'mr-0.5 flex h-7 items-center gap-1.5 px-1.5 text-muted-foreground hover:text-foreground hover:bg-hover transition-colors duration-80 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)] [&_svg]:size-4 pointer-coarse:[&_kbd]:hidden';
export const copyPrompt = 'self-start xl:group-data-[placement=rail]/playground:w-full';
