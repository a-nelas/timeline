(function () {
  "use strict";

  var STRINGS = {
    en: {
      title: "Timeline",
      intro: "Bible and church history from Creation to today, dated as Seventh-day Adventists read it. Drag sideways to travel through time; scroll or pinch to zoom.",
      introShort: "Bible and church history, Creation to today. Drag to travel; pinch to zoom.",
      search: "Search events",
      centerYear: "Year at the centre",
      about: "About the dates",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
      fitAll: "Show everything",
      close: "Close",
      showOnTimeline: "Show on timeline",
      reference: "Reference",
      noResults: "No events match.",
      results: "{n} matching",
      hint: "Scroll or pinch to zoom · drag to move · click an event for details",
      language: "Language",
      categories: "Categories",
      bc: "BC", ad: "AD", circa: "c.",
      months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      monthsShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      aboutHtml:
        "<h2>About the dates</h2>" +
        "<p>This timeline brings together the dates Seventh-day Adventists commonly use when reading Bible history and prophecy, alongside key dates of the Catholic and Protestant churches.</p>" +
        "<h3>How the dates were chosen</h3>" +
        "<ul>" +
        "<li><strong>Creation to Babel</strong> follows Archbishop James Ussher's reckoning from the Hebrew (Masoretic) genealogies: Creation in 4004 BC, the Flood in 2348 BC. These dates are approximate and marked “c.”.</li>" +
        "<li><strong>From Abraham onward</strong> the dates follow the <em>Seventh-day Adventist Bible Commentary</em>: the Exodus c. 1445 BC, Solomon's Temple 966 BC, the divided kingdom 931 BC. The Bible's genealogies and these later dates come from different reckonings, so the years between Babel and Abraham are only approximate.</li>" +
        "<li><strong>Prophetic dates</strong> use the year-for-a-day principle (Num 14:34; Ezek 4:6): 457 BC, AD 27, 31 and 34 for the 70 weeks; 538–1798 for the 1260 years; 457 BC – 22 October 1844 for the 2300 days.</li>" +
        "<li>Where scholars disagree, the description mentions the alternative.</li>" +
        "</ul>" +
        "<h3>Sources</h3>" +
        "<p>The Bible; Ellen G. White, <em>Patriarchs and Prophets</em>, <em>Prophets and Kings</em>, <em>The Desire of Ages</em>, <em>The Acts of the Apostles</em> and <em>The Great Controversy</em>; the <em>SDA Bible Commentary</em> and <em>SDA Encyclopedia</em>; and standard church histories. Descriptions are short summaries, not quotations.</p>" +
        "<h3>How to use it</h3>" +
        "<p>Scroll or pinch to zoom, drag to move, and click an event for details. Click a category at the bottom to jump to its period, or search to find an event. The address bar keeps your place, so you can share a link to any view.</p>" +
        "<h3>Black hole</h3>" +
        "<p>Visualisation by NASA's Goddard Space Flight Center / Jeremy Schnittman (Scientific Visualization Studio, 13326).</p>"
    },
    pt: {
      title: "Linha do Tempo",
      intro: "A história bíblica e da igreja, da Criação aos nossos dias, com as datas usadas pelos Adventistas do Sétimo Dia. Arraste para os lados para viajar no tempo; use a roda do rato ou o gesto de pinça para aproximar.",
      introShort: "História bíblica e da igreja, da Criação aos nossos dias. Arraste para viajar; use a pinça para aproximar.",
      search: "Pesquisar eventos",
      centerYear: "Ano no centro",
      about: "Sobre as datas",
      zoomIn: "Aproximar",
      zoomOut: "Afastar",
      fitAll: "Mostrar tudo",
      close: "Fechar",
      showOnTimeline: "Ver na linha do tempo",
      reference: "Referência",
      noResults: "Nenhum evento corresponde.",
      results: "{n} encontrados",
      hint: "Use a roda do rato ou o gesto de pinça para aproximar · arraste para mover · clique num evento",
      language: "Idioma",
      categories: "Categorias",
      bc: "a.C.", ad: "d.C.", circa: "c.",
      months: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
      monthsShort: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
      aboutHtml:
        "<h2>Sobre as datas</h2>" +
        "<p>Esta linha do tempo reúne as datas que os Adventistas do Sétimo Dia usam habitualmente ao ler a história e a profecia bíblicas, juntamente com datas importantes das igrejas católica e protestantes.</p>" +
        "<h3>Como as datas foram escolhidas</h3>" +
        "<ul>" +
        "<li><strong>Da Criação a Babel</strong> segue-se o cálculo do arcebispo James Ussher a partir das genealogias do texto hebraico (massorético): Criação em 4004 a.C., Dilúvio em 2348 a.C. São datas aproximadas, marcadas com «c.».</li>" +
        "<li><strong>De Abraão em diante</strong> as datas seguem o <em>Comentário Bíblico Adventista do Sétimo Dia</em>: Êxodo c. 1445 a.C., Templo de Salomão 966 a.C., divisão do reino 931 a.C. As genealogias bíblicas e estas datas vêm de cálculos diferentes, por isso os anos entre Babel e Abraão são apenas aproximados.</li>" +
        "<li><strong>As datas proféticas</strong> usam o princípio dia-ano (Nm 14:34; Ez 4:6): 457 a.C., 27, 31 e 34 d.C. para as 70 semanas; 538–1798 para os 1260 anos; 457 a.C. – 22 de outubro de 1844 para as 2300 tardes e manhãs.</li>" +
        "<li>Quando os estudiosos discordam, a descrição indica a alternativa.</li>" +
        "</ul>" +
        "<h3>Fontes</h3>" +
        "<p>A Bíblia; Ellen G. White, <em>Patriarcas e Profetas</em>, <em>Profetas e Reis</em>, <em>O Desejado de Todas as Nações</em>, <em>Atos dos Apóstolos</em> e <em>O Grande Conflito</em>; o <em>Comentário Bíblico ASD</em> e a <em>Enciclopédia ASD</em>; e histórias da igreja de referência. As descrições são resumos breves, não citações.</p>" +
        "<h3>Como usar</h3>" +
        "<p>Use a roda do rato ou o gesto de pinça para aproximar, arraste para mover e clique num evento para ver os detalhes. Clique numa categoria em baixo para ir ao seu período, ou use a pesquisa para encontrar um evento. A barra de endereço guarda a sua posição, por isso pode partilhar uma ligação para qualquer vista.</p>" +
        "<h3>Buraco negro</h3>" +
        "<p>Visualização do Goddard Space Flight Center da NASA / Jeremy Schnittman (Scientific Visualization Studio, 13326).</p>"
    }
  };

  // Bible book abbreviations (English → Portuguese) and book codes for each language.
  var BOOKS_PT = {
    "Gen": "Gn", "Exod": "Êx", "Lev": "Lv", "Num": "Nm", "Deut": "Dt", "Josh": "Js", "Judg": "Jz", "Ruth": "Rt",
    "1 Sam": "1Sm", "2 Sam": "2Sm", "1 Kgs": "1Rs", "2 Kgs": "2Rs", "1 Chr": "1Cr", "2 Chr": "2Cr",
    "Ezra": "Ed", "Neh": "Ne", "Esth": "Et", "Job": "Jó", "Ps": "Sl", "Prov": "Pv", "Isa": "Is", "Jer": "Jr",
    "Ezek": "Ez", "Dan": "Dn", "Hos": "Os", "Joel": "Jl", "Amos": "Am", "Jonah": "Jn", "Mic": "Mq",
    "Hag": "Ag", "Zech": "Zc", "Mal": "Ml", "Matt": "Mt", "Mark": "Mc", "Luke": "Lc", "John": "Jo",
    "Acts": "At", "Rom": "Rm", "1 Cor": "1Co", "2 Cor": "2Co", "Gal": "Gl", "Col": "Cl", "2 Tim": "2Tm",
    "Heb": "Hb", "2 Pet": "2Pe", "3 John": "3Jo", "Jude": "Jd", "Rev": "Ap", "1 Macc": "1Mc"
  };
  var CODES = {
    en: { PP: "Patriarchs and Prophets", PK: "Prophets and Kings", DA: "The Desire of Ages", AA: "The Acts of the Apostles",
          GC: "The Great Controversy", LS: "Life Sketches of Ellen G. White", SDAE: "SDA Encyclopedia", SDABC: "SDA Bible Commentary" },
    pt: { PP: "Patriarcas e Profetas", PK: "Profetas e Reis", DA: "O Desejado de Todas as Nações", AA: "Atos dos Apóstolos",
          GC: "O Grande Conflito", LS: "Vida e Ensinos", SDAE: "Enciclopédia ASD", SDABC: "Comentário Bíblico ASD" }
  };

  var bookKeys = Object.keys(BOOKS_PT).sort(function (a, b) { return b.length - a.length; });
  var bookRe = new RegExp("(^|[;,\\s])(" + bookKeys.map(function (k) { return k.replace(/ /g, "\\s"); }).join("|") + ")(?=\\s\\d)", "g");
  var codeRe = /(^|;\s*)(PP|PK|DA|AA|GC|LS|SDAE|SDABC)(?=$|;|\s)/g;

  function translateRef(ref, lang) {
    if (!ref) return "";
    var out = ref.replace(codeRe, function (_, pre, code) { return pre + CODES[lang][code]; });
    if (lang === "pt") {
      out = out.replace(bookRe, function (_, pre, book) { return pre + BOOKS_PT[book.replace(/\s/g, " ")]; });
    }
    return out;
  }

  function detectLang() {
    var saved = null;
    try { saved = localStorage.getItem("tl-lang"); } catch (e) { /* storage blocked */ }
    if (saved === "en" || saved === "pt") return saved;
    return (navigator.language || "en").toLowerCase().indexOf("pt") === 0 ? "pt" : "en";
  }

  window.I18N = {
    lang: detectLang(),
    t: function (key) { return STRINGS[this.lang][key]; },
    set: function (lang) {
      this.lang = lang;
      try { localStorage.setItem("tl-lang", lang); } catch (e) { /* storage blocked */ }
    },
    translateRef: translateRef,

    // Human-facing year: astronomical year (1 BC = 0) → "4004 BC" / "AD 31" / "1844".
    formatYear: function (astro, opts) {
      opts = opts || {};
      var s = STRINGS[this.lang];
      var y;
      if (astro <= 0) {
        y = (1 - astro) + " " + s.bc;
      } else if (astro < 1000 || opts.era) {
        y = this.lang === "en" ? s.ad + " " + astro : astro + " " + s.ad;
      } else {
        y = String(astro);
      }
      return y;
    },

    formatDate: function (ev, full) {
      var s = STRINGS[this.lang];
      var parts = [];
      var start = this.formatYear(ev.astro);
      if (ev.m) {
        var mn = full ? s.months[ev.m - 1] : s.monthsShort[ev.m - 1];
        if (this.lang === "pt") {
          start = (ev.d ? ev.d + " de " : "") + mn + " de " + start;
        } else {
          start = (ev.d ? ev.d + " " : "") + mn + " " + start;
        }
      }
      parts.push((ev.approx ? s.circa + " " : "") + start);
      if (ev.endAstro !== undefined) {
        parts.push(this.formatYear(ev.endAstro));
      }
      return parts.join(" – ");
    }
  };
})();
