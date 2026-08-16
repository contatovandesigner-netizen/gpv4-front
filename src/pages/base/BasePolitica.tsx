import { useCallback, useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  BasePoliticaService,
  type PaginaBase,
  type RegistroBase,
  type SecaoBase,
} from "../../services/base/basePoliticaService";

const secoes: Array<{ rota: string; titulo: string; secao?: SecaoBase }> = [
  { rota: "/base-estrategica", titulo: "Visão global" },
  { rota: "/base-estrategica/pessoas", titulo: "Estrutura de Pessoal", secao: "pessoas" },
  { rota: "/base-estrategica/publicos", titulo: "Cadastros públicos", secao: "publicos" },
  { rota: "/base-estrategica/estrutura", titulo: "Estrutura interna", secao: "estrutura" },
  { rota: "/base-estrategica/eleitores", titulo: "Eleitores", secao: "eleitores" },
  { rota: "/base-estrategica/nucleos", titulo: "Núcleos de Base", secao: "nucleos" },
];

const letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const fmt = (valor: unknown) => Number(valor ?? 0).toLocaleString("pt-BR");
const texto = (valor: unknown) => valor === null || valor === undefined || valor === "" ? "—" : String(valor);

export default function BasePoliticaPage() {
  const { pathname } = useLocation();
  const emNucleos = pathname.startsWith("/base-estrategica/nucleos");
  const emEleitores = pathname.startsWith("/base-estrategica/eleitores");
  const emEstrutura = pathname.startsWith("/base-estrategica/estrutura");
  const emPublicos = pathname.startsWith("/base-estrategica/publicos");
  const emPessoas = pathname.startsWith("/base-estrategica/pessoas");
  const tipoPublico = pathname.endsWith("/colaboradores") ? "COLABORADOR" : pathname.endsWith("/apoiadores") ? "APOIADOR" : undefined;
  const tipoTerritorial = pathname.endsWith("/bairros") ? "BAIRRO" : pathname.endsWith("/condominios") ? "CONDOMINIO" : pathname.endsWith("/areas-rurais") ? "AREA_RURAL" : undefined;
  const tipoNucleo = emNucleos ? tipoTerritorial : undefined;
  const tipoEleitor = emEleitores ? tipoTerritorial : undefined;
  const atual = emNucleos ? secoes.find((item)=>item.secao==="nucleos")! : emEleitores ? secoes.find((item)=>item.secao==="eleitores")! : emEstrutura ? secoes.find((item)=>item.secao==="estrutura")! : emPublicos ? secoes.find((item)=>item.secao==="publicos")! : emPessoas ? secoes.find((item)=>item.secao==="pessoas")! : secoes.find((item) => item.rota === pathname) ?? secoes[0];

  return (
    <main className="gp-responsive-page gp-base-estrategica" style={s.page}>
      <header style={s.hero}>
        <div>
          <span style={s.eyebrow}>GPV4 · Inteligência consolidada no banco</span>
          <h1 style={s.title}>Base Estratégica</h1>
          <p style={s.muted}>Visão executiva global e cadastros independentes. O front-end apenas consulta e apresenta a verdade registrada.</p>
        </div>
        <Link to="/dashboard" style={s.backDashboard}>← Voltar para a Dashboard</Link>
      </header>

      <nav style={s.nav} aria-label="Áreas da Base Estratégica">
        {secoes.map((item) => (
          <Link key={item.rota} to={item.rota} style={{ ...s.navLink, ...(item.rota === atual.rota ? s.navActive : {}) }}>
            {item.titulo}
          </Link>
        ))}
      </nav>

      {pathname === "/base-estrategica/nucleos" ? <NucleosHub /> : pathname === "/base-estrategica/eleitores" ? <EleitoresHub /> : pathname === "/base-estrategica/estrutura" ? <EstruturaHub /> : pathname === "/base-estrategica/publicos" ? <PublicosHub /> : pathname === "/base-estrategica/pessoas" ? <PessoasHub /> : tipoEleitor ? <EleitoresTerritoriais tipo={tipoEleitor} /> : tipoPublico ? <Diretorio titulo={tipoPublico === "COLABORADOR" ? "Colaboradores Públicos" : "Apoiadores Públicos"} secao="publicos" tipoPublicoFixo={tipoPublico} /> : pathname.endsWith("/roles-ativas") ? <Diretorio titulo="Roles Ativas" secao="estrutura" situacaoRolesFixa="ATIVAS" /> : pathname.endsWith("/roles-inativas") ? <Diretorio titulo="Roles Inativas" secao="estrutura" situacaoRolesFixa="INATIVAS" /> : atual.secao ? <Diretorio titulo={tipoNucleo ? tituloTipoNucleo(tipoNucleo) : pathname === "/base-estrategica/pessoas/todas" ? "Cadastro Geral de Pessoas" : atual.titulo} secao={atual.secao} tipoNucleo={tipoNucleo} /> : <VisaoGlobal />}
    </main>
  );
}

function tituloTipoNucleo(tipo:string){return tipo==="BAIRRO"?"Núcleos de Bairros":tipo==="CONDOMINIO"?"Núcleos de Condomínios":"Núcleos de Áreas Rurais";}

function tituloTipoEleitor(tipo:string){return tipo==="BAIRRO"?"Eleitores de Bairros":tipo==="CONDOMINIO"?"Eleitores de Condomínios":"Eleitores de Áreas Rurais";}

function PessoasHub(){
  const modulos=[
    {rota:"/base-estrategica/pessoas/todas",tipo:"VISÃO CONSOLIDADA",titulo:"Cadastro Geral de Pessoas",texto:"Pesquisa única das identidades que possuem participação ou atividade registrada no GPV4."},
  ];
  return <section style={s.panel}><Cabecalho titulo="Estrutura de Pessoal" subtitulo="Consulta consolidada das pessoas com participação ou atividade registrada no GPV4." acao={()=>location.reload()}/>
    <div style={s.nucleoModuleGrid}>{modulos.map(m=><Link key={m.titulo} to={m.rota} style={s.nucleoModuleCard}><span style={s.moduleType}>{m.tipo}</span><strong>{m.titulo}</strong><p>{m.texto}</p><span style={s.moduleAccess}>Acessar módulo →</span></Link>)}</div>
    <p style={s.note}>Roles ativas e inativas permanecem exclusivamente na Estrutura Interna. Cadastros Públicos, Eleitores e Núcleos de Base continuam em seus módulos próprios. Cada pessoa mantém uma identidade única no banco.</p>
  </section>;
}

function PublicosHub(){
  const modulos=[
    {rota:"/base-estrategica/publicos/colaboradores",tipo:"COLABORADOR",titulo:"Colaboradores Públicos",texto:"Cadastros de colaboradores realizados pela jornada pública."},
    {rota:"/base-estrategica/publicos/apoiadores",tipo:"APOIADOR",titulo:"Apoiadores Públicos",texto:"Cadastros de apoiadores realizados pela jornada pública."},
  ];
  return <section style={s.panel}><Cabecalho titulo="Cadastros Públicos" subtitulo="Consulte separadamente colaboradores e apoiadores cadastrados pela jornada pública." acao={()=>location.reload()}/>
    <div style={s.nucleoModuleGrid}>{modulos.map(m=><Link key={m.tipo} to={m.rota} style={s.nucleoModuleCard}><span style={s.moduleType}>{m.tipo}</span><strong>{m.titulo}</strong><p>{m.texto}</p><span style={s.moduleAccess}>Acessar módulo →</span></Link>)}</div>
    <p style={s.note}>O cadastro público não cria role interna. O e-mail permanece como chave para uma futura indicação formal.</p>
  </section>;
}

function EstruturaHub(){
  const modulos=[
    {rota:"/base-estrategica/estrutura/roles-ativas",tipo:"ATIVAS",titulo:"Roles Ativas",texto:"Pessoas que atualmente possuem responsabilidade ativa na estrutura do GPV4."},
    {rota:"/base-estrategica/estrutura/roles-inativas",tipo:"INATIVAS",titulo:"Roles Inativas",texto:"Histórico de pessoas com vínculos encerrados, inativos ou revogados."},
  ];
  return <section style={s.panel}><Cabecalho titulo="Estrutura Interna" subtitulo="Consulte separadamente os vínculos atuais e o histórico da estrutura do GPV4." acao={()=>location.reload()}/>
    <div style={s.nucleoModuleGrid}>{modulos.map(m=><Link key={m.tipo} to={m.rota} style={s.nucleoModuleCard}><span style={s.moduleType}>{m.tipo}</span><strong>{m.titulo}</strong><p>{m.texto}</p><span style={s.moduleAccess}>Acessar módulo →</span></Link>)}</div>
    <p style={s.note}>Ao abrir uma pessoa, são mostrados somente dados úteis para decisão, preservando os detalhes técnicos exclusivamente no banco.</p>
  </section>;
}

function EleitoresHub(){
  const modulos=[
    {rota:"/base-estrategica/eleitores/bairros",titulo:"Eleitores de Bairros",texto:"Consulta por bairro ou visão total dos eleitores vinculados a bairros.",tipo:"BAIRRO"},
    {rota:"/base-estrategica/eleitores/condominios",titulo:"Eleitores de Condomínios",texto:"Consulta por condomínio ou visão total dos eleitores vinculados a condomínios.",tipo:"CONDOMINIO"},
    {rota:"/base-estrategica/eleitores/areas-rurais",titulo:"Eleitores de Áreas Rurais",texto:"Consulta por área rural ou visão total dos eleitores vinculados às áreas rurais.",tipo:"AREA_RURAL"},
  ];
  return <section style={s.panel}>
    <Cabecalho titulo="Eleitores" subtitulo="Escolha a estrutura territorial. Cada consulta carrega somente 20 cadastros por página." acao={()=>location.reload()} />
    <div style={s.nucleoModuleGrid}>{modulos.map(m=><Link key={m.tipo} to={m.rota} style={s.nucleoModuleCard}>
      <span style={s.moduleType}>{m.tipo.replace("AREA_RURAL","ÁREA RURAL")}</span><strong>{m.titulo}</strong><p>{m.texto}</p><span style={s.moduleAccess}>Acessar módulo →</span>
    </Link>)}</div>
    <p style={s.note}>Eleitores são registros para contato e projeção futura. Eles não recebem acesso, role ou atuação interna por este módulo.</p>
  </section>;
}

