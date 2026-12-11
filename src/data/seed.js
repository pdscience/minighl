const PEOPLE = [
  'Ana Paula Ferreira', 'Carlos Eduardo Lima', 'Mariana Costa', 'Roberto Alves',
  'Juliana Ribeiro', 'Fernando Souza', 'Beatriz Martins', 'Rafael Nogueira',
  'Camila Duarte', 'Lucas Barbosa', 'Patrícia Gomes', 'Diego Santos',
  'Larissa Oliveira', 'Marcelo Rocha', 'Sandra Mendes', 'Gustavo Pires',
  'Renata Cavalcanti', 'Thiago Moreira',
]

const PHONES = [
  '(67) 99981-2204', '(67) 99972-8813', '(67) 99965-4471', '(67) 99814-0092',
  '(67) 99943-7710', '(67) 99721-3365', '(67) 99988-1290', '(67) 99654-8821',
  '(67) 99910-6634', '(67) 99832-5517', '(67) 99977-4408', '(67) 99543-9912',
  '(67) 99926-3378', '(67) 99787-1120', '(67) 99959-7743', '(67) 99804-6251',
  '(67) 99938-2209', '(67) 99612-8840',
]

const TIMES = ['há 3 min', 'há 12 min', 'há 28 min', 'há 1 h', 'há 2 h', 'ontem']

