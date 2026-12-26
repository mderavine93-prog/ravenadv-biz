/**
 * Raven Advance — Tiny Dependency-Free Browser & Node Knowledge Retriever
 * Matches spoken/typed visitor questions against library.json entries using:
 *   - Diacritic & punctuation normalization (English + Spanish)
 *   - Lightweight English/Spanish stemming & stopword removal
 *   - Domain synonym expansion
 *   - IDF-weighted token overlap + bigram phrase boost + Levenshtein fuzzy matching
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.RavenKnowledge = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DEFAULT_THRESHOLD = 0.24;
  var DEFAULT_FALLBACK_EN =
    "I'm not sure on that exact detail, so let me connect you with a funding specialist who can give you a straight answer — call (202) 517-8731, email sales@ravenadv.org, or start at app.omniphone.app/apply-now.";
  var DEFAULT_FALLBACK_ES =
    "No estoy seguro de ese detalle exacto, así que con gusto te conecto con un especialista de financiamiento — llama al (202) 517-8731, escribe a sales@ravenadv.org o aplica en app.omniphone.app/apply-now.";

  var STOPWORDS = new Set([
    "a","an","the","is","are","was","were","be","been","being","am","do","does","did",
    "to","of","in","on","at","for","from","by","with","about","as","into","like","through",
    "after","over","between","out","against","during","without","before","under","around",
    "and","or","but","if","then","so","than","too","very","just","can","could","will",
    "would","should","may","might","must","have","has","had","i","me","my","we","our",
    "you","your","it","its","they","them","their","this","that","these","those","there",
    "here","what","which","who","whom","when","where","why","how","all","any","both",
    "each","more","most","some","such","only","own","same","get","got","want","need",
    "el","la","los","las","un","una","unos","unas","de","del","en","por","para","con",
    "sin","sobre","entre","y","o","pero","si","que","como","cuando","donde","mi","mis",
    "tu","tus","su","sus","me","te","se","es","son","esta","estan","hay","al"
  ]);

  // Domain synonym groups (every term in a group maps to the canonical token)
  var SYNONYM_GROUPS = [
    ["mca", "merchant", "advance", "advances", "receivables", "adelanto"],
    ["loc", "creditline", "revolving", "lineofcredit"],
    ["cre", "realestate", "property", "building", "warehouse", "commercialproperty", "bienesraices"],
    ["adb", "averagedailybalance", "dailybalance", "cushion"],
    ["nsf", "overdraft", "overdrafts", "bounced", "insufficient"],
    ["sba", "7a", "504", "sba7a", "sba504"],
    ["truck", "trucks", "trucking", "semi", "rig", "fleet", "boxtruck", "freight", "camion", "camiones"],
    ["restaurant", "restaurants", "cafe", "bakery", "dining", "kitchen", "hospitality", "restaurante", "restaurantes"],
    ["contractor", "contractors", "construction", "builder", "remodel", "subcontractor", "construccion", "contratista"],
    ["medical", "dental", "clinic", "healthcare", "doctor", "dentist", "practice", "clinica", "medico"],
    ["invoice", "invoices", "factoring", "factor", "receivable", "net30", "net60", "factura", "facturas", "factoraje"],
    ["equipment", "machinery", "machine", "gear", "excavator", "forklift", "cnc", "equipo", "maquinaria"],
    ["scam", "legit", "legitimate", "real", "trust", "fraud", "estafa"],
    ["human", "person", "agent", "specialist", "advisor", "representative", "persona", "asesor", "especialista"],
    ["bot", "robot", "ai", "artificial", "inteligencia"],
    ["spanish", "espanol", "hablas"],
    ["optout", "unsubscribe", "stop", "cancelar"],
    ["payroll", "employees", "staff", "workers", "crew", "nomina"],
    ["consolidate", "consolidation", "refinance", "refi", "restructure", "consolidar", "refinanciar"],
    ["startup", "newbusiness", "prerevenue", "nuevo"],
    ["lender", "bank", "directlender", "prestamista", "banco"],
    ["guarantee", "guaranteed", "odds", "promise", "garantia", "garantizan"],
    ["rate", "rates", "apr", "interest", "factorrate", "tasa", "tasas", "interes"],
    ["checklist", "pdf", "guide", "lista", "guia"],
    ["apply", "application", "intake", "aplicar", "solicitud"],
    ["hours", "open", "schedule", "horario", "weekend", "weekends"],
    ["phone", "number", "call", "telefono", "llamar"],
    ["email", "mail", "correo"]
  ];

  var SYNONYM_MAP = Object.create(null);
  for (var g = 0; g < SYNONYM_GROUPS.length; g++) {
    var canon = SYNONYM_GROUPS[g][0];
    for (var j = 0; j < SYNONYM_GROUPS[g].length; j++) {
      SYNONYM_MAP[SYNONYM_GROUPS[g][j]] = canon;
    }
  }

  function normalizeText(str) {
    if (!str) return "";
    return String(str)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/0s*%/g, " 0percent ")
      .replace(/line of credit/g, " lineofcredit ")
      .replace(/credit line/g, " creditline ")
      .replace(/merchant cash advance/g, " mca ")
      .replace(/cash advance/g, " mca ")
      .replace(/real estate/g, " realestate ")
      .replace(/average daily balance/g, " averagedailybalance ")
      .replace(/factor rate/g, " factorrate ")
      .replace(/direct lender/g, " directlender ")
      .replace(/box truck/g, " boxtruck ")
      .replace(/opt out/g, " optout ")
      .replace(/net[s-]?30/g, " net30 ")
      .replace(/net[s-]?60/g, " net60 ")
      .replace(/net[s-]?90/g, " net90 ")
      .replace(/pre[s-]?revenue/g, " prerevenue ")
      .replace(/bienes raices/g, " bienesraices ")
      .replace(/[^a-z0-9s]/g, " ")
      .replace(/s+/g, " ")
      .trim();
  }

  function stemToken(w) {
    if (w.length <= 3) return w;
    if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
    if (w.endsWith("ing") && w.length > 5) return w.slice(0, -3);
    if (w.endsWith("tion") && w.length > 5) return w.slice(0, -4);
    if (w.endsWith("ment") && w.length > 5) return w.slice(0, -4);
    if (w.endsWith("ed") && w.length > 4) return w.slice(0, -2);
    if (w.endsWith("es") && w.length > 4) return w.slice(0, -2);
    if (w.endsWith("s") && !w.endsWith("ss") && w.length > 3) return w.slice(0, -1);
    return w;
  }

  function tokenize(str) {
    var norm = normalizeText(str);
    if (!norm) return [];
    var raw = norm.split(" ");
    var tokens = [];
    for (var i = 0; i < raw.length; i++) {
      var w = raw[i];
      if (!w || STOPWORDS.has(w)) continue;
      tokens.push(stemToken(w));
    }
    // Fallback if every token was a stopword (e.g., "hi", "who are you")
    if (tokens.length === 0) {
      for (var k = 0; k < raw.length; k++) {
        if (raw[k]) tokens.push(raw[k]);
      }
    }
    return tokens;
  }

  function canonicalize(tok) {
    return SYNONYM_MAP[tok] || tok;
  }

  function bigrams(tokens) {
    var set = new Set();
    for (var i = 0; i < tokens.length - 1; i++) {
      set.add(tokens[i] + "_" + tokens[i + 1]);
    }
    return set;
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 2) return 3;
    var prev = new Array(lb + 1);
    var curr = new Array(lb + 1);
    for (var j = 0; j <= lb; j++) prev[j] = j;
    for (var i = 1; i <= la; i++) {
      curr[0] = i;
      var ca = a.charCodeAt(i - 1);
      for (var j2 = 1; j2 <= lb; j2++) {
        var cost = ca === b.charCodeAt(j2 - 1) ? 0 : 1;
        var v1 = prev[j2] + 1;
        var v2 = curr[j2 - 1] + 1;
        var v3 = prev[j2 - 1] + cost;
        curr[j2] = v1 < v2 ? (v1 < v3 ? v1 : v3) : (v2 < v3 ? v2 : v3);
      }
      var tmp = prev; prev = curr; curr = tmp;
    }
    return prev[lb];
  }

  function looksSpanish(rawText) {
    if (/[¿¡áéíóúñü]/i.test(rawText)) return true;
    var n = normalizeText(rawText);
    return /\b(hola|como|cuanto|necesito|negocio|prestamo|prestamistas|directos|documentos|aplicar|financiamiento|credito|gracias|adios|eres|donde|horario|factura|camiones|restaurante|construccion|espanol|puedo|tengo|quiero|rechazo|banco|tasa|tasas)\b/.test(n);
  }

  function createRetriever(libraryOrEntries, options) {
    options = options || {};
    var entries = Array.isArray(libraryOrEntries)
      ? libraryOrEntries
      : (libraryOrEntries && libraryOrEntries.entries) || [];
    var threshold = typeof options.threshold === "number" ? options.threshold : DEFAULT_THRESHOLD;

    // Build IDF across entries
    var df = Object.create(null);
    var indexed = entries.map(function (entry) {
      var intentDocs = (entry.intents || []).map(function (intent) {
        var norm = normalizeText(intent);
        var toks = tokenize(intent);
        var canons = toks.map(canonicalize);
        return {
          norm: norm,
          toks: toks,
          tokSet: new Set(toks),
          canonSet: new Set(canons),
          bigrams: bigrams(toks)
        };
      });
      var tagToks = tokenize((entry.tags || []).join(" "));
      var allSet = new Set();
      intentDocs.forEach(function (d) {
        d.toks.forEach(function (t) { allSet.add(t); allSet.add(canonicalize(t)); });
      });
      tagToks.forEach(function (t) { allSet.add(t); allSet.add(canonicalize(t)); });
      allSet.forEach(function (t) { df[t] = (df[t] || 0) + 1; });

      return {
        entry: entry,
        intents: intentDocs,
        tagSet: new Set(tagToks),
        tagCanonSet: new Set(tagToks.map(canonicalize)),
        allToks: Array.from(allSet)
      };
    });

    var N = Math.max(entries.length, 1);
    function idf(t) {
      return Math.log((N + 1) / ((df[t] || 0) + 1)) + 1;
    }

    function scoreQueryAgainstDoc(qNorm, qToks, qCanons, qBigrams, doc) {
      if (qToks.length === 0) return 0;
      var bestIntentScore = 0;

      for (var i = 0; i < doc.intents.length; i++) {
        var idoc = doc.intents[i];
        // Exact normalized intent match
        if (qNorm === idoc.norm) return 1.5;

        var matchedWeight = 0;
        var totalWeight = 0;
        var idocArr = Array.from(idoc.tokSet);

        for (var q = 0; q < qToks.length; q++) {
          var qt = qToks[q];
          var qc = qCanons[q];
          var w = idf(qt);
          totalWeight += w;

          if (idoc.tokSet.has(qt)) {
            matchedWeight += w;
          } else if (idoc.canonSet.has(qc)) {
            matchedWeight += w * 0.85;
          } else if (qt.length >= 4) {
            // Lightweight fuzzy match for typos
            var bestFuzzy = 0;
            for (var k = 0; k < idocArr.length; k++) {
              var cand = idocArr[k];
              if (cand.length < 4) continue;
              var dist = levenshtein(qt, cand);
              var maxDist = qt.length >= 7 ? 2 : 1;
              if (dist <= maxDist) {
                var fScore = dist === 1 ? 0.78 : 0.62;
                if (fScore > bestFuzzy) bestFuzzy = fScore;
              }
            }
            matchedWeight += w * bestFuzzy;
          }
        }

        var recall = totalWeight > 0 ? matchedWeight / totalWeight : 0;

        // Precision penalty against overly broad intents
        var overlapCount = 0;
        idoc.tokSet.forEach(function (t) {
          if (qToks.indexOf(t) !== -1 || qCanons.indexOf(canonicalize(t)) !== -1) overlapCount++;
        });
        var precision = idoc.toks.length > 0 ? overlapCount / idoc.toks.length : 0;

        // Bigram phrase bonus
        var bgBonus = 0;
        qBigrams.forEach(function (bg) {
          if (idoc.bigrams.has(bg)) bgBonus += 0.08;
        });
        if (bgBonus > 0.2) bgBonus = 0.2;

        // Substring phrase bonus
        var subBonus = (qNorm.length >= 6 && (idoc.norm.indexOf(qNorm) !== -1 || qNorm.indexOf(idoc.norm) !== -1)) ? 0.12 : 0;

        var combined = (recall * 0.72) + (precision * 0.28) + bgBonus + subBonus;
        if (combined > bestIntentScore) bestIntentScore = combined;
      }

      // Small tag boost
      var tagHits = 0;
      for (var t = 0; t < qToks.length; t++) {
        if (doc.tagSet.has(qToks[t]) || doc.tagCanonSet.has(qCanons[t])) tagHits++;
      }
      var tagBonus = qToks.length > 0 ? Math.min(0.12, (tagHits / qToks.length) * 0.12) : 0;

      return bestIntentScore + tagBonus;
    }

    function match(query, topK) {
      topK = topK || 3;
      var qNorm = normalizeText(query);
      var qToks = tokenize(query);
      var qCanons = qToks.map(canonicalize);
      var qBigrams = bigrams(qToks);
      var isEs = looksSpanish(query);

      var scored = indexed.map(function (doc) {
        var s = scoreQueryAgainstDoc(qNorm, qToks, qCanons, qBigrams, doc);
        // Language alignment boost/penalty before final clamping
        var entryIsEs = doc.entry.topic === "spanish_core" || doc.entry.id === "meta-spanish-greeting";
        if (isEs && entryIsEs) s += 0.25;
        else if (!isEs && entryIsEs) s -= 0.15;
        return { entry: doc.entry, rawScore: s, score: Number(Math.max(0, Math.min(1.0, s)).toFixed(4)) };
      });

      scored.sort(function (a, b) { return b.rawScore - a.rawScore; });
      var top = scored.slice(0, topK).map(function (x) { return { entry: x.entry, score: x.score }; });
      var best = top[0] || null;
      var matched = !!(best && best.score >= threshold);

      return {
        query: query,
        matched: matched,
        score: best ? best.score : 0,
        threshold: threshold,
        entry: matched ? best.entry : null,
        topMatches: top,
        fallbackAnswer: isEs ? DEFAULT_FALLBACK_ES : DEFAULT_FALLBACK_EN
      };
    }

    return {
      match: match,
      threshold: threshold,
      count: entries.length
    };
  }

  return {
    createRetriever: createRetriever,
    normalizeText: normalizeText,
    tokenize: tokenize,
    DEFAULT_THRESHOLD: DEFAULT_THRESHOLD
  };
});
