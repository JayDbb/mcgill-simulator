import { activityEnglish, activityFrench } from "../activities/strings.ts";
import { emoteEnglish, emoteFrench } from "../emotes/strings.ts";
import { photoEnglish, photoFrench } from "../photo/strings.ts";
import { socialEnglish, socialFrench } from "./social/strings.ts";
import { wayfindEnglish, wayfindFrench } from "./wayfinding/strings.ts";
import { passportEnglish, passportFrench } from "./passport/strings.ts";
import { shareEnglish, shareFrench } from "./share/strings.ts";
import { whereEnglish, whereFrench } from "./whereis/strings.ts";

const STORAGE_KEY = "mcgill.language";

const english = {
  ...socialEnglish,
  ...activityEnglish,
  ...wayfindEnglish,
  ...passportEnglish,
  ...shareEnglish,
  ...whereEnglish,
  ...emoteEnglish,
  ...photoEnglish,
  title: "McGill Simulator (prototype)",
  productTitle: "McGill Simulator",
  play: "Play",
  view: "3D campus view",
  loading: "Loading campus data…",
  building: "Building the campus",
  loadingDownload: "Downloading campus data",
  loadingDecode: "Reading the world pack",
  loadingShaders: "Preparing graphics",
  propsError: "Trees and street props could not load",
  loadingProgress: "Loading progress",
  contextLost: "The graphics context was lost. Waiting to recover…",
  contextRestored: "Graphics recovered. Quality set to Low for stability.",
  startError: "Could not start",
  minimap: "North-up minimap",
  hudTime: "Time",
  hudWeather: "Weather",
  timeDay: "Day",
  timeDusk: "Dusk",
  timeNight: "Night",
  weatherClear: "Clear",
  weatherOvercast: "Overcast",
  weatherSnow: "Snow",
  weatherRain: "Rain",
  hudSeason: "Season",
  seasonWinter: "Winter",
  seasonAutumn: "Autumn",
  seasonSummer: "Summer",
  help: "WASD · Shift · Space · E bike · B call · G bell · H dash · F view · Q shoulder · V FP · M map · P find · O clear · L sled · J snowball · K passport · U share · I where · Y photo · 1-4 emotes · Esc",
  resetKeys: "Reset Keys",
  sensitivity: "Camera sensitivity",
  northUp: "Minimap north-up",
  showFps: "Show FPS",
  fpsUnit: "fps",
  reducedMotion: "Reduced motion",
  highContrast: "High contrast",
  pixelLook: "Pixel look",
  frameCap: "Frame cap",
  frameCap30: "30 fps",
  frameCap60: "60 fps",
  frameCapUncapped: "Uncapped",
  quality: "Quality",
  qualityAuto: "Auto",
  qualityLow: "Low",
  qualityMedium: "Medium",
  qualityHigh: "High",
  lifeDensity: "Campus life",
  lifeDensityAuto: "Auto",
  lifeDensityOff: "Off",
  lifeDensityLow: "Low",
  lifeDensityMedium: "Medium",
  lifeDensityHigh: "High",
  audioMute: "Mute ambient sound",
  audioVolume: "Ambient volume",
  settingsTitle: "Settings",
  settingsOpen: "Settings",
  resume: "Resume",
  mainMenu: "Main menu",
  tabControls: "Controls",
  tabCharacter: "Character",
  tabFun: "Fun Mode",
  tabDisplay: "Display",
  tabOnline: "Online",
  onlineNote: "Online features stay off until you enable them under Account and safety. This tab only hides remotes once you are present.",
  hidePlayers: "Hide other players",
  onlineStatusOff: "Not connected",
  onlineStatusConnecting: "Connecting…",
  onlineStatusJoined: "Connected · room {room} · {n} nearby",
  onlineCount: "{n} online",
  onlineOffline: "Online server offline",
  characterNote: "Coat colours preview live. Body, top and hair mesh options wait on a render hook.",
  characterName: "Name",
  characterOutfit: "Coat",
  characterLook: "Look code",
  characterApply: "Apply look code",
  characterReset: "Reset character",
  outfitRed: "Red",
  outfitMustard: "Mustard",
  outfitTeal: "Teal",
  outfitViolet: "Violet",
  controlsNote: "Desktop defaults: WASD move, Shift sprint, Space jump, E ride, B call bike, G bell, H Campus Dash, M map, Backquote debug.",
  funBindingsNote: "Fun Mode keys (click a row, then press a key):",
  funMaster: "Enable Fun Mode",
  funMasterNote: "Abilities stay off until Fun Mode is enabled. Each toggle works alone.",
  funWebSwing: "Web swing",
  funWallRun: "Wall run",
  funDoubleJump: "Double jump",
  funGlider: "Glider",
  funLedgeGrab: "Ledge grab",
  funChargeJump: "Charge jump",
  funRoll: "Dodge roll",
  bindWebSwing: "Web swing",
  bindChargeJump: "Charge jump",
  bindReleaseLedge: "Release ledge",
  bindGlider: "Glider",
  bindRoll: "Dodge roll",
  bindForward: "Move forward",
  bindBack: "Move back",
  bindLeft: "Move left",
  bindRight: "Move right",
  bindSprint: "Sprint",
  bindJump: "Jump",
  bindToggleDebug: "Debug panel",
  bindToggleMap: "Map",
  bindInteract: "Ride, dismount, interact",
  bindCallBike: "Call bike",
  bindDash: "Campus Dash",
  bindCycleView: "Camera view",
  bindSwapShoulder: "Swap camera shoulder",
  bindFirstPerson: "First person",
  bindPhoto: "Photo mode",
  bindEmoteWave: "Wave",
  bindEmoteCheer: "Cheer",
  bindEmoteSit: "Sit",
  bindSnowAngel: "Snow angel",
  bindFindPlace: "Find a building",
  bindClearWaypoint: "Clear waypoint",
  bindShareHere: "Share this place",
  bindWhereIs: "Where on campus is this?",
  bindRefusedEmpty: "That key cannot be used. Press another one.",
  bindRefusedSlot: "That key slot does not exist.",
  bindRefusedOther: "That key was not accepted.",
  bindTaken: "Key taken from",
  ridePrompt: "E Ride",
  rackPrompt: "E Take a bike",
  bikeHint: "W pedal · S brake, hold to back up · A/D steer · Shift sprint · Space hop · G bell",
  bikeHintTouch: "Stick: pedal, brake and steer · Tap Bike to get off",
  speedUnit: "km/h",
  dismountPrompt: "E Dismount",
  dashStartPrompt: "H Campus Dash",
  dashName: "Campus Dash",
  dashNameFun: "Fun Campus Dash",
  dashFinished: "Campus Dash done",
  dashFinishedFun: "Fun Campus Dash done",
  dashAbandoned: "Campus Dash abandoned",
  dashBest: "best",
  dashRetry: "H to retry",
  dashAgain: "H again",
  dashHoldAbandon: "Hold H to abandon",
  dashAbandoning: "Abandoning",
  touchJump: "Jump",
  touchBike: "Bike",
  touchBell: "Bell",
  touchBikeLabel: "Ride or call bike",
  touchSwing: "Swing",
  touchGlider: "Glide",
  fullMapTitle: "Campus map",
  fullMapCanvas: "Campus map",
  directoryTitle: "Campus directory",
  directoryBack: "Back to the title screen",
  directorySearch: "Find a campus place",
  directoryEmpty: "No matching campus places.",
  directoryMap: "North-up map of campus",
  directoryBuilding: "Building",
  directoryArea: "Outdoor area",
  mapPlaceHint: "Click to place a marker. Pan with the arrow keys, zoom with +/−, and press Enter to teleport.",
  mapMarkerPlaced: "Marker placed",
  teleport: "Teleport",
  close: "Close",
  captionLowerField: "Lower Field",
  captionArts: "Arts Building",
  captionRedpath: "Redpath Museum",
  captionRoddick: "Roddick Gates",
  terrainNotice: "Terrain is a stand-in, not real elevation.",
  elevationCredit: "Elevation: contains information licensed under the Open Government Licence – Canada.",
  affiliation: "Unofficial prototype, not affiliated with McGill University.",
  mapData: "Map data ©",
  contributors: "OpenStreetMap contributors",
  language: "Language",
  creditsOpen: "Credits",
  creditsClose: "Close credits",
};