export const NICHE_TEMPLATES = {
  odontologia: {
    key: 'odontologia',
    label: 'Odontologia',
    funnelTitles: ['Novo Lead (IA)', 'Qualificado (Secretária)', 'Agendado', 'Concluído (Pós-Venda)'],
    funnelHints: ['Entrou pelo WhatsApp', 'Dados confirmados', 'Horário reservado', 'Pós-atendimento'],
    services: ['Limpeza', 'Clareamento', 'Implante', 'Ortodontia', 'Extração', 'Prótese'],
    campaigns: ['Retorno Limpeza 6 Meses', 'Revisão Pós-Tratamento', 'Clareamento em Promoção'],
    fieldLabel: 'Convênio',
    fieldOptions: ['Particular', 'Amil', 'Bradesco Saúde', 'Notredame', 'SulAmérica'],
    interestOptions: ['Clareamento dental', 'Limpeza e profilaxia', 'Implante de dente', 'Ajuste de aparelho', 'Dor de dente'],
    urgencyOptions: ['Alta — quer agendar hoje', 'Média — esta semana', 'Baixa — apenas orçamento'],
    summaries: [
      'Perguntou valor do clareamento e horários disponíveis.',
      'Relatou sensibilidade e quer avaliação urgente.',
      'Interessada em implante, aguardando orçamento.',
      'Pediu informações sobre parcelamento do tratamento.',
      'Quer remarcar consulta de rotina para a próxima semana.',
      'Confirmou convênio e pediu horário pela manhã.',
      'Dúvida sobre duração da limpeza e retorno.',
      'Indicada por paciente, quer primeira consulta.',
    ],
    aiOpeners: [
      'Oi! Vi que você tentou agendar ontem à noite. Posso te ajudar agora?',
      'Olá! Aqui é a Clara, assistente da clínica. Como posso ajudar?',
      'Oi, tudo bem? Consegui ver sua mensagem e já separei os horários!',
    ],
    contactOpeners: [
      'Boa noite, vocês fazem clareamento? Quanto custa?',
      'Preciso agendar uma limpeza, tenho convênio Amil.',
      'Dói um dente aqui do lado, tem vaga hoje?',
      'Gostaria de um orçamento para implante.',
    ],
    aiReplies: [
      'Claro! O clareamento fica R$ 290 e temos vagas amanhã às 9h. Quer reservar?',
      'Perfeito! Aceitamos Amil. Tenho 10h ou 15h — qual prefere?',
      'Sinto muito pela dor! Temos uma vaga emergencial hoje às 17h30.',
      'Já encaminhei seu contato para a secretária montar o orçamento. 💙',
    ],
    insightHeadline: 'A IA absorveu 38 atendimentos fora do horário comercial nesta semana.',
    insightBullets: [
      'Pico de contatos entre 19h e 22h — todos respondidos em menos de 1 minuto.',
      '12 pacientes com dor aguda foram encaminhados direto para a agenda.',
      'Taxa de conversão de orçamento em agendamento subiu para 34%.',
    ],
    aiMessage: 'Olá, {nome}! Tudo bem? Notei que faz 6 meses desde sua última limpeza. Que tal agendar uma revisão? É rápido e posso reservar um horário para você agora.',
    knowledge: 'Serviços: limpeza, clareamento, implantes, ortodontia e extrações.\nHorários: segunda a sexta, 8h às 19h; sábado, 8h às 13h.\nConvênios aceitos: Amil, Bradesco Saúde, Notredame e SulAmérica.\nEndereço: Rua Marcelino Barros, 1245 — Dourados/MS.\nWhatsApp: (67) 99981-2204.',
    assistant: 'Clara',
    tone: 'Profissional, empático e direto',
  },
  clinica: {
    key: 'clinica',
    label: 'Clínica Médica',
    funnelTitles: ['Novo Lead (IA)', 'Triagem (Secretária)', 'Agendado', 'Concluído (Pós-Venda)'],
    funnelHints: ['Sintomas relatados', 'Triagem realizada', 'Consulta marcada', 'Retorno de acompanhamento'],
    services: ['Consulta Geral', 'Check-up', 'Eletrocardiograma', 'Ultrassom', 'Vacinação', 'Teleconsulta'],
    campaigns: ['Check-up Anual', 'Retorno de Exames', 'Campanha de Vacinação'],
    fieldLabel: 'Convênio',
    fieldOptions: ['Particular', 'Unimed', 'SulAmérica', 'Bradesco Saúde', 'SUS'],
    interestOptions: ['Consulta geral', 'Check-up completo', 'Resultado de exame', 'Vacinação', 'Teleconsulta'],
    urgencyOptions: ['Alta — sintomas hoje', 'Média — esta semana', 'Baixa — agendamento futuro'],
    summaries: [
      'Relatou dor no peito e falta de ar; encaminhada à triagem.',
      'Quer check-up anual e perguntou sobre convênios.',
      'Aguardando retorno com o resultado do ultrassom.',
      'Pediu horário para vacinação da gripe.',
      'Dúvida sobre teleconsulta e valores.',
      'Confirmou presença para consulta de acompanhamento.',
      'Solicitou second opinion sobre exame recente.',
      'Precisa de atestado e consulta de rotina.',
    ],
    aiOpeners: [
      'Olá! Aqui é a Sofia da Clínica Vida & Saúde. O que você está sentindo?',
      'Oi! Recebi sua mensagem. Posso te ajudar a agendar uma consulta?',
      'Boa tarde! Já verificamos os horários disponíveis para você.',
    ],
    contactOpeners: [
      'Estou com dor no peito e tontura, tem consulta hoje?',
      'Quero fazer um check-up, aceitam Unimed?',
      'Preciso vacinar contra a gripe, como faço?',
      'Gostaria de falar com um médico ainda hoje.',
    ],
    aiReplies: [
      'Entendi. Por segurança, registrei como urgente e a secretária vai te ligar em instantes.',
      'Aceitamos Unimed sim! Temos vagas amanhã às 8h30 ou 14h.',
      'A vacina está disponível sem agendamento, das 8h às 17h. 💙',
      'Consegui uma teleconsulta hoje às 18h. Deseja confirmar?',
    ],
    insightHeadline: 'Triagem automática encurtou o tempo de espera em 42% nesta semana.',
    insightBullets: [
      '63 pacientes agendados, sendo 21 fora do horário comercial.',
      '8 casos de urgência identificados e encaminhados imediatamente.',
      'Lembrete de exames gerou 22 retornos espontâneos.',
    ],
    aiMessage: 'Olá, {nome}! Tudo bem? Passamos para lembrar do seu check-up anual. Sua última consulta foi há 12 meses — quer que eu reserve um horário com o Dr. Ricardo?',
    knowledge: 'Especialidades: clínica geral, cardiologia e ecografia.\nHorários: segunda a sexta, 7h às 20h; sábado, 8h às 12h.\nConvênios: Unimed, SulAmérica, Bradesco Saúde e Particular.\nEndereço: Av. Presidente Kennedy, 870 — Dourados/MS.\nEmergências: encaminhar imediatamente para a triagem.',
    assistant: 'Sofia',
    tone: 'Cuidadoso, claro e acolhedor',
  },
  estetica: {
    key: 'estetica',
    label: 'Estética',
    funnelTitles: ['Novo Lead (IA)', 'Avaliação (Secretária)', 'Agendado', 'Concluído (Pós-Venda)'],
    funnelHints: ['Interesse registrado', 'Avaliação feita', 'Sessão marcada', 'Manutenção'],
    services: ['Limpeza de Pele', 'Botox', 'Preenchimento', 'Peeling', 'Massagem', 'Depilação'],
    campaigns: 'Retorno 30 Dias',
    fieldLabel: 'Tipo',
    fieldOptions: ['Particular', 'Parcelado', 'Pacote 3 sessões'],
    interestOptions: ['Limpeza de pele', 'Botox', 'Preenchimento labial', 'Peeling', 'Massagem relaxante'],
    urgencyOptions: ['Alta — evento próximo', 'Média — este mês', 'Baixa — orçamento'],
    summaries: [
      'Quer orçamento de botox para aplicação este mês.',
      'Interessada em pacote de limpeza de pele.',
      'Dúvida sobre tempo de recuperação do peeling.',
      'Pediu indicação de horários no sábado.',
      'Retorno de sessão anterior, quer agendar manutenção.',
      'Comparou valores e pediu parcelamento.',
      'Enviei fotos para avaliação via WhatsApp.',
      'Quer presente — vale-presente para sessão.',
    ],
    aiOpeners: [
      'Oi, linda! Aqui é a Luna. Como posso te ajudar hoje? ✨',
      'Olá! Recebi sua mensagem, já vou te passar os horários!',
      'Oi! Temos novidades na agenda, quer ver?',
    ],
    contactOpeners: [
      'Quanto custa o botox? Quero fazer esse mês.',
      'Tem vaga para limpeza de pele no sábado?',
      'O peeling deixa a pele vermelha por quanto tempo?',
      'Gostaria de um orçamento de preenchimento.',
    ],
    aiReplies: [
      'O botox fica a partir de R$ 550 e temos vagas na quinta! 💫',
      'Sábado tem 10h e 14h disponíveis. Qual prefere?',
      'A vermelhidão dura cerca de 48h. Posso te explicar os cuidados!',
      'Já solicitei uma avaliação personalizada para você. ✨',
    ],
    insightHeadline: 'Campanha de retorno 30 dias gerou 17 novas sessões agendadas.',
    insightBullets: [
      'Mensagens humanizadas tiveram 61% de taxa de resposta.',
      'Clientes do pacote de 3 sessões retornaram 2x mais.',
      'Agendamentos no sábado cresceram 28%.',
    ],
    aiMessage: 'Oi, {nome}! Tudo bem? Faz 30 dias da sua última sessão e queremos te convidar para a manutenção. Posso reservar um horário com a sua profissional favorita? ✨',
    knowledge: 'Serviços: limpeza de pele, botox, preenchimento, peeling e massagens.\nHorários: segunda a sábado, 9h às 19h.\nFormas de pagamento: Pix, cartão em até 3x e pacotes.\nEndereço: Rua das Acácias, 210 — Dourados/MS.\nPolítica: cancelamento com até 24h de antecedência.',
    assistant: 'Luna',
    tone: 'Leve, elegante e próxima',
  },
  oficina: {
    key: 'oficina',
    label: 'Oficina Mecânica',
    funnelTitles: ['Novo Orçamento (IA)', 'Em Análise', 'Aprovado', 'Entregue'],
    funnelHints: ['Solicitação recebida', 'Mecânico avaliando', 'Serviço autorizado', 'Veículo entregue'],
    services: ['Troca de Óleo', 'Alinhamento', 'Freios', 'Revisão Completa', 'Ar-condicionado', 'Diagnóstico'],
    campaigns: ['Revisão 6 Meses', 'Troca de Óleo em Dia', 'Retorno Pós-Serviço'],
    fieldLabel: 'Tipo',
    fieldOptions: ['Particular', 'Frota', 'Seguradora', 'Garantia'],
    interestOptions: ['Troca de óleo', 'Revisão completa', 'Problema no freio', 'Alinhamento', 'Diagnóstico de motor'],
    urgencyOptions: ['Alta — veículo parado', 'Média — esta semana', 'Baixa — orçamento'],
    summaries: [
      'Carro não liga pela manhã; precisa de diagnóstico urgentemente.',
      'Pediu orçamento para revisão completa e troca de óleo.',
      'Relatou barulho nos freios ao frear.',
      'Aguardando aprovação do orçamento enviado.',
      'Quer agendar alinhamento e balanceamento.',
      'Aprobado serviço, aguardando peça do fornecedor.',
      'Dúvida sobre garantia da mão de obra.',
      'Retorno para revisão dos 10.000 km.',
    ],
    aiOpeners: [
      'Oi! Aqui é a Bia da AutoCenter. O que aconteceu com seu veículo?',
      'Olá! Já anotei os dados. Vou solicitar uma avaliação para você.',
      'Oi! Consegui um horário na oficina amanhã de manhã.',
    ],
    contactOpeners: [
      'Meu carro não liga de manhã, tem como olhar hoje?',
      'Quanto custa uma revisão completa?',
      'Estou ouvindo um barulho no freio.',
      'Preciso trocar o óleo e alinhar.',
    ],
    aiReplies: [
      'Entendi! Vou encaminhar para o mecânico e te ligo em 15 min com o diagnóstico.',
      'A revisão completa sai a partir de R$ 340. Quer que eu reserve um horário?',
      'Rubrica! Anotei o barulho no freio e vamos checar hoje. 🔧',
      'Tenho vaga amanhã às 8h. Confirmo para você?',
    ],
    insightHeadline: 'Orçamentos aprovados pela IA subiram 31% em relação à semana passada.',
    insightBullets: [
      '96 solicitações recebidas, 38 orçamentos aprovados.',
      'Tempo médio de resposta caiu para 4 minutos.',
      '17 clientes antigos retornaram para revisão.',
    ],
    aiMessage: 'Olá, {nome}! Tudo bem? Seu veículo está com a revisão por perto. Que tal agendar uma checagem completa? Posso reservar um horário e buscar o carro na sua casa. 🔧',
    knowledge: 'Serviços: revisão completa, troca de óleo, freios, alinhamento, ar-condicionado e diagnóstico eletrônico.\nHorários: segunda a sexta, 7h30 às 18h; sábado, 8h às 12h.\nGarantia: 6 meses ou 10.000 km em serviços executados.\nEndereço: Av. Colombo, 1580 — Dourados/MS.\nServiço de busca e entrega disponível no raio de 15 km.',
    assistant: 'Bia',
    tone: 'Direto, técnico e confiante',
  },
  marketing: {
    key: 'marketing',
    label: 'Marketing Digital',
    funnelTitles: ['Novo Lead (IA)', 'Qualificado (Diagnóstico)', 'Proposta Enviada', 'Cliente Ativo'],
    funnelHints: ['Entrou pelo WhatsApp', 'Diagnóstico feito', 'Proposta no WhatsApp', 'Contrato ativo'],
    services: ['Social Media', 'Tráfego Pago', 'SEO Local', 'Google Meu Negócio', 'Criação de Site', 'WhatsApp Marketing'],
    campaigns: ['Aumento de Leads', 'SEO Local', 'Avaliações Google'],
    fieldLabel: 'Serviço de interesse',
    fieldOptions: ['Social Media', 'Tráfego Pago', 'SEO', 'Google Meu Negócio', 'Site', 'Consultoria'],
    interestOptions: ['Mais leads para meu negócio', 'Aparecer no Google (SEO)', 'Mais avaliações 5 estrelas', 'Gestão de redes sociais', 'Tráfego pago (Meta/Google)', 'Criação de site'],
    urgencyOptions: ['Alta — quer começar já', 'Média — este mês', 'Baixa — está pesquisando'],
    summaries: [
      'Perguntou como gerar mais leads pelo WhatsApp e pelo Google.',
      'Quer melhorar o posicionamento do negócio no Google (SEO local).',
      'Interessado em mais avaliações 5★ no Google Meu Negócio.',
      'Pediu orçamento de tráfego pago para o mês que vem.',
      'Quer gestão de redes sociais para a empresa.',
      'Precisa de site novo e mais presença digital.',
      'Dúvida sobre como atrair clientes na região.',
      'Indicado por outro cliente, quer diagnóstico gratuito.',
    ],
    aiOpeners: [
      'Oi! Aqui é o Linus, consultor da Linuxis. Como posso ajudar seu negócio a crescer?',
      'Olá! Recebi sua mensagem. Posso te ajudar a atrair mais clientes?',
      'Oi! Já separei um diagnóstico rápido da sua presença digital para você.',
    ],
    contactOpeners: [
      'Vocês ajudam a aparecer no Google?',
      'Quero mais clientes no WhatsApp, como funciona?',
      'Fazem gestão de redes sociais?',
      'Quanto custa uma consultoria de marketing?',
    ],
    aiReplies: [
      'Sim! Começamos com um diagnóstico gratuito da sua presença digital e do seu Google Meu Negócio.',
      'Nossa consultoria começa com um plano de 90 dias focado em leads e SEO. Quer que eu marque uma call?',
      'Fazemos sim! Gestão completa de redes sociais com calendário e relatórios. Posso te explicar?',
      'A partir de um plano mensal com metas claras de leads. Posso enviar uma proposta hoje.',
    ],
    insightHeadline: 'Diagnóstico gratuito gerou 24 novos orçamentos de marketing nesta semana.',
    insightBullets: [
      'Leads via WhatsApp respondidos em menos de 1 minuto pela IA.',
      'Clientes com SEO local ativo subiram 3 posições no Google.',
      'Campanha de avaliações 5★ cresceu 31% entre os clientes ativos.',
    ],
    aiMessage: 'Olá, {nome}! Tudo bem? Seu negócio tem potencial para mais clientes. Que tal um diagnóstico gratuito de presença digital? Posso já reservar um horário para você.',
    knowledge: 'A Linuxis é uma agência de marketing digital para negócios locais.\nServiços: social media, tráfego pago (Meta e Google), SEO local, otimização de Google Meu Negócio, criação de sites e WhatsApp marketing.\nComo ajuda: atrai mais leads pelo WhatsApp e Google, posiciona o negócio nas buscas locais e aumenta as avaliações 5★ no Google Meu Negócio.\nAtendimento: segunda a sexta, 8h às 18h.\nWhatsApp: (67) 99981-2204.',
    assistant: 'Linus',
    tone: 'Consultivo, claro e orientado a resultados',
  },
}