function EleitoresTerritoriais({tipo}:{tipo:string}){
  const singular=tipo==="BAIRRO"?"bairro":tipo==="CONDOMINIO"?"condomínio":"área rural";
  const [cidade,setCidade]=useState<RegistroBase|null>(null);
  const [territorios,setTerritorios]=useState<RegistroBase[]>([]);
  const [territorioId,setTerritorioId]=useState("");
  const [buscaDigitada,setBuscaDigitada]=useState(""); const [busca,setBusca]=useState("");
  const [inicial,setInicial]=useState(""); const [pagina,setPagina]=useState(1);
  const [resultado,setResultado]=useState<PaginaBase|null>(null); const [detalhe,setDetalhe]=useState<RegistroBase|null>(null); const [erro,setErro]=useState("");

  useEffect(()=>{void BasePoliticaService.pesquisarCidades("Sebastiao").then(xs=>setCidade(xs.find(x=>String(x.nome).toLowerCase().includes("sebastiao"))??xs[0]??null)).catch(e=>setErro(e instanceof Error?e.message:"Falha ao carregar a cidade."));},[]);
  useEffect(()=>{if(!cidade)return;void BasePoliticaService.listarTerritoriosEleitores(tipo,String(cidade.cidade_id)).then(setTerritorios).catch(e=>setErro(e instanceof Error?e.message:"Falha ao carregar os territórios."));},[cidade,tipo]);
  const carregar=useCallback(async()=>{setErro("");try{setResultado(await BasePoliticaService.pesquisarEleitoresTerritorio(tipo,territorioId,busca,pagina,inicial));}catch(e){setErro(e instanceof Error?e.message:"Falha ao pesquisar eleitores.");}},[tipo,territorioId,busca,pagina,inicial]);
  useEffect(()=>{void carregar();},[carregar]);
  function pesquisar(e:FormEvent){e.preventDefault();setPagina(1);setInicial("");setBusca(buscaDigitada);}
  async function abrir(item:RegistroBase){setErro("");try{setDetalhe(await BasePoliticaService.detalheEleitor(String(item.eleitor_id)));}catch(e){setErro(e instanceof Error?e.message:"Falha ao abrir o cadastro.");}}
  const totalPaginas=Math.max(1,Math.ceil((resultado?.total??0)/20));
  return <section style={s.panel}>
    <Cabecalho titulo={tituloTipoEleitor(tipo)} subtitulo={`Selecione um ${singular} ou consulte todos. A leitura permanece limitada a 20 registros por página.`} acao={carregar}/>
    <label style={s.initialFilter}>Filtrar por {singular}
      <select style={s.select} value={territorioId} onChange={e=>{setTerritorioId(e.target.value);setPagina(1);}}>
        <option value="">Todos os eleitores desta estrutura</option>
        {territorios.map(t=><option key={String(t.territorio_id)} value={String(t.territorio_id)}>{texto(t.nome)} ({fmt(t.total_eleitores)})</option>)}
      </select>
    </label>
    <form style={s.searchBar} onSubmit={pesquisar}><input style={s.input} value={buscaDigitada} onChange={e=>setBuscaDigitada(e.target.value)} placeholder="Pesquisar por nome ou telefone"/><button style={s.primary}>Pesquisar</button></form>
    <label style={s.initialFilter}>Nome iniciado por<select style={s.select} value={inicial} onChange={e=>{setInicial(e.target.value);setBusca("");setBuscaDigitada("");setPagina(1);}}><option value="">Todas as letras</option>{letras.map(l=><option key={l} value={l}>{l}</option>)}</select></label>
    {erro?<Aviso mensagem={erro}/>:null}
    <div style={s.list}>{(resultado?.registros??[]).map((item,i)=><button key={String(item.eleitor_id??i)} style={s.row} onClick={()=>void abrir(item)}><span><strong style={s.gold}>{texto(item.full_name)}</strong><small style={s.rowSub}>{texto(item.territorio_nome)} · {texto(item.phone)}</small></span><span style={s.rowMeta}>{texto(item.status)}</span></button>)}{resultado&&resultado.registros.length===0?<Aviso mensagem="Nenhum eleitor encontrado para os filtros informados."/>:null}</div>
    <div style={s.pagination}><button style={s.secondary} disabled={pagina<=1} onClick={()=>setPagina(p=>p-1)}>Anterior</button><span>Página {pagina} de {totalPaginas} · {fmt(resultado?.total)} registros</span><button style={s.secondary} disabled={pagina>=totalPaginas} onClick={()=>setPagina(p=>p+1)}>Próxima</button></div>
    {detalhe?<Dossie dados={detalhe} onClose={()=>setDetalhe(null)}/>:null}
  </section>;
}

function NucleosHub(){
  const modulos=[
    {rota:"/base-estrategica/nucleos/bairros",titulo:"Núcleos de Bairros",texto:"Bases locais organizadas para atuação nos bairros.",tipo:"BAIRRO"},
    {rota:"/base-estrategica/nucleos/condominios",titulo:"Núcleos de Condomínios",texto:"Bases locais organizadas para atuação nos condomínios.",tipo:"CONDOMINIO"},
    {rota:"/base-estrategica/nucleos/areas-rurais",titulo:"Núcleos de Áreas Rurais",texto:"Bases locais organizadas para atuação nas áreas rurais.",tipo:"AREA_RURAL"},
  ];
  return <section style={s.panel}><Cabecalho titulo="Núcleos de Base" subtitulo="Selecione o tipo territorial para criar, organizar e acompanhar suas bases." acao={()=>location.reload()} />
    <div style={s.nucleoModuleGrid}>{modulos.map(m=><Link key={m.tipo} to={m.rota} style={s.nucleoModuleCard}>
      <span style={s.moduleType}>{m.tipo.replace("AREA_RURAL","ÁREA RURAL")}</span><strong>{m.titulo}</strong><p>{m.texto}</p><span style={s.moduleAccess}>Acessar módulo →</span>
    </Link>)}</div>
    <ResumoGlobalNucleos />
  </section>;
}

function ResumoGlobalNucleos(){
  const [dados,setDados]=useState<RegistroBase|null>(null); const [erro,setErro]=useState("");
  const carregar=useCallback(async()=>{setErro("");try{setDados(await BasePoliticaService.resumoGlobalNucleos());}catch(e){setErro(e instanceof Error?e.message:"Falha ao consultar o resumo territorial.");}},[]);
  useEffect(()=>{void carregar();},[carregar]);
  if(erro)return <Aviso mensagem={erro}/>; if(!dados)return <Aviso mensagem="Carregando inteligência territorial…"/>;
  const totais=(dados.totais??{}) as RegistroBase; const diagnostico=(dados.diagnostico_global??{}) as RegistroBase;
  const tipos=(dados.por_tipo??[]) as RegistroBase[]; const prioridades=(dados.prioridades??[]) as RegistroBase[];
  return <section style={s.executiveBlock}>
    <div style={s.intelligenceHead}><div><h3 style={s.compactTitle}>Resumo executivo de toda a estrutura territorial</h3><p style={s.intelligenceNote}>O banco reúne os pontos mais relevantes para decisão imediata dos superiores.</p></div><button style={s.secondary} onClick={carregar}>Atualizar resumo</button></div>
    <div style={s.globalSignal}><span style={{...s.signal,...corSemaforo(String(diagnostico.semaforo))}}>{texto(diagnostico.semaforo)}</span><strong>{texto(diagnostico.motivo)}</strong></div>
    <div style={s.executiveCards}><Card titulo="Núcleos ativos" valor={totais.nucleos_ativos}/><Card titulo="Coordenadores gerais" valor={totais.coordenadores_gerais}/><Card titulo="Coordenadores locais" valor={totais.coordenadores_locais}/><Card titulo="Equipe de campo" valor={totais.equipe_campo}/><Card titulo="Cadastros realizados" valor={totais.cadastros}/><Card titulo="Sem coordenador local" valor={totais.sem_coordenador_local}/><Card titulo="Sem equipe de campo" valor={totais.sem_equipe}/><Card titulo="Núcleos sem cadastro" valor={totais.sem_cadastro}/><Card titulo="Sem evidência de atuação" valor={totais.sem_evidencia}/><Card titulo="Metas atrasadas" valor={totais.metas_atrasadas}/></div>
    <h3 style={s.compactTitle}>Situação por área de atuação</h3><div style={s.typeSummaryGrid}>{tipos.map((t,i)=><article key={i} style={s.typeSummaryCard}><strong>{tituloTipoNucleo(String(t.tipo))}</strong><div style={s.metrics}><Mini rotulo="Núcleos" valor={t.nucleos}/><Mini rotulo="Coordenadores locais" valor={t.coordenadores_locais}/><Mini rotulo="Equipe de campo" valor={t.equipe}/><Mini rotulo="Cadastros" valor={t.cadastros}/><Mini rotulo="Sem coordenador" valor={t.sem_coordenador_local}/><Mini rotulo="Sem equipe" valor={t.sem_equipe}/><Mini rotulo="Sem cadastro" valor={t.sem_cadastro}/></div><div style={s.signalLine}><span style={{...s.signal,...corSemaforo(String(t.semaforo))}}>{texto(t.semaforo)}</span><small>{texto(t.motivo)} · {fmt(t.verdes)} verdes · {fmt(t.amarelos)} amarelos · {fmt(t.vermelhos)} vermelhos · {fmt(t.cinzas)} cinzas</small></div></article>)}</div>
    <h3 style={s.compactTitle}>Prioridades para decisão</h3><div style={s.priorityList}>{prioridades.map((p,i)=><article key={i} style={s.priorityRow}><div style={s.priorityHead}><div><strong style={s.tableName}>{texto(p.nucleo)}</strong><small style={s.tableSub}>{texto(p.cidade)} · {texto(p.tipo)}</small></div><span style={{...s.signal,...corSemaforo(String(p.semaforo))}}>{texto(p.semaforo)}</span></div><div style={s.priorityFacts}><div><small>Coordenador Geral de Território da cidade</small><strong>{texto(p.coordenador_geral)}</strong></div><div><small>Coordenador da Base Local</small><strong>{texto(p.coordenador_local)}</strong></div><div><small>Equipe de campo</small><strong>{fmt(p.equipe)} pessoas</strong></div><div><small>Resultado registrado</small><strong>{fmt(p.cadastros)} cadastros</strong></div></div><small style={s.signalReason}>{texto(p.motivo)}</small></article>)}</div>
    {prioridades.length===0?<Aviso mensagem="Nenhuma prioridade territorial registrada no momento."/>:null}
  </section>;
}

