// La configurazione degli strumenti del metodo per UN progetto. Copiala nella cartella del progetto come
// metodo.config.mjs (o indica il file con METODO_CONFIG=percorso) e lancia gli strumenti da lì:
//   node ~/.claude/skills/design-system-generator/scripts/esame-impaginazione.mjs chromium tutti
export default {
  // Il sito servito in locale (npm run dev, o un server statico sulla cartella costruita)
  base: 'http://localhost:3000',

  // Le scelte del progetto che gli strumenti controllano. Si scrivono quando il progetto le ha decise (sono nel suo
  // catalogo); quelle non scritte non si controllano. Con profilo: 'progetto-a' valgono tutte quelle di progetto-a.
  // profilo: 'progetto-a',
  // dietro: 'filtro',       // quando una cosa va sopra, il resto si spegne con un filtro sui pezzi (sopra-qa.mjs)
  // copertura: 0.9,         // al telefono ciò che va sopra copre al massimo questa quota dello schermo (sopra-qa.mjs)
  // tendine: 'sistema',     // il progetto disegna le sue tendine: nessun select del sistema operativo (tendine-qa.mjs)
  // lingue: ['it', 'en'],   // le lingue servite (alfabeti-qa.mjs); senza, quella della pagina e l'inglese

  // Le pagine da provare. Basta l'indirizzo; con «dopo» si fa qualcosa prima di guardare (aprire un pannello, scorrere
  // fino in fondo perché entri ciò che entra quando si vede, scegliere una scena).
  pagine: [
    {nome: 'home', url: '/'},
    {nome: 'prezzi', url: '/prezzi'},
    // {nome: 'home-menu', url: '/', dopo: async p => { await p.click('[aria-label="Menu"]'); await p.waitForTimeout(400); }},
  ],

  // Ciò che l'esame non deve guardare perché è piccolo, tagliato o fuori apposta (miniature, righe che scorrono di lato,
  // un'anteprima del messaggio troncata). Si può anche mettere data-qa-salta sull'elemento.
  escludi: '',

  // Le zone che possono coprirsi apposta (un pannello che sale sopra il contenuto): due testi in zone diverse non
  // contano come «uno sopra l'altro». header, footer, nav, aside, main e le finestre aperte ci sono già.
  zone: '',

  // I pezzi della pagina (sopra-qa.mjs guarda se tornano com'erano; con dietro: 'filtro', se si spengono): il livello dove stanno le cose fisse, mai il loro
  // contenitore. Nel sistema progetto-a sono i nipoti di body.
  pezzi: 'body > :not(dialog, script, style, .avvisi) > :not(dialog, script, style)',

  // I fogli di lato che si aprono senza stare sopra a tutto (dialog.show()): non devono stare dentro un pezzo
  fogli: '',

  // Le cose che vanno sopra oltre alle finestre: come si aprono e cosa sono. sopra-qa.mjs controlla che si aprano e
  // che, chiuse, la pagina torni com'era; con dietro e copertura anche le scelte del progetto. Si provano al telefono
  // (390×844); con telefono: false al computer. Si chiudono con Esc, o con «chiudi» se non basta.
  sopra: [
    // {nome: 'assistente', url: '/app', apri: async p => p.click('[data-apri-assistente]'), elemento: '[data-palco]', chiudi: async p => p.click('[data-chiudi]')},
    // {nome: 'finestra, computer', url: '/', telefono: false, apri: async p => p.click('[data-apri]'), elemento: 'dialog[open]'},
  ],

  // I gesti da misurare a metà (gesti-meta.mjs): cosa si fa, cosa si misura, quanto dura il movimento.
  gesti: [
    // {nome: 'domanda che si apre', url: '/faq', fai: async p => p.click('details summary'), misura: 'details', proprieta: 'height', durata: 250},
  ],

  // I sorgenti (controlla-sorgenti.mjs): dove stanno i valori, i fogli di stile, le pagine costruite
  sorgenti: {
    token: 'src/styles/tokens.css',
    css: ['src/**/*.css'],
    html: ['dist/**/*.html'],
    // gli script che mettono variabili sugli elementi (setProperty('--x', …))
    script: ['src/**/*.{js,mjs,ts,tsx,jsx}'],
    // le variabili che si danno elemento per elemento (style="--i: 3") e non stanno nei token
    perElemento: ['--i'],
    // i vincoli estetici del progetto, se li ha decisi (con profilo: 'progetto-a' tutti e tre, con 3 animazioni):
    // vincoli: {effettiVietati: true, fontUnico: true, maxAnimazioniContinue: 3},
    // le soglie delle media query uguali a quelle del sistema, se nel progetto le @custom-media sono espanse
    // (Tailwind non le legge): '34rem', '72rem'…
    soglie: [],
  },

  // Le lettere di altre lingue servite dal sito, oltre alle 24 dell'UE (alfabeti-qa.mjs): {uk: 'абвгґдеєжзиіїй…'}
  alfabeti: {},

  lingua: 'it-IT',
  attesa: 600,                 // ms dopo il caricamento prima di guardare
  cartella: '/tmp/metodo-qa',  // foto e risultati
};