const KPI_VALUES = {
  odontologia: [142, 47, 19, 24, '4.9'],
  clinica: [118, 63, 22, 31, '4.8'],
  oficina: [96, 38, 14, 17, '4.7'],
  marketing: [84, 23, 12, 18, '4.9'],
}

const ACCOUNT_DEFS = [
  {
    id: 'dourados',
    name: 'Dourados Odontologia',
    short: 'DO',
    nicheKey: 'odontologia',
    brand: '#0D9488',
    offset: 0,
  },
  {
    id: 'vida',
    name: 'Clínica Vida & Saúde',
    short: 'VS',
    nicheKey: 'clinica',
    brand: '#2563EB',
    offset: 6,
  },
  {
    id: 'autocenter',
    name: 'AutoCenter Express',
    short: 'AE',
    nicheKey: 'oficina',
    brand: '#EA580C',
    offset: 12,
  },
  {
    id: 'linuxis',
    name: 'Linuxis',
    short: 'LX',
    nicheKey: 'marketing',
    brand: '#7C3AED',
    offset: 18,
  },
]

function card(i, t) {
  return {
    id: `c${i}`,
    name: PEOPLE[i % PEOPLE.length],
    phone: PHONES[i % PHONES.length],
    service: t.services[i % t.services.length],
    summary: t.summaries[i % t.summaries.length],
    time: TIMES[i % TIMES.length],
  }
}

