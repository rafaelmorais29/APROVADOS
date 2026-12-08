import { createHash } from 'node:crypto';

export const boards = ['Cebraspe','FGV','FCC','Vunesp','Cesgranrio','Instituto AOCP','IBFC','Quadrix','Consulplan','Idecan','Instituto Verbena','COTEC','IADES','Fundatec','Legalle','Instituto Access','Avança SP'];
export const boardProfiles = {
  Cebraspe: { type: 'boolean', description: 'Julgue cada item como certo ou errado. A penalização é configurável na sessão de treino.' },
  FGV: { type: 'multiple', description: 'Resolva situações-problema e compare alternativas de múltipla escolha.' },
  FCC: { type: 'multiple', description: 'Pratique aplicação de conceitos, interpretação e análise de alternativas.' },
  Vunesp: { type: 'multiple', description: 'Treine interpretação de enunciados, aplicações objetivas e resolução de problemas.' },
  Cesgranrio: { type: 'multiple', description: 'Resolva problemas contextualizados de matemática, gestão e tecnologia.' }
};

export const extraTopics = {
  'Redação Oficial': ['Clareza e concisão','Vocativos e pronomes de tratamento','Padrão ofício','Correio eletrônico'],
  'Tecnologia da Informação': ['Bancos de dados','Engenharia de software','Redes','Governança de TI','Segurança da informação','Acessibilidade'],
  'Direito Constitucional': ['Constituição','Princípios fundamentais','Direitos e garantias fundamentais','Direitos sociais','Nacionalidade','Direitos políticos','Organização do Estado','Administração Pública','Poder Legislativo','Poder Executivo','Poder Judiciário','Controle de constitucionalidade','Defesa do Estado e das instituições democráticas'],
  'Direito Administrativo': ['Atos administrativos','Poderes administrativos','Serviços públicos','Licitações','Agentes públicos','Responsabilidade do Estado'],
  'Direito Penal': ['Teoria do crime','Aplicação da lei penal','Penas','Crimes em espécie'],
  'Direito Processual Penal': ['Investigação','Ação penal','Provas','Medidas cautelares'],
  'Direito Civil': ['Pessoas','Negócio jurídico','Obrigações','Contratos','Responsabilidade civil'],
  'Direito Processual Civil': ['Jurisdição e competência','Processo de conhecimento','Recursos','Execução'],
  'Direito Tributário': ['Tributos','Competência tributária','Obrigação tributária','Crédito tributário','ISS','ICMS'],
  'Direito do Trabalho': ['Relação de emprego','Jornada','Remuneração','Extinção do contrato'],
  'Direito Processual do Trabalho': ['Competência','Partes e procuradores','Audiências','Recursos'],
  'Direito Previdenciário': ['Seguridade Social','Regimes previdenciários','Benefícios','Custeio'],
  'Direito Eleitoral': ['Direitos políticos','Partidos','Registro de candidatura','Propaganda'],
  'Direito Ambiental': ['Licenciamento','Responsabilidade ambiental','Unidades de conservação','Recursos hídricos'],
  'Direito Empresarial': ['Empresário','Sociedades','Títulos de crédito','Recuperação de empresas'],
  'Direito Financeiro': ['Receitas e despesas','Orçamento público','Responsabilidade fiscal'],
  'Administração Geral': ['Estrutura organizacional','Planejamento','Controle','Gestão da qualidade'],
  'Gestão de Pessoas': ['Recrutamento','Avaliação de desempenho','Treinamento','Comportamento organizacional'],
  'Contabilidade Geral': ['Patrimônio','Escrituração','Demonstrações','Regime de competência'],
  'Contabilidade Pública': ['Patrimônio público','Receitas e despesas','Demonstrações','Controle'],
  'AFO': ['Ciclo orçamentário','Planejamento orçamentário','Classificações','Execução orçamentária'],
  'Estatística': ['Medidas de posição','Dispersão','Amostragem','Inferência','Gráficos'],
  'Economia': ['Oferta e demanda','Elasticidade','Política monetária','Contas nacionais'],
  'Ética no Serviço Público': ['Integridade','Conflitos de interesses','Transparência','Atendimento ao cidadão'],
  'Legislação específica': ['Normas do órgão','Normas da carreira','Regulamentos'],
  'Atualidades': ['Sociedade','Economia','Política','Meio ambiente'],
  'Conhecimentos regionais': ['História regional','Geografia regional','Cultura','Economia regional'],
  'Conhecimentos específicos': ['Conteúdo do cargo','Procedimentos técnicos'],
  'Educação': ['Avaliação','Planejamento pedagógico','Inclusão','Aprendizagem'],
  'Saúde Coletiva': ['Vigilância em saúde','Promoção da saúde','Epidemiologia'],
  'Meio Ambiente': ['Ecologia','Gestão de resíduos','Monitoramento ambiental'],
  'Comunicação': ['Comunicação pública','Acessibilidade','Linguagem simples'],
  'Engenharia': ['Unidades de medida','Planejamento de obras','Leitura de projetos'],
  'Serviço Social': ['Proteção social','Trabalho em rede','Políticas públicas']
};