export type Message = keyof typeof english;

const french: Record<Message, string> = {
  ...socialFrench,
  ...activityFrench,
  ...wayfindFrench,
  ...passportFrench,
  ...shareFrench,
  ...whereFrench,
  ...emoteFrench,
  ...photoFrench,
  title: "Simulateur McGill (prototype)",
  productTitle: "Simulateur McGill",
  play: "Jouer",
  view: "Vue 3D du campus",
  loading: "Chargement des données du campus…",
  building: "Construction du campus",
  loadingDownload: "Téléchargement des données du campus",
  loadingDecode: "Lecture des données du monde",
  loadingShaders: "Préparation des graphismes",
  propsError: "Impossible de charger les arbres et le mobilier urbain",
  loadingProgress: "Progression du chargement",
  contextLost: "Le contexte graphique a été perdu. Récupération en cours…",
  contextRestored: "Affichage rétabli. La qualité graphique a été réduite pour stabiliser le jeu.",
  startError: "Impossible de démarrer",
  minimap: "Minicarte orientée vers le nord",
  hudTime: "Heure",
  hudWeather: "Météo",
  timeDay: "Jour",
  timeDusk: "Crépuscule",
  timeNight: "Nuit",
  weatherClear: "Dégagé",
  weatherOvercast: "Couvert",
  weatherSnow: "Neige",
  weatherRain: "Pluie",
  hudSeason: "Saison",
  seasonWinter: "Hiver",
  seasonAutumn: "Automne",
  seasonSummer: "Été",
  help: "WASD · Maj · Espace · E vélo · B appeler · G sonnette · H course · F vue · Q épaule · V première personne · M carte · P trouver · O effacer · L luge · J boule de neige · K passeport · U partager · I où · Y photo · 1-4 gestes · Échap",
  resetKeys: "Réinitialiser les touches",
  sensitivity: "Sensibilité de la caméra",
  northUp: "Minicarte orientée vers le nord",
  showFps: "Afficher les images par seconde",
  fpsUnit: "i/s",
  reducedMotion: "Réduire les animations",
  highContrast: "Contraste élevé",
  pixelLook: "Style pixel",
  frameCap: "Limite d’images par seconde",
  frameCap30: "30 i/s",
  frameCap60: "60 i/s",
  frameCapUncapped: "Sans limite",
  quality: "Qualité",
  qualityAuto: "Auto",
  qualityLow: "Faible",
  qualityMedium: "Moyenne",
  qualityHigh: "Élevée",
  lifeDensity: "Vie du campus",
  lifeDensityAuto: "Auto",
  lifeDensityOff: "Désactivée",
  lifeDensityLow: "Faible",
  lifeDensityMedium: "Moyenne",
  lifeDensityHigh: "Élevée",
  audioMute: "Couper le son d’ambiance",
  audioVolume: "Volume d’ambiance",
  settingsTitle: "Réglages",
  settingsOpen: "Réglages",
  resume: "Reprendre",
  mainMenu: "Menu principal",
  tabControls: "Commandes",
  tabCharacter: "Personnage",
  tabFun: "Mode fun",
  tabDisplay: "Affichage",
  tabOnline: "En ligne",
  onlineNote: "Les fonctions en ligne restent désactivées jusqu’à ce que vous les activiez sous Compte et sécurité. Cet onglet ne fait que masquer les autres une fois que vous êtes présent.",
  hidePlayers: "Masquer les autres joueurs",
  onlineStatusOff: "Non connecté",
  onlineStatusConnecting: "Connexion…",
  onlineStatusJoined: "Connecté · salle {room} · {n} à proximité",
  onlineCount: "{n} en ligne",
  onlineOffline: "Serveur en ligne hors service",
  characterNote: "Les couleurs de manteau s’aperçoivent en direct. Corps, haut et cheveux attendent un crochet de rendu.",
  characterName: "Nom",
  characterOutfit: "Manteau",
  characterLook: "Code d’apparence",
  characterApply: "Appliquer le code",
  characterReset: "Réinitialiser le personnage",
  outfitRed: "Rouge",
  outfitMustard: "Moutarde",
  outfitTeal: "Sarcelle",
  outfitViolet: "Violet",
  controlsNote: "Touches par défaut : WASD pour se déplacer, Maj pour courir, Espace pour sauter, E pour monter à vélo, B pour appeler le vélo, G pour la sonnette, H pour la course du campus, M pour la carte et accent grave pour le débogage.",
  funBindingsNote: "Touches du mode fun (cliquer une ligne, puis une touche) :",
  funMaster: "Activer le mode fun",
  funMasterNote: "Les capacités restent désactivées tant que le mode fun est éteint. Chaque bascule fonctionne seule.",
  funWebSwing: "Balancement",
  funWallRun: "Course murale",
  funDoubleJump: "Double saut",
  funGlider: "Planeur",
  funLedgeGrab: "Accrochage",
  funChargeJump: "Saut chargé",
  funRoll: "Roulade",
  bindWebSwing: "Balancement",
  bindChargeJump: "Saut chargé",
  bindReleaseLedge: "Lâcher la corniche",
  bindGlider: "Planeur",
  bindRoll: "Roulade",
  bindForward: "Avancer",
  bindBack: "Reculer",
  bindLeft: "Aller à gauche",
  bindRight: "Aller à droite",
  bindSprint: "Sprint",
  bindJump: "Sauter",
  bindToggleDebug: "Panneau de débogage",
  bindToggleMap: "Carte",
  bindInteract: "Monter, descendre, interagir",
  bindCallBike: "Appeler le vélo",
  bindDash: "Course sur le campus",
  bindCycleView: "Vue de la caméra",
  bindSwapShoulder: "Changer d’épaule de la caméra",
  bindFirstPerson: "Vue à la première personne",
  bindPhoto: "Mode photo",
  bindEmoteWave: "Saluer",
  bindEmoteCheer: "Applaudir",
  bindEmoteSit: "S’asseoir",
  bindSnowAngel: "Ange dans la neige",
  bindFindPlace: "Trouver un bâtiment",
  bindClearWaypoint: "Effacer le repère",
  bindShareHere: "Partager cet endroit",
  bindWhereIs: "Où est-ce sur le campus ?",
  bindRefusedEmpty: "Cette touche est inutilisable. Appuyez sur une autre.",
  bindRefusedSlot: "Cet emplacement de touche n’existe pas.",
  bindRefusedOther: "Cette touche n’a pas été acceptée.",
  bindTaken: "Touche retirée à",
  ridePrompt: "E Monter à vélo",
  rackPrompt: "E Prendre un vélo",
  bikeHint: "W pédaler · S freiner, maintenir pour reculer · A/D tourner · Maj sprint · Espace sauter · G sonnette",
  bikeHintTouch: "Manette : pédaler, freiner et tourner · Toucher Vélo pour descendre",
  speedUnit: "km/h",
  dismountPrompt: "E Descendre du vélo",
  dashStartPrompt: "H Course du campus",
  dashName: "Course du campus",
  dashNameFun: "Course fun du campus",
  dashFinished: "Course du campus terminée",
  dashFinishedFun: "Course fun du campus terminée",
  dashAbandoned: "Course du campus abandonnée",
  dashBest: "meilleur temps",
  dashRetry: "H pour réessayer",
  dashAgain: "H pour rejouer",
  dashHoldAbandon: "Maintenez H pour abandonner",
  dashAbandoning: "Abandon en cours",
  touchJump: "Sauter",
  touchBike: "Vélo",
  touchBell: "Cloche",
  touchBikeLabel: "Monter à vélo ou appeler le vélo",
  touchSwing: "Balancer",
  touchGlider: "Planer",
  fullMapTitle: "Carte du campus",
  fullMapCanvas: "Carte du campus",
  directoryTitle: "Répertoire du campus",
  directoryBack: "Retour à l’écran d’accueil",
  directorySearch: "Rechercher un lieu sur le campus",
  directoryEmpty: "Aucun lieu trouvé.",
  directoryMap: "Carte du campus orientée vers le nord",
  directoryBuilding: "Bâtiment",
  directoryArea: "Espace extérieur",
  mapPlaceHint: "Cliquez pour placer un marqueur. Déplacez la carte avec les flèches, zoomez avec +/− et téléportez-vous avec Entrée.",
  mapMarkerPlaced: "Marqueur placé",
  teleport: "Téléporter",
  close: "Fermer",
  captionLowerField: "Terrain inférieur",
  captionArts: "Pavillon des Arts",
  captionRedpath: "Musée Redpath",
  captionRoddick: "Portail Roddick",
  terrainNotice: "Le relief provisoire ne correspond pas aux élévations réelles.",
  elevationCredit: "Élévation : contient des informations visées par la Licence du gouvernement ouvert – Canada.",
  affiliation: "Prototype non officiel, sans affiliation à l’Université McGill.",
  mapData: "Données cartographiques ©",
  contributors: "contributeurs d’OpenStreetMap",
  language: "Langue",
  creditsOpen: "Crédits",
  creditsClose: "Fermer les crédits",
};