function contact(i, t) {
  const human = i === 2 || i === 5
  const messages = [
    { from: 'contact', text: t.contactOpeners[i % t.contactOpeners.length], time: '09:12' },
    { from: 'ai', text: t.aiOpeners[i % t.aiOpeners.length], time: '09:13' },
    { from: 'contact', text: t.aiReplies[i % t.aiReplies.length].replace(/^(Claro|Perfeito|Sinto muito|Já encaminhei|Entendi|Aceitamos|A vacina|Consegui|O botox|Sábado|A vermelhidão|Tenho vaga|Rubrica)[!.]*\s*/, ''), time: '09:14' },
  ]
  if (human) messages.push({ from: 'human', text: 'Assumi a conversa. Já estou verificando os horários com a equipe.', time: '09:16' })
  return {
    id: `ct${i}`,
    name: PEOPLE[i % PEOPLE.length],
    phone: PHONES[i % PHONES.length],
    status: human ? 'human' : 'ai',
    color: ['#0d9488', '#2563eb', '#ea580c', '#7c3aed', '#db2777', '#0891b2'][i % 6],
    unread: i % 3 === 0 ? 2 : 0,
    messages,
    lead: {
      interest: t.interestOptions[i % t.interestOptions.length],
      fieldLabel: t.fieldLabel,
      fieldValue: t.fieldOptions[i % t.fieldOptions.length],
      urgency: t.urgencyOptions[i % t.urgencyOptions.length],
      bestTime: ['Manhã (08h–11h)', 'Tarde (13h–17h)', 'Noite (18h–20h)'][i % 3],
      origin: ['WhatsApp', 'Site', 'Indicação', 'Google Meu Negócio'][i % 4],
      value: `R$ ${120 + i * 65},00`,
    },
  }
}

