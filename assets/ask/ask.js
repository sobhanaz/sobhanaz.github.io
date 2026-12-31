/* Ask this CV. Rules look first; if they find nothing, a small word-vector model searches by meaning.
   Every answer is a list of lines that exist in the CV. No line close enough means "not in my CV".
   Runs in the browser (window.Ask) and in Node (ask.test.js). No network calls except loading the two model files. */
(function (root) {
  const sentences = t => t.split(/(?<=[.!?])\s+(?=[A-Z])/);

  /* ---- every CV line that can be used as evidence: { key, text, where, kind } ---- */
  function units(cv) {
    const out = [], add = (key, text, where, kind) => text && out.push({ key, text, where, kind });
    sentences(cv.basics.summary).forEach((s, i) => add(`summary.${i}`, s, 'Summary', 'summary'));
    add('location', cv.basics.location, 'Contact', 'fact'); add('email', cv.basics.email, 'Contact', 'fact');
    (cv.ai || []).forEach((a, i) => { add(`ai.${i}`, a.text, a.title, 'ai'); });
    cv.experience.forEach((e, i) => {
      add(`exp.${i}.role`, e.role, e.company, 'role'); add(`exp.${i}.sum`, e.summary, e.company, 'work');
      e.bullets.forEach((b, j) => add(`exp.${i}.${j}`, b, e.company, 'work'));
    });
    cv.projects.forEach((p, i) => sentences(p.description).forEach((s, j) => add(`proj.${i}.${j}`, s, p.name.split(':')[0], 'work')));
    cv.projects.forEach((p, i) => add(`proj.${i}.tech`, p.tech.join(', '), p.name.split(':')[0], 'tech'));
    (cv.courses || []).forEach((c, i) => add(`course.${i}`, `${c.name}: ${c.text}`, 'Internship courses', 'work'));
    cv.skills.forEach((s, i) => s.items.forEach((x, j) => add(`skill.${i}.${j}`, x.name, s.category, 'skill')));
    cv.education.forEach((e, i) => add(`edu.${i}`, `${e.degree}, ${e.institution}, ${e.start}-${e.end}`, 'Education', 'fact'));
    cv.languages.forEach((l, i) => add(`lang.${i}`, `${l.language}: ${l.fluency}`, 'Languages', 'fact'));
    (cv.certifications || []).forEach((c, i) => add(`cert.${i}`, c.name, 'Certificates', 'cert'));
    return out;
  }

  /* ---- rules: "words in the question > words to look for in the CV (when different)" ---- */
  const TERMS = `go,golang|python|fastapi|django|flask|java|kotlin|swift|c#,.net,dotnet,asp.net|c++|rust|ruby,rails|php|laravel|node.js,nodejs,node|express|nestjs
typescript|javascript,js|react native|react,react.js,reactjs|next.js,nextjs|vue,vue.js,vuejs|nuxt,nuxt.js|angular|svelte|tailwind,tailwindcss|wordpress|shopify|jquery
flutter,dart>flutter|mobile,mobile app,mobile apps>mobile,flutter|graphql|rest,rest api,rest apis,restful>rest and graphql|grpc
postgresql,postgres|mysql|sql,relational database,relational databases>postgresql|nosql>mongodb,redis|mongodb,mongo|redis|elasticsearch|cassandra|dynamodb|oracle|kafka|rabbitmq|celery|sqs
docker,containers,containerization>docker|kubernetes,k8s,k3s>kubernetes|helm|terraform|ansible|pulumi|aws,amazon web services>aws|google cloud,gcp>google cloud|azure|linux|nginx|cloudflare|ci/cd,continuous integration,continuous delivery>ci/cd,github actions|github actions|jenkins|gitlab|prometheus|grafana|datadog|observability,monitoring>monitoring,monitored
figma,prototypes,ui/ux,ux>figma|cisco|mikrotik|juniper|fortinet,fortigate>fortinet|firewall,firewalls>firewall,firewalls|zabbix|active directory|group policy,gpo>group policy|openvpn|windows,windows server>windows|help desk,helpdesk,it support,technical support,desktop support>help desk|cabling,cables,racks,rack>cabling,racks|poe|networking,network,networks,network engineer>network,networks,networking|server,servers,server room>server,servers,server room
llm,llms,large language model,large language models,genai,generative ai>llm,ai model,ai features,ai explanation|embeddings,semantic search,vector search,rag>embeddings and semantic search|prompt engineering|langchain|pytorch|tensorflow|fine-tuning,fine tuning|computer vision|ollama|claude,claude code|mcp,model context protocol|openai,chatgpt|ai agent,ai agents,agents,agentic>agent,agents|evals,evaluation>evaluation,evals|human in the loop,human-in-the-loop,human approval>approve,approves,approval,says yes|hallucination,hallucinations,guardrails>ai explanation,checked against
spark|airflow|snowflake|bigquery|salesforce|sap|unity|solidity,web3,blockchain|selenium|playwright|cypress
security,secure coding,cybersecurity>secure software,passkeys,audit log|microservices,microservice,distributed systems>docker services,go services,worker and scheduler
teach,teaching,training,trainer>teach,trained,course,internship|mentor,mentoring,mentored,mentorship>mentor|lead a team,led a team,leadership,team lead,lead teams,manage a team,managed a team,people management>led a 15-person,technical lead
real estate,property,properties,realtor>real-estate,property data|seo,geo,aeo,search engine optimization,search engine optimisation>seo|internship,internships,intern,interns>internship,internships,interns|emergency,emergencies,disaster,disasters>emergency,disaster|voice,speech,spoken,transcription>voice messages,whisper|telegram|payments,payment>payments,wallet|e-commerce,ecommerce,online store>online-store,store|startup,startups,founder,entrepreneur>founder,founded`;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx = words => new RegExp(`(?<![\\w+#.-])(?:${words.map(esc).join('|')})(?![\\w+#]|-\\w)`, 'i');
  const RULES = TERMS.split(/[|\n]/).map(line => {
    const [ask, find] = line.split('>'), a = ask.split(',');
    return { name: a[0], ask: rx(a), find: rx(find ? find.split(',') : a) };
  });
  const NAMES = { mcp: 'MCP', 'node.js': 'Node.js', gitlab: 'GitLab', dynamodb: 'DynamoDB', rabbitmq: 'RabbitMQ', pytorch: 'PyTorch', tensorflow: 'TensorFlow', langchain: 'LangChain', wordpress: 'WordPress', openai: 'OpenAI', bigquery: 'BigQuery', jquery: 'jQuery', nestjs: 'NestJS', grpc: 'gRPC', mysql: 'MySQL', 'react native': 'React Native', '.net': '.NET', sap: 'SAP', sqs: 'SQS' };
  const nice = n => NAMES[n] || n[0].toUpperCase() + n.slice(1);
  const rule = n => RULES.find(r => r.name === n);
  rule('go').ask = /(?<![\w-])(?:golang|Go)(?![\w-])|(?:know|in|with|using|use|and|or|write|,)\s+go(?=\s*(?:$|[?,.)\/]|and|or|dev|eng|back|serv|exp))/; rule('go').find = /(?<![\w-])Go(?![\w-])/;
  rule('go').name = 'Go';
  rule('rest').ask = /(?<![\w-])(?:REST|restful|rest apis?)(?![\w-])/; rule('rest').name = 'REST';
  rule('express').ask = /(?<![\w-])(?:Express|express\.?js)(?![\w-])/; rule('oracle').ask = /(?<![\w-])Oracle(?![\w-])/;
  rule('node.js').ask = /(?<![\w-])node(?:\.?js)?(?![\w-])/i; rule('swift').ask = /(?<![\w-])Swift(?![\w-])/; rule('rust').ask = /(?<![\w-])rust(?![\w-])/i;

  /* Plain facts: question pattern -> CV keys, or a gap when the CV does not say. */
  const FACTS = [
    [/\bAI\b.*\b(control\w*|safe\w*|trust\w*|risk\w*|wrong|mistakes?)\b|\b(control\w*|safe\w*|trust\w*|risk\w*)\b.*\bAI\b/i, ['ai.1', 'ai.2', 'ai.3', 'proj.0.2']],
    [/\b(salary|compensation|hourly|day rate|expected pay|how much do you (charge|cost))\b/i, null, 'salary'],
    [/\b(notice period|start date|when can you start|availability date)\b/i, null, 'start date'],
    [/\b(visa|work permit|sponsorship|citizen\w*|relocat\w*)\b/i, null, 'visa and relocation'],
    [/\b(references?|referees?)\b(?=.*(contact|provide|have|\?))/i, null, 'references'],
    [/\b(master'?s|msc|phd|doctorate|mba)\b/i, null, "a master's degree or PhD"],
    [/\b(german|french|polish|arabic|turkish|spanish|dutch|italian|russian)\b/i, null, 'that spoken language'],
    [/\b(e-?mail|contact you|reach you|get in touch|phone|hire you)\b/i, ['email']],
    [/\b(where (do|are) you|based in|location|remote\w*|on-?site|hybrid|time ?zone)\b/i, ['location']],
    [/\b(degree|universit\w+|education|bachelor\w*|bsc|studied|study|graduat\w+)\b/i, ['edu.0']],
    [/\b(english)\b/i, ['lang.1']], [/\b(persian|farsi)\b/i, ['lang.0']], [/\bwhat languages do you speak\b/i, ['lang.0', 'lang.1']],
    [/\b(certificat\w+|certified|courses? completed)\b/i, ['cert.0', 'cert.1', 'cert.2', 'cert.3']],
    [/\b(years?|how long|since when)\b.*\b(experience|work\w*|cod\w+|develop\w*|build\w*)\b|\bexperience\b.*\byears?\b/i, ['summary.1']],
    [/\b(who are you|about (you|yourself)|introduce yourself|what do you do)\b/i, ['summary.0', 'summary.1', 'summary.2']],
    [/\b(use|using|with|handle|work\w*)\b[^.]{0,20}\bAI\b|\bAI\b[^.]{0,30}\b(products?|features?|experience|skills?|systems?|tools?|work)\b/i, ['ai.0', 'ai.1', 'ai.2', 'ai.3', 'ai.4', 'ai.5']]
  ];

  /* Other languages: known words are turned into the English words the rules understand. "a|b > English" */
  const WORDS = `هوش مصنوعی|ذكاء اصطناعي|الذكاء الاصطناعي|yapay zek|süni intellekt|künstliche intelligenz|ki-|ki > AI
کنترل|امن|اعتماد|اشتباه|سيطرة|السيطرة|آمن|أمان|kontrol|güven|nəzarət|təhlükəsiz|kontrolle|sicher|vertrau > control
هدایت|رهبری|مدیریت تیم|سرپرست|قدت|قيادة|ekip yönet|ekibi yönet|liderlik|rəhbərlik|team geleitet|teamleit|führung > led a team
آموزش|تدریس|درس می|تدريب|تدريس|eğitim ver|ders ver|öğret|öyrət|tədris|schulen|unterricht > teach
حقوق|دستمزد|راتب|maaş|ücret|əmək haqq|gehalt|stundensatz > salary
انگلیسی|إنجليزي|انجليزي|ingilizce|ingilis|englisch > English
دانشگاه|تحصیل|مدرک|لیسانس|کارشناسی|جامعة|شهادة جامع|بكالوريوس|درجة|üniversite|diploma|lisans|universitet|təhsil|dərəcə|studi|universit|abschluss|masterabschluss > university
کارشناسی ارشد|فوق لیسانس|دکترا|ماجستير|دكتوراه|yüksek lisans|doktora|magistr|doktorluq|masterabschluss|master-|promotion > master's
کجا|محل زندگی|دورکار|أين تعيش|عن بعد|عن بُعد|nerede|uzaktan|harada|uzaqdan|wo wohnen|wo leben|remote|standort > remote
ایمیل|تماس|بريد|هاتف|تواصل|e-posta|iletişim|e-poçt|əlaqə|e-mail|kontakt > email
چند سال|سابقه|كم سنة|سنوات|kaç yıl|yıllık deneyim|neçə il|wie viele jahre|jahre erfahrung|berufserfahrung > years of experience
موبایل|جوال|موبايل|mobil > mobile app
سرور|خادم|خوادم|sunucu|server > server
شبکه|شبكة|شبكات|ağ yönet|şəbəkə|netzwerk > network
امنیت|الأمن|güvenlik|təhlükəsizlik|sicherheit > security
پرداخت|مدفوعات|ödeme|ödəniş|zahlung > payments
ویزا|مهاجرت|تأشيرة|vize|viza|visum|umzug > visa
گواهی|شهادات|sertifika|zertifikat > certificates
معرفی کن|خودتان بگو|عن نفسك|kendinizden|özünüz haqqında|über sich > about yourself
جاوااسکریپت|جافاسكريبت > JavaScript
جاوا|جافا > Java
پایتون|بايثون > Python
کوبرنتیز|کوبرنتس|كوبرنيتس > Kubernetes
داکر|دوكر > Docker
ری‌اکت|رياكت > React
فلاتر|فلاتر > Flutter
کافکا|كافكا > Kafka
لینوکس|لينكس > Linux`;
  const norm = s => s.normalize('NFC').replace(/İ/g, 'i').toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/[\u064B-\u0652\u200c]/g, '');
  const DICT = WORDS.split('\n').map(l => { const [a, b] = l.split(' > '); return [a.split('|').map(norm), b]; });
  const latin = /[a-zəğışöüçäß]/;
  const has = (text, w) => latin.test(w[0]) ? new RegExp('(?<![a-zəğışöüçäß])' + esc(w) + (w === 'ki' ? '(?![a-zəğışöüçäß])' : '')).test(text) : text.includes(w);
  function toEnglish(q) {
    let text = norm(q); const out = [];
    for (const [words, en] of DICT) { const w = words.find(x => has(text, x)); if (w) { out.push(en); if (en === 'JavaScript') text = text.split(w).join(' '); } }
    const ai = out.includes('AI'), ctl = out.includes('control');
    return out.filter(x => x !== 'AI' && x !== 'control').concat(ai ? [ctl ? 'AI control' : 'AI products'] : []).join('. ');
  }
  const isEnglish = q => !/[\u0600-\u06FFəğışİ]/.test(q) && /\b(the|you|your|have|does|what|how|are|with|and|is)\b/i.test(q);

  /* ---- the small model: one int8 vector per word piece, averaged ---- */
  let model = null;
  function setModel(vectors, vocabText) {
    const words = vocabText.split('\n'), ids = new Map(words.map((w, i) => [w, i]));
    model = { v: vectors, ids, dim: vectors.length / words.length };
  }
  function pieces(text) {
    const out = [];
    for (const w of text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) || []) {
      for (let a = 0; a < w.length;) {
        let b = w.length, id;
        for (; b > a; b--) if ((id = model.ids.get((a ? '##' : '') + w.slice(a, b))) !== undefined) break;
        if (b === a) break;
        out.push(id); a = b;
      }
    }
    return out;
  }
  function embed(text) {
    const d = model.dim, s = new Float32Array(d);
    for (const id of pieces(text)) for (let k = 0; k < d; k++) s[k] += model.v[id * d + k];
    const n = Math.hypot(...s) || 1;
    return s.map(x => x / n);
  }
  const FILLER = /\b(have|has|had|do|does|did|can|could|would|will|are|is|was|you|your|ever|any|some|with|what|which|how|tell|me|about|the|a|an|of|to|in|on|for|and|or|good|at|strong|proven|solid|experience|experienced|knowledge|ability|skills?|able|know|familiar\w*|understanding|worked|work|plus|must|nice|we|our|need|looking|someone|who|that|this|role|candidate|years?)\b/gi;
  const CLOSE = 0.5;   // tuned on ask.test.js: below this the page says "not in my CV"
  function byMeaning(q, list, max) {
    const core = q.replace(FILLER, ' ').trim();
    if (!model || !/[a-z]{3}/i.test(core)) return [];
    const e = embed(core);
    return list.filter(u => u.kind !== 'fact' && u.kind !== 'role').map(u => {
      u.e = u.e || embed(u.text);
      let s = 0; for (let k = 0; k < e.length; k++) s += e[k] * u.e[k];
      return [s, u];
    }).filter(x => x[0] >= CLOSE).sort((a, b) => b[0] - a[0]).slice(0, max).map(x => Object.assign({ score: x[0] }, x[1]));
  }

  const WEIGHT = { work: 4, ai: 4, cert: 3, skill: 3, summary: 2, role: 2, tech: 1, fact: 1 };
  function answer(q, list, max = 5, lang = 'en') {
    const english = lang === 'en' ? !/[\u0600-\u06FF]/.test(q) : isEnglish(q), facts = english ? q : toEnglish(q), words = english ? q : facts + '. ' + q;
    const gaps = [], keys = new Set(), asked = RULES.filter(r => r.ask.test(words));
    for (const [pattern, k, gap] of FACTS) if (pattern.test(facts)) k ? k.forEach(x => keys.add(x)) : gaps.push(gap);
    const score = new Map();
    for (const r of asked) {
      const found = list.filter(u => r.find.test(u.text));
      if (!found.length) gaps.push(nice(r.name));
      found.forEach(u => score.set(u, (score.get(u) || 0) + 10 + WEIGHT[u.kind]));
    }
    const best = [...score].sort((a, b) => b[1] - a[1]).map(x => x[0]);
    // each asked skill gets at least one line before any skill gets a second
    const picked = [];
    for (const r of asked) { const u = best.find(x => r.find.test(x.text) && !picked.includes(x)); if (u) picked.push(u); }
    for (const u of best) if (picked.length < max && !picked.includes(u)) picked.push(u);
    const hits = [...list.filter(u => keys.has(u.key)), ...picked].filter((u, i, a) => a.indexOf(u) === i).slice(0, Math.max(max, keys.size));
    if (hits.length || gaps.length) return { hits, gaps, by: 'rules' };
    if (!english) return { hits: [], gaps: [], by: 'words' };
    const near = byMeaning(q, list, 3);
    return { hits: near, gaps: [], by: near.length ? 'meaning' : 'none' };
  }

  /* ---- a job ad: one answer per requirement ---- */
  const FLUFF = /^(we are|we're|we offer|about (us|the)|our (company|team|mission|client)|benefits|perks|apply|send|join|what we offer|responsibilities|requirements|qualifications|nice to have|you will join|why )/i;
  const isAd = t => t.length > 220 || t.trim().split('\n').filter(l => l.trim()).length > 2;
  function matchAd(text, list, lang = 'en') {
    const lines = text.split('\n').flatMap(l => l.length > 160 ? sentences(l) : [l]).map(l => l.replace(/^[\s•*\-–—·●▪\d.)]+/, '').trim());
    const rows = lines.filter(l => l && !FLUFF.test(l) && !/:$/.test(l) && (l.split(/\s+/).length > 3 || RULES.some(r => r.ask.test(l)) || FACTS.some(f => f[0].test(l)) || (lang !== 'en' && toEnglish(l)))).slice(0, 25)
      .map(l => { const a = answer(l, list, 3, lang); return { text: l, hits: a.hits, gaps: a.gaps, by: a.by, status: !a.hits.length ? 'no' : a.gaps.length ? 'part' : 'yes' }; });
    return rows;
  }

  const Ask = { units, toEnglish, factKeys: () => FACTS.flatMap(f => f[1] || []), setModel, answer, matchAd, isAd, embed: t => embed(t), hasModel: () => !!model };
  if (typeof module !== 'undefined') module.exports = Ask; else root.Ask = Ask;
})(this);