function VisaoGlobal() {
  const [resumo, setResumo] = useState<RegistroBase | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    setErro("");
    try { setResumo(await BasePoliticaService.resumoExecutivo()); }
    catch (e) { setErro(e instanceof Error ? e.message : "Falha ao consultar a Base Estratégica."); }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);
  if (erro) return <Aviso mensagem={erro} />;
  if (!resumo) return <Aviso mensagem="Carregando leitura executiva…" />;

  const estrutura = (resumo.estrutura_atual ?? {}) as RegistroBase;
  const publicos = (estrutura.cadastros_publicos ?? {}) as RegistroBase;
  const interna = (estrutura.estrutura_interna ?? {}) as RegistroBase;
  const eleitores = (estrutura.eleitores ?? {}) as RegistroBase;
  const nucleos = (estrutura.nucleos_base ?? {}) as RegistroBase;
  const modulos = (resumo.inteligencia_modular ?? []) as RegistroBase[];
  const territorio = (resumo.inteligencia_territorial ?? {}) as RegistroBase;
  const semaforos = (territorio.semaforos ?? {}) as RegistroBase;
  const prioridades = (resumo.prioridades_territoriais ?? []) as RegistroBase[];
  const evolucao = (resumo.evolucao_novos_registros ?? []) as RegistroBase[];
  const barras = [
    { rotulo: "Colaboradores públicos", valor: Number(publicos.colaboradores ?? 0) },
    { rotulo: "Apoiadores públicos", valor: Number(publicos.apoiadores ?? 0) },
    { rotulo: "Pessoas com roles ativas", valor: Number(interna.roles_ativas ?? 0) },
    { rotulo: "Eleitores cadastrados", valor: Number(eleitores.total ?? 0) },
    { rotulo: "Núcleos ativos", valor: Number(nucleos.ativos ?? 0) },
  ];

  return (
    <section style={s.panel}>
      <Cabecalho titulo="Visão global" subtitulo="Estrutura, inteligências e prioridades calculadas no banco para decisão dos superiores." acao={carregar} />

      <h2 style={s.subtitle}>Estrutura atual do GPV4</h2>
      <p style={s.intelligenceNote}>As categorias são independentes e não formam um total único, porque uma mesma pessoa pode possuir mais de um vínculo.</p>
      <div style={s.executiveCards}>
        <Card titulo="Colaboradores públicos" valor={publicos.colaboradores} />
        <Card titulo="Apoiadores públicos" valor={publicos.apoiadores} />
        <Card titulo="Roles ativas" valor={interna.roles_ativas} />
        <Card titulo="Roles inativas" valor={interna.roles_inativas} />
        <Card titulo="Eleitores cadastrados" valor={eleitores.total} />
        <Card titulo="Núcleos ativos" valor={nucleos.ativos} />
      </div>

      <EstruturaBarras itens={barras} />

      <h2 style={s.subtitle}>Evolução dos novos registros</h2>
      <p style={s.intelligenceNote}>Movimento mensal registrado no banco. O gráfico não representa nota de desempenho.</p>
      <EvolucaoGlobal dados={evolucao} />

      <h2 style={s.subtitle}>Inteligência de cada módulo</h2>
      <div style={s.tableWrap}>
        <table style={s.executiveTable}>
          <thead><tr><th style={s.th}>Módulo</th><th style={s.th}>Avaliáveis</th><th style={s.th}>Em carência</th><th style={s.th}>Sem oportunidade</th><th style={s.th}>Sem dado</th><th style={s.th}>Semáforos</th></tr></thead>
          <tbody>{modulos.map((item) => {
            const sinais=(item.semaforos??{}) as RegistroBase;
            return <tr key={String(item.modulo)} style={s.tr}><td style={s.td}><strong>{texto(item.modulo).replaceAll("_"," ")}</strong></td><td style={s.td}>{fmt(item.avaliaveis)}</td><td style={s.td}>{fmt(item.em_carencia)}</td><td style={s.td}>{fmt(item.sem_oportunidade)}</td><td style={s.td}>{fmt(item.sem_dado)}</td><td style={s.td}><span style={s.signalSummary}>V {fmt(sinais.verde)} · A {fmt(sinais.amarelo)} · R {fmt(sinais.vermelho)}</span></td></tr>;
          })}</tbody>
        </table>
      </div>

      <h2 style={s.subtitle}>Inteligência territorial consolidada</h2>
      <div style={s.executiveCards}>
        <Card titulo="Núcleos avaliados" valor={territorio.nucleos_avaliados} />
        <Card titulo="Membros ativos" valor={territorio.membros_ativos} />
        <Card titulo="Cadastros realizados" valor={territorio.cadastros_feitos} />
        <Card titulo="Atividades concluídas" valor={territorio.atividades_concluidas} />
        <Card titulo="Metas concluídas" valor={territorio.metas_concluidas} />
        <Card titulo="Metas atrasadas" valor={territorio.metas_atrasadas} />
      </div>
      <div style={s.signalLine}>
        <Mini rotulo="Verdes" valor={semaforos.verde}/><Mini rotulo="Amarelos" valor={semaforos.amarelo}/><Mini rotulo="Vermelhos" valor={semaforos.vermelho}/><Mini rotulo="Sem evidência" valor={semaforos.cinza}/>
      </div>

      <h2 style={s.subtitle}>Prioridades para decisão</h2>
      <div style={s.priorityList}>{prioridades.map((item,i)=><article key={`${texto(item.nucleo)}-${i}`} style={s.priorityRow}><div style={s.priorityHead}><div><strong style={s.tableName}>{texto(item.nucleo)}</strong><small style={s.tableSub}>{texto(item.cidade)} · {texto(item.tipo_territorial)}</small></div><span style={{...s.signal,...corSemaforo(String(item.semaforo))}}>{texto(item.semaforo)}</span></div><p style={s.signalReason}>{texto(item.motivo)}</p><div style={s.metrics}><Mini rotulo="Equipe" valor={item.membros_ativos}/><Mini rotulo="Cadastros" valor={item.cadastros_feitos}/><Mini rotulo="Metas atrasadas" valor={item.metas_atrasadas}/></div></article>)}</div>
      {prioridades.length===0?<Aviso mensagem="Nenhuma prioridade territorial registrada no momento."/>:null}

      <p style={s.note}>A Base Estratégica não cria nota global nem interpreta ausência de dado como baixo desempenho. Cada módulo mantém sua própria regra e somente evidências registradas produzem avaliação.</p>
    </section>
  );
}

function EstruturaBarras({itens}:{itens:Array<{rotulo:string;valor:number}>}){
  const maior=Math.max(1,...itens.map(item=>item.valor));
  return <div style={s.barChart} role="img" aria-label="Comparação independente da estrutura atual do GPV4">{itens.map(item=><div key={item.rotulo} style={s.barRow}><span style={s.barLabel}>{item.rotulo}</span><div style={s.barTrack}><span style={{...s.barFill,width:`${Math.max(item.valor>0?4:0,(item.valor/maior)*100)}%`}}/></div><strong style={s.barValue}>{fmt(item.valor)}</strong></div>)}</div>;
}

function EvolucaoGlobal({dados}:{dados:RegistroBase[]}){
  const series=[
    {chave:"novos_colaboradores",rotulo:"Colaboradores",cor:"#e3ad20"},
    {chave:"novos_apoiadores",rotulo:"Apoiadores",cor:"#4fa77a"},
    {chave:"novos_eleitores",rotulo:"Eleitores",cor:"#5f91c9"},
    {chave:"novos_nucleos",rotulo:"Núcleos",cor:"#c96b62"},
  ];
  const maximo=Math.max(1,...dados.flatMap(d=>series.map(x=>Number(d[x.chave]??0))));
  const x=(i:number)=>dados.length<=1?50:50+(i/(dados.length-1))*650;
  const y=(v:number)=>190-(v/maximo)*145;
  return <div style={s.chartBlock}><svg viewBox="0 0 740 230" style={s.lineChart} role="img" aria-label="Novos registros mensais por categoria"><line x1="50" y1="190" x2="700" y2="190" stroke="#53645f"/><line x1="50" y1="45" x2="50" y2="190" stroke="#53645f"/>{[0,maximo].map(v=><text key={v} x="42" y={y(v)+4} textAnchor="end" fill="#b9c8c3" fontSize="11">{v}</text>)}{dados.map((d,i)=><text key={String(d.mes)} x={x(i)} y="211" textAnchor="middle" fill="#b9c8c3" fontSize="11">{String(d.mes).slice(5)}</text>)}{series.map(serie=>{const pontos=dados.map((d,i)=>`${x(i)},${y(Number(d[serie.chave]??0))}`).join(" ");return <g key={serie.chave}><polyline points={pontos} fill="none" stroke={serie.cor} strokeWidth="3"/>{dados.map((d,i)=><circle key={i} cx={x(i)} cy={y(Number(d[serie.chave]??0))} r="4" fill={serie.cor}><title>{serie.rotulo}: {fmt(d[serie.chave])} em {texto(d.mes)}</title></circle>)}</g>;})}</svg><div style={s.chartLegend}>{series.map(serie=><span key={serie.chave}><i style={{...s.legendDot,background:serie.cor}}/>{serie.rotulo}</span>)}</div></div>;
}

function Diretorio({ titulo, secao, tipoNucleo, situacaoRolesFixa, tipoPublicoFixo }: { titulo: string; secao: SecaoBase; tipoNucleo?: string; situacaoRolesFixa?: string; tipoPublicoFixo?: "COLABORADOR" | "APOIADOR" }) {
  const [buscaDigitada, setBuscaDigitada] = useState("");
  const [busca, setBusca] = useState("");
  const [inicial, setInicial] = useState("");
  const [pagina, setPagina] = useState(1);
  const [resultado, setResultado] = useState<PaginaBase | null>(null);
  const [detalhe, setDetalhe] = useState<RegistroBase | null>(null);
  const [erro, setErro] = useState("");
  const [montandoNucleo, setMontandoNucleo] = useState(false);
  const [situacaoRoles, setSituacaoRoles] = useState(situacaoRolesFixa??"ATIVAS");
  const [responsabilidade, setResponsabilidade] = useState("");

  const carregar = useCallback(async () => {
    setErro("");
    try { setResultado(secao==="estrutura" ? await BasePoliticaService.pesquisarEstruturaInterna(situacaoRoles,busca,pagina,inicial,responsabilidade) : secao==="nucleos"&&tipoNucleo ? await BasePoliticaService.pesquisarNucleosTipo(tipoNucleo,busca,pagina) : secao==="publicos"&&tipoPublicoFixo ? await BasePoliticaService.pesquisarPublicosTipo(tipoPublicoFixo,busca,pagina,inicial) : await BasePoliticaService.pesquisar(secao, busca, pagina, inicial)); }
    catch (e) { setErro(e instanceof Error ? e.message : "Falha na pesquisa."); }
  }, [secao, busca, pagina, inicial, tipoNucleo, situacaoRoles, responsabilidade, tipoPublicoFixo]);

  useEffect(() => { void carregar(); }, [carregar]);

  function pesquisar(event: FormEvent) {
    event.preventDefault();
    setPagina(1);
    setInicial("");
    setBusca(buscaDigitada);
  }

  async function abrir(item: RegistroBase) {
    setErro("");
    try {
      if (secao === "eleitores") setDetalhe(await BasePoliticaService.detalheEleitor(String(item.eleitor_id)));
      else if (secao === "nucleos") setDetalhe(await BasePoliticaService.detalheNucleo(String(item.nucleo_id)));
      else setDetalhe(await BasePoliticaService.detalhePessoa(String(item.pessoa_id)));
    } catch (e) { setErro(e instanceof Error ? e.message : "Falha ao abrir o cadastro."); }
  }

  const totalPaginas = Math.max(1, Math.ceil((resultado?.total ?? 0) / 20));
  return (
    <section style={s.panel}>
      <div style={s.sectionHead}>
        <div><h2 style={s.subtitle}>{titulo}</h2><p style={s.muted}>{descricao(secao)}</p></div>
        <div style={s.actions}>
          {secao === "nucleos" ? <button style={s.primary} onClick={() => setMontandoNucleo(true)}>Criar {titulo.replace("Núcleos de ","Núcleo de ")}</button> : null}
          <button style={s.secondary} onClick={carregar}>Atualizar</button>
        </div>
      </div>
      <form style={s.searchBar} onSubmit={pesquisar}>
        <input style={s.input} value={buscaDigitada} onChange={(e) => setBuscaDigitada(e.target.value)} placeholder={secao === "eleitores" ? "Pesquisar por nome ou telefone" : secao === "nucleos" ? "Pesquisar por Núcleo, responsável, e-mail ou telefone" : "Pesquisar por nome, e-mail ou telefone"} />
        <button style={s.primary}>Pesquisar</button>
      </form>

      {secao === "estrutura" && !situacaoRolesFixa ? <label style={s.initialFilter}>Situação das roles
        <select style={s.select} value={situacaoRoles} onChange={e=>{setSituacaoRoles(e.target.value);setPagina(1);}}>
          <option value="ATIVAS">Roles ativas</option><option value="INATIVAS">Roles inativas</option><option value="TODAS">Todas as roles</option>
        </select>
      </label> : null}

      {secao === "estrutura" ? <label style={s.initialFilter}>Responsabilidade na estrutura
        <select style={s.select} value={responsabilidade} onChange={e=>{setResponsabilidade(e.target.value);setPagina(1);}}>
          <option value="">Todas as responsabilidades</option>
          <option value="COORDENACAO_GERAL_TERRITORIO">Coordenação Geral de Território</option>
          <option value="COORDENACAO_LOCAL">Coordenação da Base Local</option>
          <option value="EQUIPE_NUCLEO">Equipe de Núcleo</option>
          <option value="GESTAO_INTERNA">Gestão e trabalhos internos</option>
        </select>
      </label> : null}

      {secao !== "nucleos" ? (
        <label style={s.initialFilter}>Nome iniciado por
          <select style={s.select} value={inicial} onChange={(e) => { setInicial(e.target.value); setBusca(""); setBuscaDigitada(""); setPagina(1); }}>
            <option value="">Todas as letras</option>
            {letras.map((letra) => <option key={letra} value={letra}>{letra}</option>)}
          </select>
        </label>
      ) : null}

      {erro ? <Aviso mensagem={erro} /> : null}
      {secao === "nucleos" ? <InteligenciaNucleos tipoNucleo={tipoNucleo} /> : null}
      <div style={s.list}>
        {(resultado?.registros ?? []).map((item, indice) => (
          <button key={String(item.pessoa_id ?? item.eleitor_id ?? item.nucleo_id ?? indice)} style={s.row} onClick={() => void abrir(item)}>
            <span><strong style={s.gold}>{texto(item.full_name ?? item.nome)}</strong><small style={s.rowSub}>{linhaSecundaria(secao, item)}</small></span>
            <span style={s.rowMeta}>{linhaMeta(secao, item)}</span>
          </button>
        ))}
        {resultado && resultado.registros.length === 0 ? <Aviso mensagem="Nenhum cadastro encontrado para os filtros informados." /> : null}
      </div>

      <div style={s.pagination}>
        <button style={s.secondary} disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>Anterior</button>
        <span>Página {pagina} de {totalPaginas} · {fmt(resultado?.total)} registros</span>
        <button style={s.secondary} disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => p + 1)}>Próxima</button>
      </div>
      {detalhe ? secao === "nucleos" ? <DetalheVisualNucleo dados={detalhe} onClose={() => setDetalhe(null)} /> : secao === "eleitores" ? <Dossie dados={detalhe} onClose={() => setDetalhe(null)} /> : <DossiePessoa dados={detalhe} onClose={() => setDetalhe(null)} /> : null}
      {montandoNucleo ? <MontagemNucleo tipoFixo={tipoNucleo} onClose={() => { setMontandoNucleo(false); void carregar(); }} /> : null}
    </section>
  );
}

