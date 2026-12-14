#!/usr/bin/env python3
"""
Processador oficial de dados do Radar Campinas (Observatório Cívico de Campinas-SP).
Transforma os arquivos brutos baixados do SAPL (data/sapl/) em JSONs leves,
estruturados e 100% fiéis aos dados oficiais em public/data/gestoes/leg-19/.
Classifica TODAS as propostas em 5 grupos simples com a mesma regra para todos os vereadores.
"""

import html
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "sapl"
TRANSP_DIR = ROOT / "data" / "transparencia"
PUBLIC_DATA_DIR = ROOT / "public" / "data"
GESTAO_ID = "leg-19"
LEGISLATURA_ID = 19
LEGISLATURA_NUM = 19
SAPL_BASE = "https://sapl.campinas.sp.leg.br"
TRANSP_BASE = "https://transparencia.campinas.sp.leg.br"
PORTAL_CAMARA = "https://www.campinas.sp.leg.br/"
EMENDAS_DIR = ROOT / "data" / "emendas"

OUT_DIR = PUBLIC_DATA_DIR / "gestoes" / GESTAO_ID
GRUPOS_DIR = OUT_DIR / "grupos"
OUT_DIR.mkdir(parents=True, exist_ok=True)
GRUPOS_DIR.mkdir(parents=True, exist_ok=True)

# Definição oficial e transparente dos 5 grupos (aplicada igualmente a todos os vereadores)
GRUPOS_DEFINICAO = [
    {
        "slug": "melhorias_bairros",
        "titulo": "Pedidos de melhoria nos bairros",
        "resumo": "Pedidos enviados à Prefeitura para obras, manutenção e serviços em ruas, praças, escolas e centros de saúde.",
        "regra": "Indicações (IND) e requerimentos que solicitam serviços físicos ou manutenção urbana (asfalto, tapa-buraco, iluminação/LED, limpeza, poda, roçagem, drenagem, bueiros, lombadas, sinalização, ônibus, água/esgoto, praças, quadras, escolas, creches, centros de saúde ou serviços junto a EMDEC, SANASA, CPFL, SETEC, SEINFRA, SMS, SME e Guarda Municipal).",
        "url_sapl": f"{SAPL_BASE}/materia/pesquisar-materia?tipo=9",
    },
    {
        "slug": "perguntas_cobrancas",
        "titulo": "Perguntas e cobranças",
        "resumo": "Pedidos de informação, esclarecimentos, audiências públicas, fiscalização, cobranças administrativas e moções de repúdio ou apelo.",
        "regra": "Moções de repúdio, protesto ou apelo; requerimentos que pedem informações, esclarecimentos, cópias de documentos, relatórios, prestação de contas, cronogramas, audiências públicas, concursos públicos, convocação ou fiscalização; e indicações gerais ao Executivo sem serviço físico em endereço específico.",
        "url_sapl": f"{SAPL_BASE}/materia/pesquisar-materia?tipo=4",
    },
    {
        "slug": "homenagens",
        "titulo": "Homenagens",
        "resumo": "Parabéns, aplausos, pesar, títulos de cidadão campineiro, diplomas de mérito, medalhas, nomes de rua ou praça e datas comemorativas.",
        "regra": "Verificado primeiro para todos os tipos (inclusive Projetos de Lei, Decretos Legislativos e Requerimentos): inclui moções e votos de aplauso, congratulações, louvor ou pesar; títulos de cidadão campineiro; diplomas de mérito e medalhas; sessões solenes; textos que dão nome a rua, praça, sistema de lazer, escola ou prédio público; e textos que criam dia, semana ou mês comemorativo no calendário oficial.",
        "url_sapl": f"{SAPL_BASE}/materia/pesquisar-materia?tipo=8",
    },
    {
        "slug": "propostas_lei",
        "titulo": "Propostas de lei",
        "resumo": "Projetos que criam ou alteram leis e regras oficiais para a cidade (já descontadas as homenagens).",
        "regra": "Projetos de Lei Ordinária (PLO), Projetos de Lei Complementar (PLC), Propostas de Emenda à Lei Orgânica (PELOM), Substitutivos (SUBST), Projetos de Decreto Legislativo (PDL) e Projetos de Resolução (PRE) que não foram enquadrados como homenagem na etapa anterior.",
        "url_sapl": f"{SAPL_BASE}/materia/pesquisar-materia?tipo=1",
    },
    {
        "slug": "outros",
        "titulo": "Outros",
        "resumo": "Emendas ao orçamento ou a projetos, atas de reuniões, protocolados, recursos, frentes parlamentares e atos internos.",
        "regra": "Todo registro oficial que não entra nos 4 grupos acima: emendas parlamentares e impositivas (EMEND, EMIMP e variações), atas de reuniões, protocolados (PPREF/PRTCM), ofícios, recursos, requerimentos regimentais internos e criação de frentes ou comissões especiais.",
        "url_sapl": f"{SAPL_BASE}/materia/pesquisar-materia",
    },
]

# Principais bairros, distritos e regiões de Campinas-SP
BAIRROS_CAMPINAS = [
    # Distritos e grandes regiões
    "Barão Geraldo", "Sousas", "Joaquim Egídio", "Nova Aparecida", "Campo Grande", "Ouro Verde",
    "Distrito Industrial", "Cidade Universitária",
    # Região Central e entorno
    "Centro", "Cambuí", "Guanabara", "Jardim Guanabara", "Taquaral", "Parque Taquaral",
    "Castelo", "Jardim Chapadão", "Botafogo", "Bonfim", "Bosque", "Ponte Preta", "Proença",
    "Jardim Proença", "Nova Campinas", "Alto da Nova Campinas", "Vila Itapura", "Vila Industrial",
    "Vila Nova", "Vila Marieta", "Vila João Jorge", "Vila Lemos", "Vila Teixeira", "Vila Brandina",
    "Vila Georgina", "Vila Orozimbo Maia", "Vila Nogueira", "Vila Costa e Silva", "Vila São Bento",
    "Vila Castelo Branco", "Vila Pompeia", "Vila Rica", "Vila Perseu Leite de Barros",
    "Vila Padre Anchieta", "Vila Aeroporto", "Vila União", "Parque Residencial Vila União",
    "Vila Mimosa", "Vila Real", "Vila Boa Vista", "Vila 31 de Março", "Vila Renascença",
    "Vila Santana", "Vila Nova Teixeira", "Vila José Iório", "Vila Campos Sales", "Vila Padre Manoel da Nóbrega",
    # Jardins muito citados
    "Jardim Florence", "Jardim Florence I", "Jardim Florence II",
    "Jardim Novo Campos Elíseos", "Jardim Novo Campos Eliseos", "Jardim Campos Elíseos", "Jardim Campos Eliseos",
    "Jardim Santa Genebra", "Jardim Santa Lúcia", "Jardim Santa Mônica", "Jardim Santa Amália",
    "Jardim Santa Terezinha", "Jardim Santa Rosa", "Jardim Santa Cândida", "Jardim Santa Eudóxia",
    "Jardim Santa Marcelina", "Jardim Santa Odila",
    "Jardim Paraíso de Viracopos", "Jardim Paraiso de Viracopos", "Jardim Planalto de Viracopos",
    "Jardim Aeronave de Viracopos", "Jardim Aeroporto",
    "Jardim Yeda", "Jardim Capivari", "Jardim Rossin", "Jardim Carlos Lourenço",
    "Jardim Nova Europa", "Jardim Maria Rosa", "Jardim do Lago", "Jardim do Lago Continuação",
    "Jardim dos Oliveiras", "Jardim Brasil", "Jardim Eulina", "Jardim Santana",
    "Jardim Morumbi", "Jardim Tamoio", "Jardim Petrópolis", "Jardim Santo Antônio",
    "Jardim Andorinhas", "Jardim Ipaussurama", "Jardim Amoreiras", "Jardim do Trevo",
    "Jardim São Gabriel", "Jardim Esmeraldina", "Jardim São Vicente", "Jardim São Pedro",
    "Jardim Itatinga", "Jardim Londres", "Jardim Garcia", "Jardim Aurélia", "Jardim Miranda",
    "Jardim Bela Vista", "Jardim Nossa Senhora Auxiliadora", "Jardim Conceição",
    "Jardim Boa Esperança", "Jardim Campineiro", "Jardim São Marcos", "Jardim Marisa",
    "Jardim Fernanda", "Jardim São José", "Jardim São Cristóvão", "Jardim Profilurb",
    "Jardim Nova Mercedes", "Jardim Bassoli", "Jardim Lisa", "Jardim Maracanã",
    "Jardim Novo Maracanã", "Jardim das Bandeiras", "Jardim Primavera", "Jardim Paulicéia",
    "Jardim Pacaembu", "Jardim Paranapanema", "Jardim das Paineiras", "Jardim Flamboyant",
    "Jardim Guarani", "Jardim Madalena", "Jardim Magnólia", "Jardim San Diego",
    "Jardim São Fernando", "Jardim São Quirino", "Jardim Amazonas", "Jardim América",
    "Jardim Nova América", "Jardim Itatiaia", "Jardim Leonor", "Jardim Miriam",
    "Jardim Nilópolis", "Jardim Nova Espírito Santo", "Jardim Ouro Branco",
    "Jardim Palmeiras", "Jardim Paraíso", "Jardim Planalto", "Jardim Regina",
    "Jardim São Domingos", "Jardim São Gonçalo", "Jardim São Paulo", "Jardim Sul",
    "Jardim Vista Alegre", "Jardim Shangai", "Jardim Baronesa", "Jardim Monte Cristo",
    "Jardim Metonópolis", "Jardim Liliza", "Jardim das Oliveiras", "Jardim Melina",
    "Jardim Adhemar de Barros", "Jardim Myrian Moreira da Costa", "Jardim Itaiú",
    # Parques e Conjuntos
    "Parque Valença", "Parque Valença I", "Parque Valença II", "Parque Valenca", "Parque Valenca I", "Parque Valenca II",
    "Parque da Figueira", "Parque São Quirino", "Parque Via Norte", "Parque Montreal",
    "Parque Industrial", "Parque Universitário de Viracopos", "Parque Vista Alegre",
    "Parque Prado", "Parque Oziel", "Parque das Universidades", "Parque Brasília",
    "Parque Fazendinha", "Parque Itália", "Parque Jambeiro", "Parque Tropical",
    "Parque Xangrilá", "Parque Dom Pedro II", "Parque Santa Bárbara", "Parque Shalon",
    "Parque Telesp", "Parque Anhumas", "Parque Imperador", "Parque das Flores",
    "Parque Floresta", "Parque São Jorge", "Parque Cidade de Campinas", "Parque dos Jacarandás",
    "Parque dos Pomares", "Parque Ceasa", "Parque Ecológico", "Parque das Indústrias",
    "Parque Itajaí", "Parque Itajai", "Parque Jatibaia",
    # DICs, Satélite Íris, Residenciais e Chácaras
    "DIC I", "DIC II", "DIC III", "DIC IV", "DIC V", "DIC VI",
    "Cidade Satélite Íris", "Satélite Íris", "Satélite Íris I", "Satélite Íris II", "Satélite Íris III", "Satélite Íris IV",
    "Chácara da Barra", "Chácara Primavera", "Chácaras Campos dos Amarais", "Campos dos Amarais",
    "Mansões Santo Antônio", "Swiss Park", "Real Parque", "San Martin", "Vida Nova",
    "Residencial Cosmos", "Residencial Sirius", "Residencial São José", "Residencial Parque São Bento",
    "Residencial Novo Mundo", "Residencial Parque da Fazenda", "Residencial Shangrilá",
    "Recanto do Sol", "Gramado", "Alphaville", "Guará", "Recanto dos Dourados",
    "Conjunto Habitacional Padre Anchieta", "Conjunto Habitacional Vida Nova",
    "Conjunto Habitacional Edivaldo Orsi", "Conjunto Mauro Marcondes",
    "Costa e Silva", "Flamboyant", "Cura D'Ars", "São Bernardo", "Swift",
]

BAIRRO_CANON = {
    "Jardim Guanabara": "Guanabara",
    "Jardim Proença": "Proença",
    "Parque Residencial Vila União": "Vila União",
    "Jardim Florence I": "Jardim Florence",
    "Jardim Florence II": "Jardim Florence",
    "Jardim Novo Campos Eliseos": "Jardim Novo Campos Elíseos",
    "Jardim Campos Eliseos": "Jardim Campos Elíseos",
    "Jardim Paraiso de Viracopos": "Jardim Paraíso de Viracopos",
    "Jardim do Lago Continuação": "Jardim do Lago",
    "Jardim das Oliveiras": "Jardim dos Oliveiras",
    "Parque Valença I": "Parque Valença",
    "Parque Valença II": "Parque Valença",
    "Parque Valenca": "Parque Valença",
    "Parque Valenca I": "Parque Valença",
    "Parque Valenca II": "Parque Valença",
    "Parque Itajai": "Parque Itajaí",
    "Satélite Íris": "Cidade Satélite Íris",
    "Satélite Íris I": "Cidade Satélite Íris",
    "Satélite Íris II": "Cidade Satélite Íris",
    "Satélite Íris III": "Cidade Satélite Íris",
    "Satélite Íris IV": "Cidade Satélite Íris",
    "Conjunto Habitacional Padre Anchieta": "Vila Padre Anchieta",
    "Conjunto Habitacional Vida Nova": "Vida Nova",
    "Chácaras Campos dos Amarais": "Campos dos Amarais",
    "Flamboyant": "Jardim Flamboyant",
    "Costa e Silva": "Vila Costa e Silva",
}

