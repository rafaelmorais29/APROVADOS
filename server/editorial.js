import { fingerprint } from './content.js';

const corpus = `
# Língua Portuguesa|tribunais-1|FGV
Coesão|A comissão adiou a reunião porque dois membros adoeceram. Que relação o conector estabelece?|Causa|Concessão|Finalidade|Comparação|O segmento introduzido por “porque” informa o motivo do adiamento.
Concordância nominal|Assinale a redação em que o adjetivo concorda com os dois substantivos femininos.|As declarações e as certidões atualizadas chegaram.|As declarações e as certidões atualizado chegaram.|As declarações e as certidões atualizadamente chegaram.|As declarações e as certidões atualizados chegaram.|“Atualizadas” está no feminino plural e qualifica ambos os substantivos.
Classes de palavras|Em “Apenas Lara enviou o recurso”, que palavra delimita o alcance da afirmação?|Apenas|Lara|enviou|recurso|“Apenas” restringe a ação de enviar o recurso a Lara.
Ambiguidade|Em “Paulo informou Rui sobre seu resultado”, qual trecho cria a ambiguidade?|seu resultado|Paulo informou|sobre|Rui|O pronome possessivo pode remeter tanto a Paulo quanto a Rui.
Voz verbal|Qual frase preserva o sentido de “O setor arquivou os requerimentos” na voz passiva?|Os requerimentos foram arquivados pelo setor.|Os requerimentos arquivaram o setor.|O setor foi arquivado pelos requerimentos.|Arquivaram-se os setores dos requerimentos.|O objeto direto vira sujeito paciente e “pelo setor” indica quem praticou a ação.
Interpretação|O comunicado diz “As solicitações feitas na sexta serão analisadas a partir de segunda”. Qual afirmação é sustentada pelo texto?|A análise das solicitações de sexta não começa antes de segunda.|Todas as solicitações serão concluídas na segunda.|Solicitações de segunda são recusadas.|O atendimento termina na sexta.|“A partir de” informa o início do período disponível para análise.
Pontuação|Qual pontuação separa adequadamente um vocativo?|Candidatos, leiam as instruções.|Candidatos leiam, as instruções.|Candidatos leiam as, instruções.|Candidatos, leiam, as instruções.|“Candidatos” chama os interlocutores e deve ser separado por vírgula.
Paralelismo|Qual versão mantém a construção paralela ao listar finalidades?|O curso busca ensinar, orientar e avaliar.|O curso busca ensinar, orientação e avaliando.|O curso busca ensino, orientar e avaliar.|O curso busca ensinando, orientar e avaliação.|As três ações coordenadas aparecem no infinitivo.
# Raciocínio Lógico|policial-1|Cebraspe
Conjuntos|Se todo revisor é servidor e alguns servidores são docentes, é obrigatório que algum revisor seja docente.|Errado|O grupo de docentes pode estar inteiramente entre os servidores que não são revisores.
Argumentos|De “Se o arquivo existe, há um registro” e “Não há registro” segue que o arquivo não existe.|Certo|A inferência usa modus tollens: de P → Q e ¬Q decorre ¬P.
Contagem|Em uma fila com quatro pessoas distintas, fixar uma pessoa na primeira posição deixa seis arranjos possíveis.|Certo|As outras três pessoas podem ser ordenadas em 3! = 6 sequências.
Quantificadores|A afirmação “Existe uma inscrição incompleta” é negada por “Todas as inscrições estão completas”.|Certo|Negar um quantificador existencial produz uma afirmação universal com o predicado negado.
Probabilidade|Ao lançar dois dados justos, a soma 7 é tão provável quanto a soma 2.|Errado|A soma 7 tem seis pares ordenados possíveis. A soma 2 ocorre apenas no par (1,1).
Condicionais|A condição “ter inscrição válida” pode ser necessária para participar sem ser suficiente para participar.|Certo|Podem existir outras condições exigidas além da inscrição válida.
Conjuntos|Se A e B não têm elementos em comum, o número de elementos de A ∪ B é a soma dos tamanhos de A e B.|Certo|Sem interseção, nenhum elemento é contado em duplicidade.
Princípio das gavetas|Se treze protocolos são distribuídos entre doze meses, ao menos um mês recebe dois protocolos.|Certo|Se cada mês tivesse no máximo um protocolo, o total não ultrapassaria doze.
# Matemática|fiscal-1|Cesgranrio
Razões|Um setor tem 18 processos digitais e 12 físicos. Qual é a razão de digitais para físicos na forma irredutível?|3:2|2:3|3:5|5:2|Dividir ambos os valores por 6 reduz 18:12 a 3:2.
Equações|Duas taxas iguais e uma tarifa fixa de R$ 18 somam R$ 70. Qual é o valor unitário da taxa?|R$ 26|R$ 35|R$ 44|R$ 52|Retire a tarifa fixa e divida o restante por dois: (70 − 18)/2 = 26.
Geometria|Uma sala mede 6 m por 4 m. Com azulejos quadrados de 50 cm de lado, quantos azulejos cobrem a área sem perdas?|96|48|24|120|A sala tem 24 m². Cada peça cobre 0,25 m². A divisão dá 96 peças.
Porcentagem|A taxa de conclusão passou de 40% para 50%. Quanto foi o aumento em pontos percentuais?|10|25|20|50|Pontos percentuais medem diferença direta entre percentuais: 50 − 40 = 10.
Juros simples|Um principal de R$ 1.200 rende juros simples de 2% ao mês. Qual o total de juros após cinco meses?|R$ 120|R$ 24|R$ 1.320|R$ 240|Os juros são 1.200 × 0,02 × 5 = 120.
Divisibilidade|Qual é o menor número positivo divisível por 6, 8 e 9?|72|36|48|144|O mínimo múltiplo comum usa 2³ e 3², cuja multiplicação dá 72.
Escala|Em uma planta na escala 1:500, uma linha tem 8 cm. Qual distância real ela representa?|40 m|4 m|400 m|64 m|O comprimento real é 8 × 500 cm = 4.000 cm, ou 40 m.
Frações|Foram analisados 2/5 de 150 pedidos pela manhã e 1/3 dos pedidos restantes à tarde. Quantos ainda aguardam análise?|60|40|50|90|Após analisar 60, restam 90. Um terço de 90 é 30, deixando 60 sem análise.
# Estatística|fiscal-1|FGV
Medidas de posição|Para os tempos 2, 4, 5, 7 e 90 minutos, qual medida descreve a posição central com menor efeito do valor extremo?|Mediana|Amplitude|Média aritmética|Soma|A mediana é o terceiro valor na lista ordenada, 5, e não depende da magnitude de 90.
Amostragem|Para garantir representação de cada unidade, uma equipe sorteia participantes separadamente dentro de cada unidade. Qual é o desenho amostral?|Estratificado|Por conveniência|Bola de neve|Censitário|As unidades formam estratos e o sorteio é feito dentro de cada estrato.
Dispersão|Qual atributo do conjunto 4, 4 e 4 é igual a zero?|Desvio padrão|Mediana|Média|Moda|Os três valores são iguais à média, portanto todos os desvios são zero.
Gráficos|Para observar a distribuição da duração de milhares de chamadas por intervalos de minutos, qual gráfico é apropriado?|Histograma|Gráfico de setores por chamadas individuais|Diagrama de Venn|Organograma|O histograma agrupa observações quantitativas em intervalos e mostra suas frequências.
Inferência|Uma associação entre duas variáveis em um levantamento observacional sustenta diretamente qual conclusão?|As variáveis variam em conjunto na amostra.|Uma causa a outra necessariamente.|Não há influência de variáveis omitidas.|A associação vale em qualquer população.|Associação é evidência de covariação e, isoladamente, não estabelece causalidade.
Frequências|Dos 80 requerimentos, 28 foram deferidos. Qual é a frequência relativa de deferimento?|35%|28%|52%|65%|A frequência relativa é 28/80 = 0,35.
# Tecnologia da Informação|administrativa-1|FCC
Bancos de dados|Em um cadastro relacional, qual restrição garante que o número da unidade citado em um protocolo exista na tabela de unidades?|Chave estrangeira|Ordenação crescente|Valor padrão|Índice sem unicidade|A chave estrangeira impõe integridade referencial entre as tabelas.
Engenharia de software|Uma mudança corrigiu um defeito em emissões de relatórios. Qual conjunto de testes verifica se comportamentos existentes foram preservados?|Testes de regressão|Testes de protótipo exclusivamente|Testes de carga exclusivamente|Testes de revisão ortográfica|A regressão verifica se mudanças quebraram comportamentos que funcionavam.
Acessibilidade|Qual elemento HTML nativo deve ser usado para uma ação de envio de formulário?|button do tipo submit|div vazio com cor verde|span com negrito|img sem texto alternativo|Um botão de envio tem significado semântico, foco e interação pelo teclado.
Governança de TI|Qual registro relaciona responsáveis, papéis e objetivos de uma iniciativa de TI?|Matriz de responsabilidades|Arquivo de imagem|Lista de endereços IP|Histórico de cache|A matriz explicita papéis e responsabilidades frente a atividades ou entregas.
Banco de dados|Qual propriedade de uma transação exige que todas as suas operações ocorram por inteiro ou sejam revertidas?|Atomicidade|Redundância|Compressão|Fragmentação|Atomicidade trata do comportamento tudo ou nada.
Redes|Qual benefício decorre da utilização de HTTPS para enviar dados de um formulário?|Proteção do conteúdo em trânsito entre os endpoints|Anonimato total na rede|Validação automática do conteúdo do formulário|Proteção independente da configuração do servidor|TLS protege a comunicação em trânsito quando corretamente estabelecida.
# Informática|bancaria-1|Vunesp
Planilhas|Uma célula usa =SOMA(B2:B6). Quantas células fazem parte do intervalo?|5|4|6|2|O intervalo é inclusivo e contém B2, B3, B4, B5 e B6.
Arquivos|Qual formato costuma representar uma tabela de texto com campos delimitados e sem estilos de célula?|CSV|PNG|MP3|ZIP|CSV guarda valores tabulares delimitados em texto, sem formatação visual de células.
Armazenamento|Ao compactar um arquivo em ZIP sem perdas e depois extraí-lo corretamente, o conteúdo extraído pode ser idêntico ao original.|Certo|A compactação sem perdas permite reconstruir os dados originais.
Cópias de segurança|Qual prática verifica se um backup realmente é utilizável?|Testar a restauração em ambiente controlado|Renomear o arquivo de backup|Imprimir a data da cópia|Aumentar o brilho da tela|A restauração de teste verifica se os dados recuperados estão acessíveis e íntegros.
Navegação|Qual recurso ajuda a identificar o endereço real de uma página antes de informar dados?|Conferir o domínio exibido na barra de endereços|Confiar no logotipo da página|Ignorar erros de certificado|Verificar apenas a cor do botão|A barra de endereços mostra o domínio visitado, ao contrário de marcas que a própria página pode desenhar.
Planilhas|Se A1 contém 5 e B1 contém 3, qual valor resulta de =A1*B1+2?|17|25|15|13|Aplica-se a multiplicação primeiro: 5 × 3 = 15, seguidos da adição de 2.
# Administração Geral|administrativa-1|FCC
Planejamento|Uma organização identifica como fator externo a possibilidade de parceria com outra entidade. Como esse fator entra na matriz SWOT?|Oportunidade|Força|Fraqueza|Indicador de execução|Uma condição externa favorável é uma oportunidade.
Estrutura organizacional|Qual estrutura organiza equipes principalmente por especialidades como finanças, pessoal e operações?|Funcional|Puramente territorial|Por produto|Por projeto temporário|A estrutura funcional agrupa atividades por funções especializadas.
Controle|Que tipo de controle detecta desvios enquanto a atividade ainda está em execução?|Concomitante|Exclusivamente retrospectivo|Exclusivamente preventivo|Declaratório|O controle concomitante acompanha a execução e permite ajuste no curso da atividade.
Gestão da qualidade|Qual ferramenta organiza possíveis causas de um problema em categorias como método, pessoas e equipamento?|Diagrama de Ishikawa|Cronograma de Gantt|Balanço patrimonial|Matriz de acessos|O diagrama de causa e efeito organiza hipóteses antes de sua verificação.
Gestão de processos|Uma equipe mede o número de processos concluídos por hora. Que dimensão esse indicador representa diretamente?|Produtividade|Satisfação do usuário|Conformidade legal|Retenção de conhecimento|O indicador relaciona quantidade de entregas a uma unidade de recurso, aqui o tempo.
# Gestão de Pessoas|administrativa-1|FGV
Recrutamento|Quando a seleção de um cargo é restrita a trabalhadores atuais da organização, como se classifica o recrutamento?|Interno|Externo|Censitário|Terceirizado|O recrutamento interno procura candidatos no quadro existente.
Avaliação de desempenho|Em uma avaliação, um resultado recente e excepcional acaba dominando o julgamento de todo o período. Qual viés isso ilustra?|Efeito de recência|Amostragem estratificada|Rotação de funções|Validação cruzada|A recência atribui peso excessivo a acontecimentos próximos à avaliação.
Treinamento|Qual indicador verifica aplicação prática do que foi ensinado após retorno ao trabalho?|Mudança observável na execução da tarefa|Número de lugares disponíveis na sala|Quantidade de páginas distribuídas|Preferência do instrutor por certo horário|A aplicação prática é evidenciada pelo comportamento no contexto de trabalho.
Comportamento organizacional|Uma equipe recebe instruções incompatíveis de dois responsáveis sobre a mesma entrega. Que problema aparece primeiro?|Conflito de papéis|Sobra de estoque|Segregação de funções|Análise de variância|Expectativas incompatíveis sobre uma responsabilidade geram conflito de papéis.
# Contabilidade Geral|fiscal-1|FCC
Patrimônio|Uma entidade tem ativo de R$ 300 mil e passivo exigível de R$ 180 mil. Qual é o patrimônio líquido?|R$ 120 mil|R$ 180 mil|R$ 300 mil|R$ 480 mil|O patrimônio líquido corresponde a ativo menos passivo exigível.
Regime de competência|Um serviço foi prestado em março e recebido em abril. Considerando apenas esse fato, a receita por competência pertence a qual mês?|Março|Abril|Maio|Ao encerramento do exercício|Pelo regime de competência, o evento econômico é reconhecido quando ocorre.
Demonstrações|Qual demonstração retrata ativos, passivos e patrimônio líquido em uma data?|Balanço patrimonial|Demonstração de fluxo de caixa|Orçamento projetado|Folha de pagamentos|O balanço apresenta a posição patrimonial e financeira em uma data de referência.
Escrituração|A compra à vista de equipamentos, ignorando tributos e encargos, altera o total do ativo imediatamente?|Não, aumenta equipamentos e reduz caixa pelo mesmo valor.|Sim, aumenta o ativo sem reduzir caixa.|Sim, aumenta simultaneamente o caixa e os equipamentos.|Sim, reduz o ativo e extingue o patrimônio líquido.|A operação troca um ativo por outro no mesmo valor.
# Economia|bancaria-1|Cesgranrio
Oferta e demanda|Em um mercado competitivo, mantendo as demais condições, o que pode acontecer com o preço de equilíbrio se a demanda aumentar e a oferta permanecer fixa?|Subir|Cair necessariamente|Tornar-se zero|Tornar-se igual ao custo fixo total|Para uma oferta fixa e demanda mais elevada, o preço de equilíbrio tende a subir.
Elasticidade|Se um aumento de 2% no preço reduz a quantidade demandada em 6%, qual é o valor absoluto da elasticidade-preço aproximada?|3|0,33|4|12|Divida a variação percentual da quantidade pela do preço e tome o módulo: 6/2 = 3.
Contas nacionais|O valor do pão final já inclui a farinha comprada pela padaria. Qual problema é evitado ao somar apenas os bens finais nesse exemplo?|Dupla contagem|Sazonalidade|Deflação monetária|Desemprego friccional|Somar o valor integral da farinha ao valor do pão contaria o insumo duas vezes.
Custos|Uma pequena empresa pode investir em um curso ou em um novo equipamento, mas não em ambos. O que representa o custo de oportunidade de escolher o curso?|O benefício líquido da alternativa sacrificada|A soma dos preços das duas opções|A quantidade de fornecedores|O preço médio do mercado|O custo de oportunidade é o valor da melhor alternativa renunciada.
# Educação|educacao-saude-1|Vunesp
Avaliação|Qual prática exemplifica avaliação formativa durante o aprendizado?|Dar retorno sobre uma atividade e orientar sua revisão|Classificar estudantes apenas na última prova|Registrar exclusivamente a presença|Selecionar material pelo custo de impressão|A avaliação formativa produz informações para ajustar o ensino e apoiar o progresso.
Planejamento pedagógico|Uma aula tem por objetivo comparar argumentos. Que tarefa se alinha diretamente ao objetivo?|Confrontar duas justificativas e explicitar semelhanças e diferenças|Copiar os títulos do livro|Nomear a capa do material|Medir o tempo entre as aulas|A tarefa exige a ação de comparação descrita no objetivo.
Inclusão|Um material de aula contém instruções apenas como imagem. Qual mudança reduz a barreira a estudantes que usam leitores de tela?|Fornecer as instruções em texto acessível|Aumentar somente a saturação da imagem|Converter a imagem para um arquivo maior|Mudar apenas o nome do arquivo|Texto acessível permite que a tecnologia assistiva leia as instruções.
Aprendizagem|Qual atividade envolve recuperação ativa da memória?|Responder sem consultar e conferir o resultado depois|Reler a mesma frase sem tentar recordá-la|Aumentar o tamanho da fonte sem ler|Organizar as capas dos cadernos|Recuperação ativa exige tentar recordar a informação antes de consultá-la.
# Comunicação|administrativa-1|Vunesp
Linguagem simples|Qual versão dá uma instrução mais clara para o cidadão?|Envie o comprovante pelo formulário até as 18h de sexta.|Providencie a remessa em momento oportuno.|Atenda às providências cabíveis pro futuro.|O encaminhamento será concernente à tramitação.|A primeira redação especifica ação, canal e prazo.
Acessibilidade|Uma imagem informa o horário de funcionamento. O que deve constar no texto alternativo?|As informações de horário que a imagem comunica|Apenas a palavra “imagem”|A descrição da marca do monitor|Nenhum texto, mesmo sem horário escrito em outro local|O texto alternativo deve transmitir o conteúdo informativo que seria perdido sem a imagem.
Comunicação pública|Um aviso tem endereço, horário e orientação de atendimento. Qual informação merece aparecer no início?|A ação que o destinatário precisa realizar|A descrição da fonte tipográfica|A lista completa de quem revisou o aviso|O histórico de versões do editor|A informação prioritária responde prontamente ao que o leitor precisa fazer.
# Arquivologia|tribunais-1|Cebraspe
Descrição|Uma descrição arquivística pode ajudar o usuário a localizar um conjunto documental.|Certo|A descrição registra contexto e características que permitem identificar e recuperar documentos.
Preservação|Digitalizar um documento equivale automaticamente a garantir sua preservação digital permanente.|Errado|Preservação digital exige cuidados contínuos, como integridade, cópias, formatos e acesso.
Classificação|Documentos produzidos por atividades distintas precisam ser classificados apenas pela cor da pasta.|Errado|Critérios arquivísticos consideram contexto, funções e atividades, não apenas apresentação física.
# Ética no Serviço Público|administrativa-1|FGV
Conflitos de interesses|Um servidor deve avaliar propostas e percebe que uma empresa candidata pertence a familiar próximo. Qual primeira medida protege a imparcialidade?|Comunicar o conflito e seguir o procedimento de impedimento aplicável|Omitir o vínculo para evitar atraso|Avaliar sozinho e descartar o registro|Pedir que a empresa mantenha o vínculo em segredo|Comunicar o conflito permite análise e adoção das salvaguardas do órgão.
Transparência|Qual conduta facilita a verificação do motivo de uma decisão administrativa?|Registrar critérios e fundamentos usados na decisão|Apagar registros após comunicar o resultado|Comunicar a decisão sem identificação de procedimentos|Explicar apenas a pessoas escolhidas ao acaso|O registro fundamentado permite acompanhamento, responsabilização e controle.
Atendimento ao cidadão|Diante de solicitações equivalentes, qual prática favorece a impessoalidade?|Aplicar os mesmos critérios objetivos a todas|Priorizar conhecidos sem norma aplicável|Modificar critérios conforme afinidade|Ignorar pedidos recebidos por canal válido|Critérios objetivos e uniformes reduzem favorecimentos indevidos.
# Direito Constitucional|tribunais-1|FGV|Constituição Federal|https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm
Princípios fundamentais~Art. 1º, V|Ao discutir o fundamento que protege a coexistência de correntes políticas distintas, uma aluna cita o artigo 1º. Qual fundamento se encaixa?|Pluralismo político|Defesa da paz|Independência nacional|Desenvolvimento nacional|O pluralismo político reconhece a diversidade de correntes e consta da lista de fundamentos da República.
Princípios fundamentais~Art. 2º|Qual relação entre os Poderes federais é prevista pela Constituição?|Autonomia recíproca com atuação harmônica|Subordinação do Judiciário ao Senado|Direção do Legislativo pelo Executivo|Fusão institucional entre Executivo e Judiciário|O dispositivo combina independência com harmonia entre os três Poderes.
Princípios fundamentais~Art. 3º, III|Uma proposta busca reduzir as desigualdades entre regiões do país. Em que categoria constitucional se enquadra esse propósito?|Objetivo fundamental da República|Condição de elegibilidade|Direito de nacionalidade|Forma de perda do mandato|A redução das desigualdades sociais e regionais integra os objetivos fundamentais previstos no artigo 3º.
Direitos políticos~Art. 14, III|Qual mecanismo constitucional permite que a população apresente propostas legislativas conforme os requisitos legais?|Iniciativa popular|Referendo|Plebiscito|Veto|A iniciativa popular permite apresentar propostas. Plebiscito e referendo são mecanismos de consulta.
Poder Legislativo~Art. 44|Que órgãos formam, juntos, o Congresso Nacional?|Câmara dos Deputados e Senado Federal|Câmara dos Deputados e Supremo Tribunal Federal|Senado Federal e Tribunal de Contas da União|Câmara dos Deputados e Conselho Nacional de Justiça|O Congresso é bicameral e inclui a Câmara dos Deputados e o Senado Federal.
Organização do Estado~Art. 18, § 1º|Qual cidade a Constituição identifica como Capital Federal?|Brasília|Rio de Janeiro|São Paulo|Salvador|O parágrafo primeiro do artigo 18 identifica Brasília como Capital Federal.
Administração Pública~Art. 37, caput|Um manual interno sustenta que os princípios do caput do artigo 37 só alcançam a administração direta do Executivo federal. Julgue a afirmação.|Errado|A regra também abrange a administração indireta, os diferentes Poderes e os demais entes políticos.
Poder Legislativo~Art. 60, § 2º|Uma PEC foi aprovada em somente um turno no Senado. Essa votação, sozinha, conclui a deliberação naquela Casa?|Não. São necessários dois turnos em cada Casa.|Sim, desde que haja maioria simples.|Sim, se já tiver sido aprovada uma vez na Câmara.|Não, porque toda PEC exige três turnos no Senado.|A Constituição exige duas votações em cada Casa, com aprovação por três quintos dos respectivos membros em cada turno.
Poder Legislativo~Art. 60, § 1º|Durante a vigência de intervenção federal, é possível aprovar emenda à Constituição segundo o artigo 60?|Não, a Constituição impede emendas durante esse período.|Sim, se o plenário votar em sessão secreta.|Sim, se o autor for o Presidente da República.|Sim, mediante autorização de um tribunal regional.|A intervenção federal é uma das circunstâncias em que a Constituição impede a emenda.
# Direito Administrativo|juridica-1|FCC|Lei 9.784/1999|https://www.planalto.gov.br/ccivil_03/leis/l9784.htm
Processo administrativo~Art. 1º, § 1º|Um órgão do Judiciário da União está praticando atos de gestão interna. A Lei 9.784/1999 inclui a atuação administrativa desse órgão em seu âmbito de aplicação.|Certo|A lei alcança órgãos federais do Legislativo e do Judiciário quando exercem função administrativa.
Processo administrativo~Art. 2º, parágrafo único, XIII|Um órgão federal adota uma interpretação administrativa nova e quer aplicá-la retroativamente. Qual critério legal incide?|A nova interpretação administrativa tem aplicação retroativa vedada.|A retroatividade é obrigatória em todo caso.|A retroatividade depende exclusivamente da vontade do servidor.|O critério se aplica apenas às decisões judiciais.|A lei federal de processo administrativo veda a aplicação retroativa de nova interpretação.
Atos administrativos~Art. 50, § 1º|Ao decidir um recurso, a autoridade pode adotar os fundamentos de um parecer prévio. O que ocorre com esses fundamentos se adotados expressamente?|Passam a integrar a decisão.|Ficam automaticamente sem valor.|Convertem a decisão em sentença judicial.|Substituem a necessidade de clareza da motivação.|A motivação por remissão é possível quando a decisão adota os fundamentos identificáveis do parecer.
Processo administrativo~Art. 51, § 1º|Três interessados participam de um processo federal. Um deles formaliza desistência. A desistência extingue automaticamente os pedidos dos outros.|Errado|Havendo vários interessados, a desistência alcança apenas quem a manifestou.
Atos administrativos~Art. 53|Um ato administrativo federal apresenta vício de legalidade. Que instituto corresponde à retirada do ato por esse fundamento?|Anulação|Revogação por oportunidade|Delegação|Homologação|A anulação se vincula à ilegalidade. A revogação considera conveniência ou oportunidade, observados os limites legais.
Atos administrativos~Art. 54, § 1º|Em um ato com efeitos patrimoniais contínuos, qual evento inicia a contagem do prazo de decadência previsto no artigo 54?|Recebimento do primeiro pagamento|Encerramento do exercício financeiro|Recebimento do último pagamento|Publicação da lei de orçamento|Para efeitos patrimoniais contínuos, a própria lei toma a primeira percepção financeira como marco inicial.
Atos administrativos~Art. 55|Um ato federal tem falha corrigível. A correção não causa dano ao interesse público nem prejuízo a terceiros. Qual medida a lei admite?|Convalidação pela Administração|Revogação obrigatória|Renúncia à competência|Suspensão automática por prazo indeterminado|A convalidação pode sanar defeitos corrigíveis nessas condições.
Recursos administrativos~Art. 56, § 1º|A quem é inicialmente dirigido o recurso previsto na Lei 9.784/1999?|À autoridade que proferiu a decisão|Diretamente ao chefe do Poder Executivo em qualquer caso|Ao tribunal eleitoral|À unidade que efetuou o protocolo inicial|A autoridade que decidiu tem a oportunidade de reconsiderar. Se não o fizer no prazo legal, encaminha o recurso à instância superior.
Recursos administrativos~Art. 59|Sem regra legal específica, qual o prazo para interpor o recurso administrativo federal contado da ciência ou divulgação oficial da decisão?|Dez dias|Cinco dias|Trinta dias|Sessenta dias|O artigo 59 fixa dez dias como regra geral para a interposição.
`;