function makeAccount(def) {
  const t = NICHE_TEMPLATES[def.nicheKey]
  const k = KPI_VALUES[def.nicheKey]
  const o = def.offset
  const funnel = [
    { id: 's0', title: t.funnelTitles[0], hint: t.funnelHints[0], cards: [card(o, t), card(o + 1, t), card(o + 2, t), card(o + 3, t)] },
    { id: 's1', title: t.funnelTitles[1], hint: t.funnelHints[1], cards: [card(o + 4, t), card(o + 5, t), card(o + 6, t)] },
    { id: 's2', title: t.funnelTitles[2], hint: t.funnelHints[2], cards: [card(o + 7, t), card(o + 8, t), card(o + 9, t)] },
    { id: 's3', title: t.funnelTitles[3], hint: t.funnelHints[3], cards: [card(o + 10, t), card(o + 11, t)] },
  ]
  return {
    ...def,
    niche: t.label,
    aiEnabled: true,
    kpis: [
      { key: 'leads', label: 'Leads atendidos pela IA', value: k[0], sub: '+38 fora do horário', icon: 'Bot', trend: '+18,2%' },
      { key: 'appts', label: def.nicheKey === 'oficina' ? 'Orçamentos gerados' : def.nicheKey === 'marketing' ? 'Propostas fechadas' : 'Agendamentos gerados', value: k[1], sub: def.nicheKey === 'oficina' ? 'Aguardando aprovação' : def.nicheKey === 'marketing' ? 'Em negociação' : 'Confirmados', icon: 'CalendarCheck', trend: '+12,5%' },
      { key: 'react', label: 'Clientes reativados', value: k[2], sub: 'Campanhas ativas', icon: 'RefreshCw', trend: '+9,8%' },
      { key: 'reviews', label: 'Novas avaliações Google', value: k[3], sub: `Nota ${k[4]} ★`, icon: 'Star', trend: '+6,4%' },
    ],
    opportunities: [card(o + 1, t), card(o + 4, t), card(o + 7, t)].map((c, i) => ({
      ...c,
      contactId: `ct${o + i}`,
      score: [96, 91, 88][i],
    })),
    insights: { headline: t.insightHeadline, bullets: t.insightBullets },
    funnel,
    contacts: Array.from({ length: 8 }, (_, i) => contact(o + i, t)),
    reactivation: {
      fileName: '',
      campaign: t.campaigns[0],
      message: t.aiMessage,
      sent: 0,
      replies: 0,
      booked: 0,
      progress: 0,
      running: false,
    },
    google: {
      url: `https://www.google.com/maps/place/${encodeURIComponent(def.name)}`,
      delay: '2h',
      protection: true,
      saved: true,
    },
    settings: {
      template: def.nicheKey,
      knowledge: t.knowledge,
      assistant: t.assistant,
      tone: t.tone,
      brand: def.brand,
      quickReplies: true,
      autoFallback: true,
    },
  }
}

export function createSeedAccounts() {
  return ACCOUNT_DEFS.map(makeAccount)
}
