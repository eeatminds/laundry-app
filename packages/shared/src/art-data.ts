// Our own drawings, as plain SVG text. Each one is 120 x 120 unless it says otherwise.

const g = (id: string, a: string, b: string, dir = 'x1="0" y1="0" x2="0.35" y2="1"') => `<linearGradient id="${id}" ${dir}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const art = (defs: string, body: string, box = '0 0 120 120') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><defs>${defs}</defs>${body}</svg>`;
const ground = (rx = 38, cy = 108) => `<ellipse cx="60" cy="${cy}" rx="${rx}" ry="5" fill="#131A3A" opacity="0.10"/>`;
const hook = '<path d="M60 33v-7c5-1 8-4 8-8a7.500 7.500 0 0 0-15 0" fill="none" stroke="#C98A3A" stroke-width="3.500" stroke-linecap="round"/>';

export const ART: Record<string, string> = {
  fold: art(
    g('fo1', '#5B73F2', '#2438C9') + g('fo2', '#FFD27A', '#F0992A') + g('fo3', '#FFFFFF', '#D5DDF8') + g('fo4', '#46C7B8', '#148A7E'),
    ground(44) +
    '<rect x="17" y="84" width="86" height="22" rx="10" fill="url(#fo4)"/><path d="M27 90h70M27 98h70" stroke="#0E6F65" stroke-width="2" opacity=".35" stroke-linecap="round"/><path d="M27 84.500h66" stroke="#A7F0E6" stroke-width="2" opacity=".7" stroke-linecap="round"/>' +
    '<rect x="21" y="64" width="78" height="22" rx="10" fill="url(#fo2)"/><path d="M31 71h62M31 79h62" stroke="#A8640B" stroke-width="2" opacity=".3" stroke-linecap="round"/><path d="M31 64.500h58" stroke="#FFF0CC" stroke-width="2" opacity=".8" stroke-linecap="round"/>' +
    '<rect x="19" y="44" width="82" height="22" rx="10" fill="url(#fo1)"/><path d="M29 51h66M29 59h66" stroke="#111C7A" stroke-width="2" opacity=".3" stroke-linecap="round"/><path d="M29 44.500h62" stroke="#B8C4FF" stroke-width="2" opacity=".8" stroke-linecap="round"/>' +
    '<path d="M30 24c10-5 50-5 60 0l6 20a4 4 0 0 1-4 5H28a4 4 0 0 1-4-5z" fill="url(#fo3)"/><path d="M46 21l14 10 14-10 3 5-12 13-5-5-5 5-12-13z" fill="#B9C6F2"/><path d="M60 35v13" stroke="#9FB0EA" stroke-width="2"/><circle cx="60" cy="41" r="1.700" fill="#7F92D8"/>',
  ),
  shirt: art(
    g('sh1', '#FFFFFF', '#C9D4F7') + g('sh2', '#7F95FF', '#3348D8'),
    ground(30) + hook +
    '<path d="M34 41l26-11 26 11" fill="none" stroke="#C98A3A" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M44 33l16 8 16-8 25 14-8 21-11-5v39a5 5 0 0 1-5 5H43a5 5 0 0 1-5-5V63l-11 5-8-21z" fill="url(#sh2)"/>' +
    '<path d="M82 63v39a5 5 0 0 1-5 5H67c6-14 8-30 6-52z" fill="#1B2BA6" opacity=".28"/><path d="M38 63l-1-12M82 63l1-12" stroke="#1B2BA6" stroke-width="2" opacity=".5" stroke-linecap="round"/>' +
    '<path d="M44 32l16 10-9 12-11-17zM76 32L60 42l9 12 11-17z" fill="url(#sh1)"/><path d="M60 44v62" stroke="#1B2BA6" stroke-width="1.800" opacity=".45"/>' +
    '<circle cx="63.500" cy="62" r="1.900" fill="#fff"/><circle cx="63.500" cy="76" r="1.900" fill="#fff"/><circle cx="63.500" cy="90" r="1.900" fill="#fff"/><path d="M68 62h10v9a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3z" fill="#fff" opacity=".28"/><path d="M29 60l-6-14" stroke="#fff" stroke-width="2.500" opacity=".5" stroke-linecap="round"/>',
  ),
  tshirt: art(
    g('ts1', '#FFC65C', '#EE8E1F'),
    ground(30) + '<path d="M43 24c4 9 30 9 34 0l24 13-8 22-12-5v44a5 5 0 0 1-5 5H44a5 5 0 0 1-5-5V54l-12 5-8-22z" fill="url(#ts1)"/><path d="M81 54v44a5 5 0 0 1-5 5H64c8-14 11-34 9-55z" fill="#A8590A" opacity=".18"/>' +
    '<path d="M43 24c4 9 30 9 34 0l-5-2c-4 5-20 5-24 0z" fill="#FFF3D6"/><path d="M39 66h42v11H39z" fill="#fff" opacity=".85"/><path d="M39 80h42v4H39z" fill="#fff" opacity=".6"/><path d="M27 47l-3-7M93 47l3-7" stroke="#fff" stroke-width="2.500" opacity=".6" stroke-linecap="round"/>',
  ),
  iron: art(
    g('ir1', '#6E86FF', '#2438C9') + g('ir2', '#FFFFFF', '#B9C3E2') + g('ir3', '#FFD27A', '#F0992A'),
    '<ellipse cx="62" cy="104" rx="44" ry="5" fill="#131A3A" opacity=".10"/><g fill="#DDE5FF"><circle cx="24" cy="40" r="7"/><circle cx="33" cy="30" r="9"/><circle cx="43" cy="22" r="5.500"/><circle cx="16" cy="54" r="5"/></g>' +
    '<path d="M46 56c0-16 8-22 22-22h18a11 11 0 0 1 11 11v12" fill="none" stroke="#131A3A" stroke-width="10" stroke-linecap="round"/><path d="M52 45c2-4 6-6 14-6h18" fill="none" stroke="#5A6699" stroke-width="2.500" stroke-linecap="round"/>' +
    '<path d="M14 90c3-24 22-36 50-36h30a8 8 0 0 1 8 7l5 29z" fill="url(#ir1)"/><path d="M70 54h24a8 8 0 0 1 8 7l5 29H82z" fill="#16228F" opacity=".35"/><path d="M26 82c4-12 15-19 31-20" fill="none" stroke="#C8D2FF" stroke-width="3" stroke-linecap="round" opacity=".85"/>' +
    '<circle cx="80" cy="73" r="9" fill="url(#ir3)"/><path d="M80 73l4-5" stroke="#7A4A06" stroke-width="2.500" stroke-linecap="round"/><path d="M10 90h100a3 3 0 0 1 3 3c0 5-4 8-9 8H17c-5 0-9-3-9-8 0-2 0-3 2-3z" fill="url(#ir2)"/>',
  ),
  suit: art(
    g('su1', '#3C4A86', '#131A3A') + g('su2', '#FFD27A', '#EE8E1F') + g('su3', '#FFFFFF', '#D5DDF8'),
    ground(32) + hook + '<path d="M43 33h34l3 40H40z" fill="url(#su3)"/><path d="M56 40h8l2 6-3 5 4 27-7 8-7-8 4-27-3-5z" fill="url(#su2)"/>' +
    '<path d="M43 32C32 36 24 40 20 47l1 48 11 2v4a6 6 0 0 0 6 6h22V88z" fill="url(#su1)"/><path d="M77 32c11 4 19 8 23 15l-1 48-11 2v4a6 6 0 0 1-6 6H60V88z" fill="url(#su1)"/><path d="M77 32c11 4 19 8 23 15l-1 48-11 2v4a6 6 0 0 1-6 6H72c8-20 12-44 5-75z" fill="#0A0F28" opacity=".35"/>' +
    '<path d="M43 32l-9 22 8 3-5 5 23 28zM77 32l9 22-8 3 5 5-23 28z" fill="#4C5B9E"/><path d="M32 97V64M88 97V64" stroke="#0A0F28" stroke-width="2" opacity=".5"/><circle cx="65" cy="95" r="2" fill="#FFD27A"/><path d="M75 68l8-2" stroke="#F6AE2D" stroke-width="3" stroke-linecap="round"/>',
  ),
  dress: art(
    g('dr1', '#FF9DAE', '#D9415F'),
    ground(34) + hook + '<path d="M46 32l4-2c3 9 17 9 20 0l4 2 3 27 20 40c-20 10-54 10-74 0l20-40z" fill="url(#dr1)"/><path d="M74 32l3 27 20 40c-8 4-17 6-27 7 6-24 6-44 1-68z" fill="#8F1C33" opacity=".22"/><path d="M43 59c10 5 24 5 34 0" stroke="#FFE1E6" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M45 66l-9 34M60 68v38M75 66l9 34" stroke="#8F1C33" stroke-width="2" opacity=".28" stroke-linecap="round"/><circle cx="60" cy="61" r="3.500" fill="#fff"/>',
  ),
  saree: art(
    g('sa1', '#F0607A', '#A81C46') + g('sa2', '#FFE09A', '#E2A02B') + g('sa3', '#2FB5A6', '#0C776D'),
    ground(40) + '<rect x="20" y="40" width="80" height="62" rx="9" fill="url(#sa1)"/><path d="M20 58h80M20 74h80" stroke="#7D0F31" stroke-width="2" opacity=".35"/><path d="M80 40h11a9 9 0 0 1 9 9v44a9 9 0 0 1-9 9H80z" fill="url(#sa2)"/><path d="M85 48v46M94 50v42" stroke="#A66A0C" stroke-width="1.800" stroke-dasharray="3 4" opacity=".75"/>' +
    '<path d="M24 26h56a6 6 0 0 1 5 9L62 74a7 7 0 0 1-12 0L22 36a6 6 0 0 1 2-10z" fill="url(#sa3)"/><path d="M27 31h50L56 68z" fill="none" stroke="#FFE09A" stroke-width="3" stroke-linejoin="round"/><g fill="#FFE09A"><circle cx="46" cy="40" r="2.600"/><circle cx="60" cy="40" r="2.600"/><circle cx="53" cy="50" r="2.600"/></g><g fill="#FFD2DA" opacity=".9"><circle cx="32" cy="84" r="2.400"/><circle cx="46" cy="90" r="2.400"/><circle cx="60" cy="84" r="2.400"/><circle cx="73" cy="91" r="2.400"/></g>',
  ),
  trousers: art(
    g('tr1', '#5E77E8', '#22318F'),
    ground(28) + '<path d="M38 16h44a4 4 0 0 1 4 4l7 80a5 5 0 0 1-5 5H72a5 5 0 0 1-5-4l-7-46-7 46a5 5 0 0 1-5 4H32a5 5 0 0 1-5-5l7-80a4 4 0 0 1 4-4z" fill="url(#tr1)"/><path d="M86 20l7 80a5 5 0 0 1-5 5H78c2-30 0-58-6-89h10a4 4 0 0 1 4 4z" fill="#0F1A66" opacity=".32"/><path d="M35 16h50v9H34z" fill="#8296F2"/><path d="M60 25v26M42 32c0 7-4 10-9 11M78 32c0 7 4 10 9 11" stroke="#111C7A" stroke-width="2" fill="none" opacity=".55" stroke-linecap="round"/><path d="M29 97h22M69 97h22" stroke="#A9B8FF" stroke-width="2" stroke-dasharray="3 3"/><circle cx="60" cy="20.500" r="2.200" fill="#FFD27A"/>',
  ),
  jacket: art(
    g('ja1', '#B5733F', '#6A3A17'),
    ground(32) + '<path d="M46 20l14 8 14-8c12 4 20 9 24 17l5 54-13 3-5-36v45a4 4 0 0 1-4 4H39a4 4 0 0 1-4-4V58l-5 36-13-3 5-54c4-8 12-13 24-17z" fill="url(#ja1)"/><path d="M74 20c12 4 20 9 24 17l5 54-13 3-5-36v45a4 4 0 0 1-4 4H68c9-26 11-54 6-87z" fill="#3B1D08" opacity=".3"/><path d="M46 20l14 12-10 14-11-19zM74 20L60 32l10 14 11-19z" fill="#D9995F"/><path d="M60 34v73" stroke="#FFE0B0" stroke-width="2.500" stroke-dasharray="2 2"/><path d="M42 74h11M67 74h11" stroke="#3B1D08" stroke-width="3" stroke-linecap="round" opacity=".6"/>',
  ),
  bed: art(
    g('be1', '#7F95FF', '#2F43D4') + g('be2', '#FFFFFF', '#D0D9F6') + g('be3', '#FFD27A', '#EE8E1F'),
    ground(46) + '<rect x="13" y="66" width="94" height="39" rx="13" fill="url(#be1)"/><path d="M13 85c18 5 76 5 94 0" stroke="#17248F" stroke-width="2.500" fill="none" opacity=".45"/><path d="M30 72l10 10 10-10 10 10 10-10 10 10 10-10M30 92l10 9 10-9 10 9 10-9 10 9 10-9" stroke="#DCE3FF" stroke-width="2" fill="none" opacity=".6" stroke-linejoin="round"/>' +
    '<rect x="17" y="54" width="86" height="17" rx="8.500" fill="url(#be3)"/><path d="M26 62h68" stroke="#A8640B" stroke-width="2" opacity=".3" stroke-linecap="round"/><path d="M27 52c-9-12-6-27 6-27 16-5 38-5 54 0 12 0 15 15 6 27-10 5-56 5-66 0z" fill="url(#be2)"/><path d="M35 46c14 4 36 4 50 0" stroke="#A9B7E8" stroke-width="2.500" fill="none" stroke-linecap="round"/><path d="M36 33c4-2 9-3 13-3" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
  ),
  towels: art(
    g('to1', '#FFFFFF', '#CBD6F5') + g('to2', '#FFE3A8', '#F3B44A') + g('to3', '#A8B7FF', '#5A70EE'),
    ground(46) +
    [[36, 82, 'to1', '#8FA0DC'], [84, 82, 'to3', '#2A3DBE'], [60, 45, 'to2', '#B97814']].map(([x, y, f, s]) => `<circle cx="${x}" cy="${y}" r="24" fill="url(#${f})"/><path d="M${Number(x) + 17} ${y}a17 17 0 1 1-17-17 13 13 0 1 1-10 21 9 9 0 1 0 12-14" fill="none" stroke="${s}" stroke-width="2.600" stroke-linecap="round" opacity=".75"/>`).join(''),
  ),
  sheet: art(
    g('st1', '#FFFFFF', '#CFD9F7') + g('st2', '#A8B7FF', '#5A70EE'),
    ground(44) + '<path d="M22 82c0-8 6-11 12-11h62a8 8 0 0 1 0 0v26a8 8 0 0 1-8 8H32a11 11 0 0 1-10-11z" fill="url(#st2)"/><path d="M96 71H34a11 11 0 0 0 0 22h62z" fill="#C3CEFF"/><path d="M22 52c0-8 6-13 14-13h58v32H34c-7 0-12-6-12-12z" fill="url(#st1)"/><path d="M94 39H35a10 10 0 0 0 0 20h59z" fill="#fff"/><path d="M36 49h50M36 82h52" stroke="#A9B7E8" stroke-width="2.500" stroke-linecap="round"/><path d="M84 39v32M88 71v34" stroke="#F6AE2D" stroke-width="4"/>',
  ),
  curtain: art(
    g('cu1', '#46C7B8', '#0F7F74'),
    '<path d="M12 18h96" stroke="#C98A3A" stroke-width="6" stroke-linecap="round"/><circle cx="12" cy="18" r="6" fill="#E0A957"/><circle cx="108" cy="18" r="6" fill="#E0A957"/><path d="M18 20h38c0 26-6 40-22 48 4 12 4 26 2 38H18z" fill="url(#cu1)"/><path d="M102 20H64c0 26 6 40 22 48-4 12-4 26-2 38h18z" fill="url(#cu1)"/><path d="M27 22v82M37 22c0 20-3 30-9 44M47 22c-1 18-6 30-17 42M93 22v82M83 22c0 20 3 30 9 44M73 22c1 18 6 30 17 42" stroke="#075E55" stroke-width="2" opacity=".45" fill="none"/><path d="M17 64c8 5 14 6 20 3M103 64c-8 5-14 6-20 3" stroke="#FFD27A" stroke-width="5" stroke-linecap="round" fill="none"/>',
  ),
  shoe: art(
    g('so1', '#6E86FF', '#2438C9') + g('so2', '#FFFFFF', '#CBD5F2') + g('so3', '#FFD27A', '#EE8E1F'),
    '<ellipse cx="60" cy="98" rx="50" ry="5" fill="#131A3A" opacity=".10"/><path d="M14 82c-3-16-1-30 4-38 3-4 7-3 9 1 4 7 14 7 19 0 2-3 6-4 9-1l20 18c9 6 27 4 32 20z" fill="url(#so1)"/><path d="M80 65c10 3 23 4 27 17H82c-6-5-7-11-2-17z" fill="#EEF1FC"/><path d="M14 82c-3-16-1-30 4-38 3-4 7-3 9 1 2 3 4 5 8 5-6 10-7 21-5 32z" fill="#16228F" opacity=".35"/>' +
    '<path d="M54 50l-9 9M62 57l-9 9M70 64l-9 9" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M33 82c4-10 13-14 24-13l-10 13z" fill="url(#so3)"/><path d="M11 81h98a3 3 0 0 1 3 3c0 7-5 12-12 12H22c-8 0-13-5-13-12a3 3 0 0 1 2-3z" fill="url(#so2)"/><path d="M12 88h97" stroke="#9AA9DB" stroke-width="2"/>',
  ),
  handbag: art(
    g('hb1', '#F0725C', '#B23A2A') + g('hb2', '#FFE09A', '#E2A02B'),
    ground(40) + '<path d="M40 50V38c0-26 40-26 40 0v12" fill="none" stroke="#8E2D20" stroke-width="6" stroke-linecap="round"/><path d="M26 48h68a5 5 0 0 1 5 4l6 46a7 7 0 0 1-7 8H22a7 7 0 0 1-7-8l6-46a5 5 0 0 1 5-4z" fill="url(#hb1)"/><path d="M94 48a5 5 0 0 1 5 4l6 46a7 7 0 0 1-7 8H80c6-18 6-38 1-58z" fill="#6E1C11" opacity=".28"/><path d="M22 52c10 26 66 26 76 0l-2-4H24z" fill="#D9543F"/><path d="M23 54c12 23 62 23 74 0" fill="none" stroke="#FFD9D0" stroke-width="2" stroke-dasharray="4 4" opacity=".7"/><rect x="51" y="62" width="18" height="15" rx="4" fill="url(#hb2)"/><circle cx="60" cy="69" r="2.500" fill="#8A560A"/>',
  ),
  uniform: art(
    g('un1', '#FFFFFF', '#CFD9F7'),
    ground(32) + hook + '<path d="M44 33l16 7 16-7 25 13-6 22-12-4v38a5 5 0 0 1-5 5H42a5 5 0 0 1-5-5V64l-12 4-6-22z" fill="url(#un1)"/><path d="M83 64v38a5 5 0 0 1-5 5H66c8-16 10-34 8-54z" fill="#6E80C4" opacity=".2"/><path d="M44 33l16 7 16-7 3 6-19 14-19-14z" fill="#2438C9"/><g fill="#F6AE2D"><circle cx="52" cy="62" r="2.600"/><circle cx="68" cy="62" r="2.600"/><circle cx="52" cy="76" r="2.600"/><circle cx="68" cy="76" r="2.600"/><circle cx="52" cy="90" r="2.600"/><circle cx="68" cy="90" r="2.600"/></g><path d="M22 60l12 5M98 60l-12 5" stroke="#2438C9" stroke-width="4" stroke-linecap="round"/>',
  ),
  washer: art(
    g('wa1', '#FFFFFF', '#CCD6F4') + g('wa2', '#CFE0FF', '#5B77F0') + g('wa3', '#4E62E4', '#17248F'),
    ground(42, 110) + '<rect x="20" y="12" width="80" height="94" rx="13" fill="url(#wa1)"/><path d="M88 12a12 12 0 0 1 12 12v70a12 12 0 0 1-12 12H76c8-30 8-64 0-94z" fill="#6E80C4" opacity=".16"/><path d="M20 34h80" stroke="#AAB7E2" stroke-width="2"/><circle cx="34" cy="23" r="5.500" fill="#F6AE2D"/><path d="M34 23l3-3" stroke="#7A4A06" stroke-width="2" stroke-linecap="round"/><rect x="66" y="18" width="26" height="10" rx="4" fill="#131A3A"/><path d="M71 23h8M83 23h4" stroke="#6FE3C1" stroke-width="2.500" stroke-linecap="round"/>' +
    '<circle cx="60" cy="69" r="30" fill="url(#wa3)"/><circle cx="60" cy="69" r="23" fill="url(#wa2)"/><path d="M38 72c7-6 14-6 22 0s15 6 22 0a23 23 0 0 1-44 0z" fill="#2438C9" opacity=".75"/><path d="M46 78c4-7 12-8 16-3 5-5 12-3 13 4-4 7-21 11-29-1z" fill="#FFD27A"/><circle cx="52" cy="60" r="3.500" fill="#fff" opacity=".85"/><circle cx="68" cy="63" r="2.300" fill="#fff" opacity=".85"/><path d="M42 59a21 21 0 0 1 11-10" stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round" opacity=".9"/>',
  ),
  bag: art(
    g('ba1', '#FFF6E3', '#EBC787') + g('ba2', '#6E86FF', '#2438C9'),
    ground(38) + '<path d="M42 36c-10-10 2-18 9-12 4-7 14-7 18 0 7-6 19 2 9 12z" fill="#E3B66B"/><path d="M36 42c-8 16-16 38-12 54 1 7 6 10 12 10h48c6 0 11-3 12-10 4-16-4-38-12-54z" fill="url(#ba1)"/><path d="M84 42c8 16 16 38 12 54-1 7-6 10-12 10H72c10-20 11-42 2-64z" fill="#9A6A1E" opacity=".18"/><path d="M45 48c-4 12-7 26-6 40M75 48c3 10 5 22 5 32" stroke="#B9873A" stroke-width="2" opacity=".5" fill="none" stroke-linecap="round"/><rect x="35" y="35" width="50" height="9" rx="4.500" fill="#F6AE2D"/><path d="M80 41c10 2 13 9 10 18" stroke="#C97F14" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="90" cy="60" r="3.500" fill="#C97F14"/>' +
    '<circle cx="59" cy="76" r="17" fill="url(#ba2)"/><path d="M59 72l12 8.500H47zM59 72v-2.500a3 3 0 1 0-3-3" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  coin: art(
    g('co1', '#FFE39A', '#EFA020'),
    '<circle cx="63" cy="63" r="45" fill="#B8720C"/><circle cx="58" cy="60" r="45" fill="url(#co1)"/><circle cx="58" cy="60" r="35" fill="none" stroke="#C07E12" stroke-width="3" opacity=".6"/><path d="M43 42h31M43 53h31M50 42c17 0 17 23 0 23h-6l22 18" fill="none" stroke="#8A540A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 40a36 36 0 0 1 16-14" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".8"/>',
  ),
  gift: art(
    g('gi1', '#6E86FF', '#2438C9') + g('gi2', '#FFD27A', '#EE8E1F'),
    ground(40) + '<rect x="22" y="54" width="76" height="52" rx="8" fill="url(#gi1)"/><path d="M74 54h16a8 8 0 0 1 8 8v36a8 8 0 0 1-8 8H74z" fill="#16228F" opacity=".3"/><rect x="15" y="38" width="90" height="21" rx="7" fill="#7F95FF"/><path d="M51 38h18v68H51z" fill="url(#gi2)"/><path d="M60 38C44 40 31 32 36 21c5-10 21-2 24 17zM60 38c16 2 29-6 24-17-5-10-21-2-24 17z" fill="none" stroke="#F6AE2D" stroke-width="7" stroke-linejoin="round"/>',
  ),
  ticket: art(
    g('ti1', '#FFD27A', '#F0992A'),
    '<g transform="rotate(-12 60 60)"><path d="M16 36h88a5 5 0 0 1 5 5v10a9 9 0 0 0 0 18v10a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5V69a9 9 0 0 0 0-18V41a5 5 0 0 1 5-5z" fill="url(#ti1)"/><path d="M80 40v40" stroke="#fff" stroke-width="3" stroke-dasharray="4 5"/><path d="M34 72l24-24" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="37" cy="51" r="5.500" fill="none" stroke="#fff" stroke-width="5"/><circle cx="56" cy="69" r="5.500" fill="none" stroke="#fff" stroke-width="5"/></g>',
  ),
  calendar: art(
    g('ca1', '#FFFFFF', '#D5DDF8') + g('ca2', '#6E86FF', '#2438C9'),
    ground(40) + '<rect x="18" y="24" width="84" height="80" rx="13" fill="url(#ca1)"/><path d="M31 24h58a13 13 0 0 1 13 13v11H18V37a13 13 0 0 1 13-13z" fill="url(#ca2)"/><path d="M38 16v14M82 16v14" stroke="#131A3A" stroke-width="6" stroke-linecap="round"/><path d="M42 76a19 19 0 0 1 33-12M79 78a19 19 0 0 1-33 12" stroke="#F0992A" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M79 54v12H67M42 100V88h12" fill="none" stroke="#F0992A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  wallet: art(
    g('wl1', '#5B73F2', '#1D2DB4') + g('wl2', '#FFE39A', '#EFA020'),
    ground(42) + '<circle cx="72" cy="34" r="17" fill="url(#wl2)"/><circle cx="72" cy="34" r="11" fill="none" stroke="#C07E12" stroke-width="2.500" opacity=".7"/><path d="M24 40h70a9 9 0 0 1 9 9v48a9 9 0 0 1-9 9H25a11 11 0 0 1-11-11V50a10 10 0 0 1 10-10z" fill="url(#wl1)"/><path d="M14 52c0 6 5 9 11 9h78v36a9 9 0 0 1-9 9H25a11 11 0 0 1-11-11z" fill="#3247DC"/><rect x="76" y="71" width="32" height="20" rx="10" fill="#FFD27A"/><circle cx="87" cy="81" r="4" fill="#8A540A"/>',
  ),
  headset: art(
    g('he1', '#6E86FF', '#2438C9'),
    ground(34) + '<path d="M24 66V58a36 36 0 0 1 72 0v8" fill="none" stroke="#131A3A" stroke-width="8" stroke-linecap="round"/><rect x="14" y="60" width="22" height="34" rx="10" fill="url(#he1)"/><rect x="84" y="60" width="22" height="34" rx="10" fill="url(#he1)"/><path d="M95 92c0 9-9 12-24 12" fill="none" stroke="#131A3A" stroke-width="6" stroke-linecap="round"/><rect x="54" y="97" width="20" height="12" rx="6" fill="#F6AE2D"/>',
  ),
  medal: art(
    g('me1', '#FFE39A', '#EFA020'),
    ground(26) + '<path d="M36 14h20l12 34H50zM84 14H64L52 48h18z" fill="#2438C9"/><path d="M84 14H64l-6 17 9 17h3z" fill="#5B73F2"/><circle cx="60" cy="72" r="32" fill="url(#me1)"/><circle cx="60" cy="72" r="24" fill="none" stroke="#C07E12" stroke-width="3" opacity=".6"/><path d="M60 56l5 10 11 1.500-8 8 2 11-10-5-10 5 2-11-8-8 11-1.500z" fill="#fff"/>',
  ),
  megaphone: art(
    g('mg1', '#6E86FF', '#2438C9'),
    ground(36) + '<path d="M34 72l8 30a5 5 0 0 0 5 4h8a5 5 0 0 0 5-6l-7-28z" fill="#131A3A"/><path d="M20 46h28l42-24v76L48 74H20a8 8 0 0 1-8-8V54a8 8 0 0 1 8-8z" fill="url(#mg1)"/><path d="M12 54a8 8 0 0 1 8-8h14v28H20a8 8 0 0 1-8-8z" fill="#F6AE2D"/><path d="M90 20a4 4 0 0 1 7 0v80a4 4 0 0 1-7 0z" fill="#17248F"/><path d="M103 48c6 6 6 18 0 24" stroke="#F6AE2D" stroke-width="5" fill="none" stroke-linecap="round"/>',
  ),
  shakehands: art(
    g('hs1', '#6E86FF', '#2438C9') + g('hs2', '#FFD27A', '#EE8E1F'),
    ground(44) + '<path d="M12 52l26-22a7 7 0 0 1 9 0l13 11 13-11a7 7 0 0 1 9 0l26 22v46a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6z" fill="#E6EAFD"/><path d="M12 52l26-22a7 7 0 0 1 9 0l22 19v55H18a6 6 0 0 1-6-6z" fill="url(#hs1)"/><path d="M60 60h48v38a6 6 0 0 1-6 6H60z" fill="url(#hs2)"/><path d="M57 60h54l-4-14H61z" fill="#FFF1D2"/><path d="M61 60l4-14h9l-3 14zM82 60v-14h9l2 14z" fill="#D9543F"/><rect x="26" y="58" width="11" height="13" rx="3" fill="#FFE39A"/><rect x="43" y="58" width="11" height="13" rx="3" fill="#FFE39A"/><path d="M33 104V88a7 7 0 0 1 14 0v16z" fill="#131A3A"/><circle cx="85" cy="83" r="12" fill="#fff"/><path d="M75 85c4-4 7-4 10 0s6 4 10 0a10 10 0 0 1-20 0z" fill="#2438C9"/>',
  ),
  // 200 x 160
  rider: art(
    g('ri1', '#6E86FF', '#1D2DB4') + g('ri2', '#FFD27A', '#EE8E1F') + g('ri3', '#46C7B8', '#0F7F74') + g('ri4', '#3C4A86', '#131A3A'),
    '<ellipse cx="102" cy="151" rx="84" ry="6" fill="#131A3A" opacity=".14"/>' +
    '<circle cx="52" cy="132" r="18" fill="#131A3A"/><circle cx="52" cy="132" r="9" fill="#C9D3F2"/><circle cx="52" cy="132" r="3.500" fill="#59617F"/><circle cx="158" cy="132" r="18" fill="#131A3A"/><circle cx="158" cy="132" r="9" fill="#C9D3F2"/><circle cx="158" cy="132" r="3.500" fill="#59617F"/>' +
    '<path d="M138 62c8 0 12 4 14 12l9 40" fill="none" stroke="#C9D3F2" stroke-width="7" stroke-linecap="round"/><path d="M24 126c-3-24 12-38 36-38h40c2 12 6 22 14 26h16c6-14 4-32 6-46 8-2 14 2 16 10l8 32c-14 2-20 10-22 20H76c0-13-9-21-23-21-12 0-20 6-23 17z" fill="url(#ri3)"/><path d="M92 114h42l-3 16H84z" fill="#0B655C"/><path d="M140 118c4-12 24-16 34 0l-8 1c-6-5-14-5-19 2z" fill="#2FB5A6"/><path d="M50 80h50a5 5 0 0 1 0 11H54c-8 0-10-11-4-11z" fill="#131A3A"/><circle cx="152" cy="80" r="6.500" fill="#FFE39A"/>' +
    '<path d="M70 80h28c12 0 17 5 18 14l3 22h-14l-3-18H74z" fill="url(#ri4)"/><path d="M103 114h17c5 0 8 3 8 7h-25z" fill="#fff"/>' +
    '<path d="M66 82c-4-24 4-40 20-40 13 0 19 10 19 24l-3 17z" fill="url(#ri2)"/><path d="M88 54c8 14 22 17 42 9" fill="none" stroke="#E88F1C" stroke-width="12" stroke-linecap="round"/><circle cx="131" cy="62" r="6" fill="#A8653C"/><path d="M126 66l14-6" stroke="#131A3A" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M86 34h14v12H86z" fill="#8F5330"/><circle cx="96" cy="28" r="13" fill="#A8653C"/><path d="M76 28c0-13 9-21 21-21s19 8 19 18l-1 4H98c-4 0-6 3-6 7v4H84c-6-2-8-6-8-12z" fill="url(#ri1)"/><path d="M98 25h18l-1 6c-6 2-12 2-17 0z" fill="#CFE0FF"/><path d="M84 16c3-3 7-5 11-5" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>' +
    '<rect x="14" y="34" width="50" height="48" rx="8" fill="url(#ri1)"/><path d="M52 34h4a8 8 0 0 1 8 8v32a8 8 0 0 1-8 8h-4z" fill="#111C7A" opacity=".4"/><path d="M14 46h50" stroke="#A9B8FF" stroke-width="2.500"/><path d="M36 60l12 8H24zM36 60v-2a2.600 2.600 0 1 0-2.600-2.600" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    '0 0 200 160',
  ),
};

