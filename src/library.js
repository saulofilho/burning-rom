// What was on drive C in 1999. Every band, song and file here is made up.
const m = (artist, title, min, sec, style, bpm) => ({ kind: 'audio', id: `${artist}/${title}`, title: `${artist} - ${title}`, name: `${artist} - ${title}.mp3`, dur: min * 60 + sec, style, bpm });
export const MUSIC = [
  m('Modem Choir', 'Carrier Lost', 3, 42, 'ballad', 76),
  m('The Beige Towers', 'Turbo Button', 2, 58, 'rock', 152),
  m('DJ Vesuvius', 'Pompeii 79 (Extended Mix)', 9, 12, 'dance', 138),
  m('Aqueduct', 'Lead Pipes', 4, 21, 'rock', 104),
  m('Dial & Tone', "Don't Pick Up the Phone", 3, 33, 'dance', 128),
  m('Lyre Lyre', 'Emperor of Karaoke', 4, 4, 'ballad', 88),
  m('Jumper Settings', 'Master / Slave / Cable Select', 5, 17, 'chip', 132),
  m('Seventeen Popups', 'Close Me', 2, 26, 'rock', 176),
  m('Colonnade', 'Marble at Night', 6, 48, 'ballad', 68),
  m('Unknown Artist', 'Track 01', 3, 15, 'chip', 120),
  m('Shareware Saints', 'Thirty Day Trial', 3, 51, 'chip', 144),
  m('Vestal Vixens', 'Keep the Fire On', 4, 36, 'dance', 134),
  m('Papercone', 'Subwoofer Under the Desk', 5, 5, 'dance', 122),
  m('Slow Etruscans', 'All Roads', 7, 30, 'ballad', 72),
  m('Scart Lead', 'Channel 3 or 4', 3, 8, 'chip', 160),
  m('The Forum Posters', 'First!!!', 1, 47, 'rock', 190),
  m('Nightly Defrag', 'Little Blue Squares', 8, 2, 'chip', 98),
];
const t = (name, body) => ({ kind: 'data', id: `file/${name}`, title: name, name, body, size: new Blob([body]).size });
export const FILES = [
  t('homework_final.txt', 'THE FALL OF ROME\r\nby me\r\n\r\nRome was not built in a day but it burned for about nine.\r\nThe emperor probably did not play the fiddle, because the\r\nfiddle was not invented for another thousand years or so.\r\n\r\n(word count: 38. teacher said 500.)\r\n'),
  t('homework_final_FINAL2.txt', 'THE FALL OF ROME\r\nby me\r\n\r\nRome was very, very, very, very, very big.\r\n'),
  t('mix for ana - tracklist.txt', 'SIDE A\r\n1. the one from the bus\r\n2. the one you hated and then liked\r\n3. the slow one. do not skip the slow one\r\n\r\nPS there is something after the last song.\r\nleave it running.\r\n'),
  t('cheats.txt', 'GOD MODE ....... hold LEFT while the logo burns\r\nALL WEAPONS .... there are no weapons\r\nLEVEL SKIP ..... ask your cousin\r\n'),
  t('chat log 1999-08-14.txt', '<pizza_rat> u there\r\n<you> yes but dont talk to me\r\n<pizza_rat> why\r\n<you> burning a cd\r\n<pizza_rat> oh ok\r\n<pizza_rat> what cd\r\n<you> STOP\r\n'),
  t('guestbook.html', '<html><body bgcolor="#000000" text="#ff6600">\r\n<center><h1>~* sign my guestbook *~</h1>\r\n<p>you are visitor number 000017</p>\r\n<p>best viewed in 800x600</p></center>\r\n</body></html>\r\n'),
  t('serial.txt', 'nice try\r\n'),
  t('definitely_a_song.mp3.exe', 'This program cannot be run in any mode. It is a text file.\r\n'),
];
export const byId = id => MUSIC.find(x => x.id === id) || FILES.find(x => x.id === id);
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const bytes = n => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
