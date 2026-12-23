export type IconName =
  | 'add'
  | 'arrow_back'
  | 'auto_awesome'
  | 'auto_stories'
  | 'book'
  | 'bookmark'
  | 'bookmark_added'
  | 'check_circle'
  | 'chevron_right'
  | 'close'
  | 'cloud_off'
  | 'dark_mode'
  | 'delete'
  | 'edit'
  | 'library_books'
  | 'light_mode'
  | 'menu_book'
  | 'pause'
  | 'person'
  | 'play_arrow'
  | 'progress_activity'
  | 'share'
  | 'spa'
  | 'stop'
  | 'sync_problem'
  | 'trending_up'

interface IconProps {
  name: IconName
  className?: string
  filled?: boolean
}

function renderPaths(name: IconName, filled: boolean) {
  switch (name) {
    case 'add':
      return <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    case 'arrow_back':
      return <path d="M19 12H5m6-6-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    case 'auto_awesome':
      return (
        <>
          <path d="M11 3l1.8 4.2L17 9l-4.2 1.8L11 15l-1.8-4.2L5 9l4.2-1.8L11 3z" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M18.5 14l.8 1.9L21 16.7l-1.7.8-.8 1.9-.8-1.9-1.7-.8 1.7-.8.8-1.9z" fill="currentColor" />
        </>
      )
    case 'auto_stories':
      return (
        <>
          <path d="M12 7c-2-1.5-5-2-8-1.5v12c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-12c-3-.5-6 0-8 1.5z" fill={filled ? 'currentColor' : 'none'} fillOpacity={filled ? 0.18 : 0} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M12 7v12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )
    case 'book':
      return (
        <>
          <path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5z" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
          {!filled && <path d="M8.5 3.5v17" stroke="currentColor" strokeWidth="1.6" />}
          {filled && <path d="M8.5 3.5v17" stroke="white" strokeOpacity="0.45" strokeWidth="1.6" />}
        </>
      )
    case 'bookmark':
      return <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.5L6 20V5a1 1 0 0 1 1-1z" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    case 'bookmark_added':
      return (
        <>
          <path d="M17 11.5V20l-5-3-5 3V5a1 1 0 0 1 1-1h6" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M15 6.5l1.7 1.7L20 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )
    case 'check_circle':
      return (
        <>
          <circle cx="12" cy="12" r="9" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
          <path d="m8.5 12.2 2.3 2.3 4.8-5" stroke={filled ? 'white' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )
    case 'chevron_right':
      return <path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    case 'close':
      return <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    case 'cloud_off':
      return (
        <>
          <path d="M4 4l16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M6.5 18H17a4 4 0 0 0 1.4-7.7M8.8 8.8A5 5 0 0 1 17 9.5M6.5 18a3.8 3.8 0 0 1-.8-7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )
    case 'dark_mode':
      return <path d="M19 14.8A7.5 7.5 0 0 1 9.2 5a7.5 7.5 0 1 0 9.8 9.8z" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    case 'delete':
      return (
        <>
          <path d="M4 7h16M9.5 4h5M7 7l1 12a1 1 0 0 0 1 .9h6a1 1 0 0 0 1-.9L17 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 11v5M14 11v5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </>
      )
    case 'edit':
      return (
        <>
          <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="m13.5 8.5 3 3" stroke="currentColor" strokeWidth="1.8" />
        </>
      )
    case 'library_books':
      return (
        <>
          <rect x="7" y="3.5" width="12.5" height="13.5" rx="1.5" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
          <path d="M4.5 7v11.5A2 2 0 0 0 6.5 20.5H17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M10.5 8h5.5M10.5 11.5h5.5" stroke={filled ? 'white' : 'currentColor'} strokeOpacity={filled ? 0.8 : 1} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )
    case 'light_mode':
      return (
        <>
          <circle cx="12" cy="12" r="4" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 2.5v2.2M12 19.3v2.2M4.7 4.7l1.6 1.6M17.7 17.7l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.7 19.3l1.6-1.6M17.7 6.3l1.6-1.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )
    case 'menu_book':
      return (
        <>
          <path d="M3 6.5c2.8-1 6-1 9 .5 3-1.5 6.2-1.5 9-.5v11.5c-2.8-1-6-1-9 .5-3-1.5-6.2-1.5-9-.5V6.5z" fill={filled ? 'currentColor' : 'none'} fillOpacity={filled ? 0.16 : 0} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M12 7v11.5M6 10.5c1.5-.3 3-.2 4 .3M18 10.5c-1.5-.3-3-.2-4 .3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )
    case 'pause':
      return (
        <>
          <rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" />
          <rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" />
        </>
      )
    case 'person':
      return (
        <>
          <circle cx="12" cy="8.2" r="3.5" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
          <path d="M5 19.5c.8-3.4 3.5-5.3 7-5.3s6.2 1.9 7 5.3" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )
    case 'play_arrow':
      return <path d="M8 5.5v13l10.5-6.5L8 5.5z" fill="currentColor" />
    case 'progress_activity':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
          <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )
    case 'share':
      return (
        <>
          <circle cx="18" cy="5.5" r="2.5" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
          <circle cx="6" cy="12" r="2.5" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
          <circle cx="18" cy="18.5" r="2.5" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
          <path d="M8.2 10.7 15.8 6.8M8.2 13.3l7.6 3.9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )
    case 'spa':
      return (
        <>
          <path d="M12 4.5c2.2 2.4 3.2 5.2 3.2 8 0 3.2-1.4 5.5-3.2 7-1.8-1.5-3.2-3.8-3.2-7 0-2.8 1-5.6 3.2-8z" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M12 19.5c-4.2-.2-7.2-2.6-8-6.5 3.1-.3 5.6 1 7.2 3.1M12 19.5c4.2-.2 7.2-2.6 8-6.5-3.1-.3-5.6 1-7.2 3.1" fill={filled ? 'currentColor' : 'none'} fillOpacity={filled ? 0.85 : 0} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        </>
      )
    case 'stop':
      return <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
    case 'sync_problem':
      return (
        <>
          <path d="M4.5 12a7.5 7.5 0 0 1 13-5.1L19.5 9M19.5 12a7.5 7.5 0 0 1-13 5.1L4.5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 8.5v4.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="15.8" r="1" fill="currentColor" />
        </>
      )
    case 'trending_up':
      return <path d="M4 16.5 9.5 11l3.5 3.5L20 7.5M15.5 7.5H20V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  }
}

export function Icon({ name, className = '', filled = false }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`.trim()}
    >
      {renderPaths(name, filled)}
    </svg>
  )
}