// --- shop covers, 360 x 200: a laundry front or a hotel front in one of five moods ------------
const MOODS = [
  { sky: ['#BFD0FF', '#EEF2FF'], wall: ['#FFFFFF', '#E3E9FB'], trim: '#2438C9', awn: ['#2438C9', '#FFFFFF'], land: '#A9B8EE', glow: '#FFE39A' },
  { sky: ['#FFD9A0', '#FFF3DD'], wall: ['#FFF8EA', '#F3DDB4'], trim: '#B5631B', awn: ['#E2553F', '#FFF8EA'], land: '#E0B26B', glow: '#FFF1B8' },
  { sky: ['#9FE0D6', '#E6F8F4'], wall: ['#FBFFFE', '#D3EEE9'], trim: '#0F7F74', awn: ['#0F7F74', '#FFFFFF'], land: '#7CC7BB', glow: '#FFE39A' },
  { sky: ['#2A3676', '#7E6FB5'], wall: ['#F2E4CF', '#C9AE8C'], trim: '#6B4600', awn: ['#F6AE2D', '#6B2B4A'], land: '#3B4380', glow: '#FFD873' },
  { sky: ['#FFC2C9', '#FFF0F0'], wall: ['#FFFFFF', '#F6DDE0'], trim: '#A6324B', awn: ['#A6324B', '#FFE9C7'], land: '#E7A2AC', glow: '#FFE39A' },
];
const washer = (x: number, y: number, c: string) => `<rect x="${x}" y="${y}" width="30" height="36" rx="4" fill="#fff"/><path d="M${x} ${y + 9}h30" stroke="#C5CFEC" stroke-width="1.500"/><circle cx="${x + 15}" cy="${y + 22}" r="10" fill="${c}"/><circle cx="${x + 15}" cy="${y + 22}" r="7" fill="#DCE7FF"/><path d="M${x + 8.500} ${y + 23}c3-2.500 5-2.500 7 0s4 2 6 0a6.500 6.500 0 0 1-13 0z" fill="${c}"/>`;
const tree = (x: number, y: number, r: number, c: string) => `<path d="M${x} ${y}v${r * 1.500}" stroke="#8A5A2B" stroke-width="4"/><circle cx="${x}" cy="${y - r * 0.300}" r="${r}" fill="${c}"/><circle cx="${x - r * 0.600}" cy="${y + r * 0.250}" r="${r * 0.700}" fill="${c}"/><circle cx="${x + r * 0.600}" cy="${y + r * 0.250}" r="${r * 0.700}" fill="${c}"/>`;
const palm = (x: number, y: number) => `<path d="M${x} ${y}c3-20 2-40-2-58" stroke="#7A5230" stroke-width="5" fill="none" stroke-linecap="round"/><g fill="#1F7F5C"><path d="M${x - 2} ${y - 58}c-12-12-26-10-32 2 12-5 22-3 32-2zM${x - 2} ${y - 58}c12-12 26-10 32 2-12-5-22-3-32-2z"/><path d="M${x - 2} ${y - 58}c-14-3-24 6-25 18 8-10 16-14 25-18zM${x - 2} ${y - 58}c14-3 24 6 25 18-8-10-16-14-25-18z" fill="#2C9A72"/></g>`;

