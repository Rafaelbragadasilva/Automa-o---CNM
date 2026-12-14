from pathlib import Path
from html import escape
import subprocess
import shutil
import sys

ROOT = Path.cwd()
OUT = ROOT / "output" / "pdf"
SRC = ROOT / "qa_docs" / "reports" / "version-1.3-closeout"
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
OUT.mkdir(parents=True, exist_ok=True)
SRC.mkdir(parents=True, exist_ok=True)

requirements = [
    ("REQ-100", "Professores", "Falhou", "Diretor vê ações de cadastro/importação de professores, embora o fluxo deva ser restrito à Secretaria. Coordenador sem escola vinculada visualizou sete registros sem lotação. Dois bugs abertos; não foi enviado cadastro."),
    ("REQ-104", "Turmas", "Sem evidência por critério", "Card de validação consta como concluído no Wrike, mas não há resultado por critério persistido nos artefatos consultados. Não é possível confirmar aprovação funcional."),
    ("REQ-105", "Disciplinas", "Sem evidência por critério", "Card de validação consta como concluído no Wrike, mas não há resultado por critério persistido nos artefatos consultados. Não é possível confirmar aprovação funcional."),
    ("REQ-106", "Matriz curricular", "Sem evidência por critério", "Card de validação consta como concluído no Wrike, mas não há resultado por critério persistido nos artefatos consultados. Não é possível confirmar aprovação funcional."),
    ("REQ-107", "Alocação de professores", "Falhou / parcial", "Para Diretor, a tela de alocação não foi localizada; a tela Professores exibiu somente cadastro. Coordenador estava sem vínculo escolar, portanto seu critério de acesso e o isolamento ficaram inconclusivos. Secretário Escolar não foi validado neste ciclo. Bug aberto."),
    ("REQ-114", "Calendário e agenda", "Falhou / parcial", "Diretor encontrou apenas Calendário letivo, com indicação de ano 2026 não configurado; não havia calendário mensal/diário nem cadastro de evento. Critérios de função e comparação visual falharam; permissão comparativa e isolamento não foram concluídos. Bug aberto."),
    ("REQ-115", "Ocorrências", "Falhou", "Para Diretor e Coordenador vinculados à unidade, a tela não apareceu na navegação e a rota direta retornou 404. Lista, registro, histórico, permissões, escopo e comparação visual ficaram bloqueados. Bug aberto."),
    ("REQ-117", "Acompanhamento pedagógico", "Parcial - reteste disponível", "Em 14/12, Diretor e Coordenador abriram a tela, com escola, ano, indicadores, filtros e listagem. Modal Novo registro abriu sem salvar. Sem dados existentes; persistência, isolamento entre escolas e comparação visual não foram concluídos. O relato relacionado aparece como Completed no Wrike."),
    ("REQ-118", "Frequência e diário", "Sem evidência por critério", "Card de validação consta como concluído no Wrike, mas não há resultado por critério persistido nos artefatos consultados. Não é possível confirmar aprovação funcional."),
    ("REQ-119", "Documentação e histórico escolar", "Parcial - reteste disponível", "Em 14/12, perfil Secretário Escolar acessou Documentação e Histórico Escolar; as páginas abriram com escopo da unidade, mas filas e histórico estavam vazios. Emissão, persistência, conteúdo documental, isolamento e comparação visual não foram concluídos. O relato sobre perfil indisponível aparece como Completed no Wrike."),
    ("REQ-120", "Relatórios", "Parcial - reteste disponível", "Em 14/12, Coordenador acessou a página e viu opções Diário, Frequência mensal, Notas do período, Lista de alunos e PDF/Excel. A geração/exportação não foi executada: a interface solicitou declaração de uso institucional e tratamento de dados. O relato de tela ausente aparece como Completed no Wrike."),
]