function InteligenciaNucleos({tipoNucleo}:{tipoNucleo?:string}) {
  const [dados, setDados] = useState<PaginaBase | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    setErro("");
    try { setDados(tipoNucleo ? await BasePoliticaService.inteligenciaNucleosTipo(tipoNucleo) : await BasePoliticaService.inteligenciaNucleos()); }
    catch (e) { setErro(e instanceof Error ? e.message : "Falha ao consultar a inteligência dos Núcleos."); }
  }, [tipoNucleo]);

  useEffect(() => { void carregar(); }, [carregar]);

  return <section style={s.intelligenceBlock}>
    <div style={s.intelligenceHead}>
      <div><h3 style={s.compactTitle}>Inteligência dos Núcleos</h3><p style={s.intelligenceNote}>Resultados objetivos registrados no banco. O motivo explica cada semáforo.</p></div>
      <button type="button" style={s.secondary} onClick={carregar}>Atualizar inteligência</button>
    </div>
    {erro ? <Aviso mensagem={erro}/> : null}
    <div style={s.tableScroll}>
      <table style={s.intelligenceTable}>
        <thead><tr>
          <th style={s.th}>Núcleo</th><th style={s.th}>Equipe</th><th style={s.th}>Atividades</th>
          <th style={s.th}>Cadastros</th><th style={s.th}>Metas</th><th style={s.th}>Desempenho</th>
          <th style={s.th}>Atuação comprovada</th>
        </tr></thead>
        <tbody>{(dados?.registros ?? []).map((item, indice) => <tr key={`${texto(item.nome)}-${indice}`} style={s.tr}>
          <td style={s.td}><strong style={s.tableName}>{texto(item.nome)}</strong><small style={s.tableSub}>{texto(item.cidade)} · {texto(item.tipo_territorial)}</small></td>
          <td style={s.td}>{fmt(item.membros_ativos)} membros</td>
          <td style={s.td}><strong>{fmt(item.atividades_concluidas)}</strong> concluídas<small style={s.tableSub}>{fmt(item.atividades_abertas)} abertas · {fmt(item.atividades_atrasadas)} atrasadas</small></td>
          <td style={s.td}><strong>{fmt(item.cadastros_feitos)}</strong></td>
          <td style={s.td}><strong>{fmt(item.metas_concluidas)} de {fmt(item.metas_total)}</strong><small style={s.tableSub}>{fmt(item.percentual_meta)}% realizado</small></td>
          <td style={s.td}><span style={{...s.signal,...corSemaforo(String(item.semaforo))}}>{texto(item.semaforo)}</span><small style={s.signalReason}>{texto(item.motivo_semaforo)}</small></td>
          <td style={s.td}>{item.comprometimento_factual === "COM_EVIDENCIA_DE_ATUACAO" ? "Sim" : "Não registrada"}<small style={s.tableSub}>{item.ultima_evidencia_em ? `Última: ${new Date(String(item.ultima_evidencia_em)).toLocaleDateString("pt-BR")}` : "Sem evidência registrada"}</small></td>
        </tr>)}</tbody>
      </table>
      {dados && dados.registros.length === 0 ? <Aviso mensagem="Nenhum Núcleo disponível para análise."/> : null}
    </div>
  </section>;
}

function corSemaforo(valor:string):CSSProperties {
  if(valor==="VERDE") return {background:"rgba(46,139,87,.22)",color:"#aee9c2",borderColor:"rgba(46,139,87,.45)"};
  if(valor==="VERMELHO") return {background:"rgba(190,55,55,.2)",color:"#ffb3b3",borderColor:"rgba(190,55,55,.45)"};
  if(valor==="AMARELO") return {background:"rgba(211,160,40,.18)",color:"#f2cf76",borderColor:"rgba(211,160,40,.4)"};
  return {background:"rgba(160,160,160,.14)",color:"#d2d2d2",borderColor:"rgba(160,160,160,.3)"};
}

function MontagemNucleo({ onClose, tipoFixo }: { onClose: () => void; tipoFixo?: string }) {
  const tipo = tipoFixo ?? "BAIRRO";
  const nomeLocal = tipo==="CONDOMINIO" ? "condomínio" : tipo==="AREA_RURAL" ? "área rural" : "bairro";
  const doLocal = tipo==="AREA_RURAL" ? "da área rural" : `do ${nomeLocal}`;
  const nesteLocal = tipo==="AREA_RURAL" ? "nesta área rural" : `neste ${nomeLocal}`;
  const nenhumLocal = tipo==="AREA_RURAL" ? "Nenhuma área rural" : `Nenhum ${nomeLocal}`;
  const [cidade,setCidade]=useState<RegistroBase|null>(null);
  const [localNome,setLocalNome]=useState(""),[locaisCriados,setLocaisCriados]=useState<RegistroBase[]>([]);
  const [objetivo,setObjetivo]=useState("");
  const [respDados,setRespDados]=useState({nome:"",email:"",telefone:""}),[resp,setResp]=useState<RegistroBase|null>(null);
  const [membroDados,setMembroDados]=useState({nome:"",email:"",telefone:""}),[equipe,setEquipe]=useState<RegistroBase[]>([]);
  const [mostrarMembro,setMostrarMembro]=useState(false);
  const [metaTitulo,setMetaTitulo]=useState(""),[metaDescricao,setMetaDescricao]=useState(""),[metaValor,setMetaValor]=useState(""),[metaInicio,setMetaInicio]=useState(""),[metaFim,setMetaFim]=useState("");
  const [erro,setErro]=useState(""),[sucesso,setSucesso]=useState("");
  useEffect(()=>{void BasePoliticaService.pesquisarCidades("Sebastiao").then(async xs=>{const c=xs.find(x=>String(x.nome).toLowerCase().includes("sebastiao"))??xs[0]??null;setCidade(c);if(c)setLocaisCriados(await BasePoliticaService.listarLocaisComNucleo(tipo,String(c.cidade_id)));}).catch(e=>setErro(e instanceof Error?e.message:"Falha ao carregar São Sebastião."));},[tipo]);
  async function validarResponsavel(){setErro("");try{const pessoa=await BasePoliticaService.validarIdentidadeNucleo(respDados.nome,respDados.email,respDados.telefone,"RESPONSAVEL_LOCAL");setResp(pessoa);setSucesso("Responsável local conferido e salvo para a montagem do Núcleo.");}catch(e){setErro(e instanceof Error?e.message:"Dados incorretos.");}}
  async function salvarMembro(){setErro("");try{const x=await BasePoliticaService.validarIdentidadeNucleo(membroDados.nome,membroDados.email,membroDados.telefone,"MEMBRO");const email=String(x.email).toLowerCase();if(equipe.some(p=>String(p.email).toLowerCase()===email)||email===String(resp?.email).toLowerCase()){setErro("Esta pessoa já está incluída.");return;}setEquipe(a=>[...a,{...x,funcao:String(x.tipo_publico)==="APOIADOR"?"APOIADOR_MOBILIZADO":"COLABORADOR_MOBILIZADO"}]);setMembroDados({nome:"",email:"",telefone:""});setMostrarMembro(false);setSucesso("Membro validado e adicionado. Clique em + para incluir outro.");}catch(e){setErro(e instanceof Error?e.message:"Dados incorretos.");}}
  async function criar(e:FormEvent){e.preventDefault();setErro("");setSucesso("");const duplicado=locaisCriados.some(x=>String(x.nome).trim().toLowerCase()===localNome.trim().toLowerCase());if(duplicado){setErro(`ATENÇÃO: este Núcleo de ${nomeLocal} já existe.`);return;}if(!cidade||localNome.trim().length<2||!resp){setErro(`Preencha o nome do ${nomeLocal} e valide o responsável local.`);return;}try{const r=await BasePoliticaService.criarLocalENucleoCompleto({tipo,cidadeId:String(cidade.cidade_id),localNome,objetivo,responsavelEmail:String(resp.email),equipe:equipe.map(x=>({email:String(x.email),funcao:String(x.funcao)})),metaTitulo,metaDescricao,metaValor:Number(metaValor),metaInicio,metaFim});setSucesso(`Núcleo ${texto(r.nome)} criado completo e ativo.`);setLocaisCriados(await BasePoliticaService.listarLocaisComNucleo(tipo,String(cidade.cidade_id)));}catch(e2){setErro(e2 instanceof Error?e2.message:"Falha ao criar o Núcleo.");}}
  const localDuplicado=localNome.trim().length>0&&locaisCriados.some(x=>String(x.nome).trim().toLowerCase()===localNome.trim().toLowerCase());
  const camposPessoa=(dados:{nome:string;email:string;telefone:string},alterar:(v:{nome:string;email:string;telefone:string})=>void)=><div style={s.formGrid}><label>Nome<input style={s.input} value={dados.nome} onChange={e=>alterar({...dados,nome:e.target.value})}/></label><label>E-mail<input style={s.input} type="email" value={dados.email} onChange={e=>alterar({...dados,email:e.target.value})}/></label><label>Telefone<input style={s.input} value={dados.telefone} onChange={e=>alterar({...dados,telefone:e.target.value})}/></label></div>;
  return <div style={s.overlay} role="dialog" aria-modal="true"><section style={s.builder}><Cabecalho titulo="Montar Núcleo de Base" subtitulo="Todos os dados são revisados antes da criação única no banco." acao={onClose} acaoTexto="Fechar"/>{erro?<Aviso mensagem={erro}/>:null}{sucesso?<div style={s.success}>{sucesso}</div>:null}<form style={s.formGrid} onSubmit={criar}>
    <label>Cidade<div style={s.fixedType}>{cidade?texto(cidade.nome):"Carregando São Sebastião..."}</div></label><label>Estrutura territorial<div style={s.fixedType}>{tituloTipoNucleo(tipo)}</div></label>
    <label style={s.full}>Criar {nomeLocal} de atuação<input style={s.input} value={localNome} onChange={e=>{setLocalNome(e.target.value);setErro("");}} placeholder={`Digite o nome ${doLocal}`} required/></label>
    {localDuplicado?<div style={{...s.full,...s.success,borderColor:"#d34b4b",color:"#ffb3b3"}}><strong>ATENÇÃO:</strong> este Núcleo de {nomeLocal} já existe. Informe outro {nomeLocal}.</div>:null}
    <section style={{...s.builderBlock,...s.full}}><h3>Núcleos já criados</h3><div style={s.compactList}>{locaisCriados.length?locaisCriados.map((x,i)=><span key={`${texto(x.territorio_id)}-${i}`} style={s.tag}>{texto(x.nome)}</span>):<span style={s.tag}>{nenhumLocal} possui Núcleo criado.</span>}</div></section>
    <label style={s.full}>Objetivo do trabalho {nesteLocal}<textarea style={s.textarea} value={objetivo} onChange={e=>setObjetivo(e.target.value)} required/></label>
    <section style={{...s.builderBlock,...s.full}}><h3>Responsável pela Base Local</h3><p style={s.intelligenceNote}>Esta pessoa organiza a equipe e responde pelo trabalho deste Núcleo.</p>{camposPessoa(respDados,setRespDados)}<button type="button" style={s.secondary} onClick={()=>void validarResponsavel()}>Validar e salvar responsável</button>{resp?<div style={s.tag}>✓ Validado: {texto(resp.full_name)} · {texto(resp.email)} · {texto(resp.phone)}</div>:null}</section>
    <section style={{...s.builderBlock,...s.full}}><div style={s.actions}><h3>Membros da equipe ({fmt(equipe.length)})</h3><button type="button" style={s.primary} onClick={()=>setMostrarMembro(v=>!v)}>+ Adicionar membro</button></div>{mostrarMembro?<div>{camposPessoa(membroDados,setMembroDados)}<div style={s.actions}><button type="button" style={s.secondary} onClick={()=>void salvarMembro()}>Validar e salvar membro</button><button type="button" style={s.secondary} onClick={()=>setMostrarMembro(false)}>Cancelar</button></div></div>:null}<div style={s.compactList}>{equipe.map(x=><div key={String(x.pessoa_id)} style={s.tag}>✓ {texto(x.full_name)} · {texto(x.email)} · {texto(x.phone)} <button type="button" onClick={()=>setEquipe(a=>a.filter(p=>p!==x))}>Remover</button></div>)}</div></section>
    <h3 style={s.full}>Meta inicial</h3><label>Título<input style={s.input} value={metaTitulo} onChange={e=>setMetaTitulo(e.target.value)} required/></label><label>Quantidade<input style={s.input} type="number" min="1" value={metaValor} onChange={e=>setMetaValor(e.target.value)} required/></label><label style={s.full}>Descrição<textarea style={s.textarea} value={metaDescricao} onChange={e=>setMetaDescricao(e.target.value)} required/></label><label>Início<input style={s.input} type="date" value={metaInicio} onChange={e=>setMetaInicio(e.target.value)} required/></label><label>Fim<input style={s.input} type="date" value={metaFim} onChange={e=>setMetaFim(e.target.value)} required/></label>
    <div style={s.full}><strong>Revisão:</strong> {texto(cidade?.nome)} · {localNome||"—"} · {fmt(equipe.length+1)} pessoas incluindo o responsável local.</div><button style={s.primary} disabled={localDuplicado}>Criar Núcleo completo</button>
  </form></section></div>;
}

