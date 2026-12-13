import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { VereadoresPage } from './pages/VereadoresPage';
import { VereadorPerfilPage } from './pages/VereadorPerfilPage';
import { BairrosPage } from './pages/BairrosPage';
import { ProjetosPage } from './pages/ProjetosPage';
import { VotacoesPage } from './pages/VotacoesPage';
import { AdminPage } from './pages/AdminPage';
import { loadIndex } from './lib/dataLoader';

export function App() {
  const [updatedAt, setUpdatedAt] = useState<string | undefined>(undefined);

  useEffect(() => {
    loadIndex()
      .then((idx) => setUpdatedAt(idx.atualizado_em))
      .catch(() => {});
  }, []);

  return (
    <BrowserRouter>
      <Layout updatedAt={updatedAt}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/vereadores" element={<VereadoresPage />} />
          <Route path="/vereadores/:id" element={<VereadorPerfilPage />} />
          <Route path="/bairros" element={<BairrosPage />} />
          <Route path="/projetos" element={<ProjetosPage />} />
          <Route path="/votacoes" element={<VotacoesPage />} />
          <Route path="/admin-campinas" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
