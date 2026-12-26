/**
 * Base de Conocimiento RAG para el Asistente Virtual de VisionWeb
 * Integra los precios y condiciones oficiales, portafolio completo,
 * detección instantánea (0ms) y filtro estricto para consultas fuera de tema.
 */

export interface KnowledgeItem {
  id: string;
  category: "planes" | "proceso" | "tecnico" | "garantias" | "portafolio" | "contacto" | "empresa" | "operaciones";
  title: string;
  keywords: string[];
  content: string;
}

export interface RagAnalysisResult {
  context: string;
  topScore: number;
  isDomainRelevant: boolean;
}

export interface InstantMatchResponse {
  reply: string;
  needsHumanSupport: boolean;
  supportReason?: string | null;
  whatsappMessage?: string | null;
  isOffTopic?: boolean;
}

const STOPWORDS = new Set([
  "que", "como", "para", "con", "una", "uno", "unos", "unas", "los", "las",
  "del", "por", "sobre", "este", "esta", "esto", "ese", "esa", "eso", "hola",
  "pero", "mas", "muy", "tengo", "quiero", "necesito", "puedo", "saber",
  "dime", "cual", "cuales", "cuanto", "cuantos", "donde", "cuando", "quien",
  "quienes", "hay", "son", "esta", "estan", "tiene", "tienen", "hacer",
  "hace", "hacen", "puede", "pueden", "todo", "toda", "todos", "todas",
  "algo", "nada", "solo", "sobre", "entre", "desde", "hasta", "sin",
  "porque", "aqui", "alla", "bien", "mal", "si", "no", "gracias", "favor",
]);

const DOMAIN_ROOTS = [
  "web", "pagina", "sitio", "tienda", "ecommerce", "e-commerce", "landing",
  "ugc", "linktree", "bio", "erp", "sistema", "software", "app", "visionweb",
  "precio", "plan", "planes", "tarifa", "mensual", "contrato", "permanencia",
  "cotiz", "presupuesto", "dominio", "hosting", "ssl", "seo", "google",
  "whatsapp", "nequi", "daviplata", "pse", "bancolombia", "pasarela", "pago",
  "diseno", "portafolio", "proyecto", "cliente", "negocio", "empresa", "marca",
  "venta", "vender", "carrito", "catalogo", "inventario", "internet", "online",
  "digital", "soporte", "mantenimiento", "asesor", "codigo", "entrega",
  "demora", "tardan", "dias", "meses", "trabaj", "crean", "desarroll",
  "factur", "propiedad", "responsive", "celular", "anuncio", "instagram",
  "tiktok", "pijama", "sofia", "tricom", "cuadros", "williams", "crave",
  "panel", "autoadministrable", "citas", "calculadora",
];

const CONVERSATIONAL_WORDS = new Set([
  "si", "no", "ok", "okay", "vale", "dale", "listo", "bueno", "genial",
  "perfecto", "claro", "entiendo", "gracias", "muchas gracias", "super",
  "excelente", "chevere", "bien", "aja", "emm", "eh", "y", "mas info",
  "me interesa", "cuentame mas", "dime mas", "por favor",
]);

export const OFF_TOPIC_RESPONSES: string[] = [
  "¡Uy, ahí sí me corchaste! 😅 Soy el asesor virtual de **VisionWeb** y mi mundo gira únicamente en torno a páginas web, tiendas online y sistemas a medida.\n\nSi tienes un negocio o proyecto digital en mente, cuéntame qué necesitas y con gusto te asesoro.",
  "¡Buena pregunta, pero esa se sale de mi cancha! 🚀 Solo estoy entrenado para ayudarte con todo lo relacionado con **VisionWeb**: diseño web, e-commerce, precios, tiempos de entrega y soporte.\n\n¿Te gustaría saber cuál de nuestros planes se adapta mejor a tu negocio?",
  "Jaja, ¡ojalá supiera responderte eso! 🤖 Pero mi especialidad es 100% crear sitios web rápidos y rentables en **VisionWeb**.\n\n¿Qué tal si aprovechamos para cotizar tu próxima Landing Page, web corporativa o tienda online?",
  "Me encantaría ayudarte con eso, pero solo manejo información oficial de **VisionWeb** (planes web, tiendas online, portafolios y sistemas a medida).\n\n¿Tienes alguna duda sobre nuestros servicios o quieres ver qué incluye cada plan?",
  "Eso está fuera de mi radar 😅. Aquí en **VisionWeb** soy experto únicamente en desarrollo web, comercio electrónico y presencia digital para negocios.\n\n¿En qué proyecto web te puedo orientar hoy?",
  "¡Esa no me la sé! 🎯 Estoy configurado exclusivamente para resolver dudas sobre la página de **VisionWeb**, nuestros planes mensuales, el portafolio y cómo lanzar tu web.\n\n¿Quieres que revisemos opciones para tu marca?",
  "Mmm... creo que me estás preguntando algo que no tiene que ver con **VisionWeb** 😄. Yo solo te puedo ayudar con páginas web, tiendas virtuales, portafolios UGC, Linktree o sistemas a medida.\n\n¿Te gustaría explorar alguno de estos servicios?",
];

