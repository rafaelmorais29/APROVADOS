import { randomUUID } from 'node:crypto';
import { passwordHash } from './security.js';
import { extraTopics, seedContent } from './content.js';
import { seedEditorial } from './editorial.js';

export const subjects = ['Língua Portuguesa', 'Raciocínio Lógico', 'Informática', 'Administração Pública', 'Arquivologia', 'Matemática', ...Object.keys(extraTopics)];
const supplements = {
  policial:['Direito Constitucional','Direito Penal','Direito Processual Penal','Ética no Serviço Público'],
  tribunais:['Direito Constitucional','Direito Administrativo','Direito Processual Civil','Direito Processual do Trabalho','Direito Eleitoral'],
  fiscal:['Estatística','Contabilidade Geral','Contabilidade Pública','Direito Tributário','AFO','Economia'],
  administrativa:['Administração Geral','Gestão de Pessoas','Redação Oficial','Tecnologia da Informação','Ética no Serviço Público','Comunicação','Engenharia','Serviço Social','Meio Ambiente'],
  bancaria:['Economia','Estatística','Tecnologia da Informação','Contabilidade Geral'],
  juridica:['Direito Constitucional','Direito Administrativo','Direito Civil','Direito Penal','Direito Processual Civil','Direito Processual Penal','Direito Empresarial','Direito Financeiro','Direito Ambiental','Direito Previdenciário'],
  'educacao-saude':['Educação','Saúde Coletiva','Conhecimentos específicos','Ética no Serviço Público']
};
export const careers = [
  ['policial', 'Policial', 'Prepare-se para carreiras de segurança pública.', 'shield', 'violet', [0,1,2,3], ['Polícia Federal','Polícia Rodoviária Federal','Polícia Civil','Polícia Militar','Polícia Penal','Guarda Municipal'], ['Agente','Escrivão','Inspetor']],
  ['tribunais', 'Tribunais', 'Estude para as áreas técnica e administrativa do Judiciário.', 'scale', 'blue', [0,1,3,4], ['Tribunais de Justiça','Tribunais Regionais Federais','Tribunais Regionais do Trabalho','Tribunais Eleitorais','Tribunais Superiores'], ['Técnico judiciário','Analista judiciário']],
  ['fiscal', 'Fiscal', 'Pratique conteúdos de auditoria, controle e fiscalização.', 'chart', 'amber', [0,1,2,5], ['Receita Federal','Secretarias da Fazenda','Auditorias fiscais','Tribunais de Contas'], ['Auditor fiscal','Analista de controle']],
  ['administrativa', 'Administrativa', 'Desenvolva sua base para áreas de gestão e apoio.', 'briefcase', 'green', [0,2,3,4], ['Órgãos federais','Órgãos estaduais','Órgãos municipais','Universidades e institutos federais'], ['Assistente administrativo','Analista administrativo']],
  ['bancaria', 'Bancária', 'Pratique fundamentos para carreiras em bancos públicos.', 'bank', 'blue', [0,1,2,5], ['Banco do Brasil','Caixa Econômica Federal','Bancos públicos'], ['Escriturário','Técnico bancário']],
  ['juridica', 'Jurídica', 'Explore os fundamentos para carreiras jurídicas.', 'scale', 'violet', [0,1,3], ['Magistratura','Ministério Público','Defensoria Pública','Procuradorias'], ['Juiz','Promotor','Defensor','Procurador']],
  ['educacao-saude', 'Educação e Saúde', 'Encontre trilhas de preparação para postos da educação e da saúde.', 'heart', 'pink', [0,2,3,5], ['Educação básica','Rede pública de saúde','Universidades públicas'], ['Professor','Técnico','Enfermeiro','Médico']]
];