export function coverSvg(kind: string, seed: number): string {
  const n = Math.abs(seed) % MOODS.length;
  const m = MOODS[n];
  const id = `cv${kind[0]}${n}`;
  const defs = g(`${id}s`, m.sky[0], m.sky[1], 'x1="0" y1="0" x2="0" y2="1"') + g(`${id}w`, m.wall[0], m.wall[1], 'x1="0" y1="0" x2="1" y2="1"');
  const night = n === 3;
  const sky = `<rect width="360" height="200" fill="url(#${id}s)"/>${night ? '<circle cx="306" cy="34" r="15" fill="#FFF1C9"/><g fill="#fff" opacity=".8"><circle cx="40" cy="26" r="1.600"/><circle cx="92" cy="44" r="1.300"/><circle cx="248" cy="22" r="1.600"/><circle cx="336" cy="70" r="1.300"/></g>' : '<circle cx="312" cy="40" r="20" fill="#fff" opacity=".75"/><g fill="#fff" opacity=".7"><ellipse cx="56" cy="40" rx="26" ry="8"/><ellipse cx="74" cy="33" rx="17" ry="8"/></g>'}<path d="M0 132c40-22 74-22 112-6 46-20 96-20 138 0 40-16 76-14 110 4v70H0z" fill="${m.land}" opacity=".55"/>`;
  if (kind === 'hotel') {
    const win = (x: number, y: number, on: boolean) => `<path d="M${x} ${y + 20}v-13a7 7 0 0 1 14 0v13z" fill="${on ? m.glow : '#8FA0CE'}"/><path d="M${x + 7} ${y + 1}v19M${x} ${y + 11}h14" stroke="${m.trim}" stroke-width="1.200" opacity=".5"/>`;
    const rows = [54, 84, 114].map((y, r) => [98, 122, 146, 202, 226, 250].map((x, i) => win(x, y, (i * 3 + r * 2 + n) % 4 !== 0)).join('')).join('');
    return art(defs,
      sky + `<path d="M84 46h192v136H84z" fill="url(#${id}w)"/><path d="M164 32h32v150h-32z" fill="${m.wall[0]}"/><path d="M78 40h204v8H78z" fill="${m.trim}"/><path d="M158 22h44v11h-44z" fill="${m.trim}"/><path d="M180 22V8" stroke="#59617F" stroke-width="2"/><path d="M181 8c8-3 12 3 20 0v9c-8 3-12-3-20 0z" fill="${m.awn[0]}"/>${rows}` +
      `<g>${[54, 84].map((y) => win(173, y, true)).join('')}</g><path d="M150 128c10-16 50-16 60 0z" fill="${m.awn[0]}"/><path d="M150 128h60v5h-60z" fill="${m.awn[1]}"/><path d="M155 133v50M205 133v50" stroke="${m.trim}" stroke-width="4"/><path d="M164 182v-40h32v40z" fill="${m.glow}"/><path d="M180 142v40" stroke="${m.trim}" stroke-width="2"/><path d="M172 162h2M186 162h2" stroke="${m.trim}" stroke-width="3" stroke-linecap="round"/>` +
      palm(56, 184) + palm(308, 184) + `<path d="M0 182h360v18H0z" fill="${night ? '#232C61' : '#C4CCE6'}"/><path d="M152 182h56l12 18h-80z" fill="${m.awn[0]}" opacity=".9"/>`, '0 0 360 200');
  }
  const stripes = Array.from({ length: 11 }, (_, i) => `<path d="M${70 + i * 20} 76h20l${(i - 5) * 0.900} 24a10 10 0 0 1-20 0z" fill="${m.awn[i % 2]}"/>`).join('');
  return art(defs,
    sky + tree(34, 128, 24, night ? '#2C6A5F' : '#6DBB92') + tree(330, 136, 20, night ? '#2C6A5F' : '#86C9A2') +
    `<path d="M66 40h228v144H66z" fill="url(#${id}w)"/><path d="M60 34h240v10H60z" fill="${m.trim}"/><rect x="100" y="50" width="160" height="21" rx="6" fill="${m.trim}"/><g fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M132 60.500l9 6.500h-18zM132 60.500v-1.500a2 2 0 1 0-2-2"/><path d="M160 61h62M160 66h40" opacity=".9"/></g>` +
    `<path d="M80 104h124v62H80z" fill="${m.glow}" opacity=".8"/><path d="M80 104h124v62H80z" fill="none" stroke="${m.trim}" stroke-width="4"/>${washer(90, 128, m.awn[0])}${washer(126, 128, m.awn[0])}${washer(162, 128, m.awn[0])}<path d="M86 114h112" stroke="${m.trim}" stroke-width="1.500" opacity=".6"/>` +
    `<path d="M222 104h50v80h-50z" fill="${m.trim}"/><path d="M228 110h38v50h-38z" fill="${m.glow}"/><circle cx="231" cy="168" r="2.500" fill="#fff"/><rect x="236" y="122" width="22" height="12" rx="3" fill="#fff"/><path d="M241 128h12" stroke="${m.trim}" stroke-width="2.500" stroke-linecap="round"/>` +
    stripes + `<path d="M0 184h360v16H0z" fill="${night ? '#232C61' : '#C4CCE6'}"/><path d="M292 184l3-20h18l3 20z" fill="#C9743D"/><path d="M304 164c-10-14-10-20-4-28 4 8 4 14 4 28zm0 0c10-12 14-16 12-26-8 6-11 14-12 26z" fill="#2C9A72"/>`, '0 0 360 200');
}