open_bugs = [
    ("4625208778", "Tela de Ocorrências ausente na Rede Educacional", "Diretor e Coordenador: menu ausente e rota 404; fluxos de REQ-115 não testáveis."),
    ("4625216495", "Calendário escolar e cadastro de eventos ausentes para Diretor", "Sem visões mensal/diária e ação de cadastrar evento; ano letivo 2026 não configurado."),
    ("4625267836", "Alocação de professores ausente para o perfil Diretor", "Diretor não encontra quadro turma x componente; Coordenador/Secretário com limitações de vínculo/perfil."),
    ("4625494124", "Diretor escolar consegue cadastrar e importar professores", "Ações Novo professor e Importar lista disponíveis fora do papel esperado; formulário aberto, sem envio."),
    ("4625494126", "Coordenador sem escola vinculada visualiza professores sem lotação", "Perfil sem escola vê sete registros ativos rotulados Sem escola."),
]
closed_bugs = [
    ("4624543154", "Acompanhamento pedagógico indisponível para Diretor e Coordenador", "Reteste em 14/12 confirmou acesso à tela e aos controles básicos. Novo registro abriu; gravação e isolamento de dados ainda sem validação."),
    ("4624525028", "Cargo Secretário Escolar indisponível no sistema", "Reteste em 14/12 encontrou o perfil e permitiu abrir Documentação e Histórico Escolar. Fluxos de emissão/consulta real continuam limitados pela ausência de registros."),
    ("4624315294", "Relatórios indisponíveis para Coordenador Pedagógico", "Reteste em 14/12 confirmou página e opções de relatórios. Exportação não executada por solicitação de declaração de uso institucional/tratamento de dados."),
]

feature_cards = [
    ("REQ-100", "Professores", "4600392308"), ("REQ-104", "Turmas", "4600394929"),
    ("REQ-105", "Disciplinas", "4600405943"), ("REQ-106", "Matriz curricular", "4600406645"),
    ("REQ-107", "Alocação de professores", "4600406878"), ("REQ-114", "Calendário e agenda", "4600407962"),
    ("REQ-115", "Ocorrências", "4600408324"), ("REQ-117", "Acompanhamento pedagógico", "4600408751"),
    ("REQ-118", "Frequência e diário", "4600409160"), ("REQ-119", "Documentação e histórico escolar", "4600409410"),
    ("REQ-120", "Relatórios", "4600409737"),
]
test_cards = [
    ("REQ-100", "4615879699"), ("REQ-104", "4615879641"), ("REQ-105", "4615879651"),
    ("REQ-106", "4615879657"), ("REQ-107", "4615879666"), ("REQ-114", "4615879707"),
    ("REQ-115", "4615879669"), ("REQ-117", "4615879680"), ("REQ-118", "4615879688"),
    ("REQ-119", "4615879714"), ("REQ-120", "4615879726"),
]

def link(url, label=None):
    return f'<a href="{escape(url, quote=True)}">{escape(label or url)}</a>'

def wrike(num, label=None):
    return link(f"https://www.wrike.com/open.htm?id={num}", label or f"Wrike #{num}")

def table(headers, rows, widths=None):
    colgroup = "" if not widths else "<colgroup>" + "".join(f'<col style="width:{w}%">' for w in widths) + "</colgroup>"
    head = "".join(f"<th>{h}</th>" for h in headers)
    body = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in row) + "</tr>" for row in rows)
    return f"<table>{colgroup}<thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>"

def doc_html(title, subtitle, body):
    return f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>{escape(title)}</title>
