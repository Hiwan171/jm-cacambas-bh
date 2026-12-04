// Every visible string lives here. Copy is kept from the original jmcacambasbh.com.br.
// Edits to the original copy (listed for the owner):
//  - typos fixed: "Caçmbas" → "Caçambas", "Cacambas Estacionárias" → "Caçambas Estacionárias",
//    "acondiciona-los" → "acondicioná-los", "Lixos domiciliar" → "Lixo domiciliar"
//  - en dashes replaced: "COMUNICADO IMPORTANTE – FIQUE ATENTO!" → "COMUNICADO IMPORTANTE: FIQUE ATENTO!"
//  - interface labels are new (nav, "Role para descarregar", "Hipercentro agora", 404 copy).
// Assumptions / placeholders:
//  - privacy policy text is a placeholder (placeholder: true): the original page was not captured.
//  - social profile URLs are placeholders: the original links were not captured.

export const site = {
  name: 'JM Caçambas BH',
  short: 'JM',
  url: 'https://jmcacambasbh.com.br',
  title: 'JM Caçambas BH | Locação de Caçambas em Belo Horizonte MG',
  description:
    'Locação de caçambas estacionárias de 5 m³ em Belo Horizonte MG. Solicite sua caçamba online pelo WhatsApp (31) 9 9683-8836 ou ligue (31) 3295-6000.',
  phones: {
    mobile: { label: '(31) 9 9683-8836', href: 'tel:+5531996838836' },
    fixed: { label: '(31) 3295-6000', href: 'tel:+553132956000' },
  },
  whatsapp: 'https://wa.me/5531996838836?text=' + encodeURIComponent('Olá! Gostaria de um orçamento de caçamba.'),
  emails: ['jmcacambasltda@gmail.com', 'contabil@jmcacambasbh.com.br'],
  cnpj: '47.667.567/0001-80',
  city: 'Belo Horizonte MG',
  hours: 'Seg à Sex 8 hr às 18 hr',
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/', placeholder: true },
    { label: 'Facebook', href: 'https://www.facebook.com/', placeholder: true },
    { label: 'Youtube', href: 'https://www.youtube.com/', placeholder: true },
  ],
};

export const nav = [
  { label: 'Home', href: '/' },
  { label: 'A Empresa', href: '/a-empresa/' },
  { label: 'Serviços', href: '/servicos/' },
  { label: 'Contato', href: '/contato/' },
];

export const hero = {
  welcome: 'Bem vindo',
  title: ['Locação de', 'Caçambas', 'em BH'],
  cta: 'Orçamento Online',
  chat: 'Atendimento Online',
  standard: 'Trabalhamos exclusivamente com caçambas padrão de 5 m³.',
  payment:
    'O pagamento deve ser realizado no ato da entrega, assim que a caçamba estiver posicionada no local. Pagamentos somente via chave pix:',
};

export const diferencial = {
  kicker: 'Locação de Caçambas BH',
  title: 'Diferencial',
  items: [
    { title: 'Solicite Online', text: 'Solicite sua Caçamba online em nosso Whatsapp.' },
    { title: 'Segurança', text: 'Toda equipe é qualificada para executar nossos serviços com total segurança.' },
    {
      title: 'Experiência',
      text: 'JM Caçambas atua há anos no mercado, oferecendo soluções rápidas, seguras e com total compromisso com a qualidade no transporte de resíduos.',
    },
  ],
};

export const servicos = {
  kicker: 'Nossas soluções',
  title: 'Serviços',
  items: [
    {
      title: 'Aluguel de Caçambas',
      text: 'Está procurando uma empresa de locação de caçamba que seja barata e confiável? Na JM Caçambas em BH locar uma caçamba é um processo simples, conveniente e de baixo custo.',
      photo: 'caminhao-rua',
      alt: 'Poliguindaste vermelho da JM carregando duas caçambas azuis numa rua de Belo Horizonte',
    },
    {
      title: 'Caçambas Estacionárias',
      text: 'Prestamos serviços de locação de caçambas estacionárias para Resíduos de Construção Civil, podendo assim acondicioná-los em sua obra de forma adequada',
      photo: 'thumb-cacambas',
      alt: 'Caçamba azul da JM com o telefone 3295-6000 pintado em amarelo, sobre a plataforma do caminhão',
    },
    {
      title: 'Descarte Responsável',
      text: 'Nosso atendimento é prestado para, Residências, Comércios, Construtoras e outros segmentos que necessitam da locação de caçambas para remoção de entulhos.',
      photo: 'thumb-jm0',
      alt: 'Caçamba azul suspensa pelos braços do poliguindaste, pronta para ser levada ao descarte',
    },
  ],
  statement: 'Depositamos seu entulho em local legalizado!',
};

