# Gambara Simulator

Un piccolo gioco 3D nel browser, in stile low poly, ambientato a Gambara (BS): tutto il territorio comunale, più quelli delle vicine Fiesse, Gottolengo, Remedello, Isorella, Ghedi e Asola (MN), a piedi, in bici, in auto, in trattore, in elicottero, in jet o in treno.

Sulla ferrovia Brescia-Parma passa un treno ogni pochi minuti: i passaggi a livello si chiudono con luci e campanella e si riaprono dopo il passaggio. Alla stazione di Asola si può salire (F) e guardare fuori dal finestrino (V per la vista esterna), e il tabellone dice tra quanto arriva il prossimo treno e quali sono le corse vere.

I danni restano fino al ricaricamento della pagina: muri e case si bucano, le auto si ammaccano e, una volta distrutte, esplodono. Chi esagera si ritrova i carabinieri alle calcagna: a piedi o in bici provano a investirlo, in elicottero gli sparano missili dai mortai della caserma. Dalla seconda stella sparano, e i colpi tolgono energia a chi è a piedi e rovinano auto ed elicottero. Dopo la quinta stella si accende quella blu: arrivano i blindati dei GIS, che speronano, fanno scendere uomini armati e abbattono l'elicottero a colpi di bazooka: razzi veloci ma non guidati, da schivare cambiando direzione. Ad Asola, dalla terza stella, si alza anche l'elicottero dei carabinieri, che spara dall'alto e torna indietro ai confini del comune. Attorno al giocatore, frecce blu indicano da dove arrivano i carabinieri e frecce rosse i missili; gli stessi puntini compaiono sul radar. Ci si può arrendere stando fermi, o seminarli: chi viene arrestato finisce nella caserma del paese in cui si trova o, se non c'è, nella più vicina. Le loro auto si possono rubare. Nella base di Ghedi intervengono solo i militari, con jeep e squadre a piedi: chi si trattiene li insospettisce e dopo un po' sparano. Fucili e bazooka si rubano dalle casse della base o ai soldati a terra. Alla recinzione l'inseguimento passa ai carabinieri, e viceversa. Nei canali si può nuotare, ma dopo un quarto di minuto si annega, e i veicoli affondano. Gli uffici postali dei paesi sono collegati: si entra in uno e si può uscire da un altro. C'è anche un easter egg nella piazzetta di Via Marconi.

## Avvio

Ad Asola ci sono vetrine dedicate per Italmark e Dion e gli stalli del parcheggio di Piazza Mangeri. A Gambara, Pakminimarket Ortofrutta ha insegna, tenda ed espositori. Le facciate postali hanno vetrate, porta, insegna PT, Postamat e cassetta; nel treno la visuale interna è dal sedile, sotto il soffitto. Gli urti forti contro le pompe di benzina provocano un'esplosione con danni ai vicini, una sola volta per pompa fino al ricaricamento.

```sh
npm install
npm run dev
```

Poi apri http://127.0.0.1:5173. I comandi sono elencati nel menu del gioco; dallo stesso menu si attivano la modalità naturale (ora e meteo veri di Gambara), tramonto, notte, nebbia, grafica a pixel e grafica leggera.

Auto ed elicottero consumano carburante, in fretta rispetto al vero: ogni veicolo ha il suo serbatoio, che resta com'è quando si scende, e ogni modello i suoi litri per 100 km. In auto il cruscotto è un tachimetro, in elicottero un orizzonte artificiale con velocità e quota. Si fa il pieno fermi accanto a una pompa, con i soldi guadagnati con le consegne; a secco l'auto si spinge a passo d'uomo e l'elicottero scende piano. Consumi, serbatoi e prezzo sono in `src/fuel.ts`, gli strumenti in `src/hud.ts`.

