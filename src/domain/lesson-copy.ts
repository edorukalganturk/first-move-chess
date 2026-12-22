import type { Language } from '../ui/Language';
import type { LessonMove, Variation } from './types';

export const translatedLessonIds = ['giuoco-piano', 'sicilian-najdorf'] as const;
type TranslatedLessonId = (typeof translatedLessonIds)[number];
type MoveCopy = [san: string, title: string, explanation: string, why: string, hint: string];
type LessonCopy = { openingDescription: string; description: string; moves: MoveCopy[] };

export const lessonCopy: Record<Exclude<Language, 'en'>, Record<TranslatedLessonId, LessonCopy>> = {
  tr: {
    'giuoco-piano': {
      openingDescription:
        'Açılışın temel fikirlerini keşfet: merkezi kontrol et, taşlarını geliştir ve şahını güvene al.',
      description:
        'Taşlarını doğal karelerine geliştir, ardından c3 ve d4 ile güçlü bir piyon merkezi hazırla.',
      moves: [
        [
          'e4',
          'Merkezde yerini al',
          'Şah piyonun merkezde alan kazanır ve filinin yolunu açar.',
          'e4 piyonu d5 ve f5’i kontrol eder. Vezirin ve f1’deki filin önü açılır, böylece taşlarını hızla geliştirebilirsin.',
          'Şah piyonunu iki kare ilerlet.',
        ],
        [
          'e5',
          'Siyah merkezde karşılık veriyor',
          'Siyah da merkezde yer tutar ve taşlarını geliştirmek için hat açar.',
          'e5 piyonu d4 ve f4’ü kontrol eder. İki taraf da şah kanadındaki taşlarını geliştirip roka hazırlanabilir.',
          'Siyah, merkezdeki ilk hamleni aynalıyor.',
        ],
        [
          'Nf3',
          'Atını amaçlı geliştir',
          'Atını geliştir, e5 piyonuna saldır ve roka bir adım yaklaş.',
          'f3’teki at e5’e baskı yaparken d4 ve h4’ü de kontrol eder. g1 karesi boşaldığı için rok yapmak kolaylaşır.',
          'Şah kanadındaki atı e5 piyonuna saldıran kareye getir.',
        ],
        [
          'Nc6',
          'Siyah merkezi koruyor',
          'Siyah atını geliştirir ve saldırdığın piyonu savunur.',
          'c6’daki at e5’i destekler ve d4’ü kontrol eder. Siyah savunma yaparken bir taşını da oyuna sokar.',
          'Siyah vezir kanadındaki atıyla e5’i savunuyor.',
        ],
        [
          'Bc4',
          'Filini f7’ye yönelt',
          'Filin etkin bir çapraza çıkar ve siyah şahın çevresine bakar.',
          'Başlangıçta f7 piyonunu yalnızca şah savunur. c4’teki fil bu kareye baskı yapar. f1 de boşaldığı için rok hazırlığın ilerler.',
          'Şah kanadındaki fili f7’ye bakan çapraza yerleştir.',
        ],
        [
          'Bc5',
          'Sakin oyun başlıyor',
          'Siyah filini etkin bir kareye çıkarır. Bu dizilişe Giuoco Piano, yani sakin oyun, denir.',
          'c5’teki fil f2’ye baskı yapar ve siyahın rok hazırlığına yardım eder. İki taraf da hafif taşlarını geliştirdi. Şimdi merkezde nasıl bir düzen kuracağına karar verebilirsin.',
          'Siyah, şah kanadındaki filini c hattına çıkarıyor.',
        ],
        [
          'c3',
          'Merkezde sıradaki adımı hazırla',
          'İleride d4 sürüşünü destekleyip siyahın merkezine meydan okuyabilirsin.',
          'c3, d4 karesini destekler. d4’ü sürdüğünde siyah e5’le alırsa c piyonun geri alabilir. Bunun karşılığında b1’deki atının doğal gelişim karesi geçici olarak kapanır.',
          'd4’ü destekleyebilecek piyonu bir kare ilerlet.',
        ],
        [
          'Nf6',
          'Siyah e4’e saldırıyor',
          'Siyah şah kanadındaki atını geliştirir ve merkez piyonuna saldırır.',
          'f6’daki at e4’e saldırır ve g8’i boşaltır. Kendi planını kurarken rakibin piyonuna yönelttiği tehdidi de hesaba kat.',
          'Siyah şah kanadındaki atını e4’e saldıracak şekilde geliştiriyor.',
        ],
      ],
    },
    'sicilian-najdorf': {
      openingDescription:
        'e4’e asimetrik bir merkezle karşılık ver ve etkin karşı oyun kurmayı öğren.',
      description: 'a6 ile b5’i kontrol et, ardından e5 ile merkeze meydan oku.',
      moves: [
        [
          'e4',
          'Beyaz merkezde alan kazanıyor',
          'Beyaz vezirine ve şah kanadındaki filine hat açar.',
          'Piyon d5 ve f5’i kontrol eder. Siyah, e5 ile hamleyi aynalamak yerine kanattan merkeze karşı çıkabilir.',
          'Beyaz şah piyonunu iki kare sürüyor.',
        ],
        [
          'c5',
          'Merkeze kanattan karşı çık',
          'c piyonun d4’ü kontrol eder ve asimetrik bir konum kurar.',
          'Beyaz d4 sürerse c piyonun bir merkez piyonuyla değişilebilir. d ve e piyonlarını korursun, değişim de kalen için c hattını açabilir.',
          'd4’ü kontrol etmek için c piyonunu iki kare sür.',
        ],
        [
          'Nf3',
          'Beyaz atını merkeze geliştiriyor',
          'Beyaz atını çıkarır ve d4 sürüşünü hazırlar.',
          'At d4’ü kontrol eder ve c piyonun d4’te alırsa orada geri alabilir. g1 de ileride rok için boşalır.',
          'Beyaz şah kanadındaki atını f3’e çıkarıyor.',
        ],
        [
          'd6',
          'e5’i kontrol altında tut',
          'Vezir piyonun e5’i kontrol eder ve c8’deki filine çapraz açar.',
          'e5’i kontrol etmek, beyazın e piyonuyla f6’daki atı kovalamasını zorlaştırır. Bu piyon düzeni farklı Sicilya planlarına açıktır.',
          'e5’i tutmak için vezir piyonunu bir kare ilerlet.',
        ],
        [
          'd4',
          'Beyaz merkezi açıyor',
          'Beyaz taşlarını etkinleştirmek için piyon değişimi önerir.',
          'd4’te alırsan f3’teki beyaz at geri alabilir. Beyaz, atını güçlü bir merkez karesine koymak ve gelişim hatlarını açmak için değişimi kabul eder.',
          'Beyaz vezir piyonunu iki kare sürüyor.',
        ],
        [
          'cxd4',
          'Kanat piyonunu merkez piyonuyla değiş',
          'c piyonun beyazın d piyonunu alır.',
          'd piyonunun kaybı beyazın merkezdeki piyon gücünü azaltır. c hattında siyah piyon kalmadığı için, gelişimden sonra kalen bu hattı kullanabilir.',
          'd4’teki piyonu c piyonunla al.',
        ],
        [
          'Nxd4',
          'Beyaz atıyla geri alıyor',
          'f3’teki at d4’teki piyonu alır.',
          'Beyaz malzeme dengesini kurar ve atını merkeze yerleştirir. Gelişirken bu ata ve e4 piyonuna baskı yapabilirsin.',
          'Beyaz f3’teki atıyla d4’te geri alıyor.',
        ],
        [
          'Nf6',
          'Beyazı e4’ü korumaya zorla',
          'Şah kanadındaki atın e4’e saldırır ve rok için g8’i boşaltır.',
          'Tehdit ederek geliştiğinde beyaz merkezini savunmak zorunda kalabilir. At d5’i de tutar. Beyazın e5 sürüşüne nasıl karşılık vereceğini düşün.',
          'Şah kanadındaki atını e4’e saldıracak şekilde geliştir.',
        ],
        [
          'Nc3',
          'Beyaz merkezini güçlendiriyor',
          'Beyazın ikinci atı e4’ü savunur ve d5’i kontrol eder.',
          'c3 atı e4’ü korur ve d5’e bakar. Bu gelişim hamlesi farklı Sicilya düzenlerinde işe yarar ve beyazı tek bir plana bağlamaz.',
          'Beyaz b1’deki atını e4’ü destekleyecek şekilde geliştiriyor.',
        ],
        [
          'a6',
          'b5’i beyaza kapat',
          'a piyonun beyaz bir filin ya da atın b5’e yerleşmesini önler.',
          'Najdorf’ta bu hamle vezir kanadındaki atın için seçenekleri açık tutar ve olası b5 sürüşünü hazırlar. Beyazın dizilişine göre merkez planını seçebilirsin.',
          'b5’i kontrol etmek için a piyonunu bir kare sür.',
        ],
        [
          'Be3',
          'Beyaz merkezdeki atını destekliyor',
          'Beyaz c1’deki filini geliştirir ve d4’ü savunur.',
          'e3’teki fil d4’teki atı korur. Vezir hâlâ d1’dedir. Daha sonra d2’ye çıkıp taşların bağlantısını güçlendirebilir ve uzun roka hazırlanabilir.',
          'Beyaz vezir kanadındaki filini e3’e geliştiriyor.',
        ],
        [
          'e5',
          'Alan kazan ve ata saldır',
          'Şah piyonun d4’teki ata saldırır.',
          'd6, e5’i destekler. Merkezde alan kazanırken atı yeni bir kare seçmeye zorlarsın. Bunun bedeli, d6 ve e5 piyonlarının kontrol edemediği d5 karesinin zayıflamasıdır.',
          'd4’teki ata saldırmak için e piyonunu iki kare sür.',
        ],
      ],
    },
  },
  de: {
    'giuoco-piano': {
      openingDescription:
        'Lerne die Grundlagen der Eröffnung: kontrolliere das Zentrum, entwickle deine Figuren und bringe den König in Sicherheit.',
      description:
        'Entwickle deine Figuren auf natürliche Felder und bereite mit c3 und d4 ein starkes Bauernzentrum vor.',
      moves: [
        [
          'e4',
          'Besetze das Zentrum',
          'Dein Königsbauer gewinnt Raum im Zentrum und öffnet die Diagonale für den Läufer.',
          'Der Bauer auf e4 kontrolliert d5 und f5. Er macht auch der Dame und dem Läufer auf f1 Platz. So kannst du deine Figuren schnell entwickeln.',
          'Ziehe deinen Königsbauern zwei Felder vor.',
        ],
        [
          'e5',
          'Schwarz hält im Zentrum dagegen',
          'Schwarz besetzt ebenfalls das Zentrum und öffnet Linien für die Entwicklung.',
          'Der Bauer auf e5 kontrolliert d4 und f4. Beide Seiten können nun ihre Königsflügelfiguren entwickeln und die Rochade vorbereiten.',
          'Schwarz spiegelt deinen ersten Bauernzug im Zentrum.',
        ],
        [
          'Nf3',
          'Entwickle mit einer Idee',
          'Entwickle den Springer, greife e5 an und bereite die Rochade vor.',
          'Der Springer auf f3 setzt e5 unter Druck und kontrolliert d4 und h4. Er räumt g1 für die kurze Rochade.',
          'Entwickle den Königsspringer auf ein Feld, von dem aus er den Bauern auf e5 angreift.',
        ],
        [
          'Nc6',
          'Schwarz sichert das Zentrum',
          'Schwarz entwickelt einen Springer und deckt den angegriffenen Bauern.',
          'Auf c6 deckt der Springer e5 und kontrolliert d4. Schwarz verteidigt sich und bringt zugleich eine Figur ins Spiel.',
          'Der schwarze Damenspringer kommt heraus und deckt e5.',
        ],
        [
          'Bc4',
          'Richte den Läufer auf f7',
          'Der Läufer besetzt eine aktive Diagonale und blickt zum schwarzen König.',
          'Zu Beginn deckt nur der König den Bauern f7. Der Läufer auf c4 übt dort Druck aus. Außerdem ist f1 nun frei für die Rochade.',
          'Stelle den Königsläufer auf die Diagonale in Richtung f7.',
        ],
        [
          'Bc5',
          'Das ruhige Spiel beginnt',
          'Schwarz entwickelt seinen Läufer aktiv. Diese Stellung heißt Giuoco Piano, also ruhiges Spiel.',
          'Der Läufer auf c5 setzt f2 unter Druck und bereitet die Rochade vor. Beide Seiten haben Leichtfiguren entwickelt. Jetzt kannst du entscheiden, wie du dein Zentrum aufbauen willst.',
          'Schwarz entwickelt den Königsläufer spiegelbildlich auf die c-Linie.',
        ],
        [
          'c3',
          'Bereite den nächsten Zentrumszug vor',
          'Unterstütze den späteren Vorstoß d4 und fordere das schwarze Zentrum heraus.',
          'c3 stützt d4. Wenn Schwarz nach d4 mit dem e-Bauern schlägt, kannst du mit dem c-Bauern zurückschlagen. Vorübergehend fehlt dem Springer auf b1 dafür sein natürliches Entwicklungsfeld.',
          'Ziehe den Bauern, der d4 stützen kann, ein Feld vor.',
        ],
        [
          'Nf6',
          'Schwarz greift e4 an',
          'Schwarz entwickelt den Königsspringer und greift deinen Zentrumsbauern an.',
          'Der Springer auf f6 greift e4 an und räumt g8 für die Rochade. Achte neben deiner eigenen Entwicklung auf die Drohung gegen e4.',
          'Schwarz entwickelt den Königsspringer so, dass er e4 angreift.',
        ],
      ],
    },
    'sicilian-najdorf': {
      openingDescription:
        'Beantworte e4 mit einem asymmetrischen Zentrum und lerne, aktives Gegenspiel aufzubauen.',
      description: 'Kontrolliere b5 mit a6 und greife dann mit e5 das Zentrum an.',
      moves: [
        [
          'e4',
          'Weiß gewinnt Raum im Zentrum',
          'Weiß öffnet Linien für die Dame und den Königsläufer.',
          'Der Bauer kontrolliert d5 und f5. Schwarz kann das Zentrum vom Flügel aus angreifen, anstatt den Zug mit e5 zu spiegeln.',
          'Weiß zieht den Königsbauern zwei Felder vor.',
        ],
        [
          'c5',
          'Greife das Zentrum vom Flügel aus an',
          'Dein c-Bauer kontrolliert d4 und schafft eine asymmetrische Stellung.',
          'Spielt Weiß d4, kann sich dein c-Bauer gegen einen Zentrumsbauern tauschen. Deine d- und e-Bauern bleiben erhalten, und die c-Linie kann sich für den Turm öffnen.',
          'Ziehe den c-Bauern zwei Felder vor, um d4 zu kontrollieren.',
        ],
        [
          'Nf3',
          'Weiß entwickelt zum Zentrum',
          'Weiß bringt einen Springer ins Spiel und bereitet d4 vor.',
          'Der Springer kontrolliert d4 und kann dort nach dem Schlag des c-Bauern zurückschlagen. Außerdem räumt Weiß g1 für die spätere Rochade.',
          'Weiß entwickelt den Königsspringer nach f3.',
        ],
        [
          'd6',
          'Halte e5 unter Kontrolle',
          'Dein Damenbauer kontrolliert e5 und öffnet eine Diagonale für den Läufer auf c8.',
          'Die Kontrolle von e5 erschwert es Weiß, den Springer auf f6 mit e5 zu vertreiben. Der Bauernzug lässt mehrere sizilianische Aufbauten zu.',
          'Ziehe den Damenbauern ein Feld vor, um e5 zu decken.',
        ],
        [
          'd4',
          'Weiß öffnet das Zentrum',
          'Weiß bietet einen Tausch an, damit die Figuren aktiver werden.',
          'Wenn du auf d4 schlägst, kann der Springer von f3 zurückschlagen. Weiß nimmt den Tausch in Kauf, um einen Springer im Zentrum zu platzieren und Linien zu öffnen.',
          'Weiß zieht den Damenbauern zwei Felder vor.',
        ],
        [
          'cxd4',
          'Tausche einen Flügelbauern gegen einen Zentrumsbauern',
          'Dein c-Bauer schlägt den weißen d-Bauern.',
          'Weiß verliert einen Zentrumsbauern. Auf der c-Linie steht kein schwarzer Bauer mehr, sodass dein Turm sie nach der Entwicklung nutzen kann.',
          'Schlage den Bauern auf d4 mit deinem c-Bauern.',
        ],
        [
          'Nxd4',
          'Weiß schlägt mit dem Springer zurück',
          'Der Springer von f3 schlägt auf d4 zurück.',
          'Weiß stellt das Materialgleichgewicht wieder her und besetzt ein Zentrumsfeld. Bei der Entwicklung kannst du den Springer und den Bauern auf e4 unter Druck setzen.',
          'Weiß schlägt mit dem Springer von f3 auf d4 zurück.',
        ],
        [
          'Nf6',
          'Fordere Weiß zur Verteidigung von e4 heraus',
          'Dein Königsspringer greift e4 an und räumt g8 für die Rochade.',
          'Du entwickelst mit einer Drohung. Der Springer kontrolliert auch d5. Überlege, wie du auf einen weißen Vorstoß e5 antworten würdest.',
          'Entwickle den Königsspringer so, dass er e4 angreift.',
        ],
        [
          'Nc3',
          'Weiß verstärkt das Zentrum',
          'Der zweite weiße Springer deckt e4 und kontrolliert d5.',
          'Der Springer auf c3 schützt e4 und kontrolliert d5. Der Zug passt zu mehreren sizilianischen Aufbauten und legt Weiß noch nicht fest.',
          'Weiß entwickelt den Springer von b1 und stützt e4.',
        ],
        [
          'a6',
          'Nimm Weiß das Feld b5',
          'Dein a-Bauer verhindert, dass sich ein weißer Läufer oder Springer auf b5 festsetzt.',
          'In der Najdorf-Variante hält a6 den Damenspringer flexibel und bereitet gegebenenfalls b5 vor. Der weiße Aufbau hilft dir, den passenden Plan im Zentrum zu wählen.',
          'Ziehe den a-Bauern ein Feld vor, um b5 zu kontrollieren.',
        ],
        [
          'Be3',
          'Weiß stützt den Springer im Zentrum',
          'Weiß entwickelt den Läufer von c1 und deckt d4.',
          'Der Läufer auf e3 schützt den Springer auf d4. Die Dame steht noch auf d1. Ein späterer Damenzug nach d2 kann die Figuren verbinden und die lange Rochade vorbereiten.',
          'Weiß entwickelt den Damenläufer nach e3.',
        ],
        [
          'e5',
          'Gewinne Raum und greife den Springer an',
          'Dein Königsbauer greift den Springer auf d4 an.',
          'd6 stützt e5. Du gewinnst Raum im Zentrum und zwingst den Springer zum Ausweichen. Dafür wird d5 schwächer, weil weder der d6- noch der e5-Bauer dieses Feld kontrolliert.',
          'Ziehe den e-Bauern zwei Felder vor und greife den Springer auf d4 an.',
        ],
      ],
    },
  },
  es: {
    'giuoco-piano': {
      openingDescription:
        'Descubre los principios de la apertura: controla el centro, desarrolla tus piezas y pon a salvo al rey.',
      description:
        'Desarrolla tus piezas con naturalidad y prepara un centro fuerte de peones con c3 y d4.',
      moves: [
        [
          'e4',
          'Ocupa el centro',
          'Tu peón de rey gana espacio central y abre camino al alfil.',
          'El peón de e4 controla d5 y f5. También libera a la dama y al alfil de f1 para que puedas desarrollar tus piezas con rapidez.',
          'Avanza dos casillas el peón de rey.',
        ],
        [
          'e5',
          'Las negras responden en el centro',
          'Las negras también ocupan el centro y abren líneas para desarrollar sus piezas.',
          'El peón de e5 controla d4 y f4. Ambos bandos pueden desarrollar las piezas del flanco de rey y preparar el enroque.',
          'Las negras imitan tu primer avance central.',
        ],
        [
          'Nf3',
          'Desarrolla con un propósito',
          'Desarrolla el caballo, ataca el peón de e5 y prepara el enroque.',
          'Desde f3, el caballo presiona e5 y controla d4 y h4. Al dejar libre g1, facilita el enroque corto.',
          'Lleva tu caballo de rey a una casilla desde la que ataque el peón de e5.',
        ],
        [
          'Nc6',
          'Las negras protegen el centro',
          'Las negras desarrollan un caballo y defienden el peón que atacaste.',
          'Desde c6, el caballo protege e5 y controla d4. Las negras se defienden mientras ponen otra pieza en juego.',
          'El caballo del flanco de dama sale a defender e5.',
        ],
        [
          'Bc4',
          'Apunta con el alfil a f7',
          'Tu alfil se instala en una diagonal activa frente al rey negro.',
          'Al inicio, solo el rey defiende el peón de f7. El alfil de c4 ejerce presión allí. Además, f1 queda libre para el enroque.',
          'Pon el alfil de rey en la diagonal que apunta a f7.',
        ],
        [
          'Bc5',
          'Empieza la partida tranquila',
          'Las negras desarrollan el alfil a una casilla activa. Esta posición se llama Giuoco Piano, o partida tranquila.',
          'El alfil de c5 presiona f2 y prepara el enroque negro. Ambos bandos ya tienen piezas menores activas. Ahora puedes decidir qué centro quieres construir.',
          'Las negras desarrollan el alfil de rey en la columna c, como tú.',
        ],
        [
          'c3',
          'Prepara el siguiente paso en el centro',
          'Apoya el futuro avance d4 para disputar el centro a las negras.',
          'c3 refuerza d4. Si avanzas a d4 y las negras capturan con el peón de e5, el peón de c puede recapturar. A cambio, el caballo de b1 pierde por ahora su casilla natural.',
          'Avanza una casilla el peón que puede apoyar d4.',
        ],
        [
          'Nf6',
          'Las negras atacan e4',
          'Las negras desarrollan el caballo de rey y atacan tu peón central.',
          'El caballo de f6 ataca e4 y deja libre g8 para el enroque. Al continuar tu desarrollo, ten en cuenta esa amenaza contra el peón.',
          'Las negras desarrollan el caballo de rey para atacar e4.',
        ],
      ],
    },
    'sicilian-najdorf': {
      openingDescription:
        'Responde a e4 con un centro asimétrico y aprende a crear contrajuego activo.',
      description: 'Usa a6 para controlar b5 y después disputa el centro con e5.',
      moves: [
        [
          'e4',
          'Las blancas ganan espacio central',
          'Las blancas abren líneas para su dama y su alfil de rey.',
          'El peón controla d5 y f5. Las negras pueden disputar el centro desde el flanco en lugar de imitar la jugada con e5.',
          'Las blancas avanzan dos casillas su peón de rey.',
        ],
        [
          'c5',
          'Disputa el centro desde el flanco',
          'Tu peón de c controla d4 y crea una posición asimétrica.',
          'Si las blancas juegan d4, tu peón de c puede cambiarse por un peón central. Conservas tus peones de d y e, y el cambio puede abrir la columna c para la torre.',
          'Avanza dos casillas el peón de c para controlar d4.',
        ],
        [
          'Nf3',
          'Las blancas desarrollan hacia el centro',
          'Las blancas sacan un caballo y preparan el avance d4.',
          'El caballo controla d4 y podrá recapturar allí si el peón de c toma en d4. Las blancas también liberan g1 para enrocar más adelante.',
          'Las blancas desarrollan su caballo de rey a f3.',
        ],
        [
          'd6',
          'Mantén e5 bajo control',
          'Tu peón de dama controla e5 y abre una diagonal para el alfil de c8.',
          'Al controlar e5, dificultas que las blancas expulsen al caballo de f6 con su peón de e. Este avance permite varios esquemas sicilianos.',
          'Avanza una casilla el peón de dama para controlar e5.',
        ],
        [
          'd4',
          'Las blancas abren el centro',
          'Las blancas ofrecen un cambio para dar actividad a sus piezas.',
          'Si capturas, el caballo de f3 puede recapturar en d4. Las blancas aceptan el cambio para colocar un caballo en una casilla central fuerte y abrir líneas.',
          'Las blancas avanzan dos casillas su peón de dama.',
        ],
        [
          'cxd4',
          'Cambia un peón de flanco por uno central',
          'Tu peón de c captura el peón de d de las blancas.',
          'Al retirar el peón de d, reduces la presencia blanca en el centro. Tu peón deja libre la columna c para que la torre pueda usarla tras el desarrollo.',
          'Captura el peón de d4 con tu peón de c.',
        ],
        [
          'Nxd4',
          'Las blancas recapturan con el caballo',
          'El caballo de f3 recaptura en d4.',
          'Las blancas recuperan el equilibrio material y colocan un caballo en el centro. Puedes desarrollar tus piezas presionando a ese caballo y al peón de e4.',
          'Las blancas recapturan en d4 con el caballo de f3.',
        ],
        [
          'Nf6',
          'Obliga a las blancas a defender e4',
          'Tu caballo de rey ataca el peón de e4 y libera g8 para enrocar.',
          'Desarrollas con una amenaza. El caballo también controla d5. Antes de moverlo, piensa cómo responderías a un avance blanco a e5.',
          'Desarrolla tu caballo de rey para que ataque e4.',
        ],
        [
          'Nc3',
          'Las blancas refuerzan el centro',
          'El segundo caballo blanco defiende e4 y controla d5.',
          'El caballo de c3 defiende e4 y vigila d5. Es un desarrollo útil en distintos esquemas sicilianos y deja varias opciones abiertas.',
          'Las blancas desarrollan el caballo de b1 para apoyar e4.',
        ],
        [
          'a6',
          'Quita b5 a las blancas',
          'Tu peón de a evita que un alfil o un caballo blanco se instale en b5.',
          'En la Najdorf, a6 mantiene flexibles las opciones del caballo de dama y prepara un posible avance a b5. La disposición blanca te ayuda a elegir el plan central.',
          'Avanza una casilla el peón de a para controlar b5.',
        ],
        [
          'Be3',
          'Las blancas protegen su caballo central',
          'Las blancas desarrollan el alfil de c1 y defienden d4.',
          'El alfil de e3 protege el caballo de d4. La dama sigue en d1. Más adelante puede ir a d2 para coordinar las piezas y preparar el enroque largo.',
          'Las blancas desarrollan su alfil de dama a e3.',
        ],
        [
          'e5',
          'Gana espacio y ataca el caballo',
          'Tu peón de rey ataca el caballo de d4.',
          'El peón de d6 apoya e5. Ganas espacio central y obligas al caballo a buscar otra casilla. A cambio, d5 se debilita porque ni el peón de d6 ni el de e5 pueden controlarla.',
          'Avanza dos casillas el peón de e para atacar el caballo de d4.',
        ],
      ],
    },
  },
  fr: {
    'giuoco-piano': {
      openingDescription:
        'Découvre les bases de l’ouverture : contrôle le centre, développe tes pièces et mets ton roi à l’abri.',
      description:
        'Développe naturellement tes pièces, puis prépare un centre de pions solide avec c3 et d4.',
      moves: [
        [
          'e4',
          'Prends ta place au centre',
          'Ton pion roi gagne de l’espace et ouvre le passage à ton fou.',
          'Le pion e4 contrôle d5 et f5. Il libère aussi la dame et le fou de f1, ce qui te permet de développer rapidement tes pièces.',
          'Avance ton pion roi de deux cases.',
        ],
        [
          'e5',
          'Les Noirs répliquent au centre',
          'Les Noirs occupent aussi le centre et ouvrent des lignes pour se développer.',
          'Le pion e5 contrôle d4 et f4. Les deux camps peuvent développer leurs pièces à l’aile roi et préparer le roque.',
          'Les Noirs imitent ta première poussée au centre.',
        ],
        [
          'Nf3',
          'Développe avec une idée',
          'Sors ton cavalier, attaque le pion e5 et rapproche-toi du roque.',
          'En f3, le cavalier fait pression sur e5 et contrôle d4 et h4. Il libère aussi g1 pour le petit roque.',
          'Place ton cavalier roi sur une case d’où il attaque le pion e5.',
        ],
        [
          'Nc6',
          'Les Noirs protègent le centre',
          'Les Noirs développent un cavalier et défendent le pion que tu attaques.',
          'En c6, le cavalier défend e5 et contrôle d4. Les Noirs protègent leur pion tout en mettant une pièce en jeu.',
          'Le cavalier de l’aile dame sort pour défendre e5.',
        ],
        [
          'Bc4',
          'Dirige ton fou vers f7',
          'Ton fou s’installe sur une diagonale active en direction du roi noir.',
          'Au départ, seul le roi défend le pion f7. Le fou de c4 exerce une pression sur cette case. Il libère également f1 pour le roque.',
          'Place ton fou roi sur la diagonale qui vise f7.',
        ],
        [
          'Bc5',
          'La partie tranquille commence',
          'Les Noirs développent leur fou sur une case active. C’est le Giuoco Piano, ou jeu tranquille.',
          'Le fou de c5 vise f2 et aide les Noirs à préparer le roque. Les deux camps ont développé des pièces mineures. Tu peux maintenant choisir comment construire ton centre.',
          'Les Noirs développent à leur tour leur fou roi sur la colonne c.',
        ],
        [
          'c3',
          'Prépare ton prochain coup au centre',
          'Soutiens la future poussée d4 pour contester le centre noir.',
          'c3 soutient d4. Si tu pousses en d4 et que les Noirs prennent avec le pion e5, ton pion c peut reprendre. En échange, le cavalier b1 perd temporairement sa case naturelle.',
          'Avance d’une case le pion qui peut soutenir d4.',
        ],
        [
          'Nf6',
          'Les Noirs attaquent e4',
          'Les Noirs développent leur cavalier roi et attaquent ton pion central.',
          'En f6, le cavalier vise e4 et libère g8 pour le roque. Garde cette menace à l’esprit pendant que tu poursuis ton développement.',
          'Les Noirs développent leur cavalier roi pour attaquer e4.',
        ],
      ],
    },
    'sicilian-najdorf': {
      openingDescription:
        'Réponds à e4 par un centre asymétrique et apprends à créer du contre-jeu.',
      description: 'Contrôle b5 avec a6, puis conteste le centre avec e5.',
      moves: [
        [
          'e4',
          'Les Blancs gagnent de l’espace au centre',
          'Les Blancs ouvrent des lignes pour leur dame et leur fou roi.',
          'Le pion contrôle d5 et f5. Les Noirs peuvent contester le centre depuis l’aile au lieu d’imiter les Blancs avec e5.',
          'Les Blancs avancent leur pion roi de deux cases.',
        ],
        [
          'c5',
          'Conteste le centre depuis l’aile',
          'Ton pion c contrôle d4 et crée une position asymétrique.',
          'Si les Blancs jouent d4, ton pion c peut s’échanger contre un pion central. Tu conserves tes pions d et e, et l’échange peut ouvrir la colonne c pour ta tour.',
          'Avance ton pion c de deux cases pour contrôler d4.',
        ],
        [
          'Nf3',
          'Les Blancs développent vers le centre',
          'Les Blancs sortent un cavalier et préparent la poussée d4.',
          'Le cavalier contrôle d4 et pourra reprendre sur cette case si le pion c capture en d4. Les Blancs dégagent aussi g1 pour le roque.',
          'Les Blancs développent leur cavalier roi en f3.',
        ],
        [
          'd6',
          'Garde e5 sous contrôle',
          'Ton pion dame contrôle e5 et ouvre une diagonale au fou de c8.',
          'Contrôler e5 rend plus difficile une poussée blanche qui chasserait le cavalier f6. Cette structure de pions laisse plusieurs plans siciliens possibles.',
          'Avance ton pion dame d’une case pour contrôler e5.',
        ],
        [
          'd4',
          'Les Blancs ouvrent le centre',
          'Les Blancs proposent un échange pour activer leurs pièces.',
          'Si tu prends en d4, le cavalier f3 peut reprendre. Les Blancs acceptent cet échange pour placer leur cavalier au centre et ouvrir des lignes de développement.',
          'Les Blancs avancent leur pion dame de deux cases.',
        ],
        [
          'cxd4',
          'Échange un pion d’aile contre un pion central',
          'Ton pion c capture le pion d des Blancs.',
          'Les Blancs perdent un pion central. Ton pion quitte la colonne c, que ta tour pourra utiliser une fois les pièces développées.',
          'Prends le pion d4 avec ton pion c.',
        ],
        [
          'Nxd4',
          'Les Blancs reprennent du cavalier',
          'Le cavalier de f3 reprend en d4.',
          'Les Blancs rétablissent l’équilibre matériel et placent un cavalier au centre. Tu peux développer tes pièces en faisant pression sur ce cavalier et sur le pion e4.',
          'Les Blancs reprennent en d4 avec le cavalier de f3.',
        ],
        [
          'Nf6',
          'Oblige les Blancs à défendre e4',
          'Ton cavalier roi attaque e4 et libère g8 pour le roque.',
          'Tu développes une pièce avec une menace. Le cavalier contrôle aussi d5. Avant de le jouer, réfléchis à ta réponse si les Blancs poussent en e5.',
          'Développe ton cavalier roi pour attaquer e4.',
        ],
        [
          'Nc3',
          'Les Blancs renforcent leur centre',
          'Le deuxième cavalier blanc protège e4 et contrôle d5.',
          'Le cavalier de c3 défend e4 et surveille d5. Ce développement est utile dans plusieurs structures siciliennes et laisse les options ouvertes.',
          'Les Blancs développent le cavalier de b1 pour soutenir e4.',
        ],
        [
          'a6',
          'Prive les Blancs de la case b5',
          'Ton pion a empêche un fou ou un cavalier blanc de s’installer en b5.',
          'Dans la Najdorf, a6 laisse des options au cavalier de l’aile dame et prépare une éventuelle poussée en b5. Le dispositif des Blancs t’aide à choisir ton plan au centre.',
          'Avance ton pion a d’une case pour contrôler b5.',
        ],
        [
          'Be3',
          'Les Blancs soutiennent leur cavalier central',
          'Les Blancs développent le fou de c1 et défendent d4.',
          'Le fou de e3 protège le cavalier d4. La dame est encore en d1. Elle pourra aller en d2 pour coordonner les pièces et préparer le grand roque.',
          'Les Blancs développent leur fou dame en e3.',
        ],
        [
          'e5',
          'Gagne de l’espace et attaque le cavalier',
          'Ton pion roi attaque le cavalier de d4.',
          'Le pion d6 soutient e5. Tu gagnes de l’espace et forces le cavalier à changer de case. En contrepartie, d5 s’affaiblit car ni le pion d6 ni le pion e5 ne la contrôle.',
          'Avance ton pion e de deux cases pour attaquer le cavalier de d4.',
        ],
      ],
    },
  },
};

export function isTranslatedLesson(id: string): id is TranslatedLessonId {
  return translatedLessonIds.some((translatedId) => translatedId === id);
}

export function translatedLesson(language: Language, id: string) {
  return language !== 'en' && isTranslatedLesson(id) ? lessonCopy[language][id] : undefined;
}

export function translatedMove(
  language: Language,
  variation: Variation,
  index: number,
  translate: (source: string) => string,
): LessonMove {
  const move = variation.moves[index];
  if (language === 'en') return move;
  const copy = translatedLesson(language, variation.id)?.moves[index];
  if (!copy || copy[0] !== move.san) {
    return {
      san: move.san,
      title: translate(move.title),
      explanation: translate(move.explanation),
      why: translate(move.why),
      hint: translate(move.hint),
    };
  }
  const [san, title, explanation, why, hint] = copy;
  return { san, title, explanation, why, hint };
}