<style>
@page {{ size:A4; margin:16mm 15mm 17mm; }}
* {{ box-sizing:border-box; }} body {{ font-family:Arial,Helvetica,sans-serif; color:#172b4d; font-size:9.4pt; line-height:1.42; margin:0; }}
h1 {{ font-size:23pt; line-height:1.1; margin:0 0 8px; color:#123c67; }} h2 {{ font-size:15pt; color:#165a87; margin:22px 0 9px; border-bottom:1px solid #b9d4e7; padding-bottom:4px; }}
h3 {{ font-size:11pt; color:#165a87; margin:14px 0 5px; }} p {{ margin:5px 0 8px; }} .cover {{ min-height:215mm; padding-top:27mm; }} .eyebrow {{ text-transform:uppercase; letter-spacing:1.5px; color:#46718e; font-weight:bold; font-size:9pt; margin-bottom:14px; }}
.subtitle {{ font-size:13pt; color:#486581; margin:0 0 24px; }} .meta {{ border-left:4px solid #1b75a5; background:#eef6fb; padding:12px 15px; margin:18px 0; }} .callout {{ border:1px solid #e8c977; background:#fff8e5; padding:10px 12px; margin:12px 0; }} .ok {{ border-color:#a4d1ba; background:#eff9f2; }}
.kpis {{ display:flex; gap:9px; margin:14px 0; }} .kpi {{ flex:1; border:1px solid #c8d9e5; border-radius:6px; padding:10px; background:#f7fafc; }} .kpi b {{ display:block; font-size:18pt; color:#165a87; }}
table {{ width:100%; border-collapse:collapse; margin:8px 0 12px; font-size:8.2pt; }} th {{ background:#e7f0f7; color:#123c67; text-align:left; }} td,th {{ border:1px solid #cbd8e1; padding:6px; vertical-align:top; }} tr {{ break-inside:avoid; }} thead {{ display:table-header-group; }}
ul,ol {{ margin:6px 0 9px; padding-left:20px; }} li {{ margin:3px 0; }} a {{ color:#11679a; text-decoration:underline; }} .small {{ font-size:8pt; color:#536b7b; }} .status {{ font-weight:bold; }} .newpage {{ break-before:page; }} .footerline {{ border-top:1px solid #cbd8e1; margin-top:22px; padding-top:7px; color:#647a88; font-size:7.8pt; }}
</style></head><body><div class="cover"><div class="eyebrow">Cidade na Mão · Educação · Novo Airão</div><h1>{escape(title)}</h1><div class="subtitle">{escape(subtitle)}</div>{body.split('<!--BODY-->')[0]}<div class="footerline">Fechamento documental da Versão 1.3 · QA: Rafael Braga · 14/12/2026</div></div>{body.split('<!--BODY-->')[1] if '<!--BODY-->' in body else ''}</body></html>'''

req_rows = [(escape(a), escape(b), f'<span class="status">{escape(c)}</span>', escape(d)) for a,b,c,d in requirements]
report_body = f'''<div class="meta"><b>Escopo:</b> testes de requisitos da Versão 1.3 no ambiente de teste de Novo Airão. <b>Referência de execução:</b> retestes concluídos até 14/12/2026; a sprint planejada ocorreu de 30/11 a 10/12/2026. O sistema mostrava v1.0.0 nas telas consultadas.</div>
<div class="kpis"><div class="kpi"><b>11</b>requisitos no escopo</div><div class="kpi"><b>5</b>bugs abertos</div><div class="kpi"><b>3</b>bugs encerrados no Wrike</div><div class="kpi"><b>4</b>cards sem evidência por critério</div></div>
<div class="callout"><b>Conclusão de QA:</b> fechamento documental com resultado misto. Há falhas abertas e lacunas de evidência. O status Completed dos cards de requisito/teste ou de bug no Wrike é apresentado como estado do fluxo, não como prova de aprovação completa ou implantação em produção.</div>
<!--BODY--><h2>1. Requisitos verificados</h2>{table(["ID","Funcionalidade","Resultado QA","Registro do que foi observado"],req_rows,[9,19,18,54])}
<p class="small">Os 11 cards de validação constam como Completed no Wrike. Os links abrem os registros de validação: {" · ".join(wrike(cid, req) for req,cid in test_cards)}. Para REQ-104, REQ-105, REQ-106 e REQ-118, não foi localizada evidência de resultado por critério; por isso, o resultado permanece indeterminado, apesar do status.</p>
<h2>2. Bugs abertos na pasta Bugfix 1.3</h2><p>Itens atualmente em status <b>Reporte</b> na consulta ao Wrike:</p>{table(["Card","Título","Falha registrada"],[(wrike(i),escape(t),escape(d)) for i,t,d in open_bugs],[13,31,56])}
<h2>3. Bugs encerrados no Wrike</h2><p>Os três registros abaixo aparecem com status <b>Completed</b>. O reteste confirmou disponibilidade básica da tela/perfil, mas não todos os fluxos de aceite:</p>{table(["Card","Título","Resultado do reteste / limite"],[(wrike(i),escape(t),escape(d)) for i,t,d in closed_bugs],[13,30,57])}
<h2>4. Cobertura, limites e rastreabilidade</h2><ul><li>Ambiente: provedor de teste Cidade na Mão - Novo Airão; unidade de teste EMEF e MEI (testes) quando aplicável.</li><li>Execução e retestes documentados em 11/12 e 14/12/2026, com navegação por perfis previstos nos requisitos e comparação com o material de referência quando a tela estava acessível.</li><li>Não foram enviados cadastros de professores no teste de permissão; formulários foram apenas abertos.</li><li>Em REQ-117, nenhum registro de acompanhamento foi salvo; os dados de tela estavam vazios.</li><li>Em REQ-119, a tela abriu, mas não havia itens para confirmar emissão, persistência ou conteúdo.</li><li>Em REQ-120, a exportação não foi executada porque a interface solicitou declaração de uso institucional/tratamento de dados; os arquivos não foram gerados e examinados.</li><li>Para os quatro casos sem evidência por critério, não foi possível reconstituir o resultado a partir dos cards persistidos. Devem ser executados/documentados antes de uma afirmação de aprovação integral.</li></ul>
<h3>Conclusão</h3><p>A versão tem cobertura registrada para os 11 requisitos, mas o resultado não é uma aprovação integral: quatro requisitos estão sem evidência por critério, três foram retestados apenas quanto à disponibilidade básica e cinco bugs seguem abertos. Este documento registra fielmente o estado observado no Wrike em 14/12/2026.</p>
<div class="footerline">Fonte operacional: cards da Versão 1.3 e pasta Bugfix 1.3 no Wrike. Pasta Bugfix 1.3: {wrike("4615879628", "abrir pasta Bugfix 1.3")} · Card Documentação: {wrike("4615879632", "abrir Documentação")}.</div>'''

feature_rows = [(escape(req), escape(name), f'{wrike(cid)} · Completed') for req,name,cid in feature_cards]
backlog_body = f'''<div class="meta"><b>Versão:</b> 1.3 · <b>Projeto:</b> Cidade na Mão - Educação, Novo Airão · <b>Período planejado:</b> 30/11/2026 a 10/12/2026 · <b>QA:</b> Rafael Braga.</div>
<div class="kpis"><div class="kpi"><b>11</b>itens funcionais no escopo</div><div class="kpi"><b>8</b>itens na Bugfix 1.3</div><div class="kpi"><b>5</b>pendentes / abertos</div><div class="kpi"><b>3</b>encerrados no Wrike</div></div>
<div class="callout"><b>Estado final:</b> backlog consolidado a partir dos estados atuais dos cards e dos retestes registrados até 14/12/2026. “Completed” indica encerramento do fluxo do card no Wrike. Não certifica, isoladamente, que todos os critérios de aceite foram aprovados ou que a entrega foi publicada em produção.</div>
<!--BODY--><h2>1. Escopo funcional da sprint</h2>{table(["Requisito","Entrega","Card / status no Wrike"],feature_rows,[14,43,43])}
<h2>2. Backlog de correções - Bugfix 1.3</h2><h3>Aberto - 5 cards em Reporte</h3>{table(["Card","Defeito","Situação de aceite"],[(wrike(i),escape(t),escape(d)) for i,t,d in open_bugs],[13,34,53])}
<h3>Encerrado - 3 cards em Completed</h3>{table(["Card","Defeito original","Estado no fechamento"],[(wrike(i),escape(t),escape(d)) for i,t,d in closed_bugs],[13,32,55])}
<h2>3. Resultado de QA associado ao backlog</h2><ul><li><b>Reprovados com bugs abertos:</b> REQ-100, REQ-107, REQ-114 e REQ-115.</li><li><b>Reteste básico disponível, ainda parcial:</b> REQ-117, REQ-119 e REQ-120.</li><li><b>Resultado não demonstrável pelos registros persistidos:</b> REQ-104, REQ-105, REQ-106 e REQ-118. Os cards de teste estão concluídos, mas sem resultado por critério consultável.</li></ul>
<h2>4. Critérios para fechamento integral</h2><ol><li>Corrigir e retestar os cinco bugs em aberto, registrando evidência e critérios de aceite nos respectivos cards.</li><li>Executar novamente REQ-104, REQ-105, REQ-106 e REQ-118 e persistir o resultado por critério.</li><li>Completar os fluxos de criação/edição, gravação e isolamento de dados em REQ-117 e REQ-119.</li><li>Concluir geração e inspeção dos arquivos PDF/Excel em REQ-120 após validar a autorização institucional solicitada pela interface.</li><li>Registrar versão/build efetivamente validado e evidência de implantação antes de declarar a versão liberada.</li></ol>
<h2>5. Referências Wrike</h2><p>Cards de validação (11 requisitos): {" · ".join(wrike(cid, req) for req,cid in test_cards)}.</p><p>Pasta Bugfix 1.3: {wrike("4615879628")} · Card Documentação: {wrike("4615879632")}.</p>
<div class="footerline">Documento Sprint Backlog 1.3 - Final · consolidado em 14/12/2026 · QA: Rafael Braga.</div>'''

docs = [
    ("Relatorio_de_Testes_V1.3_Novo_Airao.pdf", "Relatório de Testes - Versão 1.3", "Fechamento de QA · Rafael Braga", report_body),
    ("Sprint_Backlog_1.3_Final_Novo_Airao.pdf", "Sprint Backlog 1.3 - Final", "Fechamento do backlog · Rafael Braga", backlog_body),
]

def ascii_hyphens(s):
    return s.replace("\u2010", "-").replace("\u2011", "-").replace("\u2012", "-").replace("\u2013", "-").replace("\u2014", "-").replace("\u2212", "-")

class SimplePDF:
    """Small dependency-free PDF writer for paginated, selectable text reports."""
    W, H = 595.28, 841.89
    LEFT, RIGHT, TOP, BOTTOM = 48, 48, 60, 790
    def __init__(self, title):
        self.title = title
        self.pages = []
        self.new_page()
    def new_page(self):
        self.ops = []
        self.pages.append(self.ops)
        self.y = self.TOP
        self.rect(self.LEFT, 32, self.W-self.LEFT-self.RIGHT, 2, (0.09,0.35,0.53))
        self.text(self.LEFT, 25, "CIDADE NA MÃO  |  EDUCAÇÃO  |  NOVO AIRÃO", 8, True, (0.25,0.40,0.52))
    def ensure(self, height):
        if self.y + height > self.BOTTOM:
            self.new_page()
    def text(self, x, ytop, value, size=9, bold=False, color=(0.09,0.17,0.29)):
        value = ascii_hyphens(str(value))
        enc = value.encode("cp1252", errors="replace").hex().upper()
        font = "F2" if bold else "F1"
        self.ops.append(f"q {color[0]:.3f} {color[1]:.3f} {color[2]:.3f} rg BT /{font} {size} Tf 1 0 0 1 {x:.2f} {self.H-ytop-size:.2f} Tm <{enc}> Tj ET Q")
    def rect(self, x, ytop, w, h, color, stroke=None):
        c = f"q {color[0]:.3f} {color[1]:.3f} {color[2]:.3f} rg"
        if stroke:
            c += f" {stroke[0]:.3f} {stroke[1]:.3f} {stroke[2]:.3f} RG 0.6 w"
        c += f" {x:.2f} {self.H-ytop-h:.2f} {w:.2f} {h:.2f} re " + ("B" if stroke else "f") + " Q"
        self.ops.append(c)
    def wrap(self, value, max_chars):
        value = " ".join(str(value).split())
        return __import__("textwrap").wrap(value, width=max_chars, break_long_words=True, break_on_hyphens=False) or [""]
    def paragraph(self, value, x=None, width=None, size=9, leading=None, color=(0.09,0.17,0.29), max_chars=None):
        x = self.LEFT if x is None else x
        width = self.W-self.LEFT-self.RIGHT if width is None else width
        leading = leading or size*1.42
        max_chars = max_chars or max(18, int(width/(size*.50)))
        lines = self.wrap(value, max_chars)
        self.ensure(len(lines)*leading+4)
        for line in lines:
            self.text(x, self.y, line, size, False, color)
            self.y += leading
        self.y += 4
    def heading(self, value, level=2):
        gap, size = (13,15) if level == 2 else (9,11)
        self.ensure(size+gap+8)
        self.y += gap
        self.text(self.LEFT, self.y, value, size, True, (0.08,0.34,0.52))
        self.y += size+5
        if level == 2:
            self.rect(self.LEFT, self.y, self.W-self.LEFT-self.RIGHT, 0.8, (0.70,0.82,0.88))
            self.y += 8
    def card(self, title, desc, label=None):
        lines = self.wrap(desc, 94)
        title_lines = self.wrap(title, 78)
        h = 11 + 13*len(title_lines) + 5 + 12.4*len(lines) + 12
        self.ensure(h+5)
        self.rect(self.LEFT, self.y, self.W-self.LEFT-self.RIGHT, h, (0.97,0.985,0.995), (0.78,0.84,0.88))
        yy = self.y+10
        for line in title_lines:
            self.text(self.LEFT+10, yy, line, 9.1, True, (0.08,0.30,0.48)); yy += 13
        if label:
            self.text(self.W-self.RIGHT-110, self.y+10, label, 8, True, (0.64,0.34,0.08))
        yy += 3
        for line in lines:
            self.text(self.LEFT+10, yy, line, 8.2, False, (0.12,0.20,0.30)); yy += 12.4
        self.y += h+6
    def bullet(self, value):
        self.ensure(24)
        self.text(self.LEFT+3, self.y, "-", 9, True, (0.08,0.34,0.52))
        self.paragraph(value, x=self.LEFT+17, width=self.W-self.LEFT-self.RIGHT-17, size=8.8)
    def save(self, path):
        objs=[]
        def add(s): objs.append(s if isinstance(s, bytes) else s.encode("latin1")); return len(objs)
        catalog_id=add(b"")
        pages_id=add(b"")
        f1=add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
        f2=add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")
        page_ids=[]
        for ops in self.pages:
            stream=("\n".join(ops)).encode("latin1",errors="replace")
            content_id=add(f"<< /Length {len(stream)} >>\nstream\n".encode()+stream+b"\nendstream")
            page_id=add(f"<< /Type /Page /Parent {pages_id} 0 R /MediaBox [0 0 {self.W:.2f} {self.H:.2f}] /Resources << /Font << /F1 {f1} 0 R /F2 {f2} 0 R >> >> /Contents {content_id} 0 R >>".encode())
            page_ids.append(page_id)
        objs[catalog_id-1]=f"<< /Type /Catalog /Pages {pages_id} 0 R >>".encode()
        kids=" ".join(f"{i} 0 R" for i in page_ids)
        objs[pages_id-1]=f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>".encode()
        data=bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets=[0]
        for n,obj in enumerate(objs,1):
            offsets.append(len(data)); data.extend(f"{n} 0 obj\n".encode()); data.extend(obj); data.extend(b"\nendobj\n")
        xref=len(data); data.extend(f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode())
        for off in offsets[1:]: data.extend(f"{off:010d} 00000 n \n".encode())
        data.extend(f"trailer\n<< /Size {len(objs)+1} /Root {catalog_id} 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
        path.write_bytes(data)

def report_pdf():
    p=SimplePDF("Relatório de Testes - Versão 1.3")
    p.y=100; p.text(50,p.y,"RELATÓRIO DE TESTES",9,True,(0.25,0.43,0.55)); p.y+=30
    p.text(50,p.y,"Versão 1.3 - Fechamento de QA",22,True,(0.07,0.24,0.40)); p.y+=35
    p.text(50,p.y,"Cidade na Mão | Educação | Novo Airão",12,False,(0.27,0.40,0.51)); p.y+=24
    p.paragraph("QA: Rafael Braga | Consolidado em 14/12/2026 | Ambiente de teste | Versão exibida nas telas: v1.0.0",x=50,width=495,size=9)
    p.rect(50,p.y+5,495,66,(0.93,0.97,0.99),(0.72,0.82,0.88)); p.text(62,p.y+16,"11 requisitos no escopo     5 bugs abertos     3 encerrados no Wrike     4 sem evidência por critério",9,True,(0.08,0.34,0.52)); p.y+=84
    p.heading("Conclusão de QA",2)
    p.paragraph("Fechamento documental com resultado misto. Há falhas abertas e lacunas de evidência. O status Completed no Wrike é apresentado como estado do fluxo, não como prova de aprovação completa ou implantação em produção.")
    p.paragraph("Período planejado da sprint: 30/11/2026 a 10/12/2026. Os retestes considerados neste fechamento ocorreram até 14/12/2026.")
    p.new_page(); p.heading("1. Requisitos verificados",2)
    for req,name,status,desc in requirements:
        p.card(f"{req} | {name} - {status}",desc,status if "Sem evidência" in status or "Falhou" in status else "Parcial")
    p.new_page(); p.heading("2. Bugs abertos na pasta Bugfix 1.3",2)
    p.paragraph("Consulta ao Wrike em 14/12/2026: cinco cards permanecem no status Reporte.")
    for i,title,desc in open_bugs: p.card(f"Wrike #{i} | {title}",desc,"ABERTO")
    p.heading("3. Bugs encerrados no Wrike",2)
    p.paragraph("Os três cards abaixo aparecem como Completed. O reteste confirmou disponibilidade básica, mas não todos os fluxos de aceite.")
    for i,title,desc in closed_bugs: p.card(f"Wrike #{i} | {title}",desc,"COMPLETED")
    p.new_page(); p.heading("4. Cobertura, limites e rastreabilidade",2)
    for s in [
        "Ambiente: provedor de teste Cidade na Mão - Novo Airão; unidade EMEF e MEI (testes) quando aplicável.",
        "Os 11 cards de validação constam como Completed no Wrike; os respectivos IDs são: " + ", ".join(f"{r} #{c}" for r,c in test_cards) + ".",
        "REQ-104, REQ-105, REQ-106 e REQ-118 não têm resultado por critério persistido nos artefatos consultados. A aprovação funcional desses quatro itens não pode ser confirmada.",
        "Em REQ-100, os formulários de cadastro foram abertos para validar permissão, mas nenhum cadastro de professor foi enviado.",
        "Em REQ-117, a tela e o modal Novo registro abriram para Diretor e Coordenador. Nenhum registro foi salvo; os indicadores e listas estavam vazios. Persistência, isolamento entre escolas e comparação visual ficaram pendentes.",
        "Em REQ-119, o perfil Secretário Escolar abriu Documentação e Histórico Escolar, mas as listas estavam vazias. Emissão, persistência e conteúdo documental não foram comprovados.",
        "Em REQ-120, a página e as opções de relatório apareceram. A geração/exportação não foi executada porque a interface solicitou declaração de uso institucional e tratamento de dados.",
        "As falhas confirmadas e limites constam nos cards da pasta Bugfix 1.3 e nos cards de validação associados. Consulte os IDs listados nas seções anteriores.",
    ]: p.bullet(s)
    p.heading("Conclusão",2)
    p.paragraph("A Versão 1.3 não tem evidência suficiente para ser declarada integralmente aprovada por QA. Há cinco falhas em aberto, quatro requisitos sem resultado por critério e três retestes parciais que confirmaram somente disponibilidade básica.")
    p.paragraph("Referências Wrike: pasta Bugfix 1.3 #4615879628 | Documentação #4615879632.",size=8.5,color=(0.25,0.40,0.51))
    p.save(OUT/"Relatorio_de_Testes_V1.3_Novo_Airao.pdf")

def backlog_pdf():
    p=SimplePDF("Sprint Backlog 1.3 - Final")
    p.y=100; p.text(50,p.y,"SPRINT BACKLOG 1.3 - FINAL",19,True,(0.07,0.24,0.40)); p.y+=32
    p.text(50,p.y,"Cidade na Mão | Educação | Novo Airão",12,False,(0.27,0.40,0.51)); p.y+=24
    p.paragraph("QA: Rafael Braga | Período planejado: 30/11/2026 a 10/12/2026 | Consolidado em 14/12/2026",x=50,width=495,size=9)
    p.rect(50,p.y+5,495,65,(0.93,0.97,0.99),(0.72,0.82,0.88)); p.text(62,p.y+15,"11 entregas funcionais     8 bugs registrados     5 abertos     3 encerrados no Wrike",9,True,(0.08,0.34,0.52)); p.y+=83
    p.heading("Estado final",2)
    p.paragraph("Backlog consolidado a partir dos estados atuais dos cards e dos retestes registrados até 14/12/2026. Completed indica encerramento do fluxo no Wrike; não certifica, isoladamente, aprovação de todos os critérios ou publicação em produção.")
    p.new_page(); p.heading("1. Escopo funcional da sprint",2)
    for req,name,cid in feature_cards: p.card(f"{req} | {name}",f"Entrega registrada no Wrike como Completed. Card de requisito: #{cid}. Card de validação: #{dict(test_cards)[req]}.","COMPLETED")
    p.new_page(); p.heading("2. Backlog de correções - Bugfix 1.3",2)
    p.heading("Aberto - 5 cards em Reporte",3)
    for i,title,desc in open_bugs: p.card(f"#{i} | {title}",desc,"ABERTO")
    p.heading("Encerrado - 3 cards em Completed",3)
    for i,title,desc in closed_bugs: p.card(f"#{i} | {title}",desc,"COMPLETED")
    p.new_page(); p.heading("3. Resultado de QA associado ao backlog",2)
    for s in [
        "Reprovados com bugs abertos: REQ-100, REQ-107, REQ-114 e REQ-115.",
        "Reteste básico disponível, ainda parcial: REQ-117, REQ-119 e REQ-120.",
        "Resultado não demonstrável pelos registros persistidos: REQ-104, REQ-105, REQ-106 e REQ-118. Seus cards de teste estão concluídos, mas não contêm resultado por critério consultável.",
    ]: p.bullet(s)
    p.heading("4. Ações necessárias para fechamento integral",2)
    for s in [
        "Corrigir e retestar os cinco bugs em aberto, registrando evidência e critérios de aceite nos respectivos cards.",
        "Executar novamente REQ-104, REQ-105, REQ-106 e REQ-118 e persistir o resultado por critério.",
        "Completar gravação, consulta e isolamento de dados em REQ-117 e REQ-119.",
        "Concluir geração e inspeção dos arquivos PDF/Excel em REQ-120 após validar a declaração de uso institucional solicitada pela interface.",
        "Registrar a versão/build validado e evidência de implantação antes de declarar a versão liberada.",
    ]: p.bullet(s)
    p.heading("5. Referências Wrike",2)
    p.paragraph("Cards de validação: " + " | ".join(f"{r} #{c}" for r,c in test_cards) + ".")
    p.paragraph("Pasta Bugfix 1.3: #4615879628 | Card Documentação: #4615879632.")
    p.save(OUT/"Sprint_Backlog_1.3_Final_Novo_Airao.pdf")

report_pdf(); backlog_pdf()
for target in (OUT/"Relatorio_de_Testes_V1.3_Novo_Airao.pdf", OUT/"Sprint_Backlog_1.3_Final_Novo_Airao.pdf"):
    print(f"CREATED {target} {target.stat().st_size} bytes")