Nella base aerea di Ghedi sono parcheggiati tre Tornado e tre F-35A da pilotare: F per salire, W per la manetta, Spazio per staccarsi oltre i 220 km/h (solo dalle piste), Shift per scendere, S per rallentare e frenare, B (tenuto premuto) per aerofreni e flap: in volo si scende fino a 150 km/h, a terra ci si ferma in poche decine di metri. Toccando terra le ruote stridono, fumano e lasciano il segno (`src/tyre-marks.ts`). Il postbruciatore si accende oltre i 200 km/h, sotto i quali il motore è più cupo; in volo gli ugelli restano incandescenti. Fuori pista non si superano gli 80 km/h a terra. Si atterra quasi ovunque, senza toccare troppo forte: fossi, siepi, recinzioni e alberi non fermano il jet, le case sì. Sul piazzale c’è anche il Tornado 6-13 con la coda celebrativa dei Diavoli Rossi (`src/red-devils.ts`). Con G ci si eietta col paracadute (`src/parachute.ts`), guidato con WASD, e il jet precipita da solo; chi si schianta si eietta e il jet torna alla base, dove il pieno è gratuito (R). Il volo (`src/plane.ts`) è semplificato, le forme (`src/plane-models.ts`) seguono misure e fotografie pubbliche; non ci sono armi.

Si gioca anche da telefono, meglio in orizzontale: compaiono i comandi per i pollici e la grafica leggera è già attiva. Su iPhone, per lo schermo intero, va aggiunto alla schermata Home.

## Verifiche

```sh
npm run lint
npm test
npm run build
npm run test:browser
```

I test nel browser usano Playwright; vedi `playwright.config.ts`.

## Pubblicazione

```sh
npm run deploy
```

Compila il gioco e lo pubblica su Cloudflare Pages, nel progetto `gambara-simulator`. Serve un accesso con `npx wrangler login`.

## Dati

I dati pronti all'uso sono in `public/data/`. Per rigenerarli (`npm run data`) servono anche gli estratti regionali in `data/`, che non sono inclusi per dimensione. `npm run ditches` ricompone la rete dei fossi (`ditches.json`) dopo una modifica alle strade o ai terreni: raccorda i canali rilevati, toglie i fossi OSM che li ripetono e ne aggiunge uno, calcolato e non rilevato, su un lato delle strade tra i campi.

