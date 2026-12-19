const symbols={
  table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14.5h18M9 9v11M15 9v11"/>',
  figure:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.6"/><path d="m3 18 5-4 3 2 5-6 5 6"/>',
  text:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5"/>',
  upload:'<path d="M12 15V3m-5 5 5-5 5 5M4 14v4q0 2 2 2h12q2 0 2-2v-4"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v2q0 2 2 2h12q2 0 2-2v-2"/>',
  folder:'<path d="M3 7V5q0-1 1-1h6l2 3h8q1 0 1 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',
  play:'<path d="m8 5 11 7-11 7z"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  back:'<path d="M20 12H4m6-6-6 6 6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 11v6m4-6v6"/>',
  find:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.9v.2"/>',
  alert:'<path d="m10 5-8 14q0 1 1 1h18q1 0 1-1L14 5q-2-3-4 0zm2 4v5m0 3v.1"/>',
  sliders:'<path d="M3 7h7m4 0h7M3 17h10m4 0h4"/><circle cx="12" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
  list:'<path d="m3 6 1 1 2-2M10 6h11M3 12l1 1 2-2m4 1h11M3 18l1 1 2-2m4 1h11"/>',
  layers:'<path d="m3 8 9-5 9 5-9 5-9-5zm0 5 9 5 9-5M3 17l9 5 9-5"/>',
  expand:'<path d="M9 4H4v5M15 4h5v5M9 20H4v-5m11 5h5v-5"/>',
  data:'<path d="M4 4v16h16M8 15v-3m5 3V6m5 9V9"/>',
  paste:'<path d="M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6m-6 4h4"/>',
  ring:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
}
export const icon=(name,size=18)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">'+(symbols[name]||'')+'</svg>'
export const fileIcon=ext=>['csv','xlsx','tsv'].includes(ext)?'table':['md','txt','pdf','docx'].includes(ext)?'text':'figure'
export const issueIcon=kind=>({numbers:'table',images:'figure',text:'text',quality:'sliders'})[kind]||'info'
