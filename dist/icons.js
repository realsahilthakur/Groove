const icons={
 spotify:'<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M12 0a12 12 0 1 0 0 24 12 12 0 1 0 0-24ZM17.5 17.3a.75.75 0 0 1-1 .26c-2.84-1.74-6.43-2.13-10.65-1.16a.75.75 0 1 1-.34-1.46c4.62-1.06 8.57-.6 11.75 1.35a.75.75 0 0 1 .24 1.01Zm1.5-3.35a.94.94 0 0 1-1.29.31c-3.24-2-8.18-2.58-12-1.42a.94.94 0 0 1-.54-1.8c4.37-1.33 9.82-.68 13.53 1.6a.94.94 0 0 1 .3 1.31Zm.14-3.44C15.25 8.2 8.85 8 5.14 9.13A1.13 1.13 0 1 1 4.49 7c4.28-1.3 11.36-1.05 15.8 1.57a1.13 1.13 0 0 1-1.15 1.94Z"/>',
 gear:'<path d="m10 2-.6 2.2-2.1 1.2-2.2-.6-2 3.5 1.6 1.6v3.8l-1.6 1.8 2 3.5 2.3-.5 2 1.2.6 2.3h4l.6-2.3 2-1.2 2.3.5 2-3.5-1.6-1.8V10l1.6-1.7-2-3.5-2.2.6-2.1-1.2L14 2z"/><circle cx="12" cy="12" r="3.4"/>',
 full:'<path d="M3 9V4a1 1 0 0 1 1-1h5m6 0h5a1 1 0 0 1 1 1v5m0 6v5a1 1 0 0 1-1 1h-5m-6 0H4a1 1 0 0 1-1-1v-5"/>',
 minimize:'<path d="M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6"/>',
 plus:'<circle cx="12" cy="12" r="9.5"/><path d="M7.7 12h8.6M12 7.7v8.6"/>',
 saved:'<circle cx="12" cy="12" r="9.5"/><path d="m7.8 12 2.7 2.8 5.9-6"/>',
 shuffle:'<path d="M3 5.8h2c6.3 0 7.3 12.4 13 12.4h3m-3.5-3.5L21 18.2l-3.5 3.5m-14.5-3.5h2c1.9 0 3.3-1.2 4.8-3.2m3.7-6.1c1.3-1.9 2.6-3.1 4.5-3.1h3m-3.5-3.5L21 5.8l-3.5 3.5"/>',
 repeat:'<path d="M3 11V9.3A3.3 3.3 0 0 1 6.3 6H20l-3.5-3.5M20 6l-3.5 3.5M21 13v1.7a3.3 3.3 0 0 1-3.3 3.3H4l3.5 3.5M4 18l3.5-3.5"/>',
 one:'<path d="M3 11V9.3A3.3 3.3 0 0 1 6.3 6H20l-3.5-3.5M20 6l-3.5 3.5M21 13v1.7a3.3 3.3 0 0 1-3.3 3.3H4l3.5 3.5M4 18l3.5-3.5M11 11l1.5-1.5v5"/>',
 play:'<path fill="currentColor" stroke="none" d="M6 4.5c0-1.6 1.2-2.1 2.5-1.3l12.1 7.4c1.2.75 1.2 2.05 0 2.8L8.5 20.8C7.2 21.6 6 21.1 6 19.5z"/>',
 pause:'<g fill="currentColor" stroke="none"><rect x="5" y="3" width="5" height="18" rx="1.5"/><rect x="14" y="3" width="5" height="18" rx="1.5"/></g>',
 next:'<path fill="currentColor" stroke="none" d="M4 5c0-1.45 1.15-1.9 2.3-1.15l10.4 6.95c.95.6.95 1.8 0 2.4L6.3 20.15C5.15 20.9 4 20.45 4 19z"/><path d="M19.2 4.8v14.4" stroke-width="3"/>',
 computer:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4M8 21h8"/>',
 phone:'<rect x="6" y="1.6" width="12" height="20.8" rx="2.5"/><path d="M11 19h2"/>',
 speaker:'<rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><circle cx="12" cy="6" r=".8"/>',
 down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 5 7 7-7 7"/>',left:'<path d="m15 5-7 7 7 7"/>',
 volume:'<path d="M3 9h4l5-4.5v15L7 15H3zM16 9a4.4 4.4 0 0 1 0 6m3-9a8.5 8.5 0 0 1 0 12"/>',
 mute:'<path d="M3 9h4l5-4.5v15L7 15H3zM16 9.5l5 5m0-5-5 5"/>',
 x:'<path d="m6 6 12 12M6 18 18 6"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16H3V5a2 2 0 0 1 2-2h11v1"/>',
 check:'<path d="m4 12 5 5L20 6"/>'
};
icons.prev='<g transform="translate(24) scale(-1 1)">'+icons.next+'</g>';
export const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
export function decorate(){document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))}