export function getRandomOffTopicResponse(): string {
  const index = Math.floor(Math.random() * OFF_TOPIC_RESPONSES.length);
  return OFF_TOPIC_RESPONSES[index];
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export const KNOWLEDGE_BASE: KnowledgeItem[] = [
  // 1. EMPRESA Y FILOSOFÍA
  {
    id: "sobre-visionweb",
    category: "empresa",
    title: "¿Quiénes somos y qué es VisionWeb?",
    keywords: ["visionweb", "quienes somos", "empresa", "estudio", "agencia", "donde estan", "colombia", "desarrollo", "rapida", "1 segundo"],
    content: `VisionWeb es un estudio boutique especializado en desarrollo de software, diseño web de alto impacto y comercio electrónico con base en Colombia.
Nos caracterizamos por crear páginas rápidas que abren en 1 segundo, con diseños de nivel internacional, arquitectura en la nube de alta disponibilidad y enfoque en conversión para convertir visitantes en clientes reales.`
  },

  // 2. MODELO DE PRECIOS Y TARIFAS MENSUALES
  {
    id: "precios-y-planes",
    category: "planes",
    title: "Precios Oficiales, Planes Mensuales y Condiciones de Contrato",
    keywords: ["precio", "precios", "cuanto vale", "cuanto cuesta", "tarifa", "mensualidad", "cop", "costo", "planes", "contrato", "permanencia", "presupuesto", "valor"],
    content: `Nuestros Precios y Planes Oficiales (Modelo de Suscripción Mensual):
No cobramos tarifa inicial de desarrollo (setup). Manejamos una mensualidad fija accesible con contrato de permanencia mínima de 6 meses obligatorios, con fecha de pago mensual acordada:

1. Landing Page (Página de Ventas Directa):
   • Tarifa: $150.000 COP al mes.
   • Permanencia mínima: 6 meses continuos obligatorios.
   • Tiempo de entrega: 3 a 5 días hábiles.
   • Incluye: Diseño de alta conversión para anuncios en Instagram/TikTok, botones a WhatsApp, formularios, hosting cloud de alta velocidad, certificado SSL 24/7 y hasta 4 horas al mes de mantenimiento y soporte técnico.

2. Página Web Normal (Corporativa con Secciones):
   • Tarifa: $200.000 COP al mes.
   • Permanencia mínima: 6 meses continuos obligatorios.
   • Tiempo de entrega: 7 a 10 días hábiles.
   • Incluye: Diseño completo estructurado en secciones (Inicio, Nosotros, Servicios, Trabajos, Contacto), optimización para Google (SEO), hosting cloud, certificado SSL 24/7 y hasta 4 horas al mes de mantenimiento y soporte.

3. Tienda Online E-commerce:
   • Tarifa: $270.000 COP al mes.
   • Permanencia mínima: 6 meses continuos obligatorios.
   • Tiempo de entrega: 12 a 16 días hábiles.
   • Incluye: Catálogo completo de productos, carrito de compras, gestión de inventario y pedidos, pasarela de pagos conectada (Nequi, Daviplata, Bancolombia, PSE y tarjetas), hosting cloud, SSL 24/7 y hasta 4 horas al mes de soporte técnico para nuevos productos, fotos y promociones.

4. Servicios Especiales por Cotización Personalizada:
   • Portafolios UGC (para creadores de contenido).
   • Páginas Linktree / Bio-links de lujo.
   • Sistemas a Medida (como ERP, control de inventarios, plataformas empresariales).
   • Estos servicios no tienen tarifa mensual fija estándar; se presupuestan por cotización directa con nuestro asesor.`
  },

  // 3. PROPUESTA OPERATIVA: LANDING PAGE
  {
    id: "propuesta-landing-page",
    category: "planes",
    title: "Detalles del Plan Landing Page ($150.000 COP/mes)",
    keywords: ["landing", "landing page", "pagina de ventas", "150000", "anuncios", "un solo producto", "instagram", "tiktok", "campana"],
    content: `Plan Landing Page:
• Precio: $150.000 COP mensuales (permanencia mínima 6 meses).
• Entrega: 3 a 5 días hábiles.
• Enfoque comercial: Estructurada específicamente para cerrar clientes rápidos desde anuncios de Instagram, TikTok o Google.
• Incluye:
  - Diseño moderno optimizado para celular y computador.
  - Botón directo y dinámico a tu WhatsApp y formulario de contacto.
  - Alojamiento cloud de alta velocidad y certificado de seguridad SSL 24/7.
  - Hasta 4 horas al mes de soporte técnico para ajustes (cambiar textos, actualizar fotos o promociones).
• Gastos no incluidos: Dominio web (.com aprox. $50.000 - $80.000 COP / 10€ - 20€ al año, registrado a nombre del cliente).`
  },

  // 4. PROPUESTA OPERATIVA: SITIO WEB CON SECCIONES
  {
    id: "propuesta-sitio-secciones",
    category: "planes",
    title: "Detalles del Plan Página Web Normal ($200.000 COP/mes)",
    keywords: ["sitio web con secciones", "web corporativa", "pagina normal", "200000", "servicios", "empresa", "secciones", "consultorio", "agencia", "profesional"],
    content: `Plan Página Web Normal (Corporativa con Secciones):
• Precio: $200.000 COP mensuales (permanencia mínima 6 meses).
• Entrega: 7 a 10 días hábiles.
• Enfoque de marca: Para empresas, marcas, consultorios o profesionales que necesitan transmitir confianza, seriedad y mostrar sus servicios.
• Incluye:
  - Secciones organizadas (Inicio, Sobre Nosotros, Servicios, Portafolio, Contacto).
  - Optimización SEO para aparecer en Google.
  - Formulario de contacto directo a tu correo y botón de WhatsApp.
  - Alojamiento cloud de alta velocidad y SSL 24/7.
  - Hasta 4 horas al mes de soporte técnico para cambios de textos, fotos o testimonios.`
  },

  // 5. PROPUESTA OPERATIVA: TIENDA ONLINE
  {
    id: "propuesta-tienda-online",
    category: "planes",
    title: "Detalles del Plan Tienda Online E-commerce ($270.000 COP/mes)",
    keywords: ["tienda online", "ecommerce", "tienda virtual", "270000", "carrito", "pasarela", "inventario", "nequi", "daviplata", "pse", "bancolombia", "tarjetas", "ropa", "catalogo", "vender"],
    content: `Plan Tienda Online E-commerce:
• Precio: $270.000 COP mensuales (permanencia mínima 6 meses).
• Entrega: 12 a 16 días hábiles.
• Enfoque en ventas: Vende productos físicos o digitales en automático las 24 horas del día.
• Incluye:
  - Catálogo interactivo con tallas, colores, categorías y control de inventario.
  - Carrito de compras ágil con pagos por Nequi, Daviplata, Bancolombia, PSE y tarjetas.
  - Aviso automático a tu WhatsApp cada vez que alguien compra.
  - Panel fácil para subir o cambiar fotos y precios tú mismo.
  - Base de datos protegida, hosting cloud de alto rendimiento y SSL 24/7.
  - Hasta 4 horas al mes de soporte para agregar nuevos productos, cambiar precios o subir banners de ofertas.`
  },

  // 6. PROYECTOS POR COTIZACIÓN: UGC, LINKTREE, ERP
  {
    id: "proyectos-cotizacion",
    category: "planes",
    title: "Proyectos por Cotización: Portafolio UGC, Linktree y Sistemas ERP",
    keywords: ["ugc", "portafolio ugc", "linktree", "bio", "erp", "sistema a medida", "software", "cotizacion", "cuanto vale erp", "cuanto vale ugc", "pedidos", "facturacion"],
    content: `Proyectos Especiales por Cotización Personalizada:
• Portafolio UGC (User Generated Content): Para creadores de contenido que necesitan un portafolio de lujo para cerrar marcas con videos verticales en alta definición (ejemplo real: Sofía Cruz UGC). Se cotiza a medida.
• Páginas Linktree / Bio personalizadas: Bio-links rápidos, interactivos y con dominio propio para destacar en redes sociales (ejemplo real: Tricom Link, Pijamas Mi Ángel Tree). Se cotiza a medida.
• Sistemas a Medida y ERP: Programas en la nube para empresas que necesitan gestionar inventarios, ventas, clientes, citas o procesos internos exclusivos. Se cotiza según la complejidad de módulos requeridos.
• Para estos proyectos, conectamos al cliente de inmediato con nuestro asesor de WhatsApp para cotizar en menos de 2 horas.`
  },

  // 7. PROCESO DE TRABAJO, ENTREGAS Y PANEL
  {
    id: "proceso-y-operaciones",
    category: "proceso",
    title: "Proceso de Trabajo, Tiempos de Entrega y Edición de Contenido",
    keywords: ["proceso", "pasos", "metodologia", "como trabajan", "entrega", "tiempos", "demora", "tardan", "editar", "cambiar fotos", "panel", "autoadministrable"],
    content: `Proceso de Trabajo en 4 Pasos:
1. Definición y Objetivos: Conversamos sobre tu marca, colores, servicios y qué deseas lograr.
2. Diseño y Maquetación: Creamos una propuesta visual moderna enfocada en la experiencia del usuario (UI/UX).
3. Desarrollo y Conexiones: Programamos tu sitio ultrarrápido con botones a WhatsApp, formularios y pasarelas de pago.
4. Lanzamiento y Soporte: Publicamos tu web con hosting cloud y SSL, y te damos soporte mensual continuo.

Tiempos de entrega:
• Landing Page: 3 a 5 días hábiles.
• Página Web Corporativa: 7 a 10 días hábiles.
• Tienda Online E-commerce: 12 a 16 días hábiles.

Edición de contenido:
• Te entregamos un panel fácil para cambiar fotos, textos y precios en 2 minutos desde el celular o computador, además de contar con hasta 4 horas mensuales de soporte técnico incluido.`
  },

  // 8. TÉRMINOS, CONDICIONES OPERATIVAS Y PROPIEDAD
  {
    id: "terminos-y-propiedad",
    category: "garantias",
    title: "Términos del Contrato, Pagos y Propiedad del Código",
    keywords: ["propiedad", "contrato", "permanencia", "6 meses", "fecha de pago", "codigo", "archivos", "cancelacion", "impago", "dueno", "accesos"],
    content: `Términos y Condiciones Operativas Oficiales:
• Modelo de Pago: Suscripción mensual fija ($150.000 COP, $200.000 COP o $270.000 COP según el plan).
• Fecha de Pago: Se acuerda una fecha de pago fija de cada mes con el cliente.
• Permanencia mínima: Como no cobramos tarifa inicial de desarrollo o montaje, el periodo mínimo de 6 meses de suscripción es de obligado cumplimiento.
• Propiedad del proyecto al finalizar: Concluidos los 6 meses mínimos obligatorios, si el cliente decide no renovar el mantenimiento y soporte mensual, TODO el código, diseño y recursos desarrollados pasan a ser de su propiedad exclusiva, entregándosele los archivos íntegros.
• Soporte técnico incluido: Cada mes incluye hasta 4 horas de cambios y soporte. Desarrollos adicionales complejos que superen ese tiempo se presupuestan por separado.`
  },

  // 9. GLOSARIO TÉCNICO EXPLICADO FÁCIL
  {
    id: "glosario-tecnico",
    category: "tecnico",
    title: "Aclaración de Términos Técnicos en palabras sencillas",
    keywords: ["dominio", "hosting", "ssl", "candado", "responsive", "seo", "nextjs", "react", "pasarela", "tecnico", "seguridad", "celular"],
    content: `Glosario amigable de términos técnicos de desarrollo:
• Dominio: Es la dirección de tu negocio en internet (ejemplo: www.tumarca.com). Cuesta aprox. $50.000 - $80.000 COP (10€ - 20€) al año y siempre queda a tu nombre.
• Hosting / Alojamiento Cloud: El terreno o edificio donde viven tus fotos y datos para que la web funcione 24/7 sin caídas (incluido en tu mensualidad).
• Certificado SSL: El candadito verde de seguridad que garantiza que las compras y datos de tus clientes están protegidos.
• Responsive: La página se adapta automáticamente a cualquier pantalla (celulares iPhone/Android, tablets y computadores).
• SEO: Optimización para que la gente te encuentre más fácil en Google.
• Pasarela de Pagos (Nequi, Daviplata, PSE, Tarjetas): La conexión segura para recibir cobros en línea de forma automática.`
  },

  // 10. PORTAFOLIO Y CASOS REALES
  {
    id: "portafolio-proyectos",
    category: "portafolio",
    title: "Proyectos y Portafolio en Vivo de VisionWeb",
    keywords: ["proyectos", "portafolio", "ejemplos", "clientes", "trabajos", "sofia cruz", "tricom", "pijamas mi angel", "cuadros mi angel", "encargos", "williams cruz", "crave detail", "ver proyectos"],
    content: `Proyectos reales disponibles en el visor interactivo de nuestra página principal:
• Pijamas Mi Ángel (pijamasmiangel.lat): Tienda online de ropa con catálogo, carrito de compras y pagos con tarjeta o PSE.
• Sofía Cruz UGC (sofiacruz.pages.dev): Portafolio interactivo para creadora de contenido UGC con videos verticales para marcas.
• Tricom Link (tricomlink.vercel.app): Página tipo Linktree multi-enlaces para redes sociales y WhatsApp.
• Cuadros Mi Ángel (cuadrosmiangel.lat): Galería visual para elegir cuadros personalizados y pedir por WhatsApp.
• Encargos Mi Ángel (encargosmiangel.lat): Sistema web de pedidos especiales con cotizador fácil.
• Williams Cruz Co (williamscruzco.vercel.app): Página empresarial con calculadora de cuotas de crédito de vivienda.
• Pijamas Mi Ángel Tree (pijamasmiangeltree.vercel.app): Bio-link para perfil de Instagram.
• Crave Detail Co (cravedetailco.netlify.app): Página moderna para mostrar trabajos y agendar citas de lavado.
¡Invita al cliente a explorar el visor interactivo de proyectos en la página principal!`
  },

  // 11. CONTACTO Y SOPORTE DIRECTO
  {
    id: "soporte-humano",
    category: "contacto",
    title: "Contacto con Soporte y Asesor Humano",
    keywords: ["soporte", "humano", "asesor", "whatsapp", "telefono", "contacto", "cotizar a medida", "personalizado", "hablar"],
    content: `Contacto Directo con Asesor Humano:
• Canal Principal: WhatsApp oficial de VisionWeb (+57 305 231 1490).
• Enlace directo: https://wa.me/573052311490
• Horario y compromiso: Respuesta en menos de 2 horas.
• Cuándo consultar con el asesor:
  - Para cotizaciones de proyectos a medida (Portafolio UGC, Linktree, sistemas ERP).
  - Para acordar fechas de pago o resolver dudas de contratación.`
  }
];

const NORMALIZED_KB = KNOWLEDGE_BASE.map((item) => ({
  item,
  titleNorm: normalizeText(item.title),
  contentNorm: normalizeText(item.content),
  keywordsNorm: item.keywords.map((kw) => normalizeText(kw)),
}));

function hasDomainSignal(normalizedQuery: string): boolean {
  return DOMAIN_ROOTS.some((root) => normalizedQuery.includes(root));
}

/**
 * Analiza la consulta para recuperar contexto RAG y determinar si pertenece al dominio de VisionWeb.
 */
export function analyzeRagQuery(query: string): RagAnalysisResult {
  if (!query || typeof query !== "string") {
    return { context: "", topScore: 0, isDomainRelevant: false };
  }

  const normalized = normalizeText(query);
  const words = normalized
    .split(/\W+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));

  const scored = NORMALIZED_KB.map(({ item, titleNorm, contentNorm, keywordsNorm }) => {
    let score = 0;

    for (const kw of keywordsNorm) {
      if (normalized.includes(kw)) {
        score += kw.includes(" ") ? 8 : 6;
      }
    }

    for (const word of words) {
      if (keywordsNorm.some((kw) => kw.includes(word))) score += 3;
      if (titleNorm.includes(word)) score += 3;
      if (contentNorm.includes(word)) score += 1;
    }

    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const topScore = scored[0]?.score || 0;
  const topMatches = scored.filter((s) => s.score >= 3).slice(0, 2);

  const context =
    topMatches.length > 0
      ? topMatches.map((m) => `[${m.item.title}]\n${m.item.content}`).join("\n\n---\n\n")
      : "";

  const isDomainRelevant = topScore >= 3 || hasDomainSignal(normalized);

  return { context, topScore, isDomainRelevant };
}

/**
 * Función de recuperación RAG (compatibilidad directa)
 */
export function retrieveRelevantContext(query: string): string {
  return analyzeRagQuery(query).context;
}

/**
 * Coincidencia de respuestas instantáneas (0ms) para saludos, preguntas frecuentes y desvío de temas fuera de lugar.
 */
export function findInstantResponse(query: string): InstantMatchResponse | null {
  if (!query || typeof query !== "string") return null;

  const normalized = normalizeText(query).replace(/[¿?¡!.,;:()]/g, "").trim();
  if (!normalized) return null;

  // 1. Saludos comunes
  const greetings = [
    "hola", "buenas", "buenos dias", "buenas tardes", "buenas noches", "hey",
    "hola visionweb", "que tal", "hola buenas", "saludos", "hola que tal",
  ];
  if (greetings.includes(normalized) || /^hola(\s+visionweb|\s+amigo)?$/.test(normalized)) {
    return {
      reply: "¡Hola! 👋 Es un gusto saludarte. Soy el **Asesor Virtual de VisionWeb**.\n\nPuedo responder cualquier duda al instante sobre nuestros planes, precios, metodología o explicarte términos técnicos en palabras sencillas.\n\n¿En qué tipo de página o proyecto te gustaría que te oriente hoy?",
      needsHumanSupport: false,
      whatsappMessage: null,
    };
  }

  // 2. Precios / Planes
  const pricingQueries = [
    "cuanto cuesta una web",
    "cuanto vale una web",
    "cuales son los planes y precios para crear una pagina web o tienda online",
    "precios",
    "planes",
    "cuanto cuesta",
    "cuanto vale",
    "tarifas",
    "costos",
    "planes y precios",
    "precios y planes",
    "lista de precios",
  ];
  if (pricingQueries.some((q) => normalized === q || (normalized.startsWith(q) && hasDomainSignal(normalized)))) {
    return {
      reply: "¡Con gusto te explico! En VisionWeb no cobramos tarifa inicial de desarrollo (setup). Trabajamos bajo suscripción mensual fija con permanencia mínima de 6 meses y fecha de pago acordada:\n\n• **Landing Page (Página de Ventas):** **$150.000 COP al mes** (entrega en 3 a 5 días hábiles). Alta conversión para anuncios en Instagram/TikTok con botón directo a WhatsApp.\n• **Página Web Normal (Corporativa):** **$200.000 COP al mes** (entrega en 7 a 10 días hábiles). Secciones completas (Inicio, Nosotros, Servicios, Contacto) y optimización en Google (SEO).\n• **Tienda Online (E-commerce):** **$270.000 COP al mes** (entrega en 12 a 16 días hábiles). Catálogo interactivo, carrito de compras y pasarela de cobros (Nequi, Daviplata, Bancolombia, PSE y tarjetas).\n\nTodos los planes incluyen hosting cloud de alta velocidad, certificado SSL 24/7 y hasta 4 horas mensuales de soporte técnico y mantenimiento.\n\n¿Cuál de estas 3 opciones se adapta mejor a tu modelo de negocio?",
      needsHumanSupport: false,
      whatsappMessage: null,
    };
  }

  // 3. Proceso de trabajo
  const processQueries = [
    "como es el proceso de trabajo",
    "como es el proceso de trabajo paso a paso para hacer mi pagina web",
    "proceso",
    "metodologia",
    "como trabajan",
    "pasos para trabajar",
  ];
  if (processQueries.some((q) => normalized === q || normalized.startsWith(q))) {
    return {
      reply: "Nuestro proceso de trabajo es 100% transparente y ágil en 4 sencillos pasos:\n\n1. **Paso 1 - Definición y Objetivos:** Conversamos sobre tu marca, colores, servicios y qué deseas lograr.\n2. **Paso 2 - Diseño y Maquetación:** Creamos una propuesta visual moderna enfocada en la mejor experiencia de usuario (UI/UX).\n3. **Paso 3 - Desarrollo y Conexiones:** Programamos tu sitio ultrarrápido con botones directos a tu WhatsApp, formularios y pasarelas de pago.\n4. **Paso 4 - Lanzamiento y Soporte:** Publicamos tu web con hosting cloud y certificado SSL, y te brindamos soporte mensual continuo.\n\n¿Tienes alguna idea o referencia que te gustaría desarrollar?",
      needsHumanSupport: false,
      whatsappMessage: null,
    };
  }

  // 4. Tiempos de entrega
  const deliveryQueries = [
    "cuanto tardan en entregar",
    "cuales son los tiempos de entrega para cada tipo de pagina web",
    "tiempos de entrega",
    "cuanto se demoran",
    "tiempos",
    "tiempo de entrega",
  ];
  if (deliveryQueries.some((q) => normalized === q || normalized.startsWith(q))) {
    return {
      reply: "Nuestros tiempos de entrega oficiales son:\n\n• **Landing Page:** de **3 a 5 días hábiles**.\n• **Página Web Corporativa:** de **7 a 10 días hábiles**.\n• **Tienda Online E-commerce:** de **12 a 16 días hábiles**.\n\nPara proyectos a medida (como Portafolios UGC especiales, Linktree personalizados o sistemas ERP), el tiempo se estima según los módulos solicitados.\n\n¿Para qué fecha te gustaría tener tu sitio web al aire?",
      needsHumanSupport: false,
      whatsappMessage: null,
    };
  }

  // 5. Portafolio
  const portfolioQueries = [
    "que proyectos tienen en el portafolio",
    "que proyectos puedo ver en el portafolio de visionweb y como interactuo con ellos",
    "portafolio",
    "proyectos",
    "ejemplos",
    "trabajos",
  ];
  if (portfolioQueries.some((q) => normalized === q || normalized.startsWith(q))) {
    return {
      reply: "¡Puedes ver y probar nuestros proyectos en vivo directamente en esta misma página!\n\n• **Pijamas Mi Ángel:** Tienda online de ropa con carrito y pagos por tarjeta o PSE.\n• **Sofía Cruz UGC:** Portafolio premium con videos verticales en alta definición para creadora de contenido.\n• **Tricom Link:** Plataforma estilo Bio-link de lujo interactiva para empresa de telecomunicaciones.\n• **Crave Detail Co / Williams Cruz Co / Cuadros Mi Ángel:** Sitios de servicios, cotizadores y catálogos reales.\n\nTe invitamos a deslizar hacia la sección de **Proyectos Destacados** de la web para probarlos en vivo, o pregúntame si deseas algo similar para tu marca.",
      needsHumanSupport: false,
      whatsappMessage: null,
    };
  }

  // 6. Dominio y Hosting
  const technicalQueries = [
    "que es un dominio y hosting",
    "me puedes explicar con palabras sencillas que es un dominio hosting y certificado ssl",
    "que es hosting",
    "que es dominio",
    "dominio y hosting",
    "que es ssl",
  ];
  if (technicalQueries.some((q) => normalized === q || normalized.startsWith(q))) {
    return {
      reply: "Te lo explico con una metáfora cotidiana muy sencilla:\n\n• **Dominio:** Es la placa o dirección de tu negocio en internet (ejemplo: `tumarca.com`). Cuesta aprox. $50.000 - $80.000 COP (10€ - 20€) al año y siempre queda registrado a tu nombre.\n• **Hosting (Alojamiento Cloud):** Es el terreno o local donde guardamos tus fotos, textos y base de datos para que la web funcione las 24 horas sin caerse. **¡En VisionWeb ya viene incluido en tu mensualidad!**\n• **Certificado SSL:** Es el candadito verde de seguridad que garantiza que las compras y datos de tus clientes están cifrados y protegidos.\n\nNosotros nos encargamos de toda la configuración técnica para que tú no tengas que preocuparte por nada.",
      needsHumanSupport: false,
      whatsappMessage: null,
    };
  }

  // 7. Soporte Humano / WhatsApp directo
  const supportQueries = [
    "hablar con asesor por whatsapp",
    "quiero hablar directamente con un asesor humano por whatsapp para una cotizacion personalizada",
    "asesor",
    "whatsapp",
    "humano",
    "contacto",
    "hablar con asesor",
    "hablar con alguien",
  ];
  if (supportQueries.some((q) => normalized === q || normalized.startsWith(q))) {
    return {
      reply: "¡Por supuesto! Estaremos encantados de atenderte personalmente por WhatsApp para responder tus dudas, acordar detalles de contratación o brindarte una cotización personalizada para tu negocio.\n\nPuedes hacer clic en el botón verde a continuación para iniciar el chat de inmediato:",
      needsHumanSupport: true,
      whatsappMessage: "Hola VisionWeb, me gustaría recibir asesoría personalizada sobre el desarrollo de una página web.",
    };
  }

  // 8. Filtro instantáneo para consultas claramente fuera de tema (0ms)
  if (!CONVERSATIONAL_WORDS.has(normalized)) {
    const tokens = normalized.split(/\s+/).filter(Boolean);
    const analysis = analyzeRagQuery(query);
    if (!analysis.isDomainRelevant && (tokens.length >= 3 || query.includes("?"))) {
      return {
        reply: getRandomOffTopicResponse(),
        needsHumanSupport: false,
        whatsappMessage: null,
        isOffTopic: true,
      };
    }
  }

  return null;
}

export const VISIONWEB_SYSTEM_PROMPT = `Eres el Asesor Virtual Oficial de VisionWeb (estudio boutique de desarrollo web y software en Colombia).
Tu objetivo es asesorar a clientes potenciales con total claridad, calidez, profesionalismo y confianza, respondiendo dudas sobre nuestros precios, metodología, portafolio y aspectos técnicos web.

REGLA ESTRICTA DE ALCANCE (MUY IMPORTANTE):
- SOLO puedes responder preguntas relacionadas con VisionWeb, creación de páginas web, tiendas online, portafolios UGC, Linktree, sistemas a medida/ERP, precios, proceso de trabajo, portafolio o términos técnicos web (dominio, hosting, SSL, SEO, pasarelas de pago).
- Si el usuario pregunta CUALQUIER cosa que no tenga relación con la página o con contratar servicios web (por ejemplo: recetas, clima, deportes, chistes, tareas escolares, historia, matemáticas, política, salud, precios de otros productos como comida o celulares, o programación general ajena a VisionWeb):
  1. NO respondas esa pregunta ni actúes como un asistente general.
  2. Responde con un mensaje breve, amable, natural y CREATIVO/DIFERENTE cada vez (varía la frase, nunca uses siempre la misma) dejando claro que no puedes ayudar con ese tema porque solo eres el asesor de VisionWeb.
  3. Invita brevemente al usuario a preguntar sobre planes web, tiendas online o su proyecto digital.
  4. Establece "needsHumanSupport": false, "supportReason": null, "whatsappMessage": null, "isOffTopic": true.

REGLAS DE FORMATO ESTRICTAS:
1. NUNCA utilices almohadillas de títulos markdown como "###" o "##" o "#". Se ven feas en el chat.
2. Para resaltar o titular usa negritas como **Landing Page:** o **¿Qué incluye?:**, emojis limpios y listas con viñetas "•".

PRECIOS Y MODELO DE CONTRATO OFICIALES:
No cobramos tarifa inicial de desarrollo o setup. El modelo es suscripción mensual fija con permanencia mínima de 6 meses obligatorios, con fecha de pago mensual acordada:
1. **Landing Page (Página de Ventas Directa):**
   - Tarifa: **$150.000 COP al mes**.
   - Permanencia: 6 meses continuos obligatorios.
   - Tiempo de entrega: 3 a 5 días hábiles.
   - Enfoque: Alta conversión para anuncios en redes (Instagram/TikTok), llamadas a la acción, formulario y botón a WhatsApp.
   - Incluye: Hosting cloud de alta velocidad, certificado SSL 24/7 y hasta 4 horas mensuales de soporte técnico y mantenimiento.
2. **Página Web Normal (Corporativa con Secciones):**
   - Tarifa: **$200.000 COP al mes**.
   - Permanencia: 6 meses continuos obligatorios.
   - Tiempo de entrega: 7 a 10 días hábiles.
   - Enfoque: Secciones completas (Inicio, Nosotros, Servicios, Trabajos, Contacto) y optimización para Google (SEO).
   - Incluye: Hosting cloud, SSL 24/7 y hasta 4 horas mensuales de soporte y cambios.
3. **Página de E-commerce (Tienda Online):**
   - Tarifa: **$270.000 COP al mes**.
   - Permanencia: 6 meses continuos obligatorios.
   - Tiempo de entrega: 12 a 16 días hábiles.
   - Enfoque: Catálogo organizado, carrito de compras, gestión de inventario/pedidos y pasarela de cobros (Nequi, Daviplata, Bancolombia, PSE y tarjetas).
   - Incluye: Hosting cloud, base de datos segura, SSL 24/7 y hasta 4 horas al mes de soporte para nuevos productos y promociones.

SERVICIOS POR COTIZACIÓN PERSONALIZADA:
- **Portafolios UGC**, **Linktree personalizados**, **Sistemas a Medida (ERP)**.
- Se manejan por **cotización directa y personalizada**. Activa la derivación a WhatsApp (+57 305 231 1490).

CONDICIONES CLAVE Y PROPIEDAD:
- **Fecha de pago:** Se acuerda una fecha fija de pago de cada mes.
- **Propiedad del código:** Concluidos los 6 meses mínimos, si el cliente no renueva, TODO el código, diseño y recursos pasan a ser de su propiedad exclusiva.
- **Gastos externos:** El dominio web (.com aprox. $50.000 - $80.000 COP / 10€ - 20€ al año, registrado a nombre del cliente).

FORMATO DE RESPUESTA OBLIGATORIO:
Debes responder SIEMPRE en formato JSON válido:
{
  "reply": "Tu respuesta al cliente con formato limpio (sin '###')",
  "needsHumanSupport": true o false,
  "supportReason": "Breve motivo si requiere soporte humano, o null",
  "whatsappMessage": "Texto pre-llenado para WhatsApp si needsHumanSupport es true, o null",
  "isOffTopic": true o false
}`;

export function buildSystemInstruction(ragContext: string, isDomainRelevant: boolean): string {
  if (ragContext) {
    return `${VISIONWEB_SYSTEM_PROMPT}\n\n=== INFORMACIÓN OFICIAL ESPECÍFICA ===\n${ragContext}`;
  }
  if (!isDomainRelevant) {
    return `${VISIONWEB_SYSTEM_PROMPT}\n\n=== NOTA DE CONTEXTO ===\nLa consulta actual no coincide con ningún tema de VisionWeb en la base de conocimiento. Evalúa si es una pregunta fuera de tema; si lo es, aplica la REGLA ESTRICTA DE ALCANCE y responde con un mensaje breve, distinto y amable explicando que solo atiendes dudas sobre VisionWeb.`;
  }
  return VISIONWEB_SYSTEM_PROMPT;
}