export const materiais = {
  aceitos: {
    title: 'Materiais Aceitos',
    items: [
      { label: 'Poda e Capina', photo: 'capina', alt: 'Galhos e restos de poda e capina' },
      { label: 'Madeira', photo: 'madeira', alt: 'Pedaços de madeira de obra' },
      { label: 'Entulho', photo: 'entulho', alt: 'Tijolos e restos de concreto dentro de uma caçamba' },
    ],
  },
  proibidos: {
    title: 'Materiais Proibidos',
    items: [
      'Lixo domiciliar',
      'Lixos orgânicos',
      'Lixos de Refeitório e Banheiro',
      'Sacos de Lixo',
      'Sacolas plásticas',
      'Restos de comida',
      'Materiais contaminados',
      'Colchões',
      'Panos',
      'Estofados',
    ],
  },
};

export const hipercentro = {
  title: 'Zona Hipercentral',
  lead: 'Horário de colocação, permanência e retiradas de caçambas é:',
  rules: [
    { big: '20 hr às 7 hr', small: 'Das 20 hr às 7hr (dias úteis)', label: 'dias úteis' },
    { big: '14 hr sáb. às 7 hr seg.', small: 'Das 14 hr de sábado às 7 hr de Segunda-feira', label: 'fim de semana' },
    { big: 'Livre', small: 'Livre nos feriados', label: 'feriados' },
  ],
};

export const comunicado = {
  alert: 'ATENÇÃO !!!!',
  title: 'CUIDADO COM GOLPES',
  subtitle: 'COMUNICADO IMPORTANTE: FIQUE ATENTO!',
  intro:
    'A JM Caçambas informa a todos os clientes e parceiros que estamos passando por um período com alto índice de golpes e tentativas de fraude.',
  channelsTitle: 'ATENÇÃO: Nossos únicos canais de atendimento oficiais são:',
  dont: [
    'Não entre em contato com nenhum outro número!',
    'Não faça pagamentos, nem repasse informações caso receba mensagens suspeitas!',
  ],
  confirm: 'Em caso de dúvidas, LIGUE SEMPRE PARA NOSSO FIXO para confirmar qualquer informação.',
  watch: 'FIQUE ATENTO! Golpistas estão agindo com perfis falsos, se passando por empresas sérias. Proteja-se!',
  thanks: 'Contamos com a sua atenção e colaboração para mantermos uma comunicação segura.',
  reinforce: 'REFORÇAMOS:',
  reinforceItems: [
    'A JM Caçambas só trabalha com pagamentos por canais oficiais e nunca envia links de terceiros.',
    'Sempre confirme os dados antes de efetuar qualquer pagamento.',
  ],
  sorry: 'Lamentamos profundamente pelos transtornos causados por terceiros e estamos à disposição para ajudar.',
  // the 3D version (motion/comunicado.ts): the same information, short, in two more moments
  short: {
    kicker: 'Comunicado JM · período com alto índice de golpes e tentativas de fraude',
    rules: [
      'Não fale com nenhum outro número',
      'Não pague nem passe dados por mensagem suspeita',
      'Na dúvida, ligue para o fixo',
    ],
    trust: 'Só confie no que está pintado na caçamba',
    trustSub: 'Pagamentos só pelos canais oficiais. A JM nunca envia links de terceiros: confirme os dados antes de pagar.',
    note: 'Lamentamos os transtornos causados por terceiros. Estamos à disposição para ajudar.',
  },
};

export const contato = {
  kicker: 'orçamento online',
  title: 'Fale com a gente',
  text: 'Fale agora com um de nossos consultores.',
};

export const empresa = {
  kicker: 'um pouco mais sobre a jm caçambas bh',
  gallery: 'Galeria de Fotos',
  title: 'A Empresa',
  about: 'A JM Caçambas BH é especializada em locação de Caçambas em Belo Horizonte MG. Solicite sua Caçamba online.',
  photos: [
    { photo: 'caminhao-rua', alt: 'Poliguindaste vermelho da JM estacionado com duas caçambas azuis empilhadas', w: 1199, h: 674 },
    { photo: 'thumb-jm0', alt: 'Dois poliguindastes da JM no pátio, com caçambas azuis suspensas pelas correntes', w: 700, h: 700 },
    { photo: 'thumb-cacambas', alt: 'Lateral de caçamba azul com a marca JM, número de série e o telefone pintados', w: 700, h: 700 },
    { photo: 'cacamba-2', alt: 'Caminhão da JM com caçamba azul carregada, parado em rua arborizada', w: 500, h: 500 },
    { photo: 'frota', alt: 'Caminhões da frota JM estacionados lado a lado num pátio de terra', w: 700, h: 700 },
  ],
};

export const footer = {
  institucional: 'Institucional',
  links: [
    { label: 'Home', href: '/' },
    { label: 'A Empresa', href: '/a-empresa/' },
    { label: 'Política de Privacidade', href: '/politica-de-privacidade/' },
    { label: 'Serviços', href: '/servicos/' },
  ],
  servicesTitle: 'Serviços',
  localizacao: 'Localização',
  atendimento: 'Atendimento',
  telefone: 'Telefone',
  legal: 'JM Caçambas BH. Locação de Caçambas.',
};