const questions = [
  [0,'Concordância','Qual frase apresenta concordância verbal adequada?',['Fazem dois anos desde a prova.','Houveram muitos candidatos.','Existem vagas para este cargo.','Deve haverem novos inscritos.'],2,'O verbo existir concorda com o sujeito “vagas”. Haver, com sentido de existir, e fazer, indicando tempo decorrido, são impessoais.','Fácil'],
  [0,'Crase','Assinale a frase em que o uso da crase está correto.',['Cheguei à biblioteca cedo.','Entreguei o livro à ele.','Começamos à estudar.','Fui à pé ao local.'],0,'O verbo chegar exige “a”, e “biblioteca” admite o artigo feminino “a”. A fusão é marcada pelo acento grave.','Média'],
  [0,'Pontuação','Na frase “A candidata, depois da prova, conferiu o gabarito”, as vírgulas isolam um adjunto adverbial intercalado.',['Certo','Errado'],0,'A expressão “depois da prova” indica tempo e aparece intercalada entre o sujeito e o verbo.','Fácil'],
  [0,'Semântica','Em “Embora estivesse cansada, ela estudou”, qual relação a palavra “embora” introduz?',['Causa','Conclusão','Concessão','Comparação'],2,'A concessão apresenta uma circunstância que poderia impedir a ação, mas que não a impede.','Média'],
  [0,'Coesão','Em “Lia leu o edital e o imprimiu”, o segundo “o” retoma qual termo?',['Lia','edital','leu','imprimiu'],1,'O pronome oblíquo “o” retoma “edital”, objeto direto de “imprimiu”.','Fácil'],
  [0,'Regência','Qual construção segue a regência tradicional do verbo “preferir”?',['Prefiro mais ler que ouvir.','Prefiro ler do que ouvir.','Prefiro ler a ouvir.','Prefiro antes ler do que ouvir.'],2,'Na regência tradicional, prefere-se uma coisa a outra.','Difícil'],
  [1,'Proposições','Qual é a negação de “Todos os candidatos estudaram”?',['Nenhum candidato estudou.','Pelo menos um candidato não estudou.','Todos os candidatos faltaram.','Apenas um candidato estudou.'],1,'Basta um contraexemplo para negar uma afirmação universal.','Média'],
  [1,'Sequências','Qual é o próximo termo da sequência 3, 7, 15, 31?',['47','61','63','64'],2,'Cada termo é o anterior multiplicado por dois, mais um. Assim, 31 × 2 + 1 = 63.','Fácil'],
  [1,'Proposições','A proposição “Se estudo, então reviso” é logicamente equivalente a “Se não reviso, então não estudo”.',['Certo','Errado'],0,'A contrapositiva de P → Q é ¬Q → ¬P, uma proposição equivalente.','Média'],
  [1,'Probabilidade','Uma urna tem 3 bolas azuis e 2 vermelhas. Ao retirar duas bolas sem reposição, qual a probabilidade de ambas serem azuis?',['3/5','6/25','3/10','2/5'],2,'A probabilidade é 3/5 na primeira retirada e 2/4 na segunda, dado o primeiro acerto. O produto é 3/10.','Difícil'],
  [2,'Planilhas','Qual expressão usa uma referência absoluta de linha e coluna em uma fórmula?',['A1','$A1','A$1','$A$1'],3,'Cada cifra “$” fixa a dimensão seguinte. Em $A$1, tanto a coluna como a linha ficam fixas ao copiar a fórmula.','Fácil'],
  [2,'Segurança da informação','Qual medida reduz o impacto de reutilização indevida de uma senha vazada?',['Reutilizar a senha em todos os serviços.','Ativar um segundo fator de autenticação.','Compartilhar a senha por mensagem.','Desativar alertas de login.'],1,'O segundo fator exige uma prova adicional de identidade e dificulta a entrada usando apenas a senha.','Fácil'],
  [2,'Redes','O protocolo DNS permite resolver um nome de domínio para um endereço IP.',['Certo','Errado'],0,'Registros DNS do tipo A e AAAA associam nomes a endereços IPv4 e IPv6, respectivamente.','Média'],
  [3,'Gestão de processos','Qual indicador mede diretamente o tempo decorrido entre receber e concluir uma solicitação?',['Volume total de entradas','Prazo médio de atendimento','Taxa de abandono','Quantidade de servidores'],1,'O prazo médio de atendimento agrega o intervalo entre o recebimento e a conclusão das solicitações.','Fácil'],
  [3,'Planejamento','No ciclo PDCA, qual etapa verifica os resultados em relação ao plano?',['Planejar','Executar','Verificar','Agir'],2,'A etapa Check verifica resultados e compara o observado com o planejado.','Fácil'],
  [3,'Indicadores','Uma meta de transparência se refere à proporção de solicitações concluídas no prazo. Qual é o denominador adequado?',['Todas as solicitações concluídas avaliadas.','Apenas as solicitações fora do prazo.','Apenas as solicitações no prazo.','Apenas os pedidos do primeiro dia.'],0,'A proporção divide o número concluído no prazo pelo total de conclusões no conjunto avaliado.','Média'],
  [4,'Classificação','Qual critério organiza documentos segundo as atividades que os produziram?',['Ordem de chegada','Ordem alfabética','Classificação funcional','Tamanho do arquivo'],2,'A classificação funcional relaciona documentos às funções e atividades que motivaram sua produção.','Média'],
  [4,'Ciclo documental','Documentos de uso frequente pela unidade produtora costumam integrar o arquivo corrente.',['Certo','Errado'],0,'O arquivo corrente reúne documentos em tramitação ou de consulta frequente.','Fácil'],
  [5,'Porcentagem','Um valor de R$ 200 subiu 10% e depois caiu 10%. Qual foi o valor final?',['R$ 180','R$ 198','R$ 200','R$ 202'],1,'O primeiro percentual incide sobre 200, e o segundo sobre 220: 220 × 0,9 = 198.','Média'],
  [5,'Proporcionalidade','Se 4 cadernos iguais custam R$ 28, quanto custam 7 cadernos?',['R$ 42','R$ 45','R$ 49','R$ 56'],2,'O custo por unidade é 28 ÷ 4 = 7 reais. Sete unidades custam R$ 49.','Fácil']
];