export function MontagemNucleoAntiga({ onClose, tipoFixo }: { onClose: () => void; tipoFixo?: string }) {
  const [nucleo, setNucleo] = useState<RegistroBase | null>(null);
  const [nome, setNome] = useState(""); const [objetivo, setObjetivo] = useState("");
  const [buscaResponsavel, setBuscaResponsavel] = useState(""); const [responsaveis, setResponsaveis] = useState<RegistroBase[]>([]);
  const [responsavel, setResponsavel] = useState<RegistroBase | null>(null); const [responsavelVinculado, setResponsavelVinculado] = useState(false);
  const [buscaCoordenador, setBuscaCoordenador] = useState(""); const [coordenadores, setCoordenadores] = useState<RegistroBase[]>([]);
  const [coordenador, setCoordenador] = useState<RegistroBase | null>(null); const [coordenadorVinculado, setCoordenadorVinculado] = useState(false);
  const [buscaCidade, setBuscaCidade] = useState(""); const [cidades, setCidades] = useState<RegistroBase[]>([]);
  const [cidade, setCidade] = useState<RegistroBase | null>(null); const [tipoTerritorial, setTipoTerritorial] = useState(tipoFixo??"BAIRRO");
  const [buscaTerritorio, setBuscaTerritorio] = useState(""); const [territorios, setTerritorios] = useState<RegistroBase[]>([]);
  const [territoriosNucleo, setTerritoriosNucleo] = useState<RegistroBase[]>([]);
  const [buscaPessoa, setBuscaPessoa] = useState(""); const [pessoas, setPessoas] = useState<RegistroBase[]>([]);
  const [funcao, setFuncao] = useState("RESPONSAVEL"); const [territorioSelecionado, setTerritorioSelecionado] = useState("");
  const [equipe, setEquipe] = useState<RegistroBase[]>([]);
  const [erro, setErro] = useState(""); const [sucesso, setSucesso] = useState("");
  const nucleoId = String(nucleo?.nucleo_id ?? "");

  async function pesquisarCidade(e: FormEvent) { e.preventDefault(); setErro(""); try { setCidades(await BasePoliticaService.pesquisarCidades(buscaCidade)); } catch(err) { setErro(err instanceof Error ? err.message : "Falha ao pesquisar cidade."); } }
  async function pesquisarResponsavel(e: FormEvent) { e.preventDefault(); setErro(""); try { setResponsaveis(await BasePoliticaService.pesquisarResponsaveis(buscaResponsavel)); } catch(err) { setErro(err instanceof Error ? err.message : "Falha ao pesquisar responsável."); } }
  async function pesquisarCoordenador(e: FormEvent) { e.preventDefault(); setErro(""); try { setCoordenadores(await BasePoliticaService.pesquisarCoordenadoresTerritorio(buscaCoordenador)); } catch(err) { setErro(err instanceof Error ? err.message : "Falha ao pesquisar coordenador territorial."); } }
  async function criar(e: FormEvent) { e.preventDefault(); setErro(""); if(!cidade){setErro("Selecione a cidade oficial do Núcleo.");return;} if(!coordenador){setErro("Selecione o Coordenador Geral de Território.");return;} if(!responsavel){setErro("Selecione o responsável da Base Local pelo nome, e-mail ou telefone.");return;} try { setNucleo(await BasePoliticaService.criarNucleo(nome,objetivo,String(cidade.cidade_id),tipoTerritorial)); setSucesso("Núcleo criado em planejamento. Agora selecione a área onde as coordenações atuarão."); } catch(err) { setErro(err instanceof Error ? err.message : "Falha ao criar Núcleo."); } }
  async function pesquisarTerritorio(e: FormEvent) { e.preventDefault(); setErro(""); try { setTerritorios(await BasePoliticaService.pesquisarTerritorios(buscaTerritorio)); } catch(err) { setErro(err instanceof Error ? err.message : "Falha na pesquisa territorial."); } }
  async function adicionarTerritorio(item: RegistroBase) { setErro(""); try { const adicionado=await BasePoliticaService.adicionarTerritorio(nucleoId,String(item.tipo),String(item.territorio_id)); setTerritoriosNucleo((a)=>[...a,adicionado]); setTerritorioSelecionado(String(adicionado.vinculo_id)); const novos:RegistroBase[]=[]; if(coordenador&&!coordenadorVinculado){novos.push(await BasePoliticaService.adicionarPessoaNucleo(nucleoId,String(coordenador.email),"COORDENADOR_CAMPO",[String(adicionado.vinculo_id)]));setCoordenadorVinculado(true);} if(responsavel&&!responsavelVinculado){novos.push(await BasePoliticaService.adicionarPessoaNucleo(nucleoId,String(responsavel.email),"RESPONSAVEL",[String(adicionado.vinculo_id)]));setResponsavelVinculado(true);} if(novos.length)setEquipe((a)=>[...novos,...a]); setSucesso("Área incluída e coordenações vinculadas pelo e-mail."); } catch(err) { setErro(err instanceof Error ? err.message : "Falha ao incluir território."); } }
  async function pesquisarPessoa(e: FormEvent) { e.preventDefault(); setErro(""); try { setPessoas(await BasePoliticaService.pesquisarCandidatos(nucleoId,buscaPessoa)); } catch(err) { setErro(err instanceof Error ? err.message : "Falha ao pesquisar pessoa."); } }
  async function adicionarPessoa(item: RegistroBase) { setErro(""); if(["RESPONSAVEL","ASSESSOR"].includes(funcao)&&!item.possui_role_ativa){setErro("Responsável ou assessor exige role ativa. O cadastro público pode ser indicado como colaborador ou apoiador participante.");return;} try { const adicionado=await BasePoliticaService.adicionarPessoaNucleo(nucleoId,String(item.email),funcao,territorioSelecionado?[territorioSelecionado]:[]); setEquipe((a)=>[...a,adicionado]); setSucesso(`${texto(item.full_name)} incluído como ${funcao.replaceAll("_"," ")} somente no território selecionado.`); } catch(err) { setErro(err instanceof Error ? err.message : "Falha ao incluir pessoa."); } }
  async function ativar() { setErro(""); try { await BasePoliticaService.ativarNucleo(nucleoId); setSucesso("Núcleo ativado com sucesso."); } catch(err) { setErro(err instanceof Error ? err.message : "Falha ao ativar Núcleo."); } }

  return <div style={s.overlay} role="dialog" aria-modal="true"><section style={s.builder}>
    <Cabecalho titulo="Montar Núcleo de Base" subtitulo="Fluxo governado pelo banco: identidade, território, coordenação e equipe." acao={onClose} acaoTexto="Fechar" />
    {erro?<Aviso mensagem={erro}/>:null}{sucesso?<div style={s.success}>{sucesso}</div>:null}
    {!nucleo ? <form style={s.formGrid} onSubmit={criar}>
      <label>Nome<input style={s.input} value={nome} onChange={e=>setNome(e.target.value)} required /></label>
      <label>Tipo territorial{tipoFixo?<div style={s.fixedType}>{tituloTipoNucleo(tipoFixo)}</div>:<select style={s.select} value={tipoTerritorial} onChange={e=>setTipoTerritorial(e.target.value)}><option value="BAIRRO">Bairro</option><option value="CONDOMINIO">Condomínio</option><option value="AREA_RURAL">Área rural</option></select>}</label>
      <label style={s.full}>Coordenação Geral de Território — nome, e-mail e telefone<div style={s.searchBar}><input style={s.input} value={buscaCoordenador} onChange={e=>setBuscaCoordenador(e.target.value)} placeholder="Pesquisar pessoa com role de Coordenador de Território"/><button type="button" style={s.secondary} onClick={e=>void pesquisarCoordenador(e as unknown as FormEvent)}>Pesquisar</button></div>{coordenador?<div style={s.tag}>✓ {texto(coordenador.full_name)} · {texto(coordenador.email)} · {texto(coordenador.phone)}</div>:null}<div style={s.compactList}>{coordenadores.map(p=><button type="button" key={String(p.pessoa_id)} style={s.compactRow} onClick={()=>{setCoordenador(p);setCoordenadores([]);}}><strong>{texto(p.full_name)}</strong><span>{texto(p.email)} · {texto(p.phone)} · {texto(p.roles_ativas)}</span></button>)}</div></label>
      <label style={s.full}>Coordenação da Base Local — nome, e-mail e telefone<div style={s.searchBar}><input style={s.input} value={buscaResponsavel} onChange={e=>setBuscaResponsavel(e.target.value)} placeholder="Pesquisar assessor, colaborador ou apoiador com role ativa"/><button type="button" style={s.secondary} onClick={e=>void pesquisarResponsavel(e as unknown as FormEvent)}>Pesquisar</button></div>{responsavel?<div style={s.tag}>✓ {texto(responsavel.full_name)} · {texto(responsavel.email)} · {texto(responsavel.phone)}</div>:null}<div style={s.compactList}>{responsaveis.map(p=><button type="button" key={String(p.pessoa_id)} style={s.compactRow} onClick={()=>{setResponsavel(p);setResponsaveis([]);}}><strong>{texto(p.full_name)}</strong><span>{texto(p.email)} · {texto(p.phone)} · {texto(p.roles_ativas)}</span></button>)}</div></label>
      <label style={s.full}>Cidade oficial<div style={s.searchBar}><input style={s.input} value={buscaCidade} onChange={e=>setBuscaCidade(e.target.value)} placeholder="Digite ao menos 2 letras"/><button type="button" style={s.secondary} onClick={e=>void pesquisarCidade(e as unknown as FormEvent)}>Pesquisar</button></div>{cidade?<div style={s.tag}>✓ {texto(cidade.nome)}</div>:null}<div style={s.compactList}>{cidades.map(c=><button type="button" key={String(c.cidade_id)} style={s.compactRow} onClick={()=>{setCidade(c);setCidades([]);}}>{texto(c.nome)}</button>)}</div></label>
      <label style={s.full}>Objetivo<textarea style={s.textarea} value={objetivo} onChange={e=>setObjetivo(e.target.value)} required /></label>
      <button style={s.primary}>Criar em planejamento</button>
    </form> : <>
      <div style={s.summaryStrip}><strong>{texto(nucleo.nome)}</strong><span>Território: {texto(coordenador?.full_name)}</span><span>Base local: {texto(responsavel?.full_name)}</span><span>{fmt(equipe.length)} membros</span><span>{texto(nucleo.status)}</span></div>
      <div style={s.builderGrid}>
        <section style={s.builderBlock}><h3>1. Territórios</h3><form style={s.searchBar} onSubmit={pesquisarTerritorio}><input style={s.input} value={buscaTerritorio} onChange={e=>setBuscaTerritorio(e.target.value)} placeholder="Bairro, condomínio ou área rural"/><button style={s.secondary}>Buscar</button></form>
          <div style={s.compactList}>{territorios.map(t=><button key={String(t.territorio_id)} style={s.compactRow} onClick={()=>void adicionarTerritorio(t)}><strong>{texto(t.nome)}</strong><span>{texto(t.tipo)} · {texto(t.cidade)}</span></button>)}</div>
          {territoriosNucleo.map(t=><div key={String(t.vinculo_id)} style={s.tag}>✓ {texto(t.nome)} · {texto(t.tipo)}</div>)}
        </section>
        <section style={s.builderBlock}><h3>2. Membros da Base ({fmt(equipe.length)})</h3><form style={s.searchBar} onSubmit={pesquisarPessoa}><input style={s.input} value={buscaPessoa} onChange={e=>setBuscaPessoa(e.target.value)} placeholder="Nome, e-mail ou telefone"/><button style={s.secondary}>Buscar</button></form>
          <div style={s.formGrid}><label>Função<select style={s.select} value={funcao} onChange={e=>setFuncao(e.target.value)}><option value="RESPONSAVEL">Responsável local — exige role</option><option value="ASSESSOR">Assessor — exige role</option><option value="COLABORADOR_MOBILIZADO">Colaborador público indicado</option><option value="APOIADOR_MOBILIZADO">Apoiador público indicado</option></select></label>
          <label>Território autorizado<select style={s.select} value={territorioSelecionado} onChange={e=>setTerritorioSelecionado(e.target.value)}><option value="">Selecione</option>{territoriosNucleo.map(t=><option key={String(t.vinculo_id)} value={String(t.vinculo_id)}>{texto(t.nome)}</option>)}</select></label>
          </div>
          <div style={s.compactList}>{pessoas.map(p=><button key={String(p.pessoa_id)} style={s.compactRow} onClick={()=>void adicionarPessoa(p)}><strong>{texto(p.full_name)}</strong><span>{texto(p.email)} · {texto(p.phone)} · {p.possui_role_ativa?`Role ativa: ${texto(p.roles_ativas)}`:`Cadastro público ${texto(p.tipo_publico)} — pode ser indicado`}</span></button>)}</div>
          {equipe.map(p=><div key={String(p.vinculo_id)} style={s.tag}>✓ {texto(p.nome)} · {texto(p.funcao)}</div>)}
        </section>
      </div>
      <div style={s.actions}><button style={s.primary} onClick={()=>void ativar()}>Revisar e ativar</button><button style={s.secondary} onClick={onClose}>Concluir depois</button></div>
    </>}
  </section></div>;
}