TEMAS_REGRAS = [
    ("infraestrutura", "Ruas, asfalto e bueiros", [
        "asfalto", "paviment", "tapa-buraco", "tapa buraco", "buraco", "calçamento",
        "calcamento", "drenagem", "bueiro", "galeria", "boca de lobo", "recapeamento",
        "seinfra", "alagamento", "meio-fio", "sarjeta", "motoniveladora", "cascalhamento",
        "guia e sarjeta", "ponte", "viaduto", "passarela",
    ]),
    ("limpeza", "Limpeza, lixo e poda", [
        "limpeza", "varrição", "varricao", "capinação", "capinacao", "roçagem", "rocagem",
        "entulho", "lixo", "lixeira", "poda", "árvore", "arvore", "galho", "terreno baldio",
        "meio ambiente", "ambiental", "coleta", "reciclagem", "descarte", "ecoponto", "mato",
    ]),
    ("iluminacao", "Iluminação e praças", [
        "iluminação", "iluminacao", "luminária", "luminaria", "poste", "cpfl",
        "lâmpada", "lampada", "led", "praça", "praca", "quadra", "academia ao ar livre",
        "parque", "cemitério", "cemiterio", "setec", "sistema de lazer", "playground",
    ]),
    ("transito", "Trânsito e ônibus", [
        "emdec", "transurc", "brt", "trânsito", "transito", "lombada", "faixa de pedestre",
        "semáforo", "semaforo", "sinalização", "sinalizacao", "ônibus", "onibus", "transporte",
        "ciclovia", "estacionamento", "mobilidade", "abrigo", "ponto de parada", "ponto de onibus",
        "redutor de velocidade", "faixa elevada", "rotatória", "rotatoria",
    ]),
    ("saude", "Saúde", [
        "saúde", "saude", "centro de saude", "centro de saúde", "ubs", "upa", "hospital",
        "mário gatti", "mario gatti", "médico", "medico", "medicamento", "farmácia", "farmacia",
        "vacina", "enferm", "sus", "sms", "caps", "posto de saúde", "exame", "autis",
        "tea", "saúde mental", "odontol", "dengue", "zoonoses",
    ]),
    ("educacao", "Escolas e creches", [
        "educação", "educacao", "escola", "creche", "cei ", "cemei", "emei", "emef",
        "nave-mãe", "nave mae", "professor", "aluno", "estudante", "ensino", "sme",
        "merenda", "alfabetiz", "universit", "bibliotec",
    ]),
    ("saneamento", "Água e esgoto", [
        "sanasa", "água", "agua", "esgoto", "vazamento", "saneamento", "abastecimento",
        "adutora", "poço", "poco", "córrego", "corrego", "hídrica", "hidrica",
    ]),
    ("seguranca", "Segurança", [
        "guarda municipal", "segurança", "seguranca", "policiamento", "ronda",
        "violência", "violencia", "patrulha", "câmera", "camera", "monitoramento",
        "defesa civil", "cimcamp",
    ]),
    ("orcamento", "Dinheiro público e impostos", [
        "orçamento", "orcamento", "loa", "ldo", "ppa", "iptu", "iss", "imposto",
        "taxa", "isenção", "isencao", "tribut", "emenda", "crédito", "credito",
        "financeir", "fiscal", "patrimônio", "permuta", "servidor", "salário",
    ]),
    ("direitos", "Direitos, cultura e esporte", [
        "mulher", "idoso", "criança", "crianca", "deficiência", "deficiencia", "pcd",
        "acessibilidade", "cultura", "esporte", "turismo", "lazer", "juventude",
        "animal", "animais", "pet", "assistência social", "assistencia social", "habitação",
    ]),
    ("homenagens", "Homenagens e datas", [
        "título de cidad", "titulo de cidad", "diploma de mérito", "diploma de merito",
        "comenda", "medalha", "moção", "mocao", "aplausos", "aplauso", "congratula",
        "pesar", "dia municipal", "semana municipal", "denominação", "denominacao",
        "denomina", "homenagem", "honra ao mérito",
    ]),
]

# Regras determinísticas de classificação dos 5 grupos
RE_NOME_LOCAL = re.compile(
    r"\b(denominacao|denomina|passa a denominar|passa a chamar|da o nome|da nome|altera o nome|altera a denominacao)\b.{0,80}\b(rua|avenida|av\.|travessa|praca|quadra|escola|creche|cmei|cemei|emei|emef|nave-mae|nave mae|ubs|unidade|posto|centro de saude|ginasio|estadio|parque|largo|viaduto|ponte|espaco|logradouro|via publica|sistema de lazer|centro|mercado|complexo|arena|alameda|estrada|conjunto|loteamento|hospital|upa|auditorio|teatro|biblioteca|cemiterio|rotatoria|ciclovia|proprio publico|bem publico)\b"
)
RE_NOME_LOCAL_INV = re.compile(
    r"\b(rua|avenida|travessa|praca|quadra|escola|creche|cemei|emei|emef|ubs|centro de saude|ginasio|parque|viaduto|espaco|logradouro|via publica|sistema de lazer)\b.{0,50}\b(denominacao|passa a denominar|passa a chamar|recebe o nome|tera o nome)\b"
)
RE_DATA_COMEM = re.compile(
    r"\b(dia municipal|semana municipal|mes municipal|ano municipal|calendario oficial|calendario de eventos|inclui no calendario|incluir no calendario|institui o dia|cria o dia|institui a semana|cria a semana|institui o mes|comemorad[oa] anualmente)\b"
)
HOMENAGEM_KWS = [
    "titulo de cidadao", "titulo de cidada", "titulo honorifico",
    "cidadao campineiro", "cidada campineira",
    "diploma de merito", "diploma de honra", "diploma de ativismo", "concede diploma",
    "concede medalha", "concede titulo", "concede comenda", "outorga ",
    "mocao de aplauso", "mocao de congratula", "mocao de louvor", "mocao de pesar",
    "voto de aplauso", "votos de aplauso", "voto de congratula", "votos de congratula",
    "voto de louvor", "votos de louvor", "voto de pesar", "votos de pesar",
    "manifestacao de pesar", "manifestacao de aplauso", "pesar pelo falecimento", "condolencias",
    "congratulacoes e aplausos", "aplausos e congratulacoes", "congratulacoes",
    "comenda ", "medalha ", "honra ao merito", "homenagem ", "homenagear", "sessao solene",
    "reuniao solene", "solenidade em homenagem", "solenidade alusiva", "solenidade do dia",
    "parabeniza", "felicitacoes",
]
PERGUNTA_FORTE_KWS = [
    "informacoes", "informacao sobre", "esclarecimentos", "esclarecimento", "explicacoes",
    "prestacao de contas", "audiencia publica", "sessao popular", "copia do ", "copia de ",
    "copia integral", "relatorio ", "cronograma", "convocacao", "convocar", "transparencia",
    "cumprimento da lei", "regulamentacao da lei", "concurso publico", "processo seletivo",
    "prorrogacao do concurso", "pagamento de ", "repasse de ", "reajuste ", "justificativa ",
    "motivo pelo qual", "reuniao tecnica", "reuniao para tratar", "licitacao", "quadro de servidores",
    "repudio", "repudia", "protesto", "protesta", "apela ", "apelo ",
]
BAIRRO_MELHORIA_KWS = [
    "asfalto", "asfaltica", "paviment", "tapa-buraco", "tapa buraco", "buraco", "calcamento",
    "drenagem", "bueiro", "galeria", "boca de lobo", "recapeamento", "meio-fio", "sarjeta",
    "motoniveladora", "cascalhamento", "limpeza", "varricao", "capinacao", "entulho", "lixo",
    "lixeira", "poda", "rocagem", "arvore", "galho", "mato", "terreno baldio", "ecoponto",
    "iluminacao", "luminaria", "poste", "lampada", "led", "cpfl", "praca", "quadra",
    "academia ao ar livre", "playground", "lombada", "faixa de pedestre", "faixa elevada",
    "semaforo", "sinalizacao", "redutor de velocidade", "rotatoria", "onibus", "abrigo",
    "parada de onibus", "ponto de parada", "ponto de onibus", "ciclovia", "transito", "emdec",
    "esgoto", "vazamento", "agua potavel", "saneamento", "adutora", "sanasa", "corrego",
    "reforma", "construcao", "manutencao", "revitalizacao", "recuperacao", "instalacao",
    "implantacao", "substituicao", "reparo", "desobstrucao", "patrolamento", "terraplanagem",
    "vistoria tecnica", "ronda", "policiamento", "guarda municipal", "camera",
    "centro de saude", "ubs", "upa", "posto de saude", "escola", "creche", "cemei", "emei",
    "emef", "nave-mae", "nave mae", "medicamento", "seinfra", "setec", "sms", "sme",
    "rua ", "avenida ", "av. ", "bairro ", "jardim ", "parque ", "vila ", "dic ",
]
PL_SIGLAS = {"PLO", "PL", "PLC", "PELOM", "PELO", "SUBST", "PLSUB", "PDL", "PRE", "PR"}
EMENDA_SIGLAS = {
    "EMEND", "EMADI", "EMIMP", "EMMEN", "EMMOD", "EMSUB", "EMSUP", "EIEXE",
    "EMEMD", "EMPPA", "EImp", "EMDF", "EMDA", "EMSU", "EMDS",
}


def strip_accents(text: str) -> str:
    return "".join(
        c for c in unicodedata.normalize("NFD", text or "")
        if unicodedata.category(c) != "Mn"
    )


def norm(text: str) -> str:
    return re.sub(r"\s+", " ", strip_accents(text).lower()).strip()


def https_url(url):
    if not url:
        return None
    if url.startswith("/"):
        return f"{SAPL_BASE}{url}"
    return url.replace("http://sapl.campinas.sp.leg.br", SAPL_BASE)


def load_raw(name: str, optional: bool = False):
    path = RAW_DIR / name
    if optional and not path.exists():
        return []
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def classificar_grupo(sigla: str, ementa: str) -> str:
    """
    Regra única e determinística aplicada a TODAS as propostas de TODOS os vereadores.
    Ordem de prioridade:
      1. homenagens
      2. propostas_lei
      3. perguntas_cobrancas / melhorias_bairros (para IND, SIGAI e REQ)
      4. outros
    """
    e = norm(ementa)

    # 1. Homenagens (checado antes de PL/PDL/REQ porque homenagens aparecem em vários tipos)
    if sigla in ("MOC", "Moção"):
        if any(k in e for k in ("repudio", "repudia", "protesto", "protesta", "apela ", "apelo ", "audiencia publica")):
            return "perguntas_cobrancas"
        return "homenagens"

    if sigla in ("PLO", "PL", "PLC", "PDL", "PRE", "PR", "REQ", "IND", "ID", "SIGAI", "SUBST", "PLSUB"):
        is_hom = (
            any(k in e for k in HOMENAGEM_KWS)
            or bool(RE_NOME_LOCAL.search(e))
            or bool(RE_NOME_LOCAL_INV.search(e))
            or bool(RE_DATA_COMEM.search(e))
        )
        if is_hom and not any(k in e for k in ("repudio", "repudia", "protesto", "protesta")):
            return "homenagens"

    # 2. Propostas de lei (textos com força de lei ou norma municipal, descontadas homenagens)
    if sigla in PL_SIGLAS:
        return "propostas_lei"

    # 3. Indicações e Requerimentos -> Pedidos de melhoria nos bairros vs Perguntas/cobranças
    if sigla in ("IND", "ID", "SIGAI"):
        if any(k in e for k in BAIRRO_MELHORIA_KWS):
            return "melhorias_bairros"
        return "perguntas_cobrancas"

    if sigla == "REQ":
        if any(k in e for k in ("frente parlamentar", "comissao especial", "comissao processante", "regime de urgencia", "retirada da tramitacao", "retirada de pauta", "adiamento", "prorrogacao de prazo", "licenca ")):
            return "outros"
        if any(k in e for k in PERGUNTA_FORTE_KWS):
            return "perguntas_cobrancas"
        if any(k in e for k in BAIRRO_MELHORIA_KWS):
            return "melhorias_bairros"
        if any(k in e for k in ("fiscaliz", "providenc", "cobr", "solicitando", "solicita", "requer ")):
            return "perguntas_cobrancas"
        return "outros"

    # 4. Outros (Emendas, Atas, Protocolados, Ofícios, Recursos)
    return "outros"


BAIRROS_NORM = sorted(
    [(b, re.compile(r"(?<![a-z0-9])" + re.escape(norm(b)) + r"(?![a-z0-9])")) for b in BAIRROS_CAMPINAS],
    key=lambda x: len(x[0]),
    reverse=True,
)

STREET_RE = re.compile(
    r"\b((?:Rua|Avenida|Av\.|Travessa|Tv\.|Alameda|Estrada|Rodovia|Rod\.)\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-Za-zÁÉÍÓÚÂÊÔÃÕÇáéíóúâêôãõç0-9\.\-\s]{3,55}?)(?=\s*(?:,|–|\s-\s|\bn[º°\.]|\bn[uú]mero|\bno\s+bairro|\bna\s+altura|\bem\s+toda|\bbairro\b|\bconjunto\b|\bconj\.|\bcep\b|\(|\bem\s+frente|\bfrente\s+ao|\besquina|\bentre\b|\baté\b|\bpróximo|\bproximo|\bao\s+lado|\blocalizad|\bsituad|\bcampinas\b|\.|;|$))",
    re.IGNORECASE,
)

TIPO_PEDIDO_REGRAS = [
    ("drenagem_bueiro", "Bueiro, boca de lobo e drenagem", ["bueiro", "boca de lobo", "galeria", "drenagem", "alagamento", "desobstrucao", "sarjeta", "corrego"]),
    ("tapa_buraco_asfalto", "Asfalto, calçamento e tapa-buraco", ["tapa-buraco", "tapa buraco", "buraco", "asfalto", "asfaltica", "paviment", "calcamento", "recapeamento", "patrolamento", "terraplanagem", "motoniveladora", "cascalhamento", "meio-fio"]),
    ("limpeza_capinacao", "Limpeza, capinação, lixo e poda", ["limpeza", "varricao", "capinacao", "rocagem", "entulho", "lixo", "lixeira", "poda", "arvore", "galho", "mato", "terreno baldio", "ecoponto"]),
    ("iluminacao", "Iluminação pública e postes", ["iluminacao", "luminaria", "poste", "lampada", "led", "luz ", "cpfl"]),
    ("transito_lombada", "Lombada, faixa e sinalização de trânsito", ["lombada", "faixa de pedestre", "faixa elevada", "semaforo", "sinalizacao", "transito", "redutor de velocidade", "emdec", "estacionamento", "rotatoria"]),
    ("transporte_onibus", "Ônibus e paradas", ["onibus", "parada de onibus", "ponto de parada", "ponto de onibus", "abrigo", "linha de onibus", "transporte coletivo", "transporte publico", "brt"]),
    ("agua_esgoto", "Água, esgoto e vazamento", ["sanasa", "esgoto", "vazamento", "agua potavel", "saneamento", "adutora"]),
    ("praca_quadra", "Praças, quadras e áreas de lazer", ["praca", "quadra", "academia ao ar livre", "parque", "campo de futebol", "playground", "parquinho", "sistema de lazer"]),
    ("saude_ubs", "Centro de saúde e atendimento", ["centro de saude", "ubs", "upa", "posto de saude", "unidade de saude", "medicamento", "hospital", "mario gatti", "medico", "dentista"]),
    ("escola_creche", "Escolas e creches", ["escola", "creche", "cemei", "emei", "emef", "nave-mae", "nave mae", "sala de aula", "merenda"]),
    ("seguranca_ronda", "Ronda e segurança", ["ronda", "policiamento", "guarda municipal", "camera", "monitoramento"]),
]


def detect_tipo_pedido(ementa: str):
    e = norm(ementa)
    for slug, label, kws in TIPO_PEDIDO_REGRAS:
        if any(k in e for k in kws):
            return slug, label
    return "outro_servico", "Outros serviços urbanos"


