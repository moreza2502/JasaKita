// Dipakai di server (layout) dan client (ThemeToggle). Jangan beri 'use client'.
export const THEME_KEY = 'jasakita-theme';
export const THEME_COLOR = { light: '#F4F7F5', dark: '#111A18' };
export const THEME_INIT = `try{var t=localStorage.getItem('${THEME_KEY}');var d=t==='dark';if(d)document.documentElement.classList.add('dark');var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',d?'${THEME_COLOR.dark}':'${THEME_COLOR.light}')}catch(e){}`;