function DetalheVisualNucleo({ dados, onClose }: { dados: RegistroBase; onClose: () => void }) {
  const resumo=(dados.resumo??{}) as RegistroBase;
  const coordenacoes=(dados.coordenacoes??{}) as RegistroBase;
  const territorial=(coordenacoes.territorial??{}) as RegistroBase;
  const baseLocal=(coordenacoes.base_local??{}) as RegistroBase;
  const membros=(dados.membros??[]) as RegistroBase[];
  const territorios=(dados.territorios??[]) as RegistroBase[];
  const metas=(dados.metas??[]) as RegistroBase[];
  const funcao=(valor:unknown)=>String(valor??"").replace("COORDENADOR_CAMPO","Coord. território").replace("RESPONSAVEL","Coord. base local").replace("COLABORADOR_MOBILIZADO","Colaborador").replace("APOIADOR_MOBILIZADO","Apoiador").replaceAll("_"," ");

  return <div style={s.overlay} role="dialog" aria-modal="true"><section style={s.nucleoDetail}>
    <Cabecalho titulo={texto(resumo.nome)} subtitulo={`${texto(resumo.cidade)} · ${texto(resumo.tipo_territorial)} · ${texto(resumo.status)}`} acao={onClose} acaoTexto="Fechar" />
    <div style={s.nucleoCounters}><Mini rotulo="Membros" valor={resumo.quantidade_membros}/><Mini rotulo="Territórios" valor={resumo.quantidade_territorios}/></div>

    <section style={s.compactSection}><h3 style={s.compactTitle}>Coordenações</h3><div style={s.leadershipGrid}>
      <Contato titulo="Coordenação Geral de Território" pessoa={territorial}/>
      <Contato titulo="Coordenação da Base Local" pessoa={baseLocal}/>
    </div></section>

    <section style={s.compactSection}><h3 style={s.compactTitle}>Membros da Base ({fmt(membros.length)})</h3>
      <div style={s.memberList}>{membros.map((p,i)=><article key={`${texto(p.email)}-${i}`} style={s.memberRow}>
        <div><strong style={s.memberName}>{texto(p.nome)}</strong><small style={s.memberRole}>{funcao(p.funcao)}</small></div>
        <a style={s.contactLink} href={`mailto:${texto(p.email)}`}>{texto(p.email)}</a>
        <a style={s.contactLink} href={`tel:${texto(p.telefone)}`}>{texto(p.telefone)}</a>
      </article>)}</div>
    </section>

    <section style={s.compactSection}><h3 style={s.compactTitle}>Área de atuação</h3><div style={s.memberList}>{territorios.map((t,i)=><div key={i} style={s.territoryRow}><strong>{texto(t.nome)}</strong><span>{texto(t.cidade)} · {texto(t.tipo)}</span></div>)}</div></section>
    {metas.length?<section style={s.compactSection}><h3 style={s.compactTitle}>Metas e resultados</h3><div style={s.memberList}>{metas.map((m,i)=><div key={i} style={s.territoryRow}><strong>{texto(m.titulo)}</strong><span>{fmt(m.realizado)} de {fmt(m.meta)} · {fmt(m.percentual)}% · {texto(m.situacao)}</span></div>)}</div></section>:null}
  </section></div>;
}

function Contato({titulo,pessoa}:{titulo:string;pessoa:RegistroBase}){
  return <article style={s.leadershipCard}><small>{titulo}</small><strong style={s.memberName}>{texto(pessoa.nome)}</strong><a style={s.contactLink} href={`mailto:${texto(pessoa.email)}`}>{texto(pessoa.email)}</a><a style={s.contactLink} href={`tel:${texto(pessoa.telefone)}`}>{texto(pessoa.telefone)}</a></article>;
}

function legivel(valor:unknown){
  const mapa:Record<string,string>={ACTIVE:"Ativa",ATIVO:"Ativo",INACTIVE:"Inativa",INATIVO:"Inativo",REVOKED:"Revogada",ATRIBUIDO:"Responsabilidade atribuída",NAO_ATRIBUIDO:"Sem responsabilidade atribuída",NAO_APLICAVEL:"Não se aplica",COM_OPORTUNIDADE:"Com oportunidade registrada",SEM_OPORTUNIDADE:"Sem oportunidade registrada",AVALIAVEL:"Avaliação disponível",EM_CARENCIA:"Período inicial de adaptação",SEM_DADO:"Sem dados suficientes",CINZA:"Sem dados registrados",VERDE:"Regular",AMARELO:"Atenção",VERMELHO:"Crítico",COORDENADOR_CAMPO:"Coordenador Geral de Território",RESPONSAVEL:"Coordenador da Base Local",COORDENACAO_GERAL_TERRITORIO:"Coordenação Geral de Território",COORDENACAO_LOCAL:"Coordenação da Base Local",EQUIPE_NUCLEO:"Equipe de Núcleo",GESTAO_INTERNA:"Gestão interna"};
  const chave=String(valor??""); return mapa[chave]??chave.replaceAll("_"," ").toLowerCase().replace(/^./,c=>c.toUpperCase());
}
function dataCurta(valor:unknown){if(!valor)return "—";const d=new Date(String(valor));return Number.isNaN(d.getTime())?texto(valor):d.toLocaleDateString("pt-BR");}
function rotuloFato(chave:string){const mapa:Record<string,string>={total_geral:"Registros no período",total_eleitores:"Eleitores cadastrados",total_interacoes:"Interações",ultima_atividade:"Última atividade",oportunidades_restritas_30d:"Oportunidades internas",oportunidades_publicas_30d:"Oportunidades públicas",interacoes_publicas_30d:"Participações públicas",ultima_interacao_publica:"Última participação pública",comunicados_lidos:"Comunicados lidos",comunicados_abertos:"Comunicados abertos",comunicados_confirmados:"Comunicados confirmados",materiais_baixados:"Materiais acessados",ultima_interacao:"Última interação",roles_ativas:"Responsabilidades ativas",status_cadastro:"Situação do cadastro"};return mapa[chave]??chave.replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());}