- Mappa © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licenza [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Il database derivato in `public/data/` è distribuito con la stessa licenza.
- Orario ferroviario programmato: [Open Data di Regione Lombardia](https://www.dati.lombardia.it/d/4z9q-hrcb), CC0, letto dal browser quando si è vicini a una stazione. Non contiene i ritardi.
- Database topografico e altri dati territoriali di [Regione Lombardia](https://www.geoportale.regione.lombardia.it/), licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), rielaborati.
- Meteo di [Open-Meteo.com](https://open-meteo.com/), licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), richiesto solo in modalità naturale.

Fiesse e Cadimarco (`fiesse.json`) vengono importati a parte e uniti a Gambara all'avvio, in `src/fiesse.ts`. Chiese, municipio, monumento ai caduti e Caseificio Scala sono modellati a mano su fotografie e descrizioni pubbliche.

Asola (`asola.json`) segue la stessa strada, in `src/asola.ts`: a mano ci sono la cattedrale con il campanile, il municipio, la fontana di Ercole, il Monte dei Pegni, la chiesa dei Disciplini, Santa Margherita a Castelnuovo (`src/asola.ts`), l'ex scuola media, la palazzina Liberty, la caserma, il monumento a Garibaldi e la stazione (`src/asola-sites.ts`), l'ospedale, le piscine, McDonald's, i distributori, l'autostazione e gli acquedotti (`src/asola-services.ts`), il cimitero monumentale (`src/asola-cemetery.ts`: facciata da una foto di VisitAsola, campi e gallerie dall'ortofoto, tombe e cappella inventate). La ferrovia Brescia-Parma e i viadotti della tangenziale sono in `src/railway.ts`, il terreno corretto attorno a loro in `src/earthworks.ts`. Altezza del campanile e degli acquedotti, colori e dettagli delle facciate sono stimati. Case e recinzioni vengono costruite un po' alla volta attorno al giocatore (`src/plots.ts`), così la mappa più grande non pesa tutta insieme.

Gottolengo (`gottolengo.json`, relazione OSM `44634`) estende la mappa a nord-ovest. Edifici, strade, corsi d'acqua e terreno provengono dal rilievo regionale; i luoghi nominati provengono da OpenStreetMap. `src/gottolengo.ts` distingue i nomi dei servizi da quelli degli altri paesi e applica i ritocchi descritti sotto. `npm run data` rigenera i paesi nell'ordine Gambara, Fiesse, Asola, Gottolengo, Remedello, Isorella, poi gli elementi di campagna e i fossi.

Piazza XX Settembre (Teatro Zanardelli, municipio, portici, filiale UBI), il distributore di latte e yogurt e le aiuole di Via Roma sono in `src/gottolengo-square.ts`; palazzetto dello sport, Fondazione Centro Servizi Assistenziali e torre dell'acquedotto in `src/gottolengo-services.ts`. Forme e colori seguono fotografie, elaborati di progetto e ortofoto; il fronte della banca, il lato nord del municipio e l'altezza della torre sono stimati.

Remedello (`remedello.json`, relazione OSM `44550`) comprende Sopra e Sotto. A mano ci sono municipio, Piazza Bonsignori, Museo Civico con il campanile e il Monumento ai Caduti (`src/remedello-square.ts`), le due stazioni, San Lorenzo, San Donato, la chiesa dei Morti del Gandino e la torre civica con i portici (`src/remedello-sites.ts`). Forme e colori seguono fotografie e ortofoto; i lati non fotografati, la statua della Vittoria e i dettagli minori sono stimati. La ferrovia arriva da Asola: i treni fermano a Remedello Sotto e Sopra e, quando sono quelli dell'orario, aspettano l'ora di partenza programmata.

Isorella (`isorella.json`, relazione OSM `44637`) sta a nord-est di Gottolengo. In `src/isorella-sites.ts` sono modellati a mano Santa Maria con il campanile, San Rocco, San Giovanni Bosco, la santella di Valbona, il municipio con la biblioteca, il vecchio municipio di Piazza Roma, le scuole primaria e media, i monumenti all'Autiere e all'Artigliere. In `src/isorella-extras.ts` ci sono Italmark, Bar Grandi, la facciata della biblioteca, Santa Barbara, il Parco Alpini, il Punto Acqua e l'autovelox di Via Corvione; in `src/isorella-bridges.ts` i ponti. I tre semafori sono in `src/signals.ts`, il cannone di Piazza Roma, che si guida come quello di Gambara, in `src/cannon.ts`. Forme e colori seguono fotografie e ortofoto; altezze, lati non fotografati e dettagli minori sono stimati. Gli altri edifici hanno pianta rilevata e aspetto generico.

Ghedi (`ghedi.json`, relazione OSM `44729`) sta a nord di Isorella e comprende la base aerea. In `src/ghedi-sites.ts` sono modellati a mano la parrocchiale, San Rocco, Santa Maria di Caravaggio, San Giovanni Battista della Campagnola, il municipio, la Loggetta delle Grida, Villa Mondella, la stazione, il cinema Il Gabbiano, una scuola, la torre dell'acquedotto, i silos e la vela della rotonda; in `src/ghedi-cemetery.ts` il cimitero. La base (`src/ghedi-airbase.ts`, tracciati in `src/ghedi-airbase-plan.ts`) è vista solo dall'alto: piste, vie di rullaggio, piazzali e hangar vengono da OpenStreetMap e dall'ortofoto regionale; altezza della torre di controllo, fronti degli hangar e nuova area degli F-35 sono stimati, e la posizione degli aerei è inventata. Ingressi con sbarre e controllo dei documenti, caserme, depositi e militari (`src/ghedi-airbase-ground.ts`, `src/ghedi-airbase-guard.ts`) stanno dove l'ortofoto mostra edifici e strade; arredi, contenuto dei depositi, turni e modello degli aerei in mostra sono inventati. La recinzione segue quella di OpenStreetMap; ronde armate la percorrono dall'interno e girano per le strade della base. Due jet decollano da soli, pattugliano il cielo fino a Ghedi e tornano ad atterrare (`src/ghedi-air-patrol.ts`): percorsi e orari sono inventati. Dentro la recinzione corre un terrapieno, di altezza stimata, interrotto a strade, piste e varchi. L'ingresso monumentale usa i nomi ufficiali, ma il disegno è inventato: non ci sono fotografie dalla strada. In `src/ghedi-services.ts` ci sono cinque distributori, i Carabinieri e la piscina, da ortofoto e fotografie della strada; i lati non fotografati sono stimati. Vicino al bordo della mappa i jet tornano indietro da soli. Le luci delle piste (`src/runway-lights.ts`: bianche ai bordi, verdi alle soglie, rosse in fondo) hanno posizioni stimate. In `src/town-fronts.ts`, `src/bank-styles.ts` e `src/postal.ts` ci sono le facciate di banche, farmacie e poste di Ghedi, Gambara, Isorella, Remedello e Fiesse, con distributori e fermate da OpenStreetMap e fotografie della strada; altezze delle pensiline e lati non fotografati sono stimati, e il nome della Cassa Padana di Isorella viene dagli elenchi delle filiali. In Piazza Roma (`src/ghedi-square.ts`) il Monumento ai Caduti segue le fotografie; la fontana è mostrata in funzione, com'era, anche se oggi è un'aiuola. L'Iper Famila e l'Italmark di Asola (`src/supermarkets.ts`) seguono ortofoto e fotografie della strada; i lati non fotografati sono stimati. In `src/ghedi-lidl.ts` ci sono il Lidl e il monumento all'Aeronautica di Via Garibaldi, dalle stesse fonti: il nome ufficiale del monumento non è noto.

Le mappe dei paesi sono compattate: coordinate in centimetri, ogni punto come passo dal precedente (`src/pack.ts`). L'importazione toglie i punti che un lato dritto sostituisce senza differenze visibili (`scripts/lighten.ts`).

Per aggiungere un paese confinante:

```sh
npm run town:new -- Isorella   # trova il comune su OSM, lo scarica e lo mette sulla mappa
npm run town:check -- isorella # cosa resta da sistemare: strade, binari, nomi, luoghi mancanti
npm run town:look -- isorella "Municipio" # un luogo com'è e com'è nel gioco, in una sola immagine
npm run test:speed             # limiti di velocità e memoria, su telefono e computer
```

L'elenco dei paesi è in `src/town-list.ts`. Come renderlo riconoscibile, passo per passo, è scritto in [`.github/skills/add-town/SKILL.md`](.github/skills/add-town/SKILL.md).

La Scuola Media Don Luigi Sturzo, in Via Roma, mantiene sagome e altezze rilevate: facciate chiare, tre piani del corpo principale, finestre con avvolgibili e tetti in coppi sono una ricostruzione semplificata dalla [pagina ufficiale della scuola](https://www.icgottolengo.edu.it/pagine/scuola-secondaria-di-primo-grado-di-gottolengo). Il piazzale vicino e la fascia di parcheggio hanno stalli e attraversamenti, senza chiudere accessi o corsie (`src/gottolengo-school.ts`). Le due fermate OSM “Gottolengo - centro” sono riposizionate sul margine libero della strada e servite nei due sensi dal bus del gioco: arrivi e collegamento con Gambara sono simulati, non orari reali del trasporto pubblico.

Il [cimitero di Fiesse, in Via Cadimarco](https://www.comune.fiesse.bs.it/it/vivere/cimitero-di-fiesse), aveva solo volumi generici e un ingresso pieno: ora conserva gallerie, cappella e campi del rilievo, con loculi e tombe illustrativi (`src/fiesse-cemetery.ts`). Il passaggio pedonale collega il parcheggio all'ingresso aperto; portale e dettagli non sono un rilievo della facciata.

Il **cimitero di Gottolengo è un luogo distinto**, sul lato orientale di Via Roma ([perimetro OSM](https://www.openstreetmap.org/way/834215641), [Wikidata](https://www.wikidata.org/wiki/Q90826759)). Prima mancavano destinazione e allestimento cimiteriale. `src/gottolengo-cemetery.ts` mantiene i volumi rilevati, il cortile storico con le estremità curve, la rotonda centrale e l'ampliamento orientale. I campi di sepoltura sono tracciati dall'ortofoto e ritagliati sul cortile per non occupare cappelle o viali. Il percorso ciclopedonale OSM porta all'ingresso occidentale aperto; cancello, iscrizione, loculi, tombe e cupola sono dettagli stilizzati, non una riproduzione fotografica della facciata.

IN's Mercato, in Via Roma a Gottolengo, era presente nel nodo OSM `13051914101` ma mancava dal rilievo degli edifici: sagoma e piazzale sono tracciati dall'ortofoto regionale, altezza di 6,2 m e facciata sono stimate. La Coop mantiene invece entrambi i volumi rilevati in Via Brescia (`go-v3096` e `go-v3217`), con i rispettivi tetti, lati e retro; [il punto vendita ufficiale](https://www.coop.it/spesa-e-servizi/punti-vendita/4090) conferma l'attività. `src/gottolengo-commerce.ts` caratterizza l'intero involucro commerciale, non solo il cartello: fasce perimetrali, pannelli e pilastri, vetrate, ingresso coperto, carrelli e stalli dove lo spazio è libero. Il varco della Coop e le superfici di accesso non lasciano recinzioni o vecchi fossi davanti al percorso pedonale. Come Conad a Gambara, sono modelli esterni, senza un supermercato esplorabile all'interno.

Lo stesso modulo aggiunge [Automobili Pacetti, Via Roma 111](https://www.automobilipacetti.com/), con palazzina, vetrata dell'autosalone, fasce bianca/gialla Opel e quattro auto del sistema di guida, utilizzabili con F e con uscita libera dal piazzale. L'aspetto del fronte prende riferimento dalla fotografia esterna pubblicata dal concessionario; i volumi restano quelli del rilievo. Bar Brescia, in Via Brescia 1 presso la rotonda, riceve un fronte dedicato con vetrina, tenda e tavolini. I percorsi pavimentati vicini alle fermate di Via Roma e il piazzale delle scuole hanno arredo senza occupare gli accessi del bus. Tamoil e Costantin sono posizionati sui perimetri OSM `927683835` e `927683836`: pensiline, pompe, totem e piccoli elementi di servizio usano la stessa collisione ed esplosione delle altre stazioni. Altezze delle pensiline, dettagli di bar e negozi e arredo sono interpretazioni low-poly; i collegamenti pubblici a Google Street View hanno restituito «Nessuna immagine disponibile» durante questa verifica, quindi non vengono dichiarati rilievi da Street View né riproduzioni fotografiche. Nessuna fotografia commerciale viene distribuita come texture.

Il Monumento ai Caduti di Gottolengo usa il basamento rilevato e una ricostruzione semplificata della stele chiara, della figura bronzea e delle due colonne, verificati nelle [fotografie del monumento](https://www.ventenniooggi.it/archivio/foto/gottolengo-monumento-caduti-veduta-1/). La [parrocchiale dei Santi Pietro e Paolo](https://cultura.gov.it/luogo/chiesa-parrocchiale-dei-ss-pietro-e-paolo) mantiene il corpo rilevato, con facciata a due ordini, portale, finestra, timpano e campanile ispirati alla [foto della facciata](https://commons.wikimedia.org/wiki/File:Facciata_chiesa_parrocchiale_Santi_Pietro_e_Paolo,_Gottolengo,_Italy.jpg). Posizione del campanile ricostruita dall'ortofoto, altezza, statue e decorazioni sono approssimative (`src/gottolengo-landmarks.ts`); nessuna fotografia viene inclusa nel gioco.

`npm run scenery` genera `scenery.json` dagli stessi estratti OSM e dalla cache regionale di Asola. Aggiunge un corridoio percorribile fino alla [Torre Mangeri](https://it.wikipedia.org/wiki/Torre_Mangeri), a Cascina Casotto nel comune di Casalmoro, senza importare tutto il comune: posizione, sagoma e altezza derivano dal rilievo; aperture, materiali e tetto sono stilizzati (`src/scenery.ts`). Cartelli di STOP, precedenza e autovelox partono dai nodi OSM dei paesi; i modelli sono spostati sul margine stradale libero più vicino, non sono un censimento aggiornato della segnaletica reale. Non vengono aggiunte nuove regole di multa.

Il «cassetto ponte Fiesse» è stato interpretato come il casotto: il modello usa il basso annesso rilevato a sud-ovest del ponte occidentale di Fiesse (`v3657`), non quello presso il ponte di Cadimarco. L'identificazione rispetto al nome usato nella richiesta non è confermata; porta e materiali sono ricostruzioni semplificate. Il negozio di frutta è identificato come [Pakminimarket Ortofrutta, Via Montello 5](https://pakfruttagambara.it.gg/).

Progetto amatoriale: edifici e insegne sono ricostruzioni semplificate. Nomi e marchi appartengono ai rispettivi proprietari.