export const messages = { en: english, fr: french };
type Language = keyof typeof messages;
const decimals = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
const timerFormats: Record<Language, Intl.NumberFormat> = {
  en: new Intl.NumberFormat("en-CA", decimals),
  fr: new Intl.NumberFormat("fr-CA", decimals),
};

function isMessage(value: string | undefined): value is Message {
  return value !== undefined && Object.hasOwn(english, value);
}

function selectedLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "fr") return saved;
  } catch {
    // An offline session still has a language when storage is unavailable.
  }
  return navigator.language.split("-")[0] === "fr" ? "fr" : "en";
}

export class Locale {
  private language = selectedLanguage();

  constructor(select: HTMLSelectElement) {
    select.value = this.language;
    select.addEventListener("change", () => {
      this.language = select.value === "fr" ? "fr" : "en";
      try {
        localStorage.setItem(STORAGE_KEY, this.language);
      } catch {
        // The current page can still switch languages.
      }
      this.apply();
    });
    this.apply();
  }

  setText(element: HTMLElement, message: Message, detail = ""): void {
    element.dataset.text = message;
    element.dataset.detail = detail;
    this.updateText(element, message);
  }

  setLabel(element: HTMLElement, message: Message): void {
    element.dataset.label = message;
    element.setAttribute("aria-label", this.text(message));
  }

  timer(value: number): string {
    return timerFormats[this.language].format(value);
  }

  /** Resolve a message key for prompts and live copy. */
  t(message: Message): string {
    return this.text(message);
  }

  private updateText(element: HTMLElement, message: Message): void {
    const detail = element.dataset.detail;
    element.textContent = this.text(message) + (detail ? `: ${detail}` : "");
  }

  private text(message: Message): string {
    return messages[this.language][message];
  }

  private apply(): void {
    document.documentElement.lang = this.language;
    document.title = this.text("title");
    for (const element of document.querySelectorAll<HTMLElement>("[data-text]")) {
      if (isMessage(element.dataset.text)) this.updateText(element, element.dataset.text);
    }
    for (const element of document.querySelectorAll<HTMLElement>("[data-label]")) {
      if (isMessage(element.dataset.label)) element.setAttribute("aria-label", this.text(element.dataset.label));
    }
  }
}