function DossiePessoa({dados,onClose}:{dados:RegistroBase;onClose:()=>void}){
  const id=(dados.identificacao??{}) as RegistroBase, contato=(dados.contato??{}) as RegistroBase, endereco=(dados.endereco??{}) as RegistroBase;
  const estrutura=(dados.estrutura_interna??{}) as RegistroBase, historico=(estrutura.historico_roles??[]) as RegistroBase[], nucleos=(dados.nucleos_base??[]) as RegistroBase[];
  const responsabilidade=(dados.inteligencia_responsabilidade??{}) as RegistroBase, basesCoordenadas=(responsabilidade.nucleos??[]) as RegistroBase[];
  const inteligencia=(dados.inteligencia_modular??{}) as RegistroBase;
  const fatosVisiveis=(indicadores:RegistroBase)=>Object.entries(indicadores).filter(([k,v])=>v!==null&&v!==""&&!k.includes("id")&&!k.includes("score")&&!k.includes("pontos")&&!k.includes("brutas")&&!k.includes("origem")&&!k.includes("primeira_role")&&k!=="tipo_publico");
  return <div style={s.overlay} role="dialog" aria-modal="true"><section style={s.dossier}>
    <Cabecalho titulo={texto(id.nome)} subtitulo="Trajetória e resultados registrados no GPV4." acao={onClose} acaoTexto="Fechar"/>
    <section style={s.compactSection}><h3 style={s.compactTitle}>Contato</h3><div style={s.leadershipGrid}><article style={s.leadershipCard}><small>E-mail</small><a style={s.contactLink} href={`mailto:${texto(contato.email)}`}>{texto(contato.email)}</a><small>Telefone</small><a style={s.contactLink} href={`tel:${texto(contato.telefone)}`}>{texto(contato.telefone)}</a></article><article style={s.leadershipCard}><small>Localidade</small><strong>{[endereco.cidade,endereco.bairro,endereco.condominio,endereco.area_rural].filter(Boolean).join(" · ")||"Não informada"}</strong><small>Endereço</small><span>{texto(endereco.endereco_completo)}</span></article></div></section>
    <section style={s.compactSection}><h3 style={s.compactTitle}>Trajetória na estrutura</h3><div style={s.memberList}>{historico.map((r,i)=><article key={i} style={s.memberRow}><div><strong style={s.memberName}>{legivel(r.role)}</strong><small style={s.memberRole}>{legivel(r.status)}</small></div><span>Desde {dataCurta(r.atribuida_em)}</span></article>)}{historico.length===0?<Aviso mensagem="Nenhuma role registrada."/>:null}</div></section>
    {responsabilidade.responsabilidade==="COORDENACAO_TERRITORIAL"?<section style={s.compactSection}><h3 style={s.compactTitle}>Resultados da Coordenação Geral de Território</h3><p style={s.intelligenceNote}>Resultados das bases sob responsabilidade territorial. As entregas da equipe não são atribuídas automaticamente como execução pessoal do coordenador.</p><div style={s.modules}>{basesCoordenadas.map((b,i)=><article key={i} style={s.moduleCard}><div style={s.intelligenceHead}><div><strong style={s.gold}>{texto(b.nome)}</strong><small style={s.tableSub}>{texto(b.cidade)} · {legivel(b.tipo_territorial)}</small></div><span style={{...s.signal,...corSemaforo(String(b.semaforo))}}>{legivel(b.semaforo)}</span></div><p style={s.intelligenceNote}>{legivel(b.motivo)}</p><div style={s.metrics}><MiniTexto rotulo="Equipe de campo" valor={`${fmt(b.equipe_campo)} pessoas`}/><MiniTexto rotulo="Cadastros" valor={fmt(b.cadastros_feitos)}/><MiniTexto rotulo="Atividades concluídas" valor={fmt(b.atividades_concluidas)}/><MiniTexto rotulo="Atividades em andamento" valor={fmt(b.atividades_abertas)}/><MiniTexto rotulo="Atividades atrasadas" valor={fmt(b.atividades_atrasadas)}/><MiniTexto rotulo="Metas" valor={Number(b.metas_total)>0?`${fmt(b.metas_concluidas)} de ${fmt(b.metas_total)} concluídas`:"Nenhuma meta registrada"}/><MiniTexto rotulo="Resultado das metas" valor={Number(b.meta_total)>0?`${fmt(b.realizado_total)} de ${fmt(b.meta_total)} (${fmt(b.percentual_meta)}%)`:"Não se aplica"}/><MiniTexto rotulo="Última evidência" valor={dataCurta(b.ultima_evidencia_em)}/></div></article>)}{basesCoordenadas.length===0?<Aviso mensagem="Nenhuma base territorial ativa está vinculada a esta coordenação."/>:null}</div></section>:null}
    <section style={s.compactSection}><h3 style={s.compactTitle}>Núcleos de Base</h3><div style={s.memberList}>{nucleos.map((n,i)=><article key={i} style={s.memberRow}><div><strong style={s.memberName}>{texto(n.nome)}</strong><small style={s.memberRole}>{legivel(n.funcao)}</small></div><span>{legivel(n.vinculo_status)}</span></article>)}{nucleos.length===0?<Aviso mensagem="Nenhum vínculo com Núcleo de Base registrado."/>:null}</div></section>
    {responsabilidade.responsabilidade!=="COORDENACAO_TERRITORIAL"?<section style={s.compactSection}><h3 style={s.compactTitle}>Inteligência relacionada à função</h3><p style={s.intelligenceNote}>Cada módulo apresenta somente sua própria realidade, conforme atividades e oportunidades registradas.</p><div style={s.modules}>{Object.entries(inteligencia).map(([modulo,valor])=>{const contextos=(Array.isArray(valor)?valor:[valor]).filter(Boolean) as RegistroBase[];return <article key={modulo} style={s.moduleCard}><strong style={s.gold}>{legivel(modulo)}</strong>{contextos.map((m,i)=>{const indicadores=(m.indicadores??{}) as RegistroBase;return <div key={i} style={s.compactSection}><div style={s.intelligenceHead}>{m.semaforo?<span style={{...s.signal,...corSemaforo(String(m.semaforo))}}>{legivel(m.semaforo)}</span>:<small style={s.tableSub}>Sem semáforo aplicável</small>}</div><div style={s.metrics}><MiniTexto rotulo="Responsabilidade" valor={legivel(m.responsabilidade_status)}/><MiniTexto rotulo="Oportunidade" valor={legivel(m.oportunidade_status)}/><MiniTexto rotulo="Situação" valor={legivel(m.elegibilidade_status)}/><MiniTexto rotulo="Período" valor={`${dataCurta(m.periodo_inicio)} a ${dataCurta(m.periodo_fim)}`}/></div>{fatosVisiveis(indicadores).length?<div style={s.metrics}>{fatosVisiveis(indicadores).map(([k,v])=><MiniTexto key={k} rotulo={rotuloFato(k)} valor={k.includes("ultima")?dataCurta(v):texto(v)}/>)}</div>:<small style={s.tableSub}>Nenhuma atividade ou resultado registrado neste contexto.</small>}</div>;})}</article>;})}</div></section>:null}
  </section></div>;
}

function MiniTexto({rotulo,valor}:{rotulo:string;valor:unknown}){return <span style={s.mini}>{rotulo}: <strong>{texto(valor)}</strong></span>;}

function Dossie({ dados, onClose }: { dados: RegistroBase; onClose: () => void }) {
  return (
    <div style={s.overlay} role="dialog" aria-modal="true">
      <section style={s.dossier}>
        <Cabecalho titulo="Cadastro individual" subtitulo="Informações consolidadas pelo banco, carregadas sob demanda." acao={onClose} acaoTexto="Fechar" />
        {Object.entries(dados).map(([grupo, valor]) => (
          <div key={grupo} style={s.group}>
            <h3 style={s.groupTitle}>{grupo.replaceAll("_", " ")}</h3>
            {Array.isArray(valor) ? valor.map((item, i) => <Objeto key={i} dados={(item ?? {}) as RegistroBase} />) : typeof valor === "object" && valor !== null ? <Objeto dados={valor as RegistroBase} /> : <p>{texto(valor)}</p>}
          </div>
        ))}
      </section>
    </div>
  );
}

function Objeto({ dados }: { dados: RegistroBase }) {
  return <div style={s.objectGrid}>{Object.entries(dados).map(([chave, valor]) => <div key={chave} style={s.field}><small>{chave.replaceAll("_", " ")}</small><Valor valor={valor} /></div>)}</div>;
}

function Valor({ valor }: { valor: unknown }) {
  if (Array.isArray(valor)) {
    if (valor.length === 0) return <strong>—</strong>;
    return <div style={s.nestedList}>{valor.map((item, indice) => typeof item === "object" && item !== null ? <Objeto key={indice} dados={item as RegistroBase} /> : <strong key={indice}>{texto(item)}</strong>)}</div>;
  }
  if (typeof valor === "object" && valor !== null) return <Objeto dados={valor as RegistroBase} />;
  return <strong>{texto(valor)}</strong>;
}

function Cabecalho({ titulo, subtitulo, acao, acaoTexto = "Atualizar" }: { titulo: string; subtitulo: string; acao: () => void; acaoTexto?: string }) {
  return <div style={s.sectionHead}><div><h2 style={s.subtitle}>{titulo}</h2><p style={s.muted}>{subtitulo}</p></div><button style={s.secondary} onClick={acao}>{acaoTexto}</button></div>;
}
function Card({ titulo, valor }: { titulo: string; valor: unknown }) { return <article style={s.card}><small>{titulo}</small><strong>{fmt(valor)}</strong></article>; }
function Mini({ rotulo, valor }: { rotulo: string; valor: unknown }) { return <span style={s.mini}>{rotulo}: <strong>{fmt(valor)}</strong></span>; }
function Aviso({ mensagem }: { mensagem: string }) { return <div style={s.notice}>{mensagem}</div>; }

function descricao(secao: SecaoBase) {
  if (secao === "publicos") return "Colaboradores e apoiadores cadastrados pela jornada pública.";
  if (secao === "estrutura") return "Pessoas com roles em toda a estrutura interna do GPV4. Use os filtros para separar vínculos ativos e históricos.";
  if (secao === "eleitores") return "Dados exclusivos para contato e projeção futura; não habilitam acesso nem atuação interna.";
  if (secao === "nucleos") return "Organização dos responsáveis, equipes e territórios para trabalho em campo.";
  return "Resumo individual das inteligências modulares, sem criar pontuação global.";
}
function linhaSecundaria(secao: SecaoBase, item: RegistroBase) {
  if (secao === "eleitores") return texto(item.phone);
  if (secao === "nucleos") return `Coord. território: ${texto(item.coordenador_nome)} · Base local: ${texto(item.responsavel_nome)} · ${texto(item.cidade)} · ${texto(item.tipo_territorial)}`;
  return [item.email, item.phone].filter(Boolean).join(" · ") || "Sem contato registrado";
}
function linhaMeta(secao: SecaoBase, item: RegistroBase) {
  if (secao === "pessoas") return `${fmt(item.modulos_com_registro)} módulos com registro`;
  if (secao === "publicos") return texto(item.tipo_publico);
  if (secao === "estrutura") return `${legivel(item.responsabilidades)} · ${texto(item.roles_ativas ?? item.roles_inativas)}`;
  if (secao === "eleitores") return texto(item.status);
  return `${fmt(item.pessoas_ativas)} membros · ${fmt(item.territorios_ativos)} territórios`;
}