def pick_best_street_display(names: list):
    counts = Counter(names)
    best = max(
        counts.keys(),
        key=lambda s: (counts[s], any(ord(c) > 127 for c in s), len(s)),
    )
    # Converte strings em MAIÚSCULAS (inclusive após "Avenida "/"Travessa ") para Title Case legível
    parts = best.split()
    rest = " ".join(parts[1:]) if len(parts) > 1 else best
    if best.isupper() or (rest and rest.isupper()):
        minor = {"da", "de", "do", "das", "dos", "e", "em", "na", "no", "a", "o"}
        words = best.lower().split()
        titled = []
        for idx, w in enumerate(words):
            if idx > 0 and w in minor:
                titled.append(w)
            elif re.match(r"^[ivx]+$", w) and idx > 0:
                titled.append(w.upper())
            else:
                titled.append(w.capitalize())
        return " ".join(titled)
    return best


def detect_bairro(ementa: str):
    n = norm(ementa)
    for b, rx in BAIRROS_NORM:
        if rx.search(n):
            return BAIRRO_CANON.get(b, b)
    return None


def detect_rua(ementa: str):
    m = STREET_RE.search(ementa or "")
    if not m:
        return None
    rua = re.sub(r"\s+", " ", m.group(1)).strip(" ,.-;:–")
    rua = re.sub(r"^Av\.?\s+", "Avenida ", rua, flags=re.IGNORECASE)
    rua = re.sub(r"^Tv\.?\s+", "Travessa ", rua, flags=re.IGNORECASE)
    rua = re.sub(r"^Rod\.?\s+", "Rodovia ", rua, flags=re.IGNORECASE)
    if len(rua) < 7 or len(rua) > 58:
        return None
    if norm(rua) in ("rua principal", "avenida principal", "rua publica", "rua projetada", "rua sem nome"):
        return None
    return rua


def detect_tema(ementa: str, tipo_sigla: str):
    n = norm(ementa)
    if tipo_sigla in ("MOC", "Moção", "PDL") and any(k in n for k in ("diploma", "medalha", "cidadao", "aplauso", "pesar", "congratula", "homenagem")):
        return "homenagens"
    scores = {}
    for slug, _label, kws in TEMAS_REGRAS:
        hits = sum(1 for kw in kws if kw in n)
        if hits:
            scores[slug] = hits
    if not scores:
        return "outros"
    best = max(scores.items(), key=lambda kv: (kv[1], 1 if kv[0] != "homenagens" else 0))
    return best[0]


def build_councilor_aliases(parlamentares_leg):
    aliases = {}
    for p in parlamentares_leg:
        pid = p["id"]
        np_norm = norm(p["nome_parlamentar"])
        nc_norm = norm(p.get("nome_completo") or "")
        aliases[np_norm] = pid
        if nc_norm:
            aliases[nc_norm] = pid
        parts = np_norm.split()
        if len(parts) >= 2:
            aliases[" ".join(parts[:2])] = pid
    return aliases


def parse_observacao_votos(obs: str, n_nao: int, n_abs: int, aliases: dict):
    if not obs or (n_nao == 0 and n_abs == 0):
        return [], []

    sorted_aliases = sorted(aliases.keys(), key=len, reverse=True)

    def find_ids_in_segment(seg: str):
        nseg = norm(seg)
        found = []
        used_spans = []
        for alias in sorted_aliases:
            rx = re.compile(r"(?<![a-z0-9])" + re.escape(alias) + r"(?![a-z0-9])")
            for m in rx.finditer(nseg):
                span = m.span()
                if any(not (span[1] <= s0 or span[0] >= s1) for s0, s1 in used_spans):
                    continue
                pid = aliases[alias]
                if pid not in found:
                    found.append(pid)
                used_spans.append(span)
        return found

    contrarios = []
    abstencoes = []

    if n_nao > 0 and n_abs == 0:
        contrarios = find_ids_in_segment(obs)
    elif n_abs > 0 and n_nao == 0:
        abstencoes = find_ids_in_segment(obs)
    else:
        chunks = re.split(
            r"[\r\n\.]+|(?=\babsten[cç])|(?=\b(?:votos?\s+)?contr[aá]ri)|(?=\bvotos?\s+n[aã]o\b)",
            obs,
            flags=re.IGNORECASE,
        )
        current_bucket = None
        for ch in chunks:
            nch = norm(ch)
            if not nch:
                continue
            if "abstenc" in nch or "abstev" in nch:
                current_bucket = "abs"
            elif "contrar" in nch or "voto nao" in nch or "votos nao" in nch:
                current_bucket = "nao"
            ids = find_ids_in_segment(ch)
            if current_bucket == "abs":
                for pid in ids:
                    if pid not in abstencoes:
                        abstencoes.append(pid)
            elif current_bucket == "nao":
                for pid in ids:
                    if pid not in contrarios:
                        contrarios.append(pid)

    return contrarios, abstencoes


