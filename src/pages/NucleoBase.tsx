import { useCallback, useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { useAuth } from "../contexts/AuthContext";
import { BasePoliticaService, type RegistroBase } from "../services/base/basePoliticaService";

const show = (v: unknown) => v === null || v === undefined || v === "" ? "—" : String(v);

export default function NucleoBase() {
  const { session, loading } = useAuth();
  const emailPublico = localStorage.getItem("cadastro_email")?.trim().toLowerCase() ?? "";
  const gestor = Boolean(session);
  const [nucleos,setNucleos]=useState<RegistroBase[]>([]); const [detalhe,setDetalhe]=useState<RegistroBase|null>(null);
  const [podeIndicar,setPodeIndicar]=useState(false);
  const [erro,setErro]=useState(""); const [carregando,setCarregando]=useState(true);

  const carregar=useCallback(async()=>{ if(loading)return; setErro("");setCarregando(true);try{
    setNucleos(gestor?await BasePoliticaService.listarNucleosGestor():await BasePoliticaService.listarNucleosPublicos(emailPublico));
  }catch(e){setErro(e instanceof Error?e.message:"Falha ao consultar Núcleos.");}finally{setCarregando(false);}},[gestor,emailPublico,loading]);
  useEffect(()=>{void carregar();},[carregar]);
  async function abrir(item:RegistroBase){const id=String(item.nucleo_id);setErro("");setPodeIndicar(gestor&&String(item.funcao)==="COORDENADOR_CAMPO");try{setDetalhe(gestor?await BasePoliticaService.detalheNucleoGestor(id):await BasePoliticaService.detalheNucleoPublico(emailPublico,id));}catch(e){setErro(e instanceof Error?e.message:"Falha ao abrir Núcleo.");}}

  return <main className="gp-responsive-page" style={x.page}><header style={x.hero}><span style={x.eyebrow}>GPV4 · Trabalho territorial</span><h1 className="gp-responsive-title" style={x.title}>Núcleo de Base</h1><p style={x.muted}>{gestor?"Coordene somente sua equipe e seus territórios autorizados.":"Acompanhe seu Núcleo, território, metas e trabalhos atribuídos."}</p></header>
    <section style={x.panel}><div style={x.head}><h2>Meus Núcleos</h2><button style={x.button} onClick={()=>void carregar()}>Atualizar</button></div>
      {erro?<div style={x.notice}>{erro}</div>:null}{carregando?<div style={x.notice}>Carregando…</div>:null}
      <div style={x.list}>{nucleos.map(n=><button className="gp-responsive-row" key={String(n.nucleo_id)} style={x.row} onClick={()=>void abrir(n)}><span><strong>{show(n.nome)}</strong><small>{show(n.funcao)}</small></span><span>{show(n.status??n.status_vinculo)} · {show(n.territorios_ativos)} territórios · {show(n.pessoas_ativas)} membros</span></button>)}{!carregando&&nucleos.length===0?<div style={x.notice}>Nenhum Núcleo ativo vinculado ao seu e-mail.</div>:null}</div>
    </section>
    {detalhe?<Detalhe dados={detalhe} gestor={gestor} podeIndicar={podeIndicar} onClose={()=>setDetalhe(null)} onUpdated={()=>{const atual=nucleos.find(n=>String(n.nucleo_id)===String(((detalhe.nucleo??{}) as RegistroBase).id));if(atual)void abrir(atual);}}/>:null}
  </main>;
}

function Detalhe({dados,gestor,podeIndicar,onClose,onUpdated}:{dados:RegistroBase;gestor:boolean;podeIndicar:boolean;onClose:()=>void;onUpdated:()=>void}){
  const nucleo=(dados.nucleo??{}) as RegistroBase; const territorios=(dados.territorios??[]) as RegistroBase[]; const equipe=((dados.equipe??[]) as RegistroBase[]);
  const participacao=(dados.participacao??{}) as RegistroBase; const lideranca=(dados.lideranca??{}) as RegistroBase; const trabalhos=(dados.trabalhos??[]) as RegistroBase[];
  const [busca,setBusca]=useState("");const [pessoas,setPessoas]=useState<RegistroBase[]>([]);const [funcao,setFuncao]=useState("COLABORADOR_MOBILIZADO");const [territorio,setTerritorio]=useState("");const [erro,setErro]=useState("");
  async function pesquisar(e:FormEvent){e.preventDefault();setErro("");try{setPessoas(await BasePoliticaService.pesquisarCandidatos(String(nucleo.id),busca));}catch(err){setErro(err instanceof Error?err.message:"Falha na pesquisa.");}}
  async function incluir(p:RegistroBase){setErro("");if(["RESPONSAVEL","ASSESSOR"].includes(funcao)&&!p.possui_role_ativa){setErro("Responsável ou assessor exige role interna ativa. Como participante, use Colaborador ou Apoiador conforme o cadastro público.");return;}try{await BasePoliticaService.adicionarPessoaNucleo(String(nucleo.id),String(p.email),funcao,territorio?[territorio]:[]);setPessoas([]);onUpdated();}catch(err){setErro(err instanceof Error?err.message:"Falha ao incluir pessoa.");}}
  return <div style={x.overlay}><section style={x.modal}><div style={x.head}><div><h2>{show(nucleo.nome)}</h2><p style={x.muted}>{show(nucleo.objetivo)}</p></div><button style={x.button} onClick={onClose}>Fechar</button></div>{erro?<div style={x.notice}>{erro}</div>:null}
    {!gestor?<div style={x.status}>Participação: <strong>{show(participacao.funcao)}</strong> · {show(participacao.status)}</div>:null}
    {!gestor?<section style={x.block}><h3>Coordenação</h3><div style={x.item}><strong>Coordenador Geral de Território</strong><span>{show(lideranca.coordenador_territorial)}</span></div><div style={x.item}><strong>Coordenação da Base Local</strong><span>{show(lideranca.responsavel_base_local)}</span></div><div style={x.item}><strong>Membros da Base</strong><span>{show(lideranca.quantidade_membros)}</span></div></section>:null}
    <div style={x.grid}><section style={x.block}><h3>Territórios</h3>{territorios.map((t,i)=><div key={String(t.vinculo_id??i)} style={x.item}>{[t.bairro,t.condominio,t.area_rural].filter(Boolean).map(show).join(" · ")}<small>{show(t.cidade)}</small></div>)}</section>
      <section style={x.block}><h3>{gestor?"Equipe":"Trabalhos"}</h3>{gestor?equipe.map((p,i)=><div key={String(p.vinculo_id??i)} style={x.item}><strong>{show(p.nome)}</strong><small>{show(p.funcao)} · {show(p.email)} · {show(p.telefone)}</small></div>):trabalhos.map((t,i)=><div key={String(t.vinculo_id??i)} style={x.item}><strong>{show(t.tipo)}</strong><small>{show(t.status)} · {show(t.periodo_inicio)} até {show(t.periodo_fim)}</small></div>)}</section>
    </div>
    {gestor&&podeIndicar?<section style={x.block}><h3>Indicar participante para este Núcleo</h3><form style={x.form} onSubmit={pesquisar}><input style={x.input} value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Nome, e-mail ou telefone"/><button style={x.button}>Pesquisar</button></form><div style={x.form}><select style={x.input} value={funcao} onChange={e=>setFuncao(e.target.value)}><option value="COLABORADOR_MOBILIZADO">Colaborador público indicado</option><option value="APOIADOR_MOBILIZADO">Apoiador público indicado</option></select><select style={x.input} value={territorio} onChange={e=>setTerritorio(e.target.value)}><option value="">Selecione o território autorizado</option>{territorios.map(t=><option key={String(t.vinculo_id)} value={String(t.vinculo_id)}>{show(t.bairro??t.condominio??t.area_rural)}</option>)}</select></div><div style={x.list}>{pessoas.map(p=><button key={String(p.pessoa_id)} style={x.row} onClick={()=>void incluir(p)}><span><strong>{show(p.full_name)}</strong><small>{show(p.email)} · {show(p.phone)} · Cadastro público {show(p.tipo_publico)}</small></span><span>Indicar para este território</span></button>)}</div></section>:null}
  </section></div>;
}

const x:Record<string,CSSProperties>={page:{minHeight:"100vh",padding:"24px",background:"#071a18",color:"#f5f1e8",overflowX:"hidden"},hero:{maxWidth:1120,margin:"0 auto 16px",padding:22,borderRadius:24,border:"1px solid rgba(211,160,40,.2)",background:"#061d19"},eyebrow:{color:"#d3a028",fontSize:12,fontWeight:900,textTransform:"uppercase",letterSpacing:1.4},title:{color:"#e2ae35",fontSize:40,margin:"8px 0"},muted:{color:"rgba(245,241,232,.68)",overflowWrap:"anywhere"},panel:{maxWidth:1120,margin:"0 auto",padding:20,borderRadius:22,border:"1px solid rgba(211,160,40,.18)",background:"#061d19"},head:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12,flexWrap:"wrap"},button:{padding:"10px 15px",borderRadius:12,border:"1px solid #d3a028",background:"transparent",color:"#e2ae35",cursor:"pointer"},notice:{padding:14,borderRadius:13,background:"rgba(211,160,40,.09)",margin:"10px 0"},list:{display:"grid",gap:8},row:{width:"100%",minWidth:0,padding:14,borderRadius:14,border:"1px solid rgba(211,160,40,.12)",background:"rgba(0,0,0,.18)",color:"#eee",display:"flex",justifyContent:"space-between",gap:12,textAlign:"left",cursor:"pointer",overflowWrap:"anywhere"},overlay:{position:"fixed",inset:0,zIndex:30,padding:"clamp(8px,3vw,24px)",background:"rgba(0,0,0,.78)",overflowY:"auto",overflowX:"hidden"},modal:{width:"min(100%,1100px)",margin:"10px auto",padding:22,boxSizing:"border-box",borderRadius:22,background:"#071a18",border:"1px solid rgba(211,160,40,.28)",overflowX:"hidden"},grid:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(320px,100%),1fr))",gap:12},block:{minWidth:0,padding:15,borderRadius:16,background:"rgba(0,0,0,.18)",marginTop:12},item:{display:"grid",gap:4,padding:11,marginTop:7,borderRadius:12,background:"rgba(255,255,255,.035)",overflowWrap:"anywhere"},form:{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10},input:{flex:"1 1 200px",minWidth:0,padding:11,borderRadius:11,border:"1px solid rgba(211,160,40,.2)",background:"#04120f",color:"#fff"},status:{padding:12,borderRadius:12,background:"rgba(46,139,87,.16)"}};
