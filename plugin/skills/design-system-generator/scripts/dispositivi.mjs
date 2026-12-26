// Le misure su cui si provano le schermate: pixel CSS del viewport, non dello schermo. Sono simulazioni: la verifica
// vera di un modello resta sul telefono vero. piega: 'verticale' (si apre come un libro) o 'orizzontale'.
export const DISPOSITIVI = [
  {nome: 'Telefono', nota: 'iPhone 16, Galaxy S25', w: 390, h: 844},
  {nome: 'Telefono piccolo', nota: 'Android economici, telefoni di qualche anno fa', w: 360, h: 740},
  {nome: 'Telefono girato', nota: 'in orizzontale', w: 844, h: 390},
  {nome: 'Galaxy Z Fold chiuso', nota: 'schermo esterno', w: 412, h: 915},
  {nome: 'Galaxy Z Fold aperto', nota: 'schermo interno', w: 750, h: 832, piega: 'verticale'},
  {nome: 'iPhone Duo chiuso', nota: 'schermo esterno 5,4″ · simulatore di Xcode', w: 466, h: 678},
  {nome: 'iPhone Duo aperto', nota: 'schermo interno 7,6″, più largo che alto · simulatore di Xcode', w: 951, h: 669, piega: 'verticale'},
  {nome: 'Huawei Pura X chiuso', nota: 'schermo esterno 3,5″, quadrato', w: 326, h: 326},
  {nome: 'Huawei Pura X aperto', nota: 'schermo interno 6,3″, 16:10', w: 440, h: 706, piega: 'orizzontale'},
  {nome: 'Huawei Pura X View', nota: 'non si piega: telefono largo · stima', w: 440, h: 744},
  {nome: 'Huawei Pura X Max chiuso', nota: 'schermo esterno 5,4″ · stima', w: 421, h: 616},
  {nome: 'Huawei Pura X Max aperto', nota: 'schermo interno 7,7″, più largo che alto · stima', w: 861, h: 609, piega: 'verticale'},
  {nome: 'Tablet', nota: 'iPad 11″, in verticale', w: 820, h: 1180},
  {nome: 'Tablet girato', nota: 'iPad 11″, in orizzontale', w: 1180, h: 820},
  {nome: 'Computer', nota: 'portatile', w: 1440, h: 900},
  {nome: 'Monitor', nota: 'Full HD, a tutto schermo', w: 1920, h: 1080},
  {nome: 'Monitor grande', nota: '27″ a 2560×1440, a tutto schermo', w: 2560, h: 1440},
];
