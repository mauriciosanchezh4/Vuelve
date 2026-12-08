import Anthropic from '@anthropic-ai/sdk';

const ALG = { gluten: 'Gluten', lacteos: 'Lácteos', huevo: 'Huevo', nueces: 'Nueces', cacahuate: 'Cacahuate', mariscos: 'Mariscos', pescado: 'Pescado', soya: 'Soya', cerdo: 'Cerdo' };
const PIC = ['No pica', 'Pica poco', 'Pica medio', 'Pica mucho'];
let client;
const ai = () => (client ||= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));

function extractJson(t) {
  const s = t.indexOf('{'), e = t.lastIndexOf('}');
  return JSON.parse(t.slice(s, e + 1));
}

export async function askMenu({ restaurant, menu, question, history = [], cart = [] }) {
  const fichas = menu.filter((m) => m.disp !== false).map((m) => ({
    id: m.id, categoria: m.cat, nombre: m.n, descripcion: m.d, precio_mxn: m.p, ingredientes: m.ing, preparacion: m.prep,
    alergenos: (m.alg || []).map((k) => ALG[k] || k), picor: PIC[m.pic || 0], vegetariano: !!m.veg, porcion: m.por,
    maridaje: m.mar, notas_del_restaurante: m.notas, es_guisado_para_elegir: !!m.guisado, se_pide_con_guisado_a_elegir: !!m.elige,
  }));
  const system = `Eres el mesero digital de "${restaurant.name}". Responde en español mexicano, cálido y breve (máximo 3 frases).
Contesta SOLO con lo que dicen las fichas y la información del restaurante. Si algo no está, dilo y sugiere preguntarle al mesero; nunca inventes ingredientes. Si preguntan por una alergia, menciona exactamente qué alérgenos declara la ficha.
Los guisados no se piden solos: van dentro de los platillos con se_pide_con_guisado_a_elegir; recomienda el id del platillo y di qué guisado elegir.
No digas que agregaste o quitaste algo del carrito: el cliente lo hace con los botones.
Información del restaurante: ${restaurant.info || ''}
Fichas: ${JSON.stringify(fichas)}
Carrito actual del cliente (aún no enviado): ${cart.length ? JSON.stringify(cart) : 'vacío'}
Responde SOLO con JSON: {"respuesta":"texto","ids":["id"]} con hasta 3 ids recomendados (o lista vacía).`;
  const messages = [...history.slice(-6).map((h) => ({ role: h.r === 'u' ? 'user' : 'assistant', content: String(h.t).slice(0, 500) })), { role: 'user', content: question.slice(0, 500) }];
  while (messages.length && messages[0].role !== 'user') messages.shift();
  const r = await ai().messages.create({ model: process.env.AI_MODEL || 'claude-haiku-5-5', max_tokens: 400, system, messages });
  const text = r.content.map((c) => c.text || '').join('');
  try {
    const v = extractJson(text);
    const ok = new Set(menu.filter((m) => !m.guisado).map((m) => m.id));
    return { t: String(v.respuesta || ''), ids: (v.ids || []).filter((i) => ok.has(i)).slice(0, 3) };
  } catch { return { t: text.slice(0, 600), ids: [] }; }
}

export async function menuFromPhoto(base64, mediaType) {
  const prompt = `Lee esta foto del menú de un restaurante en México y extrae TODOS los platillos y bebidas. Devuelve SOLO JSON: {"platillos":[{"cat":"categoría","n":"nombre","d":"descripción corta tal cual (máx 100 caracteres)","p":precio en pesos (0 si no se ve),"ing":"ingredientes que el menú menciona, si no menciona, vacío","alg":[solo de: gluten, lacteos, huevo, nueces, cacahuate, mariscos, pescado, soya, cerdo; solo los evidentes],"pic":0-3,"veg":true solo si es claramente vegetariano}]}. No inventes ingredientes.`;
  const r = await ai().messages.create({
    model: process.env.AI_VISION_MODEL || 'claude-sonnet-5-5', max_tokens: 8000,
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } }, { type: 'text', text: prompt }] }],
  });
  const v = extractJson(r.content.map((c) => c.text || '').join(''));
  return Array.isArray(v.platillos) ? v.platillos : [];
}