const states = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
export const regions = states;
export const additionalTracks = [
  ...states.flatMap(uf => [
    ['policial','pc-' + uf,'Polícia Civil · ' + uf,['Agente','Escrivão','Delegado']],
    ['policial','pm-' + uf,'Polícia Militar · ' + uf,['Soldado','Oficial']],
    ['policial','penal-' + uf,'Polícia Penal · ' + uf,['Policial penal']],
    ['policial','bombeiros-' + uf,'Bombeiros Militares · ' + uf,['Soldado','Oficial']],
    ['fiscal','fazenda-' + uf,'Secretaria da Fazenda · ' + uf,['Auditor fiscal','Analista']],
    ['tribunais','tj-' + uf,'Tribunal de Justiça · ' + uf,['Técnico','Analista']],
    ['tribunais','tre-' + uf,'Tribunal Regional Eleitoral · ' + uf,['Técnico','Analista']]
  ]),
  ...['STF','STJ','TST','TSE'].map((name,index) => ['tribunais','superior-' + index,name,['Técnico','Analista']]),
  ...Array.from({length:6},(_,i) => ['tribunais','trf-' + (i+1),'TRF · ' + (i+1) + 'ª Região',['Técnico','Analista']]),
  ...Array.from({length:24},(_,i) => ['tribunais','trt-' + (i+1),'TRT · ' + (i+1) + 'ª Região',['Técnico','Analista']]),
  ...['INSS','IBAMA','ICMBio','IBGE','Agências reguladoras','Autarquias','Fundações públicas','Fazendas municipais','Tecnologia da informação','Engenharia e arquitetura','Comunicação','Meio ambiente','Economia e estatística','Serviço social','Relações internacionais','Agricultura','Contabilidade e controle'].map((name,i) => ['administrativa','especialidade-' + i,name,['Técnico','Analista']]),
  ['juridica','advocacia','Advocacia pública',['Advogado público','Procurador']],
  ['juridica','mp','Ministérios Públicos estaduais',['Promotor','Analista']],
  ['bancaria','bacen','Banco Central',['Analista','Técnico']],
  ['bancaria','bndes','BNDES',['Analista']],
  ['policial','pericia','Perícia criminal',['Perito','Técnico']],
  ['policial','legislativa','Polícia Legislativa',['Policial legislativo']],
  ['educacao-saude','apoio-educacional','Apoio educacional',['Pedagogo','Professor','Técnico em assuntos educacionais']],
  ['educacao-saude','profissionais-saude','Profissionais da saúde',['Enfermeiro','Técnico em enfermagem','Médico','Farmacêutico','Psicólogo','Agente comunitário','Agente de combate às endemias']]
];

const references = [
  ['fgv-concursos','Concursos e publicações da FGV','FGV','https://conhecimento.fgv.br/concursos'],
  ['fgv-cpnu2','Concurso Público Nacional Unificado 2','FGV','https://conhecimento.fgv.br/cpnu2'],
  ['cebraspe-oficial','Concursos públicos do Cebraspe','Cebraspe','https://www.cebraspe.org.br/o-que-fazemos/concurso/'],
  ['cebraspe-itaipu','Comunicado sobre provas e gabaritos da Itaipu','Cebraspe','https://cdn.cebraspe.org.br/concursos/ITAIPU_23/arquivos/2023_ITAIPU_COMUNICADO.PDF']
];

export const normalize = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const normalizeAlternative = value => value.normalize('NFC').trim().replace(/\s+/gu,' ');
export const fingerprint = value => createHash('sha256').update(normalize(value)).digest('hex');
export function similarity(left, right) {
  const a = new Set(normalize(left).split(' '));
  const b = new Set(normalize(right).split(' '));
  const matches = [...a].filter(word => b.has(word)).length;
  return matches / (a.size + b.size - matches);
}
export async function contentMetrics(db) {
  const rows = await db.all(`SELECT subject, board, contest, origin, status, COUNT(*) AS count
    FROM questions GROUP BY subject, board, contest, origin, status`);
  const result = { total:0, published:0, draft:0, archived:0, subject:{}, board:{}, contest:{}, origin:{} };
  for (const row of rows) {
    const count = Number(row.count);
    result.total += count;
    result[row.status] += count;
    if (row.status !== 'published') continue;
    for (const key of ['subject','board','contest','origin']) {
      const value = row[key] || 'Sem vínculo';
      Object.defineProperty(result[key], value, { value: (Object.hasOwn(result[key],value) ? result[key][value] : 0) + count,
        enumerable:true, configurable:true });
    }
  }
  return result;
}
export async function seedContent(tx) {
  const missing = await tx.all('SELECT id,prompt FROM questions WHERE fingerprint IS NULL ORDER BY id');
  for (const row of missing) {
    const key = fingerprint(row.prompt);
    if (!await tx.one('SELECT id FROM questions WHERE fingerprint = ?',key)) {
      await tx.run('UPDATE questions SET fingerprint = ? WHERE id = ?',key,row.id);
    }
  }
  for (const [career,id,title,positions] of additionalTracks) {
    await tx.run('INSERT INTO contests VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING', id,career,title + ' · trilha de estudo',
      'Trilha de referência. Consulte as publicações do órgão para confirmar cargos, requisitos, datas e vagas.',JSON.stringify(positions),'2026-12-07');
  }
  for (const reference of references) {
    await tx.run('INSERT INTO content_references VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING',...reference,'Referência externa. Autorização de republicação pendente.');
  }
}
