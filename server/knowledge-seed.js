import { fingerprint } from './content.js';
import { extensionQuestions } from './extension-questions.js';
import { adventureQuestions } from './adventure-questions.js';

const ibge='https://conhecimento.fgv.br/sites/default/files/concursos/ibge/';
const documents=[
  ['ibge-book','IBGE 2016 · Caderno tipo 1','FGV','IBGE','Técnico em Informações Geográficas e Estatísticas A I',2016,
    ibge+'IBGE_Tecnico_em_Informacoes_Geograficas_e_Estatisticas_A_I_%28TEC-IGEA1%29_Tipo_1.pdf','book'],
  ['ibge-preliminary','IBGE 2016 · Gabarito preliminar','FGV','IBGE','Técnico em Informações Geográficas e Estatísticas A I',2016,
    ibge+'ibge_tecnico_gabarito_preliminar.pdf','preliminary'],
  ['ibge-definitive','IBGE 2016 · Gabarito definitivo','FGV','IBGE','Técnico em Informações Geográficas e Estatísticas A I',2016,
    ibge+'ibge_tecnico_gabarito_definitivo.pdf','definitive'],
  ['cd-25','Câmara dos Deputados · Documentos e gabaritos','Cebraspe','Câmara dos Deputados','Nível superior',2025,
    'https://www.cebraspe.org.br/concursos/cd_25_ns','portal'],
  ['fgv-senado','Senado Federal · Provas e gabaritos','FGV','Senado Federal','Técnico e analista legislativo',2011,
    'https://conhecimento.fgv.br/concursos/senado11','portal'],
  ['vunesp','Vunesp · Consulta de cadernos e gabaritos','Vunesp','Diversos','Diversos',0,'https://www.vunesp.com.br/?b=GABARITO','portal'],
  ['pf-2025','Polícia Federal 2025 · Regras publicadas do concurso','Cebraspe','Polícia Federal','Carreiras policiais',2025,
    'https://cdn.cebraspe.org.br/concursos/PF_25/arquivos/Ed_1_PF_25_Abertura.html','portal'],
  ['cpnu-2024','CPNU 2024 · Cadernos e gabaritos por turno','Cesgranrio','Ministério da Gestão e da Inovação','Diversos cargos',2024,
    'https://www.gov.br/gestao/pt-br/concursonacional/caderno-de-provas/caderno-de-provas','portal'],
  ['aocp-casan-2026','CASAN 2026 · Cadernos de prova','Instituto AOCP','CASAN','Nível médio',2026,
    'https://link.institutoaocp.org.br/visualizar-prova-public/index.jsp?concurso=709','portal'],
  ['fcc-resultados','FCC · Gabaritos e resultados','FCC','Diversos','Diversos',0,
    'https://www.concursosfcc.com.br/','portal']
];
const original=[
 ['Matemática','Média','Fácil','Em quatro dias, Lia resolveu 12, 8, 10 e 14 questões. Qual foi a média diária?',
  ['11','10','12','44'],0,'A média aritmética é o total dividido pelo número de dias.',
  ['O total é 44 e houve quatro dias.','Não corresponde a 44 dividido por 4.','É o valor do primeiro dia, não a média.','É a soma dos quatro dias.'],
  ['Some 12 + 8 + 10 + 14 = 44.','Em seguida, divida 44 por 4.']],
 ['Matemática','Juros compostos','Média','Um saldo de R$ 800 rende 5% ao mês durante dois meses com capitalização mensal. Qual é o saldo final?',
  ['R$ 880','R$ 882','R$ 840','R$ 884'],1,'O segundo mês aplica a taxa ao valor já atualizado.',
  ['Usa juros simples, mantendo a base em R$ 800.','Aplica 5% ao saldo de R$ 840 no segundo mês.','Considera só o primeiro mês.','O segundo aumento é R$ 42, não R$ 44.'],
  ['Primeiro mês: 800 × 1,05 = 840.','Segundo mês: 840 × 1,05 = 882.']],
 ['Matemática','Geometria','Difícil','Um retângulo mede 12 m por 8 m. Uma faixa interna de 1 m percorre toda a borda. Qual é a área da faixa?',
  ['36 m²','40 m²','60 m²','20 m²'],0,'Subtraia a parte central da área total. Cada medida interna perde dois metros.',
  ['96 menos 60 resulta em 36.','É o perímetro externo em metros.','É a área central restante.','Desconsidera lados inteiros da faixa.'],
  ['Área externa = 12 × 8 = 96.','Área interna = 10 × 6 = 60.','A diferença é 36 m².']],
 ['Raciocínio Lógico','Conjuntos','Média','Em uma turma de 40 pessoas, 24 estudam Português, 18 estudam Matemática e 7 estudam ambas. Quantas não estudam nenhuma das duas?',
  ['5','7','17','2'],0,'Conte quem estuda pelo menos uma disciplina sem duplicar a interseção.',
  ['35 estudam pelo menos uma, então sobram 5.','É o número de pessoas que estudam as duas.','Não decorre da união dos conjuntos.','A diferença entre 42 e 40 ignora a interseção.'],
  ['Calcule 24 + 18 − 7 = 35.','Subtraia 35 de 40.']],
 ['Raciocínio Lógico','Negação','Média','Qual proposição nega “Ana revisou o edital e Bruno fez o simulado”?',
  ['Ana não revisou o edital ou Bruno não fez o simulado.','Ana não revisou o edital e Bruno não fez o simulado.','Ana revisou o edital ou Bruno fez o simulado.','Bruno não fez o simulado.'],0,
  'Pela lei de De Morgan, a negação de uma conjunção é a disjunção das negações.',
  ['Inclui todo cenário em que pelo menos uma parte falha.','Exige que as duas falhem.','Afirma pelo menos uma das proposições originais.','Exclui o caso em que somente a revisão de Ana falha.'],
  ['Chame as proposições de A e B.','Aplique ¬(A ∧ B) = ¬A ∨ ¬B.']],
 ['Estatística','Dispersão','Difícil','Considere a população 2, 4 e 6. Qual é sua variância populacional?',
  ['4','8/3','2','16/3'],1,'A variância populacional é a média dos quadrados dos desvios em relação à média.',
  ['É o resultado com divisão por n−1, usado na variância amostral.','Soma 8 dividida pelos 3 elementos.','É a distância de cada extremo à média, sem elevar ao quadrado.','Dobra a soma correta dos desvios quadráticos.'],
  ['A média é 4.','Os desvios são −2, 0 e 2. Os quadrados somam 8.','Divida por 3.']],
 ['Estatística','Medidas de posição','Média','As notas de seis candidatos foram 2, 3, 4, 8, 9 e 10. Qual é a mediana?',
  ['4','5','6','8'],2,'Com seis valores, use a média dos dois valores centrais.',
  ['É apenas a terceira observação.','Não corresponde à média dos dois valores centrais.','4 e 8 estão nas duas posições centrais.','É apenas a quarta observação.'],
  ['Localize as posições 3 e 4.','Calcule (4 + 8) ÷ 2 = 6.']],
 ['Língua Portuguesa','Coesão','Média','Em “O edital saiu na sexta. Por isso, a equipe reagendou a revisão”, que relação “por isso” expressa?',
  ['Consequência','Concessão','Comparação','Condição'],0,'O segundo período apresenta o efeito da publicação do edital.',
  ['A publicação motiva o reagendamento.','O trecho não indica uma ressalva contrária.','Não há paralelo entre dois elementos.','Não apresenta hipótese ou requisito.'],[]],
 ['Língua Portuguesa','Pontuação','Média','Em qual frase a vírgula separa corretamente um vocativo?',
  ['Marina, confira a inscrição.','Marina conferiu, a inscrição.','Os candidatos, fizeram a prova.','No dia da prova compareceram, todos.'],0,
  'O vocativo é separado do restante da frase por vírgula.',
  ['Marina é a pessoa diretamente chamada.','A vírgula separa o verbo de seu objeto.','A vírgula separa sujeito e predicado sem elemento intercalado.','A vírgula separa indevidamente o sujeito posposto do verbo.'],[]],
 ['Língua Portuguesa','Referência','Difícil','Em “O manual foi revisto. Esse trabalho levou três semanas”, a expressão “esse trabalho” retoma o quê?',
  ['O manual, como objeto físico','O ato de revisar o manual','A publicação de outro manual','As três semanas'],1,
  'A expressão resume a ação descrita no primeiro período e conecta as duas frases.',
  ['O trabalho é uma ação, não o objeto revisado.','A revisão é o antecedente semântico da expressão.','O texto não menciona outra publicação.','As três semanas medem a duração da revisão.'],[]],
 ['Informática','Planilhas','Difícil','A fórmula =$A1+B$2 é copiada de C3 para E4. Qual passa a ser a fórmula?',
  ['=$A2+D$2','=$C2+D$3','=$A1+B$2','=A2+$D2'],0,'A cópia avança duas colunas e uma linha. O cifrão fixa sua coordenada.',
  ['Fixa a coluna A e a linha 2, preservando o deslocamento nas demais.','Move coordenadas que estavam fixas.','Ignora todos os deslocamentos relativos.','Troca indevidamente os componentes fixos.'],
  ['Em $A1 a coluna fica em A e a linha vai a 2.','Em B$2 a coluna vai a D e a linha fica em 2.']],
 ['Administração Pública','Indicadores','Fácil','De 150 pedidos encerrados no mês, 120 foram atendidos no prazo. Qual é a taxa de atendimento no prazo?',
  ['75%','80%','20%','125%'],1,'A taxa divide a parcela atendida no prazo pelo total encerrado.',
  ['Aplica uma fração que não é 120/150.','120/150 corresponde a 0,8.','É a parcela não atendida no prazo.','Inverte numerador e denominador.'],
  ['Divida 120 por 150.','Multiplique o resultado por 100.']],
 ['Arquivologia','Preservação','Média','Em um programa de preservação digital, por que registrar e verificar o hash de cada arquivo?',
  ['Para detectar alterações no conteúdo','Para reduzir o tamanho do arquivo','Para liberar qualquer permissão de acesso','Para dispensar cópias de segurança'],0,
  'Alterações nos dados tendem a produzir outro hash, permitindo verificar a integridade.',
  ['A comparação sinaliza mudança no arquivo.','A compactação é outra operação.','O controle de acesso depende de permissões.','Verificação e backup tratam de riscos diferentes.'],[]],
 ['Contabilidade Geral','Equação patrimonial','Fácil','Uma entidade possui ativos de R$ 430 mil e passivos de R$ 255 mil. Qual é o patrimônio líquido?',
  ['R$ 175 mil','R$ 685 mil','R$ 255 mil','R$ 430 mil'],0,'Pela equação patrimonial, patrimônio líquido é ativo menos passivo.',
  ['É a diferença entre os ativos e os passivos.','Soma as duas grandezas.','Confunde patrimônio líquido com passivo.','Confunde o patrimônio líquido com o total de ativos.'],
  ['Use PL = A − P.','Substitua 430 − 255 = 175 mil.']],
 ['Economia','Elasticidade','Média','Se a quantidade demandada varia 2% quando o preço varia 8%, qual é o valor absoluto da elasticidade-preço?',
  ['0,25','4','6','0,16'],0,'A elasticidade é o quociente entre as variações percentuais.',
  ['Divide 2 por 8.','Inverte os termos.','Subtrai os percentuais.','Multiplica valores em vez de calcular a razão.'],
  ['Calcule |2 ÷ 8| = 0,25.','Como é menor que 1, a demanda é inelástica nesse intervalo.']]
];
const legacy={
  q7:{notes:['Afirma que todos deixaram de estudar; basta um contraexemplo.','Expressa a existência de pelo menos um contraexemplo.','Não trata do predicado estudar.','Impõe uma quantidade específica de candidatos que estudaram.'],steps:[]},
  q8:{notes:['Não segue multiplicação por dois e soma de um.','É dois a menos que o valor esperado.','31 × 2 + 1 é 63.','É um a mais que o valor esperado.'],steps:['Compare 3 × 2 + 1 = 7 com os pares seguintes.','Aplique a mesma regra ao 31.']},
  q10:{notes:['Considera apenas a primeira retirada.','Não usa corretamente a base da segunda retirada.','Multiplica as duas probabilidades condicionais.','Usa a proporção inicial de bolas vermelhas.'],steps:['A primeira retirada tem chance 3/5.','Após retirar azul, restam duas azuis em quatro bolas.','Multiplique 3/5 por 2/4.']},
  q19:{notes:['Aplica apenas a redução de 10%.','Aplica a queda sobre o valor já aumentado.','Trata como se ambos os percentuais tivessem a mesma base.','Acrescenta R$ 2, em vez de descontar R$ 2 do valor inicial.'],steps:['Aumente 200 em 10%: 220.','Reduza 220 em 10%: 198.']},
  q20:{notes:['Corresponde a seis cadernos.','Não resulta de sete unidades a R$ 7.','Sete vezes sete é 49.','Corresponde a oito cadernos.'],steps:['Divida 28 por quatro. Cada caderno vale sete reais.','Multiplique o preço unitário por sete.']}
};

