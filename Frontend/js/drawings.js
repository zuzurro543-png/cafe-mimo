/* Dibujos propios de cada producto (SVG vectorial hecho a mano). */
(function () {
  const INK = "#4A2C2A";
  const svg = (inner) =>
    `<svg viewBox="0 0 120 120" role="img" aria-hidden="true" focusable="false">${inner}</svg>`;
  const shadow = (rx = 42) =>
    `<ellipse cx="60" cy="108" rx="${rx}" ry="6" fill="${INK}" opacity=".1"/>`;

  const face = (x, y, k = 1, c = INK) =>
    `<g transform="translate(${x} ${y}) scale(${k})">
      <circle cx="-9" r="3.2" fill="${c}"/><circle cx="9" r="3.2" fill="${c}"/>
      <circle cx="-8" cy="-1.2" r="1" fill="#fff"/><circle cx="10" cy="-1.2" r="1" fill="#fff"/>
      <ellipse cx="-16" cy="6" rx="4" ry="2.6" fill="#FF8FAB" opacity=".85"/>
      <ellipse cx="16" cy="6" rx="4" ry="2.6" fill="#FF8FAB" opacity=".85"/>
      <path d="M-3.5 5Q0 9.5 3.5 5" stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    </g>`;

  const steam = `<g fill="none" stroke="#C9A9A6" stroke-width="3" stroke-linecap="round" opacity=".7">
    <path d="M48 34q-6-7 0-13t0-12"/><path d="M68 34q-6-7 0-13t0-12"/></g>`;

  const mug = (body, liq, extra = "", nosteam = false) =>
    svg(`${shadow()}${nosteam ? "" : steam}
      <path d="M93 56q19 0 19 17t-19 17" fill="none" stroke="${body}" stroke-width="8" stroke-linecap="round"/>
      <path d="M24 48h72v28q0 28-36 28t-36-28z" fill="${body}"/>
      <ellipse cx="60" cy="48" rx="36" ry="9" fill="${body}"/>
      <ellipse cx="60" cy="48" rx="31" ry="6.5" fill="${liq}"/>
      ${extra}${face(60, 80)}`);

  const glass = (liq, strawColor, inside, top, c = INK) =>
    svg(`${shadow(30)}
      <path d="M68 6L62 62" stroke="${strawColor}" stroke-width="5" stroke-linecap="round"/>
      <path d="M32 36H88L80 104Q60 110 40 104Z" fill="#fff" fill-opacity=".6" stroke="#E7C9D2" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M33.9 52H86.1L80.1 102Q60 107.500 40 102Z" fill="${liq}"/>
      ${inside}${top}${face(60, 82, 1, c)}`);

  const ART = {
    espresso: mug("#FFB3C6", "#5A3320",
      `<ellipse cx="60" cy="48" rx="21" ry="4" fill="#C98F5C" opacity=".8"/>`),
    americano: mug("#BFE3F2", "#7A4A2B"),
    capuchino: mug("#FFE5A0", "#F4E2CC",
      `<g fill="#8A5A36"><circle cx="48" cy="47" r="1.4"/><circle cx="55" cy="50" r="1.2"/><circle cx="63" cy="46" r="1.4"/><circle cx="71" cy="49" r="1.2"/><circle cx="76" cy="46" r="1"/></g>`),
    latte: mug("#FFC8D8", "#E6C8A6",
      `<path d="M60 52c-9-5-11-9-7-11 3-1.500 6 0 7 2 1-2 4-3.500 7-2 4 2 2 6-7 11z" fill="#FFF6EA"/>`),
    moka: mug("#D7C3F3", "#5C3322",
      `<ellipse cx="60" cy="42" rx="21" ry="8" fill="#FFFDFB"/><ellipse cx="60" cy="34" rx="14" ry="7" fill="#FFFDFB"/>
       <ellipse cx="60" cy="27" rx="8" ry="5.500" fill="#FFFDFB"/>
       <path d="M42 41q9 4 18 0t18 0" stroke="#7A3F26" stroke-width="2.400" fill="none" stroke-linecap="round"/>`, true),
    macchiato: mug("#C9EBD8", "#F6E6D2", `<circle cx="60" cy="48" r="6" fill="#7A4A2B"/>`),
    flatwhite: mug("#FFD9B8", "#E2BE92",
      `<ellipse cx="60" cy="48" rx="19" ry="4.500" fill="#FFF6EA"/><ellipse cx="60" cy="48" rx="8" ry="2.200" fill="#E2BE92"/>`),
    olla: mug("#D9895F", "#8B5A2B",
      `<path d="M26 64q34 8 68 0" stroke="#F6C9A8" stroke-width="3" fill="none"/>
       <g transform="rotate(25 70 40)"><rect x="66" y="12" width="7" height="40" rx="3.500" fill="#A8613A"/><path d="M68.500 16v32" stroke="#7E4426" stroke-width="1.200"/></g>
       <path d="M46 42l1.800 3.600 3.900.6-2.800 2.700.7 3.900-3.600-1.900-3.600 1.900.7-3.900-2.800-2.700 3.900-.6z" fill="#6B3B22"/>`, true),
    frappe: glass("#E8C08C", "#FF8FAB",
      `<path d="M36 70q12 7 24 0t24 0" stroke="#C47A2C" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`,
      `<ellipse cx="60" cy="40" rx="29" ry="9" fill="#FFFDFB"/><ellipse cx="60" cy="30" rx="21" ry="9" fill="#FFFDFB"/>
       <ellipse cx="60" cy="21" rx="11" ry="7" fill="#FFFDFB"/>
       <path d="M44 36q8 6 16 0t16 0" stroke="#C47A2C" stroke-width="2.500" fill="none" stroke-linecap="round"/>`),
    coldbrew: glass("#3B2218", "#8ED6B4",
      `<g fill="#fff" fill-opacity=".5" stroke="#fff" stroke-opacity=".7" stroke-width="1.500">
         <rect x="38" y="56" width="14" height="14" rx="3" transform="rotate(-12 45 63)"/>
         <rect x="66" y="53" width="14" height="14" rx="3" transform="rotate(10 73 60)"/></g>`,
      `<ellipse cx="60" cy="52" rx="26" ry="3" fill="#fff" opacity=".25"/>`, "#FFFFFF"),

    croissant: svg(`${shadow(46)}
      <g fill="#F0B35A" stroke="#D4872F" stroke-width="2.500">
        <ellipse cx="18" cy="88" rx="9" ry="7" transform="rotate(-60 18 88)"/>
        <ellipse cx="102" cy="88" rx="9" ry="7" transform="rotate(60 102 88)"/>
        <ellipse cx="27" cy="68" rx="15" ry="10.500" transform="rotate(-35 27 68)"/>
        <ellipse cx="93" cy="68" rx="15" ry="10.500" transform="rotate(35 93 68)"/>
        <ellipse cx="60" cy="60" rx="24" ry="18"/></g>
      <ellipse cx="50" cy="48" rx="8" ry="3" fill="#fff" opacity=".4" transform="rotate(-15 50 48)"/>
      ${face(60, 62)}`),
    cheesecake: svg(`${shadow(46)}
      <path d="M12 94H108V58Q108 46 96 46H24Q12 46 12 58Z" fill="#FFF1C9"/>
      <path d="M12 82H108V94H12Z" fill="#D9A066"/>
      <path d="M12 58Q12 46 24 46H96Q108 46 108 58Q103 57 100 59Q99 66 94 66Q89 66 88 59Q82 57 78 59Q77 62 74 62Q71 62 70 59L50 59Q47 62 44 62Q41 62 40 59Q34 57 30 59Q29 67 24 67Q19 67 18 59Q14 57 12 58Z" fill="#FF8FAB"/>
      <path d="M60 47C48 42 48 31 60 31S72 42 60 47Z" fill="#E8416F"/>
      <path d="M53 31l7-5 7 5-7 2z" fill="#6DBE8C"/>
      <g fill="#FFE4A8"><circle cx="56" cy="37" r="1"/><circle cx="62" cy="40" r="1"/><circle cx="60" cy="35" r="1"/></g>
      ${face(60, 70, .95)}`),
    brownie: svg(`${shadow(46)}
      <path d="M20 58L34 38H106L92 58Z" fill="#8A5238"/>
      <path d="M92 58L106 38V80L92 98Z" fill="#4E2A1E"/>
      <rect x="20" y="58" width="72" height="40" rx="3" fill="#6B3B2A"/>
      <path d="M44 46l6 4 5-3 7 4M74 44l5 5" stroke="#4E2A1E" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M78 42q6-2 10 2-2 6-8 5-4-3-2-7z" fill="#D9A066"/>
      <g fill="#fff" opacity=".8"><circle cx="48" cy="43" r="1.500"/><circle cx="62" cy="48" r="1.500"/><circle cx="95" cy="46" r="1.300"/></g>
      ${face(56, 80, 1, "#FFFFFF")}`),
    concha: svg(`${shadow(46)}
      <path d="M12 82Q12 50 60 48Q108 50 108 82Q108 102 60 102Q12 102 12 82Z" fill="#F2CD93"/>
      <path d="M18 78Q20 44 60 42Q100 44 102 78Q96 84 90 78Q84 84 78 79Q69 86 60 79Q51 86 42 79Q36 84 30 78Q24 84 18 78Z" fill="#FFB3C6"/>
      <g stroke="#FF8FAB" stroke-width="2.500" fill="none" stroke-linecap="round">
        <path d="M32 50Q27 62 29 74"/><path d="M42 46Q38 58 38 70"/>
        <path d="M88 50Q93 62 91 74"/><path d="M78 46Q82 58 82 70"/></g>
      ${face(60, 64, .95)}`),
    cupcake: svg(`${shadow(36)}
      <path d="M30 70H90L84 104Q60 108 36 104Z" fill="#9ED9BD"/>
      <path d="M42 72L45 104M54 72L55 106M66 72L65 106M78 72L75 104" stroke="#7CC4A3" stroke-width="2.500"/>
      <ellipse cx="60" cy="66" rx="34" ry="11" fill="#FFB3C6"/>
      <ellipse cx="60" cy="52" rx="27" ry="11" fill="#FFC8D8"/>
      <ellipse cx="60" cy="40" rx="17" ry="9" fill="#FFB3C6"/>
      <path d="M60 20q8-6 11-1" stroke="#6DBE8C" stroke-width="2.500" fill="none" stroke-linecap="round"/>
      <circle cx="60" cy="31" r="7" fill="#D63A66"/><circle cx="58" cy="29" r="1.800" fill="#fff" opacity=".6"/>
      <g stroke-width="3" stroke-linecap="round"><path d="M38 64l3 2" stroke="#7CC4A3"/><path d="M80 63l3-2" stroke="#FFE08A"/><path d="M33 56l3 1" stroke="#B49CE8"/><path d="M85 53l3 1" stroke="#7CC4A3"/><path d="M50 40l2-2" stroke="#FFE08A"/><path d="M71 42l2 2" stroke="#B49CE8"/></g>
      ${face(60, 55, .85)}`),
  };

  // Mascota de la cafetería (pantalla de inicio)
  ART.mascot = ART.latte;
  window.ART = ART;
})();
