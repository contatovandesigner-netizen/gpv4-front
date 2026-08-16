// src/App.tsx

import { Routes, Route, Navigate } from "react-router-dom";

import Capa from "./pages/Capa";
import Register from "./pages/Register";
import Login from "./pages/Login";
import AcessoAgenda from "./pages/AcessoAgenda";
import NucleoBase from "./pages/NucleoBase";

import Dashboard from "./pages/Dashboard";
import BasePolitica from "./pages/base/BasePolitica";
import Territorios from "./pages/Territorios";

import Agenda from "./pages/Agenda";
import Governance from "./pages/Governance";
import Logs from "./pages/Logs";
import LogsConsulta from "./pages/LogsConsulta";
import Comunicados from "./pages/Comunicados";
import MetasPage from "./pages/Metas";

import EleitorNovo from "./pages/eleitores/EleitorNovo";

import Indicacoes from "./pages/indicacoes/Indicacoes";
import IndicacaoNova from "./pages/indicacoes/IndicacaoNova";
import IndicacoesPendentes from "./pages/indicacoes/IndicacoesPendentes";
import IndicacoesAprovadas from "./pages/indicacoes/IndicacoesAprovadas";
import PrimeiroAcesso from "./pages/indicacoes/PrimeiroAcesso";

import RequireAuth from "./contexts/RequireAuth";
import RequireCadastro from "./contexts/RequireCadastro";
import RequireDashboard from "./contexts/RequireDashboard";

export default function App() {
  return (
    <div className="gp-app-responsive">
    <Routes>
      <Route path="/" element={<Capa />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route path="/acesso-agenda" element={<AcessoAgenda />} />
      <Route path="/primeiro-acesso" element={<PrimeiroAcesso />} />

      <Route element={<RequireCadastro />}>
        <Route path="/agenda" element={<Agenda />} />
        <Route path="/nucleo-base" element={<NucleoBase />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/comunicados" element={<Comunicados />} />
        <Route path="/territorios/*" element={<Territorios />} />
        <Route path="/eleitores/novo" element={<EleitorNovo />} />

        <Route element={<RequireDashboard />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/base-politica" element={<Navigate to="/base-estrategica" replace />} />
          <Route path="/base-estrategica" element={<BasePolitica />} />
          <Route path="/base-estrategica/pessoas" element={<BasePolitica />} />
          <Route path="/base-estrategica/pessoas/todas" element={<BasePolitica />} />
          <Route path="/base-estrategica/publicos" element={<BasePolitica />} />
          <Route path="/base-estrategica/publicos/colaboradores" element={<BasePolitica />} />
          <Route path="/base-estrategica/publicos/apoiadores" element={<BasePolitica />} />
          <Route path="/base-estrategica/estrutura" element={<BasePolitica />} />
          <Route path="/base-estrategica/estrutura/roles-ativas" element={<BasePolitica />} />
          <Route path="/base-estrategica/estrutura/roles-inativas" element={<BasePolitica />} />
          <Route path="/base-estrategica/eleitores" element={<BasePolitica />} />
          <Route path="/base-estrategica/eleitores/bairros" element={<BasePolitica />} />
          <Route path="/base-estrategica/eleitores/condominios" element={<BasePolitica />} />
          <Route path="/base-estrategica/eleitores/areas-rurais" element={<BasePolitica />} />
          <Route path="/base-estrategica/nucleos" element={<BasePolitica />} />
          <Route path="/base-estrategica/nucleos/bairros" element={<BasePolitica />} />
          <Route path="/base-estrategica/nucleos/condominios" element={<BasePolitica />} />
          <Route path="/base-estrategica/nucleos/areas-rurais" element={<BasePolitica />} />
          <Route path="/governance" element={<Governance />} />
          <Route path="/logs" element={<Logs />} />
          <Route path="/logs/consulta" element={<LogsConsulta />} />
          <Route path="/metas" element={<MetasPage />} />

          <Route path="/indicacoes" element={<Indicacoes />} />
          <Route path="/indicacoes/nova" element={<IndicacaoNova />} />
          <Route path="/indicacoes/pendentes" element={<IndicacoesPendentes />} />
          <Route path="/indicacoes/aprovadas" element={<IndicacoesAprovadas />} />
        </Route>

        <Route path="*" element={<Navigate to="/agenda" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </div>
  );
}