export async function seedKnowledge(db,editorial) {
  await db.transaction(async tx=>{
    for (const row of documents) await tx.run('INSERT INTO exam_documents VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING',...row,'Referência externa; sem autorização de reprodução registrada.');
    if (!editorial) return;
    const when=Date.UTC(2026,11,7,12);
    const questions=[...original,...extensionQuestions,...adventureQuestions];
    for (const [index,[subject,topic,difficulty,prompt,answers,solution,explanation,notes,steps,reference='']] of questions.entries()) {
      const code=fingerprint(prompt);
      const release=index<original.length?'2.2':index<original.length+extensionQuestions.length?'2.4':'Aventura';
      const prefix=release==='Aventura'?'adventure':'v'+release.replace('.','');
      const id=prefix+'-'+code.slice(0,20);
      await tx.run(`INSERT INTO questions(id,prompt,alternatives,solution,explanation,subject,topic,difficulty,kind,source,origin,status,fingerprint,license,reviewed_at,reference)
        VALUES (?,?,?,?,?,?,?,?,'multiple',?,'authorial','published',?,'Conteúdo autoral do projeto',?,?) ON CONFLICT DO NOTHING`,
        id,prompt,JSON.stringify(answers),solution,explanation,subject,topic,difficulty,'Banco autoral APROVADOS '+release,code,when,reference);
      if (await tx.one('SELECT id FROM questions WHERE id=?',id)) await tx.run(
        "INSERT INTO answer_key_versions VALUES (?,1,'definitive',?,?,?,?, 'editorial','','','Primeira revisão editorial',?,NULL) ON CONFLICT DO NOTHING",
        id,JSON.stringify([solution]),explanation,JSON.stringify(notes),JSON.stringify(steps),when);
    }
    for (const [id,{notes,steps}] of Object.entries(legacy)) {
      const question=await tx.one('SELECT solution,explanation FROM questions WHERE id=?',id);
      if (!question || await tx.one('SELECT revision FROM answer_key_versions WHERE question_id=?',id)) continue;
      await tx.run("INSERT INTO answer_key_versions VALUES (?,1,'definitive',?,?,?,?, 'editorial','','','Comentário editorial ampliado',?,NULL)",
        id,JSON.stringify([question.solution]),question.explanation,JSON.stringify(notes),JSON.stringify(steps),when);
    }
  });
}