const s: Record<string, CSSProperties> = {
  page:{minHeight:"100vh",padding:"28px 24px 56px",background:"radial-gradient(circle at top,#0d302b 0%,#071a18 58%,#04110f 100%)",color:"#f5f1e8",overflowX:"hidden"},
  hero:{maxWidth:1180,margin:"0 auto 18px",padding:24,border:"1px solid rgba(211,160,40,.2)",borderRadius:26,background:"rgba(3,18,15,.85)",display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:18,flexWrap:"wrap"},
  backDashboard:{padding:"10px 14px",borderRadius:12,border:"1px solid rgba(211,160,40,.32)",background:"rgba(211,160,40,.08)",color:"#e4b54e",textDecoration:"none",fontWeight:800,whiteSpace:"nowrap"},
  eyebrow:{color:"#d3a028",fontSize:12,fontWeight:900,letterSpacing:1.5,textTransform:"uppercase"},title:{margin:"8px 0 0",color:"#e0ad38",fontSize:42},muted:{margin:"8px 0 0",color:"rgba(245,241,232,.68)",lineHeight:1.55},
  nav:{maxWidth:1180,margin:"0 auto 18px",display:"flex",gap:8,flexWrap:"wrap"},navLink:{padding:"10px 14px",borderRadius:999,color:"#d9d3c8",textDecoration:"none",border:"1px solid rgba(211,160,40,.16)",background:"rgba(3,18,15,.62)"},navActive:{color:"#071a18",background:"#d3a028",fontWeight:900},
  panel:{maxWidth:1180,minWidth:0,margin:"0 auto",padding:22,border:"1px solid rgba(211,160,40,.16)",borderRadius:26,background:"rgba(3,18,15,.76)"},sectionHead:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:16,marginBottom:18,flexWrap:"wrap"},subtitle:{margin:0,color:"#f5f1e8",fontSize:26},actions:{display:"flex",gap:9,alignItems:"center",flexWrap:"wrap"},
  cards:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12},card:{padding:18,borderRadius:18,background:"rgba(0,0,0,.2)",border:"1px solid rgba(211,160,40,.14)",display:"grid",gap:8},
  modules:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:12},moduleCard:{padding:18,borderRadius:18,background:"rgba(0,0,0,.2)",border:"1px solid rgba(211,160,40,.14)"},metrics:{display:"flex",gap:7,flexWrap:"wrap",marginTop:12},mini:{fontSize:12,padding:"5px 8px",borderRadius:999,background:"rgba(211,160,40,.08)"},gold:{color:"#e4b54e"},note:{color:"rgba(245,241,232,.65)",marginTop:18},
  searchBar:{display:"flex",gap:10,marginBottom:12,flexWrap:"wrap"},input:{flex:"1 1 220px",minWidth:0,padding:"13px 15px",borderRadius:14,border:"1px solid rgba(211,160,40,.22)",background:"rgba(0,0,0,.25)",color:"#fff",boxSizing:"border-box"},textarea:{width:"100%",minHeight:90,padding:13,borderRadius:14,border:"1px solid rgba(211,160,40,.22)",background:"rgba(0,0,0,.25)",color:"#fff",boxSizing:"border-box"},select:{padding:"11px 12px",borderRadius:12,border:"1px solid rgba(211,160,40,.22)",background:"#071a18",color:"#fff"},initialFilter:{display:"flex",alignItems:"center",gap:10,marginBottom:16,color:"rgba(245,241,232,.7)"},primary:{padding:"11px 18px",borderRadius:14,border:0,background:"#d3a028",color:"#071a18",fontWeight:900,cursor:"pointer"},secondary:{padding:"9px 14px",borderRadius:12,border:"1px solid rgba(211,160,40,.28)",background:"transparent",color:"#e4b54e",cursor:"pointer"},
  list:{display:"grid",gap:8,minWidth:0},row:{width:"100%",minWidth:0,display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,padding:15,borderRadius:16,border:"1px solid rgba(211,160,40,.11)",background:"rgba(0,0,0,.17)",color:"#eee",textAlign:"left",cursor:"pointer",overflowWrap:"anywhere"},rowSub:{display:"block",marginTop:5,color:"rgba(245,241,232,.58)"},rowMeta:{color:"rgba(245,241,232,.68)",textAlign:"right",overflowWrap:"anywhere"},pagination:{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginTop:18,color:"rgba(245,241,232,.7)",flexWrap:"wrap"},notice:{padding:18,borderRadius:16,background:"rgba(211,160,40,.08)",color:"#e8d7ad"},
  intelligenceBlock:{margin:"18px 0",padding:"14px",borderRadius:17,border:"1px solid rgba(211,160,40,.15)",background:"rgba(0,0,0,.14)"},intelligenceHead:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12,flexWrap:"wrap",marginBottom:10},intelligenceNote:{margin:"4px 0 0",fontSize:11,color:"rgba(245,241,232,.58)"},tableScroll:{width:"100%",overflowX:"auto"},intelligenceTable:{width:"100%",minWidth:900,borderCollapse:"collapse",fontSize:11},th:{padding:"8px 9px",textAlign:"left",color:"#d8b45c",fontSize:10,textTransform:"uppercase",letterSpacing:.35,borderBottom:"1px solid rgba(211,160,40,.2)"},tr:{borderBottom:"1px solid rgba(245,241,232,.07)"},td:{padding:"10px 9px",verticalAlign:"top",color:"rgba(245,241,232,.78)"},tableName:{display:"block",fontSize:12,color:"#f5f1e8"},tableSub:{display:"block",marginTop:3,fontSize:9,color:"rgba(245,241,232,.5)",lineHeight:1.35},signal:{display:"inline-block",padding:"3px 7px",border:"1px solid",borderRadius:999,fontSize:9,fontWeight:900},signalReason:{display:"block",maxWidth:190,marginTop:5,fontSize:9,lineHeight:1.35,color:"rgba(245,241,232,.58)"},
  nucleoModuleGrid:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(250px,100%),1fr))",gap:12,marginBottom:18},nucleoModuleCard:{display:"grid",gap:8,minHeight:150,padding:18,borderRadius:18,border:"1px solid rgba(211,160,40,.18)",background:"rgba(0,0,0,.18)",color:"#f5f1e8",textDecoration:"none",boxSizing:"border-box"},moduleType:{fontSize:9,fontWeight:900,letterSpacing:1.1,color:"#d3a028"},moduleAccess:{marginTop:"auto",fontSize:11,fontWeight:900,color:"#e4b54e"},fixedType:{marginTop:6,padding:"13px 15px",borderRadius:14,border:"1px solid rgba(211,160,40,.22)",background:"rgba(211,160,40,.08)",color:"#e4b54e",fontWeight:800},
  executiveBlock:{marginTop:18,padding:16,borderRadius:18,border:"1px solid rgba(211,160,40,.16)",background:"rgba(0,0,0,.14)"},globalSignal:{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",padding:"10px 12px",marginBottom:12,borderRadius:13,background:"rgba(0,0,0,.2)",fontSize:11},executiveCards:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:8,marginBottom:18},typeSummaryGrid:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(250px,100%),1fr))",gap:9,marginBottom:18},typeSummaryCard:{display:"grid",gap:8,padding:13,borderRadius:14,background:"rgba(0,0,0,.18)",border:"1px solid rgba(211,160,40,.1)",fontSize:11},signalLine:{display:"grid",gap:5,justifyItems:"start",color:"rgba(245,241,232,.55)"},priorityList:{display:"grid",gap:9},priorityRow:{display:"grid",gap:9,padding:"13px 14px",borderRadius:13,background:"rgba(0,0,0,.2)",fontSize:11,minWidth:0},priorityHead:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:10,flexWrap:"wrap"},priorityFacts:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:8},
  overlay:{position:"fixed",inset:0,zIndex:20,background:"rgba(0,0,0,.75)",padding:"clamp(8px,3vw,24px)",overflowY:"auto",overflowX:"hidden"},dossier:{width:"min(100%,1000px)",minWidth:0,margin:"20px auto",padding:22,borderRadius:22,background:"#071a18",border:"1px solid rgba(211,160,40,.3)",boxSizing:"border-box",overflowX:"hidden"},group:{marginTop:18,minWidth:0},groupTitle:{color:"#e4b54e",textTransform:"capitalize"},objectGrid:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(210px,100%),1fr))",gap:9,minWidth:0},field:{minWidth:0,padding:12,borderRadius:13,background:"rgba(0,0,0,.2)",display:"grid",gap:5,overflowWrap:"anywhere",wordBreak:"break-word"},nestedList:{display:"grid",gap:9,marginTop:6,minWidth:0},
  builder:{width:"min(100%,1120px)",minWidth:0,margin:"12px auto",padding:22,borderRadius:22,background:"#071a18",border:"1px solid rgba(211,160,40,.3)",boxSizing:"border-box"},builderGrid:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(420px,100%),1fr))",gap:14},builderBlock:{minWidth:0,padding:16,borderRadius:18,background:"rgba(0,0,0,.18)",border:"1px solid rgba(211,160,40,.12)"},formGrid:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(220px,100%),1fr))",gap:12},full:{gridColumn:"1/-1"},summaryStrip:{display:"flex",gap:10,flexWrap:"wrap",padding:13,marginBottom:14,borderRadius:14,background:"rgba(211,160,40,.08)"},compactList:{display:"grid",gap:7,maxHeight:260,overflowY:"auto"},compactRow:{display:"grid",gap:4,padding:11,borderRadius:12,border:"1px solid rgba(211,160,40,.14)",background:"rgba(0,0,0,.2)",color:"#eee",textAlign:"left",cursor:"pointer",overflowWrap:"anywhere"},tag:{display:"inline-flex",margin:"8px 6px 0 0",padding:"6px 9px",borderRadius:999,background:"rgba(46,139,87,.18)",color:"#b8ebca",fontSize:12},success:{padding:12,marginBottom:12,borderRadius:13,background:"rgba(46,139,87,.18)",color:"#b8ebca"},
  nucleoDetail:{width:"min(100%,920px)",minWidth:0,margin:"12px auto",padding:"20px",borderRadius:22,background:"#071a18",border:"1px solid rgba(211,160,40,.28)",boxSizing:"border-box",fontSize:13},nucleoCounters:{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12},compactSection:{padding:"14px 0",borderTop:"1px solid rgba(211,160,40,.12)"},compactTitle:{margin:"0 0 10px",fontSize:15,color:"#e4b54e"},leadershipGrid:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(260px,100%),1fr))",gap:9},leadershipCard:{display:"grid",gap:5,padding:12,borderRadius:14,background:"rgba(0,0,0,.2)",overflowWrap:"anywhere"},memberList:{display:"grid",gap:7},memberRow:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(170px,100%),1fr))",alignItems:"center",gap:"5px 12px",padding:"10px 12px",borderRadius:12,background:"rgba(0,0,0,.18)",fontSize:12,overflowWrap:"anywhere"},memberName:{fontSize:13,color:"#f5f1e8"},memberRole:{display:"block",marginTop:2,color:"rgba(245,241,232,.56)",fontSize:10,textTransform:"uppercase"},contactLink:{color:"#d8d1c4",textDecoration:"none",fontSize:12,overflowWrap:"anywhere"},territoryRow:{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",padding:"10px 12px",borderRadius:12,background:"rgba(0,0,0,.18)",fontSize:12,color:"rgba(245,241,232,.72)"},
  barChart:{display:"grid",gap:10,margin:"18px 0 28px",padding:"16px",borderRadius:16,background:"rgba(0,0,0,.16)"},barRow:{display:"grid",gridTemplateColumns:"minmax(145px,220px) minmax(100px,1fr) 48px",alignItems:"center",gap:10,fontSize:12},barLabel:{color:"rgba(245,241,232,.78)"},barTrack:{height:12,borderRadius:999,background:"rgba(245,241,232,.08)",overflow:"hidden"},barFill:{display:"block",height:"100%",borderRadius:999,background:"linear-gradient(90deg,#b98113,#e3ad20)"},barValue:{textAlign:"right",color:"#e4b54e"},chartBlock:{margin:"16px 0 28px",padding:"12px 8px",borderRadius:16,background:"rgba(0,0,0,.16)",overflowX:"auto"},lineChart:{display:"block",width:"100%",minWidth:520,height:"auto"},chartLegend:{display:"flex",justifyContent:"center",gap:16,flexWrap:"wrap",fontSize:11,color:"rgba(245,241,232,.68)"},legendDot:{display:"inline-block",width:9,height:9,borderRadius:99,marginRight:5},tableWrap:{width:"100%",overflowX:"auto",margin:"14px 0 28px"},executiveTable:{width:"100%",minWidth:760,borderCollapse:"collapse",fontSize:12},signalSummary:{whiteSpace:"nowrap",color:"rgba(245,241,232,.72)"},
};
