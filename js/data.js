/*
 * Timeline data.
 *
 * Adding an event:
 *   add(category, year, importance, [enTitle, enDescription], [ptTitle, ptDescription], reference, options)
 *
 *   year        human year; negative = BC (-4004 is 4004 BC, 31 is AD 31). There is no year 0.
 *   importance  1 = always labelled, 2 = labelled when there is room, 3 = labelled only when zoomed in
 *   reference   Bible references use English abbreviations (Gen, Exod, Dan, Rev ...); they are
 *               translated for Portuguese automatically. Book codes: PP, PK, DA, AA, GC, LS, SDAE, SDABC.
 *   options     { end: year (makes a span), m: month 1-12, d: day, approx: true (shows "c.") }
 */
(function () {
  "use strict";

  var categories = [
    // side: "up" lanes sit above the axis (Bible history), the rest below it (church history).
    { id: "antediluvian", side: "up", color: "#9BCB5A", name: { en: "Adam & Eve to the Flood", pt: "De Adão ao Dilúvio" } },
    { id: "patriarchs",   side: "up", color: "#E8B84A", name: { en: "Patriarchs", pt: "Patriarcas" } },
    { id: "prophets",     side: "up", color: "#52CBD0", name: { en: "Prophets", pt: "Profetas" } },
    { id: "kings",        side: "up", color: "#A596FF", name: { en: "Kings & nations", pt: "Reis e nações" } },
    { id: "jesus",        side: "up", color: "#FF7466", name: { en: "Jesus & the apostles", pt: "Jesus e os apóstolos" } },
    { id: "catholic",     color: "#E084B0", name: { en: "Catholic Church", pt: "Igreja Católica" } },
    { id: "protestant",   color: "#FFA05A", name: { en: "Protestants", pt: "Protestantes" } },
    { id: "sda",          color: "#62B6FF", name: { en: "Seventh-day Adventists", pt: "Adventistas do Sétimo Dia" } },
    { id: "prophecy",     color: "#D2C2A4", name: { en: "Prophetic periods & signs", pt: "Períodos proféticos e sinais" } }
  ];

  // Each era is coloured like the category with the most events in it.
  var eras = [
    { start: -4004, end: -2348, cat: "antediluvian", name: { en: "Before the Flood", pt: "Antes do Dilúvio" } },
    { start: -2348, end: -1445, cat: "patriarchs", name: { en: "Patriarchs", pt: "Patriarcas" } },
    { start: -1445, end: -1050, cat: "kings", name: { en: "Exodus & Judges", pt: "Êxodo e Juízes" } },
    { start: -1050, end: -586,  cat: "kings", name: { en: "Kingdoms of Israel & Judah", pt: "Reinos de Israel e Judá" } },
    { start: -586,  end: -400,  cat: "prophets", name: { en: "Exile & Return", pt: "Exílio e Regresso" } },
    { start: -400,  end: -4,    cat: "kings", name: { en: "Between the Testaments", pt: "Entre os Testamentos" } },
    { start: -4,    end: 100,   cat: "jesus", name: { en: "Christ & the Apostles", pt: "Cristo e os Apóstolos" } },
    { start: 100,   end: 538,   cat: "catholic", name: { en: "Early Church", pt: "Igreja Primitiva" } },
    { start: 538,   end: 1517,  cat: "catholic", name: { en: "Middle Ages", pt: "Idade Média" } },
    { start: 1517,  end: 1798,  cat: "protestant", name: { en: "Reformation", pt: "Reforma" } },
    { start: 1798,  end: 2026,  cat: "sda", name: { en: "Time of the End", pt: "Tempo do Fim" } }
  ];

  var events = [];
  var ids = {};

  function slug(s) {
    return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  }

  function add(cat, y, imp, en, pt, ref, opt) {
    opt = opt || {};
    var base = slug(en[0]) + "-" + (y < 0 ? (-y) + "bc" : y);
    var id = base, n = 2;
    while (ids[id]) { id = base + "-" + n++; }
    ids[id] = true;
    events.push({
      id: id, cat: cat, y: y, end: opt.end, m: opt.m, d: opt.d, approx: !!opt.approx, imp: imp,
      title: { en: en[0], pt: pt[0] }, desc: { en: en[1], pt: pt[1] }, ref: ref || ""
    });
  }

  var c = { approx: true };
  function span(end, more) { var o = { end: end }; for (var k in more) o[k] = more[k]; return o; }

  /* ---------------------------------------------------------------- */
  /* Adam & Eve · Before the Flood (Ussher, Masoretic text)            */
  /* ---------------------------------------------------------------- */
  var A = "antediluvian";
  add(A, -4004, 1, ["Creation", "In six days God creates the heavens, the earth and all life; Adam and Eve are formed and placed in the garden of Eden."],
    ["A Criação", "Em seis dias Deus cria os céus, a terra e toda a vida; Adão e Eva são formados e colocados no jardim do Éden."], "Gen 1–2; PP", c);
  add(A, -4004, 1, ["The first Sabbath", "God rests on the seventh day, blesses it and sets it apart as a memorial of creation."],
    ["O primeiro sábado", "Deus descansa no sétimo dia, abençoa-o e separa-o como memorial da criação."], "Gen 2:1–3; Exod 20:8–11", c);
  add(A, -4004, 2, ["The Fall", "Adam and Eve disobey and lose Eden. God promises that the woman's seed will crush the serpent: the first promise of a Redeemer."],
    ["A Queda", "Adão e Eva desobedecem e perdem o Éden. Deus promete que a semente da mulher esmagará a serpente: a primeira promessa de um Redentor."], "Gen 3; PP", c);
  add(A, -4004, 2, ["Adam (930 years)", "The first man lives 930 years and sees eight generations of his descendants."],
    ["Adão (930 anos)", "O primeiro homem vive 930 anos e vê oito gerações dos seus descendentes."], "Gen 5:5", span(-3074, c));
  add(A, -3875, 2, ["Cain kills Abel", "Abel offers a lamb in faith; Cain, whose offering is rejected, murders his brother."],
    ["Caim mata Abel", "Abel oferece um cordeiro com fé; Caim, cuja oferta é rejeitada, mata o irmão."], "Gen 4:1–16; Heb 11:4", c);
  add(A, -3874, 2, ["Seth is born", "Born when Adam is 130, Seth heads the line that keeps the worship of God."],
    ["Nasce Sete", "Nascido quando Adão tinha 130 anos, Sete inicia a linhagem que preserva a adoração a Deus."], "Gen 4:25; 5:3", c);
  add(A, -3769, 3, ["Enosh: people call on the Lord", "In the days of Seth's son Enosh, people begin to call on the name of the Lord."],
    ["Enos: invocam o Senhor", "Nos dias de Enos, filho de Sete, começa-se a invocar o nome do Senhor."], "Gen 4:26", c);
  add(A, -3382, 3, ["Enoch is born", "The seventh from Adam; he will walk with God for 300 years."],
    ["Nasce Enoque", "O sétimo depois de Adão; andará com Deus durante 300 anos."], "Gen 5:18–22; Jude 14", c);
  add(A, -3317, 2, ["Methuselah (969 years)", "The longest-lived man in Scripture. By Ussher's count he dies in the year of the Flood."],
    ["Matusalém (969 anos)", "O homem mais longevo da Bíblia. Segundo Ussher, morre no ano do Dilúvio."], "Gen 5:21–27", span(-2348, c));
  add(A, -3017, 1, ["Enoch taken to heaven", "After 365 years, Enoch, who walked with God, is taken to heaven without seeing death."],
    ["Enoque é trasladado", "Aos 365 anos, Enoque, que andava com Deus, é levado para o céu sem ver a morte."], "Gen 5:24; Heb 11:5; PP", c);
  add(A, -2948, 2, ["Noah (950 years)", "Noah, a preacher of righteousness, finds favour with God in a corrupt world."],
    ["Noé (950 anos)", "Noé, pregador da justiça, acha graça diante de Deus num mundo corrompido."], "Gen 5:28–9:29; 2 Pet 2:5", span(-1998, c));
  add(A, -2468, 2, ["120 years of warning", "God sets a limit of 120 years; Noah builds the ark and warns the world."],
    ["120 anos de aviso", "Deus estabelece um limite de 120 anos; Noé constrói a arca e avisa o mundo."], "Gen 6:3, 13–22; Heb 11:7", c);
  add(A, -2348, 1, ["The Flood", "In Noah's 600th year the fountains of the deep break open; only the eight people in the ark survive."],
    ["O Dilúvio", "No ano 600 da vida de Noé rompem-se as fontes do abismo; só as oito pessoas da arca sobrevivem."], "Gen 7–8; PP", c);
  add(A, -2347, 3, ["Covenant of the rainbow", "After leaving the ark, Noah worships; God promises never again to destroy the earth by a flood."],
    ["Aliança do arco-íris", "Ao sair da arca, Noé adora; Deus promete não voltar a destruir a terra com um dilúvio."], "Gen 8:20–9:17", c);
  add(A, -2242, 2, ["Tower of Babel", "Humanity unites to build a tower; God confuses their language and scatters the nations."],
    ["Torre de Babel", "A humanidade une-se para construir uma torre; Deus confunde a sua língua e dispersa as nações."], "Gen 11:1–9; PP", c);

  /* ---------------------------------------------------------------- */
  /* Patriarchs (SDA Bible Commentary dates)                           */
  /* ---------------------------------------------------------------- */
  var P = "patriarchs";
  add(P, -1950, 2, ["Abraham (175 years)", "Father of the faithful, born in Ur of the Chaldeans."],
    ["Abraão (175 anos)", "Pai dos crentes, nascido em Ur dos Caldeus."], "Gen 11:26–25:8; SDABC", span(-1775, c));
  add(P, -1875, 1, ["Call of Abraham", "At 75 Abraham leaves Haran for Canaan. Paul counts 430 years from this promise to the giving of the law."],
    ["Chamado de Abraão", "Aos 75 anos Abraão deixa Harã rumo a Canaã. Paulo conta 430 anos desta promessa até à entrega da lei."], "Gen 12:1–5; Gal 3:17", c);
  add(P, -1851, 3, ["Covenant of circumcision", "Abram is renamed Abraham; God confirms His covenant with circumcision as its sign."],
    ["Aliança da circuncisão", "Abrão passa a chamar-se Abraão; Deus confirma a Sua aliança tendo a circuncisão como sinal."], "Gen 17", c);
  add(P, -1851, 3, ["Sodom and Gomorrah destroyed", "Fire from heaven destroys the cities of the plain; Lot escapes."],
    ["Sodoma e Gomorra destruídas", "Fogo do céu destrói as cidades da planície; Ló escapa."], "Gen 19; Jude 7", c);
  add(P, -1850, 2, ["Isaac is born", "The son of promise is born to Abraham (100) and Sarah (90)."],
    ["Nasce Isaque", "O filho da promessa nasce de Abraão (100 anos) e Sara (90)."], "Gen 21:1–7", c);
  add(P, -1825, 1, ["Abraham offers Isaac", "On Mount Moriah Abraham is ready to sacrifice Isaac; God provides a ram, a picture of the Lamb of God."],
    ["Abraão oferece Isaque", "No monte Moriá Abraão está pronto a sacrificar Isaque; Deus providencia um carneiro, figura do Cordeiro de Deus."], "Gen 22; Heb 11:17–19; PP", c);
  add(P, -1790, 2, ["Jacob and Esau are born", "Twin sons born to Isaac (60) and Rebekah."],
    ["Nascem Jacó e Esaú", "Gémeos nascidos de Isaque (60 anos) e Rebeca."], "Gen 25:19–26", c);
  add(P, -1775, 3, ["Death of Abraham", "Abraham dies at 175 and is buried with Sarah at Machpelah."],
    ["Morte de Abraão", "Abraão morre aos 175 anos e é sepultado com Sara em Macpela."], "Gen 25:7–10", c);
  add(P, -1713, 3, ["Jacob's ladder at Bethel", "Fleeing Esau, Jacob dreams of a ladder reaching heaven."],
    ["A escada de Jacó em Betel", "Fugindo de Esaú, Jacó sonha com uma escada que chega ao céu."], "Gen 28:10–22; John 1:51", c);
  add(P, -1699, 3, ["Joseph is born", "Rachel's first son is born in Haran."],
    ["Nasce José", "O primeiro filho de Raquel nasce em Harã."], "Gen 30:22–24", c);
  add(P, -1693, 2, ["Jacob becomes Israel", "Returning to Canaan, Jacob wrestles with the Angel at the Jabbok and is renamed Israel."],
    ["Jacó torna-se Israel", "De regresso a Canaã, Jacó luta com o Anjo junto ao Jaboque e recebe o nome de Israel."], "Gen 32:22–32; Hos 12:3–4", c);
  add(P, -1682, 2, ["Joseph sold into Egypt", "At 17 Joseph is sold by his brothers to traders going to Egypt."],
    ["José vendido para o Egito", "Aos 17 anos José é vendido pelos irmãos a mercadores que iam para o Egito."], "Gen 37", c);
  add(P, -1669, 2, ["Joseph rules Egypt", "At 30 Joseph interprets Pharaoh's dreams and becomes governor of Egypt."],
    ["José governa o Egito", "Aos 30 anos José interpreta os sonhos de Faraó e torna-se governador do Egito."], "Gen 41", c);
  add(P, -1670, 3, ["Death of Isaac", "Isaac dies at 180; Esau and Jacob bury him."],
    ["Morte de Isaque", "Isaque morre aos 180 anos; Esaú e Jacó sepultam-no."], "Gen 35:28–29", c);
  add(P, -1660, 1, ["Israel goes down to Egypt", "Jacob, aged 130, and his family of seventy settle in Goshen."],
    ["Israel desce ao Egito", "Jacó, com 130 anos, e a sua família de setenta pessoas instalam-se em Gósen."], "Gen 46; 47:9", c);
  add(P, -1643, 3, ["Death of Jacob", "Jacob blesses his twelve sons and dies at 147; Judah receives the promise of the Shiloh."],
    ["Morte de Jacó", "Jacó abençoa os doze filhos e morre aos 147 anos; Judá recebe a promessa de Siló."], "Gen 49", c);
  add(P, -1589, 3, ["Death of Joseph", "Joseph dies at 110, asking that his bones be carried to Canaan."],
    ["Morte de José", "José morre aos 110 anos e pede que os seus ossos sejam levados para Canaã."], "Gen 50:22–26; Heb 11:22", c);
  add(P, -1700, 3, ["Job", "The trial and faithfulness of Job, set in the patriarchal age; tradition holds Moses wrote the book in Midian."],
    ["Jó", "A provação e fidelidade de Jó, na era patriarcal; a tradição diz que Moisés escreveu o livro em Midiã."], "Job 1–42; Ezek 14:14", c);

  /* ---------------------------------------------------------------- */
  /* Prophets                                                          */
  /* ---------------------------------------------------------------- */
  var R = "prophets";
  add(R, -1525, 1, ["Moses (120 years)", "Saved from the Nile and raised in Pharaoh's court, Moses leads Israel out of Egypt and writes the books of the law."],
    ["Moisés (120 anos)", "Salvo do Nilo e criado na corte de Faraó, Moisés conduz Israel para fora do Egito e escreve os livros da lei."], "Exod 2; Deut 34:7; PP", span(-1405, c));
  add(R, -1485, 3, ["Moses flees to Midian", "At 40 Moses kills an Egyptian and flees; he spends 40 years as a shepherd."],
    ["Moisés foge para Midiã", "Aos 40 anos Moisés mata um egípcio e foge; passa 40 anos como pastor."], "Exod 2:11–22; Acts 7:23–30", c);
  add(R, -1446, 2, ["The burning bush", "God calls Moses from a burning bush and reveals His name, I AM."],
    ["A sarça ardente", "Deus chama Moisés de uma sarça ardente e revela o Seu nome, EU SOU."], "Exod 3–4", c);
  add(R, -1105, 2, ["Samuel", "Prophet and last judge of Israel; anoints Saul and later David as king."],
    ["Samuel", "Profeta e último juiz de Israel; unge Saul e depois David como reis."], "1 Sam 1–25", span(-1015, c));
  add(R, -860, 1, ["Elijah on Mount Carmel", "Fire from heaven answers Elijah's prayer before the prophets of Baal; Israel turns back to God."],
    ["Elias no monte Carmelo", "Fogo do céu responde à oração de Elias diante dos profetas de Baal; Israel volta-se para Deus."], "1 Kgs 18; PK", c);
  add(R, -850, 2, ["Elijah taken to heaven", "Elijah is carried to heaven in a whirlwind; his mantle passes to Elisha."],
    ["Elias é arrebatado", "Elias é levado ao céu num redemoinho; o seu manto passa para Eliseu."], "2 Kgs 2; Mal 4:5", c);
  add(R, -850, 3, ["Elisha", "Elijah's successor; his ministry of healing and miracles spans more than fifty years."],
    ["Eliseu", "Sucessor de Elias; o seu ministério de curas e milagres dura mais de cinquenta anos."], "2 Kgs 2–13", span(-795, c));
  add(R, -775, 2, ["Jonah preaches in Nineveh", "After his flight and the great fish, Jonah warns Nineveh, and the city repents."],
    ["Jonas prega em Nínive", "Depois da fuga e do grande peixe, Jonas avisa Nínive, e a cidade arrepende-se."], "Jonah 1–4; 2 Kgs 14:25", c);
  add(R, -760, 3, ["Amos", "A shepherd of Tekoa denounces injustice in the northern kingdom."],
    ["Amós", "Um pastor de Tecoa denuncia a injustiça no reino do norte."], "Amos 1:1", c);
  add(R, -755, 3, ["Hosea", "Hosea's marriage to an unfaithful wife pictures God's love for unfaithful Israel."],
    ["Oseias", "O casamento de Oseias com uma esposa infiel retrata o amor de Deus por Israel infiel."], "Hos 1–3", span(-715, c));
  add(R, -739, 1, ["Isaiah's call", "In the year King Uzziah dies, Isaiah sees the Lord in the temple. He later foretells the virgin birth and the suffering Servant."],
    ["Chamado de Isaías", "No ano da morte do rei Uzias, Isaías vê o Senhor no templo. Mais tarde anuncia o nascimento virginal e o Servo sofredor."], "Isa 6; 7:14; 53", c);
  add(R, -735, 3, ["Micah foretells Bethlehem", "Micah names Bethlehem as the birthplace of the coming Ruler."],
    ["Miqueias anuncia Belém", "Miqueias indica Belém como o lugar de nascimento do Governante prometido."], "Mic 5:2", c);
  add(R, -627, 2, ["Jeremiah's call", "In Josiah's 13th year Jeremiah is called; he will warn Judah for some forty years."],
    ["Chamado de Jeremias", "No 13.º ano de Josias Jeremias é chamado; avisará Judá durante cerca de quarenta anos."], "Jer 1:1–10", c);
  add(R, -605, 3, ["Seventy years foretold", "Jeremiah announces that Judah will serve Babylon seventy years."],
    ["Setenta anos anunciados", "Jeremias anuncia que Judá servirá Babilónia setenta anos."], "Jer 25:1–12; Dan 9:2", c);
  add(R, -605, 1, ["Daniel taken to Babylon", "Daniel and his friends are taken captive and trained in Nebuchadnezzar's court."],
    ["Daniel levado para Babilónia", "Daniel e os seus amigos são levados cativos e instruídos na corte de Nabucodonosor."], "Dan 1; PK", c);
  add(R, -603, 2, ["Daniel 2: the great image", "Nebuchadnezzar dreams of a statue of four metals: Babylon, Medo-Persia, Greece and Rome, then God's kingdom."],
    ["Daniel 2: a grande estátua", "Nabucodonosor sonha com uma estátua de quatro metais: Babilónia, Medo-Pérsia, Grécia e Roma, e depois o reino de Deus."], "Dan 2", c);
  add(R, -593, 2, ["Ezekiel's call", "By the river Chebar in Babylon, Ezekiel sees the glory of God."],
    ["Chamado de Ezequiel", "Junto ao rio Quebar, em Babilónia, Ezequiel vê a glória de Deus."], "Ezek 1:1–3", c);
  add(R, -553, 2, ["Daniel 7: four beasts", "Four beasts and a little horn; the judgment sits and the Son of man receives the kingdom."],
    ["Daniel 7: quatro animais", "Quatro animais e um chifre pequeno; o juízo instala-se e o Filho do Homem recebe o reino."], "Dan 7", c);
  add(R, -551, 2, ["Daniel 8: the 2300 days", "Ram, goat and little horn. 'Unto 2300 days; then shall the sanctuary be cleansed.'"],
    ["Daniel 8: as 2300 tardes e manhãs", "Carneiro, bode e chifre pequeno. «Até 2300 tardes e manhãs; e o santuário será purificado.»"], "Dan 8; GC", c);
  add(R, -539, 2, ["Daniel 9: the seventy weeks", "Gabriel explains that 70 weeks are cut off for Daniel's people, reaching to the Messiah."],
    ["Daniel 9: as setenta semanas", "Gabriel explica que 70 semanas estão determinadas sobre o povo de Daniel, até ao Messias."], "Dan 9:20–27", c);
  add(R, -538, 3, ["Daniel in the lions' den", "Under Darius the Mede, Daniel keeps praying and is delivered from the lions."],
    ["Daniel na cova dos leões", "No tempo de Dario, o medo, Daniel continua a orar e é livrado dos leões."], "Dan 6", c);
  add(R, -536, 3, ["Daniel 10–12: the last vision", "The kings of the north and south, Michael standing up, and the time of the end."],
    ["Daniel 10–12: a última visão", "Os reis do norte e do sul, Miguel que se levanta e o tempo do fim."], "Dan 10–12", c);
  add(R, -520, 2, ["Haggai and Zechariah", "Both prophets urge the returned exiles to finish rebuilding the temple."],
    ["Ageu e Zacarias", "Os dois profetas exortam os exilados que regressaram a terminar a reconstrução do templo."], "Hag 1:1; Zech 1:1; Ezra 5:1", {});
  add(R, -425, 2, ["Malachi", "The last Old Testament prophet calls Israel back to faithfulness and promises Elijah's return."],
    ["Malaquias", "O último profeta do Antigo Testamento chama Israel à fidelidade e promete a vinda de Elias."], "Mal 3–4", c);
  add(R, 27, 1, ["John the Baptist preaches", "In Tiberius's 15th year John calls Israel to repent and prepares the way for the Messiah."],
    ["João Batista prega", "No 15.º ano de Tibério, João chama Israel ao arrependimento e prepara o caminho do Messias."], "Luke 3:1–18; Mal 4:5; DA", {});
  add(R, 29, 3, ["John the Baptist beheaded", "Herod Antipas has John executed in prison."],
    ["João Batista decapitado", "Herodes Antipas manda executar João na prisão."], "Matt 14:1–12; DA", c);

  /* ---------------------------------------------------------------- */
  /* Kings & Nations                                                   */
  /* ---------------------------------------------------------------- */
  var K = "kings";
  add(K, -1445, 1, ["The Exodus", "After the Passover, Israel leaves Egypt and crosses the Red Sea. Ussher dated it 1491 BC; others 1450 BC."],
    ["O Êxodo", "Depois da Páscoa, Israel sai do Egito e atravessa o mar Vermelho. Ussher datou-o em 1491 a.C.; outros em 1450 a.C."], "Exod 12–14; 1 Kgs 6:1; PP", c);
  add(K, -1445, 2, ["The law given at Sinai", "God speaks the Ten Commandments and writes them on tables of stone."],
    ["A lei dada no Sinai", "Deus proclama os Dez Mandamentos e escreve-os em tábuas de pedra."], "Exod 19–20; 31:18", c);
  add(K, -1444, 3, ["The tabernacle set up", "The sanctuary is raised, a model of the heavenly sanctuary and of Christ's ministry."],
    ["O tabernáculo é erguido", "O santuário é levantado, modelo do santuário celestial e do ministério de Cristo."], "Exod 25:8–9; 40:17; Heb 8:5", c);
  add(K, -1405, 2, ["Israel enters Canaan", "After 40 years in the desert, Joshua leads Israel over the Jordan; Jericho falls."],
    ["Israel entra em Canaã", "Depois de 40 anos no deserto, Josué conduz Israel através do Jordão; Jericó cai."], "Josh 3–6", c);
  add(K, -1380, 2, ["Period of the Judges", "Cycles of apostasy and deliverance under Othniel, Deborah, Gideon, Samson and others."],
    ["Período dos Juízes", "Ciclos de apostasia e libertação com Otniel, Débora, Gideão, Sansão e outros."], "Judg 2:16–19", span(-1050, c));
  add(K, -1050, 2, ["Saul, first king", "Israel asks for a king; Saul reigns about forty years."],
    ["Saul, primeiro rei", "Israel pede um rei; Saul reina cerca de quarenta anos."], "1 Sam 8–31; Acts 13:21", span(-1011, c));
  add(K, -1011, 1, ["David", "The shepherd king, man after God's heart, receives the promise of an everlasting throne."],
    ["David", "O rei pastor, homem segundo o coração de Deus, recebe a promessa de um trono eterno."], "2 Sam 7; Ps 89", span(-971, c));
  add(K, -1004, 3, ["Jerusalem becomes the capital", "David takes Jerusalem and brings the ark to the city."],
    ["Jerusalém torna-se a capital", "David conquista Jerusalém e leva a arca para a cidade."], "2 Sam 5–6", c);
  add(K, -971, 2, ["Solomon", "Solomon's wisdom and wealth are famous, but his later apostasy divides the kingdom."],
    ["Salomão", "A sabedoria e riqueza de Salomão são famosas, mas a sua apostasia posterior divide o reino."], "1 Kgs 3–11", span(-931, c));
  add(K, -966, 1, ["Solomon's Temple begun", "Begun 480 years after the Exodus, in Solomon's fourth year."],
    ["Começa o Templo de Salomão", "Iniciado 480 anos depois do Êxodo, no quarto ano de Salomão."], "1 Kgs 6:1", c);
  add(K, -959, 3, ["Temple dedicated", "Seven years later, the glory of the Lord fills the finished temple."],
    ["Dedicação do Templo", "Sete anos depois, a glória do Senhor enche o templo concluído."], "1 Kgs 6:38; 8", c);
  add(K, -931, 1, ["The kingdom divides", "Ten tribes follow Jeroboam (Israel); Judah and Benjamin stay with Rehoboam."],
    ["O reino divide-se", "Dez tribos seguem Jeroboão (Israel); Judá e Benjamim ficam com Roboão."], "1 Kgs 12", c);
  add(K, -925, 3, ["Shishak plunders Jerusalem", "Pharaoh Shishak takes the temple treasures in Rehoboam's fifth year."],
    ["Sisaque saqueia Jerusalém", "O faraó Sisaque leva os tesouros do templo no quinto ano de Roboão."], "1 Kgs 14:25–26", c);
  add(K, -874, 3, ["Ahab and Jezebel", "Ahab of Israel and his wife Jezebel promote Baal worship."],
    ["Acabe e Jezabel", "Acabe, rei de Israel, e a sua mulher Jezabel promovem o culto a Baal."], "1 Kgs 16:29–33", span(-853, {}));
  add(K, -841, 3, ["Jehu", "Jehu wipes out the house of Ahab and the Baal priests."],
    ["Jeú", "Jeú extermina a casa de Acabe e os sacerdotes de Baal."], "2 Kgs 9–10", {});
  add(K, -790, 3, ["Uzziah of Judah", "A long, prosperous reign, marred when the king usurps the priest's role."],
    ["Uzias de Judá", "Um reinado longo e próspero, manchado quando o rei usurpa a função do sacerdote."], "2 Chr 26", span(-739, {}));
  add(K, -723, 1, ["Fall of Samaria", "Assyria conquers the northern kingdom and deports Israel."],
    ["Queda de Samaria", "A Assíria conquista o reino do norte e deporta Israel."], "2 Kgs 17", c);
  add(K, -715, 2, ["Hezekiah", "A reforming king; God delivers Jerusalem from Sennacherib in answer to his prayer."],
    ["Ezequias", "Um rei reformador; Deus livra Jerusalém de Senaqueribe em resposta à sua oração."], "2 Kgs 18–20", span(-686, {}));
  add(K, -701, 3, ["Sennacherib besieges Jerusalem", "An angel strikes the Assyrian army; the city is spared."],
    ["Senaqueribe cerca Jerusalém", "Um anjo fere o exército assírio; a cidade é poupada."], "2 Kgs 18:13–19:37; Isa 37", {});
  add(K, -622, 3, ["Josiah's reform", "The Book of the Law is found in the temple; Josiah leads a national revival."],
    ["Reforma de Josias", "O Livro da Lei é encontrado no templo; Josias conduz um reavivamento nacional."], "2 Kgs 22–23", {});
  add(K, -605, 1, ["Babylon subdues Judah", "Nebuchadnezzar's first siege of Jerusalem and first deportation: the 70 years of captivity begin."],
    ["Babilónia submete Judá", "Primeiro cerco de Jerusalém por Nabucodonosor e primeira deportação: começam os 70 anos de cativeiro."], "Dan 1:1–2; Jer 25:11", {});
  add(K, -597, 3, ["Second deportation", "King Jehoiachin, Ezekiel and thousands are taken to Babylon."],
    ["Segunda deportação", "O rei Joaquim, Ezequiel e milhares de pessoas são levados para Babilónia."], "2 Kgs 24:10–16", {});
  add(K, -586, 1, ["Jerusalem and the Temple destroyed", "Babylon burns Solomon's Temple and the city; Judah goes into exile."],
    ["Jerusalém e o Templo destruídos", "Babilónia incendeia o Templo de Salomão e a cidade; Judá vai para o exílio."], "2 Kgs 25; Jer 52; PK", {});
  add(K, -539, 1, ["Fall of Babylon", "The night of Belshazzar's feast, the Medes and Persians take the city."],
    ["Queda de Babilónia", "Na noite do banquete de Belsazar, os medos e persas tomam a cidade."], "Dan 5; Isa 45:1", { m: 10 });
  add(K, -537, 2, ["Cyrus's decree and the first return", "Cyrus lets the Jews go home; Zerubbabel leads the first group back."],
    ["Decreto de Ciro e primeiro regresso", "Ciro permite que os judeus regressem; Zorobabel conduz o primeiro grupo."], "Ezra 1–2; Isa 44:28", c);
  add(K, -515, 2, ["Second Temple completed", "Finished in the sixth year of Darius."],
    ["Segundo Templo concluído", "Terminado no sexto ano de Dario."], "Ezra 6:14–15", {});
  add(K, -479, 3, ["Esther becomes queen", "Esther, queen of Xerxes, later saves her people; the feast of Purim follows."],
    ["Ester torna-se rainha", "Ester, rainha de Xerxes, salva mais tarde o seu povo; segue-se a festa de Purim."], "Esth 2:16–17; 9", c);
  add(K, -457, 1, ["Decree of Artaxerxes", "In Artaxerxes' seventh year Ezra returns with full authority to restore Jerusalem: the starting point of the 70 weeks and the 2300 days."],
    ["Decreto de Artaxerxes", "No sétimo ano de Artaxerxes, Esdras regressa com plena autoridade para restaurar Jerusalém: ponto de partida das 70 semanas e das 2300 tardes e manhãs."], "Ezra 7; Dan 9:25; GC", {});
  add(K, -444, 2, ["Nehemiah rebuilds the walls", "Nehemiah leads the rebuilding of Jerusalem's walls in 52 days."],
    ["Neemias reconstrói os muros", "Neemias dirige a reconstrução dos muros de Jerusalém em 52 dias."], "Neh 2; 6:15", {});
  add(K, -331, 2, ["Alexander defeats Persia", "At Gaugamela, Greece (the goat of Daniel 8) overthrows Persia (the ram)."],
    ["Alexandre derrota a Pérsia", "Em Gaugamela, a Grécia (o bode de Daniel 8) derruba a Pérsia (o carneiro)."], "Dan 8:5–8, 20–21", { m: 10, d: 1 });
  add(K, -323, 3, ["Alexander dies", "His empire is divided among four generals: the four horns."],
    ["Morre Alexandre", "O seu império é dividido entre quatro generais: os quatro chifres."], "Dan 8:8, 22", { m: 6 });
  add(K, -168, 2, ["Rome becomes dominant", "At Pydna Rome defeats Macedonia and becomes the leading world power."],
    ["Roma torna-se dominante", "Em Pidna, Roma derrota a Macedónia e torna-se a potência mundial dominante."], "Dan 7:7; 8:9", { m: 6 });
  add(K, -167, 3, ["Antiochus IV defiles the Temple", "The Seleucid king sets up pagan worship in the temple."],
    ["Antíoco IV profana o Templo", "O rei selêucida instala culto pagão no templo."], "1 Macc 1", {});
  add(K, -164, 3, ["Temple rededicated", "The Maccabees cleanse the temple; Hanukkah remembers it."],
    ["Templo novamente dedicado", "Os Macabeus purificam o templo; o Hanucá recorda-o."], "1 Macc 4; John 10:22", {});
  add(K, -63, 2, ["Pompey takes Jerusalem", "Judea comes under Roman rule."],
    ["Pompeu toma Jerusalém", "A Judeia fica sob domínio romano."], "", {});
  add(K, -37, 3, ["Herod the Great", "Herod, appointed by Rome, rules Judea."],
    ["Herodes, o Grande", "Herodes, nomeado por Roma, governa a Judeia."], "Matt 2", span(-4, {}));
  add(K, -27, 3, ["Augustus, first emperor", "Octavian becomes Augustus, Rome's first emperor; his census brings Joseph and Mary to Bethlehem."],
    ["Augusto, primeiro imperador", "Octávio torna-se Augusto, o primeiro imperador romano; o seu recenseamento leva José e Maria a Belém."], "Luke 2:1", { m: 1 });
  add(K, -20, 3, ["Herod rebuilds the Temple", "Herod begins a grand rebuilding of the Second Temple."],
    ["Herodes reconstrói o Templo", "Herodes inicia uma grande reconstrução do Segundo Templo."], "John 2:20", c);

  /* ---------------------------------------------------------------- */
  /* Jesus & the Apostles                                              */
  /* ---------------------------------------------------------------- */
  var J = "jesus";
  add(J, -4, 1, ["Birth of Jesus", "Jesus is born in Bethlehem, shortly before Herod's death."],
    ["Nascimento de Jesus", "Jesus nasce em Belém, pouco antes da morte de Herodes."], "Matt 2; Luke 2; Mic 5:2; DA", c);
  add(J, 8, 3, ["Jesus at the Temple aged 12", "Jesus amazes the teachers with His questions and answers."],
    ["Jesus no Templo aos 12 anos", "Jesus maravilha os mestres com as Suas perguntas e respostas."], "Luke 2:41–52", c);
  add(J, 27, 1, ["Baptism of Jesus", "In the autumn of AD 27 Jesus is anointed by the Spirit at the Jordan: 'unto Messiah the Prince', 483 years after 457 BC."],
    ["Batismo de Jesus", "No outono de 27 d.C. Jesus é ungido pelo Espírito no Jordão: «até ao Messias, o Príncipe», 483 anos depois de 457 a.C."], "Matt 3:13–17; Luke 3:21–23; Dan 9:25; DA", {});
  add(J, 27, 2, ["Ministry of Jesus", "About three and a half years of teaching, healing and preaching the kingdom."],
    ["Ministério de Jesus", "Cerca de três anos e meio de ensino, curas e pregação do reino."], "Mark 1:14–15", span(31, {}));
  add(J, 28, 3, ["First cleansing of the Temple", "At His first Passover Jesus drives the traders from the temple."],
    ["Primeira purificação do Templo", "Na Sua primeira Páscoa Jesus expulsa os vendilhões do templo."], "John 2:13–22", {});
  add(J, 30, 3, ["Feeding the five thousand", "Near Passover Jesus feeds a multitude with five loaves and two fish."],
    ["Multiplicação dos pães", "Perto da Páscoa Jesus alimenta uma multidão com cinco pães e dois peixes."], "John 6:1–14", c);
  add(J, 31, 1, ["Crucifixion and resurrection", "At Passover in spring AD 31, in the middle of the 70th week, Christ dies for sin and rises the third day."],
    ["Crucifixão e ressurreição", "Na Páscoa da primavera de 31 d.C., a meio da 70.ª semana, Cristo morre pelo pecado e ressuscita ao terceiro dia."], "Matt 27–28; Dan 9:27; DA", {});
  add(J, 31, 2, ["Pentecost", "Fifty days after the resurrection the Holy Spirit is poured out; 3,000 are baptized."],
    ["Pentecostes", "Cinquenta dias depois da ressurreição o Espírito Santo é derramado; 3000 são batizados."], "Acts 2; AA", {});
  add(J, 34, 1, ["Stephen is stoned", "The first Christian martyr dies; the 70 weeks end and the gospel goes to the Gentiles."],
    ["Estêvão é apedrejado", "Morre o primeiro mártir cristão; terminam as 70 semanas e o evangelho vai aos gentios."], "Acts 7–8; Dan 9:24; AA", {});
  add(J, 34, 2, ["Conversion of Paul", "Saul meets the risen Jesus on the Damascus road."],
    ["Conversão de Paulo", "Saulo encontra Jesus ressuscitado no caminho de Damasco."], "Acts 9", c);
  add(J, 45, 3, ["Paul's first journey", "Paul and Barnabas take the gospel to Cyprus and Galatia."],
    ["Primeira viagem de Paulo", "Paulo e Barnabé levam o evangelho a Chipre e à Galácia."], "Acts 13–14", span(47, c));
  add(J, 49, 2, ["Council of Jerusalem", "The apostles decide that Gentile believers need not be circumcised."],
    ["Concílio de Jerusalém", "Os apóstolos decidem que os crentes gentios não precisam de ser circuncidados."], "Acts 15", c);
  add(J, 49, 3, ["Paul's second journey", "The gospel reaches Europe: Philippi, Thessalonica, Athens and Corinth."],
    ["Segunda viagem de Paulo", "O evangelho chega à Europa: Filipos, Tessalónica, Atenas e Corinto."], "Acts 15:36–18:22", span(52, c));
  add(J, 53, 3, ["Paul's third journey", "Paul works three years in Ephesus and writes Romans and Corinthians."],
    ["Terceira viagem de Paulo", "Paulo trabalha três anos em Éfeso e escreve Romanos e Coríntios."], "Acts 18:23–21:17", span(58, c));
  add(J, 60, 3, ["Paul a prisoner in Rome", "Two years under house arrest, preaching freely."],
    ["Paulo prisioneiro em Roma", "Dois anos em prisão domiciliária, pregando livremente."], "Acts 28:16–31", span(62, c));
  add(J, 64, 2, ["Nero's persecution", "After the great fire of Rome, Nero blames and persecutes the Christians."],
    ["Perseguição de Nero", "Depois do grande incêndio de Roma, Nero culpa e persegue os cristãos."], "AA", { m: 7, d: 19 });
  add(J, 67, 3, ["Martyrdom of Paul", "Paul is executed in Rome; tradition places Peter's death in the same period."],
    ["Martírio de Paulo", "Paulo é executado em Roma; a tradição situa a morte de Pedro no mesmo período."], "2 Tim 4:6–8; AA", c);
  add(J, 70, 1, ["Jerusalem destroyed", "Roman armies under Titus destroy Jerusalem and the Temple, as Jesus foretold. Christians had fled to Pella."],
    ["Jerusalém destruída", "Os exércitos romanos de Tito destroem Jerusalém e o Templo, como Jesus predisse. Os cristãos tinham fugido para Pela."], "Matt 24:1–2, 15–20; Luke 21:20–24; GC", { m: 8 });
  add(J, 95, 2, ["Revelation given to John", "Exiled on Patmos, John receives the visions of the book of Revelation."],
    ["Apocalipse dado a João", "Exilado em Patmos, João recebe as visões do livro do Apocalipse."], "Rev 1:9–11; AA", c);
  add(J, 100, 3, ["Death of John", "The last of the twelve apostles dies, by tradition in Ephesus."],
    ["Morte de João", "Morre o último dos doze apóstolos, segundo a tradição em Éfeso."], "", c);

  /* ---------------------------------------------------------------- */
  /* Catholic Church                                                   */
  /* ---------------------------------------------------------------- */
  var C = "catholic";
  add(C, 313, 2, ["Edict of Milan", "Constantine and Licinius grant toleration to Christians; persecution ends and the church begins to join with the state."],
    ["Édito de Milão", "Constantino e Licínio concedem tolerância aos cristãos; acaba a perseguição e a igreja começa a unir-se ao Estado."], "GC", {});
  add(C, 321, 1, ["Constantine's Sunday law", "The first civil law requiring rest on 'the venerable day of the sun'."],
    ["Lei dominical de Constantino", "A primeira lei civil que impõe o descanso no «venerável dia do sol»."], "GC", { m: 3, d: 7 });
  add(C, 325, 2, ["Council of Nicaea", "The first ecumenical council affirms Christ's full divinity and sets the reckoning of Easter."],
    ["Concílio de Niceia", "O primeiro concílio ecuménico afirma a plena divindade de Cristo e fixa o cálculo da Páscoa."], "", { m: 6 });
  add(C, 364, 2, ["Council of Laodicea", "Canon 29 forbids Christians to rest on the Sabbath and commands them to honour Sunday."],
    ["Concílio de Laodiceia", "O cânone 29 proíbe os cristãos de descansar ao sábado e manda-os honrar o domingo."], "Dan 7:25", c);
  add(C, 380, 3, ["Christianity made state religion", "The Edict of Thessalonica makes Nicene Christianity the religion of the empire."],
    ["Cristianismo, religião do Estado", "O Édito de Tessalónica faz do cristianismo niceno a religião do império."], "", { m: 2, d: 27 });
  add(C, 405, 3, ["Jerome's Vulgate", "Jerome completes the Latin Bible that will dominate the western church for a thousand years."],
    ["A Vulgata de Jerónimo", "Jerónimo conclui a Bíblia latina que dominará a igreja ocidental durante mil anos."], "", c);
  add(C, 440, 3, ["Pope Leo I", "Leo the Great asserts the primacy of the bishop of Rome over the whole church."],
    ["Papa Leão I", "Leão Magno afirma o primado do bispo de Roma sobre toda a igreja."], "", span(461, {}));
  add(C, 476, 2, ["Fall of the Western Roman Empire", "The last western emperor is deposed; Rome divides into the kingdoms pictured by the ten horns."],
    ["Queda do Império Romano do Ocidente", "O último imperador do Ocidente é deposto; Roma divide-se nos reinos representados pelos dez chifres."], "Dan 7:7–8, 24", { m: 9, d: 4 });
  add(C, 533, 3, ["Justinian's decree", "Emperor Justinian recognizes the bishop of Rome as head of all the churches."],
    ["Decreto de Justiniano", "O imperador Justiniano reconhece o bispo de Roma como cabeça de todas as igrejas."], "GC", { m: 3 });
  add(C, 538, 1, ["Papal supremacy established", "The Ostrogoths abandon the siege of Rome; the papacy is free to exercise its power. The 1260 years begin."],
    ["Supremacia papal estabelecida", "Os ostrogodos abandonam o cerco de Roma; o papado fica livre para exercer o seu poder. Começam os 1260 anos."], "Dan 7:25; Rev 13:5; GC", { m: 3 });
  add(C, 590, 3, ["Gregory the Great", "Gregory I becomes pope and strengthens papal authority in the West."],
    ["Gregório Magno", "Gregório I torna-se papa e reforça a autoridade papal no Ocidente."], "", {});
  add(C, 800, 2, ["Charlemagne crowned", "Pope Leo III crowns Charlemagne emperor on Christmas Day."],
    ["Coroação de Carlos Magno", "O papa Leão III coroa Carlos Magno imperador no dia de Natal."], "", { m: 12, d: 25 });
  add(C, 1054, 2, ["East–West Schism", "Rome and Constantinople excommunicate each other: Catholic and Orthodox divide."],
    ["Cisma do Oriente", "Roma e Constantinopla excomungam-se mutuamente: católicos e ortodoxos separam-se."], "", { m: 7, d: 16 });
  add(C, 1077, 3, ["Canossa", "Emperor Henry IV waits in the snow to be pardoned by Pope Gregory VII."],
    ["Canossa", "O imperador Henrique IV espera na neve pelo perdão do papa Gregório VII."], "GC", { m: 1 });
  add(C, 1095, 2, ["The Crusades", "Called by Urban II at Clermont, a series of holy wars to the East."],
    ["As Cruzadas", "Convocadas por Urbano II em Clermont, uma série de guerras santas no Oriente."], "", span(1291, { m: 11 }));
  add(C, 1215, 3, ["Fourth Lateran Council", "Defines transubstantiation and requires yearly confession."],
    ["IV Concílio de Latrão", "Define a transubstanciação e torna obrigatória a confissão anual."], "", { m: 11 });
  add(C, 1229, 3, ["Bible restricted (Toulouse)", "The Council of Toulouse forbids lay people to own books of Scripture."],
    ["Bíblia proibida (Toulouse)", "O Concílio de Toulouse proíbe os leigos de possuir livros das Escrituras."], "GC", {});
  add(C, 1231, 2, ["The Inquisition", "Pope Gregory IX establishes the papal Inquisition against heresy."],
    ["A Inquisição", "O papa Gregório IX institui a Inquisição papal contra a heresia."], "Rev 13:7; GC", {});
  add(C, 1302, 3, ["Unam Sanctam", "Boniface VIII declares submission to the pope necessary for salvation."],
    ["Unam Sanctam", "Bonifácio VIII declara que a submissão ao papa é necessária para a salvação."], "", { m: 11, d: 18 });
  add(C, 1309, 3, ["Avignon papacy", "The popes reside in Avignon, France."],
    ["Papado de Avinhão", "Os papas residem em Avinhão, em França."], "", span(1377, {}));
  add(C, 1378, 3, ["Western Schism", "Two, then three, rival popes claim the throne."],
    ["Grande Cisma do Ocidente", "Dois e depois três papas rivais disputam o trono."], "GC", span(1417, {}));
  add(C, 1478, 3, ["Spanish Inquisition", "Established under Ferdinand and Isabella."],
    ["Inquisição Espanhola", "Instituída sob Fernando e Isabel."], "", {});
  add(C, 1540, 2, ["The Jesuits", "Pope Paul III approves Ignatius of Loyola's Society of Jesus, the spearhead of the Counter-Reformation."],
    ["Os Jesuítas", "O papa Paulo III aprova a Companhia de Jesus de Inácio de Loyola, ponta de lança da Contrarreforma."], "GC", { m: 9, d: 27 });
  add(C, 1545, 2, ["Council of Trent", "Rome's answer to the Reformation: tradition placed alongside Scripture, Reformation teachings condemned."],
    ["Concílio de Trento", "A resposta de Roma à Reforma: a tradição posta ao lado das Escrituras, as doutrinas da Reforma condenadas."], "", span(1563, {}));
  add(C, 1798, 1, ["The pope taken captive", "French troops under General Berthier enter Rome; Pius VI is deposed and dies in exile. The 1260 years end: the 'deadly wound'."],
    ["O papa feito prisioneiro", "Tropas francesas do general Berthier entram em Roma; Pio VI é deposto e morre no exílio. Terminam os 1260 anos: a «ferida mortal»."], "Rev 13:3, 10; GC", { m: 2, d: 10 });
  add(C, 1854, 3, ["Immaculate Conception", "Pius IX defines the dogma of Mary's Immaculate Conception."],
    ["Imaculada Conceição", "Pio IX define o dogma da Imaculada Conceição de Maria."], "", { m: 12, d: 8 });
  add(C, 1870, 2, ["Papal infallibility", "The First Vatican Council declares the pope infallible when defining doctrine ex cathedra."],
    ["Infalibilidade papal", "O Concílio Vaticano I declara o papa infalível quando define doutrina ex cathedra."], "", { m: 7, d: 18 });
  add(C, 1929, 2, ["Lateran Treaty", "Mussolini and the Vatican create Vatican City; Adventists see the deadly wound beginning to heal."],
    ["Tratado de Latrão", "Mussolini e o Vaticano criam o Estado da Cidade do Vaticano; os adventistas veem a ferida mortal começar a sarar."], "Rev 13:3", { m: 2, d: 11 });
  add(C, 1962, 2, ["Second Vatican Council", "Mass in local languages and a new ecumenical outreach to other churches."],
    ["Concílio Vaticano II", "Missa nas línguas locais e uma nova abertura ecuménica às outras igrejas."], "", span(1965, { m: 10, d: 11 }));
  add(C, 1978, 3, ["John Paul II", "Karol Wojtyła becomes pope; his long reign raises the papacy's world profile."],
    ["João Paulo II", "Karol Wojtyła torna-se papa; o seu longo pontificado eleva o perfil mundial do papado."], "", { m: 10, d: 16 });
  add(C, 1998, 2, ["Dies Domini", "John Paul II's apostolic letter on keeping Sunday holy, calling for civil laws that protect it."],
    ["Dies Domini", "Carta apostólica de João Paulo II sobre a santificação do domingo, pedindo leis civis que o protejam."], "", { m: 5, d: 31 });
  add(C, 2005, 3, ["Benedict XVI", "Joseph Ratzinger is elected pope."],
    ["Bento XVI", "Joseph Ratzinger é eleito papa."], "", { m: 4, d: 19 });
  add(C, 2013, 2, ["Pope Francis", "Jorge Mario Bergoglio becomes the first Jesuit and first Latin American pope."],
    ["Papa Francisco", "Jorge Mario Bergoglio torna-se o primeiro papa jesuíta e latino-americano."], "", { m: 3, d: 13 });
  add(C, 2015, 3, ["Laudato si'", "Encyclical on care for creation, which also commends Sunday rest."],
    ["Laudato si'", "Encíclica sobre o cuidado da criação, que também recomenda o descanso dominical."], "", { m: 5, d: 24 });
  add(C, 2025, 2, ["Pope Leo XIV", "After Francis dies (21 April), Robert Francis Prevost is elected, the first pope from the United States."],
    ["Papa Leão XIV", "Depois da morte de Francisco (21 de abril), é eleito Robert Francis Prevost, o primeiro papa dos Estados Unidos."], "", { m: 5, d: 8 });

  /* ---------------------------------------------------------------- */
  /* Protestants                                                       */
  /* ---------------------------------------------------------------- */
  var T = "protestant";
  add(T, 1173, 2, ["Peter Waldo and the Waldenses", "Waldo has Scripture translated and sends out preachers; the Waldenses keep the Bible alive in the Alps."],
    ["Pedro Valdo e os Valdenses", "Valdo manda traduzir as Escrituras e envia pregadores; os valdenses mantêm viva a Bíblia nos Alpes."], "Rev 12:6; GC", c);
  add(T, 1382, 2, ["Wycliffe's English Bible", "John Wycliffe, 'the morning star of the Reformation', gives England the Bible in its own tongue."],
    ["A Bíblia inglesa de Wycliffe", "João Wycliffe, «a estrela da manhã da Reforma», dá à Inglaterra a Bíblia na sua língua."], "GC", c);
  add(T, 1415, 2, ["Jan Hus burned", "The Bohemian reformer is burned at the Council of Constance despite a promise of safe conduct."],
    ["Jan Hus queimado", "O reformador boémio é queimado no Concílio de Constança apesar da promessa de salvo-conduto."], "GC", { m: 7, d: 6 });
  add(T, 1455, 2, ["Gutenberg Bible", "The first major book printed with movable type; printing will spread the Reformation."],
    ["Bíblia de Gutenberg", "O primeiro grande livro impresso com tipos móveis; a imprensa espalhará a Reforma."], "", c);
  add(T, 1517, 1, ["Luther's 95 Theses", "Martin Luther posts his theses against indulgences in Wittenberg: the Reformation begins."],
    ["As 95 Teses de Lutero", "Martinho Lutero afixa as suas teses contra as indulgências em Wittenberg: começa a Reforma."], "Rom 1:17; GC", { m: 10, d: 31 });
  add(T, 1519, 3, ["Zwingli in Zurich", "Ulrich Zwingli begins preaching through the Gospel of Matthew."],
    ["Zuínglio em Zurique", "Ulrico Zuínglio começa a pregar o Evangelho de Mateus."], "GC", { m: 1, d: 1 });
  add(T, 1521, 2, ["Luther at the Diet of Worms", "Before the emperor, Luther refuses to recant unless convinced by Scripture."],
    ["Lutero na Dieta de Worms", "Perante o imperador, Lutero recusa retratar-se a menos que seja convencido pelas Escrituras."], "GC", { m: 4, d: 18 });
  add(T, 1522, 3, ["Luther's German New Testament", "Translated at the Wartburg, it puts the gospel in the hands of ordinary Germans."],
    ["Novo Testamento alemão de Lutero", "Traduzido em Wartburg, põe o evangelho nas mãos do povo alemão."], "GC", { m: 9 });
  add(T, 1525, 3, ["The Anabaptists", "The first believers' baptisms take place in Zurich."],
    ["Os Anabatistas", "Realizam-se em Zurique os primeiros batismos de crentes."], "", { m: 1, d: 21 });
  add(T, 1529, 2, ["Protest at Speyer", "The evangelical princes protest against the imperial decree: the origin of the name 'Protestant'."],
    ["Protesto de Espira", "Os príncipes evangélicos protestam contra o decreto imperial: a origem do nome «protestante»."], "GC", { m: 4, d: 19 });
  add(T, 1530, 2, ["Augsburg Confession", "The Lutheran princes present their confession of faith to Charles V."],
    ["Confissão de Augsburgo", "Os príncipes luteranos apresentam a sua confissão de fé a Carlos V."], "GC", { m: 6, d: 25 });
  add(T, 1534, 3, ["Church of England", "The Act of Supremacy breaks the English church from Rome."],
    ["Igreja de Inglaterra", "O Ato de Supremacia separa a igreja inglesa de Roma."], "", { m: 11 });
  add(T, 1536, 3, ["Calvin's Institutes", "John Calvin publishes the Institutes of the Christian Religion."],
    ["As Institutas de Calvino", "João Calvino publica as Institutas da Religião Cristã."], "", { m: 3 });
  add(T, 1536, 2, ["Tyndale martyred", "William Tyndale, translator of the English Bible, is executed: 'Lord, open the King of England's eyes.'"],
    ["Tyndale martirizado", "William Tyndale, tradutor da Bíblia inglesa, é executado: «Senhor, abre os olhos do rei de Inglaterra.»"], "GC", { m: 10, d: 6 });
  add(T, 1559, 3, ["John Knox in Scotland", "Knox returns from Geneva to lead the Scottish Reformation."],
    ["João Knox na Escócia", "Knox regressa de Genebra para dirigir a Reforma escocesa."], "GC", {});
  add(T, 1572, 2, ["St Bartholomew's Day Massacre", "Thousands of French Huguenots are killed in Paris and across France."],
    ["Massacre da Noite de São Bartolomeu", "Milhares de huguenotes franceses são mortos em Paris e em toda a França."], "GC", { m: 8, d: 24 });
  add(T, 1598, 3, ["Edict of Nantes", "Henry IV grants the Huguenots freedom of worship."],
    ["Édito de Nantes", "Henrique IV concede liberdade de culto aos huguenotes."], "", { m: 4, d: 13 });
  add(T, 1611, 2, ["King James Bible", "The Authorized Version is published in England."],
    ["Bíblia King James", "A Versão Autorizada é publicada em Inglaterra."], "", {});
  add(T, 1620, 2, ["The Pilgrim Fathers", "Seeking freedom of conscience, the Pilgrims reach America on the Mayflower."],
    ["Os Peregrinos", "Procurando liberdade de consciência, os Peregrinos chegam à América no Mayflower."], "Rev 13:11; GC", { m: 11 });
  add(T, 1671, 3, ["Seventh Day Baptists in America", "The first Sabbath-keeping Baptist church in America is formed at Newport, Rhode Island."],
    ["Batistas do Sétimo Dia na América", "Forma-se em Newport, Rhode Island, a primeira igreja batista guardadora do sábado na América."], "", { m: 12 });
  add(T, 1730, 3, ["First Great Awakening", "Revival in Britain and America under Jonathan Edwards and George Whitefield."],
    ["Primeiro Grande Despertar", "Reavivamento na Grã-Bretanha e na América com Jonathan Edwards e George Whitefield."], "", span(1755, c));
  add(T, 1738, 2, ["John Wesley's conversion", "At Aldersgate Street Wesley feels his heart 'strangely warmed'; Methodism grows from his preaching."],
    ["Conversão de João Wesley", "Em Aldersgate Street Wesley sente o coração «estranhamente aquecido»; o metodismo nasce da sua pregação."], "GC", { m: 5, d: 24 });
  add(T, 1790, 3, ["Second Great Awakening", "Revivals sweep America, preparing the ground for the Advent movement."],
    ["Segundo Grande Despertar", "Reavivamentos varrem a América, preparando o terreno para o movimento do Advento."], "", span(1840, c));
  add(T, 1793, 3, ["William Carey sails for India", "The start of the modern missionary movement."],
    ["William Carey parte para a Índia", "O início do movimento missionário moderno."], "", {});
  add(T, 1804, 2, ["British and Foreign Bible Society", "Founded to spread the Bible worldwide, followed by many other Bible societies."],
    ["Sociedade Bíblica Britânica e Estrangeira", "Fundada para difundir a Bíblia no mundo inteiro, seguida de muitas outras sociedades bíblicas."], "GC", { m: 3, d: 7 });
  add(T, 1816, 3, ["American Bible Society", "Founded in New York."],
    ["Sociedade Bíblica Americana", "Fundada em Nova Iorque."], "", { m: 5, d: 11 });

  /* ---------------------------------------------------------------- */
  /* Seventh-day Adventists                                            */
  /* ---------------------------------------------------------------- */
  var S = "sda";
  add(S, 1818, 3, ["Miller's conclusion", "After two years of Bible study, William Miller concludes from Daniel 8:14 that Christ will come about 1843."],
    ["A conclusão de Miller", "Depois de dois anos de estudo da Bíblia, Guilherme Miller conclui de Daniel 8:14 que Cristo virá por volta de 1843."], "Dan 8:14; GC", {});
  add(S, 1831, 1, ["William Miller begins preaching", "Miller gives his first public lecture on the second coming at Dresden, New York."],
    ["Guilherme Miller começa a pregar", "Miller faz a sua primeira palestra pública sobre a segunda vinda em Dresden, Nova Iorque."], "GC; SDAE", { m: 8 });
  add(S, 1840, 3, ["Signs of the Times", "Joshua V. Himes launches the first Millerite paper in Boston."],
    ["Signs of the Times", "Joshua V. Himes lança em Boston o primeiro jornal milerita."], "SDAE", { m: 3 });
  add(S, 1844, 3, ["Sabbath at Washington, NH", "Through Rachel Oakes, a Seventh Day Baptist, Adventists in Washington, New Hampshire, begin keeping the Sabbath."],
    ["O sábado em Washington, NH", "Através de Rachel Oakes, batista do sétimo dia, adventistas de Washington, New Hampshire, começam a guardar o sábado."], "SDAE", c);
  add(S, 1844, 3, ["The seventh-month message", "At the Exeter camp meeting Samuel Snow presents 22 October 1844 as the end of the 2300 days."],
    ["A mensagem do sétimo mês", "No acampamento de Exeter, Samuel Snow apresenta 22 de outubro de 1844 como o fim das 2300 tardes e manhãs."], "Matt 25:6; GC", { m: 8 });
  add(S, 1844, 1, ["The Great Disappointment", "22 October 1844: the end of the 2300 days. Christ does not return; the believers later understand that He began His final ministry in the Most Holy Place of the heavenly sanctuary."],
    ["O Grande Desapontamento", "22 de outubro de 1844: fim das 2300 tardes e manhãs. Cristo não volta; os crentes compreendem depois que Ele iniciou o Seu ministério final no Lugar Santíssimo do santuário celestial."], "Dan 8:14; Rev 10:9–11; Heb 8:1–2; GC", { m: 10, d: 22 });
  add(S, 1844, 2, ["Hiram Edson's insight", "Crossing a cornfield, Edson realizes Christ entered the Most Holy Place rather than coming to earth."],
    ["A compreensão de Hiram Edson", "Ao atravessar um milharal, Edson compreende que Cristo entrou no Lugar Santíssimo em vez de vir à terra."], "Heb 8:1–2; 9:24; SDAE", { m: 10, d: 23 });
  add(S, 1844, 1, ["Ellen Harmon's first vision", "In Portland, Maine, 17-year-old Ellen Harmon sees the Advent people travelling a path to the city of God."],
    ["Primeira visão de Ellen Harmon", "Em Portland, Maine, Ellen Harmon, de 17 anos, vê o povo do Advento a percorrer um caminho até à cidade de Deus."], "Joel 2:28; Rev 12:17; 19:10; LS", { m: 12 });
  add(S, 1846, 2, ["Bates's Sabbath tract", "Joseph Bates publishes 'The Seventh Day Sabbath, a Perpetual Sign'; James and Ellen White accept the Sabbath."],
    ["O folheto de Bates sobre o sábado", "Joseph Bates publica «O Sábado do Sétimo Dia, um Sinal Perpétuo»; Tiago e Ellen White aceitam o sábado."], "Exod 31:13–17; SDAE", { m: 8 });
  add(S, 1846, 2, ["James and Ellen White marry", "Their partnership will shape the publishing, organisation and mission of the church."],
    ["Casamento de Tiago e Ellen White", "A sua parceria moldará as publicações, a organização e a missão da igreja."], "LS", { m: 8, d: 30 });
  add(S, 1848, 2, ["Sabbath conferences", "Bible conferences unite the scattered believers around the Sabbath, the sanctuary and the three angels' messages."],
    ["Conferências sabáticas", "Conferências bíblicas unem os crentes dispersos em torno do sábado, do santuário e das mensagens dos três anjos."], "Rev 14:6–12; SDAE", {});
  add(S, 1849, 3, ["Present Truth", "James White prints the first Sabbatarian Adventist paper."],
    ["Present Truth", "Tiago White imprime o primeiro jornal adventista sabatista."], "SDAE", { m: 7 });
  add(S, 1850, 2, ["The Review and Herald", "The church paper (today the Adventist Review) begins in Paris, Maine."],
    ["A Review and Herald", "Começa em Paris, Maine, o jornal da igreja (hoje Adventist Review)."], "SDAE", { m: 11 });
  add(S, 1855, 3, ["Move to Battle Creek", "Battle Creek, Michigan, becomes the movement's centre for half a century."],
    ["Mudança para Battle Creek", "Battle Creek, Michigan, torna-se o centro do movimento durante meio século."], "SDAE", {});
  add(S, 1858, 2, ["The Great Controversy vision", "At Lovett's Grove, Ohio, Ellen White is shown the conflict between Christ and Satan through history."],
    ["A visão do Grande Conflito", "Em Lovett's Grove, Ohio, é mostrado a Ellen White o conflito entre Cristo e Satanás ao longo da história."], "Rev 12; LS", { m: 3, d: 14 });
  add(S, 1860, 2, ["The name 'Seventh-day Adventist'", "Chosen at Battle Creek to express the Sabbath and the soon return of Christ."],
    ["O nome «Adventista do Sétimo Dia»", "Escolhido em Battle Creek para expressar o sábado e a breve volta de Cristo."], "SDAE", { m: 10, d: 1 });
  add(S, 1863, 1, ["General Conference organised", "The church is formally organised at Battle Creek with about 3,500 members; John Byington is the first president."],
    ["Organização da Associação Geral", "A igreja é formalmente organizada em Battle Creek com cerca de 3500 membros; John Byington é o primeiro presidente."], "SDAE", { m: 5, d: 21 });
  add(S, 1863, 2, ["Health reform vision", "At Otsego, Michigan, Ellen White receives counsel on diet, health and temperance."],
    ["Visão sobre a reforma de saúde", "Em Otsego, Michigan, Ellen White recebe conselhos sobre alimentação, saúde e temperança."], "1 Cor 6:19–20; 3 John 2", { m: 6, d: 6 });
  add(S, 1866, 3, ["Western Health Reform Institute", "The first Adventist medical institution opens in Battle Creek."],
    ["Western Health Reform Institute", "Abre em Battle Creek a primeira instituição médica adventista."], "SDAE", { m: 9, d: 5 });
  add(S, 1874, 3, ["Battle Creek College", "The first Adventist college opens."],
    ["Colégio de Battle Creek", "Abre o primeiro colégio adventista."], "SDAE", {});
  add(S, 1874, 2, ["J. N. Andrews sails for Europe", "The first official overseas missionary of the church."],
    ["J. N. Andrews parte para a Europa", "O primeiro missionário oficial da igreja além-mar."], "Matt 24:14; SDAE", { m: 9 });
  add(S, 1881, 3, ["Death of James White", "The pioneer publisher and three-time General Conference president dies."],
    ["Morte de Tiago White", "Morre o pioneiro das publicações e três vezes presidente da Associação Geral."], "LS", { m: 8, d: 6 });
  add(S, 1888, 1, ["Minneapolis 1888", "E. J. Waggoner and A. T. Jones present righteousness by faith at the General Conference session."],
    ["Minneapolis 1888", "E. J. Waggoner e A. T. Jones apresentam a justificação pela fé na sessão da Associação Geral."], "Rom 3:21–26; Rev 14:12", { m: 10 });
  add(S, 1891, 3, ["Ellen White in Australia", "Nine years of work that help found Avondale College and the church in the South Pacific."],
    ["Ellen White na Austrália", "Nove anos de trabalho que ajudam a fundar o Colégio de Avondale e a igreja no Pacífico Sul."], "LS", span(1900, {}));
  add(S, 1901, 2, ["Church reorganisation", "Union conferences and departments are created to serve a growing world church."],
    ["Reorganização da igreja", "São criadas uniões e departamentos para servir uma igreja mundial em crescimento."], "SDAE", { m: 4 });
  add(S, 1902, 3, ["The Battle Creek fires", "The Sanitarium (February) and the Review and Herald office (December) burn down."],
    ["Os incêndios de Battle Creek", "O Sanatório (fevereiro) e a editora Review and Herald (dezembro) ardem."], "SDAE", { m: 2, d: 18 });
  add(S, 1903, 2, ["Headquarters move to Washington", "The General Conference moves to Takoma Park, Washington, D.C."],
    ["Sede muda para Washington", "A Associação Geral muda-se para Takoma Park, Washington, D.C."], "SDAE", {});
  add(S, 1905, 3, ["Loma Linda", "The Loma Linda property in California is bought; it grows into a medical school and university."],
    ["Loma Linda", "É comprada a propriedade de Loma Linda, na Califórnia; tornar-se-á uma escola médica e universidade."], "SDAE", {});
  add(S, 1915, 1, ["Death of Ellen G. White", "Ellen White dies at Elmshaven, California, after 70 years of prophetic ministry."],
    ["Morte de Ellen G. White", "Ellen White morre em Elmshaven, Califórnia, depois de 70 anos de ministério profético."], "LS", { m: 7, d: 16 });
  add(S, 1953, 3, ["SDA Bible Commentary", "The seven-volume commentary is published; its dates are used on this timeline."],
    ["Comentário Bíblico ASD", "É publicado o comentário em sete volumes; as suas datas são usadas nesta linha do tempo."], "SDABC", span(1957, {}));
  add(S, 1980, 2, ["27 Fundamental Beliefs", "The General Conference session in Dallas votes the statement of 27 Fundamental Beliefs."],
    ["27 Crenças Fundamentais", "A sessão da Associação Geral em Dallas vota a declaração das 27 Crenças Fundamentais."], "", { m: 4 });
  add(S, 2005, 2, ["28th belief: Growing in Christ", "The St. Louis session adds a belief on Christ's victory over evil powers."],
    ["28.ª crença: Crescer em Cristo", "A sessão de St. Louis acrescenta uma crença sobre a vitória de Cristo sobre os poderes do mal."], "Col 2:15", { m: 7 });
  add(S, 2010, 3, ["Ted N. C. Wilson elected", "Elected General Conference president at the Atlanta session."],
    ["Eleito Ted N. C. Wilson", "Eleito presidente da Associação Geral na sessão de Atlanta."], "", { m: 6 });
  add(S, 2025, 3, ["Erton Köhler elected", "Elected General Conference president at the St. Louis session."],
    ["Eleito Erton Köhler", "Eleito presidente da Associação Geral na sessão de St. Louis."], "", { m: 7 });

  /* ---------------------------------------------------------------- */
  /* Prophetic periods & signs                                         */
  /* ---------------------------------------------------------------- */
  var X = "prophecy";
  add(X, -457, 1, ["2300 days (years)", "From the decree of 457 BC to 22 October 1844, when the cleansing of the heavenly sanctuary begins."],
    ["2300 tardes e manhãs (anos)", "Do decreto de 457 a.C. até 22 de outubro de 1844, quando começa a purificação do santuário celestial."], "Dan 8:14; Num 14:34; Ezek 4:6; GC", span(1844, {}));
  add(X, -457, 1, ["70 weeks (490 years)", "Cut off from the 2300 days: 483 years to the Messiah's anointing (AD 27), His death in the middle of the last week (AD 31), ending in AD 34."],
    ["70 semanas (490 anos)", "Separadas das 2300 tardes e manhãs: 483 anos até à unção do Messias (27 d.C.), a Sua morte a meio da última semana (31 d.C.), terminando em 34 d.C."], "Dan 9:24–27; GC", span(34, {}));
  add(X, 508, 3, ["1290 days", "Counted by Adventist interpreters from 508, when the Frankish king Clovis allied with the papacy, to 1798."],
    ["1290 dias", "Contados pelos intérpretes adventistas a partir de 508, quando o rei franco Clóvis se aliou ao papado, até 1798."], "Dan 12:11", span(1798, {}));
  add(X, 508, 3, ["1335 days", "From 508 to 1843, the height of the Advent awakening: 'blessed is he that waiteth'."],
    ["1335 dias", "De 508 a 1843, o auge do despertar adventista: «bem-aventurado o que espera»."], "Dan 12:12", span(1843, {}));
  add(X, 538, 1, ["1260 days (years)", "'A time, times and the dividing of time' / 42 months: the period of papal supremacy, 538–1798. Then the 'time of the end' begins."],
    ["1260 dias (anos)", "«Um tempo, tempos e metade de um tempo» / 42 meses: o período da supremacia papal, 538–1798. Começa depois o «tempo do fim»."], "Dan 7:25; 12:4; Rev 12:6, 14; 13:5; GC", span(1798, {}));
  add(X, 1755, 2, ["Lisbon earthquake", "One of the most destructive earthquakes in history strikes Lisbon on All Saints' Day."],
    ["Terramoto de Lisboa", "Um dos sismos mais destruidores da história atinge Lisboa no Dia de Todos os Santos."], "Rev 6:12; GC", { m: 11, d: 1 });
  add(X, 1780, 2, ["The Dark Day", "An unexplained darkness covers New England; that night the moon appears as blood."],
    ["O Dia Escuro", "Uma escuridão inexplicada cobre a Nova Inglaterra; nessa noite a lua aparece como sangue."], "Rev 6:12; Matt 24:29; GC", { m: 5, d: 19 });
  add(X, 1793, 3, ["The two witnesses slain", "Revolutionary France abolishes religion; Adventists apply the three and a half years of Revelation 11 to 1793–1797."],
    ["As duas testemunhas mortas", "A França revolucionária suprime a religião; os adventistas aplicam os três anos e meio de Apocalipse 11 a 1793–1797."], "Rev 11:3–11; GC", span(1797, {}));
  add(X, 1833, 2, ["The falling of the stars", "The great Leonid meteor shower is seen across North America."],
    ["A queda das estrelas", "A grande chuva de meteoros Leónidas é vista em toda a América do Norte."], "Rev 6:13; Matt 24:29; GC", { m: 11, d: 13 });
  add(X, 1840, 3, ["Litch and the Ottoman Empire", "Josiah Litch predicted, from Revelation 9, that Ottoman power would fall on 11 August 1840."],
    ["Litch e o Império Otomano", "Josiah Litch previu, a partir de Apocalipse 9, que o poder otomano cairia a 11 de agosto de 1840."], "Rev 9:13–15; GC", { m: 8, d: 11 });

  window.TIMELINE = { categories: categories, eras: eras, events: events };
})();