def clean_bio(bio: str) -> str:
    if not bio:
        return ""
    text = re.sub(r"<[^>]+>", " ", bio)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def clean_rich_text(raw: str) -> str:
    if not raw:
        return ""
    text = re.sub(r"(?i)<\s*br\s*/?\s*>", "\n", raw)
    text = re.sub(r"(?i)</\s*(p|div|li|tr|h[1-6])\s*>", "\n", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    lines = [re.sub(r"[ \t\r]+", " ", ln).strip() for ln in text.split("\n")]
    out = []
    for ln in lines:
        if ln:
            out.append(ln)
        elif out and out[-1] != "":
            out.append("")
    return "\n".join(out).strip()


def is_sessao_leg_atual(s: dict) -> bool:
    if s.get("legislatura_numero") == LEGISLATURA_NUM:
        return True
    if s.get("legislatura") == LEGISLATURA_ID:
        return True
    return False


def get_sessao_tipo_id(s: dict) -> int:
    if isinstance(s.get("tipo_id"), int):
        return s["tipo_id"]
    if isinstance(s.get("tipo"), int):
        return s["tipo"]
    return 0


def get_sessao_tipo_nome(s: dict, tipos_sessao: dict) -> str:
    if isinstance(s.get("tipo"), str) and s["tipo"]:
        return s["tipo"]
    return tipos_sessao.get(get_sessao_tipo_id(s), {}).get("nome", "Sessão")


def get_sessao_titulo(s: dict, tipo_nome: str) -> str:
    if s.get("__str__"):
        return s["__str__"]
    num = s.get("numero")
    leg = s.get("legislatura") or f"{LEGISLATURA_NUM}ª Legislatura"
    return f"{num}ª Reunião {tipo_nome} ({leg})"


def load_transp(name: str):
    path = TRANSP_DIR / name
    if not path.exists():
        return []
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def to_float(val) -> float:
    if val is None or val == "":
        return 0.0
    try:
        return round(float(str(val).replace(",", ".")), 2)
    except Exception:
        return 0.0


def empty_gasto_totals():
    return {
        "total_geral": 0.0,
        "total_gabinete": 0.0,
        "funcionarios": 0.0,
        "subsidio_bruto": 0.0,
        "subsidio_liquido": 0.0,
        "combustivel": 0.0,
        "combustivel_litros": 0.0,
        "material": 0.0,
        "honrarias": 0.0,
        "viagens": 0.0,
        "reprografia_qtd": 0,
        "correspondencia_qtd": 0,
    }


def finalize_totals(t: dict) -> dict:
    for k in ("funcionarios", "subsidio_bruto", "subsidio_liquido", "combustivel", "combustivel_litros", "material", "honrarias", "viagens"):
        t[k] = round(t[k], 2)
    t["total_gabinete"] = round(t["funcionarios"] + t["combustivel"] + t["material"] + t["honrarias"] + t["viagens"], 2)
    t["total_geral"] = round(t["total_gabinete"] + t["subsidio_bruto"], 2)
    return t


def process_transparencia(vereadores_out: list, parlamentares_raw: dict, now_iso: str):
    if not TRANSP_DIR.exists():
        return None, None, None, {}

    ver_by_id = {v["id"]: v for v in vereadores_out}
    by_mat = {}
    by_name = {}
    for v in vereadores_out:
        pid = v["id"]
        raw = parlamentares_raw.get(pid, {})
        mat = re.sub(r"^CM", "", (raw.get("matricula") or "").strip(), flags=re.I)
        if mat:
            by_mat[mat] = pid
        by_name[norm(v["nome_completo"])] = pid
        by_name[norm(v["nome"])] = pid

    TIPO_COMBUSTIVEL_MAP = {
        "1": "Gasolina",
        "2": "Etanol",
        "3": "Diesel",
        "4": "GNV",
    }
    TIPO_CORRESP_MAP = {
        "S": "Carta Simples",
        "R": "Carta Registrada",
        "A": "AR (Aviso de Recebimento)",
        "D": "SEDEX",
    }

    slug_by_pid = {}
    per_parl = {}
    for v in vereadores_out:
        pid = v["id"]
        per_parl[pid] = {
            "totais": empty_gasto_totals(),
            "por_ano": {"2025": empty_gasto_totals(), "2026": empty_gasto_totals()},
            "mensal": defaultdict(lambda: {
                "funcionarios": 0.0,
                "subsidio_bruto": 0.0,
                "subsidio_liquido": 0.0,
                "combustivel": 0.0,
                "material": 0.0,
                "honrarias": 0.0,
                "viagens": 0.0,
                "reprografia_qtd": 0,
                "correspondencia_qtd": 0,
                "vagas": 0,
            }),
            "cargos_mensal": [],
            "salarios": [],
            "combustivel_itens": [],
            "material_itens": [],
            "reprografia_mensal": [],
            "correspondencia_mensal": [],
            "honrarias_itens": [],
            "viagens_itens": [],
        }

    def _add_amount(pid: int, ano: int, mes: int, field: str, val: float, extra_litros: float = 0.0):
        if pid not in per_parl:
            return
        ano_s = str(ano)
        ym = f"{ano:04d}-{mes:02d}"
        st = per_parl[pid]
        st["totais"][field] += val
        if ano_s in st["por_ano"]:
            st["por_ano"][ano_s][field] += val
        if extra_litros:
            st["totais"]["combustivel_litros"] += extra_litros
            if ano_s in st["por_ano"]:
                st["por_ano"][ano_s]["combustivel_litros"] += extra_litros
        if mes <= 12:
            st["mensal"][ym][field] += val

    # 1. Funcionários por gabinete (2025 + 2026)
    for ano in (2025, 2026):
        for r in load_transp(f"funcionarios_gabinete_{ano}.json"):
            vinfo = r.get("vereador") or {}
            pid = vinfo.get("idSAPL")
            if pid not in per_parl:
                continue
            if vinfo.get("slug"):
                slug_by_pid[pid] = vinfo["slug"]
            dref = (r.get("data_referencia") or f"{ano}-01-01")
            m_ano = int(dref[:4])
            m_mes = int(dref[5:7])
            ym = f"{m_ano:04d}-{m_mes:02d}"
            val = to_float(r.get("total_mes"))
            vagas = int(r.get("vagas_ocupadas") or 0)
            cargo_nome = (r.get("cargo") or {}).get("nome") or "Cargo de gabinete"
            _add_amount(pid, m_ano, m_mes, "funcionarios", val)
            per_parl[pid]["mensal"][ym]["vagas"] += vagas
            per_parl[pid]["cargos_mensal"].append({
                "ym": ym,
                "ano": m_ano,
                "mes": m_mes,
                "cargo": cargo_nome,
                "vagas": vagas,
                "total": val,
            })

    # 2. Remuneração mensal dos vereadores (2025 + 2026, inclui mês 13 = 13º)
    for ano in (2025, 2026):
        for r in load_transp(f"remuneracao_vereadores_{ano}.json"):
            mat = str(r.get("matricula") or "").strip()
            nm = norm(r.get("nome_servidor") or "")
            pid = by_mat.get(mat) or by_name.get(nm)
            if pid not in per_parl:
                continue
            m_ano = int(r.get("ano") or ano)
            m_mes = int(r.get("mes") or 1)
            bruto = to_float(r.get("bruto"))
            eventuais = to_float(r.get("eventuais"))
            auxilios = to_float(r.get("auxilios"))
            ferias = to_float(r.get("ferias"))
            ant13 = to_float(r.get("antecipacao_13"))
            descontos = to_float(r.get("descontos_legais"))
            liquido = to_float(r.get("remuneracao_liquida"))
            recebida = to_float(r.get("remuneracao_recebida"))
            bruto_total = round(bruto + eventuais + auxilios + ferias + ant13, 2)

            st = per_parl[pid]
            st["totais"]["subsidio_bruto"] += bruto_total
            st["totais"]["subsidio_liquido"] += liquido
            ano_s = str(m_ano)
            if ano_s in st["por_ano"]:
                st["por_ano"][ano_s]["subsidio_bruto"] += bruto_total
                st["por_ano"][ano_s]["subsidio_liquido"] += liquido
            if m_mes <= 12:
                ym = f"{m_ano:04d}-{m_mes:02d}"
                st["mensal"][ym]["subsidio_bruto"] += bruto_total
                st["mensal"][ym]["subsidio_liquido"] += liquido
            st["salarios"].append({
                "ano": m_ano,
                "mes": m_mes,
                "bruto": bruto,
                "eventuais": eventuais,
                "auxilios": auxilios,
                "ferias": ferias,
                "antecipacao_13": ant13,
                "descontos_legais": descontos,
                "liquido": liquido,
                "recebida": recebida,
            })

    # 3. Combustível (2025 + 2026)
    for ano in (2025, 2026):
        for r in load_transp(f"combustivel_{ano}.json"):
            vinfo = r.get("vereador") or {}
            pid = vinfo.get("idSAPL")
            if pid not in per_parl:
                continue
            if vinfo.get("slug"):
                slug_by_pid[pid] = vinfo["slug"]
            m_ano = int(r.get("ano") or ano)
            m_mes = int(r.get("mes") or 1)
            custo = to_float(r.get("custo_total"))
            litros = to_float(r.get("litros"))
            preco = to_float(r.get("preco_por_litro"))
            tipo_c = TIPO_COMBUSTIVEL_MAP.get(str(r.get("tipo_combustivel") or ""), "Combustível")
            _add_amount(pid, m_ano, m_mes, "combustivel", custo, extra_litros=litros)
            per_parl[pid]["combustivel_itens"].append({
                "data": r.get("data"),
                "ano": m_ano,
                "mes": m_mes,
                "litros": litros,
                "preco_litro": preco,
                "custo_total": custo,
                "tipo": tipo_c,
            })

    # 4. Material de escritório (2025 + 2026)
    for ano in (2025, 2026):
        for r in load_transp(f"material_escritorio_{ano}.json"):
            vinfo = r.get("vereador") or {}
            pid = vinfo.get("idSAPL")
            if pid not in per_parl:
                continue
            if vinfo.get("slug"):
                slug_by_pid[pid] = vinfo["slug"]
            m_ano = int(r.get("ano") or ano)
            m_mes = int(r.get("mes") or 1)
            custo = to_float(r.get("custo_total"))
            _add_amount(pid, m_ano, m_mes, "material", custo)
            per_parl[pid]["material_itens"].append({
                "data": r.get("data"),
                "ano": m_ano,
                "mes": m_mes,
                "descricao": (r.get("descricao") or "").strip(),
                "quantidade": int(r.get("quantidade") or 0),
                "unidade": (r.get("unidade") or "").strip(),
                "custo_total": custo,
            })

    # 5. Reprografia / impressões (2025 + 2026)
    for ano in (2025, 2026):
        for r in load_transp(f"reprografia_{ano}.json"):
            vinfo = r.get("vereador") or {}
            pid = vinfo.get("idSAPL")
            if pid not in per_parl:
                continue
            m_ano = int(r.get("ano") or ano)
            m_mes = int(r.get("mes") or 1)
            qtd = int(r.get("quantidade") or 0)
            st = per_parl[pid]
            st["totais"]["reprografia_qtd"] += qtd
            ano_s = str(m_ano)
            if ano_s in st["por_ano"]:
                st["por_ano"][ano_s]["reprografia_qtd"] += qtd
            if m_mes <= 12:
                st["mensal"][f"{m_ano:04d}-{m_mes:02d}"]["reprografia_qtd"] += qtd
            st["reprografia_mensal"].append({
                "ano": m_ano,
                "mes": m_mes,
                "tipo": (r.get("tipo_impressao") or "").strip(),
                "quantidade": qtd,
            })

    # 6. Correspondências (2025 + 2026)
    for ano in (2025, 2026):
        for r in load_transp(f"correspondencia_{ano}.json"):
            vinfo = r.get("vereador") or {}
            pid = vinfo.get("idSAPL")
            if pid not in per_parl:
                continue
            m_ano = int(r.get("ano") or ano)
            m_mes = int(r.get("mes") or 1)
            qtd = int(r.get("quantidade") or 0)
            st = per_parl[pid]
            st["totais"]["correspondencia_qtd"] += qtd
            ano_s = str(m_ano)
            if ano_s in st["por_ano"]:
                st["por_ano"][ano_s]["correspondencia_qtd"] += qtd
            if m_mes <= 12:
                st["mensal"][f"{m_ano:04d}-{m_mes:02d}"]["correspondencia_qtd"] += qtd
            st["correspondencia_mensal"].append({
                "ano": m_ano,
                "mes": m_mes,
                "tipo": TIPO_CORRESP_MAP.get(str(r.get("tipo_correspondencia") or ""), str(r.get("tipo_correspondencia") or "Correspondência")),
                "quantidade": qtd,
            })

    # 7. Honrarias (2025 + 2026)
    for ano in (2025, 2026):
        for r in load_transp(f"honrarias_{ano}.json"):
            vinfo = r.get("vereador") or {}
            pid = vinfo.get("idSAPL")
            if pid not in per_parl:
                continue
            m_ano = int(r.get("ano") or ano)
            m_mes = int(r.get("mes") or 1)
            val = to_float(r.get("valor_total"))
            _add_amount(pid, m_ano, m_mes, "honrarias", val)
            per_parl[pid]["honrarias_itens"].append({
                "data": r.get("data"),
                "ano": m_ano,
                "mes": m_mes,
                "nome": (r.get("honraria") or {}).get("nome") or "Honraria",
                "quantidade": int(r.get("quantidade") or 0),
                "valor_total": val,
            })

    # 8. Hospedagens e viagens parlamentares (2025 + 2026)
    for ano in (2025, 2026):
        for r in load_transp(f"viagens_{ano}.json"):
            vinfo = r.get("vereador") or {}
            pid = vinfo.get("idSAPL")
            if pid not in per_parl:
                continue
            m_ano = int(r.get("ano") or ano)
            m_mes = int(r.get("mes") or 1)
            hosp = to_float(r.get("valor_hospedagem"))
            passag = to_float(r.get("valor_passagens"))
            val = round(hosp + passag, 2)
            ev = r.get("evento") or {}
            local = ", ".join(x for x in (ev.get("cidade"), ev.get("estado")) if x) or (ev.get("local_evento") or "")
            _add_amount(pid, m_ano, m_mes, "viagens", val)
            per_parl[pid]["viagens_itens"].append({
                "data_inicio": r.get("data_inicio"),
                "data_fim": r.get("data_fim"),
                "ano": m_ano,
                "mes": m_mes,
                "evento": ev.get("nome") or "Viagem oficial",
                "local": local,
                "valor_hospedagem": hosp,
                "valor_passagens": passag,
                "valor_total": val,
            })

    # Referência oficial mais recente de cada cargo de gabinete
    ref_raw = load_transp("referencia_gabinete.json")
    ref_latest = {}
    for r in ref_raw:
        cnome = (r.get("cargo") or {}).get("nome")
        if not cnome:
            continue
        dref = r.get("data_referencia") or ""
        if cnome not in ref_latest or dref > ref_latest[cnome]["data_referencia"]:
            ref_latest[cnome] = {
                "cargo": cnome,
                "referencia": to_float(r.get("referencia")),
                "vagas_existentes": int(r.get("vagas_existentes") or 0),
                "data_referencia": dref,
            }
    referencia_cargos = sorted(ref_latest.values(), key=lambda x: -x["referencia"])

    # Folha nominal mais recente de comissionados de gabinete
    com_raw = load_transp("remuneracao_comissionados_ultimo_2026.json") or load_transp("remuneracao_comissionados_ultimo_2025.json")
    com_out = None
    if isinstance(com_raw, dict) and com_raw.get("registros"):
        regs = []
        tot_b = 0.0
        tot_l = 0.0
        for r in com_raw["registros"]:
            b = to_float(r.get("bruto"))
            ev = to_float(r.get("eventuais"))
            aux = to_float(r.get("auxilios"))
            desc = to_float(r.get("descontos_legais"))
            liq = to_float(r.get("remuneracao_liquida"))
            tot_b += b + ev + aux
            tot_l += liq
            cargo_clean = (r.get("nome_cargo") or "").split(" / ")[0].strip()
            regs.append({
                "nome": (r.get("nome_servidor") or "").strip(),
                "cargo": cargo_clean,
                "bruto": b,
                "eventuais": ev,
                "auxilios": aux,
                "descontos": desc,
                "liquido": liq,
                "data_admissao": r.get("data_admissao"),
            })
        regs.sort(key=lambda x: (-x["bruto"], x["nome"]))
        com_out = {
            "ano": com_raw.get("ano"),
            "mes": com_raw.get("mes"),
            "total_servidores": len(regs),
            "total_bruto": round(tot_b, 2),
            "total_liquido": round(tot_l, 2),
            "registros": regs,
        }

    # Finaliza totais, ranking e detalhes por vereador
    totais_camara = empty_gasto_totals()
    totais_camara_ano = {"2025": empty_gasto_totals(), "2026": empty_gasto_totals()}
    ranking = []
    detalhe_out = {}

    for v in vereadores_out:
        pid = v["id"]
        st = per_parl[pid]
        tot = finalize_totals(st["totais"])
        pa25 = finalize_totals(st["por_ano"]["2025"])
        pa26 = finalize_totals(st["por_ano"]["2026"])

        for k in ("funcionarios", "subsidio_bruto", "subsidio_liquido", "combustivel", "combustivel_litros", "material", "honrarias", "viagens", "reprografia_qtd", "correspondencia_qtd"):
            totais_camara[k] += tot[k]
            totais_camara_ano["2025"][k] += pa25[k]
            totais_camara_ano["2026"][k] += pa26[k]

        mensal_list = []
        for ym in sorted(st["mensal"].keys(), reverse=True):
            m = st["mensal"][ym]
            m_gab = round(m["funcionarios"] + m["combustivel"] + m["material"] + m["honrarias"] + m["viagens"], 2)
            m_tot = round(m_gab + m["subsidio_bruto"], 2)
            mensal_list.append({
                "ym": ym,
                "ano": int(ym[:4]),
                "mes": int(ym[5:7]),
                "funcionarios": round(m["funcionarios"], 2),
                "subsidio_bruto": round(m["subsidio_bruto"], 2),
                "subsidio_liquido": round(m["subsidio_liquido"], 2),
                "combustivel": round(m["combustivel"], 2),
                "material": round(m["material"], 2),
                "honrarias": round(m["honrarias"], 2),
                "viagens": round(m["viagens"], 2),
                "reprografia_qtd": m["reprografia_qtd"],
                "correspondencia_qtd": m["correspondencia_qtd"],
                "vagas": m["vagas"],
                "total_gabinete": m_gab,
                "total_geral": m_tot,
            })

        salarios_ord = sorted(st["salarios"], key=lambda x: (x["ano"], x["mes"]), reverse=True)
        sal_regulares = [s for s in salarios_ord if s["mes"] <= 12]
        ult_sal = sal_regulares[0] if sal_regulares else (salarios_ord[0] if salarios_ord else None)
        vagas_atual = next((m["vagas"] for m in mensal_list if m["vagas"] > 0), 0)

        # Consolida cargos de gabinete por cargo (total 2025+2026 e por ano)
        cargos_agg = defaultdict(lambda: {"total": 0.0, "total_2025": 0.0, "total_2026": 0.0, "meses": 0, "vagas_ultimo": 0, "ultimo_ym": ""})
        for cm in st["cargos_mensal"]:
            ca = cargos_agg[cm["cargo"]]
            ca["total"] += cm["total"]
            if cm["ano"] == 2025:
                ca["total_2025"] += cm["total"]
            elif cm["ano"] == 2026:
                ca["total_2026"] += cm["total"]
            ca["meses"] += 1
            if cm["ym"] >= ca["ultimo_ym"]:
                ca["ultimo_ym"] = cm["ym"]
                ca["vagas_ultimo"] = cm["vagas"]
        cargos_resumo = [
            {
                "cargo": cname,
                "total": round(info["total"], 2),
                "total_2025": round(info["total_2025"], 2),
                "total_2026": round(info["total_2026"], 2),
                "meses": info["meses"],
                "vagas_ultimo": info["vagas_ultimo"],
                "referencia_oficial": ref_latest.get(cname, {}).get("referencia"),
            }
            for cname, info in cargos_agg.items()
        ]
        cargos_resumo.sort(key=lambda x: -x["total"])

        st["cargos_mensal"].sort(key=lambda x: (x["ym"], -x["total"]), reverse=True)
        st["combustivel_itens"].sort(key=lambda x: (x.get("data") or "", x["custo_total"]), reverse=True)
        st["material_itens"].sort(key=lambda x: (x.get("data") or "", x["custo_total"]), reverse=True)
        st["reprografia_mensal"].sort(key=lambda x: (x["ano"], x["mes"]), reverse=True)
        st["correspondencia_mensal"].sort(key=lambda x: (x["ano"], x["mes"]), reverse=True)
        st["honrarias_itens"].sort(key=lambda x: (x.get("data") or ""), reverse=True)
        st["viagens_itens"].sort(key=lambda x: (x.get("data_inicio") or ""), reverse=True)

        ranking.append({
            "id": pid,
            "nome": v["nome"],
            "partido": v["partido"],
            "foto": v["foto"],
            "ativo": v["ativo"],
            "slug_transparencia": slug_by_pid.get(pid),
            "totais": tot,
            "por_ano": {"2025": pa25, "2026": pa26},
            "ultimo_salario_bruto": ult_sal["bruto"] if ult_sal else 0.0,
            "ultimo_salario_liquido": ult_sal["liquido"] if ult_sal else 0.0,
            "vagas_atual": vagas_atual,
            "meses_com_dados": len(mensal_list),
        })

        detalhe_out[str(pid)] = {
            "id": pid,
            "slug_transparencia": slug_by_pid.get(pid),
            "url_transparencia": f"{TRANSP_BASE}/informacoes-institucionais/vereadores/{slug_by_pid[pid]}" if pid in slug_by_pid else f"{TRANSP_BASE}/",
            "totais": tot,
            "por_ano": {"2025": pa25, "2026": pa26},
            "ultimo_salario_bruto": ult_sal["bruto"] if ult_sal else 0.0,
            "ultimo_salario_liquido": ult_sal["liquido"] if ult_sal else 0.0,
            "vagas_atual": vagas_atual,
            "mensal": mensal_list,
            "cargos_resumo": cargos_resumo,
            "cargos_mensal": st["cargos_mensal"],
            "salarios": salarios_ord,
            "combustivel_itens": st["combustivel_itens"],
            "material_itens": st["material_itens"],
            "reprografia_mensal": st["reprografia_mensal"],
            "correspondencia_mensal": st["correspondencia_mensal"],
            "honrarias_itens": st["honrarias_itens"],
            "viagens_itens": st["viagens_itens"],
        }

    finalize_totals(totais_camara)
    finalize_totals(totais_camara_ano["2025"])
    finalize_totals(totais_camara_ano["2026"])

    ranking.sort(key=lambda x: (-x["totais"]["total_geral"], x["nome"]))
    # Atribui posição no ranking entre vereadores ativos (e geral)
    pos_ativo = 0
    gastos_by_parl_summary = {}
    for idx, r in enumerate(ranking, start=1):
        r["posicao_geral"] = idx
        if r["ativo"]:
            pos_ativo += 1
            r["posicao_ativos"] = pos_ativo
        else:
            r["posicao_ativos"] = None
        detalhe_out[str(r["id"])]["posicao_geral"] = idx
        detalhe_out[str(r["id"])]["posicao_ativos"] = r["posicao_ativos"]
        gastos_by_parl_summary[r["id"]] = {
            "total_geral": r["totais"]["total_geral"],
            "total_gabinete": r["totais"]["total_gabinete"],
            "funcionarios": r["totais"]["funcionarios"],
            "subsidio_bruto": r["totais"]["subsidio_bruto"],
            "combustivel": r["totais"]["combustivel"],
            "material": r["totais"]["material"],
            "posicao_ativos": r["posicao_ativos"],
            "vagas_atual": r["vagas_atual"],
        }

    gastos_out = {
        "periodo": "2025–2026",
        "atualizado_em": now_iso,
        "fonte_oficial": f"{TRANSP_BASE}/",
        "totais_gerais": totais_camara,
        "totais_por_ano": totais_camara_ano,
        "referencia_cargos": referencia_cargos,
        "ranking": ranking,
        "comissionados_ultimo_mes": com_out,
    }

    ranking_ativos = [r for r in ranking if r["ativo"]]
    gastos_resumo_home = {
        "fonte_oficial": f"{TRANSP_BASE}/",
        "totais_gerais": totais_camara,
        "totais_por_ano": totais_camara_ano,
        "top_gastadores": [
            {
                "id": r["id"],
                "nome": r["nome"],
                "partido": r["partido"],
                "foto": r["foto"],
                "total_geral": r["totais"]["total_geral"],
                "total_gabinete": r["totais"]["total_gabinete"],
                "funcionarios": r["totais"]["funcionarios"],
                "combustivel": r["totais"]["combustivel"],
                "material": r["totais"]["material"],
            }
            for r in ranking_ativos[:5]
        ],
        "menor_gasto_ativo": (
            {
                "id": ranking_ativos[-1]["id"],
                "nome": ranking_ativos[-1]["nome"],
                "partido": ranking_ativos[-1]["partido"],
                "total_geral": ranking_ativos[-1]["totais"]["total_geral"],
            }
            if ranking_ativos
            else None
        ),
    }

    return gastos_out, detalhe_out, gastos_resumo_home, gastos_by_parl_summary


def load_emenda_raw(name: str):
    p = EMENDAS_DIR / name
    if not p.exists():
        return []
    with open(p, "r", encoding="utf-8") as f:
        return json.load(f)


def process_emendas(
    vereadores_out: list[dict],
    todas_mat: list[dict],
    autores_raw: dict,
    autor_to_parl: dict,
    now_iso: str,
):
    """Consolida emendas federais (CGU + Transferegov), estaduais (SP) e municipais impositivas (SAPL)."""
    cgu_fav = load_emenda_raw("cgu_favorecidos_campinas.json")
    cgu_diretas = load_emenda_raw("cgu_emendas_diretas_campinas.json")
    cgu_parcerias = load_emenda_raw("cgu_parcerias_campinas.json")
    cgu_planos_pix = load_emenda_raw("cgu_planos_pix_campinas.json")
    cgu_convenios = load_emenda_raw("cgu_convenios_campinas.json")
    tg_pix = load_emenda_raw("transferegov_pix_campinas.json")
    sp_conv = load_emenda_raw("sp_convenios_campinas.json")

    if not cgu_fav and not tg_pix and not sp_conv:
        return None, None, {}

    # 1. Federal — repasses por favorecido (CGU)
    repasses_clean = []
    por_ano_map = defaultdict(lambda: {"ano": 0, "total_recebido": 0.0, "qtd_repasses": 0, "autores": set()})
    total_geral = 0.0
    total_25_26 = 0.0
    total_2025 = 0.0
    total_2026 = 0.0
    qtd_25_26 = 0
    autores_25_26_tot = defaultdict(lambda: {"autor": "", "total": 0.0, "qtd": 0})
    areas_25_26_tot = defaultdict(float)
    favs_25_26 = set()

    for r in cgu_fav:
        val = round(float(r.get("valor_recebido") or 0.0), 2)
        if val <= 0:
            continue
        ano = int(r.get("ano") or 0)
        mes = int(r.get("mes") or 0)
        autor = (r.get("autor") or "Sem informação").strip()
        funcao = (r.get("funcao") or "Não informada").strip()
        fav = (r.get("favorecido") or "").strip()

        total_geral += val
        if ano:
            pa = por_ano_map[ano]
            pa["ano"] = ano
            pa["total_recebido"] += val
            pa["qtd_repasses"] += 1
            if autor and autor != "Sem informação":
                pa["autores"].add(autor)

        if ano in (2025, 2026):
            total_25_26 += val
            qtd_25_26 += 1
            if ano == 2025:
                total_2025 += val
            else:
                total_2026 += val
            if autor and autor != "Sem informação":
                a_st = autores_25_26_tot[autor]
                a_st["autor"] = autor
                a_st["total"] += val
                a_st["qtd"] += 1
            areas_25_26_tot[funcao] += val
            if fav:
                favs_25_26.add(fav)

        repasses_clean.append({
            "codigo_emenda": r.get("codigo_emenda") or "",
            "ano_emenda": int(r.get("ano_emenda") or ano),
            "ano": ano,
            "mes": mes,
            "autor": autor,
            "tipo": r.get("tipo") or "",
            "funcao": funcao,
            "subfuncao": r.get("subfuncao") or "",
            "acao": r.get("acao") or "",
            "favorecido": fav,
            "natureza_juridica": r.get("natureza_juridica") or "",
            "valor_recebido": val,
        })

    repasses_clean.sort(key=lambda x: (x["ano"], x["mes"], x["valor_recebido"]), reverse=True)

    por_ano_list = [
        {
            "ano": ano,
            "total_recebido": round(v["total_recebido"], 2),
            "qtd_repasses": v["qtd_repasses"],
            "qtd_autores": len(v["autores"]),
        }
        for ano, v in sorted(por_ano_map.items(), reverse=True)
    ]

    # 2. Federal — Emendas Pix: unir Transferegov (status, empenhado, impedimento, custeio/invest.) + CGU (objeto detalhado)
    cgu_pix_by_plano = {}
    cgu_pix_by_emenda = {}
    for cp in cgu_planos_pix:
        pa_raw = (cp.get("plano_acao") or "").split("/")[0].strip()
        if pa_raw:
            cgu_pix_by_plano.setdefault(pa_raw, []).append(cp)
        ce = (cp.get("codigo_emenda") or "").strip()
        if ce:
            cgu_pix_by_emenda.setdefault(ce, []).append(cp)

    pix_merged = []
    seen_cod_plano = set()
    for tp in tg_pix:
        cod_pa = (tp.get("codigo_plano_acao") or "").strip()
        cod_em_raw = (tp.get("codigo_emenda") or "").strip()
        cod_em = cod_em_raw.split("-")[0].strip() if cod_em_raw else ""
        seen_cod_plano.add(cod_pa)
        matches = cgu_pix_by_plano.get(cod_pa) or cgu_pix_by_emenda.get(cod_em) or []
        objetos = []
        sit_pt = ""
        for m in matches:
            obj = (m.get("objeto") or "").strip()
            if obj and obj not in objetos:
                objetos.append(obj)
            if not sit_pt and m.get("situacao_plano_trabalho"):
                sit_pt = m["situacao_plano_trabalho"]

        obj_cgu = " · ".join(objetos)
        obj_exec = (tp.get("objeto_executor") or "").strip()
        objeto_final = obj_cgu or obj_exec

        pix_merged.append({
            "codigo_plano_acao": cod_pa,
            "codigo_emenda": cod_em,
            "ano": int(tp.get("ano") or 0),
            "autor": (tp.get("autor") or "").strip(),
            "situacao": (tp.get("situacao") or "").strip(),
            "situacao_plano_trabalho": sit_pt,
            "motivo_impedimento": (tp.get("motivo_impedimento") or "").strip(),
            "areas": (tp.get("areas") or "").strip(),
            "objeto": objeto_final,
            "valor_custeio": round(float(tp.get("valor_custeio") or 0.0), 2),
            "valor_investimento": round(float(tp.get("valor_investimento") or 0.0), 2),
            "valor_total": round(float(tp.get("valor_total") or 0.0), 2),
            "valor_empenhado": round(float(tp.get("valor_empenhado") or 0.0), 2),
            "valor_executado": tp.get("valor_executado"),
            "valor_pendente": tp.get("valor_pendente"),
            "data_inicio_execucao": tp.get("data_inicio_execucao"),
            "data_fim_execucao": tp.get("data_fim_execucao"),
            "ultima_data_empenho": tp.get("ultima_data_empenho"),
            "metas": tp.get("metas") or [],
            "relatorios_gestao": tp.get("relatorios_gestao") or [],
            "pareceres": tp.get("pareceres") or [],
        })

    # Incluir eventuais planos de trabalho CGU que não vieram no Transferegov (ex.: outra entidade de Campinas)
    for cp in cgu_planos_pix:
        pa_raw = (cp.get("plano_acao") or "").split("/")[0].strip()
        if pa_raw and pa_raw in seen_cod_plano:
            continue
        pix_merged.append({
            "codigo_plano_acao": pa_raw,
            "codigo_emenda": (cp.get("codigo_emenda") or "").strip(),
            "ano": int(cp.get("ano") or 0),
            "autor": (cp.get("autor") or "").strip(),
            "situacao": (cp.get("situacao_plano_acao") or "").strip(),
            "situacao_plano_trabalho": (cp.get("situacao_plano_trabalho") or "").strip(),
            "motivo_impedimento": "",
            "areas": "",
            "objeto": (cp.get("objeto") or "").strip(),
            "valor_custeio": 0.0,
            "valor_investimento": 0.0,
            "valor_total": round(float(cp.get("valor") or 0.0), 2),
            "valor_empenhado": 0.0,
            "valor_executado": None,
            "valor_pendente": None,
            "data_inicio_execucao": None,
            "data_fim_execucao": None,
            "ultima_data_empenho": None,
            "metas": [],
            "relatorios_gestao": [],
            "pareceres": [],
        })

    pix_merged.sort(key=lambda x: (x["ano"], x["valor_total"]), reverse=True)
    pix_25_26 = [p for p in pix_merged if p["ano"] in (2025, 2026)]
    pix_total_25_26 = round(sum(p["valor_total"] for p in pix_25_26), 2)
    pix_emp_25_26 = round(sum(p["valor_empenhado"] for p in pix_25_26), 2)
    pix_imp_25_26 = sum(1 for p in pix_25_26 if "IMPED" in p["situacao"].upper())

    parcerias_clean = sorted(
        cgu_parcerias,
        key=lambda x: (int(x.get("ano") or 0), float(x.get("valor") or 0.0)),
        reverse=True,
    )
    parcerias_total = round(sum(float(x.get("valor") or 0.0) for x in parcerias_clean), 2)

    convenios_clean = sorted(
        cgu_convenios,
        key=lambda x: float(x.get("valor") or 0.0),
        reverse=True,
    )

    # 3. Municipal — Emendas Impositivas dos vereadores de Campinas (SAPL 2025–2026)
    ver_by_id = {v["id"]: v for v in vereadores_out}
    mun_by_parl = defaultdict(lambda: {"qtd_2025": 0, "qtd_2026": 0, "total": 0})
    mun_itens = []
    for m in todas_mat:
        if m.get("tipo") not in (45, 46, 52):
            continue
        ano_m = int(m.get("ano") or 0)
        auts = m.get("autores") or []
        parl_id = None
        autor_nome = ""
        for aid in auts:
            if aid in autor_to_parl and autor_to_parl[aid] in ver_by_id:
                parl_id = autor_to_parl[aid]
                autor_nome = ver_by_id[parl_id]["nome"]
                break
            elif aid in autores_raw and not autor_nome:
                autor_nome = autores_raw[aid].get("nome") or ""

        if parl_id is not None:
            st_p = mun_by_parl[parl_id]
            st_p["total"] += 1
            if ano_m == 2025:
                st_p["qtd_2025"] += 1
            elif ano_m == 2026:
                st_p["qtd_2026"] += 1

        mun_itens.append({
            "id": m["id"],
            "titulo": m.get("__str__") or f"Emenda Impositiva {m.get('numero', '')}/{ano_m}",
            "ano": ano_m,
            "data": m.get("data_apresentacao"),
            "ementa": (m.get("ementa") or "").strip(),
            "autor_nome": autor_nome or "Câmara Municipal",
            "parl_id": parl_id,
            "url_sapl": f"{SAPL_BASE}/materia/{m['id']}",
        })

    mun_itens.sort(key=lambda x: (x.get("data") or "", x["id"]), reverse=True)
    mun_por_vereador = []
    emendas_mun_by_parl = {}
    for pid, st_p in mun_by_parl.items():
        v = ver_by_id[pid]
        mun_por_vereador.append({
            "id": pid,
            "nome": v["nome"],
            "partido": v["partido"],
            "foto": v["foto"],
            "ativo": v["ativo"],
            "qtd_2025": st_p["qtd_2025"],
            "qtd_2026": st_p["qtd_2026"],
            "total": st_p["total"],
        })
        emendas_mun_by_parl[pid] = st_p["total"]
    mun_por_vereador.sort(key=lambda x: (-x["total"], x["nome"]))

    # 4. Estadual SP (Convênios SGRI / Emendas)
    sp_clean = sorted(sp_conv, key=lambda x: (int(x.get("ano") or 0), float(x.get("valor_estado") or 0.0)), reverse=True)
    sp_total = round(sum(float(x.get("valor_estado") or 0.0) for x in sp_clean), 2)

    top_autores_25_26 = sorted(
        [
            {"autor": k, "total": round(v["total"], 2), "qtd": v["qtd"]}
            for k, v in autores_25_26_tot.items()
        ],
        key=lambda x: -x["total"],
    )
    top_areas_25_26 = sorted(
        [{"funcao": k, "total": round(v, 2)} for k, v in areas_25_26_tot.items()],
        key=lambda x: -x["total"],
    )

    emendas_out = {
        "atualizado_em": now_iso,
        "fontes": {
            "cgu_portal_transparencia": "https://portaldatransparencia.gov.br/emendas",
            "transferegov_especiais": "https://api-publica.transferegov.gestao.gov.br/",
            "prefeitura_emendas_impositivas": "https://emendasimpositivas.campinas.sp.gov.br/",
            "transparencia_sp_emendas": "https://www.transparencia.sp.gov.br/Home/EmendasParlamentares",
            "sapl_campinas": f"{SAPL_BASE}/",
        },
        "federal": {
            "totais": {
                "total_recebido_geral": round(total_geral, 2),
                "total_recebido_2025_2026": round(total_25_26, 2),
                "total_recebido_2025": round(total_2025, 2),
                "total_recebido_2026": round(total_2026, 2),
                "qtd_repasses_geral": len(repasses_clean),
                "qtd_repasses_2025_2026": qtd_25_26,
                "qtd_autores_2025_2026": len(autores_25_26_tot),
                "qtd_favorecidos_2025_2026": len(favs_25_26),
                "pix_total_indicado_2025_2026": pix_total_25_26,
                "pix_total_empenhado_2025_2026": pix_emp_25_26,
                "pix_qtd_2025_2026": len(pix_25_26),
                "pix_impedidas_2025_2026": pix_imp_25_26,
                "parcerias_total": parcerias_total,
                "parcerias_qtd": len(parcerias_clean),
            },
            "por_ano": por_ano_list,
            "repasses": repasses_clean,
            "diretas": cgu_diretas,
            "pix_planos": pix_merged,
            "parcerias": parcerias_clean,
            "convenios": convenios_clean,
        },
        "municipal": {
            "total_emendas": len(mun_itens),
            "total_individuais_vereadores": sum(x["total"] for x in mun_por_vereador),
            "por_vereador": mun_por_vereador,
            "itens": mun_itens,
            "portal_execucao_url": "https://emendasimpositivas.campinas.sp.gov.br/",
        },
        "estadual": {
            "total_convenios_abertos": sp_total,
            "qtd_convenios_abertos": len(sp_clean),
            "convenios": sp_clean,
            "portal_oficial_url": "https://www.transparencia.sp.gov.br/Home/EmendasParlamentares",
            "dados_abertos_url": "https://dadosabertos.sp.gov.br/",
        },
    }

    emendas_resumo_home = {
        "total_federal_2025_2026": round(total_25_26, 2),
        "total_federal_historico": round(total_geral, 2),
        "qtd_repasses_2025_2026": qtd_25_26,
        "qtd_pix_2025_2026": len(pix_25_26),
        "total_pix_2025_2026": pix_total_25_26,
        "qtd_parcerias": len(parcerias_clean),
        "qtd_municipais_impositivas": len(mun_itens),
        "top_autores_federais_2025_2026": top_autores_25_26[:5],
        "top_areas_2025_2026": top_areas_25_26[:4],
    }

    return emendas_out, emendas_resumo_home, emendas_mun_by_parl


def main():
    now_iso = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
    print("=== Processando dados oficiais da 19ª Legislatura (Campinas-SP) ===", flush=True)

    parlamentares_raw = {x["id"]: x for x in load_raw("parlamentares.json")}
    mandatos = load_raw("mandatos.json")
    filiacoes = load_raw("filiacoes.json")
    partidos = {x["id"]: x for x in load_raw("partidos.json")}
    mesa_diretora = load_raw("mesa_diretora.json")
    composicao_mesa = load_raw("composicao_mesa.json")
    autores_raw = {x["id"]: x for x in load_raw("autores.json")}
    tipos_materia = {x["id"]: x for x in load_raw("tipos_materia.json")}
    tipos_sessao = {x["id"]: x for x in load_raw("tipos_sessao.json")}
    tipos_expediente = {x["id"]: x for x in load_raw("tipos_expediente.json", optional=True)}
    tipos_res_vot = {x["id"]: x for x in load_raw("tipos_resultado_votacao.json")}
    tipos_just = {x["id"]: x for x in load_raw("tipos_justificativa.json", optional=True)}
    comissoes_raw = {x["id"]: x for x in load_raw("comissoes.json")}
    composicoes_com = load_raw("composicoes_comissao.json")
    participacoes_com = load_raw("participacoes_comissao.json")
    sessoes_all = load_raw("sessoes_plenarias.json")
    sessoes_detalhes_list = load_raw("sessoes_leg19_detalhes.json", optional=True) or load_raw("sessoes_solenes_detalhes.json", optional=True)
    sessoes_detalhes = {x["id"]: x for x in sessoes_detalhes_list}
    justificativas_all = load_raw("justificativas_ausencia.json", optional=True)
    pres_sessao_raw = load_raw("presencas_sessao_leg19.json")
    pres_od_raw = load_raw("presencas_ordem_dia_leg19.json")
    ordem_dia_raw = load_raw("ordem_dia_2025_2026.json")
    exp_mat_raw = load_raw("expediente_materias_2025_2026.json", optional=True)
    exp_sess_raw = load_raw("expedientes_sessao_leg19.json", optional=True)
    reg_vot_raw = load_raw("registros_votacao_2025_2026.json")
    votos_nominais_raw = load_raw("votos_parlamentares_2025_2026.json", optional=True)
    mat_2025 = load_raw("materias_2025.json")
    mat_2026 = load_raw("materias_2026.json")
    mat_extras = load_raw("materias_votadas_extras.json", optional=True)

    mandatos_leg = [m for m in mandatos if m.get("legislatura") == LEGISLATURA_ID]
    parl_ids_leg = sorted(set(m["parlamentar"] for m in mandatos_leg))
    parl_leg_objs = [parlamentares_raw[pid] for pid in parl_ids_leg if pid in parlamentares_raw]
    aliases = build_councilor_aliases(parl_leg_objs)

    fil_by_parl = defaultdict(list)
    for f in filiacoes:
        fil_by_parl[f["parlamentar"]].append(f)

    def get_partido(pid):
        fs = sorted(fil_by_parl.get(pid, []), key=lambda x: x.get("data") or "", reverse=True)
        if not fs:
            return {"sigla": "Sem partido", "nome": "Sem partido"}
        p = partidos.get(fs[0]["partido"], {})
        return {"sigla": p.get("sigla", "—"), "nome": p.get("nome", "—")}

    # Mesa Diretora atual (biênio 2025-2026 em diante)
    mesas_atual_ids = {
        m["id"]
        for m in mesa_diretora
        if (m.get("data_inicio") or "") >= "2025-01-01" or "2025" in (m.get("__str__") or "")
    }
    cargo_mesa_by_parl = {}
    for cm in composicao_mesa:
        if cm.get("mesa_diretora") in mesas_atual_ids:
            s = cm.get("__str__") or ""
            # Em Campinas o formato é "Nome do Parlamentar - Cargo"
            cargo = s.split(" - ")[-1].strip() if " - " in s else "Membro da Mesa"
            cargo_mesa_by_parl[cm["parlamentar"]] = cargo

    comp_atual_ids = {
        c["id"]: c
        for c in composicoes_com
        if "2025" in (c.get("__str__") or "") or "2026" in (c.get("__str__") or "")
    }
    comissoes_by_parl = defaultdict(list)
    seen_com_parl = set()
    for part in participacoes_com:
        cid = part.get("composicao")
        if cid not in comp_atual_ids:
            continue
        comp_obj = comp_atual_ids[cid]
        com_obj = comissoes_raw.get(comp_obj.get("comissao"), {})
        pid = part.get("parlamentar")
        key = (pid, com_obj.get("sigla"))
        if key in seen_com_parl:
            continue
        seen_com_parl.add(key)
        s = part.get("__str__") or ""
        if " : " in s:
            cargo = s.split(" : ")[0].strip()
        elif " - " in s:
            cargo = s.split(" - ")[-1].strip()
        else:
            cargo = "Titular" if part.get("titular") else "Suplente"
        comissoes_by_parl[pid].append({
            "sigla": com_obj.get("sigla", ""),
            "nome": com_obj.get("nome", ""),
            "cargo": cargo,
            "titular": bool(part.get("titular")),
        })

    autor_to_parl = {}
    parl_to_autor = {}
    for aid, a in autores_raw.items():
        if a.get("tipo") == 1 and a.get("object_id"):
            autor_to_parl[aid] = a["object_id"]
            parl_to_autor[a["object_id"]] = aid

    # Sessões plenárias da 19ª Legislatura
    sessoes_leg = [s for s in sessoes_all if is_sessao_leg_atual(s)]
    sessoes_leg.sort(key=lambda s: (s.get("data_inicio") or "", s["id"]), reverse=True)
    sessao_map = {s["id"]: s for s in sessoes_leg}

    ps_by_sess = defaultdict(set)
    for p in pres_sessao_raw:
        if p["sessao_plenaria"] in sessao_map:
            ps_by_sess[p["sessao_plenaria"]].add(p["parlamentar"])

    pod_by_sess = defaultdict(set)
    for p in pres_od_raw:
        if p["sessao_plenaria"] in sessao_map:
            pod_by_sess[p["sessao_plenaria"]].add(p["parlamentar"])

    just_by_sess = defaultdict(list)
    just_by_parl = defaultdict(list)
    seen_just_pair = set()
    for j in justificativas_all:
        sid = j.get("sessao_plenaria")
        pid = j.get("parlamentar")
        if sid in sessao_map:
            if (sid, pid) in seen_just_pair:
                continue
            seen_just_pair.add((sid, pid))
            t_desc = tipos_just.get(j.get("tipo_ausencia"), {}).get("descricao", "Justificativa registrada")
            item = {
                "parlamentar_id": pid,
                "sessao_id": sid,
                "data": j.get("data") or sessao_map[sid].get("data_inicio"),
                "tipo": t_desc,
                "observacao": (j.get("observacao") or "").strip(),
            }
            just_by_sess[sid].append(item)
            just_by_parl[pid].append(item)

    # Matérias (2025 + 2026) + extras de anos anteriores presentes na pauta/votações
    todas_mat = mat_2025 + mat_2026
    mat_by_id = {m["id"]: m for m in mat_extras}
    for m in todas_mat:
        mat_by_id[m["id"]] = m

    # Indexa registros de votação por item da Ordem do Dia
    rv_by_ordem = {}
    for rv in reg_vot_raw:
        oid = rv.get("ordem")
        if oid is not None:
            rv_by_ordem[oid] = rv

    # Indexa pautas da Ordem do Dia, Matérias do Expediente e Textos de Expediente por sessão
    def _build_pauta_item(raw_item: dict, is_ordem_dia: bool) -> dict:
        mid = raw_item.get("materia")
        mat = mat_by_id.get(mid)
        if mat:
            t_info = tipos_materia.get(mat["tipo"], {})
            m_sigla = t_info.get("sigla", "")
            m_titulo = mat["__str__"]
            m_ementa = re.sub(r"\s+", " ", (mat.get("ementa") or "").strip())
            m_autores_ids = [autor_to_parl[a] for a in (mat.get("autores") or []) if a in autor_to_parl]
            m_autores_nomes = [autores_raw[a]["nome"] for a in (mat.get("autores") or []) if a in autores_raw]
            m_pdf = https_url(mat.get("texto_original"))
        else:
            s_str = raw_item.get("__str__") or ""
            m_match = re.search(r"^\d+\s*-\s*(.+)$", s_str)
            m_titulo = m_match.group(1).strip() if m_match else (s_str or f"Matéria #{mid}")
            m_sigla = "PLO" if "Projeto de Lei" in m_titulo else ("PLC" if "Complementar" in m_titulo else "MAT")
            m_ementa = (raw_item.get("observacao") or "").strip()
            m_autores_ids = []
            m_autores_nomes = []
            m_pdf = None

        rv = rv_by_ordem.get(raw_item["id"]) if is_ordem_dia else None
        res_nome = None
        if rv:
            res_nome = tipos_res_vot.get(rv.get("tipo_resultado_votacao"), {}).get("nome", "Registrada")
        elif (raw_item.get("resultado") or "").strip():
            res_nome = (raw_item.get("resultado") or "").strip()

        return {
            "id": raw_item["id"],
            "numero_ordem": raw_item.get("numero_ordem") or 0,
            "sub_numero_ordem": raw_item.get("sub_numero_ordem") or 0,
            "materia_id": mid,
            "titulo": m_titulo,
            "sigla": m_sigla,
            "ementa": m_ementa,
            "autores_nomes": m_autores_nomes,
            "autores_parl_ids": m_autores_ids,
            "turno": raw_item.get("turno"),
            "tipo_votacao": "Nominal" if raw_item.get("tipo_votacao") == 2 else "Simbólica",
            "observacao": (raw_item.get("observacao") or "").strip(),
            "votado": rv is not None,
            "resultado": res_nome,
            "pdf": m_pdf,
            "url_sapl": f"{SAPL_BASE}/materia/{mid}",
        }

    pauta_od_by_sess = defaultdict(list)
    for o in ordem_dia_raw:
        sid = o.get("sessao_plenaria")
        if sid in sessao_map:
            pauta_od_by_sess[sid].append(_build_pauta_item(o, True))
    for sid in pauta_od_by_sess:
        pauta_od_by_sess[sid].sort(key=lambda x: (x["numero_ordem"], x["sub_numero_ordem"], x["id"]))

    pauta_exp_by_sess = defaultdict(list)
    for em in exp_mat_raw:
        sid = em.get("sessao_plenaria")
        if sid in sessao_map:
            pauta_exp_by_sess[sid].append(_build_pauta_item(em, False))
    for sid in pauta_exp_by_sess:
        pauta_exp_by_sess[sid].sort(key=lambda x: (x["numero_ordem"], x["sub_numero_ordem"], x["id"]))

    exp_textos_by_sess = defaultdict(list)
    for es in exp_sess_raw:
        sid = es.get("sessao_plenaria")
        if sid not in sessao_map:
            continue
        conteudo = clean_rich_text(es.get("conteudo") or "")
        if not conteudo:
            continue
        t_info = tipos_expediente.get(es.get("tipo"), {})
        exp_textos_by_sess[sid].append({
            "ordenacao": t_info.get("ordenacao") or 99,
            "tipo": t_info.get("nome") or "Expediente",
            "conteudo": conteudo,
        })
    for sid in exp_textos_by_sess:
        exp_textos_by_sess[sid].sort(key=lambda x: x["ordenacao"])
        exp_textos_by_sess[sid] = [{"tipo": x["tipo"], "conteudo": x["conteudo"]} for x in exp_textos_by_sess[sid]]

    today_iso = datetime.now(timezone.utc).astimezone().strftime("%Y-%m-%d")
    sessoes_out = []
    ord_sids_validas = []
    for s in sessoes_leg:
        sid = s["id"]
        ps_list = sorted(ps_by_sess.get(sid, set()))
        pod_list = sorted(pod_by_sess.get(sid, set()))
        tipo_id = get_sessao_tipo_id(s)
        tipo_nome = get_sessao_tipo_nome(s, tipos_sessao)
        det = sessoes_detalhes.get(sid, {})
        titulo = det.get("__str__") or get_sessao_titulo(s, tipo_nome)
        tem_presenca = len(ps_list) > 0 or len(pod_list) > 0
        if tipo_id == 1 and tem_presenca:
            ord_sids_validas.append(sid)
        tema_solene = re.sub(r"\s+", " ", (det.get("tema_solene") or "").strip())
        data_inicio = det.get("data_inicio") or s.get("data_inicio")
        data_fim = det.get("data_fim")
        hora_inicio = (det.get("hora_inicio") or s.get("hora_inicio") or "").strip()
        hora_fim = (det.get("hora_fim") or "").strip()
        iniciada = det.get("iniciada")
        finalizada = det.get("finalizada")
        publicar_pauta = bool(det.get("publicar_pauta") if "publicar_pauta" in det else s.get("publicar_pauta"))
        ata_pdf = https_url(det.get("upload_ata") or s.get("upload_ata"))
        pauta_pdf = https_url(det.get("upload_pauta") or s.get("upload_pauta"))
        anexo_pdf = https_url(det.get("upload_anexo"))
        url_video = (det.get("url_video") or "").strip()
        url_audio = (det.get("url_audio") or "").strip()

        pauta_od_list = pauta_od_by_sess.get(sid, [])
        tem_votacao = any(x.get("votado") for x in pauta_od_list)

        if iniciada is False and finalizada is False and not tem_presenca and not tem_votacao and not ata_pdf:
            if data_inicio and data_inicio >= today_iso:
                status = "agendada"
            else:
                status = "nao_iniciada"
        elif iniciada is True and finalizada is False:
            status = "em_andamento"
        else:
            status = "realizada"

        sessoes_out.append({
            "id": sid,
            "numero": s["numero"],
            "tipo": tipo_nome,
            "titulo": titulo,
            "data": data_inicio,
            "data_fim": data_fim,
            "hora_inicio": hora_inicio,
            "hora_fim": hora_fim,
            "iniciada": iniciada,
            "finalizada": finalizada,
            "publicar_pauta": publicar_pauta,
            "status": status,
            "tema_solene": tema_solene or None,
            "presentes_sessao": ps_list,
            "presentes_ordem_dia": pod_list,
            "justificativas": just_by_sess.get(sid, []),
            "pauta_ordem_dia": pauta_od_list,
            "pauta_expediente": pauta_exp_by_sess.get(sid, []),
            "expediente_textos": exp_textos_by_sess.get(sid, []),
            "ata_pdf": ata_pdf,
            "pauta_pdf": pauta_pdf,
            "anexo_pdf": anexo_pdf,
            "url_video": url_video or None,
            "url_audio": url_audio or None,
            "url_sapl": f"{SAPL_BASE}/sessao/{sid}",
        })

    # Indexa votos nominais por votação (Campinas registra painel individual)
    votos_nominais_by_vot = defaultdict(list)
    for vp in votos_nominais_raw:
        vid = vp.get("votacao")
        if vid is not None:
            votos_nominais_by_vot[vid].append(vp)

    # Ordem do dia + Votações
    od_map = {o["id"]: o for o in ordem_dia_raw}
    votacoes_por_materia = defaultdict(list)
    votacoes_out = []
    voto_contrario_count = Counter()
    abstencao_count = Counter()
    presenca_votacao_count = Counter()

    def _rv_sort_key(r):
        od = od_map.get(r.get("ordem"))
        d_str = (r.get("data_hora") or (od.get("data_ordem") if od else "") or "")
        return (d_str, r["id"])

    reg_vot_sorted = sorted(reg_vot_raw, key=_rv_sort_key, reverse=True)
    for rv in reg_vot_sorted:
        oid = rv.get("ordem")
        od = od_map.get(oid)
        if not od:
            continue
        sid = od.get("sessao_plenaria")
        sess = sessao_map.get(sid)
        if not sess:
            continue
        mid = rv.get("materia")
        mat = mat_by_id.get(mid)
        if mat:
            t_info = tipos_materia.get(mat["tipo"], {})
            m_sigla = t_info.get("sigla", "")
            m_titulo = mat["__str__"]
            m_ementa = (mat.get("ementa") or "").strip()
            m_autores_ids = [autor_to_parl[a] for a in (mat.get("autores") or []) if a in autor_to_parl]
            m_autores_nomes = [autores_raw[a]["nome"] for a in (mat.get("autores") or []) if a in autores_raw]
            m_pdf = https_url(mat.get("texto_original"))
        else:
            s_str = od.get("__str__") or rv.get("__str__") or ""
            m_match = re.search(r"^\d+\s*-\s*(.+)$", s_str)
            m_titulo = m_match.group(1).strip() if m_match else (s_str or f"Matéria #{mid}")
            m_sigla = "PLO" if "Projeto de Lei" in m_titulo else ("PLC" if "Complementar" in m_titulo else "MAT")
            m_ementa = (od.get("observacao") or "").strip()
            m_autores_ids = []
            m_autores_nomes = []
            m_pdf = None

        presentes_od = pod_by_sess.get(sid, set())
        sim = rv.get("numero_votos_sim") or 0
        nao = rv.get("numero_votos_nao") or 0
        abst = rv.get("numero_abstencoes") or 0
        obs = (rv.get("observacao") or "").strip()
        res_info = tipos_res_vot.get(rv.get("tipo_resultado_votacao"), {})
        res_nome = res_info.get("nome", "Registrada")
        res_nat = res_info.get("natureza", "")

        nom_rows = votos_nominais_by_vot.get(rv["id"], [])
        votos_sim_ids = []
        contrarios_ids = []
        abstencoes_ids = []
        if nom_rows:
            for vp in nom_rows:
                pid = vp.get("parlamentar")
                if not pid:
                    continue
                v_norm = norm(vp.get("voto") or "")
                if v_norm == "sim":
                    if pid not in votos_sim_ids:
                        votos_sim_ids.append(pid)
                elif v_norm == "nao":
                    if pid not in contrarios_ids:
                        contrarios_ids.append(pid)
                elif "abstenc" in v_norm:
                    if pid not in abstencoes_ids:
                        abstencoes_ids.append(pid)
            votos_sim_ids.sort()
            contrarios_ids.sort()
            abstencoes_ids.sort()
        elif obs:
            contrarios_ids, abstencoes_ids = parse_observacao_votos(obs, nao, abst, aliases)

        for pid in contrarios_ids:
            voto_contrario_count[pid] += 1
        for pid in abstencoes_ids:
            abstencao_count[pid] += 1
        # Presença na votação: união de presentes na Ordem do Dia com votantes nominais
        presentes_efetivos = presentes_od | set(votos_sim_ids) | set(contrarios_ids) | set(abstencoes_ids)
        for pid in presentes_efetivos:
            presenca_votacao_count[pid] += 1

        tema = detect_tema(m_ementa or m_titulo, m_sigla)
        data_vot = (rv.get("data_hora") or od.get("data_ordem") or sess.get("data_inicio") or "")[:10]
        sess_tipo_nome = get_sessao_tipo_nome(sess, tipos_sessao)
        sess_titulo = get_sessao_titulo(sess, sess_tipo_nome)
        tipo_votacao_label = "Nominal" if (nom_rows or od.get("tipo_votacao") == 2) else "Simbólica"

        v_obj = {
            "id": rv["id"],
            "data": data_vot,
            "sessao_id": sid,
            "sessao_titulo": sess_titulo,
            "ata_pdf": https_url(sess.get("upload_ata")),
            "materia_id": mid,
            "materia_titulo": m_titulo,
            "materia_sigla": m_sigla,
            "materia_ementa": m_ementa,
            "materia_autores": m_autores_nomes,
            "materia_autores_parl_ids": m_autores_ids,
            "materia_url_sapl": f"{SAPL_BASE}/materia/{mid}",
            "materia_pdf": m_pdf,
            "movimento": (od.get("observacao") or "").strip(),
            "tipo_votacao": tipo_votacao_label,
            "resultado": res_nome,
            "natureza": res_nat,
            "sim": sim,
            "nao": nao,
            "abstencoes": abst,
            "observacao": obs,
            "votos_sim_ids": votos_sim_ids,
            "votos_contrarios_ids": contrarios_ids,
            "abstencoes_ids": abstencoes_ids,
            "presentes_ordem_dia_ids": sorted(presentes_efetivos),
            "divergente": (nao > 0 or abst > 0 or len(contrarios_ids) > 0 or len(abstencoes_ids) > 0),
            "tema": tema,
        }
        votacoes_out.append(v_obj)
        votacoes_por_materia[mid].append({
            "votacao_id": rv["id"],
            "data": data_vot,
            "resultado": res_nome,
            "sim": sim,
            "nao": nao,
            "abstencoes": abst,
            "observacao": obs,
        })

    # Classifica TODAS as matérias de 2025 e 2026 nos 5 grupos oficiais
    grupos_items = {g["slug"]: [] for g in GRUPOS_DEFINICAO}
    grupos_totais = Counter()

    prod_parl = defaultdict(lambda: {
        "total": 0,
        "grupos": {g["slug"]: 0 for g in GRUPOS_DEFINICAO},
        "projetos_lei": 0,
        "requerimentos": 0,
        "emendas": 0,
        "pareceres": 0,
        "mocoes_indicacoes": 0,
        "outros": 0,
        "por_ano": {"2025": 0, "2026": 0},
        "temas": Counter(),
        "bairros": Counter(),
    })

    bairro_counts = Counter()
    bairro_temas = defaultdict(Counter)
    bairro_parl = defaultdict(Counter)
    rua_counter = Counter()
    rua_info = defaultdict(lambda: {"bairros": Counter(), "temas": Counter(), "parlamentares": set(), "datas": [], "exemplos": []})
    rua_tipo_buckets = defaultdict(list)
    tema_counts_all = Counter()

    todas_mat.sort(key=lambda m: (m.get("data_apresentacao") or "", m["id"]), reverse=True)
    for m in todas_mat:
        t_info = tipos_materia.get(m["tipo"], {})
        sigla = t_info.get("sigla", "OUT")
        tipo_desc = t_info.get("descricao", "Documento")
        ementa = re.sub(r"\s+", " ", (m.get("ementa") or "").strip())
        ano_str = str(m.get("ano") or "")
        autores_ids = m.get("autores") or []
        parl_autores = [autor_to_parl[a] for a in autores_ids if a in autor_to_parl]
        nomes_autores = [autores_raw[a]["nome"] for a in autores_ids if a in autores_raw]

        grupo = classificar_grupo(sigla, ementa)
        tema = detect_tema(ementa, sigla)
        bairro = detect_bairro(ementa)
        rua = detect_rua(ementa) if grupo in ("melhorias_bairros", "perguntas_cobrancas") else None
        tipo_ped_slug, tipo_ped_label = detect_tipo_pedido(ementa) if grupo == "melhorias_bairros" else (None, None)

        grupos_totais[grupo] += 1
        tema_counts_all[tema] += 1

        for pid in parl_autores:
            st = prod_parl[pid]
            st["total"] += 1
            st["grupos"][grupo] += 1
            if ano_str in st["por_ano"]:
                st["por_ano"][ano_str] += 1
            if sigla in PL_SIGLAS:
                st["projetos_lei"] += 1
            elif sigla in ("IND", "ID", "SIGAI"):
                st["requerimentos"] += 1
            elif sigla in EMENDA_SIGLAS:
                st["emendas"] += 1
            elif sigla == "PRC":
                st["pareceres"] += 1
            elif sigla in ("MOC", "Moção", "REQ"):
                st["mocoes_indicacoes"] += 1
            else:
                st["outros"] += 1
            st["temas"][tema] += 1
            if bairro:
                st["bairros"][bairro] += 1

        if grupo == "melhorias_bairros":
            if bairro:
                bairro_counts[bairro] += 1
                bairro_temas[bairro][tema] += 1
                for pid in parl_autores:
                    bairro_parl[bairro][pid] += 1
            if rua:
                r_key = norm(rua)
                rua_counter[r_key] += 1
                ri = rua_info[r_key]
                if "display" not in ri:
                    ri["display"] = pick_best_street_display([rua])
                if bairro:
                    ri["bairros"][bairro] += 1
                ri["temas"][tema] += 1
                for pid in parl_autores:
                    ri["parlamentares"].add(pid)
                if m.get("data_apresentacao"):
                    ri["datas"].append(m["data_apresentacao"])
                if len(ri["exemplos"]) < 4:
                    ri["exemplos"].append({
                        "id": m["id"],
                        "titulo": m["__str__"],
                        "data": m.get("data_apresentacao"),
                        "ementa": ementa[:220],
                        "autor": nomes_autores[0] if nomes_autores else "",
                    })
                first_pid = parl_autores[0] if parl_autores else None
                rua_tipo_buckets[(r_key, tipo_ped_slug)].append({
                    "id": m["id"],
                    "titulo": m["__str__"],
                    "data": m.get("data_apresentacao"),
                    "rua_raw": rua,
                    "bairro": bairro,
                    "tipo_label": tipo_ped_label,
                    "autor_id": first_pid,
                    "autor_nome": parlamentares_raw[first_pid]["nome_parlamentar"] if (first_pid and first_pid in parlamentares_raw) else (nomes_autores[0] if nomes_autores else "Não informado"),
                    "autor_partido": get_partido(first_pid)["sigla"] if first_pid else "",
                    "ementa": ementa,
                    "pdf": https_url(m.get("texto_original")),
                    "url_sapl": f"{SAPL_BASE}/materia/{m['id']}",
                })

        vots = votacoes_por_materia.get(m["id"], [])
        if vots:
            ult_res = vots[0]["resultado"]
            res_low = norm(ult_res)
            if "aprovad" in res_low or "derrubado" in res_low or "procedente" in res_low:
                situacao = "aprovado"
            elif "veto mantido" in res_low or "rejeitad" in res_low or "improcedente" in res_low:
                situacao = "rejeitado_vetado"
            else:
                situacao = "tramitacao" if m.get("em_tramitacao") else "concluido"
        else:
            situacao = "tramitacao" if m.get("em_tramitacao") else "concluido"

        item_out = {
            "id": m["id"],
            "grupo": grupo,
            "sigla": sigla,
            "tipo": tipo_desc,
            "numero": m["numero"],
            "ano": m["ano"],
            "titulo": m["__str__"],
            "data": m.get("data_apresentacao"),
            "ementa": ementa,
            "autores_nomes": nomes_autores,
            "autores_parl_ids": parl_autores,
            "tema": tema,
            "bairro": bairro,
            "rua": rua,
            "tipo_pedido_slug": tipo_ped_slug,
            "tipo_pedido_label": tipo_ped_label,
            "em_tramitacao": bool(m.get("em_tramitacao")),
            "situacao": situacao,
            "ultima_votacao": vots[0] if vots else None,
            "pdf": https_url(m.get("texto_original")),
            "url_sapl": f"{SAPL_BASE}/materia/{m['id']}",
        }
        grupos_items[grupo].append(item_out)

    # Perfis dos vereadores (alinhados com o Relatório Oficial de Presenças do SAPL)
    total_ord_validas = len(ord_sids_validas)
    ord_sids_set = set(ord_sids_validas)
    ord_sids_com_od = [sid for sid in ord_sids_validas if len(pod_by_sess.get(sid, set())) > 0]
    total_ord_od = len(ord_sids_com_od)
    ord_por_mes = defaultdict(list)
    for s in sessoes_leg:
        if s["id"] in ord_sids_set and s.get("data_inicio"):
            ord_por_mes[s["data_inicio"][:7]].append(s["id"])
    meses_ordenados = sorted(ord_por_mes.keys())
    ord_sess_crono = sorted(
        [s for s in sessoes_leg if s["id"] in ord_sids_set],
        key=lambda s: (s.get("data_inicio") or "", s["id"]),
    )

    vereadores_out = []
    for p in parl_leg_objs:
        pid = p["id"]
        ativo = bool(p.get("ativo"))
        part = get_partido(pid)

        pres_sess_cnt = sum(1 for sid in ord_sids_validas if pid in ps_by_sess[sid])
        pres_od_cnt = sum(1 for sid in ord_sids_com_od if pid in pod_by_sess[sid])
        pres_qualquer_cnt = sum(1 for sid in ord_sids_validas if (pid in ps_by_sess[sid] or pid in pod_by_sess[sid]))
        just_cnt = len({j["sessao_id"] for j in just_by_parl.get(pid, []) if j["sessao_id"] in ord_sids_set})
        ausencias_cnt = total_ord_validas - pres_qualquer_cnt

        datas_pres = [
            s.get("data_inicio")
            for s in ord_sess_crono
            if s.get("data_inicio") and (pid in ps_by_sess[s["id"]] or pid in pod_by_sess[s["id"]])
        ]
        primeira_presenca = datas_pres[0] if datas_pres else None
        ultima_presenca = datas_pres[-1] if datas_pres else None

        serie_mensal = []
        for mes in meses_ordenados:
            sids_m = ord_por_mes[mes]
            p_m = sum(1 for sid in sids_m if (pid in ps_by_sess[sid] or pid in pod_by_sess[sid]))
            serie_mensal.append({
                "mes": mes,
                "presente": p_m,
                "total": len(sids_m),
                "pct": round(p_m / len(sids_m) * 100, 1) if sids_m else 0,
            })
        meses_sem_presenca = sum(1 for m in serie_mensal if m["presente"] == 0)

        st_prod = prod_parl[pid]
        if not ativo and pres_qualquer_cnt == 0 and st_prod["total"] == 0:
            continue

        taxa_abertura_pct = round(pres_sess_cnt / total_ord_validas * 100, 2) if total_ord_validas else 0
        taxa_ordem_dia_pct = round(pres_od_cnt / total_ord_od * 100, 2) if total_ord_od else 0

        vereadores_out.append({
            "id": pid,
            "autor_id": parl_to_autor.get(pid),
            "nome": p["nome_parlamentar"],
            "nome_completo": p.get("nome_completo") or p["nome_parlamentar"],
            "sexo": p.get("sexo") or "",
            "ativo": ativo,
            "partido": part["sigla"],
            "partido_nome": part["nome"],
            "foto": https_url(p.get("fotografia")),
            "email": (p.get("email") or "").strip(),
            "telefone": (p.get("telefone") or p.get("numero_gab_parlamentar") or "").strip(),
            "site": (p.get("endereco_web") or "").strip(),
            "biografia": clean_bio(p.get("biografia") or ""),
            "cargo_mesa": cargo_mesa_by_parl.get(pid),
            "comissoes": comissoes_by_parl.get(pid, []),
            "url_sapl": f"{SAPL_BASE}/parlamentar/{pid}",
            "presenca": {
                "sessoes_total": total_ord_validas,
                "sessoes_ordem_dia_total": total_ord_od,
                "presente_qualquer": pres_qualquer_cnt,
                "presente_abertura": pres_sess_cnt,
                "presente_ordem_dia": pres_od_cnt,
                "ausencias": ausencias_cnt,
                "justificativas_registradas": just_cnt,
                "taxa_pct": taxa_ordem_dia_pct,
                "taxa_abertura_pct": taxa_abertura_pct,
                "taxa_ordem_dia_pct": taxa_ordem_dia_pct,
                "taxa_uniao_pct": round(pres_qualquer_cnt / total_ord_validas * 100, 2) if total_ord_validas else 0,
                "primeira_presenca": primeira_presenca,
                "ultima_presenca": ultima_presenca,
                "meses_sem_presenca": meses_sem_presenca,
                "mensal": serie_mensal,
            },
            "producao": {
                "total_materias": st_prod["total"],
                "grupos": st_prod["grupos"],
                "projetos_lei": st_prod["grupos"]["propostas_lei"],
                "requerimentos": st_prod["grupos"]["melhorias_bairros"],
                "emendas": st_prod["emendas"],
                "pareceres": st_prod["pareceres"],
                "mocoes_indicacoes": st_prod["mocoes_indicacoes"],
                "outros": st_prod["grupos"]["outros"],
                "por_ano": st_prod["por_ano"],
                "top_temas": [{"slug": sl, "count": c} for sl, c in st_prod["temas"].most_common(5)],
                "top_bairros": [{"bairro": b, "count": c} for b, c in st_prod["bairros"].most_common(6)],
            },
            "votacoes": {
                "presente_ordem_dia_votacoes": presenca_votacao_count[pid],
                "votos_contrarios_declarados": voto_contrario_count[pid],
                "abstencoes_declaradas": abstencao_count[pid],
            },
        })

    vereadores_out.sort(key=lambda v: (not v["ativo"], v["nome"]))

    gastos_out, gastos_detalhe_out, gastos_resumo_home, gastos_by_parl_summary = process_transparencia(
        vereadores_out, parlamentares_raw, now_iso
    )
    for v in vereadores_out:
        if v["id"] in gastos_by_parl_summary:
            v["gastos"] = gastos_by_parl_summary[v["id"]]

    emendas_out, emendas_resumo_home, emendas_mun_by_parl = process_emendas(
        vereadores_out, todas_mat, autores_raw, autor_to_parl, now_iso
    )
    for v in vereadores_out:
        if v["id"] in emendas_mun_by_parl:
            v["emendas_impositivas_qtd"] = emendas_mun_by_parl[v["id"]]

    bairros_resumo = []
    for bairro, cnt in bairro_counts.most_common(60):
        bairros_resumo.append({
            "bairro": bairro,
            "total_pedidos": cnt,
            "top_vereadores": [
                {
                    "id": pid,
                    "nome": parlamentares_raw[pid]["nome_parlamentar"],
                    "partido": get_partido(pid)["sigla"],
                    "count": c,
                }
                for pid, c in bairro_parl[bairro].most_common()
                if pid in parlamentares_raw
            ],
            "top_temas": [{"slug": sl, "count": c} for sl, c in bairro_temas[bairro].most_common()],
        })

    ruas_recorrentes = []
    for r_key, cnt in rua_counter.most_common(30):
        if cnt < 4:
            continue
        ri = rua_info[r_key]
        bairro_princ = ri["bairros"].most_common(1)[0][0] if ri["bairros"] else "Campinas"
        tema_princ = ri["temas"].most_common(1)[0][0] if ri["temas"] else "infraestrutura"
        datas = sorted(ri["datas"])
        ruas_recorrentes.append({
            "rua": ri["display"],
            "bairro": bairro_princ,
            "vezes": cnt,
            "tema": tema_princ,
            "vereadores_distintos": len(ri["parlamentares"]),
            "primeira_data": datas[0] if datas else None,
            "ultima_data": datas[-1] if datas else None,
            "exemplos": ri["exemplos"],
        })

    # Cruzamento: mesmo tipo de pedido voltando várias vezes para a mesma rua (>= 2 vezes)
    pedidos_repetidos_out = []
    for (r_key, tslug), lista in rua_tipo_buckets.items():
        if len(lista) < 2:
            continue
        rua_display = pick_best_street_display([x["rua_raw"] for x in lista])
        bairros_cnt = Counter(x["bairro"] for x in lista if x.get("bairro"))
        bairros_list = [b for b, _ in bairros_cnt.most_common()]
        bairro_princ = bairros_list[0] if bairros_list else "Campinas"
        lista_ord = sorted(lista, key=lambda x: (x.get("data") or "", x["id"]))
        datas_list = [x["data"] for x in lista_ord if x.get("data")]
        autores_dist = {x["autor_id"] for x in lista_ord if x.get("autor_id")}
        pedidos_repetidos_out.append({
            "id": f"{re.sub(r'[^a-z0-9]+', '-', r_key).strip('-')}__{tslug}",
            "rua": rua_display,
            "bairro": bairro_princ,
            "bairros": bairros_list,
            "tipo_slug": tslug,
            "tipo_label": lista_ord[0]["tipo_label"],
            "contagem": len(lista_ord),
            "vereadores_distintos": len(autores_dist),
            "primeira_data": datas_list[0] if datas_list else None,
            "ultima_data": datas_list[-1] if datas_list else None,
            "datas": datas_list,
            "pedidos": [
                {
                    "id": x["id"],
                    "titulo": x["titulo"],
                    "data": x["data"],
                    "autor_id": x["autor_id"],
                    "autor_nome": x["autor_nome"],
                    "autor_partido": x["autor_partido"],
                    "ementa": x["ementa"],
                    "pdf": x["pdf"],
                    "url_sapl": x["url_sapl"],
                }
                for x in lista_ord
            ],
        })
    pedidos_repetidos_out.sort(key=lambda x: (-x["contagem"], -(x["vereadores_distintos"]), x["rua"]))

    vereadores_ativos = [v for v in vereadores_out if v["ativo"]]
    media_presenca = round(
        sum(v["presenca"]["taxa_pct"] for v in vereadores_ativos) / len(vereadores_ativos), 1
    ) if vereadores_ativos else 0

    total_divergentes = sum(1 for v in votacoes_out if v["divergente"])
    divergentes_com_nome = sum(
        1 for v in votacoes_out
        if v["divergente"] and (len(v["votos_contrarios_ids"]) > 0 or len(v["abstencoes_ids"]) > 0)
    )

    grupos_catalogo = [
        {**g, "total": grupos_totais[g["slug"]]}
        for g in GRUPOS_DEFINICAO
    ]

    temas_catalogo = [
        {"slug": slug, "label": label, "total_materias": tema_counts_all[slug], "total_projetos": tema_counts_all[slug]}
        for slug, label, _ in TEMAS_REGRAS
    ] + [{"slug": "outros", "label": "Outros assuntos", "total_materias": tema_counts_all["outros"], "total_projetos": tema_counts_all["outros"]}]

    datas_sess = sorted(s["data_inicio"] for s in sessoes_leg if s.get("data_inicio"))
    resumo_out = {
        "gestao": {
            "id": GESTAO_ID,
            "legislatura_numero": LEGISLATURA_NUM,
            "titulo": "19ª Legislatura (2025–2028)",
            "periodo_dados": f"{datas_sess[0]} a {datas_sess[-1]}" if datas_sess else "2025–2026",
            "ultima_sessao": datas_sess[-1] if datas_sess else None,
        },
        "kpis": {
            "vereadores_ativos": len(vereadores_ativos),
            "sessoes_total": len(sessoes_leg),
            "sessoes_ordinarias_com_presenca": total_ord_validas,
            "media_presenca_pct": media_presenca,
            "total_materias": len(todas_mat),
            "total_projetos_lei": grupos_totais["propostas_lei"],
            "total_requerimentos": grupos_totais["melhorias_bairros"],
            "total_homenagens": grupos_totais["homenagens"],
            "total_perguntas_cobrancas": grupos_totais["perguntas_cobrancas"],
            "total_outros": grupos_totais["outros"],
            "total_votacoes": len(votacoes_out),
            "total_votacoes_divergentes": total_divergentes,
            "divergentes_com_vereador_identificado": divergentes_com_nome,
            "total_pares_repetidos": len(pedidos_repetidos_out),
            "total_pares_repetidos_3plus": sum(1 for x in pedidos_repetidos_out if x["contagem"] >= 3),
        },
        "grupos": grupos_catalogo,
        "temas": temas_catalogo,
        "bairros": bairros_resumo,
        "ruas_recorrentes": ruas_recorrentes[:18],
        "pedidos_repetidos_destaque": pedidos_repetidos_out[:12],
        "top_propositores": sorted(
            [
                {
                    "id": v["id"],
                    "nome": v["nome"],
                    "partido": v["partido"],
                    "foto": v["foto"],
                    "total_materias": v["producao"]["total_materias"],
                    "projetos_lei": v["producao"]["grupos"]["propostas_lei"],
                    "requerimentos": v["producao"]["grupos"]["melhorias_bairros"],
                }
                for v in vereadores_ativos
            ],
            key=lambda x: x["total_materias"],
            reverse=True,
        )[:10],
        "votacoes_destaque": [v for v in votacoes_out if v["divergente"]][:12],
        "partidos_ativos": sorted(Counter(v["partido"] for v in vereadores_ativos).items(), key=lambda x: (-x[1], x[0])),
        "gastos_resumo": gastos_resumo_home,
        "emendas_resumo": emendas_resumo_home,
    }

    meta_path = OUT_DIR / "metadata.json"
    historico = []
    if meta_path.exists():
        try:
            old_meta = json.loads(meta_path.read_text(encoding="utf-8"))
            historico = old_meta.get("historico_sincronizacoes", [])[:19]
        except Exception:
            historico = []

    historico.insert(0, {
        "timestamp": now_iso,
        "sessoes": len(sessoes_leg),
        "materias": len(todas_mat),
        "votacoes": len(votacoes_out),
        "divergentes_identificadas": f"{divergentes_com_nome}/{total_divergentes}",
    })

    metadata_out = {
        "gestao_id": GESTAO_ID,
        "atualizado_em": now_iso,
        "fonte_oficial": f"{SAPL_BASE}/api/",
        "portal_camara": PORTAL_CAMARA,
        "nota_metodologica": (
            "100% dados oficiais da API REST do SAPL da Câmara Municipal de Campinas. "
            "Todas as propostas de 2025 e 2026 são classificadas com a mesma regra determinística em 5 grupos "
            "(Pedidos de melhoria nos bairros, Perguntas e cobranças, Homenagens, Propostas de lei e Outros). "
            "Votações nominais exibem o voto individual registrado no painel eletrônico do SAPL; votações simbólicas "
            "exibem o placar oficial e a lista de presença na Ordem do Dia."
        ),
        "regras_grupos": grupos_catalogo,
        "contagens": resumo_out["kpis"],
        "historico_sincronizacoes": historico,
    }

    def write_out(path: Path, data):
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        kb = path.stat().st_size / 1024
        print(f"[GERADO] {path.relative_to(ROOT)} ({kb:.1f} KB)", flush=True)

    write_out(OUT_DIR / "resumo.json", resumo_out)
    write_out(OUT_DIR / "vereadores.json", vereadores_out)
    write_out(OUT_DIR / "sessoes.json", sessoes_out)
    write_out(OUT_DIR / "votacoes.json", votacoes_out)
    write_out(OUT_DIR / "pedidos_repetidos.json", pedidos_repetidos_out)
    if gastos_out is not None:
        write_out(OUT_DIR / "gastos.json", gastos_out)
    if gastos_detalhe_out is not None:
        write_out(OUT_DIR / "gastos_detalhe.json", gastos_detalhe_out)
    if emendas_out is not None:
        write_out(OUT_DIR / "emendas.json", emendas_out)
    for g in GRUPOS_DEFINICAO:
        slug = g["slug"]
        write_out(GRUPOS_DIR / f"{slug}.json", grupos_items[slug])

    with open(OUT_DIR / "metadata.json", "w", encoding="utf-8") as f:
        json.dump(metadata_out, f, ensure_ascii=False, indent=2)
    print(f"[GERADO] {(OUT_DIR / 'metadata.json').relative_to(ROOT)}", flush=True)

    index_path = PUBLIC_DATA_DIR / "index.json"
    gestoes_existentes = []
    if index_path.exists():
        try:
            old_idx = json.loads(index_path.read_text(encoding="utf-8"))
            if old_idx.get("cidade") == "Campinas-SP":
                gestoes_existentes = [g for g in old_idx.get("gestoes", []) if g.get("id") != GESTAO_ID]
        except Exception:
            pass

    gestao_atual_entry = {
        "id": GESTAO_ID,
        "legislatura": LEGISLATURA_NUM,
        "titulo": "19ª Legislatura (2025–2028)",
        "atual": True,
        "periodo_dados": resumo_out["gestao"]["periodo_dados"],
        "atualizado_em": now_iso,
        "kpis": resumo_out["kpis"],
    }
    index_out = {
        "cidade": "Campinas-SP",
        "camara": "Câmara Municipal de Campinas",
        "gestao_atual": GESTAO_ID,
        "atualizado_em": now_iso,
        "gestoes": [gestao_atual_entry] + gestoes_existentes,
    }
    with open(index_path, "w", encoding="utf-8") as f:
        json.dump(index_out, f, ensure_ascii=False, indent=2)
    print(f"[GERADO] {index_path.relative_to(ROOT)}", flush=True)

    print("\nResumo dos 5 grupos (soma exata = total de matérias):")
    for g in grupos_catalogo:
        print(f"  {g['titulo']:32s}: {g['total']:5d}")
    print(f"  SOMA = {sum(g['total'] for g in grupos_catalogo)} (total_materias = {len(todas_mat)})")


if __name__ == "__main__":
    main()
