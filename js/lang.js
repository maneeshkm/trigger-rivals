// Trigger Rivals - menu languages: Spanish, Hindi, Portuguese, French and German for the menus (English is what the game itself writes)
(function () {
  'use strict';
  const TR = window.TR;

  const LIST = [{ id: 'en', name: 'English' }, { id: 'es', name: 'Español' }, { id: 'hi', name: 'हिन्दी' }, { id: 'pt', name: 'Português' }, { id: 'fr', name: 'Français' }, { id: 'de', name: 'Deutsch' }];

  // The dictionary. The key is the English text exactly as it shows on screen (without the spaces around it).
  // A language that is left out of an entry, or says the same as the English, keeps the English.
  // Only fixed menu text belongs here: nothing with a number or a name put into it by the game, no weapon or skin names, no chat.
  // Never add 'DRIVE' or 'EXIT': js/veh.js reads that button's text back every frame.
  const D = {
    // ---- main menu ----
    'PLAY': { es: 'JUGAR', hi: 'खेलो', pt: 'JOGAR', fr: 'JOUER', de: 'SPIELEN' },
    'CUSTOM MATCH': { es: 'CREAR PARTIDA', hi: 'अपना मैच', pt: 'CRIAR PARTIDA', fr: 'MATCH PERSO', de: 'EIGENES MATCH' },
    'Knock out your rivals. First team to win 5 rounds takes the match.': { es: 'Noquea a tus rivales. El primer equipo que gane 5 rondas se lleva la partida.', hi: 'अपने विरोधियों को नॉकआउट करो। जो टीम पहले 5 राउंड जीते, मैच उसका।', pt: 'Nocauteie seus rivais. O primeiro time a vencer 5 rodadas leva a partida.', fr: 'Mets tes rivaux K.-O. La première équipe à gagner 5 manches remporte le match.', de: 'Schalte deine Rivalen aus. Das erste Team mit 5 gewonnenen Runden gewinnt das Match.' },
    'PLAY takes you to the lobby. Press PLAY there to jump into a random match.': { es: 'JUGAR te lleva al lobby. Pulsa JUGAR ahí para entrar a una partida al azar.', hi: 'खेलो दबाने पर लॉबी खुलती है। वहाँ फिर खेलो दबाओ और किसी भी मैच में कूद पड़ो।', pt: 'JOGAR leva você ao lobby. Aperte JOGAR lá para entrar em uma partida aleatória.', fr: "JOUER t'emmène au salon. Appuie sur JOUER là-bas pour lancer un match au hasard.", de: 'SPIELEN bringt dich in die Lobby. Drück dort SPIELEN für ein zufälliges Match.' },
    'Right thumb moves. Drag the left side of the screen to look around.': { es: 'El pulgar derecho te mueve. Arrastra el lado izquierdo de la pantalla para mirar.', hi: 'दायाँ अँगूठा चलाता है। चारों ओर देखने के लिए स्क्रीन का बायाँ हिस्सा खींचो।', pt: 'O polegar direito move você. Arraste o lado esquerdo da tela para olhar em volta.', fr: "Le pouce droit te déplace. Fais glisser le côté gauche de l'écran pour regarder autour.", de: 'Der rechte Daumen bewegt dich. Zieh über die linke Bildschirmseite, um dich umzusehen.' },
    'Buttons on the left shoot, aim, jump, reload and slide. Push the stick far up to sprint.': { es: 'Los botones de la izquierda disparan, apuntan, saltan, recargan y deslizan. Empuja la palanca bien arriba para correr.', hi: 'बाईं ओर के बटन से फ़ायर, निशाना, कूदना, रीलोड और फिसलना होता है। दौड़ने के लिए स्टिक को पूरा ऊपर करो।', pt: 'Os botões da esquerda atiram, miram, pulam, recarregam e deslizam. Empurre o direcional bem para cima para correr.', fr: 'Les boutons de gauche servent à tirer, viser, sauter, recharger et glisser. Pousse le stick tout en haut pour courir.', de: 'Die Tasten links schießen, zielen, springen, laden nach und rutschen. Schieb den Stick ganz nach oben zum Sprinten.' },
    'Left thumb moves. Drag the right side of the screen to look around.': { es: 'El pulgar izquierdo te mueve. Arrastra el lado derecho de la pantalla para mirar.', hi: 'बायाँ अँगूठा चलाता है। चारों ओर देखने के लिए स्क्रीन का दायाँ हिस्सा खींचो।', pt: 'O polegar esquerdo move você. Arraste o lado direito da tela para olhar em volta.', fr: "Le pouce gauche te déplace. Fais glisser le côté droit de l'écran pour regarder autour.", de: 'Der linke Daumen bewegt dich. Zieh über die rechte Bildschirmseite, um dich umzusehen.' },
    'Buttons on the right shoot, aim, jump, reload and slide. Push the stick far up to sprint.': { es: 'Los botones de la derecha disparan, apuntan, saltan, recargan y deslizan. Empuja la palanca bien arriba para correr.', hi: 'दाईं ओर के बटन से फ़ायर, निशाना, कूदना, रीलोड और फिसलना होता है। दौड़ने के लिए स्टिक को पूरा ऊपर करो।', pt: 'Os botões da direita atiram, miram, pulam, recarregam e deslizam. Empurre o direcional bem para cima para correr.', fr: 'Les boutons de droite servent à tirer, viser, sauter, recharger et glisser. Pousse le stick tout en haut pour courir.', de: 'Die Tasten rechts schießen, zielen, springen, laden nach und rutschen. Schieb den Stick ganz nach oben zum Sprinten.' },
    'Turn your phone sideways to play': { es: 'Gira tu teléfono de lado para jugar', hi: 'खेलने के लिए फ़ोन को आड़ा घुमाओ', pt: 'Vire o celular de lado para jogar', fr: 'Tourne ton téléphone sur le côté pour jouer', de: 'Dreh dein Handy quer, um zu spielen' },
    "WHAT'S NEW": { es: 'NOVEDADES', hi: 'नया क्या है', pt: 'NOVIDADES', fr: 'NOUVEAUTÉS', de: 'NEUES' },
    'SEE ALL': { es: 'VER TODO', hi: 'सब देखो', pt: 'VER TUDO', fr: 'TOUT VOIR', de: 'ALLES ANSEHEN' },
    'FEEDBACK': { es: 'TU OPINIÓN', hi: 'फ़ीडबैक', pt: 'FEEDBACK', fr: 'TON AVIS', de: 'FEEDBACK' },
    // the list of keys under the menu and the pause screen
    'move': { es: 'mover', hi: 'चलो', pt: 'mover', fr: 'bouger', de: 'laufen' },
    'look': { es: 'mirar', hi: 'देखो', pt: 'olhar', fr: 'regarder', de: 'umsehen' },
    'aim': { es: 'apuntar', hi: 'निशाना', pt: 'mirar', fr: 'viser', de: 'zielen' },
    'shoot': { es: 'disparar', hi: 'फ़ायर', pt: 'atirar', fr: 'tirer', de: 'schießen' },
    'reload': { es: 'recargar', hi: 'रीलोड', pt: 'recarregar', fr: 'recharger', de: 'nachladen' },
    'swap weapon': { es: 'cambiar arma', hi: 'हथियार बदलो', pt: 'trocar arma', fr: "changer d'arme", de: 'Waffe wechseln' },
    'jump': { es: 'saltar', hi: 'कूदो', pt: 'pular', fr: 'sauter', de: 'springen' },
    'slide': { es: 'deslizar', hi: 'फिसलो', pt: 'deslizar', fr: 'glisser', de: 'rutschen' },
    'emote': { es: 'gesto', hi: 'इमोट', pt: 'gesto', fr: 'emote', de: 'Emote' },
    'weapons': { es: 'armas', hi: 'हथियार', pt: 'armas', fr: 'armes', de: 'Waffen' },
    'sprint': { es: 'correr', hi: 'दौड़ो', pt: 'correr', fr: 'courir', de: 'sprinten' },
    'chat': { es: 'chat', hi: 'चैट', pt: 'chat', fr: 'chat', de: 'Chat' },
    'scores': { es: 'puntajes', hi: 'स्कोर', pt: 'placar', fr: 'scores', de: 'Punkte' },
    'or': { es: 'o', hi: 'या', pt: 'ou', fr: 'ou', de: 'oder' },
    'pause': { es: 'pausa', hi: 'पॉज़', pt: 'pausa', fr: 'pause', de: 'Pause' },
    'Mouse': { es: 'Mouse', hi: 'माउस', pt: 'Mouse', fr: 'Souris', de: 'Maus' },
    'Click': { es: 'Clic', hi: 'क्लिक', pt: 'Clique', fr: 'Clic', de: 'Klick' },

    // ---- lobby buttons, and the fixed signs and touch buttons of a match ----
    'WEAPONS': { es: 'ARMAS', hi: 'हथियार', pt: 'ARMAS', fr: 'ARMES', de: 'WAFFEN' },
    'RANGE': { es: 'PRÁCTICA', hi: 'अभ्यास', pt: 'TREINO', fr: 'TIR', de: 'TRAINING' },
    'CUSTOM': { es: 'CREAR', hi: 'अपना मैच', pt: 'CRIAR', fr: 'PERSO', de: 'EIGENES' },
    'ONLINE': { es: 'EN LÍNEA', hi: 'ऑनलाइन', pt: 'ONLINE', fr: 'EN LIGNE', de: 'ONLINE' },
    'DAILY': { es: 'DIARIO', hi: 'रोज़ाना', pt: 'DIÁRIO', fr: 'QUOTIDIEN', de: 'TÄGLICH' },
    'PROFILE': { es: 'PERFIL', hi: 'प्रोफ़ाइल', pt: 'PERFIL', fr: 'PROFIL', de: 'PROFIL' },
    'EMOTE': { es: 'GESTO', hi: 'इमोट', pt: 'GESTO', fr: 'EMOTE', de: 'EMOTE' },
    'SETTINGS': { es: 'AJUSTES', hi: 'सेटिंग्स', pt: 'AJUSTES', fr: 'RÉGLAGES', de: 'OPTIONEN' },
    'VIEW': { es: 'VISTA', hi: 'व्यू', pt: 'VISÃO', fr: 'VUE', de: 'SICHT' },
    'LEAVE': { es: 'SALIR', hi: 'छोड़ो', pt: 'SAIR', fr: 'QUITTER', de: 'VERLASSEN' },
    'FIRE': { es: 'FUEGO', hi: 'फ़ायर', pt: 'FOGO', fr: 'FEU', de: 'FEUER' },
    'AIM': { es: 'MIRA', hi: 'निशाना', pt: 'MIRA', fr: 'VISER', de: 'ZIELEN' },
    'JUMP': { es: 'SALTO', hi: 'कूदो', pt: 'PULO', fr: 'SAUT', de: 'SPRUNG' },
    'RELOAD': { es: 'CARGAR', hi: 'रीलोड', pt: 'RECARGA', fr: 'CHARGER', de: 'LADEN' },
    'SLIDE': { es: 'DESLIZA', hi: 'फिसलो', pt: 'DESLIZE', fr: 'GLISSE', de: 'RUTSCH' },
    'STRIKE': { es: 'ATAQUE', hi: 'हमला', pt: 'ATAQUE', fr: 'FRAPPE', de: 'ANGRIFF' },
    'HOOK': { es: 'GANCHO', hi: 'हुक', pt: 'GANCHO', fr: 'GRAPPIN', de: 'HAKEN' },
    'DASH': { es: 'IMPULSO', hi: 'डैश', pt: 'IMPULSO', fr: 'DASH', de: 'DASH' },
    'DUEL': { es: 'DUELO', hi: 'मुकाबला', pt: 'DUELO', fr: 'DUEL', de: 'DUELL' },
    'FLARE': { es: 'BENGALA', hi: 'फ़्लेयर', pt: 'FLARE', fr: 'LEURRE', de: 'FLARE' },
    'PING': { es: 'MARCAR', hi: 'पिंग', pt: 'MARCAR', fr: 'PING', de: 'PING' },
    'PAUSE': { es: 'PAUSA', hi: 'पॉज़', pt: 'PAUSA', fr: 'PAUSE', de: 'PAUSE' },
    'SCORES': { es: 'PUNTAJES', hi: 'स्कोर', pt: 'PLACAR', fr: 'SCORES', de: 'PUNKTE' },
    'CHAT': { es: 'CHAT', hi: 'चैट', pt: 'CHAT', fr: 'CHAT', de: 'CHAT' },
    'Chat': { es: 'Chat', hi: 'चैट', pt: 'Chat', fr: 'Chat', de: 'Chat' },
    'SEND': { es: 'ENVIAR', hi: 'भेजो', pt: 'ENVIAR', fr: 'ENVOYER', de: 'SENDEN' },
    'MIC OFF': { es: 'MIC APAGADO', hi: 'माइक बंद', pt: 'MIC DESLIGADO', fr: 'MICRO COUPÉ', de: 'MIKRO AUS' },
    'MIC ON': { es: 'MIC ENCENDIDO', hi: 'माइक चालू', pt: 'MIC LIGADO', fr: 'MICRO ACTIVÉ', de: 'MIKRO AN' },
    'BLUE': { es: 'AZUL', hi: 'नीली', pt: 'AZUL', fr: 'BLEU', de: 'BLAU' },
    'RED': { es: 'ROJO', hi: 'लाल', pt: 'VERMELHO', fr: 'ROUGE', de: 'ROT' },
    'ELIMINATED': { es: 'ELIMINADO', hi: 'आउट!', pt: 'ELIMINADO', fr: 'ÉLIMINÉ', de: 'AUSGESCHIEDEN' },
    'KILLCAM': { es: 'REPETICIÓN', hi: 'रीप्ले', pt: 'REPLAY', fr: 'RALENTI', de: 'WIEDERHOLUNG' },
    'SHOOTING RANGE': { es: 'CAMPO DE TIRO', hi: 'शूटिंग रेंज', pt: 'ESTANDE DE TIRO', fr: 'STAND DE TIR', de: 'SCHIESSSTAND' },
    'FIRST TIME HERE?': { es: '¿PRIMERA VEZ AQUÍ?', hi: 'पहली बार आए हो?', pt: 'PRIMEIRA VEZ AQUI?', fr: 'PREMIÈRE FOIS ICI ?', de: 'ZUM ERSTEN MAL HIER?' },
    'Learn the controls in one minute and get $5,000.': { es: 'Aprende los controles en un minuto y gana $5,000.', hi: 'एक मिनट में कंट्रोल सीखो और $5,000 पाओ।', pt: 'Aprenda os controles em um minuto e ganhe $5,000.', fr: 'Apprends les commandes en une minute et gagne $5,000.', de: 'Lern die Steuerung in einer Minute und hol dir $5,000.' },
    'START TUTORIAL': { es: 'EMPEZAR TUTORIAL', hi: 'ट्यूटोरियल शुरू करो', pt: 'COMEÇAR TUTORIAL', fr: 'LANCER LE TUTORIEL', de: 'TUTORIAL STARTEN' },
    'NO THANKS': { es: 'NO, GRACIAS', hi: 'नहीं, शुक्रिया', pt: 'NÃO, OBRIGADO', fr: 'NON MERCI', de: 'NEIN DANKE' },
    'ROUND WON': { es: 'RONDA GANADA', hi: 'राउंड जीता', pt: 'RODADA VENCIDA', fr: 'MANCHE GAGNÉE', de: 'RUNDE GEWONNEN' },
    'ROUND LOST': { es: 'RONDA PERDIDA', hi: 'राउंड हारा', pt: 'RODADA PERDIDA', fr: 'MANCHE PERDUE', de: 'RUNDE VERLOREN' },

    // ---- match setup ----
    'MATCH SETUP': { es: 'PREPARAR PARTIDA', hi: 'मैच सेटअप', pt: 'MONTAR PARTIDA', fr: 'CRÉER UN MATCH', de: 'MATCH EINRICHTEN' },
    'BACK': { es: 'ATRÁS', hi: 'वापस', pt: 'VOLTAR', fr: 'RETOUR', de: 'ZURÜCK' },
    'Mode': { es: 'Modo', hi: 'मोड', pt: 'Modo', fr: 'Mode', de: 'Modus' },
    'Map': { es: 'Mapa', hi: 'मैप', pt: 'Mapa', fr: 'Carte', de: 'Karte' },
    'Bot level': { es: 'Nivel de los bots', hi: 'बॉट का लेवल', pt: 'Nível dos bots', fr: 'Niveau des bots', de: 'Bot-Stufe' },
    'Teams': { es: 'Equipos', hi: 'टीमें', pt: 'Times', fr: 'Équipes', de: 'Teams' },
    'BLUE TEAM': { es: 'EQUIPO AZUL', hi: 'नीली टीम', pt: 'TIME AZUL', fr: 'ÉQUIPE BLEUE', de: 'TEAM BLAU' },
    'RED TEAM': { es: 'EQUIPO ROJO', hi: 'लाल टीम', pt: 'TIME VERMELHO', fr: 'ÉQUIPE ROUGE', de: 'TEAM ROT' },
    'Weapons': { es: 'Armas', hi: 'हथियार', pt: 'Armas', fr: 'Armes', de: 'Waffen' },
    'LOADOUT & SHOP': { es: 'ARSENAL Y TIENDA', hi: 'लोडआउट और दुकान', pt: 'ARSENAL E LOJA', fr: 'ARSENAL ET BOUTIQUE', de: 'AUSRÜSTUNG & SHOP' },
    'MAP MAKER': { es: 'CREAR MAPA', hi: 'मैप मेकर', pt: 'CRIAR MAPA', fr: 'CRÉER UNE CARTE', de: 'KARTEN-EDITOR' },
    'Perk': { es: 'Ventaja', hi: 'पर्क', pt: 'Vantagem', fr: 'Atout', de: 'Bonus' },
    'Time of day': { es: 'Hora del día', hi: 'दिन का समय', pt: 'Hora do dia', fr: 'Heure du jour', de: 'Tageszeit' },
    'matches against bots': { es: 'partidas contra bots', hi: 'बॉट के ख़िलाफ़ मैच', pt: 'partidas contra bots', fr: 'matchs contre les bots', de: 'Matches gegen Bots' },
    'Weather': { es: 'Clima', hi: 'मौसम', pt: 'Clima', fr: 'Météo', de: 'Wetter' },
    'Special rules': { es: 'Reglas especiales', hi: 'ख़ास नियम', pt: 'Regras especiais', fr: 'Règles spéciales', de: 'Sonderregeln' },
    'pick any, or none': { es: 'elige varias o ninguna', hi: 'जो चाहो चुनो, या कोई नहीं', pt: 'escolha várias ou nenhuma', fr: 'plusieurs ou aucune', de: 'beliebig viele oder keine' },
    'ENTER LOBBY': { es: 'ENTRAR AL LOBBY', hi: 'लॉबी में जाओ', pt: 'ENTRAR NO LOBBY', fr: 'ALLER AU SALON', de: 'ZUR LOBBY' },
    'QUICK MATCH': { es: 'PARTIDA RÁPIDA', hi: 'क्विक मैच', pt: 'PARTIDA RÁPIDA', fr: 'MATCH RAPIDE', de: 'SCHNELLES MATCH' },
    'PLAY ONLINE': { es: 'JUGAR EN LÍNEA', hi: 'ऑनलाइन खेलो', pt: 'JOGAR ONLINE', fr: 'JOUER EN LIGNE', de: 'ONLINE SPIELEN' },
    'Online play is open': { es: 'El juego en línea está abierto', hi: 'ऑनलाइन खेल खुल गया है', pt: 'O jogo online está liberado', fr: 'Le jeu en ligne est ouvert', de: 'Online-Spiel ist freigeschaltet' },
    'how long a run is': { es: 'cuánto dura el reto', hi: 'एक रन कितना लंबा हो', pt: 'quanto dura o desafio', fr: 'la durée du défi', de: 'wie lang ein Durchlauf ist' },
    // game modes
    'Duel': { es: 'Duelo', hi: 'मुकाबला', pt: 'Duelo', fr: 'Duel', de: 'Duell' },
    'Duos': { es: 'Dúos', hi: 'जोड़ी', pt: 'Duplas', fr: 'Duos', de: 'Duos' },
    'Squads': { es: 'Escuadras', hi: 'दस्ते', pt: 'Esquadrões', fr: 'Escouades', de: 'Trupps' },
    'Big squads': { es: 'Escuadras grandes', hi: 'बड़े दस्ते', pt: 'Esquadrões grandes', fr: 'Grandes escouades', de: 'Große Trupps' },
    'Full teams': { es: 'Equipos completos', hi: 'पूरी टीमें', pt: 'Times completos', fr: 'Équipes complètes', de: 'Volle Teams' },
    'You vs seven': { es: 'Tú contra siete', hi: 'तुम बनाम सात', pt: 'Você contra sete', fr: 'Toi contre sept', de: 'Du gegen sieben' },
    'Huge maps with vehicles': { es: 'Mapas enormes con vehículos', hi: 'गाड़ियों वाले बहुत बड़े मैप', pt: 'Mapas enormes com veículos', fr: 'Cartes géantes avec véhicules', de: 'Riesige Karten mit Fahrzeugen' },
    'Gun Game': { es: 'Juego de Armas', hi: 'गन गेम', pt: 'Jogo das Armas', fr: 'Jeu des Armes', de: 'Waffenspiel' },
    'New gun every knockout': { es: 'Arma nueva con cada nocaut', hi: 'हर नॉकआउट पर नई गन', pt: 'Arma nova a cada nocaute', fr: 'Nouvelle arme à chaque K.-O.', de: 'Neue Waffe bei jedem K.o.' },
    'Zombies': { es: 'Zombis', hi: 'ज़ॉम्बी', pt: 'Zumbis', fr: 'Zombies', de: 'Zombies' },
    'Survive the waves': { es: 'Sobrevive a las oleadas', hi: 'लहरों से बचो', pt: 'Sobreviva às ondas', fr: 'Survis aux vagues', de: 'Überlebe die Wellen' },
    'King of the Hill': { es: 'Rey de la Colina', hi: 'पहाड़ी का राजा', pt: 'Rei da Colina', fr: 'Roi de la Colline', de: 'König des Hügels' },
    'Hold the middle to score': { es: 'Mantén el centro para sumar puntos', hi: 'पॉइंट के लिए बीच में टिके रहो', pt: 'Segure o centro para pontuar', fr: 'Tiens le centre pour marquer', de: 'Halte die Mitte für Punkte' },
    'Team Deathmatch': { es: 'Duelo por Equipos', hi: 'टीम मुकाबला', pt: 'Duelo em Equipe', fr: 'Duel par Équipes', de: 'Team-Duell' },
    'First team to 30 knockouts': { es: 'Gana el primer equipo con 30 nocauts', hi: 'जो टीम पहले 30 नॉकआउट करे', pt: 'Primeiro time com 30 nocautes', fr: 'Première équipe à 30 K.-O.', de: 'Erstes Team mit 30 K.o.' },
    'Capture the Zones': { es: 'Captura las Zonas', hi: 'ज़ोन पर कब्ज़ा', pt: 'Capture as Zonas', fr: 'Capture des Zones', de: 'Zonen erobern' },
    'Hold A, B and C to score': { es: 'Mantén A, B y C para sumar puntos', hi: 'पॉइंट के लिए A, B और C पकड़े रखो', pt: 'Segure A, B e C para pontuar', fr: 'Tiens A, B et C pour marquer', de: 'Halte A, B und C für Punkte' },
    'Infection': { es: 'Infección', hi: 'इन्फ़ेक्शन', pt: 'Infecção', fr: 'Infection', de: 'Infektion' },
    'Do not get tagged': { es: 'No dejes que te toquen', hi: 'किसी को छूने मत दो', pt: 'Não deixe te pegarem', fr: 'Ne te fais pas toucher', de: 'Lass dich nicht fangen' },
    'Ranked 1v1': { es: 'Clasificatoria 1v1', hi: 'रैंक्ड 1v1', pt: 'Ranqueada 1v1', fr: 'Classé 1v1', de: 'Rangliste 1v1' },
    'Climb from Bronze to Champion': { es: 'Sube de Bronce a Campeón', hi: 'ब्रॉन्ज़ से चैंपियन तक चढ़ो', pt: 'Suba do Bronze ao Campeão', fr: 'Grimpe de Bronze à Champion', de: 'Steig von Bronze zum Champion auf' },
    'Copy Bot': { es: 'Bot Copión', hi: 'नकलची बॉट', pt: 'Bot Imitador', fr: 'Bot Copieur', de: 'Kopier-Bot' },
    'A bot that copies you': { es: 'Un bot que te copia', hi: 'एक बॉट जो तुम्हारी नकल करता है', pt: 'Um bot que copia você', fr: 'Un bot qui te copie', de: 'Ein Bot, der dich nachmacht' },
    'Battle Royale': { hi: 'बैटल रॉयल' },
    'Last one standing wins': { es: 'Gana el último en pie', hi: 'आख़िर तक टिकने वाला जीतता है', pt: 'O último em pé vence', fr: 'Le dernier debout gagne', de: 'Wer zuletzt steht, gewinnt' },
    'Boss Fight': { es: 'Jefe Final', hi: 'बॉस फ़ाइट', pt: 'Luta do Chefão', fr: 'Combat de Boss', de: 'Bosskampf' },
    'Beat the giant robot': { es: 'Vence al robot gigante', hi: 'विशाल रोबोट को हराओ', pt: 'Vença o robô gigante', fr: 'Bats le robot géant', de: 'Besiege den Riesenroboter' },
    'Hide and Seek': { es: 'Escondidas', hi: 'छुपन-छुपाई', pt: 'Esconde-Esconde', fr: 'Cache-Cache', de: 'Verstecken' },
    'Hide as a crate': { es: 'Escóndete como una caja', hi: 'डिब्बा बनकर छिपो', pt: 'Esconda-se como uma caixa', fr: 'Cache-toi en caisse', de: 'Versteck dich als Kiste' },
    'Moon Snipers': { es: 'Francotiradores Lunares', hi: 'चाँद के स्नाइपर', pt: 'Snipers na Lua', fr: 'Snipers Lunaires', de: 'Mond-Scharfschützen' },
    'Low gravity, snipers only': { es: 'Poca gravedad, solo francotiradores', hi: 'कम गुरुत्वाकर्षण, सिर्फ़ स्नाइपर', pt: 'Pouca gravidade, só snipers', fr: 'Faible gravité, snipers uniquement', de: 'Wenig Schwerkraft, nur Scharfschützen' },
    'All In One': { es: 'Todo en Uno', hi: 'ऑल इन वन', pt: 'Tudo em Um', fr: 'Tout en Un', de: 'Alles in Einem' },
    'Every game mode in one run': { es: 'Todos los modos en un solo reto', hi: 'हर गेम मोड एक ही रन में', pt: 'Todos os modos em um só desafio', fr: 'Tous les modes en un seul défi', de: 'Alle Modi in einem Durchlauf' },
    'Quick mix': { es: 'Mezcla rápida', hi: 'छोटा मिक्स', pt: 'Mistura rápida', fr: 'Mix rapide', de: 'Kurzer Mix' },
    'Big mix': { es: 'Mezcla grande', hi: 'बड़ा मिक्स', pt: 'Mistura grande', fr: 'Grand mix', de: 'Großer Mix' },
    'Everything': { es: 'Todo', hi: 'सब कुछ', pt: 'Tudo', fr: 'Tout', de: 'Alles' },
    // maps and bot levels
    'Random': { es: 'Al azar', hi: 'कोई भी', pt: 'Aleatório', fr: 'Au hasard', de: 'Zufall' },
    'Surprise me': { es: 'Sorpréndeme', hi: 'चौंका दो', pt: 'Me surpreenda', fr: 'Surprends-moi', de: 'Überrasch mich' },
    'My Map': { es: 'Mi Mapa', hi: 'मेरा मैप', pt: 'Meu Mapa', fr: 'Ma Carte', de: 'Meine Karte' },
    'Built in the map maker': { es: 'Hecho en el creador de mapas', hi: 'मैप मेकर में बना', pt: 'Feito no criador de mapas', fr: "Créée dans l'éditeur de cartes", de: 'Im Karten-Editor gebaut' },
    'Level 1': { es: 'Nivel 1', hi: 'लेवल 1', pt: 'Nível 1', fr: 'Niveau 1', de: 'Stufe 1' },
    'Level 2': { es: 'Nivel 2', hi: 'लेवल 2', pt: 'Nível 2', fr: 'Niveau 2', de: 'Stufe 2' },
    'Level 3': { es: 'Nivel 3', hi: 'लेवल 3', pt: 'Nível 3', fr: 'Niveau 3', de: 'Stufe 3' },
    'Dumb bots': { es: 'Bots fáciles', hi: 'आसान बॉट', pt: 'Bots fáceis', fr: 'Bots faciles', de: 'Leichte Bots' },
    'Medium': { es: 'Medio', hi: 'मध्यम', pt: 'Médio', fr: 'Moyen', de: 'Mittel' },
    'Smart': { es: 'Listos', hi: 'होशियार', pt: 'Espertos', fr: 'Malins', de: 'Schlau' },
    // time of day, weather, special rules
    "Map's own": { es: 'Del mapa', hi: 'मैप वाला', pt: 'Do mapa', fr: 'Par défaut', de: 'Standard' },
    'Day': { es: 'Día', hi: 'दिन', pt: 'Dia', fr: 'Jour', de: 'Tag' },
    'Sunset': { es: 'Atardecer', hi: 'शाम', pt: 'Entardecer', fr: 'Soir', de: 'Abend' },
    'Night': { es: 'Noche', hi: 'रात', pt: 'Noite', fr: 'Nuit', de: 'Nacht' },
    'Surprise': { es: 'Sorpresa', hi: 'सरप्राइज़', pt: 'Surpresa', fr: 'Surprise', de: 'Zufall' },
    'Clear': { es: 'Despejado', hi: 'साफ़', pt: 'Limpo', fr: 'Dégagé', de: 'Klar' },
    'Rain': { es: 'Lluvia', hi: 'बारिश', pt: 'Chuva', fr: 'Pluie', de: 'Regen' },
    'Snow': { es: 'Nieve', hi: 'बर्फ़', pt: 'Neve', fr: 'Neige', de: 'Schnee' },
    'Fog': { es: 'Niebla', hi: 'कोहरा', pt: 'Neblina', fr: 'Brouillard', de: 'Nebel' },
    'Storm': { es: 'Tormenta', hi: 'तूफ़ान', pt: 'Tempestade', fr: 'Orage', de: 'Gewitter' },
    'Snipers only': { es: 'Solo francotiradores', hi: 'सिर्फ़ स्नाइपर', pt: 'Só snipers', fr: 'Snipers uniquement', de: 'Nur Scharfschützen' },
    'Everyone gets two sniper rifles': { es: 'Todos reciben dos rifles de francotirador', hi: 'सबको दो स्नाइपर राइफ़ल मिलती हैं', pt: 'Todos ganham dois rifles de sniper', fr: 'Tout le monde reçoit deux fusils de sniper', de: 'Alle bekommen zwei Scharfschützengewehre' },
    'One-hit knockouts': { es: 'Nocaut de un golpe', hi: 'एक वार में नॉकआउट', pt: 'Nocaute com um acerto', fr: 'K.-O. en un coup', de: 'K.o. mit einem Treffer' },
    'Any hit knocks out': { es: 'Cualquier golpe noquea', hi: 'कोई भी वार नॉकआउट कर देता है', pt: 'Qualquer acerto nocauteia', fr: 'Chaque coup met K.-O.', de: 'Jeder Treffer ist ein K.o.' },
    'Tiny players': { es: 'Jugadores diminutos', hi: 'नन्हे खिलाड़ी', pt: 'Jogadores minúsculos', fr: 'Joueurs minuscules', de: 'Winzige Spieler' },
    'Everybody is small': { es: 'Todos son pequeños', hi: 'सब छोटे हैं', pt: 'Todo mundo fica pequeno', fr: 'Tout le monde est petit', de: 'Alle sind klein' },
    'Low gravity': { es: 'Poca gravedad', hi: 'कम गुरुत्वाकर्षण', pt: 'Pouca gravidade', fr: 'Faible gravité', de: 'Wenig Schwerkraft' },
    'Jump high, float down': { es: 'Salta alto y baja flotando', hi: 'ऊँचा कूदो, धीरे-धीरे उतरो', pt: 'Pule alto e desça flutuando', fr: 'Saute haut, redescends en flottant', de: 'Hoch springen, sanft landen' },

    // ---- play online, and the room ----
    'Play with friends. One of you makes a room and tells the others its code.': { es: 'Juega con amigos. Uno crea una sala y les dice el código a los demás.', hi: 'दोस्तों के साथ खेलो। एक जना रूम बनाए और बाक़ी सबको उसका कोड बताए।', pt: 'Jogue com amigos. Um de vocês cria uma sala e passa o código para os outros.', fr: "Joue avec tes amis. L'un de vous crée une salle et donne son code aux autres.", de: 'Spiel mit Freunden. Einer erstellt einen Raum und sagt den anderen den Code.' },
    'Your name in the game': { es: 'Tu nombre en el juego', hi: 'गेम में तुम्हारा नाम', pt: 'Seu nome no jogo', fr: 'Ton nom dans le jeu', de: 'Dein Name im Spiel' },
    'Start a new room': { es: 'Crea una sala nueva', hi: 'नया रूम बनाओ', pt: 'Crie uma sala nova', fr: 'Crée une nouvelle salle', de: 'Neuen Raum erstellen' },
    'CREATE ROOM': { es: 'CREAR SALA', hi: 'रूम बनाओ', pt: 'CRIAR SALA', fr: 'CRÉER UNE SALLE', de: 'RAUM ERSTELLEN' },
    "Join a friend's room": { es: 'Entra a la sala de un amigo', hi: 'दोस्त के रूम में जाओ', pt: 'Entre na sala de um amigo', fr: "Rejoins la salle d'un ami", de: 'Dem Raum eines Freundes beitreten' },
    'JOIN': { es: 'ENTRAR', hi: 'जुड़ो', pt: 'ENTRAR', fr: 'REJOINDRE', de: 'BEITRETEN' },
    'WATCH': { es: 'MIRAR', hi: 'देखो', pt: 'ASSISTIR', fr: 'REGARDER', de: 'ZUSEHEN' },
    'Stay safe: other players see the name you type here and what you write in the chat. Never share your real name, where you live, or a password.': { es: 'Cuídate: los demás jugadores ven el nombre que escribes aquí y lo que escribes en el chat. Nunca compartas tu nombre real, dónde vives ni una contraseña.', hi: 'सुरक्षित रहो: दूसरे खिलाड़ी यहाँ लिखा तुम्हारा नाम और चैट में लिखी बातें देख सकते हैं। अपना असली नाम, घर का पता या पासवर्ड कभी मत बताओ।', pt: 'Fique seguro: os outros jogadores veem o nome que você digita aqui e o que você escreve no chat. Nunca conte seu nome verdadeiro, onde você mora ou uma senha.', fr: 'Reste prudent : les autres joueurs voient le nom que tu tapes ici et ce que tu écris dans le chat. Ne donne jamais ton vrai nom, ton adresse ou un mot de passe.', de: 'Bleib sicher: Andere Spieler sehen den Namen, den du hier eintippst, und was du im Chat schreibst. Verrate nie deinen echten Namen, deinen Wohnort oder ein Passwort.' },
    'Voice chat: your microphone stays off until you press MIC, and only the people in your room can hear you.': { es: 'Chat de voz: tu micrófono queda apagado hasta que pulses MIC, y solo te oyen las personas de tu sala.', hi: 'वॉइस चैट: जब तक तुम माइक बटन नहीं दबाते, माइक बंद रहता है, और सिर्फ़ तुम्हारे रूम के लोग तुम्हें सुन सकते हैं।', pt: 'Chat de voz: seu microfone fica desligado até você apertar MIC, e só as pessoas da sua sala podem ouvir você.', fr: "Chat vocal : ton micro reste coupé tant que tu n'appuies pas sur MICRO, et seules les personnes de ta salle peuvent t'entendre.", de: 'Sprachchat: Dein Mikrofon bleibt aus, bis du MIKRO drückst, und nur die Leute in deinem Raum können dich hören.' },
    'ROOM': { es: 'SALA', hi: 'रूम', pt: 'SALA', fr: 'SALLE', de: 'RAUM' },
    'COPY INVITE LINK': { es: 'COPIAR INVITACIÓN', hi: 'इनवाइट लिंक कॉपी करो', pt: 'COPIAR CONVITE', fr: "COPIER L'INVITATION", de: 'EINLADUNG KOPIEREN' },
    'LEAVE ROOM': { es: 'SALIR DE LA SALA', hi: 'रूम छोड़ो', pt: 'SAIR DA SALA', fr: 'QUITTER LA SALLE', de: 'RAUM VERLASSEN' },
    'Empty places': { es: 'Lugares vacíos', hi: 'ख़ाली जगहें', pt: 'Vagas livres', fr: 'Places libres', de: 'Freie Plätze' },
    'Fill with bots': { es: 'Llenar con bots', hi: 'बॉट से भरो', pt: 'Completar com bots', fr: 'Ajouter des bots', de: 'Mit Bots auffüllen' },
    'Bots take the empty places': { es: 'Los bots ocupan los lugares vacíos', hi: 'ख़ाली जगहों पर बॉट आ जाते हैं', pt: 'Os bots ocupam as vagas livres', fr: 'Les bots prennent les places libres', de: 'Bots nehmen die freien Plätze' },
    'No bots': { es: 'Sin bots', hi: 'बॉट नहीं', pt: 'Sem bots', fr: 'Sans bots', de: 'Keine Bots' },
    'Players only': { es: 'Solo jugadores', hi: 'सिर्फ़ खिलाड़ी', pt: 'Só jogadores', fr: 'Joueurs uniquement', de: 'Nur Spieler' },
    'Only the player who made the room can change these.': { es: 'Solo quien creó la sala puede cambiar esto.', hi: 'इन्हें सिर्फ़ रूम बनाने वाला खिलाड़ी बदल सकता है।', pt: 'Só quem criou a sala pode mudar isto.', fr: 'Seul le joueur qui a créé la salle peut changer ces réglages.', de: 'Nur wer den Raum erstellt hat, kann das ändern.' },
    'Room chat': { es: 'Chat de la sala', hi: 'रूम चैट', pt: 'Chat da sala', fr: 'Chat de la salle', de: 'Raum-Chat' },
    'START MATCH': { es: 'EMPEZAR PARTIDA', hi: 'मैच शुरू करो', pt: 'COMEÇAR PARTIDA', fr: 'LANCER LE MATCH', de: 'MATCH STARTEN' },
    'SWITCH TEAM': { es: 'CAMBIAR EQUIPO', hi: 'टीम बदलो', pt: 'TROCAR DE TIME', fr: "CHANGER D'ÉQUIPE", de: 'TEAM WECHSELN' },
    'JOIN A TEAM': { es: 'ELEGIR EQUIPO', hi: 'टीम में जाओ', pt: 'ESCOLHER TIME', fr: 'CHOISIR UNE ÉQUIPE', de: 'TEAM BEITRETEN' },
    'MIC: ON': { es: 'MIC: SÍ', hi: 'माइक: चालू', pt: 'MIC: SIM', fr: 'MICRO : OUI', de: 'MIKRO: AN' },
    'MIC: OFF': { es: 'MIC: NO', hi: 'माइक: बंद', pt: 'MIC: NÃO', fr: 'MICRO : NON', de: 'MIKRO: AUS' },
    'VOICES: ON': { es: 'VOCES: SÍ', hi: 'आवाज़ें: चालू', pt: 'VOZES: SIM', fr: 'VOIX : OUI', de: 'STIMMEN: AN' },
    'VOICES: OFF': { es: 'VOCES: NO', hi: 'आवाज़ें: बंद', pt: 'VOZES: NÃO', fr: 'VOIX : NON', de: 'STIMMEN: AUS' },
    'PLAYERS': { es: 'JUGADORES', hi: 'खिलाड़ी', pt: 'JOGADORES', fr: 'JOUEURS', de: 'SPIELER' },
    'Players': { es: 'Jugadores', hi: 'खिलाड़ी', pt: 'Jogadores', fr: 'Joueurs', de: 'Spieler' },
    'BALANCE TEAMS': { es: 'EQUILIBRAR', hi: 'टीमें बराबर करो', pt: 'EQUILIBRAR', fr: 'ÉQUILIBRER', de: 'AUSGLEICHEN' },
    'MUTE': { es: 'SILENCIAR', hi: 'म्यूट', pt: 'SILENCIAR', fr: 'MUET', de: 'STUMM' },
    'UNMUTE': { es: 'OÍR', hi: 'अनम्यूट', pt: 'OUVIR', fr: 'ÉCOUTER', de: 'HÖREN' },
    'REPORT': { es: 'REPORTAR', hi: 'रिपोर्ट', pt: 'DENUNCIAR', fr: 'SIGNALER', de: 'MELDEN' },
    'REPORTED': { es: 'REPORTADO', hi: 'रिपोर्ट हो गया', pt: 'DENUNCIADO', fr: 'SIGNALÉ', de: 'GEMELDET' },
    // the words inside the typing boxes, and one hover hint
    'Say something': { es: 'Escribe algo', hi: 'कुछ कहो', pt: 'Diga alguma coisa', fr: 'Dis quelque chose', de: 'Sag etwas' },
    'Player': { es: 'Jugador', hi: 'खिलाड़ी', pt: 'Jogador', fr: 'Joueur', de: 'Spieler' },
    'CODE': { es: 'CÓDIGO', hi: 'कोड', pt: 'CÓDIGO', fr: 'CODE', de: 'CODE' },
    'Code': { es: 'Código', hi: 'कोड', pt: 'Código', fr: 'Code', de: 'Code' },
    "Paste a friend's map code here": { es: 'Pega aquí el código del mapa de un amigo', hi: 'दोस्त का मैप कोड यहाँ पेस्ट करो', pt: 'Cole aqui o código do mapa de um amigo', fr: "Colle ici le code de carte d'un ami", de: 'Füg hier den Kartencode eines Freundes ein' },
    'Join the room only to watch the match': { es: 'Entra a la sala solo para mirar la partida', hi: 'रूम में सिर्फ़ मैच देखने के लिए जाओ', pt: 'Entre na sala só para assistir à partida', fr: 'Rejoins la salle juste pour regarder le match', de: 'Tritt dem Raum nur zum Zuschauen bei' },

    // ---- map maker ----
    'PLAY THIS MAP': { es: 'JUGAR ESTE MAPA', hi: 'यह मैप खेलो', pt: 'JOGAR ESTE MAPA', fr: 'JOUER CETTE CARTE', de: 'DIESE KARTE SPIELEN' },
    'Tool': { es: 'Herramienta', hi: 'औज़ार', pt: 'Ferramenta', fr: 'Outil', de: 'Werkzeug' },
    'Look': { es: 'Estilo', hi: 'रूप', pt: 'Visual', fr: 'Style', de: 'Aussehen' },
    'Play as': { es: 'Jugar como', hi: 'किस मोड में खेलें', pt: 'Jogar como', fr: 'Jouer en', de: 'Spielen als' },
    'LOAD CODE': { es: 'CARGAR CÓDIGO', hi: 'कोड लोड करो', pt: 'CARREGAR CÓDIGO', fr: 'CHARGER LE CODE', de: 'CODE LADEN' },
    'COPY MY CODE': { es: 'COPIAR MI CÓDIGO', hi: 'मेरा कोड कॉपी करो', pt: 'COPIAR MEU CÓDIGO', fr: 'COPIER MON CODE', de: 'MEINEN CODE KOPIEREN' },
    'CLEAR': { es: 'BORRAR TODO', hi: 'साफ़ करो', pt: 'LIMPAR', fr: 'EFFACER', de: 'LEEREN' },
    'WALL': { es: 'MURO', hi: 'दीवार', pt: 'PAREDE', fr: 'MUR', de: 'WAND' },
    'CRATE': { es: 'CAJA', hi: 'डिब्बा', pt: 'CAIXA', fr: 'CAISSE', de: 'KISTE' },
    'PLATFORM': { es: 'PLATAFORMA', hi: 'चबूतरा', pt: 'PLATAFORMA', fr: 'PLATEFORME', de: 'PLATTFORM' },
    'RAMP': { es: 'RAMPA', hi: 'रैंप', pt: 'RAMPA', fr: 'RAMPE', de: 'RAMPE' },
    'ERASE': { es: 'BORRAR', hi: 'मिटाओ', pt: 'APAGAR', fr: 'GOMME', de: 'LÖSCHEN' },

    // ---- pause ----
    'PAUSED': { es: 'EN PAUSA', hi: 'रुका हुआ', pt: 'PAUSADO', fr: 'EN PAUSE', de: 'PAUSIERT' },
    'MENU': { es: 'MENÚ', hi: 'मेन्यू', pt: 'MENU', fr: 'MENU', de: 'MENÜ' },
    'Mouse speed': { es: 'Velocidad del mouse', hi: 'माउस की रफ़्तार', pt: 'Velocidade do mouse', fr: 'Vitesse de la souris', de: 'Mausgeschwindigkeit' },
    'Look speed': { es: 'Velocidad de la vista', hi: 'घूमने की रफ़्तार', pt: 'Velocidade da visão', fr: 'Vitesse de la vue', de: 'Blickgeschwindigkeit' },
    'RESUME': { es: 'SEGUIR', hi: 'जारी रखो', pt: 'CONTINUAR', fr: 'REPRENDRE', de: 'WEITER' },
    'LOADOUT': { es: 'ARSENAL', hi: 'लोडआउट', pt: 'ARSENAL', fr: 'ARSENAL', de: 'AUSRÜSTUNG' },
    'LOADOUT (LOCKED)': { es: 'ARSENAL (BLOQUEADO)', hi: 'लोडआउट (लॉक)', pt: 'ARSENAL (BLOQUEADO)', fr: 'ARSENAL (BLOQUÉ)', de: 'AUSRÜSTUNG (GESPERRT)' },
    'SOUND: ON': { es: 'SONIDO: SÍ', hi: 'आवाज़: चालू', pt: 'SOM: SIM', fr: 'SON : OUI', de: 'TON: AN' },
    'SOUND: OFF': { es: 'SONIDO: NO', hi: 'आवाज़: बंद', pt: 'SOM: NÃO', fr: 'SON : NON', de: 'TON: AUS' },
    'QUIT': { es: 'SALIR', hi: 'बाहर निकलो', pt: 'SAIR', fr: 'QUITTER', de: 'BEENDEN' },

    // ---- results ----
    'VICTORY': { es: 'VICTORIA', hi: 'जीत!', pt: 'VITÓRIA', fr: 'VICTOIRE', de: 'SIEG' },
    'DEFEAT': { es: 'DERROTA', hi: 'हार', pt: 'DERROTA', fr: 'DÉFAITE', de: 'NIEDERLAGE' },
    'MATCH OVER': { es: 'FIN DE LA PARTIDA', hi: 'मैच ख़त्म', pt: 'FIM DA PARTIDA', fr: 'MATCH TERMINÉ', de: 'MATCH VORBEI' },
    'BLUE WINS': { es: 'GANA EL AZUL', hi: 'नीली टीम जीती', pt: 'AZUL VENCEU', fr: 'LES BLEUS GAGNENT', de: 'BLAU GEWINNT' },
    'RED WINS': { es: 'GANA EL ROJO', hi: 'लाल टीम जीती', pt: 'VERMELHO VENCEU', fr: 'LES ROUGES GAGNENT', de: 'ROT GEWINNT' },
    'TIME UP': { es: '¡TIEMPO!', hi: 'समय ख़त्म', pt: 'FIM DO TEMPO', fr: 'TEMPS ÉCOULÉ', de: 'ZEIT UM' },
    'YOU WIN': { es: '¡GANASTE!', hi: 'तुम जीत गए', pt: 'VOCÊ VENCEU', fr: 'TU AS GAGNÉ', de: 'DU GEWINNST' },
    'PLAY AGAIN': { es: 'JUGAR OTRA VEZ', hi: 'फिर खेलो', pt: 'JOGAR DE NOVO', fr: 'REJOUER', de: 'NOCHMAL SPIELEN' },
    'LOBBY': { es: 'LOBBY', hi: 'लॉबी', pt: 'LOBBY', fr: 'SALON', de: 'LOBBY' },
    'BACK TO ROOM': { es: 'VOLVER A LA SALA', hi: 'रूम में वापस', pt: 'VOLTAR PARA A SALA', fr: 'RETOUR À LA SALLE', de: 'ZURÜCK ZUM RAUM' },
    'SHARE CARD': { es: 'COMPARTIR', hi: 'कार्ड शेयर करो', pt: 'COMPARTILHAR', fr: 'PARTAGER', de: 'TEILEN' },
    'YOUR WIN': { es: 'TU VICTORIA', hi: 'तुम्हारी जीत', pt: 'SUA VITÓRIA', fr: 'TA VICTOIRE', de: 'DEIN SIEG' },
    'SAVE PICTURE': { es: 'GUARDAR IMAGEN', hi: 'तस्वीर सेव करो', pt: 'SALVAR IMAGEM', fr: "ENREGISTRER L'IMAGE", de: 'BILD SPEICHERN' },
    'COPY GAME LINK': { es: 'COPIAR ENLACE', hi: 'गेम लिंक कॉपी करो', pt: 'COPIAR LINK DO JOGO', fr: 'COPIER LE LIEN DU JEU', de: 'SPIEL-LINK KOPIEREN' },
    'CLOSE': { es: 'CERRAR', hi: 'बंद करो', pt: 'FECHAR', fr: 'FERMER', de: 'SCHLIESSEN' },
    'PLAYER': { es: 'JUGADOR', hi: 'खिलाड़ी', pt: 'JOGADOR', fr: 'JOUEUR', de: 'SPIELER' },
    'KNOCKOUTS': { es: 'NOCAUTS', hi: 'नॉकआउट', pt: 'NOCAUTES', fr: 'K.-O.', de: 'K.O.' },
    'KNOCKED OUT': { es: 'NOQUEADO', hi: 'आउट हुए', pt: 'NOCAUTEADO', fr: 'MIS K.-O.', de: 'AUSGESCHIEDEN' },
    'DAMAGE': { es: 'DAÑO', hi: 'डैमेज', pt: 'DANO', fr: 'DÉGÂTS', de: 'SCHADEN' },
    'WON': { es: 'GANASTE', hi: 'जीते', pt: 'VENCEU', fr: 'GAGNÉ', de: 'GEWONNEN' },
    'LOST': { es: 'PERDISTE', hi: 'हारे', pt: 'PERDEU', fr: 'PERDU', de: 'VERLOREN' },
    'VOTE FOR THE NEXT MAP': { es: 'VOTA POR EL PRÓXIMO MAPA', hi: 'अगले मैप के लिए वोट करो', pt: 'VOTE NO PRÓXIMO MAPA', fr: 'VOTE POUR LA PROCHAINE CARTE', de: 'STIMM FÜR DIE NÄCHSTE KARTE AB' },
    'DAILY MISSIONS': { es: 'MISIONES DIARIAS', hi: 'रोज़ के मिशन', pt: 'MISSÕES DIÁRIAS', fr: 'MISSIONS DU JOUR', de: 'TÄGLICHE MISSIONEN' },

    // ---- weapons, loadout and shop ----
    'CHOOSE YOUR LOADOUT': { es: 'ELIGE TU ARSENAL', hi: 'अपना लोडआउट चुनो', pt: 'ESCOLHA SEU ARSENAL', fr: 'CHOISIS TON ARSENAL', de: 'WÄHL DEINE AUSRÜSTUNG' },
    'START': { es: 'EMPEZAR', hi: 'शुरू', pt: 'COMEÇAR', fr: 'COMMENCER', de: 'START' },
    'DONE': { es: 'LISTO', hi: 'हो गया', pt: 'PRONTO', fr: 'TERMINÉ', de: 'FERTIG' },
    'Money:': { es: 'Dinero:', hi: 'पैसे:', pt: 'Dinheiro:', fr: 'Argent :', de: 'Geld:' },
    'SKINS': { hi: 'स्किन' },
    'SKIN': { hi: 'स्किन' },
    'Skins': { hi: 'स्किन' },
    'STYLE: wraps, outfits, emotes': { es: 'ESTILO: camuflajes, trajes, gestos', hi: 'स्टाइल: रैप, पोशाकें, इमोट', pt: 'ESTILO: camuflagens, roupas, gestos', fr: 'STYLE : motifs, tenues, emotes', de: 'STIL: Lackierungen, Outfits, Emotes' },
    'EXTRAS: pets, charms, knockout effects': { es: 'EXTRAS: mascotas, amuletos, efectos de nocaut', hi: 'एक्स्ट्रा: पालतू, चार्म, नॉकआउट इफ़ेक्ट', pt: 'EXTRAS: mascotes, amuletos, efeitos de nocaute', fr: 'EXTRAS : animaux, porte-bonheur, effets de K.-O.', de: 'EXTRAS: Haustiere, Anhänger, K.o.-Effekte' },
    'Primary': { es: 'Principal', hi: 'मुख्य', pt: 'Principal', fr: 'Principale', de: 'Primär' },
    'Secondary': { es: 'Secundaria', hi: 'दूसरा', pt: 'Secundária', fr: 'Secondaire', de: 'Sekundär' },
    'Melee': { es: 'Cuerpo a cuerpo', hi: 'हाथ का हथियार', pt: 'Corpo a corpo', fr: 'Corps à corps', de: 'Nahkampf' },
    'Utilities': { es: 'Utilidades', hi: 'काम की चीज़ें', pt: 'Utilitários', fr: 'Gadgets', de: 'Hilfsmittel' },
    'Pets': { es: 'Mascotas', hi: 'पालतू', pt: 'Mascotes', fr: 'Animaux', de: 'Haustiere' },
    'Charms': { es: 'Amuletos', hi: 'चार्म', pt: 'Amuletos', fr: 'Porte-bonheur', de: 'Anhänger' },
    'Knockout effects': { es: 'Efectos de nocaut', hi: 'नॉकआउट इफ़ेक्ट', pt: 'Efeitos de nocaute', fr: 'Effets de K.-O.', de: 'K.o.-Effekte' },
    'Wraps': { es: 'Camuflajes', hi: 'रैप', pt: 'Camuflagens', fr: 'Motifs', de: 'Lackierungen' },
    'Outfits': { es: 'Trajes', hi: 'पोशाकें', pt: 'Roupas', fr: 'Tenues', de: 'Outfits' },
    'Emotes': { es: 'Gestos', hi: 'इमोट', pt: 'Gestos', fr: 'Emotes', de: 'Emotes' },
    'Vehicle paint': { es: 'Pintura de vehículos', hi: 'गाड़ी का रंग', pt: 'Pintura de veículos', fr: 'Peinture de véhicule', de: 'Fahrzeuglack' },
    'USE CODE': { es: 'USAR CÓDIGO', hi: 'कोड लगाओ', pt: 'USAR CÓDIGO', fr: 'VALIDER', de: 'CODE EINLÖSEN' },
    'EQUIPPED': { es: 'EQUIPADA', hi: 'लगा हुआ', pt: 'EQUIPADA', fr: 'ÉQUIPÉE', de: 'AUSGERÜSTET' },
    'EQUIPPED \u2713': { es: 'EQUIPADA \u2713', hi: 'लगा हुआ \u2713', pt: 'EQUIPADA \u2713', fr: 'ÉQUIPÉE \u2713', de: 'AUSGERÜSTET \u2713' },
    'EQUIP': { es: 'EQUIPAR', hi: 'लगाओ', pt: 'EQUIPAR', fr: 'ÉQUIPER', de: 'AUSRÜSTEN' },
    '\u25C0 ALL WEAPONS': { es: '\u25C0 TODAS LAS ARMAS', hi: '\u25C0 सारे हथियार', pt: '\u25C0 TODAS AS ARMAS', fr: '\u25C0 TOUTES LES ARMES', de: '\u25C0 ALLE WAFFEN' },
    'SAVE': { es: 'GUARDAR', hi: 'सेव', pt: 'SALVAR', fr: 'SAUVER', de: 'SPEICHERN' },
    'Empty': { es: 'Vacío', hi: 'ख़ाली', pt: 'Vazio', fr: 'Vide', de: 'Leer' },

    // ---- daily reward and lucky spin ----
    'DAILY REWARDS': { es: 'RECOMPENSAS DIARIAS', hi: 'रोज़ के इनाम', pt: 'RECOMPENSAS DIÁRIAS', fr: 'RÉCOMPENSES DU JOUR', de: 'TÄGLICHE BELOHNUNGEN' },
    'COME BACK TOMORROW': { es: 'VUELVE MAÑANA', hi: 'कल फिर आना', pt: 'VOLTE AMANHÃ', fr: 'REVIENS DEMAIN', de: 'KOMM MORGEN WIEDER' },
    'TODAY': { es: 'HOY', hi: 'आज', pt: 'HOJE', fr: "AUJOURD'HUI", de: 'HEUTE' },
    'Come back every day: the reward grows for seven days, and day 7 gives a free skin.': { es: 'Vuelve cada día: la recompensa crece durante siete días, y el día 7 trae un skin gratis.', hi: 'हर दिन आओ: इनाम सात दिन तक बढ़ता है, और सातवें दिन एक मुफ़्त स्किन मिलती है।', pt: 'Volte todo dia: a recompensa cresce por sete dias, e o dia 7 dá uma skin grátis.', fr: 'Reviens chaque jour : la récompense grandit pendant sept jours, et le jour 7 offre un skin gratuit.', de: 'Komm jeden Tag wieder: Die Belohnung wächst sieben Tage lang, und an Tag 7 gibt es einen Gratis-Skin.' },
    'Lucky spin': { es: 'Ruleta de la suerte', hi: 'लकी स्पिन', pt: 'Roleta da sorte', fr: 'Roue de la chance', de: 'Glücksrad' },
    'one free spin every day': { es: 'un giro gratis cada día', hi: 'हर दिन एक मुफ़्त स्पिन', pt: 'um giro grátis por dia', fr: 'un tour gratuit par jour', de: 'jeden Tag eine Gratis-Drehung' },
    'SPIN': { es: 'GIRAR', hi: 'घुमाओ', pt: 'GIRAR', fr: 'TOURNER', de: 'DREHEN' },
    'SPIN AGAIN TOMORROW': { es: 'GIRA OTRA VEZ MAÑANA', hi: 'कल फिर घुमाना', pt: 'GIRE DE NOVO AMANHÃ', fr: 'NOUVEAU TOUR DEMAIN', de: 'MORGEN WIEDER DREHEN' },

    // ---- profile ----
    'NAME': { es: 'NOMBRE', hi: 'नाम', pt: 'NOME', fr: 'NOM', de: 'NAME' },
    'CLAN': { hi: 'क्लैन' },
    'STATS': { es: 'DATOS', hi: 'आँकड़े', pt: 'DADOS', fr: 'STATS', de: 'STATISTIK' },
    'TITLES': { es: 'TÍTULOS', hi: 'ख़िताब', pt: 'TÍTULOS', fr: 'TITRES', de: 'TITEL' },
    'BATTLE PASS': { es: 'PASE DE BATALLA', hi: 'बैटल पास', pt: 'PASSE DE BATALHA', fr: 'PASSE DE COMBAT', de: 'BATTLE PASS' },
    'TROPHIES': { es: 'TROFEOS', hi: 'ट्रॉफ़ी', pt: 'TROFÉUS', fr: 'TROPHÉES', de: 'TROPHÄEN' },
    'BEST SCORES': { es: 'RÉCORDS', hi: 'बेस्ट स्कोर', pt: 'RECORDES', fr: 'RECORDS', de: 'BESTWERTE' },
    'HISTORY': { es: 'HISTORIAL', hi: 'पिछले मैच', pt: 'HISTÓRICO', fr: 'HISTORIQUE', de: 'VERLAUF' },
    'FRIENDS': { es: 'AMIGOS', hi: 'दोस्त', pt: 'AMIGOS', fr: 'AMIS', de: 'FREUNDE' },
    'YOUR FRIEND CODE': { es: 'TU CÓDIGO DE AMIGO', hi: 'तुम्हारा फ़्रेंड कोड', pt: 'SEU CÓDIGO DE AMIGO', fr: 'TON CODE AMI', de: 'DEIN FREUNDESCODE' },
    'COPY': { es: 'COPIAR', hi: 'कॉपी', pt: 'COPIAR', fr: 'COPIER', de: 'KOPIEREN' },
    'ADD FRIEND': { es: 'AGREGAR AMIGO', hi: 'दोस्त जोड़ो', pt: 'ADICIONAR AMIGO', fr: 'AJOUTER UN AMI', de: 'FREUND HINZUFÜGEN' },
    'MAKE CLAN': { es: 'CREAR CLAN', hi: 'क्लैन बनाओ', pt: 'CRIAR CLÃ', fr: 'CRÉER UN CLAN', de: 'CLAN GRÜNDEN' },
    'LEAVE CLAN': { es: 'SALIR DEL CLAN', hi: 'क्लैन छोड़ो', pt: 'SAIR DO CLÃ', fr: 'QUITTER LE CLAN', de: 'CLAN VERLASSEN' },
    'DELETE CLAN': { es: 'BORRAR CLAN', hi: 'क्लैन हटाओ', pt: 'APAGAR CLÃ', fr: 'SUPPRIMER LE CLAN', de: 'CLAN LÖSCHEN' },
    'ADD MEMBER': { es: 'AGREGAR MIEMBRO', hi: 'सदस्य जोड़ो', pt: 'ADICIONAR MEMBRO', fr: 'AJOUTER UN MEMBRE', de: 'MITGLIED HINZUFÜGEN' },
    'ADD OFFICER': { es: 'AGREGAR OFICIAL', hi: 'अफ़सर जोड़ो', pt: 'ADICIONAR OFICIAL', fr: 'AJOUTER UN OFFICIER', de: 'OFFIZIER HINZUFÜGEN' },
    'MEMBER': { es: 'MIEMBRO', hi: 'सदस्य', pt: 'MEMBRO', fr: 'MEMBRE', de: 'MITGLIED' },
    'OFFICER': { es: 'OFICIAL', hi: 'अफ़सर', pt: 'OFICIAL', fr: 'OFFICIER', de: 'OFFIZIER' },
    'OWNER': { es: 'DUEÑO', hi: 'मालिक', pt: 'DONO', fr: 'CHEF', de: 'BESITZER' },
    'REMOVE': { es: 'QUITAR', hi: 'हटाओ', pt: 'REMOVER', fr: 'RETIRER', de: 'ENTFERNEN' },
    'EARNED': { es: 'GANADO', hi: 'मिल गया', pt: 'CONQUISTADO', fr: 'GAGNÉ', de: 'VERDIENT' },

    // ---- settings ----
    'LANGUAGE': { es: 'IDIOMA', hi: 'भाषा', pt: 'IDIOMA', fr: 'LANGUE', de: 'SPRACHE' },
    'Language': { es: 'Idioma', hi: 'भाषा', pt: 'Idioma', fr: 'Langue', de: 'Sprache' },
    'Graphics': { es: 'Gráficos', hi: 'ग्राफ़िक्स', pt: 'Gráficos', fr: 'Graphismes', de: 'Grafik' },
    'AUTO': { es: 'AUTO', hi: 'ऑटो', pt: 'AUTO', fr: 'AUTO', de: 'AUTO' },
    'LOW': { es: 'BAJO', hi: 'कम', pt: 'BAIXO', fr: 'BAS', de: 'NIEDRIG' },
    'MEDIUM': { es: 'MEDIO', hi: 'मध्यम', pt: 'MÉDIO', fr: 'MOYEN', de: 'MITTEL' },
    'HIGH': { es: 'ALTO', hi: 'ज़्यादा', pt: 'ALTO', fr: 'ÉLEVÉ', de: 'HOCH' },
    'Sound and aim': { es: 'Sonido y puntería', hi: 'आवाज़ और निशाना', pt: 'Som e mira', fr: 'Son et visée', de: 'Ton und Zielen' },
    'Master volume': { es: 'Volumen general', hi: 'पूरी आवाज़', pt: 'Volume geral', fr: 'Volume général', de: 'Gesamtlautstärke' },
    'Guns and effects volume': { es: 'Volumen de armas y efectos', hi: 'हथियार और इफ़ेक्ट की आवाज़', pt: 'Volume de armas e efeitos', fr: 'Volume des armes et effets', de: 'Waffen- und Effektlautstärke' },
    'Announcer volume': { es: 'Volumen del comentarista', hi: 'अनाउंसर की आवाज़', pt: 'Volume do narrador', fr: 'Volume du commentateur', de: 'Ansager-Lautstärke' },
    'Music volume': { es: 'Volumen de la música', hi: 'संगीत की आवाज़', pt: 'Volume da música', fr: 'Volume de la musique', de: 'Musiklautstärke' },
    'Voice chat volume': { es: 'Volumen del chat de voz', hi: 'वॉइस चैट की आवाज़', pt: 'Volume do chat de voz', fr: 'Volume du chat vocal', de: 'Sprachchat-Lautstärke' },
    'Crosshair': { es: 'Mira', hi: 'क्रॉसहेयर', pt: 'Mira', fr: 'Viseur', de: 'Fadenkreuz' },
    'CROSS': { es: 'CRUZ', hi: 'क्रॉस', pt: 'CRUZ', fr: 'CROIX', de: 'KREUZ' },
    'DOT': { es: 'PUNTO', hi: 'बिंदु', pt: 'PONTO', fr: 'POINT', de: 'PUNKT' },
    'CIRCLE': { es: 'CÍRCULO', hi: 'गोला', pt: 'CÍRCULO', fr: 'CERCLE', de: 'KREIS' },
    'SQUARE': { es: 'CUADRADO', hi: 'चौकोर', pt: 'QUADRADO', fr: 'CARRÉ', de: 'QUADRAT' },
    'Size': { es: 'Tamaño', hi: 'आकार', pt: 'Tamanho', fr: 'Taille', de: 'Größe' },
    'Keys': { es: 'Teclas', hi: 'कीबोर्ड के बटन', pt: 'Teclas', fr: 'Touches', de: 'Tasten' },
    'click one, then press the new key': { es: 'haz clic en una y pulsa la tecla nueva', hi: 'एक पर क्लिक करो, फिर नया बटन दबाओ', pt: 'clique em uma e aperte a tecla nova', fr: 'clique sur une touche, puis appuie sur la nouvelle', de: 'klick eine an und drück dann die neue Taste' },
    'press a key': { es: 'pulsa una tecla', hi: 'कोई बटन दबाओ', pt: 'aperte uma tecla', fr: 'nouvelle touche', de: 'Taste drücken' },
    'Move forward': { es: 'Avanzar', hi: 'आगे चलो', pt: 'Ir para frente', fr: 'Avancer', de: 'Vorwärts' },
    'Move back': { es: 'Retroceder', hi: 'पीछे चलो', pt: 'Ir para trás', fr: 'Reculer', de: 'Rückwärts' },
    'Move left': { es: 'Ir a la izquierda', hi: 'बाएँ चलो', pt: 'Ir para a esquerda', fr: 'Aller à gauche', de: 'Nach links' },
    'Move right': { es: 'Ir a la derecha', hi: 'दाएँ चलो', pt: 'Ir para a direita', fr: 'Aller à droite', de: 'Nach rechts' },
    'Jump': { es: 'Saltar', hi: 'कूदो', pt: 'Pular', fr: 'Sauter', de: 'Springen' },
    'Sprint': { es: 'Correr', hi: 'दौड़ो', pt: 'Correr', fr: 'Courir', de: 'Sprinten' },
    'Slide': { es: 'Deslizar', hi: 'फिसलो', pt: 'Deslizar', fr: 'Glisser', de: 'Rutschen' },
    'Aim / blade move': { es: 'Apuntar / golpe de espada', hi: 'निशाना / तलवार का वार', pt: 'Mirar / golpe de lâmina', fr: 'Viser / coup de lame', de: 'Zielen / Klingenangriff' },
    'Reload': { es: 'Recargar', hi: 'रीलोड', pt: 'Recarregar', fr: 'Recharger', de: 'Nachladen' },
    'Emote': { es: 'Gesto', hi: 'इमोट', pt: 'Gesto', fr: 'Emote', de: 'Emote' },
    'Voice mic': { es: 'Micrófono', hi: 'वॉइस माइक', pt: 'Microfone', fr: 'Micro vocal', de: 'Sprach-Mikro' },
    'Pause': { es: 'Pausa', hi: 'पॉज़', pt: 'Pausa', fr: 'Pause', de: 'Pause' },
    'Get in / out of a vehicle': { es: 'Subir / bajar de un vehículo', hi: 'गाड़ी में बैठो / उतरो', pt: 'Entrar / sair de um veículo', fr: "Monter / descendre d'un véhicule", de: 'Fahrzeug ein- / aussteigen' },
    'COLOUR-BLIND: ON': { es: 'DALTONISMO: SÍ', hi: 'कलर-ब्लाइंड: चालू', pt: 'DALTONISMO: SIM', fr: 'DALTONIEN : OUI', de: 'FARBENBLIND: AN' },
    'COLOUR-BLIND: OFF': { es: 'DALTONISMO: NO', hi: 'कलर-ब्लाइंड: बंद', pt: 'DALTONISMO: NÃO', fr: 'DALTONIEN : NON', de: 'FARBENBLIND: AUS' },
    'BIG TEXT: ON': { es: 'TEXTO GRANDE: SÍ', hi: 'बड़े अक्षर: चालू', pt: 'TEXTO GRANDE: SIM', fr: 'GROS TEXTE : OUI', de: 'GROSSE SCHRIFT: AN' },
    'BIG TEXT: OFF': { es: 'TEXTO GRANDE: NO', hi: 'बड़े अक्षर: बंद', pt: 'TEXTO GRANDE: NÃO', fr: 'GROS TEXTE : NON', de: 'GROSSE SCHRIFT: AUS' },
    'KILLCAM: ON': { es: 'REPETICIÓN: SÍ', hi: 'रीप्ले: चालू', pt: 'REPLAY: SIM', fr: 'RALENTI : OUI', de: 'WIEDERHOLUNG: AN' },
    'KILLCAM: OFF': { es: 'REPETICIÓN: NO', hi: 'रीप्ले: बंद', pt: 'REPLAY: NÃO', fr: 'RALENTI : NON', de: 'WIEDERHOLUNG: AUS' },
    'RESET KEYS': { es: 'RESTABLECER TECLAS', hi: 'कीबोर्ड रीसेट', pt: 'RESTAURAR TECLAS', fr: 'TOUCHES PAR DÉFAUT', de: 'TASTEN ZURÜCKSETZEN' },
    'PLAY TUTORIAL': { es: 'JUGAR TUTORIAL', hi: 'ट्यूटोरियल खेलो', pt: 'JOGAR TUTORIAL', fr: 'FAIRE LE TUTORIEL', de: 'TUTORIAL SPIELEN' },
    'LEFT-HANDED: OFF': { es: 'ZURDO: NO', hi: 'बायाँ हाथ: बंद', pt: 'CANHOTO: NÃO', fr: 'GAUCHER : NON', de: 'LINKSHÄNDER: AUS' },
    'LEFT-HANDED: ON': { es: 'ZURDO: SÍ', hi: 'बायाँ हाथ: चालू', pt: 'CANHOTO: SIM', fr: 'GAUCHER : OUI', de: 'LINKSHÄNDER: AN' },
    'INSTALL APP': { es: 'INSTALAR APP', hi: 'ऐप इंस्टॉल करो', pt: 'INSTALAR APP', fr: 'INSTALLER L\'APPLI', de: 'APP INSTALLIEREN' },
    'INSTALL AS AN APP': { es: 'INSTALAR COMO APP', hi: 'ऐप की तरह इंस्टॉल करो', pt: 'INSTALAR COMO APP', fr: 'INSTALLER COMME APPLI', de: 'ALS APP INSTALLIEREN' },
    'Change the language in SETTINGS.': { es: 'Cambia el idioma en AJUSTES.', hi: 'भाषा सेटिंग्स में बदलो।', pt: 'Mude o idioma em AJUSTES.', fr: 'Change la langue dans RÉGLAGES.', de: 'Ändere die Sprache in OPTIONEN.' },
    'MOVE BUTTONS': { es: 'MOVER BOTONES', hi: 'बटन खिसकाओ', pt: 'MOVER BOTÕES', fr: 'BOUGER LES BOUTONS', de: 'BUTTONS VERSCHIEBEN' },
    'RESET BUTTONS': { es: 'RESTABLECER BOTONES', hi: 'बटन रीसेट करो', pt: 'RESTAURAR BOTÕES', fr: 'BOUTONS PAR DÉFAUT', de: 'BUTTONS ZURÜCKSETZEN' },
    'Button size': { es: 'Tamaño de los botones', hi: 'बटन का आकार', pt: 'Tamanho dos botões', fr: 'Taille des boutons', de: 'Button-Größe' },
    'SAVE CODE': { es: 'CÓDIGO DE GUARDADO', hi: 'सेव कोड', pt: 'CÓDIGO DO SAVE', fr: 'CODE DE SAUVEGARDE', de: 'SPEICHERCODE' },
    'COPY CODE': { es: 'COPIAR CÓDIGO', hi: 'कोड कॉपी करो', pt: 'COPIAR CÓDIGO', fr: 'COPIER LE CODE', de: 'CODE KOPIEREN' },
    'SAVE TO FILE': { es: 'GUARDAR EN ARCHIVO', hi: 'फ़ाइल में सेव करो', pt: 'SALVAR EM ARQUIVO', fr: 'ENREGISTRER UN FICHIER', de: 'IN DATEI SPEICHERN' },
    'LOAD FROM FILE': { es: 'CARGAR DESDE ARCHIVO', hi: 'फ़ाइल से लोड करो', pt: 'CARREGAR DE ARQUIVO', fr: 'CHARGER UN FICHIER', de: 'AUS DATEI LADEN' },
    'Your money, weapons, skins and level, packed into one code. Copy it here, then load it on your other device.': { es: 'Tu dinero, armas, skins y nivel, guardados en un solo código. Cópialo aquí y luego cárgalo en tu otro dispositivo.', hi: 'तुम्हारे पैसे, हथियार, स्किन और लेवल, सब एक कोड में। इसे यहाँ से कॉपी करो, फिर अपने दूसरे डिवाइस पर लोड करो।', pt: 'Seu dinheiro, armas, skins e nível, tudo em um só código. Copie aqui e depois carregue no seu outro aparelho.', fr: 'Ton argent, tes armes, tes skins et ton niveau, réunis dans un seul code. Copie-le ici, puis charge-le sur ton autre appareil.', de: 'Dein Geld, deine Waffen, Skins und dein Level in einem einzigen Code. Kopier ihn hier und lade ihn dann auf deinem anderen Gerät.' },
    'This device': { es: 'Este dispositivo', hi: 'यह डिवाइस', pt: 'Este aparelho', fr: 'Cet appareil', de: 'Dieses Gerät' },
    'Load a code': { es: 'Cargar un código', hi: 'कोड लोड करो', pt: 'Carregar um código', fr: 'Charger un code', de: 'Einen Code laden' },
    'Paste a save code here': { es: 'Pega aquí un código de guardado', hi: 'सेव कोड यहाँ पेस्ट करो', pt: 'Cole aqui um código de save', fr: 'Colle ici un code de sauvegarde', de: 'Füg hier einen Speichercode ein' },
    'Drag a button to where you want it.': { es: 'Arrastra un botón a donde lo quieras.', hi: 'बटन को खींचकर जहाँ चाहो वहाँ रखो।', pt: 'Arraste um botão para onde você quiser.', fr: 'Fais glisser un bouton là où tu le veux.', de: 'Zieh einen Button dahin, wo du ihn haben willst.' },

    // ---- feedback, loading and pop-up messages ----
    "Found a bug, or have an idea? Tell us in the comments on the game's page.": { es: '¿Encontraste un error o tienes una idea? Cuéntanos en los comentarios de la página del juego.', hi: 'कोई गड़बड़ी मिली, या कोई आइडिया है? गेम के पेज पर कमेंट में हमें बताओ।', pt: 'Achou um erro ou teve uma ideia? Conte para a gente nos comentários da página do jogo.', fr: 'Tu as trouvé un bug ou tu as une idée ? Dis-le-nous dans les commentaires de la page du jeu.', de: 'Einen Fehler gefunden oder eine Idee? Schreib es uns in die Kommentare auf der Seite des Spiels.' },
    'OPEN THE COMMENTS': { es: 'ABRIR LOS COMENTARIOS', hi: 'कमेंट खोलो', pt: 'ABRIR OS COMENTÁRIOS', fr: 'OUVRIR LES COMMENTAIRES', de: 'KOMMENTARE ÖFFNEN' },
    'Never put your real name, address or school in a comment.': { es: 'Nunca pongas tu nombre real, tu dirección ni tu escuela en un comentario.', hi: 'कमेंट में अपना असली नाम, पता या स्कूल कभी मत लिखो।', pt: 'Nunca coloque seu nome verdadeiro, endereço ou escola em um comentário.', fr: 'Ne mets jamais ton vrai nom, ton adresse ou ton école dans un commentaire.', de: 'Schreib nie deinen echten Namen, deine Adresse oder deine Schule in einen Kommentar.' },
    'OK': { hi: 'ठीक है' },
    'LOADING': { es: 'CARGANDO', hi: 'लोड हो रहा है', pt: 'CARREGANDO', fr: 'CHARGEMENT', de: 'LÄDT' },
    'PVP LOCKED': { es: 'PVP BLOQUEADO', hi: 'PVP लॉक है', pt: 'PVP BLOQUEADO', fr: 'PVP BLOQUÉ', de: 'PVP GESPERRT' }
  };

  // Text inside these is never touched: code, typing boxes, the chat, and every place that shows a player's name
  // (scoreboard rows, name tags, the kill feed) or the name of a weapon or skin (shop tiles).
  // Put data-notr on an element to keep its text as it is.
  const SKIP = 'script,style,textarea,input,select,[data-notr],#chatLog,#roomLog,#feed,#roomSpec,#roomCode,#specName,#potmWho,#podNames,#koInfo,#voiceWho,#deadTxt,' +
    '#tags>div:not(.gtag),table.sb:not(.allt):not(.bst) td,.mvp,.awards,.vopt i,.pfttl,#frList b,#frCode,.tile b,.tile small,#ewheel,#admin,#adHud';
  // A row of a team list: the text right inside it is the player's name (its MUTE and REPORT buttons are deeper, and are translated).
  const NAME_ROW = 'pl';
  const ATTRS = ['placeholder', 'title'];

  const MAP = new Map();        // English text -> the same text in the language that is on (empty for English)
  const SRC = new WeakMap();    // text node -> { en: what the game wrote, out: what we put there instead }
  const ASRC = new WeakMap();   // element -> { placeholder: { en, out }, title: { en, out } }
  let cur = 'en', obs = null, queued = false;

  function load(id) {
    MAP.clear();
    if (id === 'en') return;
    for (const k of Object.keys(D)) { const v = D[k][id]; if (typeof v === 'string' && v && v !== k) MAP.set(k, v); }
  }
  // a piece of English text in the language that is on, with the spaces around it kept; null when the dictionary does not have it
  function conv(text) {
    const key = text.trim();
    if (!key) return null;
    const v = MAP.get(key);
    if (v === undefined) return null;
    if (key.length === text.length) return v;
    const at = text.indexOf(key);
    return text.slice(0, at) + v + text.slice(at + key.length);
  }
  function skipped(node) { const p = node.parentNode; return !p || p.nodeType !== 1 || p.classList.contains(NAME_ROW) || p.closest(SKIP) !== null; }

  // A text node the game has just written (the watcher). One lookup; nothing else happens unless the dictionary has the text.
  function fresh(node) {
    const now = node.data, out = conv(now);
    if (out === null) return;
    const rec = SRC.get(node);
    if (rec && rec.out === now) return;   // (our own text: leave it)
    if (skipped(node)) return;
    SRC.set(node, { en: now, out });
    node.data = out;
  }
  // A text node when the language changes: back to the English the game wrote, then into the new language.
  function redo(node) {
    const now = node.data, rec = SRC.get(node);
    const en = rec && rec.out === now ? rec.en : now;   // (if the text is no longer ours, the game has written something new)
    let out = cur === 'en' ? null : conv(en);
    if (out !== null && skipped(node)) out = null;
    if (out === null) { if (rec) SRC.delete(node); if (now !== en) node.data = en; return; }
    SRC.set(node, { en, out });
    if (now !== out) node.data = out;
  }
  function walk(root, fn) {
    const w = document.createTreeWalker(root, 4);   // 4 = text nodes only
    let n;
    while ((n = w.nextNode())) fn(n);
  }
  // the hint text inside typing boxes and hover hints: only done when the language changes, for what is on the page then
  function attrs() {
    const els = document.body.querySelectorAll('[placeholder],[title]');
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (el.closest('[data-notr],#admin')) continue;
      let rec = ASRC.get(el);
      for (const a of ATTRS) {
        if (!el.hasAttribute(a)) continue;
        const now = el.getAttribute(a), old = rec && rec[a], en = old && old.out === now ? old.en : now;
        const out = cur === 'en' ? null : conv(en);
        if (out === null) { if (old) delete rec[a]; if (now !== en) el.setAttribute(a, en); continue; }
        if (!rec) ASRC.set(el, rec = {});
        rec[a] = { en, out };
        if (now !== out) el.setAttribute(a, out);
      }
    }
  }
  // the watcher: menus the game draws later, and text it changes, are translated as they appear
  function onChange(list) {
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m.type === 'characterData') { if (m.target.nodeType === 3) fresh(m.target); continue; }
      const add = m.addedNodes;
      for (let j = 0; j < add.length; j++) {
        const n = add[j];
        if (n.nodeType === 3) fresh(n); else if (n.nodeType === 1) walk(n, fresh);
      }
    }
    obs.takeRecords();   // (what we wrote just now is not news: drop it, so the watcher never answers itself)
  }
  // the whole page into the language that is on. English switches the watcher off, so then nothing runs at all.
  function apply() {
    if (!document.body) { if (!queued) { queued = true; document.addEventListener('DOMContentLoaded', () => { queued = false; apply(); }); } return; }
    if (obs) obs.disconnect();
    walk(document.body, redo);
    attrs();
    document.documentElement.lang = cur;
    if (cur === 'en' || typeof MutationObserver !== 'function') return;
    if (!obs) obs = new MutationObserver(onChange);
    obs.observe(document.body, { childList: true, characterData: true, subtree: true });
  }
  const known = (id) => LIST.some((l) => l.id === id);

  const Lang = TR.Lang = {
    LIST, DICT: D,
    cur: 'en',
    // the text in the language that is on, or the text itself when the dictionary does not have it
    t(str) {
      if (typeof str !== 'string' || cur === 'en') return str;
      const v = conv(str);
      return v === null ? str : v;
    },
    // switch language, remember it, and redo the whole page (English puts back what the game wrote)
    set(id) {
      if (!known(id)) id = 'en';
      cur = Lang.cur = id; load(id);
      const s = TR.save;
      if (s && s.data) { s.data.lang = id; s.store(); }
      apply();
    },
    // start with the language saved on this device. It stays English until the player picks another one.
    init() {
      const s = TR.save && TR.save.data, id = s && known(s.lang) ? s.lang : 'en';
      cur = Lang.cur = id; load(id);
      if (id !== 'en' || obs) apply();
    }
  };
})();
