// La configurazione degli strumenti del metodo per UN progetto. Copiala nella cartella del progetto come
// metodo.config.mjs (o indica il file con METODO_CONFIG=percorso) e lancia gli strumenti da lì:
//   node ~/.claude/skills/design-system-generator/scripts/esame-impaginazione.mjs chromium tutti
export default {
  // Il sito servito in locale (npm run dev, o un server statico sulla cartella costruita)
  base: 'http://localhost:3000',

  // Le scelte del progetto che gli strumenti controllano. Si scrivono quando il progetto le ha decise (sono nel suo
  // catalogo); quelle non scritte non si controllano.
  // dietro: 'filtro',       // quando una cosa va sopra, il resto si spegne con un filtro sui pezzi (sopra-qa.mjs)
  // copertura: quota massima decisa dal progetto, se prevista (numero fra 0 e 1)
  // tendine: 'sistema',     // il progetto disegna le sue tendine: nessun select del sistema operativo (tendine-qa.mjs)
  // lingue: ['it', 'en'],   // le lingue servite (alfabeti-qa.mjs); senza, quella della pagina e l'inglese

  // Le pagine da provare. Basta l'indirizzo; con «dopo» si fa qualcosa prima di guardare (aprire un pannello, scorrere
  // fino in fondo perché entri ciò che entra quando si vede, scegliere una scena).
  // Ogni stato che cambia l'impaginazione è una voce in più sulla stessa pagina: un menu o una scheda aperti, un
  // messaggio d'errore, un comando che ha risposto. «dopo» fa il gesto e aspetta che sia finito; «inVista» è il
  // selettore di ciò che il gesto ha aperto e della scena in cui si vede il suo effetto (i comandi e la bolla che
  // parla, non solo i comandi): devono vedersi lì dove sono, senza scorrere e non sotto una barra
  // (esame-impaginazione.mjs e dispositivi-qa.mjs: FUORI VISTA, COPERTO DOPO IL GESTO). Senza queste voci gli strumenti
  // guardano solo la pagina a riposo.
  pagine: [
    {nome: 'home', url: '/'},
    {nome: 'prezzi', url: '/prezzi'},
    // uno stato che esiste solo a certe misure: «dopo» restituisce false dove non c'è, e lì la voce è saltata
    // {nome: 'home-menu', url: '/', dopo: async p => { if (!await p.isVisible('[aria-label="Menu"]')) return false; await p.click('[aria-label="Menu"]'); await p.waitForTimeout(400); }, inVista: 'nav [role="menu"]'},
    // {nome: 'home-errore', url: '/', dopo: async p => { await p.click('#invia'); await p.waitForTimeout(400); }, inVista: '[role="alert"]'},
  ],

  // Ciò che a una misura il progetto ha deciso di non poter dare (sul telefono girato non ci sta tutto: vincono i
  // comandi). Una voce per decisione, tutta obbligatoria: la pagina o lo stato, le misure esatte (un asterisco vale per
  // tutte), l'etichetta della segnalazione, un pezzo della riga e dove è stato deciso. La segnalazione sta a parte
  // (LIMITE DICHIARATO) e non conta fra i difetti; un limite che non serve più viene segnalato e va tolto.
  // limiti: [{pagina: 'home-menu', misure: '844x390', che: 'FUORI VISTA', cosa: 'nav.menu', perche: 'deciso dalla direzione: CORREZIONI.md, «Telefono girato»'}],

  // Ciò che l'esame non deve guardare perché è piccolo, tagliato o fuori apposta (miniature, righe che scorrono di lato,
  // un'anteprima del messaggio troncata). Si può anche mettere data-qa-salta sull'elemento.
  escludi: '',

  // I ritratti di un'altra interfaccia dentro la pagina (la finestra di un'app ricostruita, uno schermo d'esempio): ciò
  // che contengono sembra un pulsante e non lo è per forza. pulsanti-finti-qa.mjs lo elenca a parte, da guardare.
  // ricostruzioni: '.finestra-ricostruita',

  // Le zone che possono coprirsi apposta (un pannello che sale sopra il contenuto): due testi in zone diverse non
  // contano come «uno sopra l'altro». header, footer, nav, aside, main e le finestre aperte ci sono già.
  zone: '',

  // I pezzi della pagina (sopra-qa.mjs guarda se tornano com'erano; con dietro: 'filtro', se si spengono): il livello dove stanno le cose fisse, mai il loro
  // contenitore. Adatta il selettore alla struttura effettiva del progetto.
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
    // Ogni gesto dichiara nome, url, fai, misura, proprieta e tempi o durata misurata.
    // verifica({prima, campioni, ridotto, errori}) controlla il contratto deciso dal progetto.
    // Senza questa funzione si raccolgono dati, ma l'esito resta non verificato.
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
    // i vincoli estetici del progetto, se li ha decisi senza valori impliciti:
    vincoli: {}, // effettiVietati: elenco di proprietà CSS; fontUnico: booleano; maxAnimazioniContinue: numero
    // le soglie delle media query uguali a quelle del sistema, se nel progetto le @custom-media sono espanse
    // (Tailwind non le legge): '34rem', '72rem'…
    soglie: [],
  },

  // Le lettere di altre lingue servite dal sito, oltre alle 24 dell'UE (alfabeti-qa.mjs): {uk: 'абвгґдеєжзиіїй…'}
  alfabeti: {},

  lingua: 'it-IT',
  attesa: 600,                 // ms dopo il caricamento prima di guardare
  // strettoCaratteri: 12,     // STRETTO: un testo che va a capo in un contenitore più stretto di tanti caratteri
  // composizione: [{daLarghezza: 1024, contenuto: 'main', larghezzaMinima: 900, primaAzione: 'main .azione', entro: 700}],
  //                           // COMPOSIZIONE: solo le decisioni del progetto sulla composizione ai computer
  // riciclo: 50,              // pagine dopo cui gli strumenti rinnovano il browser (la memoria di Firefox cresce)
  // lavoratori: 4,            // pagine provate insieme da esame-impaginazione.mjs e dispositivi-qa.mjs (meno su una macchina lenta)
  // contrasto: {normale: 5, grande: 4},  // contrasto-qa.mjs: i minimi che il progetto dichiara (senza: misura e non giudica); {normale: 4.5, grande: 3} dove WCAG AA è obbligatorio (references/accessibilita.md)
  // temi: ['light', 'dark'],  // contrasto-qa.mjs: le preferenze di colore da provare
  cartella: '/tmp/metodo-qa',  // foto e risultati
};
