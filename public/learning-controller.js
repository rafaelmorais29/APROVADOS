import { bots,campaigns,challenges,exams,keyView,missions,nextStudy,gameSpotlight } from './learning.js';
import { options,state } from './views.js';

export const learningRoutes={'treino-ia':'jogar','central-desafios':'jogar',missoes:'perfil',campanhas:'concursos',
  gabaritos:'concursos',gabarito:'concursos','editar-gabarito':'perfil'};
export function bindLearning({api,go,ensureSession,render,toast}) {
  let formats=[];
  async function launch(body) {
    if (!await ensureSession()) return;
    const result=await api('/bot-games','POST',body);
    if (result.resumed) toast('Retomando a partida em andamento.');
    go('duelo/'+result.id);
  }
  const actions={
    'learning-enter':async()=>{if (await ensureSession()) await render();},
    'bot-random':()=>launch({random:true}),
    'bot-rematch':target=>launch({rematch:target.dataset.id}),
    async 'challenge-launch'(target) {
      if (!await ensureSession()) return;
      const result=await api('/challenge-play/'+target.dataset.id,'POST');
      go('sessao/'+result.id);
    }
  };
  const forms={
    'bot-start':launch,
    'exam-library'(body) {
      go('gabaritos?'+new URLSearchParams(Object.entries(body).filter(([,value])=>value)));
    },
    async 'key-revise'(body) {
      const accepted=body.accepted.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean).map(value=>'ABCDEF'.indexOf(value));
      const alternatives=body.alternatives?body.alternatives.split(/\r?\n/):[];
      await api('/admin/questions/'+body.id+'/key','POST',{...body,accepted,alternatives,
        steps:body.steps.split(/\r?\n/).map(item=>item.trim()).filter(Boolean),validated:body.validated==='on'});
      toast('Gabarito revisado e versão anterior preservada.');
      await render();
    }
  };
  function change(target) {
    if (target.form?.dataset.form!=='bot-start') return;
    const catalog=state.catalog;
    if (target.name==='format') {
      const format=formats.find(item=>item.id===target.value);
      for (const key of ['count','seconds']) {
        const control=target.form.elements[key];
        control.readOnly=Boolean(format?.[key]);
        if (format?.[key]) control.value=format[key];
      }
      for (const key of ['subject','board','contest']) target.form.elements[key].required=format?.require===key;
      const info=target.form.querySelector('[data-bot-format-info]');
      const conditions={mixed:'Use o banco completo ou filtros que incluam mais de uma disciplina.',subject:'Escolha uma disciplina.',
        board:'Escolha uma banca.',contest:'Escolha um concurso com questões cadastradas.'};
      const ruleNotes={accuracy:'A pontuação depende dos acertos.',perfect:'O primeiro erro elimina o participante.',elimination:'O primeiro erro elimina o participante.',
        progressive:'A rodada avança do fácil ao difícil. Deixe o nível de dificuldade em aberto.'};
      if(info) info.textContent=[conditions[format?.require],ruleNotes[format?.rules]].filter(Boolean).join(' ')||
        (format?.count||format?.seconds?'Este formato tem duração ou quantidade definida.':'Escolha a quantidade e o tempo da sua partida.');
    }
    if (target.name==='contest') {
      const contest=catalog.contests.find(row=>row.id===target.value);
      target.form.elements.position.innerHTML=options(contest?.positions ?? catalog.positions ?? [],'','Todos os cargos');
    }
    if (target.name==='subject') {
      const matching=catalog.topics.filter(row=>!target.value||row.subject===target.value).map(row=>row.topic);
      target.form.elements.topic.innerHTML=options([...new Set(matching)],'','Todos os assuntos');
    }
  }
  async function view(section,path,params) {
    if (section==='treino-ia') {
      const data=await api('/bot-games');
      formats=data.formats;
      return bots(data);
    }
    if (section==='central-desafios') return challenges(await api('/challenge-play'),params.get('categoria'));
    if (section==='missoes') return missions(state.user ? await api('/challenges') : null,params.get('categoria'));
    if (section==='campanhas') return campaigns(state.user ? await api('/campaigns') : null);
    if (section==='gabaritos') {
      const [data,questions]=await Promise.all([api('/exams?'+params),api('/questions?'+params)]);
      return exams(data,params,questions);
    }
    return keyView(await api('/questions/'+encodeURIComponent(path.split('/')[1])+'/key'),section==='editar-gabarito'&&['editor','admin'].includes(state.user?.role));
  }
  async function spotlight() {
    const [guide,missionsData]=await Promise.all([api('/study-guide'),state.user?api('/challenges'):null]);
    return nextStudy(guide,missionsData);
  }
  return {actions,forms,change,view,spotlight,gameSpotlight};
}
