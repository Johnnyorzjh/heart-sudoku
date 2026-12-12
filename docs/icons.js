const paths = {
  trophy: '<path d="M6.5 4h11v5c0 4-2 6.5-5.5 6.5S6.5 13 6.5 9zM6.5 6H3v1.5C3 11 5 12 7 12m10 0c2 0 4-1 4-4.5V6h-3.5M12 15.5V20m-4 1h8"/>',
  settings: '<circle cx="12" cy="12" r="3.1"/><path d="m10 2-.6 2.2-2 .9-2.1-1-2 3.5L5 9.3v2.2l-1.8 1.4 1.6 3.7 2.4-.2 1.6 1.5.2 2.3 4 .8 1-2.1 2.1-.7 2 1.1 2.5-3.3-1.4-1.8.3-2.2 2-1.2-1.3-3.9-2.4.1L16 5.4V3Z" transform="translate(-.4 .45)"/>',
  tiles: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.5"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.5"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.5"/><rect x="14" y="14" width="6.5" height="6.5" rx="1.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l3.5 2"/>',
  pause: '<path stroke-width="3" d="M8.5 6v12M15.5 6v12"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  undo: '<path d="M9 5 3 11l6 6M3.5 11H14c4 0 6.5 2.5 6.5 6v2"/>',
  eraser: '<path d="M5 11 14 2.5a2 2 0 0 1 2.7 0L22 8a2 2 0 0 1 0 2.6l-9.7 9.7H7.5l-5.3-5.2a2 2 0 0 1 0-2.7zM6 10l9 8.5m-4 1.8h10"/>',
  pencil: '<path d="m3 21 1.1-5L17.8 2.6a1.3 1.3 0 0 1 1.9.1l1.6 1.6a1.3 1.3 0 0 1 0 1.9L8 19.8zM15.3 5.2l3.6 3.6M14 21h7"/>',
  bulb: '<path d="M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8Zm1 4h4m-2-4v-6M9.7 9.5l2.3 2 2.3-2"/>',
  cloud: '<path d="M6.5 18.5a5 5 0 0 1-.8-9.9 6.4 6.4 0 0 1 12.5 1.3 4.3 4.3 0 0 1-.4 8.6Z"/>',
  ready: '<path d="M6.5 18.5a5 5 0 0 1-.8-9.9 6.4 6.4 0 0 1 12.5 1.3 4.3 4.3 0 0 1-.4 8.6Z"/><path d="m9 12.5 2 2 4-4"/>',
  book: '<path d="M12 6c-2-2-6-2.5-10-1.5v14c4-1 8-.5 10 1.5 2-2 6-2.5 10-1.5v-14C18 3.5 14 4 12 6v14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  restart: '<path d="M3.8 10a8.5 8.5 0 1 1 1 7M3.8 4v6h6"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2.4"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  heart: '<path fill="currentColor" stroke="none" d="M12 21S2 15 2 8.6A5.5 5.5 0 0 1 12 5.4a5.5 5.5 0 0 1 10 3.2C22 15 12 21 12 21Z"/>'
};
export const icon = name => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