export async function seed(db, demo, authorial=demo) {
  await db.transaction(async tx => {
    for (const [id,name,description,icon,color,indices,organizations,positions] of careers) {
      await tx.run('INSERT INTO careers VALUES (?,?,?,?,?,?) ON CONFLICT (id) DO UPDATE SET subjects = excluded.subjects', id,name,description,icon,color,
        JSON.stringify([...indices.map(index => subjects[index]),...supplements[id]]));
      for (const [index, organization] of organizations.entries()) {
        await tx.run('INSERT INTO contests VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING', id + '-' + (index + 1), id,
          organization + ' · trilha de estudo', 'Referência de preparação. Consulte o órgão para informações de editais.',
          JSON.stringify(positions), '2026-12-07');
      }
    }
    if (!authorial) { await seedContent(tx); return; }
    for (const [index, [subject, topic, prompt, alternatives, solution, explanation, difficulty]] of questions.entries()) {
      const contest = {0:'tribunais', 1:'policial', 2:'bancaria', 3:'administrativa', 4:'tribunais', 5:'fiscal'}[subject] + '-1';
      await tx.run(`INSERT INTO questions (id,prompt,alternatives,solution,explanation,subject,topic,subtopic,board,contest,
        year,difficulty,kind,source,origin,reference,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`,
        'q' + (index + 1),prompt,JSON.stringify(alternatives),solution,explanation,subjects[subject],topic,'','',
        contest,null,difficulty,alternatives.length === 2 ? 'boolean' : 'multiple','Equipe APROVADOS · demonstração','authorial','','published');
    }
    if(!demo) {
      await seedEditorial(tx);
      await seedContent(tx);
      return;
    }
    const players = [
      ['demo-lia','Lívia Martins','livia-estuda','tribunais',2840,'pink'],
      ['demo-bruno','Bruno Costa','bruno-fiscal','fiscal',2620,'green'],
      ['demo-nina','Nina Rocha','nina-resolve','policial',2480,'blue'],
      ['demo-davi','Davi Santos','davi-em-foco','administrativa',2210,'violet']
    ];
    for (const [id,name,username,career,xp,avatar] of players) {
      await tx.run(`INSERT INTO users (id,name,username,email,password,career,xp,avatar,demo,verified,created_at)
        VALUES (?,?,?,?,?,?,?,?,1,1,?) ON CONFLICT DO NOTHING`, id,name,username,username + '@example.invalid','!',career,xp,avatar,Date.now());
    }
    for (const group of [
      ['tribunais-em-foco','Tribunais em foco','tribunais','Questões de Português, Arquivologia e rotina de revisão.'],
      ['rota-policial','Rota policial','policial','Uma sala de estudo para quem mira carreiras de segurança.'],
      ['foco-fiscal','Foco fiscal','fiscal','Prática de raciocínio, matemática e preparação para auditoria.']
    ]) {
      await tx.run('INSERT INTO groups (id,name,career,description) VALUES (?,?,?,?) ON CONFLICT DO NOTHING', ...group);
    }
    await seedEditorial(tx);
    await seedContent(tx);
  });
}

export async function bootstrapAdmin(db, env) {
  if (!env.ADMIN_NAME && !env.ADMIN_EMAIL && !env.ADMIN_PASSWORD && !env.ADMIN_USERNAME) return;
  if (!env.ADMIN_NAME || !/^\S+@\S+\.\S+$/.test(env.ADMIN_EMAIL ?? '') ||
      !/^[a-z0-9_-]{3,24}$/.test(env.ADMIN_USERNAME ?? '') || (env.ADMIN_PASSWORD?.length ?? 0) < 14) {
    throw new Error('Configure ADMIN_NAME, ADMIN_EMAIL, ADMIN_USERNAME e ADMIN_PASSWORD (14+ caracteres).');
  }
  const email = env.ADMIN_EMAIL.toLowerCase();
  const existing = await db.one('SELECT role FROM users WHERE email = ?', email);
  if (existing?.role === 'admin') return;
  if (existing) throw new Error('O e-mail de administração já pertence a outra conta.');
  await db.run(`INSERT INTO users (id,name,username,email,password,role,verified,created_at)
    VALUES (?,?,?,?,?,'admin',1,?)`, randomUUID(),env.ADMIN_NAME,env.ADMIN_USERNAME,email,await passwordHash(env.ADMIN_PASSWORD),Date.now());
}
