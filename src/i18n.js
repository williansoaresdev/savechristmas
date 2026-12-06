// Translations: en, pt (Brazilian Portuguese), es, it
export const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'pt', label: 'Português (BR)' },
  { code: 'es', label: 'Español' },
  { code: 'it', label: 'Italiano' },
];

const T = {
  en: {
    subtitle: 'Nazareth · Holy Land · Year 0',
    chooseLang: 'Choose your language',
    start: 'Begin',
    mission: [
      'Christmas is the birth of the child Jesus, but he is in danger. If the Roman soldiers reach him, Christmas will never exist.',
      'You have been chosen to save Christmas.',
      'Face the Roman soldiers and save Christmas.',
    ],
    tapContinue: 'tap or press any key to continue',
    magiPrompt: 'To help you, you may embody the power of one of the Three Wise Men. Choose wisely.',
    choose: 'Choose',
    prev: 'Previous',
    next: 'Next',
    gift: 'Gift',
    power: 'Power',
    passive: 'Passive',
    sword: 'Sword',
    swordDesc: 'Sacred blade: fast arc strikes.',
    magi: {
      melchior: {
        name: 'Melchior', gift: 'Gold',
        powerName: 'Golden Judgement',
        powerDesc: 'A shockwave of golden coins blasts nearby enemies and wraps you in a golden shield for 4 seconds.',
        passive: 'Royal Might: +30% sword damage.',
      },
      gaspar: {
        name: 'Gaspar', gift: 'Frankincense',
        powerName: 'Sacred Smoke',
        powerDesc: 'Releases a cloud of holy incense that slows, burns and stuns every enemy inside it.',
        passive: 'Swift Prayer: faster movement and attack speed.',
      },
      balthazar: {
        name: 'Balthazar', gift: 'Myrrh',
        powerName: 'Healing Light',
        powerDesc: 'Heals 40% of your health and fires a piercing beam of light that cuts through enemies.',
        passive: 'Balm of Life: sword hits restore health.',
      },
    },
    place: 'Nazareth, Holy Land — Year 0',
    sub1: 'The holy night. The child is born.',
    sub2: 'Horses… steel… the soldiers are coming!',
    level: 'Level', enemies: 'Enemies', boss: 'Herod the Great',
    levelClear: 'Level cleared!', go: 'Fight!',
    bossIntro: 'Defeat Herod. Stop the death of Jesus and of thousands of children.',
    failed: 'You failed in your mission', retry: 'Try again', home: 'Home',
    paused: 'Paused', resume: 'Resume',
    victory: 'Congratulations!',
    victory2: 'You defeated Herod and saved Christmas. The Holy Spirit blesses you once more.',
    tryOthers: 'Now try the game with the other Wise Men:',
    controlsPC: 'WASD / arrows: move · Mouse / J: sword · Right-click / K: power · Space: dash · Esc: pause',
    controlsTouch: 'Joystick: move · buttons: sword, power, dash',
    kb: { title: 'Controls', rows: [['WASD / Arrows', 'Move'], ['J / Left click', 'Sword'], ['K / E / Right click', 'Power'], ['Space / Shift', 'Dash'], ['Esc / P', 'Pause']], go: 'Press any key to fight' },
    btnSword: 'Sword', btnPower: 'Power', btnDash: 'Dash',
  },
  pt: {
    subtitle: 'Nazaré · Terra Santa · Ano 0',
    chooseLang: 'Escolha seu idioma',
    start: 'Começar',
    mission: [
      'O Natal é o nascimento do menino Jesus, mas ele corre perigo. Se os soldados romanos o alcançarem, o Natal não existirá.',
      'Você foi escolhido para salvar o Natal.',
      'Enfrente os soldados romanos e salve o Natal.',
    ],
    tapContinue: 'toque ou pressione uma tecla para continuar',
    magiPrompt: 'Para te ajudar, você poderá incorporar o poder de um dos três Reis Magos. Faça bem sua escolha.',
    choose: 'Escolher',
    prev: 'Anterior',
    next: 'Próximo',
    gift: 'Presente',
    power: 'Poder',
    passive: 'Passiva',
    sword: 'Espada',
    swordDesc: 'Lâmina sagrada: golpes rápidos em arco.',
    magi: {
      melchior: {
        name: 'Melquior', gift: 'Ouro',
        powerName: 'Julgamento Dourado',
        powerDesc: 'Uma onda de moedas de ouro atinge os inimigos próximos e envolve você em um escudo dourado por 4 segundos.',
        passive: 'Força Real: +30% de dano da espada.',
      },
      gaspar: {
        name: 'Gaspar', gift: 'Incenso',
        powerName: 'Fumaça Sagrada',
        powerDesc: 'Libera uma nuvem de incenso sagrado que retarda, queima e atordoa os inimigos dentro dela.',
        passive: 'Prece Veloz: mais velocidade de movimento e ataque.',
      },
      balthazar: {
        name: 'Baltazar', gift: 'Mirra',
        powerName: 'Luz Curativa',
        powerDesc: 'Cura 40% da sua vida e dispara um raio de luz que atravessa os inimigos.',
        passive: 'Bálsamo da Vida: golpes de espada restauram vida.',
      },
    },
    place: 'Nazaré, Terra Santa — Ano 0',
    sub1: 'A noite santa. O menino nasceu.',
    sub2: 'Cavalos… espadas… os soldados estão chegando!',
    level: 'Nível', enemies: 'Inimigos', boss: 'Herodes, o Grande',
    levelClear: 'Nível concluído!', go: 'Lute!',
    bossIntro: 'Derrote Herodes, impeça a morte de Jesus e de milhares de crianças.',
    failed: 'Você falhou em sua missão', retry: 'Tentar novamente', home: 'Início',
    paused: 'Pausado', resume: 'Continuar',
    victory: 'Parabéns!',
    victory2: 'Você derrotou Herodes e salvou o Natal. O Espírito Santo o abençoa mais uma vez.',
    tryOthers: 'Agora experimente o jogo com os outros Reis Magos:',
    controlsPC: 'WASD / setas: mover · Mouse / J: espada · Botão direito / K: poder · Espaço: esquiva · Esc: pausar',
    controlsTouch: 'Joystick: mover · botões: espada, poder, esquiva',
    kb: { title: 'Controles', rows: [['WASD / Setas', 'Mover'], ['J / Clique esquerdo', 'Espada'], ['K / E / Botão direito', 'Poder'], ['Espaço / Shift', 'Esquiva'], ['Esc / P', 'Pausar']], go: 'Pressione qualquer tecla para lutar' },
    btnSword: 'Espada', btnPower: 'Poder', btnDash: 'Esquiva',
  },
  es: {
    subtitle: 'Nazaret · Tierra Santa · Año 0',
    chooseLang: 'Elige tu idioma',
    start: 'Comenzar',
    mission: [
      'La Navidad es el nacimiento del niño Jesús, pero está en peligro. Si los soldados romanos lo alcanzan, la Navidad no existirá.',
      'Has sido elegido para salvar la Navidad.',
      'Enfréntate a los soldados romanos y salva la Navidad.',
    ],
    tapContinue: 'toca o pulsa una tecla para continuar',
    magiPrompt: 'Para ayudarte, podrás encarnar el poder de uno de los tres Reyes Magos. Elige bien.',
    choose: 'Elegir',
    prev: 'Anterior',
    next: 'Siguiente',
    gift: 'Regalo',
    power: 'Poder',
    passive: 'Pasiva',
    sword: 'Espada',
    swordDesc: 'Hoja sagrada: golpes rápidos en arco.',
    magi: {
      melchior: {
        name: 'Melchor', gift: 'Oro',
        powerName: 'Juicio Dorado',
        powerDesc: 'Una onda de monedas de oro golpea a los enemigos cercanos y te envuelve en un escudo dorado durante 4 segundos.',
        passive: 'Fuerza Real: +30% de daño con la espada.',
      },
      gaspar: {
        name: 'Gaspar', gift: 'Incienso',
        powerName: 'Humo Sagrado',
        powerDesc: 'Libera una nube de incienso sagrado que ralentiza, quema y aturde a los enemigos dentro de ella.',
        passive: 'Plegaria Veloz: más velocidad de movimiento y ataque.',
      },
      balthazar: {
        name: 'Baltasar', gift: 'Mirra',
        powerName: 'Luz Sanadora',
        powerDesc: 'Cura el 40% de tu vida y dispara un rayo de luz que atraviesa a los enemigos.',
        passive: 'Bálsamo de Vida: los golpes de espada restauran vida.',
      },
    },
    place: 'Nazaret, Tierra Santa — Año 0',
    sub1: 'La noche santa. El niño ha nacido.',
    sub2: 'Caballos… acero… ¡los soldados se acercan!',
    level: 'Nivel', enemies: 'Enemigos', boss: 'Herodes el Grande',
    levelClear: '¡Nivel superado!', go: '¡Lucha!',
    bossIntro: 'Derrota a Herodes. Impide la muerte de Jesús y de miles de niños.',
    failed: 'Has fallado en tu misión', retry: 'Reintentar', home: 'Inicio',
    paused: 'En pausa', resume: 'Continuar',
    victory: '¡Felicidades!',
    victory2: 'Derrotaste a Herodes y salvaste la Navidad. El Espíritu Santo te bendice una vez más.',
    tryOthers: 'Ahora prueba el juego con los otros Reyes Magos:',
    controlsPC: 'WASD / flechas: mover · Ratón / J: espada · Clic derecho / K: poder · Espacio: esquiva · Esc: pausa',
    controlsTouch: 'Joystick: mover · botones: espada, poder, esquiva',
    kb: { title: 'Controles', rows: [['WASD / Flechas', 'Mover'], ['J / Clic izquierdo', 'Espada'], ['K / E / Clic derecho', 'Poder'], ['Espacio / Shift', 'Esquiva'], ['Esc / P', 'Pausa']], go: 'Pulsa cualquier tecla para luchar' },
    btnSword: 'Espada', btnPower: 'Poder', btnDash: 'Esquiva',
  },
  it: {
    subtitle: 'Nazareth · Terra Santa · Anno 0',
    chooseLang: 'Scegli la lingua',
    start: 'Inizia',
    mission: [
      'Il Natale è la nascita di Gesù Bambino, ma è in pericolo. Se i soldati romani lo raggiungono, il Natale non esisterà.',
      'Sei stato scelto per salvare il Natale.',
      'Affronta i soldati romani e salva il Natale.',
    ],
    tapContinue: 'tocca o premi un tasto per continuare',
    magiPrompt: 'Per aiutarti, potrai incarnare il potere di uno dei tre Re Magi. Scegli con saggezza.',
    choose: 'Scegli',
    prev: 'Precedente',
    next: 'Successivo',
    gift: 'Dono',
    power: 'Potere',
    passive: 'Passiva',
    sword: 'Spada',
    swordDesc: 'Lama sacra: rapidi colpi ad arco.',
    magi: {
      melchior: {
        name: 'Melchiorre', gift: 'Oro',
        powerName: 'Giudizio Dorato',
        powerDesc: 'Un\'onda di monete d\'oro colpisce i nemici vicini e ti avvolge in uno scudo dorato per 4 secondi.',
        passive: 'Forza Regale: +30% di danno con la spada.',
      },
      gaspar: {
        name: 'Gaspare', gift: 'Incenso',
        powerName: 'Fumo Sacro',
        powerDesc: 'Libera una nube di incenso sacro che rallenta, brucia e stordisce i nemici al suo interno.',
        passive: 'Preghiera Rapida: più velocità di movimento e di attacco.',
      },
      balthazar: {
        name: 'Baldassarre', gift: 'Mirra',
        powerName: 'Luce Guaritrice',
        powerDesc: 'Cura il 40% della tua salute e scaglia un raggio di luce che trafigge i nemici.',
        passive: 'Balsamo di Vita: i colpi di spada ripristinano salute.',
      },
    },
    place: 'Nazareth, Terra Santa — Anno 0',
    sub1: 'La notte santa. Il bambino è nato.',
    sub2: 'Cavalli… acciaio… i soldati arrivano!',
    level: 'Livello', enemies: 'Nemici', boss: 'Erode il Grande',
    levelClear: 'Livello completato!', go: 'Combatti!',
    bossIntro: 'Sconfiggi Erode. Impedisci la morte di Gesù e di migliaia di bambini.',
    failed: 'Hai fallito la tua missione', retry: 'Riprova', home: 'Inizio',
    paused: 'In pausa', resume: 'Riprendi',
    victory: 'Congratulazioni!',
    victory2: 'Hai sconfitto Erode e salvato il Natale. Lo Spirito Santo ti benedice ancora una volta.',
    tryOthers: 'Ora prova il gioco con gli altri Re Magi:',
    controlsPC: 'WASD / frecce: muovi · Mouse / J: spada · Clic destro / K: potere · Spazio: schivata · Esc: pausa',
    controlsTouch: 'Joystick: muovi · pulsanti: spada, potere, schivata',
    kb: { title: 'Comandi', rows: [['WASD / Frecce', 'Muovi'], ['J / Clic sinistro', 'Spada'], ['K / E / Clic destro', 'Potere'], ['Spazio / Shift', 'Schivata'], ['Esc / P', 'Pausa']], go: 'Premi un tasto per combattere' },
    btnSword: 'Spada', btnPower: 'Potere', btnDash: 'Schivata',
  },
};

let current = 'en';

export function detectLang() {
  let saved = null;
  try { saved = localStorage.getItem('stc-lang'); } catch (e) { /* ignore */ }
  if (saved && T[saved]) return saved;
  const list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
  for (const l of list) {
    const c = String(l).toLowerCase().slice(0, 2);
    if (T[c]) return c;
  }
  return 'en';
}

export function setLang(code) {
  if (!T[code]) code = 'en';
  current = code;
  try { localStorage.setItem('stc-lang', code); } catch (e) { /* ignore */ }
  document.documentElement.lang = code === 'pt' ? 'pt-BR' : code;
}

export function getLang() { return current; }
export function t() { return T[current]; }