export async function seedEditorial(tx) {
  let context;
  for (const line of corpus.trim().split('\n')) {
    if (line.startsWith('# ')) {
      context = line.slice(2).split('|');
      continue;
    }
    const [subject,contest,board,standard,sourceUrl = ''] = context;
    const [topicField,prompt,correct,...rest] = line.split('|');
    const [topic,article] = topicField.split('~');
    const explanation = rest.pop();
    const key = fingerprint(prompt);
    const options = rest.length ? [correct,...rest] : ['Certo','Errado'];
    if (rest.length && options.length !== 4 || !rest.length && !options.includes(correct) || !explanation) {
      throw new Error('Questão editorial inválida: ' + prompt);
    }
    if (rest.length) {
      const shift = Number.parseInt(key.slice(0,2),16) % options.length;
      options.push(...options.splice(0,shift));
    }
    const kind = rest.length ? 'multiple' : 'boolean';
    const style = kind === 'boolean' ? 'Cebraspe' : board;
    const source = standard || 'Banco autoral APROVADOS 2.0';
    await tx.run(`INSERT INTO questions
      (id,prompt,alternatives,solution,explanation,subject,topic,contest,difficulty,kind,source,origin,status,fingerprint,license,reviewed_at,style_board,reference,source_url)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`,
      'ed-' + key.slice(0,20),prompt,JSON.stringify(options),options.indexOf(correct),explanation,subject,topic,contest,
      kind === 'boolean' || standard ? 'Média' : 'Fácil',kind,source,'authorial','published',key,'Conteúdo autoral do projeto',
      Date.UTC(2026,11,7,12),style,article ? standard + ', ' + article : '',sourceUrl);
  }
}
